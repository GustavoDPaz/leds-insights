#!/usr/bin/env python3
"""Collects commit, Pull Request, and code review telemetry for leds-conectafapes via `gh` CLI."""

from __future__ import annotations

import json
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent
CONFIG_PATH = ROOT_DIR / "repos.config.json"
OUTPUT_PATH = ROOT_DIR / "data" / "stats.json"

REPO_INITIAL_QUERY = """
query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    name
    description
    url
    isArchived
    isPrivate
    pushedAt
    primaryLanguage { name color }
    languages(first: 6, orderBy: {field: SIZE, direction: DESC}) {
      edges {
        size
        node { name color }
      }
    }
    defaultBranchRef {
      name
      target {
        ... on Commit {
          history(first: 50) {
            totalCount
            pageInfo { hasNextPage endCursor }
            nodes {
              oid
              authoredDate
              messageHeadline
              additions
              deletions
              author {
                name
                email
                user { login avatarUrl }
              }
            }
          }
        }
      }
    }
    pullRequests(first: 80, orderBy: {field: CREATED_AT, direction: DESC}) {
      totalCount
      pageInfo { hasNextPage endCursor }
      nodes {
        number
        title
        state
        createdAt
        mergedAt
        closedAt
        additions
        deletions
        changedFiles
        comments { totalCount }
        author {
          login
          avatarUrl
          __typename
        }
        mergedBy { login }
        reviews(first: 50) {
          nodes {
            state
            submittedAt
            author {
              login
              avatarUrl
              __typename
            }
          }
        }
      }
    }
  }
}
"""

COMMITS_PAGE_QUERY = """
query($owner: String!, $name: String!, $cursor: String!) {
  repository(owner: $owner, name: $name) {
    defaultBranchRef {
      target {
        ... on Commit {
          history(first: 50, after: $cursor) {
            pageInfo { hasNextPage endCursor }
            nodes {
              oid
              authoredDate
              messageHeadline
              additions
              deletions
              author {
                name
                email
                user { login avatarUrl }
              }
            }
          }
        }
      }
    }
  }
}
"""

COMMITS_PAGE_NOLOC_QUERY = """
query($owner: String!, $name: String!, $cursor: String!) {
  repository(owner: $owner, name: $name) {
    defaultBranchRef {
      target {
        ... on Commit {
          history(first: 100, after: $cursor) {
            pageInfo { hasNextPage endCursor }
            nodes {
              oid
              authoredDate
              messageHeadline
              author {
                name
                email
                user { login avatarUrl }
              }
            }
          }
        }
      }
    }
  }
}
"""

PRS_PAGE_QUERY = """
query($owner: String!, $name: String!, $cursor: String!) {
  repository(owner: $owner, name: $name) {
    pullRequests(first: 100, after: $cursor, orderBy: {field: CREATED_AT, direction: DESC}) {
      pageInfo { hasNextPage endCursor }
      nodes {
        number
        title
        state
        createdAt
        mergedAt
        closedAt
        additions
        deletions
        changedFiles
        comments { totalCount }
        author {
          login
          avatarUrl
          __typename
        }
        mergedBy { login }
        reviews(first: 50) {
          nodes {
            state
            submittedAt
            author {
              login
              avatarUrl
              __typename
            }
          }
        }
      }
    }
  }
}
"""


def run_graphql(query: str, variables: dict[str, Any], retries: int = 3, timeout: int = 25) -> dict[str, Any]:
    """Execute a GitHub GraphQL query using the authenticated `gh` CLI."""
    cmd = ["gh", "api", "graphql", "-f", f"query={query}"]
    for key, value in variables.items():
        if value is not None:
            cmd.extend(["-F", f"{key}={value}"])

    last_err = ""
    for attempt in range(retries):
        try:
            proc = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", timeout=timeout)
        except subprocess.TimeoutExpired:
            last_err = f"timeout after {timeout}s"
            time.sleep(1)
            continue
        if proc.returncode == 0:
            payload = json.loads(proc.stdout)
            if payload.get("errors") and not payload.get("data"):
                raise RuntimeError(json.dumps(payload["errors"], ensure_ascii=False))
            return payload
        last_err = proc.stderr.strip() or proc.stdout.strip()
        if "rate limit" in last_err.lower() or "secondary" in last_err.lower():
            time.sleep(2 ** (attempt + 1))
        else:
            time.sleep(0.5)
    raise RuntimeError(f"gh api graphql failed: {last_err}")


def fetch_repository(owner: str, repo_name: str, domain_id: str) -> dict[str, Any]:
    """Fetch full commit and PR history for a single repository."""
    payload = run_graphql(REPO_INITIAL_QUERY, {"owner": owner, "name": repo_name})
    repo = (payload.get("data") or {}).get("repository")
    if not repo:
        return {"missing": True, "name": repo_name, "domainId": domain_id}

    commits: list[dict[str, Any]] = []
    default_branch = repo.get("defaultBranchRef")
    branch_name = default_branch.get("name") if default_branch else None
    history = ((default_branch or {}).get("target") or {}).get("history")
    if history:
        commits.extend(history.get("nodes") or [])
        page_info = history.get("pageInfo") or {}
        use_noloc = False
        while page_info.get("hasNextPage") and page_info.get("endCursor"):
            q = COMMITS_PAGE_NOLOC_QUERY if use_noloc else COMMITS_PAGE_QUERY
            try:
                page = run_graphql(
                    q,
                    {"owner": owner, "name": repo_name, "cursor": page_info["endCursor"]},
                    retries=2,
                    timeout=20,
                )
            except RuntimeError:
                if not use_noloc:
                    use_noloc = True
                    page = run_graphql(
                        COMMITS_PAGE_NOLOC_QUERY,
                        {"owner": owner, "name": repo_name, "cursor": page_info["endCursor"]},
                    )
                else:
                    raise
            page_history = (
                (((page.get("data") or {}).get("repository") or {}).get("defaultBranchRef") or {})
                .get("target")
                or {}
            ).get("history") or {}
            commits.extend(page_history.get("nodes") or [])
            page_info = page_history.get("pageInfo") or {}

    prs: list[dict[str, Any]] = []
    pr_conn = repo.get("pullRequests") or {}
    prs.extend(pr_conn.get("nodes") or [])
    pr_page_info = pr_conn.get("pageInfo") or {}
    while pr_page_info.get("hasNextPage") and pr_page_info.get("endCursor"):
        page = run_graphql(
            PRS_PAGE_QUERY,
            {"owner": owner, "name": repo_name, "cursor": pr_page_info["endCursor"]},
        )
        page_prs = ((page.get("data") or {}).get("repository") or {}).get("pullRequests") or {}
        prs.extend(page_prs.get("nodes") or [])
        pr_page_info = page_prs.get("pageInfo") or {}

    return {
        "missing": False,
        "name": repo["name"],
        "domainId": domain_id,
        "description": repo.get("description") or "",
        "url": repo.get("url") or "",
        "isArchived": bool(repo.get("isArchived")),
        "isPrivate": bool(repo.get("isPrivate")),
        "pushedAt": repo.get("pushedAt"),
        "defaultBranch": branch_name,
        "primaryLanguage": repo.get("primaryLanguage"),
        "languages": [
            {
                "name": edge["node"]["name"],
                "color": edge["node"].get("color") or "#64748b",
                "size": edge["size"],
            }
            for edge in ((repo.get("languages") or {}).get("edges") or [])
        ],
        "rawCommits": commits,
        "rawPrs": prs,
    }


def main() -> int:
    if not CONFIG_PATH.exists():
        print(
            f"Config not found: {CONFIG_PATH}\n"
            f"Copy repos.config.example.json to repos.config.json and configure your user/repos.",
            file=sys.stderr,
        )
        return 1

    config = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
    owner = config["org"]
    me_cfg = config["me"]
    me_login = me_cfg["login"]
    me_emails = {e.lower() for e in me_cfg.get("emails", [])}
    me_names = {n.lower() for n in me_cfg.get("names", [])}
    bot_patterns = [p.lower() for p in config.get("botPatterns", [])]

    targets: list[tuple[str, str]] = []
    seen_repos: set[str] = set()
    for domain in config["domains"]:
        for repo_name in domain["repos"]:
            if repo_name not in seen_repos:
                seen_repos.add(repo_name)
                targets.append((repo_name, domain["id"]))

    print(f"Collecting stats for {len(targets)} repositories in {owner}...", flush=True)
    started = time.time()

    results: list[dict[str, Any]] = []
    warnings: list[str] = []

    with ThreadPoolExecutor(max_workers=6) as executor:
        futures = {
            executor.submit(fetch_repository, owner, repo_name, domain_id): repo_name
            for repo_name, domain_id in targets
        }
        completed = 0
        for future in as_completed(futures):
            repo_name = futures[future]
            completed += 1
            try:
                res = future.result()
                if res.get("missing"):
                    warnings.append(f"Repo not found / inaccessible: {repo_name}")
                    print(f"  [{completed}/{len(targets)}] {repo_name} (MISSING)", flush=True)
                else:
                    results.append(res)
                    print(
                        f"  [{completed}/{len(targets)}] {repo_name} ({len(res['rawCommits'])} commits, {len(res['rawPrs'])} PRs)",
                        flush=True,
                    )
            except Exception as exc:
                warnings.append(f"Failed {repo_name}: {exc}")
                print(f"  [{completed}/{len(targets)}] {repo_name} (ERROR: {exc})", flush=True)

    users: dict[str, dict[str, Any]] = {
        me_login: {
            "login": me_login,
            "name": me_cfg.get("displayName", me_login),
            "avatarUrl": None,
            "isBot": False,
            "isMe": True,
        }
    }

    def is_bot_identity(login: str | None, name: str | None, typename: str | None) -> bool:
        if typename == "Bot":
            return True
        combined = f"{login or ''} {name or ''}".lower()
        return any(pat in combined for pat in bot_patterns)

    def resolve_user(
        login: str | None,
        name: str | None,
        email: str | None,
        avatar_url: str | None,
        typename: str | None = None,
    ) -> str:
        norm_email = (email or "").strip().lower()
        norm_name = (name or "").strip().lower()
        norm_login = (login or "").strip()

        if (
            norm_login.lower() == me_login.lower()
            or norm_email in me_emails
            or norm_name in me_names
        ):
            if avatar_url and not users[me_login]["avatarUrl"]:
                users[me_login]["avatarUrl"] = avatar_url
            return me_login

        bot = is_bot_identity(norm_login, name, typename)
        if norm_login:
            key = norm_login
        elif norm_email:
            key = f"email:{norm_email}"
        elif norm_name:
            key = f"name:{norm_name}"
        else:
            key = "unknown"

        if key not in users:
            users[key] = {
                "login": norm_login or key,
                "name": name or norm_login or key,
                "avatarUrl": avatar_url,
                "isBot": bot,
                "isMe": False,
            }
        else:
            if avatar_url and not users[key]["avatarUrl"]:
                users[key]["avatarUrl"] = avatar_url
            if name and users[key]["name"] == users[key]["login"]:
                users[key]["name"] = name
        return key

    repos_out: list[dict[str, Any]] = []
    commits_out: list[dict[str, Any]] = []
    prs_out: list[dict[str, Any]] = []

    for res in sorted(results, key=lambda r: r["name"].lower()):
        repo_name = res["name"]
        raw_commits = res.pop("rawCommits", [])
        raw_prs = res.pop("rawPrs", [])

        for c in raw_commits:
            author = c.get("author") or {}
            user = author.get("user") or {}
            author_key = resolve_user(
                user.get("login"),
                author.get("name"),
                author.get("email"),
                user.get("avatarUrl"),
            )
            commits_out.append(
                {
                    "r": repo_name,
                    "sha": (c.get("oid") or "")[:7],
                    "dt": c.get("authoredDate"),
                    "a": author_key,
                    "add": c.get("additions") or 0,
                    "del": c.get("deletions") or 0,
                    "msg": (c.get("messageHeadline") or "")[:120],
                }
            )

        for pr in raw_prs:
            pr_author = pr.get("author") or {}
            author_key = resolve_user(
                pr_author.get("login"),
                pr_author.get("login"),
                None,
                pr_author.get("avatarUrl"),
                pr_author.get("__typename"),
            )
            reviews_out = []
            for rev in (pr.get("reviews") or {}).get("nodes") or []:
                rev_author = rev.get("author") or {}
                rev_key = resolve_user(
                    rev_author.get("login"),
                    rev_author.get("login"),
                    None,
                    rev_author.get("avatarUrl"),
                    rev_author.get("__typename"),
                )
                reviews_out.append(
                    {
                        "a": rev_key,
                        "st": rev.get("state"),
                        "dt": rev.get("submittedAt"),
                    }
                )

            prs_out.append(
                {
                    "r": repo_name,
                    "n": pr.get("number"),
                    "title": (pr.get("title") or "")[:140],
                    "st": pr.get("state"),
                    "cAt": pr.get("createdAt"),
                    "mAt": pr.get("mergedAt"),
                    "xAt": pr.get("closedAt"),
                    "a": author_key,
                    "mb": (pr.get("mergedBy") or {}).get("login"),
                    "add": pr.get("additions") or 0,
                    "del": pr.get("deletions") or 0,
                    "files": pr.get("changedFiles") or 0,
                    "comments": (pr.get("comments") or {}).get("totalCount") or 0,
                    "reviews": reviews_out,
                }
            )

        res["commitCount"] = len(raw_commits)
        res["prCount"] = len(raw_prs)
        repos_out.append(res)

    output = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "org": owner,
        "me": me_login,
        "domains": [
            {"id": d["id"], "label": d["label"], "color": d["color"]}
            for d in config["domains"]
        ],
        "users": users,
        "repos": repos_out,
        "commits": commits_out,
        "prs": prs_out,
        "warnings": warnings,
    }

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_text(json.dumps(output, ensure_ascii=False), encoding="utf-8")

    elapsed = time.time() - started
    print(
        f"\nDone in {elapsed:.1f}s -> {OUTPUT_PATH}\n"
        f"  Repos: {len(repos_out)} | Commits: {len(commits_out)} | PRs: {len(prs_out)} | Users: {len(users)}"
    )
    if warnings:
        print("Warnings:")
        for w in warnings:
            print(f"  - {w}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
