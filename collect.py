#!/usr/bin/env python3
"""Collects commit, Pull Request, and code review telemetry for configured GitHub repositories via `gh` CLI."""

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

USER_PROFILE_QUERY = """
query($login: String!) {
  user(login: $login) {
    login
    name
    avatarUrl
  }
}
"""

ORG_REPOS_QUERY = """
query($org: String!, $cursor: String) {
  organization(login: $org) {
    repositories(first: 100, after: $cursor, orderBy: {field: PUSHED_AT, direction: DESC}) {
      pageInfo { hasNextPage endCursor }
      nodes {
        name
        nameWithOwner
        description
        isPrivate
        isArchived
        primaryLanguage { name color }
      }
    }
  }
}
"""

ORG_MEMBERS_QUERY = """
query($org: String!, $cursor: String) {
  organization(login: $org) {
    membersWithRole(first: 100, after: $cursor) {
      pageInfo { hasNextPage endCursor }
      nodes {
        login
        name
        avatarUrl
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


def fetch_user_profile(login: str) -> dict[str, Any] | None:
    """Fetch public GitHub profile metadata for a configured developer login."""
    try:
        payload = run_graphql(USER_PROFILE_QUERY, {"login": login}, retries=2, timeout=15)
        return (payload.get("data") or {}).get("user")
    except Exception:
        return None


def fetch_org_catalog(org: str) -> dict[str, Any]:
    """Fetch repositories and organization members for guided UI selection."""
    repos: list[dict[str, Any]] = []
    members: list[dict[str, Any]] = []

    cursor: str | None = None
    while True:
        payload = run_graphql(ORG_REPOS_QUERY, {"org": org, "cursor": cursor}, retries=2, timeout=20)
        conn = ((payload.get("data") or {}).get("organization") or {}).get("repositories")
        if not conn:
            break
        for node in conn.get("nodes") or []:
            repos.append(
                {
                    "name": node.get("name"),
                    "fullName": node.get("nameWithOwner"),
                    "description": (node.get("description") or "")[:140],
                    "isPrivate": bool(node.get("isPrivate")),
                    "isArchived": bool(node.get("isArchived")),
                    "primaryLanguage": node.get("primaryLanguage"),
                }
            )
        page_info = conn.get("pageInfo") or {}
        if not page_info.get("hasNextPage") or not page_info.get("endCursor"):
            break
        cursor = page_info["endCursor"]

    cursor = None
    while True:
        payload = run_graphql(ORG_MEMBERS_QUERY, {"org": org, "cursor": cursor}, retries=2, timeout=20)
        conn = ((payload.get("data") or {}).get("organization") or {}).get("membersWithRole")
        if not conn:
            break
        for node in conn.get("nodes") or []:
            if not node.get("login"):
                continue
            members.append(
                {
                    "login": node["login"],
                    "name": node.get("name") or node["login"],
                    "avatarUrl": node.get("avatarUrl"),
                }
            )
        page_info = conn.get("pageInfo") or {}
        if not page_info.get("hasNextPage") or not page_info.get("endCursor"):
            break
        cursor = page_info["endCursor"]

    return {"repos": repos, "members": members}


def normalize_devs(config: dict[str, Any]) -> list[dict[str, Any]]:
    """Normalize configured team developers from `devs` (and legacy `me` if present)."""
    raw_entries: list[Any] = []
    if isinstance(config.get("devs"), list):
        raw_entries.extend(config["devs"])
    if isinstance(config.get("me"), dict) and config["me"].get("login"):
        raw_entries.append(config["me"])

    merged: dict[str, dict[str, Any]] = {}
    for entry in raw_entries:
        if isinstance(entry, str):
            login = entry.strip()
            display_name = login
            emails: list[str] = []
            names: list[str] = []
        elif isinstance(entry, dict):
            login = str(entry.get("login") or "").strip()
            display_name = str(entry.get("displayName") or entry.get("name") or login).strip()
            emails = [str(e).strip().lower() for e in entry.get("emails", []) if str(e).strip()]
            names = [str(n).strip().lower() for n in entry.get("names", []) if str(n).strip()]
        else:
            continue

        if not login:
            continue

        key = login.lower()
        if key not in merged:
            merged[key] = {
                "login": login,
                "displayName": display_name or login,
                "emails": set(emails),
                "names": set(names),
            }
        else:
            merged[key]["emails"].update(emails)
            merged[key]["names"].update(names)
            if display_name and merged[key]["displayName"] == merged[key]["login"]:
                merged[key]["displayName"] = display_name

    return [
        {
            "login": info["login"],
            "displayName": info["displayName"],
            "emails": sorted(info["emails"]),
            "names": sorted(info["names"]),
        }
        for info in merged.values()
    ]


def parse_repo_target(entry: str | dict[str, Any], default_org: str) -> tuple[str, str] | None:
    """Parse a domain repo entry into `(owner, repo_name)`, returning None if disabled or invalid."""
    if isinstance(entry, dict):
        if entry.get("enabled") is False:
            return None
        raw_name = str(entry.get("name") or "").strip()
    else:
        raw_name = str(entry or "").strip()

    if not raw_name:
        return None

    if "/" in raw_name:
        owner, repo_name = raw_name.split("/", 1)
    else:
        owner, repo_name = default_org, raw_name

    owner = owner.strip()
    repo_name = repo_name.strip()
    if not owner or not repo_name:
        return None
    return owner, repo_name


def fetch_repository(owner: str, repo_name: str, domain_id: str, default_org: str) -> dict[str, Any]:
    """Fetch full commit and PR history for a single repository."""
    canonical_name = repo_name if owner.lower() == default_org.lower() else f"{owner}/{repo_name}"
    payload = run_graphql(REPO_INITIAL_QUERY, {"owner": owner, "name": repo_name})
    repo = (payload.get("data") or {}).get("repository")
    if not repo:
        return {"missing": True, "name": canonical_name, "domainId": domain_id}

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

    canonical_out = repo["name"] if owner.lower() == default_org.lower() else f"{owner}/{repo['name']}"
    return {
        "missing": False,
        "name": canonical_out,
        "owner": owner,
        "repo": repo["name"],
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
            f"Copy repos.config.example.json to repos.config.json (or configure via UI) and run again.",
            file=sys.stderr,
        )
        return 1

    config = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
    default_org = str(config.get("org") or "").strip()
    devs_cfg = normalize_devs(config)
    bot_patterns = [p.lower() for p in config.get("botPatterns", [])]

    targets: list[tuple[str, str, str]] = []
    seen_repos: set[tuple[str, str]] = set()
    for domain in config.get("domains", []):
        domain_id = str(domain.get("id") or "").strip()
        if not domain_id:
            continue
        for entry in domain.get("repos", []):
            parsed = parse_repo_target(entry, default_org)
            if not parsed:
                continue
            repo_owner, repo_name = parsed
            dedupe_key = (repo_owner.lower(), repo_name.lower())
            if dedupe_key not in seen_repos:
                seen_repos.add(dedupe_key)
                targets.append((repo_owner, repo_name, domain_id))

    if not default_org and targets:
        default_org = targets[0][0]

    print(
        f"Collecting stats for {len(targets)} enabled repositories"
        f"{f' (default org: {default_org})' if default_org else ''}...",
        flush=True,
    )
    started = time.time()

    results: list[dict[str, Any]] = []
    warnings: list[str] = []

    if targets:
        with ThreadPoolExecutor(max_workers=6) as executor:
            futures = {
                executor.submit(fetch_repository, repo_owner, repo_name, domain_id, default_org): (
                    repo_owner,
                    repo_name,
                )
                for repo_owner, repo_name, domain_id in targets
            }
            completed = 0
            for future in as_completed(futures):
                repo_owner, repo_name = futures[future]
                label = repo_name if repo_owner.lower() == default_org.lower() else f"{repo_owner}/{repo_name}"
                completed += 1
                try:
                    res = future.result()
                    if res.get("missing"):
                        warnings.append(f"Repo not found / inaccessible: {label}")
                        print(f"  [{completed}/{len(targets)}] {label} (MISSING)", flush=True)
                    else:
                        results.append(res)
                        print(
                            f"  [{completed}/{len(targets)}] {label} ({len(res['rawCommits'])} commits, {len(res['rawPrs'])} PRs)",
                            flush=True,
                        )
                except Exception as exc:
                    warnings.append(f"Failed {label}: {exc}")
                    print(f"  [{completed}/{len(targets)}] {label} (ERROR: {exc})", flush=True)

    users: dict[str, dict[str, Any]] = {}
    login_lower_map: dict[str, str] = {}
    email_to_login: dict[str, str] = {}
    name_to_login: dict[str, str] = {}

    for dev in devs_cfg:
        login = dev["login"]
        users[login] = {
            "login": login,
            "name": dev["displayName"] or login,
            "avatarUrl": None,
            "isBot": False,
            "isTeam": True,
        }
        login_lower_map[login.lower()] = login
        for email in dev["emails"]:
            email_to_login[email] = login
        for name in dev["names"]:
            name_to_login[name] = login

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

        matched_login = (
            login_lower_map.get(norm_login.lower())
            or email_to_login.get(norm_email)
            or name_to_login.get(norm_name)
        )
        if matched_login:
            if avatar_url and not users[matched_login]["avatarUrl"]:
                users[matched_login]["avatarUrl"] = avatar_url
            return matched_login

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
                "isTeam": False,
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

    # Ensure configured team devs without commits/PRs still have avatar & name populated
    missing_avatars = [d["login"] for d in devs_cfg if not users[d["login"]].get("avatarUrl")]
    if missing_avatars:
        with ThreadPoolExecutor(max_workers=4) as executor:
            profile_futures = {executor.submit(fetch_user_profile, login): login for login in missing_avatars}
            for future in as_completed(profile_futures):
                login = profile_futures[future]
                profile = future.result()
                if profile:
                    if profile.get("avatarUrl"):
                        users[login]["avatarUrl"] = profile["avatarUrl"]
                    if profile.get("name") and users[login]["name"] == login:
                        users[login]["name"] = profile["name"]

    # Fetch repository and member catalogs for all configured organizations
    catalog_orgs: list[str] = []
    seen_orgs: set[str] = set()
    for raw_org in [default_org, *(config.get("orgs") or []), *(t[0] for t in targets)]:
        clean_org = str(raw_org or "").strip()
        if clean_org and clean_org.lower() not in seen_orgs:
            seen_orgs.add(clean_org.lower())
            catalog_orgs.append(clean_org)

    org_catalog: dict[str, dict[str, Any]] = {}
    if catalog_orgs:
        with ThreadPoolExecutor(max_workers=4) as executor:
            cat_futures = {executor.submit(fetch_org_catalog, org_name): org_name for org_name in catalog_orgs}
            for future in as_completed(cat_futures):
                org_name = cat_futures[future]
                try:
                    org_catalog[org_name] = future.result()
                except Exception as exc:
                    warnings.append(f"Org catalog failed ({org_name}): {exc}")

    output = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "org": default_org,
        "orgs": catalog_orgs,
        "teamLogins": [d["login"] for d in devs_cfg],
        "domains": [
            {"id": d["id"], "label": d["label"], "color": d["color"]}
            for d in config.get("domains", [])
        ],
        "orgCatalog": org_catalog,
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
