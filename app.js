(() => {
  "use strict";

  const STORAGE_KEYS = {
    accent: "leds_insights_accent",
    focusUser: "leds_insights_focus_user",
    configDraft: "leds_insights_config_draft",
    ghToken: "leds_insights_gh_token",
    ghClientId: "leds_insights_gh_client_id",
    autoCollect: "leds_insights_auto_collect"
  };

  const DEFAULT_BOT_PATTERNS = [
    "[bot]",
    "dependabot",
    "github-actions",
    "renovate",
    "semantic-release",
    "sonarcloud",
    "codecov",
    "snyk-bot",
    "allcontributors"
  ];

  const state = {
    data: null,
    period: "all",
    domain: "all",
    repo: "all",
    focusUser: null,
    focusOnly: false,
    teamOnly: true,
    includeBots: false,
    privacyMode: false,
    heatmapMode: "org",
    velocityMode: "commits",
    searchQuery: "",
    accentColor: "#3B82F6",
    autoCollect: false,
    collecting: false
  };

  const els = {
    snapshotMeta: document.getElementById("snapshot-meta"),
    errorBanner: document.getElementById("error-banner"),
    globalSearch: document.getElementById("global-search"),
    periodControl: document.getElementById("period-control"),
    domainFilters: document.getElementById("domain-filters"),
    repoFilter: document.getElementById("repo-filter"),
    userFilter: document.getElementById("user-filter"),
    focusAvatarMini: document.getElementById("focus-avatar-mini"),
    focusUserSelect: document.getElementById("focus-user-select"),
    toggleFocusOnly: document.getElementById("toggle-focus-only"),
    toggleTeam: document.getElementById("toggle-team"),
    teamLabel: document.getElementById("team-label"),
    accentPicker: document.getElementById("accent-picker"),
    accentCustomInput: document.getElementById("accent-custom-input"),
    toggleBots: document.getElementById("toggle-bots"),
    botsLabel: document.getElementById("bots-label"),
    togglePrivacy: document.getElementById("toggle-privacy"),
    btnReloadData: document.getElementById("btn-reload-data"),
    reloadDataLabel: document.getElementById("reload-data-label"),
    toggleAutoCollect: document.getElementById("toggle-auto-collect"),
    autoCollectLabel: document.getElementById("auto-collect-label"),
    btnGithubAuth: document.getElementById("btn-github-auth"),
    githubAuthLabel: document.getElementById("github-auth-label"),
    btnOpenConfig: document.getElementById("btn-open-config"),
    heatmapMode: document.getElementById("heatmap-mode"),
    velocityMetricMode: document.getElementById("velocity-metric-mode"),
    tooltip: document.getElementById("tooltip"),

    meHeading: document.getElementById("me-heading"),
    meRankBadge: document.getElementById("me-rank-badge"),
    meTripleMetrics: document.getElementById("me-triple-metrics"),
    meOrbitalStage: document.getElementById("me-orbital-stage"),

    scopeSummaryLabel: document.getElementById("scope-summary-label"),
    orgTripleMetrics: document.getElementById("org-triple-metrics"),
    orgStackedLayers: document.getElementById("org-stacked-layers"),

    peakDayBadge: document.getElementById("peak-day-badge"),
    rhythmChart: document.getElementById("rhythm-chart"),

    flowHeadlineStats: document.getElementById("flow-headline-stats"),
    domainFlowChart: document.getElementById("domain-flow-chart"),
    velocityChart: document.getElementById("velocity-chart"),
    heatmapGrid: document.getElementById("heatmap-grid"),

    prMergeRateBadge: document.getElementById("pr-merge-rate-badge"),
    prAnalytics: document.getElementById("pr-analytics"),
    reviewTotalBadge: document.getElementById("review-total-badge"),
    reviewAnalytics: document.getElementById("review-analytics"),

    contributorsCount: document.getElementById("contributors-count"),
    leaderboardList: document.getElementById("leaderboard-list"),
    repoCountBadge: document.getElementById("repo-count-badge"),
    langBreakdown: document.getElementById("lang-breakdown"),
    repoTableWrap: document.getElementById("repo-table-wrap"),

    configModal: document.getElementById("config-modal"),
    btnCloseConfig: document.getElementById("btn-close-config"),
    cfgFileStatus: document.getElementById("cfg-file-status"),
    btnLinkConfig: document.getElementById("btn-link-config"),
    cfgImportInput: document.getElementById("cfg-import-input"),
    btnExportConfig: document.getElementById("btn-export-config"),
    cfgOrgStatus: document.getElementById("cfg-org-status"),
    cfgGhAuthPanel: document.getElementById("cfg-gh-auth-panel"),
    cfgGhDeviceBox: document.getElementById("cfg-gh-device-box"),
    cfgGhUserCode: document.getElementById("cfg-gh-user-code"),
    btnGhOpenVerify: document.getElementById("btn-gh-open-verify"),
    btnGhDeviceCancel: document.getElementById("btn-gh-device-cancel"),
    cfgGhDeviceStatus: document.getElementById("cfg-gh-device-status"),
    cfgUserOrgsWrap: document.getElementById("cfg-user-orgs-wrap"),
    cfgUserOrgsList: document.getElementById("cfg-user-orgs-list"),
    cfgOrgForm: document.getElementById("cfg-org-form"),
    cfgOrgUrl: document.getElementById("cfg-org-url"),
    cfgOrgChips: document.getElementById("cfg-org-chips"),
    cfgGhAdvancedDetails: document.getElementById("cfg-gh-advanced-details"),
    cfgGhClientId: document.getElementById("cfg-gh-client-id"),
    cfgGhToken: document.getElementById("cfg-gh-token"),
    btnUsePat: document.getElementById("btn-use-pat"),
    cfgDomainsList: document.getElementById("cfg-domains-list"),
    cfgAddDomainForm: document.getElementById("cfg-add-domain-form"),
    cfgDomainLabel: document.getElementById("cfg-domain-label"),
    cfgDomainColor: document.getElementById("cfg-domain-color"),
    cfgReposSummary: document.getElementById("cfg-repos-summary"),
    cfgRepoSearch: document.getElementById("cfg-repo-search"),
    cfgRepoFilterState: document.getElementById("cfg-repo-filter-state"),
    cfgDefaultDomain: document.getElementById("cfg-default-domain"),
    cfgReposPicker: document.getElementById("cfg-repos-picker"),
    cfgDevsSummary: document.getElementById("cfg-devs-summary"),
    cfgDevSearch: document.getElementById("cfg-dev-search"),
    cfgDevFilterState: document.getElementById("cfg-dev-filter-state"),
    cfgDevsPicker: document.getElementById("cfg-devs-picker"),
    cfgCollectCmd: document.getElementById("cfg-collect-cmd"),
    btnCopyCollectCmd: document.getElementById("btn-copy-collect-cmd"),
    cfgSaveFeedback: document.getElementById("cfg-save-feedback"),
    btnSaveConfig: document.getElementById("btn-save-config"),
    btnSaveAndCollect: document.getElementById("btn-save-and-collect")
  };

  const esc = (str) =>
    String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const fmtNum = (n) => Number(n || 0).toLocaleString("pt-BR");

  const fmtCompact = (n) => {
    const num = Number(n || 0);
    if (Math.abs(num) >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
    if (Math.abs(num) >= 1_000) return `${(num / 1_000).toFixed(1)}k`;
    return String(num);
  };

  const fmtHours = (hours) => {
    if (hours === null || hours === undefined || Number.isNaN(hours)) return "—";
    if (hours < 1) return `${Math.max(1, Math.round(hours * 60))}m`;
    if (hours < 24) return `${hours.toFixed(1)}h`;
    return `${(hours / 24).toFixed(1)}d`;
  };

  const fmtDateShort = (iso) => {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" });
  };

  function getPeriodCutoff(period, anchorIso) {
    if (period === "all") return null;
    const anchor = anchorIso ? new Date(anchorIso) : new Date();
    const daysMap = { "30d": 30, "90d": 90, "6m": 182, "1y": 365 };
    const days = daysMap[period];
    if (!days) return null;
    return new Date(anchor.getTime() - days * 86_400_000);
  }

  let privacyMaps = { userAliases: {}, repoAliases: {} };

  function hexToRgb(hex) {
    const clean = String(hex || "#3B82F6").replace("#", "");
    const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
    const n = parseInt(full, 16);
    if (Number.isNaN(n)) return { r: 59, g: 130, b: 246 };
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function applyAccentColor(hex, persist = true) {
    const valid = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : "#3B82F6";
    state.accentColor = valid;
    const { r, g, b } = hexToRgb(valid);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const root = document.documentElement.style;
    root.setProperty("--accent", valid);
    root.setProperty("--accent-soft", `rgba(${r}, ${g}, ${b}, 0.16)`);
    root.setProperty("--accent-mid", `rgba(${r}, ${g}, ${b}, 0.45)`);
    root.setProperty("--accent-border", `rgba(${r}, ${g}, ${b}, 0.48)`);
    root.setProperty("--accent-ink", luminance > 0.62 ? "#0A0A0C" : "#FFFFFF");

    if (els.accentCustomInput) {
      els.accentCustomInput.value = valid;
    }
    if (els.accentPicker) {
      els.accentPicker.querySelectorAll(".accent-swatch").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.color.toLowerCase() === valid.toLowerCase());
      });
    }
    if (persist) {
      try {
        localStorage.setItem(STORAGE_KEYS.accent, valid);
      } catch {}
    }
  }

  function getTeamLogins(data) {
    if (!data) return [];
    if (Array.isArray(data.teamLogins)) return data.teamLogins;
    return Object.keys(data.users || {}).filter((k) => data.users[k]?.isTeam);
  }

  function isTeamUser(data, key) {
    const u = data?.users?.[key];
    if (u?.isTeam) return true;
    const logins = getTeamLogins(data);
    return logins.includes(key);
  }

  function getInitials(label) {
    const clean = String(label || "").trim();
    if (!clean) return "DEV";
    const parts = clean.split(/[\s._-]+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return clean.slice(0, 2).toUpperCase();
  }

  function buildPrivacyMaps(data) {
    const userAliases = {};
    const repoAliases = {};
    const domainCounts = {};
    let devIdx = 1;

    Object.keys(data.users || {})
      .sort()
      .forEach((key) => {
        const u = data.users[key];
        if (u.isBot) {
          userAliases[key] = u.login;
        } else {
          userAliases[key] = `Dev #${String(devIdx++).padStart(2, "0")}`;
        }
      });

    (data.repos || []).forEach((r) => {
      domainCounts[r.domainId] = (domainCounts[r.domainId] || 0) + 1;
      repoAliases[r.name] = `${r.domainId}-repo-${String(domainCounts[r.domainId]).padStart(2, "0")}`;
    });

    return { userAliases, repoAliases };
  }

  function isFocusedKey(key) {
    return Boolean(state.focusUser && key === state.focusUser);
  }

  function displayUser(key) {
    const u = state.data?.users?.[key];
    if (!u) return key || "desconhecido";
    if (state.privacyMode && !isFocusedKey(key) && !u.isBot) {
      return privacyMaps.userAliases[key] || "Dev";
    }
    return u.login || u.name || key;
  }

  function displayUserFull(key) {
    const u = state.data?.users?.[key];
    if (!u) return key || "desconhecido";
    if (state.privacyMode && !isFocusedKey(key) && !u.isBot) {
      return privacyMaps.userAliases[key] || "Dev";
    }
    return u.name || u.login || key;
  }

  function displayRepo(name) {
    if (state.privacyMode) {
      return privacyMaps.repoAliases[name] || "private-repo";
    }
    return name;
  }

  function isUserAllowed(key) {
    const u = state.data?.users?.[key];
    if (u?.isBot) return state.includeBots;
    const teamLogins = getTeamLogins(state.data);
    if (teamLogins.length > 0 && state.teamOnly) {
      return isTeamUser(state.data, key);
    }
    return true;
  }

  function getSortedAllowedUsers() {
    if (!state.data) return [];
    const commitCounts = {};
    (state.data.commits || []).forEach((c) => {
      if (isUserAllowed(c.a)) commitCounts[c.a] = (commitCounts[c.a] || 0) + 1;
    });
    return Object.keys(state.data.users || {})
      .filter((k) => isUserAllowed(k))
      .sort((a, b) => (commitCounts[b] || 0) - (commitCounts[a] || 0) || a.localeCompare(b));
  }

  function resolveFocusUser(preferredKey = null) {
    const allowed = getSortedAllowedUsers();
    const humanAllowed = allowed.filter((k) => !state.data?.users?.[k]?.isBot);
    const pool = humanAllowed.length ? humanAllowed : allowed;
    if (!pool.length) {
      state.focusUser = null;
      state.focusOnly = false;
      return;
    }
    if (preferredKey && pool.includes(preferredKey)) {
      state.focusUser = preferredKey;
      return;
    }
    if (state.focusUser && pool.includes(state.focusUser)) {
      return;
    }
    let saved = null;
    try {
      saved = localStorage.getItem(STORAGE_KEYS.focusUser);
    } catch {}
    if (saved && pool.includes(saved)) {
      state.focusUser = saved;
      return;
    }
    if (state.data?.me && pool.includes(state.data.me)) {
      state.focusUser = state.data.me;
      return;
    }
    state.focusUser = pool[0];
  }

  function setFocusUser(key, persist = true) {
    state.focusUser = key || null;
    if (persist && key) {
      try {
        localStorage.setItem(STORAGE_KEYS.focusUser, key);
      } catch {}
    }
    if (state.data) populateUserSelect();
    syncFocusUi();
  }

  function syncFocusUi() {
    const focusKey = state.focusUser;
    const u = focusKey ? state.data?.users?.[focusKey] : null;
    const label = focusKey ? displayUser(focusKey) : "Sem dev";

    if (els.focusAvatarMini) {
      if (u?.avatarUrl) {
        els.focusAvatarMini.innerHTML = `<img src="${esc(u.avatarUrl)}" alt="${esc(label)}" />`;
      } else {
        els.focusAvatarMini.textContent = focusKey ? getInitials(displayUserFull(focusKey)) : "?";
      }
    }

    if (els.focusUserSelect && focusKey) {
      els.focusUserSelect.value = focusKey;
    }

    if (els.toggleFocusOnly) {
      els.toggleFocusOnly.textContent = focusKey ? `Apenas ${label}` : "Apenas em foco";
      els.toggleFocusOnly.classList.toggle("active", Boolean(focusKey && state.focusOnly));
      els.toggleFocusOnly.disabled = !focusKey;
    }

    if (els.userFilter) {
      els.userFilter.value = state.focusOnly && focusKey ? focusKey : "all";
    }

    const hmMeBtn = els.heatmapMode?.querySelector('button[data-mode="me"]');
    if (hmMeBtn) {
      hmMeBtn.textContent = focusKey ? label : "Dev em foco";
    }

    if (els.toggleTeam && state.data) {
      const teamLogins = getTeamLogins(state.data);
      const hasTeam = teamLogins.length > 0;
      els.toggleTeam.classList.toggle("hidden", !hasTeam);
      els.toggleTeam.classList.toggle("active", hasTeam && state.teamOnly);
      if (els.teamLabel) {
        els.teamLabel.textContent = state.teamOnly ? `Só time (${teamLogins.length})` : "Todos os devs";
      }
    }
  }

  function showTooltip(e, title, rows) {
    els.tooltip.innerHTML = `
      <div class="tt-title">${esc(title)}</div>
      ${rows.map((r) => `<div class="tt-row">${esc(r)}</div>`).join("")}
    `;
    els.tooltip.classList.remove("hidden");
    const pad = 14;
    const w = els.tooltip.offsetWidth || 200;
    const h = els.tooltip.offsetHeight || 60;
    let x = e.clientX + pad;
    let y = e.clientY + pad;
    if (x + w > window.innerWidth - 10) x = e.clientX - w - pad;
    if (y + h > window.innerHeight - 10) y = e.clientY - h - pad;
    els.tooltip.style.left = `${x}px`;
    els.tooltip.style.top = `${y}px`;
  }

  function hideTooltip() {
    els.tooltip.classList.add("hidden");
  }

  function computeContext() {
    const d = state.data;
    const cutoff = getPeriodCutoff(state.period, d.generatedAt);
    const repoMap = new Map(d.repos.map((r) => [r.name, r]));
    const domainMap = new Map(d.domains.map((dom) => [dom.id, dom]));

    const scopedRepos = d.repos.filter((r) => {
      if (state.domain !== "all" && r.domainId !== state.domain) return false;
      if (state.repo !== "all" && r.name !== state.repo) return false;
      return true;
    });
    const scopedRepoSet = new Set(scopedRepos.map((r) => r.name));

    const inPeriod = (iso) => {
      if (!cutoff) return true;
      if (!iso) return false;
      return new Date(iso) >= cutoff;
    };

    const orgCommits = d.commits.filter(
      (c) => scopedRepoSet.has(c.r) && isUserAllowed(c.a) && inPeriod(c.dt)
    );
    const orgPrs = d.prs.filter(
      (p) => scopedRepoSet.has(p.r) && isUserAllowed(p.a) && inPeriod(p.cAt)
    );

    const orgReviews = [];
    orgPrs.forEach((p) => {
      (p.reviews || []).forEach((rev) => {
        if (isUserAllowed(rev.a) && inPeriod(rev.dt || p.cAt)) {
          orgReviews.push({ ...rev, r: p.r, prAuthor: p.a });
        }
      });
    });

    const matchesUser = (key) => !state.focusOnly || !state.focusUser || key === state.focusUser;
    const viewCommits = orgCommits.filter((c) => matchesUser(c.a));
    const viewPrs = orgPrs.filter((p) => matchesUser(p.a));
    const viewReviews = orgReviews.filter((rev) => matchesUser(rev.a));

    return {
      d,
      cutoff,
      repoMap,
      domainMap,
      scopedRepos,
      scopedRepoSet,
      orgCommits,
      orgPrs,
      orgReviews,
      viewCommits,
      viewPrs,
      viewReviews
    };
  }

  function populateFilterControls() {
    const d = state.data;
    const repoCountByDom = {};
    d.repos.forEach((r) => {
      repoCountByDom[r.domainId] = (repoCountByDom[r.domainId] || 0) + 1;
    });

    const domainTabs = [
      { id: "all", label: "Todos", color: "#A1A1AA", count: d.repos.length },
      ...d.domains.map((dom) => ({
        id: dom.id,
        label: dom.label,
        color: dom.color,
        count: repoCountByDom[dom.id] || 0
      }))
    ];

    els.domainFilters.innerHTML = domainTabs
      .map(
        (tab) => `
        <button type="button" class="domain-tab ${state.domain === tab.id ? "active" : ""}" data-domain="${esc(tab.id)}">
          <span class="lang-dot" style="background:${esc(tab.color)}"></span>
          <span>${esc(tab.label)}</span>
          <span class="pill-count">${tab.count}</span>
        </button>`
      )
      .join("");

    els.domainFilters.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.domain = btn.dataset.domain;
        state.repo = "all";
        populateRepoSelect();
        renderAll();
      });
    });

    populateRepoSelect();
    populateUserSelect();
    syncFocusUi();
  }

  function populateRepoSelect() {
    const repos = state.data.repos
      .filter((r) => state.domain === "all" || r.domainId === state.domain)
      .sort((a, b) => b.commitCount - a.commitCount);

    const options = [`<option value="all">Todos os repos (${repos.length})</option>`];
    repos.forEach((r) => {
      options.push(
        `<option value="${esc(r.name)}" ${state.repo === r.name ? "selected" : ""}>${esc(
          displayRepo(r.name)
        )} (${r.commitCount})</option>`
      );
    });
    els.repoFilter.innerHTML = options.join("");
  }

  function populateUserSelect() {
    const keys = getSortedAllowedUsers();

    const filterOptions = [`<option value="all">Todos os devs (${keys.length})</option>`];
    const focusOptions = [];

    keys.forEach((k) => {
      const focused = isFocusedKey(k);
      const label = displayUser(k);
      filterOptions.push(
        `<option value="${esc(k)}" ${state.focusOnly && focused ? "selected" : ""}>${esc(label)}${
          focused ? " (em foco)" : ""
        }</option>`
      );
      if (!state.data.users[k]?.isBot || focused) {
        focusOptions.push(
          `<option value="${esc(k)}" ${focused ? "selected" : ""}>${esc(label)}</option>`
        );
      }
    });

    if (!focusOptions.length) {
      focusOptions.push(`<option value="">Sem devs no escopo</option>`);
    }

    els.userFilter.innerHTML = filterOptions.join("");
    if (els.focusUserSelect) {
      els.focusUserSelect.innerHTML = focusOptions.join("");
    }
  }

  /* Card 1: Focus Dev vs Org + Concentric Orbital Radar */
  function renderMeCard(ctx) {
    const focusKey = state.focusUser;
    if (!focusKey || !ctx.d.users[focusKey]) {
      els.meHeading.textContent = "Perfil em foco";
      els.meRankBadge.textContent = "Sem dev";
      els.meTripleMetrics.innerHTML = `
        <div class="metric-col"><span class="m-label">Commits</span><span class="m-val">0</span><span class="m-sub">—</span></div>
        <div class="metric-col"><span class="m-label">Pull requests</span><span class="m-val">0</span><span class="m-sub">—</span></div>
        <div class="metric-col"><span class="m-label">Reviews</span><span class="m-val">0</span><span class="m-sub">—</span></div>
      `;
      els.meOrbitalStage.innerHTML = `<div class="orbital-hub">?</div>`;
      return;
    }

    const meCommits = ctx.orgCommits.filter((c) => c.a === focusKey);
    const mePrs = ctx.orgPrs.filter((p) => p.a === focusKey);
    const meReviews = ctx.orgReviews.filter((r) => r.a === focusKey);

    const totalCommits = ctx.orgCommits.length;
    const totalPrs = ctx.orgPrs.length;
    const totalReviews = ctx.orgReviews.length;

    const commitShare = totalCommits ? ((meCommits.length / totalCommits) * 100).toFixed(1) : "0.0";
    const prShare = totalPrs ? ((mePrs.length / totalPrs) * 100).toFixed(1) : "0.0";
    const revShare = totalReviews ? ((meReviews.length / totalReviews) * 100).toFixed(1) : "0.0";

    const byUser = {};
    ctx.orgCommits.forEach((c) => {
      byUser[c.a] = (byUser[c.a] || 0) + 1;
    });
    const ranked = Object.entries(byUser).sort((a, b) => b[1] - a[1]);
    const rankIdx = ranked.findIndex(([k]) => k === focusKey);

    const focusFullName = displayUserFull(focusKey);
    els.meHeading.textContent = focusFullName;
    els.meRankBadge.textContent =
      rankIdx >= 0 ? `#${rankIdx + 1} de ${ranked.length}` : "Sem commits";

    const scopeNoun = getTeamLogins(ctx.d).length > 0 && state.teamOnly ? "do time" : "da org";
    els.meTripleMetrics.innerHTML = `
      <div class="metric-col">
        <span class="m-label">Commits</span>
        <span class="m-val c-accent">${fmtNum(meCommits.length)}</span>
        <span class="m-sub">${commitShare}% ${scopeNoun}</span>
      </div>
      <div class="metric-col">
        <span class="m-label">Pull requests</span>
        <span class="m-val c-emerald">${fmtNum(mePrs.length)}</span>
        <span class="m-sub">${prShare}% ${scopeNoun}</span>
      </div>
      <div class="metric-col">
        <span class="m-label">Reviews</span>
        <span class="m-val">${fmtNum(meReviews.length)}</span>
        <span class="m-sub">${revShare}% ${scopeNoun}</span>
      </div>
    `;

    const domTally = {};
    ctx.d.domains.forEach((dom) => {
      domTally[dom.id] = {
        label: dom.label.replace(" & Auth", "").replace(" & DevOps", ""),
        color: dom.color,
        count: 0
      };
    });
    meCommits.forEach((c) => {
      const domId = ctx.repoMap.get(c.r)?.domainId;
      if (domId && domTally[domId]) domTally[domId].count++;
    });
    mePrs.forEach((p) => {
      const domId = ctx.repoMap.get(p.r)?.domainId;
      if (domId && domTally[domId]) domTally[domId].count++;
    });

    const activeDoms = Object.entries(domTally)
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 4);

    const slots = [
      { left: 22, top: 64 },
      { left: 37, top: 30 },
      { left: 66, top: 32 },
      { left: 80, top: 66 }
    ];

    const pillsHtml = activeDoms
      .map(([domId, info], idx) => {
        const pos = slots[idx] || slots[0];
        return `
          <div class="orbital-node-pill" style="left:${pos.left}%;top:${pos.top}%;" data-domain-jump="${esc(domId)}">
            <span class="lang-dot" style="background:${esc(info.color)}"></span>
            <span>${esc(info.label)}</span>
            <span style="font-family:var(--font-mono);color:var(--ink-secondary);">${info.count}</span>
          </div>
        `;
      })
      .join("");

    const focusAvatar = ctx.d.users[focusKey]?.avatarUrl;
    const initials = getInitials(focusFullName);
    els.meOrbitalStage.innerHTML = `
      <svg viewBox="0 0 360 174" preserveAspectRatio="none" aria-hidden="true">
        <circle cx="180" cy="176" r="56" fill="none" stroke="rgba(255,255,255,0.08)" />
        <circle cx="180" cy="176" r="96" fill="none" stroke="rgba(255,255,255,0.06)" />
        <circle cx="180" cy="176" r="136" fill="none" stroke="rgba(255,255,255,0.045)" />
      </svg>
      ${pillsHtml}
      <div class="orbital-hub" title="${esc(displayUser(focusKey))}">${
        focusAvatar ? `<img src="${esc(focusAvatar)}" alt="${esc(displayUser(focusKey))}" />` : esc(initials)
      }</div>
    `;
  }

  /* Card 2: Org Summary + Stacked Interactive Domain Layers */
  function renderOrgSummary(ctx) {
    const commits = ctx.viewCommits;
    const prs = ctx.viewPrs;
    const merged = prs.filter((p) => p.st === "MERGED");
    const cycleHours = merged
      .map((p) => (new Date(p.mAt) - new Date(p.cAt)) / 3_600_000)
      .filter((h) => Number.isFinite(h) && h >= 0);
    const avgCycle = cycleHours.length
      ? cycleHours.reduce((a, b) => a + b, 0) / cycleHours.length
      : null;

    const addTotal = commits.reduce((s, c) => s + (c.add || 0), 0);
    const activeUsers = new Set([...commits.map((c) => c.a), ...prs.map((p) => p.a)]).size;
    els.scopeSummaryLabel.textContent = `${ctx.scopedRepos.length} repos · ${activeUsers} devs`;

    els.orgTripleMetrics.innerHTML = `
      <div class="metric-col">
        <span class="m-label">Commits</span>
        <span class="m-val">${fmtNum(commits.length)}</span>
        <span class="m-sub c-emerald">+${fmtCompact(addTotal)} linhas</span>
      </div>
      <div class="metric-col">
        <span class="m-label">PRs mergeadas</span>
        <span class="m-val c-emerald">${fmtNum(merged.length)}</span>
        <span class="m-sub">de ${fmtNum(prs.length)} abertas</span>
      </div>
      <div class="metric-col">
        <span class="m-label">Cycle time</span>
        <span class="m-val c-accent">${fmtHours(avgCycle)}</span>
        <span class="m-sub">média até merge</span>
      </div>
    `;

    const domStats = ctx.d.domains.map((dom) => ({
      id: dom.id,
      label: dom.label,
      color: dom.color,
      commits: 0,
      prs: 0
    }));
    const domMap = new Map(domStats.map((x) => [x.id, x]));
    commits.forEach((c) => {
      const domId = ctx.repoMap.get(c.r)?.domainId;
      if (domId && domMap.has(domId)) domMap.get(domId).commits++;
    });
    prs.forEach((p) => {
      const domId = ctx.repoMap.get(p.r)?.domainId;
      if (domId && domMap.has(domId)) domMap.get(domId).prs++;
    });

    const maxCommits = Math.max(1, ...domStats.map((d) => d.commits));
    els.orgStackedLayers.innerHTML = domStats
      .sort((a, b) => b.commits - a.commits)
      .slice(0, 4)
      .map((dom) => {
        const pct = (dom.commits / maxCommits) * 100;
        const isActive = state.domain === dom.id;
        return `
          <div class="layer-card ${isActive ? "active" : ""}" data-domain-layer="${esc(dom.id)}">
            <div class="layer-card-left">
              <div class="layer-name-row">
                <span style="display:inline-flex;align-items:center;gap:6px;"><i class="lang-dot" style="background:${esc(dom.color)}"></i>${esc(dom.label)}</span>
                <span>${fmtNum(dom.commits)} commits · ${fmtNum(dom.prs)} PRs</span>
              </div>
              <div class="layer-track">
                <div class="layer-fill" style="width:${pct.toFixed(1)}%;background:${esc(dom.color)}"></div>
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    els.orgStackedLayers.querySelectorAll("[data-domain-layer]").forEach((card) => {
      card.addEventListener("click", () => {
        const id = card.dataset.domainLayer;
        state.domain = state.domain === id ? "all" : id;
        state.repo = "all";
        populateRepoSelect();
        renderAll();
      });
    });
  }

  /* Card 3: Capsule Stacked Bars matching "Daily Transactions" */
  function renderRhythm(ctx) {
    const days = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
    const orgByDay = new Array(7).fill(0);
    const meByDay = new Array(7).fill(0);
    const byHour = new Array(24).fill(0);
    const focusKey = state.focusUser;
    const focusLabel = focusKey ? displayUser(focusKey) : "Em foco";

    ctx.viewCommits.forEach((c) => {
      if (!c.dt) return;
      const dt = new Date(c.dt);
      orgByDay[dt.getDay()]++;
      if (focusKey && c.a === focusKey) meByDay[dt.getDay()]++;
      byHour[dt.getHours()]++;
    });

    const maxDay = Math.max(1, ...orgByDay);
    const peakIdx = orgByDay.indexOf(Math.max(...orgByDay));
    const peakHour = byHour.indexOf(Math.max(...byHour));
    els.peakDayBadge.textContent = ctx.viewCommits.length ? `Pico ${days[peakIdx]}` : "—";

    els.rhythmChart.innerHTML = `
      <div class="capsule-grid">
        ${days
          .map((label, i) => {
            const total = orgByDay[i];
            const me = meByDay[i];
            const rest = Math.max(0, total - me);
            const hRest = (rest / maxDay) * 100;
            const hMe = (me / maxDay) * 100;
            const isPeak = total > 0 && i === peakIdx;
            return `
              <div class="capsule-col ${isPeak ? "is-peak" : ""}" data-day="${i}">
                ${isPeak ? `<span class="capsule-peak-pill">${fmtNum(total)}</span>` : ""}
                <div class="capsule-stack">
                  ${rest > 0 ? `<div class="cap-seg cap-seg-org" style="height:${Math.max(8, hRest).toFixed(1)}%"></div>` : ""}
                  ${me > 0 ? `<div class="cap-seg cap-seg-me" style="height:${Math.max(6, hMe).toFixed(1)}%"></div>` : ""}
                  ${total === 0 ? `<div class="cap-seg cap-seg-org" style="height:6%"></div>` : ""}
                </div>
                <span class="capsule-day">${label}</span>
              </div>
            `;
          })
          .join("")}
      </div>
      <div class="capsule-legend">
        <div class="capsule-legend-dots">
          <span class="dot-swatch"><i style="background:rgba(255,255,255,0.25)"></i>Equipe</span>
          <span class="dot-swatch"><i style="background:var(--accent)"></i>${esc(focusLabel)}</span>
        </div>
        <span style="font-family:var(--font-mono);font-size:11px;">Pico ${String(peakHour).padStart(2, "0")}h</span>
      </div>
    `;

    els.rhythmChart.querySelectorAll(".capsule-col").forEach((col) => {
      const i = Number(col.dataset.day);
      col.addEventListener("mousemove", (e) => {
        const rows = [`Total escopo: ${fmtNum(orgByDay[i])} commits`];
        if (focusKey) rows.push(`${focusLabel}: ${fmtNum(meByDay[i])} commits`);
        showTooltip(e, days[i], rows);
      });
      col.addEventListener("mouseleave", hideTooltip);
    });
  }

  /* Card 4: Bezier Flow Ribbons (Domain -> Top Repos) matching Sankey card in Image 1 */
  function renderDomainFlow(ctx) {
    const commits = ctx.viewCommits;
    const focusKey = state.focusUser;
    const focusLabel = focusKey ? displayUser(focusKey) : "Em foco";

    const myTotal = focusKey ? commits.filter((c) => c.a === focusKey).length : 0;
    els.flowHeadlineStats.innerHTML = `
      <div><span>Commits</span><strong>${fmtNum(commits.length)}</strong></div>
      <div><span>${esc(focusLabel)}</span><strong>${fmtNum(myTotal)}</strong></div>
    `;

    if (!commits.length) {
      els.domainFlowChart.innerHTML = `<div style="padding:70px 0;text-align:center;color:var(--ink-muted);">Sem atividade no filtro atual.</div>`;
      return;
    }

    const domTotals = ctx.d.domains.map((dom) => ({
      id: dom.id,
      label: dom.label.replace(" & Auth", "").replace(" & DevOps", ""),
      color: dom.color,
      count: 0
    }));
    const domMap = new Map(domTotals.map((x) => [x.id, x]));
    const repoCounts = {};
    commits.forEach((c) => {
      const domId = ctx.repoMap.get(c.r)?.domainId;
      if (domId && domMap.has(domId)) domMap.get(domId).count++;
      repoCounts[c.r] = (repoCounts[c.r] || 0) + 1;
    });

    const leftNodes = domTotals.filter((d) => d.count > 0).sort((a, b) => b.count - a.count).slice(0, 4);
    // Pick the top repository for each active left domain so every domain node has a connected flow ribbon
    const rightNodes = leftNodes
      .map((dom) => {
        const topRepo = Object.entries(repoCounts)
          .filter(([name]) => ctx.repoMap.get(name)?.domainId === dom.id)
          .sort((a, b) => b[1] - a[1])[0];
        if (!topRepo) return null;
        return {
          name: topRepo[0],
          label: displayRepo(topRepo[0]),
          domainId: dom.id,
          count: topRepo[1]
        };
      })
      .filter(Boolean);

    if (!leftNodes.length || !rightNodes.length) {
      els.domainFlowChart.innerHTML = `<div style="padding:70px 0;text-align:center;color:var(--ink-muted);">Sem dados suficientes para fluxo.</div>`;
      return;
    }

    const W = 600;
    const H = 215;
    const leftX = 114;
    const rightX = 390;

    const yPos = (idx, total) => 30 + ((idx + 0.5) / total) * (H - 52);
    const leftMap = new Map(leftNodes.map((n, i) => [n.id, { ...n, y: yPos(i, leftNodes.length) }]));

    const paths = [];
    const maxRight = Math.max(1, ...rightNodes.map((r) => r.count));
    rightNodes.forEach((rn, rIdx) => {
      const ry = yPos(rIdx, rightNodes.length);
      const ln = leftMap.get(rn.domainId) || leftNodes.map((n, i) => ({ ...n, y: yPos(i, leftNodes.length) }))[0];
      const ly = ln.y;
      const c1x = leftX + (rightX - leftX) * 0.45;
      const c2x = leftX + (rightX - leftX) * 0.55;
      const strokeW = Math.max(2.5, Math.min(12, (rn.count / maxRight) * 11));
      const domColor = ln.color || state.accentColor;
      paths.push(`
        <path d="M ${leftX} ${ly.toFixed(1)} C ${c1x.toFixed(1)} ${ly.toFixed(1)}, ${c2x.toFixed(1)} ${ry.toFixed(1)}, ${rightX} ${ry.toFixed(1)}"
          fill="none" stroke="${esc(domColor)}" stroke-opacity="0.16" stroke-width="${strokeW.toFixed(1)}" stroke-linecap="round"/>
        <path d="M ${leftX} ${ly.toFixed(1)} C ${c1x.toFixed(1)} ${ly.toFixed(1)}, ${c2x.toFixed(1)} ${ry.toFixed(1)}, ${rightX} ${ry.toFixed(1)}"
          fill="none" stroke="${esc(domColor)}" stroke-opacity="0.65" stroke-width="1.3" stroke-linecap="round"/>
      `);
    });

    const leftSvg = Array.from(leftMap.values())
      .map(
        (n) => `
        <g>
          <rect x="4" y="${(n.y - 13).toFixed(1)}" width="106" height="26" rx="8" fill="#18181c" stroke="rgba(255,255,255,0.1)"/>
          <text x="14" y="${(n.y + 4).toFixed(1)}" fill="#F4F4F6" font-size="11" font-family="Plus Jakarta Sans">${esc(n.label)}</text>
          <circle cx="${leftX}" cy="${n.y.toFixed(1)}" r="3.8" fill="${esc(n.color)}"/>
        </g>`
      )
      .join("");

    const rightSvg = rightNodes
      .map((rn, idx) => {
        const ry = yPos(idx, rightNodes.length);
        const domColor = leftMap.get(rn.domainId)?.color || state.accentColor;
        const shortName = rn.label.length > 18 ? `${rn.label.slice(0, 16)}…` : rn.label;
        return `
        <g class="flow-repo-node" data-repo="${esc(rn.name)}" style="cursor:pointer;">
          <circle cx="${rightX}" cy="${ry.toFixed(1)}" r="3.8" fill="${esc(domColor)}"/>
          <rect x="${rightX + 8}" y="${(ry - 14).toFixed(1)}" width="196" height="28" rx="9" fill="#18181c" stroke="rgba(255,255,255,0.1)"/>
          <text x="${rightX + 18}" y="${(ry + 4).toFixed(1)}" fill="#F4F4F6" font-size="10.5" font-family="Plus Jakarta Sans">${esc(shortName)}</text>
          <text x="${rightX + 194}" y="${(ry + 4).toFixed(1)}" text-anchor="end" fill="#A1A1AA" font-size="10.5" font-family="JetBrains Mono">${fmtNum(rn.count)}</text>
        </g>`;
      })
      .join("");

    els.domainFlowChart.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" width="100%" height="215" preserveAspectRatio="xMidYMid meet">
        ${paths.join("")}
        ${leftSvg}
        ${rightSvg}
      </svg>
    `;

    els.domainFlowChart.querySelectorAll(".flow-repo-node").forEach((g) => {
      g.addEventListener("click", () => {
        const rName = g.dataset.repo;
        state.repo = state.repo === rName ? "all" : rName;
        els.repoFilter.value = state.repo;
        renderAll();
      });
    });
  }

  /* Smooth Catmull-Rom -> Cubic Bezier SVG Path */
  function buildSmoothPath(pts) {
    if (!pts.length) return "";
    if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[Math.min(pts.length - 1, i + 2)];
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    }
    return d;
  }

  /* Card 5: Monochrome Spline Chart matching "Cash Flow" in Image 1 */
  function renderVelocityChart(ctx) {
    const isPrMode = state.velocityMode === "prs";
    const items = isPrMode ? ctx.viewPrs.filter((p) => p.st === "MERGED" && p.mAt) : ctx.viewCommits;
    const focusKey = state.focusUser;
    const focusLabel = focusKey ? displayUser(focusKey) : "Em foco";

    if (!items.length) {
      els.velocityChart.innerHTML = `<div style="padding:70px 0;text-align:center;color:var(--ink-muted);">Sem atividade no filtro selecionado.</div>`;
      return;
    }

    const useMonthly = state.period === "1y" || state.period === "all";
    const bucketKey = (iso) => {
      const d = new Date(iso);
      if (useMonthly) {
        return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
      }
      const day = (d.getUTCDay() + 6) % 7;
      const mon = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day));
      return mon.toISOString().slice(0, 10);
    };

    const buckets = new Map();
    const ensure = (k) => {
      if (!buckets.has(k)) buckets.set(k, { key: k, org: 0, me: 0 });
      return buckets.get(k);
    };

    items.forEach((item) => {
      const dt = isPrMode ? item.mAt : item.dt;
      if (!dt) return;
      const b = ensure(bucketKey(dt));
      b.org++;
      if (focusKey && item.a === focusKey) b.me++;
    });

    const series = Array.from(buckets.values()).sort((a, b) => a.key.localeCompare(b.key)).slice(-20);
    const maxVal = Math.max(1, ...series.map((s) => s.org));

    const W = 560;
    const H = 215;
    const padL = 38;
    const padR = 16;
    const padT = 30;
    const padB = 26;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;

    const xFor = (i) =>
      series.length === 1 ? padL + innerW / 2 : padL + (i / (series.length - 1)) * innerW;
    const yFor = (v) => padT + innerH - (v / maxVal) * innerH;

    const orgPts = series.map((s, i) => ({ x: xFor(i), y: yFor(s.org) }));
    const mePts = series.map((s, i) => ({ x: xFor(i), y: yFor(s.me) }));

    const orgPath = buildSmoothPath(orgPts);
    const mePath = buildSmoothPath(mePts);
    const areaPath = `${orgPath} L ${orgPts[orgPts.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${orgPts[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`;

    const peakIdx = series.reduce((best, s, idx) => (s.org > series[best].org ? idx : best), 0);
    const peakPt = orgPts[peakIdx];
    const peakVal = series[peakIdx].org;

    const gridLines = [0.25, 0.5, 0.75, 1].map((f) => {
      const y = padT + innerH * (1 - f);
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,0.05)" />
        <text x="${padL - 8}" y="${(y + 3).toFixed(1)}" text-anchor="end" fill="#6E6E77" font-size="10" font-family="JetBrains Mono">${Math.round(maxVal * f)}</text>
      `;
    });

    const labelStep = Math.max(1, Math.ceil(series.length / 6));
    const xLabels = series
      .map((s, idx) => {
        if (idx % labelStep !== 0 && idx !== series.length - 1) return "";
        return `<text x="${xFor(idx).toFixed(1)}" y="${H - 6}" text-anchor="middle" fill="#6E6E77" font-size="10" font-family="JetBrains Mono">${esc(s.key.slice(2))}</text>`;
      })
      .join("");

    const pillW = Math.max(46, String(fmtNum(peakVal)).length * 8 + 18);
    const pillX = Math.min(W - padR - pillW, Math.max(padL, peakPt.x - pillW / 2));

    const hitZones = series
      .map((s, idx) => {
        const x = xFor(idx);
        const zoneW = innerW / Math.max(1, series.length);
        return `<rect class="spline-hit" data-idx="${idx}" x="${(x - zoneW / 2).toFixed(1)}" y="${padT}" width="${zoneW.toFixed(1)}" height="${innerH}" fill="transparent" style="cursor:crosshair;"/>`;
      })
      .join("");

    els.velocityChart.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" width="100%" height="215" preserveAspectRatio="none">
        <defs>
          <linearGradient id="monoSplineFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${esc(state.accentColor)}" stop-opacity="0.18"/>
            <stop offset="100%" stop-color="${esc(state.accentColor)}" stop-opacity="0.0"/>
          </linearGradient>
        </defs>
        ${gridLines.join("")}
        <path d="${areaPath}" fill="url(#monoSplineFill)"/>
        <path d="${mePath}" fill="none" stroke="${esc(state.accentColor)}" stroke-width="1.8" stroke-dasharray="4 4"/>
        <path d="${orgPath}" fill="none" stroke="rgba(255,255,255,0.9)" stroke-width="2" stroke-linecap="round"/>
        <line x1="${peakPt.x.toFixed(1)}" y1="${peakPt.y.toFixed(1)}" x2="${peakPt.x.toFixed(1)}" y2="${(padT + innerH).toFixed(1)}" stroke="${esc(state.accentColor)}" stroke-opacity="0.7" stroke-width="1.3"/>
        <circle cx="${peakPt.x.toFixed(1)}" cy="${peakPt.y.toFixed(1)}" r="4.5" fill="#121215" stroke="${esc(state.accentColor)}" stroke-width="2.2"/>
        <rect x="${pillX.toFixed(1)}" y="${Math.max(2, peakPt.y - 26).toFixed(1)}" width="${pillW}" height="20" rx="10" fill="#18181c" stroke="${esc(state.accentColor)}" stroke-opacity="0.65"/>
        <text x="${(pillX + pillW / 2).toFixed(1)}" y="${Math.max(15, peakPt.y - 12).toFixed(1)}" text-anchor="middle" fill="#FFFFFF" font-size="10.5" font-family="JetBrains Mono" font-weight="600">${fmtNum(peakVal)}</text>
        ${xLabels}
        ${hitZones}
      </svg>
    `;

    els.velocityChart.querySelectorAll(".spline-hit").forEach((rect) => {
      const s = series[Number(rect.dataset.idx)];
      rect.addEventListener("mousemove", (e) => {
        const rows = [`${isPrMode ? "PRs mergeadas" : "Commits"}: ${fmtNum(s.org)}`];
        if (focusKey) rows.push(`${focusLabel}: ${fmtNum(s.me)}`);
        showTooltip(e, useMonthly ? `Mês ${s.key}` : `Semana ${s.key}`, rows);
      });
      rect.addEventListener("mouseleave", hideTooltip);
    });
  }

  function renderHeatmap(ctx) {
    const focusKey = state.focusUser;
    const onlyFocus = state.heatmapMode === "me" && Boolean(focusKey);
    const daily = new Map();

    const bump = (iso, field) => {
      if (!iso) return;
      const key = iso.slice(0, 10);
      if (!daily.has(key)) daily.set(key, { commits: 0, prs: 0, reviews: 0, total: 0 });
      const row = daily.get(key);
      row[field]++;
      row.total++;
    };

    const baseCommits = onlyFocus ? ctx.orgCommits.filter((c) => c.a === focusKey) : ctx.viewCommits;
    const basePrs = onlyFocus ? ctx.orgPrs.filter((p) => p.a === focusKey) : ctx.viewPrs;
    const baseReviews = onlyFocus ? ctx.orgReviews.filter((r) => r.a === focusKey) : ctx.viewReviews;

    baseCommits.forEach((c) => bump(c.dt, "commits"));
    basePrs.forEach((p) => bump(p.cAt, "prs"));
    baseReviews.forEach((r) => bump(r.dt, "reviews"));

    const end = ctx.d.generatedAt ? new Date(ctx.d.generatedAt) : new Date();
    const endUtc = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));
    const startUtc = new Date(endUtc.getTime() - 364 * 86_400_000);
    startUtc.setUTCDate(startUtc.getUTCDate() - startUtc.getUTCDay());

    const cells = [];
    const totals = [];
    for (let d = new Date(startUtc); d <= endUtc; d.setUTCDate(d.getUTCDate() + 1)) {
      const key = d.toISOString().slice(0, 10);
      const entry = daily.get(key) || { commits: 0, prs: 0, reviews: 0, total: 0 };
      if (entry.total > 0) totals.push(entry.total);
      cells.push({ key, ...entry });
    }

    const maxTotal = Math.max(1, ...totals);
    const levelFor = (n) => {
      if (n <= 0) return "l0";
      const r = n / maxTotal;
      if (r < 0.25) return "l1";
      if (r < 0.5) return "l2";
      if (r < 0.75) return "l3";
      return "l4";
    };

    els.heatmapGrid.innerHTML = cells
      .map((c, idx) => `<div class="hm-day hm-cell ${levelFor(c.total)}" data-idx="${idx}"></div>`)
      .join("");

    els.heatmapGrid.querySelectorAll(".hm-day").forEach((el) => {
      const c = cells[Number(el.dataset.idx)];
      el.addEventListener("mousemove", (e) => {
        showTooltip(e, c.key, [
          `Commits: ${c.commits}`,
          `PRs abertas: ${c.prs}`,
          `Reviews: ${c.reviews}`
        ]);
      });
      el.addEventListener("mouseleave", hideTooltip);
    });
  }

  function renderPrAnalytics(ctx) {
    const prs = ctx.viewPrs;
    const merged = prs.filter((p) => p.st === "MERGED");
    const open = prs.filter((p) => p.st === "OPEN");
    const closed = prs.filter((p) => p.st === "CLOSED");

    const mergeRate = prs.length ? ((merged.length / prs.length) * 100).toFixed(0) : 0;
    els.prMergeRateBadge.textContent = `${mergeRate}% taxa de merge`;

    const hours = merged
      .map((p) => (new Date(p.mAt) - new Date(p.cAt)) / 3_600_000)
      .filter((h) => Number.isFinite(h) && h >= 0)
      .sort((a, b) => a - b);

    const avgH = hours.length ? hours.reduce((a, b) => a + b, 0) / hours.length : null;
    const medH = hours.length ? hours[Math.floor(hours.length / 2)] : null;
    const avgSize = prs.length
      ? Math.round(prs.reduce((s, p) => s + (p.add || 0) + (p.del || 0), 0) / prs.length)
      : 0;
    const avgFiles = prs.length
      ? (prs.reduce((s, p) => s + (p.files || 0), 0) / prs.length).toFixed(1)
      : "0";

    const buckets = [
      { label: "< 1h", count: hours.filter((h) => h < 1).length },
      { label: "1h – 6h", count: hours.filter((h) => h >= 1 && h < 6).length },
      { label: "6h – 24h", count: hours.filter((h) => h >= 6 && h < 24).length },
      { label: "1d – 3d", count: hours.filter((h) => h >= 24 && h < 72).length },
      { label: "3d+", count: hours.filter((h) => h >= 72).length }
    ];
    const maxB = Math.max(1, ...buckets.map((b) => b.count));

    const anchor = ctx.d.generatedAt ? new Date(ctx.d.generatedAt) : new Date();
    const oldestOpen = [...open].sort((a, b) => new Date(a.cAt) - new Date(b.cAt)).slice(0, 4);

    els.prAnalytics.innerHTML = `
      <div class="stat-strip">
        <div class="stat-box">
          <div class="lbl">Merged / Open / Closed</div>
          <div class="num"><span class="c-emerald">${merged.length}</span> / <span class="c-amber">${open.length}</span> / <span class="c-rose">${closed.length}</span></div>
          <div class="hint">${fmtNum(prs.length)} PRs no escopo</div>
        </div>
        <div class="stat-box">
          <div class="lbl">Mediana / Média merge</div>
          <div class="num">${fmtHours(medH)} / <span class="c-accent">${fmtHours(avgH)}</span></div>
          <div class="hint">${hours.length} merges</div>
        </div>
        <div class="stat-box">
          <div class="lbl">Tamanho médio</div>
          <div class="num">${fmtCompact(avgSize)} LOC</div>
          <div class="hint">${avgFiles} arquivos por PR</div>
        </div>
      </div>

      <div class="subpanel">
        <span class="subpanel-title">Distribuição de cycle time</span>
        ${buckets
          .map(
            (b) => `
          <div class="bucket-row">
            <span class="bucket-label">${b.label}</span>
            <div class="bucket-track"><div class="bucket-fill" style="width:${((b.count / maxB) * 100).toFixed(1)}%;background:var(--sem-emerald)"></div></div>
            <span class="bucket-val">${b.count}</span>
          </div>`
          )
          .join("")}
      </div>

      <div class="subpanel">
        <span class="subpanel-title">PRs abertos há mais tempo (${open.length})</span>
        <div class="open-pr-list">
          ${
            oldestOpen.length
              ? oldestOpen
                  .map((p) => {
                    const ageDays = Math.max(0, Math.round((anchor - new Date(p.cAt)) / 86_400_000));
                    const label = state.privacyMode
                      ? `${displayRepo(p.r)} #${p.n}`
                      : `${p.r} #${p.n} — ${p.title}`;
                    return `
                    <div class="open-pr-item">
                      <span class="pr-title" title="${esc(label)}">${esc(label)}</span>
                      <span class="pr-meta">${ageDays}d · ${esc(displayUser(p.a))}</span>
                    </div>`;
                  })
                  .join("")
              : `<span style="color:var(--ink-muted);font-size:12px;">Nenhum PR aberto no escopo atual.</span>`
          }
        </div>
      </div>
    `;
  }

  function renderReviewAnalytics(ctx) {
    const reviews = ctx.viewReviews;
    const approved = reviews.filter((r) => r.st === "APPROVED").length;
    const changes = reviews.filter((r) => r.st === "CHANGES_REQUESTED").length;
    const commented = reviews.filter((r) => r.st === "COMMENTED").length;
    const totalComments = ctx.viewPrs.reduce((s, p) => s + (p.comments || 0), 0);

    els.reviewTotalBadge.textContent = `${fmtNum(reviews.length)} reviews`;
    const approvalPct = reviews.length ? ((approved / reviews.length) * 100).toFixed(0) : 0;

    const revTally = {};
    ctx.viewReviews.forEach((r) => {
      revTally[r.a] = (revTally[r.a] || 0) + 1;
    });
    const topReviewers = Object.entries(revTally).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const maxRev = Math.max(1, ...topReviewers.map((r) => r[1]));

    const reviewStates = [
      { label: "Aprovados", count: approved },
      { label: "Comentados", count: commented },
      { label: "Alterações", count: changes }
    ];
    const maxSt = Math.max(1, ...reviewStates.map((s) => s.count));

    els.reviewAnalytics.innerHTML = `
      <div class="stat-strip">
        <div class="stat-box">
          <div class="lbl">Aprovações</div>
          <div class="num c-emerald">${fmtNum(approved)}</div>
          <div class="hint">${approvalPct}% dos reviews</div>
        </div>
        <div class="stat-box">
          <div class="lbl">Alterações pedidas</div>
          <div class="num c-amber">${fmtNum(changes)}</div>
          <div class="hint">revisões com bloqueio</div>
        </div>
        <div class="stat-box">
          <div class="lbl">Comentários</div>
          <div class="num c-accent">${fmtNum(totalComments)}</div>
          <div class="hint">${fmtNum(commented)} review comments</div>
        </div>
      </div>

      <div class="subpanel">
        <span class="subpanel-title">Veredictos de revisão</span>
        ${reviewStates
          .map(
            (s, i) => {
              const barColors = ["var(--sem-emerald)", "var(--accent)", "var(--sem-amber)"];
              return `
          <div class="bucket-row" style="grid-template-columns: 84px 1fr 44px;">
            <span class="bucket-label">${s.label}</span>
            <div class="bucket-track"><div class="bucket-fill" style="width:${((s.count / maxSt) * 100).toFixed(1)}%;background:${barColors[i] || "var(--accent)"}"></div></div>
            <span class="bucket-val">${s.count}</span>
          </div>`;
            }
          )
          .join("")}
      </div>

      <div class="subpanel">
        <span class="subpanel-title">Principais revisores</span>
        ${
          topReviewers.length
            ? topReviewers
                .map(([key, count]) => {
                  const isFocused = isFocusedKey(key);
                  return `
                  <div class="bucket-row" style="grid-template-columns: 118px 1fr 42px;">
                    <span class="bucket-label" style="${isFocused ? "color:var(--ink);font-weight:600;" : ""}">${esc(displayUser(key))}</span>
                    <div class="bucket-track"><div class="bucket-fill ${isFocused ? "bucket-fill-bright" : ""}" style="width:${((count / maxRev) * 100).toFixed(1)}%"></div></div>
                    <span class="bucket-val">${count}</span>
                  </div>`;
                })
                .join("")
            : `<span style="color:var(--ink-muted);font-size:12px;">Sem reviews no escopo selecionado.</span>`
        }
      </div>
    `;
  }

  function renderLeaderboard(ctx) {
    const board = new Map();
    const ensure = (k) => {
      if (!board.has(k)) {
        board.set(k, { key: k, commits: 0, prs: 0, reviews: 0, add: 0 });
      }
      return board.get(k);
    };

    ctx.orgCommits.forEach((c) => {
      const row = ensure(c.a);
      row.commits++;
      row.add += c.add || 0;
    });
    ctx.orgPrs.forEach((p) => ensure(p.a).prs++);
    ctx.orgReviews.forEach((r) => ensure(r.a).reviews++);

    // Ensure team members with 0 activity still appear in the leaderboard when team mode is active
    if (getTeamLogins(ctx.d).length > 0 && state.teamOnly) {
      getTeamLogins(ctx.d).forEach((login) => {
        if (ctx.d.users[login]) ensure(login);
      });
    }

    const q = state.searchQuery.trim().toLowerCase();
    const rows = Array.from(board.values())
      .filter((row) => !q || displayUser(row.key).toLowerCase().includes(q))
      .sort((a, b) => b.commits - a.commits || b.prs - a.prs || b.reviews - a.reviews);

    els.contributorsCount.textContent = `${rows.length} devs`;

    if (!rows.length) {
      els.leaderboardList.innerHTML = `<div style="padding:24px 0;color:var(--ink-muted);">Nenhum contribuidor encontrado.</div>`;
      return;
    }

    els.leaderboardList.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Dev</th>
            <th class="num">Commits</th>
            <th class="num">PRs</th>
            <th class="num">Rev</th>
            <th class="num">+LOC</th>
          </tr>
        </thead>
        <tbody>
          ${rows
            .map((row, idx) => {
              const u = ctx.d.users[row.key];
              const isFocused = isFocusedKey(row.key);
              const name = displayUser(row.key);
              const initials = getInitials(displayUserFull(row.key));
              const showImg = u?.avatarUrl && (!state.privacyMode || isFocused);
              const activeCls = isFocused ? "is-me" : "";
              return `
              <tr class="clickable ${activeCls}" data-user="${esc(row.key)}">
                <td>${idx + 1}</td>
                <td>
                  <div class="user-cell">
                    <span class="avatar">${showImg ? `<img src="${esc(u.avatarUrl)}" alt="" loading="lazy"/>` : esc(initials)}</span>
                    <span>${esc(name)}${isFocused ? " (em foco)" : ""}</span>
                  </div>
                </td>
                <td class="num">${fmtNum(row.commits)}</td>
                <td class="num">${fmtNum(row.prs)}</td>
                <td class="num">${fmtNum(row.reviews)}</td>
                <td class="num c-emerald">+${fmtCompact(row.add)}</td>
              </tr>`;
            })
            .join("")}
        </tbody>
      </table>
    `;

    els.leaderboardList.querySelectorAll("tr[data-user]").forEach((tr) => {
      tr.addEventListener("click", () => {
        const key = tr.dataset.user;
        if (state.focusOnly && state.focusUser === key) {
          state.focusOnly = false;
        } else {
          setFocusUser(key);
          state.focusOnly = true;
        }
        syncFocusUi();
        renderAll();
      });
    });
  }

  function renderSparklineSvg(points) {
    const max = Math.max(1, ...points);
    const W = 68;
    const H = 20;
    const coords = points.map((v, i) => {
      const x = (i / Math.max(1, points.length - 1)) * (W - 4) + 2;
      const y = H - 3 - (v / max) * (H - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    return `<svg class="spark-inline" viewBox="0 0 ${W} ${H}" aria-hidden="true"><polyline points="${coords.join(" ")}" fill="none" stroke="${esc(state.accentColor)}" stroke-opacity="0.85" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }

  function renderRepos(ctx) {
    const langSizes = {};
    const langColors = {};
    ctx.scopedRepos.forEach((r) => {
      (r.languages || []).forEach((l) => {
        langSizes[l.name] = (langSizes[l.name] || 0) + l.size;
        langColors[l.name] = l.color || "#71717A";
      });
    });
    const topLangs = Object.entries(langSizes).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const totalLangBytes = topLangs.reduce((s, [, sz]) => s + sz, 0) || 1;

    els.langBreakdown.innerHTML = topLangs.length
      ? `
      <div class="stacked-bar">
        ${topLangs
          .map(
            ([name, sz]) =>
              `<div class="stacked-seg" style="width:${((sz / totalLangBytes) * 100).toFixed(2)}%;background:${esc(langColors[name])}" title="${esc(name)}: ${((sz / totalLangBytes) * 100).toFixed(1)}%"></div>`
          )
          .join("")}
      </div>
      <div class="lang-legend">
        ${topLangs
          .map(
            ([name, sz]) => `
          <span class="lang-legend-item">
            <i class="lang-dot" style="background:${esc(langColors[name])}"></i>
            <span>${esc(name)}</span>
            <strong style="font-family:var(--font-mono);color:var(--ink);">${((sz / totalLangBytes) * 100).toFixed(1)}%</strong>
          </span>`
          )
          .join("")}
      </div>`
      : "";

    const focusKey = state.focusUser;
    const anchor = ctx.d.generatedAt ? new Date(ctx.d.generatedAt) : new Date();
    const statsByRepo = {};
    ctx.scopedRepos.forEach((r) => {
      statsByRepo[r.name] = { repo: r, commits: 0, focusCommits: 0, prs: 0, bins: [0, 0, 0, 0, 0, 0] };
    });

    ctx.viewCommits.forEach((c) => {
      const entry = statsByRepo[c.r];
      if (!entry) return;
      entry.commits++;
      if (focusKey && c.a === focusKey) entry.focusCommits++;
      if (c.dt) {
        const ageDays = Math.max(0, (anchor - new Date(c.dt)) / 86_400_000);
        const binIdx = Math.max(0, Math.min(5, 5 - Math.floor(ageDays / 30)));
        entry.bins[binIdx]++;
      }
    });
    ctx.viewPrs.forEach((p) => {
      if (statsByRepo[p.r]) statsByRepo[p.r].prs++;
    });

    const q = state.searchQuery.trim().toLowerCase();
    const rows = Object.values(statsByRepo)
      .filter((entry) => {
        if (!q) return true;
        return (
          displayRepo(entry.repo.name).toLowerCase().includes(q) ||
          entry.repo.name.toLowerCase().includes(q) ||
          (entry.repo.primaryLanguage?.name || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.commits - a.commits || b.prs - a.prs);

    els.repoCountBadge.textContent = `${rows.length} repos`;

    els.repoTableWrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Repositório</th>
            <th>Domínio</th>
            <th>Ritmo</th>
            <th class="num">Commits</th>
            <th class="num">PRs</th>
            <th class="num">Foco %</th>
            <th class="num">Push</th>
          </tr>
        </thead>
        <tbody>
          ${rows
            .map(({ repo, commits, focusCommits, prs, bins }) => {
              const dom = ctx.domainMap.get(repo.domainId);
              const focusPct = commits ? ((focusCommits / commits) * 100).toFixed(0) : "0";
              const isSelected = state.repo === repo.name;
              return `
              <tr class="clickable ${isSelected ? "is-me" : ""}" data-repo="${esc(repo.name)}">
                <td>
                  <span style="color:var(--ink);font-weight:500;">${esc(displayRepo(repo.name))}</span>
                </td>
                <td>
                  <span class="domain-tag">
                    <i class="lang-dot" style="background:${esc(dom?.color || "#71717A")}"></i>
                    ${esc(dom?.label || repo.domainId)}
                  </span>
                </td>
                <td>${renderSparklineSvg(bins)}</td>
                <td class="num">${fmtNum(commits)}</td>
                <td class="num">${fmtNum(prs)}</td>
                <td class="num ${focusCommits > 0 ? "c-accent" : ""}" style="${focusCommits === 0 ? "color:var(--ink-muted);" : ""}">${focusPct}%</td>
                <td class="num">${fmtDateShort(repo.pushedAt)}</td>
              </tr>`;
            })
            .join("")}
        </tbody>
      </table>
    `;

    els.repoTableWrap.querySelectorAll("tr[data-repo]").forEach((tr) => {
      tr.addEventListener("click", () => {
        const repoName = tr.dataset.repo;
        state.repo = state.repo === repoName ? "all" : repoName;
        els.repoFilter.value = state.repo;
        renderAll();
      });
    });
  }

  function renderAll() {
    if (!state.data) return;

    els.domainFilters.querySelectorAll("button").forEach((b) => {
      b.classList.toggle("active", b.dataset.domain === state.domain);
    });

    syncFocusUi();
    const ctx = computeContext();
    renderMeCard(ctx);
    renderOrgSummary(ctx);
    renderRhythm(ctx);
    renderDomainFlow(ctx);
    renderVelocityChart(ctx);
    renderHeatmap(ctx);
    renderPrAnalytics(ctx);
    renderReviewAnalytics(ctx);
    renderLeaderboard(ctx);
    renderRepos(ctx);
  }

  /* =========================================================================
   * Workspace Config Editor (Guided Org Link -> Repos & Members Pickers)
   * ========================================================================= */
  let configDraft = null;
  let configFileHandle = null;
  let activeConfigOrg = "";
  const orgCatalogCache = new Map();

  const ghSession = {
    token: "",
    user: null,
    orgs: [],
    deviceFlowSupported: false,
    hasDefaultClientId: false,
    pollingTimer: null,
    activeDeviceCode: null,
    activeUserCode: "",
    activeVerifyUrl: "https://github.com/login/device"
  };

  function getActiveGitHubToken() {
    return ghSession.token || els.cfgGhToken?.value?.trim() || "";
  }

  function syncTopbarAuthUi() {
    if (!els.btnGithubAuth || !els.githubAuthLabel) return;
    if (ghSession.user) {
      els.btnGithubAuth.classList.add("active");
      const avatar = ghSession.user.avatar_url
        ? `<span class="avatar"><img src="${esc(ghSession.user.avatar_url)}" alt="" /></span>`
        : "";
      els.btnGithubAuth.innerHTML = `${avatar}<span class="icon-btn-label" id="github-auth-label">@${esc(ghSession.user.login)}</span>`;
    } else {
      els.btnGithubAuth.classList.remove("active");
      els.btnGithubAuth.innerHTML = `
        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
        </svg>
        <span class="icon-btn-label" id="github-auth-label">Conectar GitHub</span>
      `;
    }
    els.githubAuthLabel = document.getElementById("github-auth-label");
  }

  function clearNonCollectCatalogCache() {
    for (const [k, v] of orgCatalogCache.entries()) {
      if (v.source !== "collect.py") orgCatalogCache.delete(k);
    }
  }

  function disconnectGitHubAccount() {
    stopDeviceFlowPolling();
    ghSession.token = "";
    ghSession.user = null;
    ghSession.orgs = [];
    try {
      localStorage.removeItem(STORAGE_KEYS.ghToken);
    } catch {}
    clearNonCollectCatalogCache();
    syncTopbarAuthUi();
    if (!els.configModal.classList.contains("hidden")) {
      renderConfigModal();
    }
  }

  async function checkSfsDeviceSupport() {
    try {
      const res = await fetch("/api/github/config", { cache: "no-store" });
      if (!res.ok) return;
      const payload = await res.json();
      ghSession.deviceFlowSupported = Boolean(payload?.deviceFlowSupported);
      ghSession.hasDefaultClientId = Boolean(payload?.hasDefaultClientId);
      ghSession.defaultIsOAuthApp = Boolean(payload?.defaultIsOAuthApp);
    } catch {
      ghSession.deviceFlowSupported = false;
      ghSession.hasDefaultClientId = false;
      ghSession.defaultIsOAuthApp = false;
    }
  }

  async function fetchGitHubAccountAndOrgs(tokenOverride = null) {
    const token = tokenOverride || ghSession.token;
    if (!token) return false;
    const headers = {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`
    };
    try {
      const userRes = await fetch("https://api.github.com/user", { headers });
      if (userRes.status === 401) {
        disconnectGitHubAccount();
        return false;
      }
      if (!userRes.ok) throw new Error(`HTTP ${userRes.status}`);
      const user = await userRes.json();

      const [orgsRes, instRes] = await Promise.allSettled([
        fetch("https://api.github.com/user/orgs?per_page=100", { headers }),
        fetch("https://api.github.com/user/installations?per_page=100", { headers })
      ]);

      const orgMap = new Map();
      if (orgsRes.status === "fulfilled" && orgsRes.value.ok) {
        const list = await orgsRes.value.json();
        if (Array.isArray(list)) {
          list.forEach((o) => {
            if (o?.login) {
              orgMap.set(o.login.toLowerCase(), {
                login: o.login,
                avatar_url: o.avatar_url || null,
                installationId: null
              });
            }
          });
        }
      }
      if (instRes.status === "fulfilled" && instRes.value.ok) {
        const instPayload = await instRes.value.json();
        const installations = Array.isArray(instPayload?.installations) ? instPayload.installations : [];
        installations.forEach((inst) => {
          const acc = inst?.account;
          if (!acc?.login || acc.type !== "Organization") return;
          const k = acc.login.toLowerCase();
          const prev = orgMap.get(k);
          orgMap.set(k, {
            login: acc.login,
            avatar_url: acc.avatar_url || prev?.avatar_url || null,
            installationId: inst.id || prev?.installationId || null
          });
        });
      }

      ghSession.token = token;
      ghSession.user = user;
      ghSession.orgs = Array.from(orgMap.values()).sort((a, b) => a.login.localeCompare(b.login));
      try {
        localStorage.setItem(STORAGE_KEYS.ghToken, token);
      } catch {}
      clearNonCollectCatalogCache();
      syncTopbarAuthUi();
      return true;
    } catch (err) {
      if (els.cfgSaveFeedback) {
        els.cfgSaveFeedback.textContent = `Falha ao validar GitHub (${err.message}).`;
      }
      return false;
    }
  }

  function stopDeviceFlowPolling() {
    if (ghSession.pollingTimer) {
      clearTimeout(ghSession.pollingTimer);
      ghSession.pollingTimer = null;
    }
    ghSession.activeDeviceCode = null;
    els.cfgGhDeviceBox?.classList.add("hidden");
  }

  async function startGitHubDeviceFlow() {
    if (!ghSession.deviceFlowSupported) {
      await checkSfsDeviceSupport();
    }

    if (!ghSession.deviceFlowSupported) {
      if (els.cfgGhAdvancedDetails) els.cfgGhAdvancedDetails.open = true;
      if (els.cfgOrgStatus) {
        els.cfgOrgStatus.textContent = "Login via Device Flow requer o Worker do SFS publicado no SOL; aqui você pode colar um Token (PAT) abaixo.";
      }
      els.cfgGhToken?.focus();
      return;
    }

    const clientId = els.cfgGhClientId?.value?.trim() || "";
    if (!clientId && !ghSession.hasDefaultClientId) {
      if (els.cfgGhAdvancedDetails) els.cfgGhAdvancedDetails.open = true;
      if (els.cfgOrgStatus) {
        els.cfgOrgStatus.textContent = "Informe o Client ID do GitHub App (com Device Flow ativo) abaixo para conectar.";
      }
      els.cfgGhClientId?.focus();
      return;
    }

    stopDeviceFlowPolling();
    try {
      const bodyPayload = {};
      if (clientId) bodyPayload.client_id = clientId;
      if ((clientId && /^Ov/i.test(clientId)) || (!clientId && ghSession.defaultIsOAuthApp)) {
        bodyPayload.scope = "read:org repo read:user";
      }
      const res = await fetch("/api/github/device/code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyPayload)
      });
      const data = await res.json();
      if (!res.ok || !data.device_code || !data.user_code) {
        throw new Error(data.error_description || data.error || `HTTP ${res.status}`);
      }

      ghSession.activeDeviceCode = data.device_code;
      ghSession.activeUserCode = data.user_code;
      ghSession.activeVerifyUrl = data.verification_uri || "https://github.com/login/device";

      if (els.cfgGhUserCode) els.cfgGhUserCode.textContent = data.user_code;
      if (els.cfgGhDeviceStatus) {
        els.cfgGhDeviceStatus.textContent = "Aguardando autorização no GitHub...";
      }
      els.cfgGhDeviceBox?.classList.remove("hidden");

      let intervalMs = Math.max(5, Number(data.interval || 5)) * 1000;
      const poll = async () => {
        if (!ghSession.activeDeviceCode) return;
        try {
          const tokRes = await fetch("/api/github/device/token", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...(clientId ? { client_id: clientId } : {}),
              device_code: ghSession.activeDeviceCode
            })
          });
          const tok = await tokRes.json();
          if (tok.access_token) {
            stopDeviceFlowPolling();
            const ok = await fetchGitHubAccountAndOrgs(tok.access_token);
            if (ok) {
              if (!activeConfigOrg && ghSession.orgs.length) {
                await ensureOrgSelected(ghSession.orgs[0].login, { forceApi: true });
              } else if (activeConfigOrg) {
                await ensureOrgSelected(activeConfigOrg, { forceApi: true });
              } else {
                renderConfigModal();
              }
              if (els.cfgSaveFeedback) {
                els.cfgSaveFeedback.textContent = "GitHub conectado! Selecione projetos/devs e clique em 'Salvar e coletar agora'.";
              }
            }
            return;
          }
          if (tok.error === "slow_down") {
            intervalMs += 5000;
          } else if (tok.error === "expired_token" || tok.error === "access_denied") {
            if (els.cfgGhDeviceStatus) {
              els.cfgGhDeviceStatus.textContent = `Autorização cancelada ou expirada (${tok.error}).`;
            }
            ghSession.activeDeviceCode = null;
            return;
          }
        } catch {}
        if (ghSession.activeDeviceCode) {
          ghSession.pollingTimer = setTimeout(poll, intervalMs);
        }
      };
      ghSession.pollingTimer = setTimeout(poll, intervalMs);
    } catch (err) {
      if (els.cfgOrgStatus) {
        els.cfgOrgStatus.textContent = `Erro ao iniciar login GitHub: ${err.message}`;
      }
    }
  }

  function renderGitHubAuthSection() {
    if (!els.cfgGhAuthPanel) return;
    if (ghSession.user) {
      const avatar = ghSession.user.avatar_url
        ? `<span class="avatar"><img src="${esc(ghSession.user.avatar_url)}" alt="" /></span>`
        : `<span class="avatar">${esc(getInitials(ghSession.user.name || ghSession.user.login))}</span>`;
      els.cfgGhAuthPanel.innerHTML = `
        <div class="cfg-gh-user">
          ${avatar}
          <div class="cfg-gh-user-meta">
            <strong>${esc(ghSession.user.name || ghSession.user.login)} (@${esc(ghSession.user.login)})</strong>
            <span>${
              ghSession.orgs.length
                ? `Conectado · ${ghSession.orgs.length} organizações acessíveis`
                : "Conectado · 0 orgs retornadas (instale o GitHub App na org ou cole o link abaixo)"
            }</span>
          </div>
        </div>
        <div class="cfg-item-actions">
          <button type="button" class="icon-btn" id="btn-gh-reload-orgs">Atualizar orgs</button>
          <button type="button" class="icon-btn" id="btn-gh-logout">Desconectar</button>
        </div>
      `;
      document.getElementById("btn-gh-reload-orgs")?.addEventListener("click", async () => {
        await fetchGitHubAccountAndOrgs();
        renderConfigModal();
      });
      document.getElementById("btn-gh-logout")?.addEventListener("click", disconnectGitHubAccount);
    } else {
      els.cfgGhAuthPanel.innerHTML = `
        <div class="cfg-gh-user">
          <div class="cfg-gh-user-meta">
            <strong>Nenhuma conta GitHub conectada</strong>
            <span style="color:var(--ink-muted);">Conecte para listar suas orgs e repositórios privados na hora</span>
          </div>
        </div>
        <button type="button" class="cta-pill active" id="btn-gh-device-start">Conectar com GitHub</button>
      `;
      document.getElementById("btn-gh-device-start")?.addEventListener("click", startGitHubDeviceFlow);
    }

    if (els.cfgUserOrgsWrap && els.cfgUserOrgsList) {
      if (ghSession.user && ghSession.orgs.length) {
        els.cfgUserOrgsWrap.classList.remove("hidden");
        els.cfgUserOrgsList.innerHTML = ghSession.orgs
          .map(
            (o) => `
          <button type="button" class="cfg-chip ${o.login.toLowerCase() === activeConfigOrg.toLowerCase() ? "active" : ""}" data-pick-user-org="${esc(o.login)}">
            ${o.avatar_url ? `<img class="cfg-org-avatar" src="${esc(o.avatar_url)}" alt="" />` : ""}
            <span>${esc(o.login)}</span>
          </button>`
          )
          .join("");
        els.cfgUserOrgsList.querySelectorAll("[data-pick-user-org]").forEach((btn) => {
          btn.addEventListener("click", () => {
            ensureOrgSelected(btn.dataset.pickUserOrg, { forceApi: true });
          });
        });
      } else {
        els.cfgUserOrgsWrap.classList.add("hidden");
        els.cfgUserOrgsList.innerHTML = "";
      }
    }
  }

  function slugifyId(label) {
    return (
      String(label || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || `domain-${Date.now()}`
    );
  }

  function extractOrgSlug(input) {
    let val = String(input || "").trim();
    if (!val) return "";
    val = val.replace(/^@/, "");
    if (/^https?:\/\//i.test(val) || /^github\.com\//i.test(val)) {
      const normalized = /^https?:\/\//i.test(val) ? val : `https://${val}`;
      try {
        const u = new URL(normalized);
        const parts = u.pathname.split("/").filter(Boolean);
        return parts[0] || "";
      } catch {}
    }
    if (val.includes("/")) {
      return val.split("/").filter(Boolean)[0] || "";
    }
    return val;
  }

  function normalizeConfigObject(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const isTemplatePlaceholder = String(src.org || "").trim() === "your-github-org";
    const placeholderRepos = new Set(["example-api-repo", "example-worker-repo", "example-web-repo", "example-infra-repo"]);
    const domains = Array.isArray(src.domains)
      ? src.domains.map((dom) => ({
          id: String(dom.id || slugifyId(dom.label)).trim(),
          label: String(dom.label || dom.id || "Domínio").trim(),
          color: /^#[0-9a-fA-F]{6}$/.test(dom.color || "") ? dom.color : "#3B82F6",
          repos: Array.isArray(dom.repos)
            ? dom.repos
                .map((r) => {
                  if (typeof r === "string") return { name: r.trim(), enabled: true };
                  if (r && typeof r === "object") {
                    return { name: String(r.name || "").trim(), enabled: r.enabled !== false };
                  }
                  return null;
                })
                .filter((r) => r && r.name && !placeholderRepos.has(r.name))
            : []
        }))
      : [];

    const rawDevs = [];
    if (Array.isArray(src.devs)) rawDevs.push(...src.devs);
    if (src.me && typeof src.me === "object" && src.me.login) rawDevs.push(src.me);

    const seenDevs = new Set();
    const devs = [];
    rawDevs.forEach((d) => {
      const login = typeof d === "string" ? d.trim() : String(d?.login || "").trim();
      if (!login || seenDevs.has(login.toLowerCase())) return;
      if (isTemplatePlaceholder && login === "dev-github-login") return;
      seenDevs.add(login.toLowerCase());
      devs.push({
        login,
        displayName: String(d?.displayName || d?.name || login).trim(),
        emails: Array.isArray(d?.emails) ? d.emails.map((x) => String(x).trim()).filter(Boolean) : [],
        names: Array.isArray(d?.names) ? d.names.map((x) => String(x).trim()).filter(Boolean) : []
      });
    });

    const org = isTemplatePlaceholder ? "" : String(src.org || "").trim();
    const orgsSet = new Set();
    const orgs = [];
    [org, ...(Array.isArray(src.orgs) ? src.orgs : [])].forEach((o) => {
      const clean = extractOrgSlug(o);
      if (clean && clean !== "your-github-org" && !orgsSet.has(clean.toLowerCase())) {
        orgsSet.add(clean.toLowerCase());
        orgs.push(clean);
      }
    });

    return {
      org: org || orgs[0] || "",
      orgs,
      devs,
      botPatterns: Array.isArray(src.botPatterns) && src.botPatterns.length ? src.botPatterns : [...DEFAULT_BOT_PATTERNS],
      domains
    };
  }

  function openHandleDb() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) return reject(new Error("IndexedDB unavailable"));
      const req = indexedDB.open("leds_insights_db", 2);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("handles")) db.createObjectStore("handles");
        if (!db.objectStoreNames.contains("snapshots")) db.createObjectStore("snapshots");
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveSnapshotToIdb(snapshot) {
    try {
      const db = await openHandleDb();
      const tx = db.transaction("snapshots", "readwrite");
      tx.objectStore("snapshots").put(snapshot, "latest");
    } catch {}
  }

  async function loadSnapshotFromIdb() {
    try {
      const db = await openHandleDb();
      return await new Promise((resolve) => {
        const tx = db.transaction("snapshots", "readonly");
        const req = tx.objectStore("snapshots").get("latest");
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  }

  async function saveStoredFileHandle(handle) {
    try {
      const db = await openHandleDb();
      const tx = db.transaction("handles", "readwrite");
      tx.objectStore("handles").put(handle, "repos_config");
    } catch {}
  }

  async function loadStoredFileHandle() {
    try {
      const db = await openHandleDb();
      return await new Promise((resolve) => {
        const tx = db.transaction("handles", "readonly");
        const req = tx.objectStore("handles").get("repos_config");
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  }

  function updateFileStatusBadge() {
    if (!els.cfgFileStatus) return;
    if (configFileHandle) {
      els.cfgFileStatus.textContent = `Vinculado: ${configFileHandle.name}`;
      els.cfgFileStatus.classList.add("linked");
    } else if ("showOpenFilePicker" in window) {
      els.cfgFileStatus.textContent = "Sem arquivo vinculado (pode vincular repos.config.json ou baixar)";
      els.cfgFileStatus.classList.remove("linked");
    } else {
      els.cfgFileStatus.textContent = "Modo estático (salva via download de repos.config.json)";
      els.cfgFileStatus.classList.remove("linked");
    }
  }

  function buildDraftFromStats(data) {
    const domains = (data.domains || []).map((dom) => ({
      id: dom.id,
      label: dom.label,
      color: dom.color,
      repos: (data.repos || [])
        .filter((r) => r.domainId === dom.id)
        .map((r) => ({ name: r.name, enabled: true }))
    }));
    const devs = getTeamLogins(data).map((login) => {
      const u = data.users?.[login];
      return {
        login,
        displayName: u?.name || login,
        emails: [],
        names: []
      };
    });
    return normalizeConfigObject({ org: data.org || "", orgs: data.orgs || [], devs, domains });
  }

  function seedCatalogFromStats(data) {
    if (!data?.orgCatalog) return;
    Object.entries(data.orgCatalog).forEach(([orgName, cat]) => {
      if (!cat) return;
      orgCatalogCache.set(orgName.toLowerCase(), {
        org: orgName,
        source: "collect.py",
        repos: Array.isArray(cat.repos) ? cat.repos : [],
        members: Array.isArray(cat.members) ? cat.members : []
      });
    });
  }

  async function fetchOrgCatalogFromGitHub(orgName, { forceApi = false } = {}) {
    const cleanOrg = extractOrgSlug(orgName);
    if (!cleanOrg) return null;
    const key = cleanOrg.toLowerCase();

    if (!forceApi && orgCatalogCache.has(key)) {
      return orgCatalogCache.get(key);
    }

    const token = getActiveGitHubToken();
    const headers = { Accept: "application/vnd.github+json" };
    if (token) headers.Authorization = `Bearer ${token}`;

    const fetchPaged = async (baseUrl, extractItems = (json) => json) => {
      const all = [];
      for (let page = 1; page <= 5; page++) {
        const res = await fetch(`${baseUrl}${baseUrl.includes("?") ? "&" : "?"}per_page=100&page=${page}`, { headers });
        if (!res.ok) {
          const err = new Error(`HTTP ${res.status}`);
          err.status = res.status;
          throw err;
        }
        const chunk = extractItems(await res.json());
        if (!Array.isArray(chunk) || !chunk.length) break;
        all.push(...chunk);
        if (chunk.length < 100) break;
      }
      return all;
    };

    try {
      const orgMeta = ghSession.orgs.find((o) => o.login.toLowerCase() === key);
      const [reposRes, membersRes] = await Promise.allSettled([
        fetchPaged(`https://api.github.com/orgs/${encodeURIComponent(cleanOrg)}/repos?type=all&sort=pushed`),
        fetchPaged(`https://api.github.com/orgs/${encodeURIComponent(cleanOrg)}/${token ? "members" : "public_members"}`)
      ]);

      let rawRepos = reposRes.status === "fulfilled" ? reposRes.value : null;
      if ((!rawRepos || !rawRepos.length) && token && orgMeta?.installationId) {
        try {
          const instRepos = await fetchPaged(
            `https://api.github.com/user/installations/${encodeURIComponent(orgMeta.installationId)}/repositories`,
            (p) => p?.repositories || []
          );
          rawRepos = instRepos.filter((r) => (r.owner?.login || "").toLowerCase() === key);
        } catch {}
      }

      let rawMembers = membersRes.status === "fulfilled" ? membersRes.value : null;
      let membersWarning = "";
      if (!rawMembers && token) {
        try {
          rawMembers = await fetchPaged(
            `https://api.github.com/orgs/${encodeURIComponent(cleanOrg)}/public_members`
          );
          membersWarning = " · apenas membros públicos (ative Organization Members: Read no App para listar todos)";
        } catch {
          rawMembers = [];
        }
      }

      if (!rawRepos && (!rawMembers || !rawMembers.length)) {
        const errStatus = reposRes.status === "rejected" ? reposRes.reason?.status : 0;
        const errMsg = reposRes.status === "rejected" ? reposRes.reason?.message : "sem acesso";
        throw Object.assign(new Error(errMsg || "Falha ao listar org"), { status: errStatus });
      }

      const entry = {
        org: cleanOrg,
        source: token ? "github-api-auth" : "github-api-public",
        warning: membersWarning,
        repos: (rawRepos || []).map((r) => ({
          name: r.name,
          fullName: r.full_name,
          description: (r.description || "").slice(0, 140),
          isPrivate: Boolean(r.private),
          isArchived: Boolean(r.archived),
          primaryLanguage: r.language ? { name: r.language, color: "#71717A" } : null
        })),
        members: (rawMembers || []).map((m) => ({
          login: m.login,
          name: m.login,
          avatarUrl: m.avatar_url || null
        }))
      };

      orgCatalogCache.set(key, entry);
      return entry;
    } catch (err) {
      if (orgCatalogCache.has(key)) {
        return orgCatalogCache.get(key);
      }
      return {
        org: cleanOrg,
        source: "error",
        error: err.status === 404
          ? "Org não encontrada ou privada (use token opcional ou rode python collect.py)."
          : `Não foi possível consultar a API do GitHub (${err.message}).`,
        repos: [],
        members: []
      };
    }
  }

  async function ensureOrgSelected(orgInput, { forceApi = false } = {}) {
    const cleanOrg = extractOrgSlug(orgInput);
    if (!cleanOrg || !configDraft) return;
    if (!configDraft.org) configDraft.org = cleanOrg;
    if (!configDraft.orgs.some((o) => o.toLowerCase() === cleanOrg.toLowerCase())) {
      configDraft.orgs.push(cleanOrg);
    }
    activeConfigOrg = cleanOrg;
    if (els.cfgOrgUrl) els.cfgOrgUrl.value = cleanOrg;
    if (els.cfgOrgStatus) els.cfgOrgStatus.textContent = `Carregando ${cleanOrg}...`;
    persistConfigDraftLocal();

    await fetchOrgCatalogFromGitHub(cleanOrg, { forceApi });
    renderConfigModal();
  }

  function parseRepoParts(repoEntryName, defaultOrg) {
    const raw = String(repoEntryName || "").trim();
    if (raw.includes("/")) {
      const [owner, name] = raw.split("/", 2);
      return { owner: owner.trim(), name: name.trim() };
    }
    return { owner: defaultOrg, name: raw };
  }

  function formatRepoConfigName(orgName, repoShortName) {
    if (!configDraft?.org || orgName.toLowerCase() === configDraft.org.toLowerCase()) {
      return repoShortName;
    }
    return `${orgName}/${repoShortName}`;
  }

  function findConfiguredRepo(orgName, repoShortName) {
    if (!configDraft) return null;
    for (let dIdx = 0; dIdx < configDraft.domains.length; dIdx++) {
      const dom = configDraft.domains[dIdx];
      for (let rIdx = 0; rIdx < dom.repos.length; rIdx++) {
        const repo = dom.repos[rIdx];
        const parts = parseRepoParts(repo.name, configDraft.org);
        if (
          parts.owner.toLowerCase() === orgName.toLowerCase() &&
          parts.name.toLowerCase() === repoShortName.toLowerCase()
        ) {
          return { dom, dIdx, repo, rIdx };
        }
      }
    }
    return null;
  }

  async function loadEditableConfig() {
    if (state.data) seedCatalogFromStats(state.data);

    if (configFileHandle) {
      try {
        const perm = await configFileHandle.queryPermission({ mode: "read" });
        if (perm === "granted") {
          const file = await configFileHandle.getFile();
          configDraft = normalizeConfigObject(JSON.parse(await file.text()));
          activeConfigOrg = configDraft.org || configDraft.orgs[0] || "";
          return;
        }
      } catch {}
    }

    try {
      const saved = localStorage.getItem(STORAGE_KEYS.configDraft);
      if (saved) {
        configDraft = normalizeConfigObject(JSON.parse(saved));
        activeConfigOrg = configDraft.org || configDraft.orgs[0] || "";
        return;
      }
    } catch {}

    if (state.data) {
      configDraft = buildDraftFromStats(state.data);
      activeConfigOrg = configDraft.org || configDraft.orgs[0] || "";
      return;
    }

    try {
      const res = await fetch("./repos.config.example.json", { cache: "no-store" });
      if (res.ok) {
        const ex = await res.json();
        if (ex.org === "your-github-org") {
          ex.org = "";
          ex.orgs = [];
          ex.devs = [];
          if (Array.isArray(ex.domains)) {
            ex.domains.forEach((d) => {
              d.repos = [];
            });
          }
        }
        configDraft = normalizeConfigObject(ex);
        activeConfigOrg = configDraft.org || configDraft.orgs[0] || "";
        return;
      }
    } catch {}

    configDraft = normalizeConfigObject({
      org: "",
      orgs: [],
      devs: [],
      domains: [{ id: "backend", label: "Backend", color: "#8B5CF6", repos: [] }]
    });
    activeConfigOrg = "";
  }

  function persistConfigDraftLocal() {
    if (!configDraft) return;
    try {
      localStorage.setItem(STORAGE_KEYS.configDraft, JSON.stringify(configDraft));
    } catch {}
  }

  function renderConfigModal() {
    if (!configDraft) return;
    updateFileStatusBadge();
    renderGitHubAuthSection();
    els.cfgSaveFeedback.textContent = "";

    if (!activeConfigOrg) {
      activeConfigOrg = configDraft.org || configDraft.orgs[0] || "";
    }
    if (els.cfgOrgUrl && !els.cfgOrgUrl.value) {
      els.cfgOrgUrl.value = activeConfigOrg;
    }

    // 1. Org chips + status
    const activeCat = activeConfigOrg ? orgCatalogCache.get(activeConfigOrg.toLowerCase()) : null;
    if (els.cfgOrgStatus) {
      if (!activeConfigOrg) {
        els.cfgOrgStatus.textContent = "Cole o link da org acima para listar projetos e devs";
      } else if (activeCat?.error) {
        els.cfgOrgStatus.textContent = activeCat.error;
      } else if (activeCat) {
        const srcTag = activeCat.source === "collect.py" ? "via collect.py" : "via GitHub API";
        els.cfgOrgStatus.textContent = `${activeConfigOrg}: ${activeCat.repos.length} repos · ${activeCat.members.length} devs (${srcTag})${activeCat.warning || ""}`;
      } else {
        els.cfgOrgStatus.textContent = `Org ativa: ${activeConfigOrg} — clique em Carregar org`;
      }
    }

    els.cfgOrgChips.innerHTML = configDraft.orgs.length
      ? configDraft.orgs
          .map(
            (orgName) => `
          <div class="cfg-chip ${orgName.toLowerCase() === activeConfigOrg.toLowerCase() ? "active" : ""}" data-select-org="${esc(orgName)}">
            <span>${esc(orgName)}</span>
            ${
              configDraft.orgs.length > 1
                ? `<button type="button" class="cfg-chip-x" data-remove-org="${esc(orgName)}" title="Remover org">✕</button>`
                : ""
            }
          </div>`
          )
          .join("")
      : `<span class="cfg-hint">Nenhuma org selecionada ainda.</span>`;

    // 2. Domains chips + default domain dropdown
    if (!configDraft.domains.length) {
      configDraft.domains.push({ id: "geral", label: "Geral", color: "#3B82F6", repos: [] });
    }

    els.cfgDomainsList.innerHTML = configDraft.domains
      .map(
        (dom, idx) => `
        <div class="cfg-chip">
          <span class="lang-dot" style="background:${esc(dom.color)}"></span>
          <span>${esc(dom.label)}</span>
          <span class="cfg-item-meta">${dom.repos.filter((r) => r.enabled).length}</span>
          ${
            configDraft.domains.length > 1
              ? `<button type="button" class="cfg-chip-x" data-remove-dom="${idx}" title="Remover domínio">✕</button>`
              : ""
          }
        </div>`
      )
      .join("");

    const prevDefaultDom = els.cfgDefaultDomain?.value;
    if (els.cfgDefaultDomain) {
      els.cfgDefaultDomain.innerHTML = configDraft.domains
        .map((dom) => `<option value="${esc(dom.id)}">Domínio padrão: ${esc(dom.label)}</option>`)
        .join("");
      if (prevDefaultDom && configDraft.domains.some((d) => d.id === prevDefaultDom)) {
        els.cfgDefaultDomain.value = prevDefaultDom;
      }
    }

    // 3. Repos picker for active org (catalog repos + configured repos for this org)
    const repoMap = new Map();
    (activeCat?.repos || []).forEach((r) => {
      if (!r?.name) return;
      repoMap.set(r.name.toLowerCase(), {
        name: r.name,
        description: r.description || "",
        isPrivate: Boolean(r.isPrivate),
        isArchived: Boolean(r.isArchived),
        lang: r.primaryLanguage?.name || ""
      });
    });

    configDraft.domains.forEach((dom) => {
      dom.repos.forEach((r) => {
        const parts = parseRepoParts(r.name, configDraft.org);
        if (activeConfigOrg && parts.owner.toLowerCase() !== activeConfigOrg.toLowerCase()) return;
        const k = parts.name.toLowerCase();
        if (!repoMap.has(k)) {
          repoMap.set(k, {
            name: parts.name,
            description: "",
            isPrivate: false,
            isArchived: false,
            lang: ""
          });
        }
      });
    });

    const repoQuery = (els.cfgRepoSearch?.value || "").trim().toLowerCase();
    const repoFilterState = els.cfgRepoFilterState?.value || "all";

    const repoItems = Array.from(repoMap.values())
      .map((item) => {
        const match = activeConfigOrg ? findConfiguredRepo(activeConfigOrg, item.name) : null;
        const isConnected = Boolean(match?.repo?.enabled);
        return { ...item, match, isConnected };
      })
      .filter((item) => {
        if (repoQuery && !item.name.toLowerCase().includes(repoQuery) && !item.description.toLowerCase().includes(repoQuery)) {
          return false;
        }
        if (repoFilterState === "connected" && !item.isConnected) return false;
        if (repoFilterState === "available" && item.isConnected) return false;
        return true;
      })
      .sort((a, b) => Number(b.isConnected) - Number(a.isConnected) || a.name.localeCompare(b.name));

    const totalConnected = configDraft.domains.reduce(
      (sum, dom) => sum + dom.repos.filter((r) => r.enabled).length,
      0
    );
    if (els.cfgReposSummary) {
      els.cfgReposSummary.textContent = `${totalConnected} projetos conectados no workspace`;
    }

    els.cfgReposPicker.innerHTML = repoItems.length
      ? repoItems
          .map((item) => {
            const currentDomId = item.match?.dom?.id || els.cfgDefaultDomain?.value || configDraft.domains[0]?.id;
            const domOptions = configDraft.domains
              .map(
                (d) =>
                  `<option value="${esc(d.id)}" ${d.id === currentDomId ? "selected" : ""}>${esc(d.label)}</option>`
              )
              .join("");

            return `
            <div class="cfg-item ${item.match && !item.isConnected ? "disabled" : ""}">
              <div class="cfg-item-main">
                <span class="cfg-item-title">${esc(item.name)}</span>
                ${item.isPrivate ? `<span class="cfg-badge">Privado</span>` : ""}
                ${item.isArchived ? `<span class="cfg-badge">Arquivado</span>` : ""}
                ${item.lang ? `<span class="cfg-badge">${esc(item.lang)}</span>` : ""}
              </div>
              <div class="cfg-item-actions">
                <select class="select-control" data-repo-domain="${esc(item.name)}" aria-label="Domínio de ${esc(item.name)}">
                  ${domOptions}
                </select>
                <button type="button" class="cfg-mini-btn ${item.isConnected ? "active" : ""}" data-toggle-org-repo="${esc(item.name)}">
                  ${item.isConnected ? "Conectado" : item.match ? "Reconectar" : "+ Conectar"}
                </button>
                ${
                  item.match
                    ? `<button type="button" class="cfg-mini-btn danger" data-remove-org-repo="${esc(item.name)}" title="Remover da lista">✕</button>`
                    : ""
                }
              </div>
            </div>`;
          })
          .join("")
      : `<div class="cfg-hint">${
          activeConfigOrg
            ? "Nenhum repositório encontrado para este filtro. Carregue a org ou verifique se ela é pública / informe token opcional."
            : "Informe o link de uma organização acima para listar os projetos."
        }</div>`;

    // 4. Devs picker for active org (org members + configured team devs)
    const memberMap = new Map();
    (activeCat?.members || []).forEach((m) => {
      if (!m?.login) return;
      memberMap.set(m.login.toLowerCase(), {
        login: m.login,
        displayName: m.name || m.login,
        avatarUrl: m.avatarUrl || null
      });
    });
    configDraft.devs.forEach((d) => {
      const k = d.login.toLowerCase();
      const existing = memberMap.get(k);
      const knownAvatar = existing?.avatarUrl || state.data?.users?.[d.login]?.avatarUrl || null;
      memberMap.set(k, {
        login: d.login,
        displayName: d.displayName || existing?.displayName || d.login,
        avatarUrl: knownAvatar
      });
    });

    const devQuery = (els.cfgDevSearch?.value || "").trim().toLowerCase();
    const devFilterState = els.cfgDevFilterState?.value || "all";

    const devItems = Array.from(memberMap.values())
      .map((m) => {
        const cfgDev = configDraft.devs.find((d) => d.login.toLowerCase() === m.login.toLowerCase()) || null;
        return { ...m, cfgDev, isSelected: Boolean(cfgDev) };
      })
      .filter((m) => {
        if (devQuery && !m.login.toLowerCase().includes(devQuery) && !m.displayName.toLowerCase().includes(devQuery)) {
          return false;
        }
        if (devFilterState === "selected" && !m.isSelected) return false;
        return true;
      })
      .sort((a, b) => Number(b.isSelected) - Number(a.isSelected) || a.login.localeCompare(b.login));

    if (els.cfgDevsSummary) {
      els.cfgDevsSummary.textContent = `${configDraft.devs.length} devs selecionados no time`;
    }

    els.cfgDevsPicker.innerHTML = devItems.length
      ? devItems
          .map((m) => {
            const initials = getInitials(m.displayName || m.login);
            return `
            <div class="cfg-dev-card ${m.isSelected ? "selected" : ""}">
              <div class="cfg-dev-card-top">
                <div class="cfg-dev-info">
                  <span class="avatar">${
                    m.avatarUrl ? `<img src="${esc(m.avatarUrl)}" alt="" loading="lazy" />` : esc(initials)
                  }</span>
                  <div class="cfg-dev-names">
                    <strong>${esc(m.displayName || m.login)}</strong>
                    <span>@${esc(m.login)}</span>
                  </div>
                </div>
                <button type="button" class="cfg-mini-btn ${m.isSelected ? "active" : ""}" data-toggle-org-dev="${esc(m.login)}">
                  ${m.isSelected ? "No time" : "+ Time"}
                </button>
              </div>
              ${
                m.cfgDev
                  ? `<details class="cfg-alias-box">
                      <summary>Aliases de commit (${m.cfgDev.emails.length + m.cfgDev.names.length})</summary>
                      <input type="text" class="cfg-input" data-dev-emails="${esc(m.login)}" value="${esc(m.cfgDev.emails.join(", "))}" placeholder="E-mails separados por vírgula" />
                      <input type="text" class="cfg-input" data-dev-names="${esc(m.login)}" value="${esc(m.cfgDev.names.join(", "))}" placeholder="Nomes no git separados por vírgula" />
                    </details>`
                  : ""
              }
            </div>`;
          })
          .join("")
      : `<div class="cfg-hint">${
          activeConfigOrg
            ? "Nenhum membro visível para esta org. Se os membros forem privados, informe um token opcional acima ou rode python collect.py."
            : "Informe o link de uma organização acima para listar os devs."
        }</div>`;

    // Wire dynamic controls
    els.cfgOrgChips.querySelectorAll("[data-select-org]").forEach((chip) => {
      chip.addEventListener("click", (e) => {
        if (e.target.closest("[data-remove-org]")) return;
        ensureOrgSelected(chip.dataset.selectOrg);
      });
    });

    els.cfgOrgChips.querySelectorAll("[data-remove-org]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const target = btn.dataset.removeOrg;
        configDraft.orgs = configDraft.orgs.filter((o) => o.toLowerCase() !== target.toLowerCase());
        if (configDraft.org.toLowerCase() === target.toLowerCase()) {
          configDraft.org = configDraft.orgs[0] || "";
        }
        if (activeConfigOrg.toLowerCase() === target.toLowerCase()) {
          activeConfigOrg = configDraft.orgs[0] || "";
        }
        persistConfigDraftLocal();
        renderConfigModal();
      });
    });

    els.cfgDomainsList.querySelectorAll("[data-remove-dom]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.removeDom);
        configDraft.domains.splice(idx, 1);
        persistConfigDraftLocal();
        renderConfigModal();
      });
    });

    els.cfgReposPicker.querySelectorAll("[data-repo-domain]").forEach((sel) => {
      sel.addEventListener("change", () => {
        const repoShort = sel.dataset.repoDomain;
        const targetDomId = sel.value;
        const match = findConfiguredRepo(activeConfigOrg, repoShort);
        if (!match || match.dom.id === targetDomId) return;
        const [moved] = match.dom.repos.splice(match.rIdx, 1);
        const destDom = configDraft.domains.find((d) => d.id === targetDomId);
        if (destDom && moved) destDom.repos.push(moved);
        persistConfigDraftLocal();
        renderConfigModal();
      });
    });

    els.cfgReposPicker.querySelectorAll("[data-toggle-org-repo]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const repoShort = btn.dataset.toggleOrgRepo;
        const match = findConfiguredRepo(activeConfigOrg, repoShort);
        if (match) {
          match.repo.enabled = !match.repo.enabled;
        } else {
          const domSelect = els.cfgReposPicker.querySelector(`[data-repo-domain="${CSS.escape(repoShort)}"]`);
          const domId = domSelect?.value || els.cfgDefaultDomain?.value || configDraft.domains[0]?.id;
          const destDom = configDraft.domains.find((d) => d.id === domId) || configDraft.domains[0];
          if (destDom) {
            destDom.repos.push({ name: formatRepoConfigName(activeConfigOrg, repoShort), enabled: true });
          }
        }
        persistConfigDraftLocal();
        renderConfigModal();
      });
    });

    els.cfgReposPicker.querySelectorAll("[data-remove-org-repo]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const repoShort = btn.dataset.removeOrgRepo;
        const match = findConfiguredRepo(activeConfigOrg, repoShort);
        if (match) {
          match.dom.repos.splice(match.rIdx, 1);
          persistConfigDraftLocal();
          renderConfigModal();
        }
      });
    });

    els.cfgDevsPicker.querySelectorAll("[data-toggle-org-dev]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const login = btn.dataset.toggleOrgDev;
        const idx = configDraft.devs.findIndex((d) => d.login.toLowerCase() === login.toLowerCase());
        if (idx >= 0) {
          configDraft.devs.splice(idx, 1);
        } else {
          const info = memberMap.get(login.toLowerCase());
          configDraft.devs.push({
            login,
            displayName: info?.displayName || login,
            emails: [],
            names: []
          });
        }
        persistConfigDraftLocal();
        renderConfigModal();
      });
    });

    els.cfgDevsPicker.querySelectorAll("[data-dev-emails]").forEach((input) => {
      input.addEventListener("input", () => {
        const dev = configDraft.devs.find((d) => d.login.toLowerCase() === input.dataset.devEmails.toLowerCase());
        if (dev) {
          dev.emails = input.value.split(",").map((s) => s.trim()).filter(Boolean);
          persistConfigDraftLocal();
        }
      });
    });

    els.cfgDevsPicker.querySelectorAll("[data-dev-names]").forEach((input) => {
      input.addEventListener("input", () => {
        const dev = configDraft.devs.find((d) => d.login.toLowerCase() === input.dataset.devNames.toLowerCase());
        if (dev) {
          dev.names = input.value.split(",").map((s) => s.trim()).filter(Boolean);
          persistConfigDraftLocal();
        }
      });
    });
  }

  async function openConfigModal() {
    await loadEditableConfig();
    els.configModal.classList.remove("hidden");
    renderConfigModal();
    if (activeConfigOrg && !orgCatalogCache.has(activeConfigOrg.toLowerCase())) {
      await ensureOrgSelected(activeConfigOrg);
    }
  }

  function closeConfigModal() {
    stopDeviceFlowPolling();
    els.configModal.classList.add("hidden");
  }

  function downloadConfigJson(cfg) {
    const blob = new Blob([`${JSON.stringify(cfg, null, 2)}\n`], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "repos.config.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  const GQL_REPO_INITIAL = `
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
            author { login avatarUrl __typename }
            mergedBy { login }
            reviews(first: 50) {
              nodes {
                state
                submittedAt
                author { login avatarUrl __typename }
              }
            }
          }
        }
      }
    }
  `;

  const GQL_COMMITS_PAGE = `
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
  `;

  const GQL_COMMITS_PAGE_NOLOC = `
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
  `;

  const GQL_PRS_PAGE = `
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
            author { login avatarUrl __typename }
            mergedBy { login }
            reviews(first: 50) {
              nodes {
                state
                submittedAt
                author { login avatarUrl __typename }
              }
            }
          }
        }
      }
    }
  `;

  const GQL_USER_PROFILE = `
    query($login: String!) {
      user(login: $login) { login name avatarUrl }
    }
  `;

  async function runGitHubGraphql(query, variables, token) {
    const headers = {
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json"
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers,
      body: JSON.stringify({ query, variables })
    });
    const payload = await res.json();
    if (!res.ok || (payload.errors && !payload.data)) {
      const msg = payload?.message || payload?.errors?.[0]?.message || `HTTP ${res.status}`;
      throw new Error(msg);
    }
    return payload;
  }

  async function collectSingleRepoInBrowser(owner, repoName, domainId, defaultOrg, token) {
    const canonicalName = owner.toLowerCase() === defaultOrg.toLowerCase() ? repoName : `${owner}/${repoName}`;
    const payload = await runGitHubGraphql(GQL_REPO_INITIAL, { owner, name: repoName }, token);
    const repo = payload?.data?.repository;
    if (!repo) {
      return { missing: true, name: canonicalName, domainId };
    }

    const commits = [];
    const defaultBranch = repo.defaultBranchRef;
    const branchName = defaultBranch?.name || null;
    const history = defaultBranch?.target?.history;
    if (history) {
      commits.push(...(history.nodes || []));
      let pageInfo = history.pageInfo || {};
      let useNoloc = false;
      while (pageInfo.hasNextPage && pageInfo.endCursor) {
        let page;
        try {
          page = await runGitHubGraphql(
            useNoloc ? GQL_COMMITS_PAGE_NOLOC : GQL_COMMITS_PAGE,
            { owner, name: repoName, cursor: pageInfo.endCursor },
            token
          );
        } catch (err) {
          if (!useNoloc) {
            useNoloc = true;
            page = await runGitHubGraphql(
              GQL_COMMITS_PAGE_NOLOC,
              { owner, name: repoName, cursor: pageInfo.endCursor },
              token
            );
          } else {
            throw err;
          }
        }
        const ph = page?.data?.repository?.defaultBranchRef?.target?.history || {};
        commits.push(...(ph.nodes || []));
        pageInfo = ph.pageInfo || {};
      }
    }

    const prs = [];
    const prConn = repo.pullRequests || {};
    prs.push(...(prConn.nodes || []));
    let prPageInfo = prConn.pageInfo || {};
    while (prPageInfo.hasNextPage && prPageInfo.endCursor) {
      const page = await runGitHubGraphql(
        GQL_PRS_PAGE,
        { owner, name: repoName, cursor: prPageInfo.endCursor },
        token
      );
      const pPrs = page?.data?.repository?.pullRequests || {};
      prs.push(...(pPrs.nodes || []));
      prPageInfo = pPrs.pageInfo || {};
    }

    const canonicalOut =
      owner.toLowerCase() === defaultOrg.toLowerCase() ? repo.name : `${owner}/${repo.name}`;

    return {
      missing: false,
      name: canonicalOut,
      owner,
      repo: repo.name,
      domainId,
      description: repo.description || "",
      url: repo.url || "",
      isArchived: Boolean(repo.isArchived),
      isPrivate: Boolean(repo.isPrivate),
      pushedAt: repo.pushedAt,
      defaultBranch: branchName,
      primaryLanguage: repo.primaryLanguage || null,
      languages: (repo.languages?.edges || []).map((edge) => ({
        name: edge.node.name,
        color: edge.node.color || "#64748b",
        size: edge.size
      })),
      rawCommits: commits,
      rawPrs: prs
    };
  }

  async function collectStatsInBrowser(cfg, token, onProgress) {
    let defaultOrg = String(cfg.org || "").trim();
    const devsCfg = cfg.devs || [];
    const botPatterns = (cfg.botPatterns || DEFAULT_BOT_PATTERNS).map((p) => p.toLowerCase());

    const targets = [];
    const seen = new Set();
    (cfg.domains || []).forEach((dom) => {
      (dom.repos || []).forEach((r) => {
        if (r.enabled === false) return;
        const { owner, name } = parseRepoParts(r.name, defaultOrg);
        if (!owner || !name) return;
        const key = `${owner.toLowerCase()}/${name.toLowerCase()}`;
        if (seen.has(key)) return;
        seen.add(key);
        targets.push({ owner, name, domainId: dom.id });
      });
    });

    if (!defaultOrg && targets.length) {
      defaultOrg = targets[0].owner;
    }

    const results = [];
    const warnings = [];
    let completed = 0;

    // Fetch up to 4 repos concurrently
    const queue = [...targets];
    const workerCount = Math.min(4, Math.max(1, queue.length));
    await Promise.all(
      Array.from({ length: workerCount }, async () => {
        while (queue.length) {
          const item = queue.shift();
          const label =
            item.owner.toLowerCase() === defaultOrg.toLowerCase()
              ? item.name
              : `${item.owner}/${item.name}`;
          try {
            const res = await collectSingleRepoInBrowser(
              item.owner,
              item.name,
              item.domainId,
              defaultOrg,
              token
            );
            if (res.missing) {
              warnings.push(`Repo não encontrado / sem acesso: ${label}`);
            } else {
              results.push(res);
            }
          } catch (err) {
            warnings.push(`Falha em ${label}: ${err.message}`);
          } finally {
            completed++;
            onProgress?.(completed, targets.length, label);
          }
        }
      })
    );

    const users = {};
    const loginLowerMap = {};
    const emailToLogin = {};
    const nameToLogin = {};

    devsCfg.forEach((dev) => {
      const login = dev.login;
      users[login] = {
        login,
        name: dev.displayName || login,
        avatarUrl: null,
        isBot: false,
        isTeam: true
      };
      loginLowerMap[login.toLowerCase()] = login;
      (dev.emails || []).forEach((e) => {
        emailToLogin[e.toLowerCase()] = login;
      });
      (dev.names || []).forEach((n) => {
        nameToLogin[n.toLowerCase()] = login;
      });
    });

    const isBotIdentity = (login, name, typename) => {
      if (typename === "Bot") return true;
      const combined = `${login || ""} ${name || ""}`.toLowerCase();
      return botPatterns.some((pat) => combined.includes(pat));
    };

    const resolveUser = (login, name, email, avatarUrl, typename = null) => {
      const normEmail = (email || "").trim().toLowerCase();
      const normName = (name || "").trim().toLowerCase();
      const normLogin = (login || "").trim();

      const matched =
        loginLowerMap[normLogin.toLowerCase()] ||
        emailToLogin[normEmail] ||
        nameToLogin[normName];

      if (matched) {
        if (avatarUrl && !users[matched].avatarUrl) {
          users[matched].avatarUrl = avatarUrl;
        }
        return matched;
      }

      const bot = isBotIdentity(normLogin, name, typename);
      const key = normLogin
        ? normLogin
        : normEmail
        ? `email:${normEmail}`
        : normName
        ? `name:${normName}`
        : "unknown";

      if (!users[key]) {
        users[key] = {
          login: normLogin || key,
          name: name || normLogin || key,
          avatarUrl: avatarUrl || null,
          isBot: bot,
          isTeam: false
        };
      } else {
        if (avatarUrl && !users[key].avatarUrl) users[key].avatarUrl = avatarUrl;
        if (name && users[key].name === users[key].login) users[key].name = name;
      }
      return key;
    };

    const reposOut = [];
    const commitsOut = [];
    const prsOut = [];

    results
      .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()))
      .forEach((res) => {
        const repoName = res.name;
        const rawCommits = res.rawCommits || [];
        const rawPrs = res.rawPrs || [];
        delete res.rawCommits;
        delete res.rawPrs;

        rawCommits.forEach((c) => {
          const author = c.author || {};
          const user = author.user || {};
          const aKey = resolveUser(user.login, author.name, author.email, user.avatarUrl);
          commitsOut.push({
            r: repoName,
            sha: (c.oid || "").slice(0, 7),
            dt: c.authoredDate,
            a: aKey,
            add: c.additions || 0,
            del: c.deletions || 0,
            msg: (c.messageHeadline || "").slice(0, 120)
          });
        });

        rawPrs.forEach((pr) => {
          const pa = pr.author || {};
          const aKey = resolveUser(pa.login, pa.login, null, pa.avatarUrl, pa.__typename);
          const reviewsOut = (pr.reviews?.nodes || []).map((rev) => {
            const ra = rev.author || {};
            const rKey = resolveUser(ra.login, ra.login, null, ra.avatarUrl, ra.__typename);
            return { a: rKey, st: rev.state, dt: rev.submittedAt };
          });
          prsOut.push({
            r: repoName,
            n: pr.number,
            title: (pr.title || "").slice(0, 140),
            st: pr.state,
            cAt: pr.createdAt,
            mAt: pr.mergedAt,
            xAt: pr.closedAt,
            a: aKey,
            mb: pr.mergedBy?.login || null,
            add: pr.additions || 0,
            del: pr.deletions || 0,
            files: pr.changedFiles || 0,
            comments: pr.comments?.totalCount || 0,
            reviews: reviewsOut
          });
        });

        res.commitCount = rawCommits.length;
        res.prCount = rawPrs.length;
        reposOut.push(res);
      });

    // Populate missing avatars for configured team devs with 0 commits
    const missingDevs = devsCfg.filter((d) => !users[d.login]?.avatarUrl);
    await Promise.all(
      missingDevs.map(async (d) => {
        try {
          const pRes = await runGitHubGraphql(GQL_USER_PROFILE, { login: d.login }, token);
          const profile = pRes?.data?.user;
          if (profile) {
            if (profile.avatarUrl) users[d.login].avatarUrl = profile.avatarUrl;
            if (profile.name && users[d.login].name === d.login) users[d.login].name = profile.name;
          }
        } catch {}
      })
    );

    const orgCatalogOut = {};
    for (const orgName of cfg.orgs || []) {
      const cached = orgCatalogCache.get(orgName.toLowerCase());
      if (cached && cached.source !== "error") {
        orgCatalogOut[orgName] = { repos: cached.repos, members: cached.members };
      }
    }

    return {
      generatedAt: new Date().toISOString(),
      org: defaultOrg,
      orgs: cfg.orgs || [],
      teamLogins: devsCfg.map((d) => d.login),
      domains: (cfg.domains || []).map((d) => ({ id: d.id, label: d.label, color: d.color })),
      orgCatalog: orgCatalogOut,
      users,
      repos: reposOut,
      commits: commitsOut,
      prs: prsOut,
      warnings
    };
  }

  function syncAutoCollectUi() {
    if (!els.toggleAutoCollect || !els.autoCollectLabel) return;
    els.toggleAutoCollect.classList.toggle("active", state.autoCollect);
    els.autoCollectLabel.textContent = state.autoCollect ? "Auto 1h: on" : "Auto 1h: off";
  }

  async function runBrowserCollectionNow({ fromModal = false, silentNoConfig = false } = {}) {
    if (state.collecting) return;
    if (!configDraft) {
      await loadEditableConfig();
    }
    if (!configDraft) return;
    persistConfigDraftLocal();

    const token = getActiveGitHubToken();
    if (!token) {
      if (fromModal && els.cfgSaveFeedback) {
        els.cfgSaveFeedback.textContent = "Conecte sua conta GitHub (botão acima) para coletar direto no navegador.";
      } else if (!silentNoConfig) {
        await openConfigModal();
        if (els.cfgSaveFeedback) {
          els.cfgSaveFeedback.textContent = "Conecte sua conta GitHub para coletar dados pelo site.";
        }
      }
      return;
    }

    const enabledCount = (configDraft.domains || []).reduce(
      (sum, dom) => sum + (dom.repos || []).filter((r) => r.enabled !== false).length,
      0
    );
    if (!enabledCount) {
      if (fromModal && els.cfgSaveFeedback) {
        els.cfgSaveFeedback.textContent = "Conecte ao menos 1 projeto na seção 3 antes de coletar.";
      } else if (!silentNoConfig) {
        await openConfigModal();
        if (els.cfgSaveFeedback) {
          els.cfgSaveFeedback.textContent = "Selecione ao menos 1 projeto antes de coletar.";
        }
      }
      return;
    }

    if (configFileHandle) {
      try {
        let perm = await configFileHandle.queryPermission({ mode: "readwrite" });
        if (perm === "granted") {
          const writable = await configFileHandle.createWritable();
          await writable.write(`${JSON.stringify(configDraft, null, 2)}\n`);
          await writable.close();
        }
      } catch {}
    }

    state.collecting = true;
    if (els.btnSaveAndCollect) {
      els.btnSaveAndCollect.disabled = true;
      els.btnSaveAndCollect.textContent = "Coletando...";
    }
    if (els.btnReloadData) els.btnReloadData.disabled = true;
    if (els.reloadDataLabel) els.reloadDataLabel.textContent = `0/${enabledCount}...`;
    if (fromModal && els.cfgSaveFeedback) {
      els.cfgSaveFeedback.textContent = `Iniciando coleta de ${enabledCount} projetos...`;
    } else if (els.snapshotMeta) {
      els.snapshotMeta.textContent = `Coletando ${enabledCount} projetos no navegador...`;
    }

    try {
      const snapshot = await collectStatsInBrowser(configDraft, token, (done, total, label) => {
        if (els.reloadDataLabel) els.reloadDataLabel.textContent = `${done}/${total}`;
        if (fromModal && els.cfgSaveFeedback) {
          els.cfgSaveFeedback.textContent = `Coletando (${done}/${total}): ${label}...`;
        } else if (els.snapshotMeta) {
          els.snapshotMeta.textContent = `Coletando (${done}/${total}): ${label}...`;
        }
      });
      await saveSnapshotToIdb(snapshot);
      applyStatsData(snapshot, "navegador");
      if (fromModal) closeConfigModal();
    } catch (err) {
      if (fromModal && els.cfgSaveFeedback) {
        els.cfgSaveFeedback.textContent = `Erro na coleta: ${err.message}`;
      } else if (els.snapshotMeta) {
        els.snapshotMeta.textContent = `Erro na coleta: ${err.message}`;
      }
    } finally {
      state.collecting = false;
      if (els.btnSaveAndCollect) {
        els.btnSaveAndCollect.disabled = false;
        els.btnSaveAndCollect.textContent = "Salvar e coletar agora";
      }
      if (els.btnReloadData) els.btnReloadData.disabled = false;
      if (els.reloadDataLabel) els.reloadDataLabel.textContent = "Coletar agora";
    }
  }

  async function saveAndCollectNow() {
    await runBrowserCollectionNow({ fromModal: true });
  }

  async function saveConfigToDiskOrDownload() {
    if (!configDraft) return;
    persistConfigDraftLocal();
    const serialized = `${JSON.stringify(configDraft, null, 2)}\n`;

    if (configFileHandle) {
      try {
        let perm = await configFileHandle.queryPermission({ mode: "readwrite" });
        if (perm !== "granted") {
          perm = await configFileHandle.requestPermission({ mode: "readwrite" });
        }
        if (perm === "granted") {
          const writable = await configFileHandle.createWritable();
          await writable.write(serialized);
          await writable.close();
          els.cfgSaveFeedback.textContent = "Salvo em repos.config.json! Rode python collect.py.";
          return;
        }
      } catch (err) {
        els.cfgSaveFeedback.textContent = `Falha ao gravar arquivo (${err.message}); baixando cópia...`;
      }
    }

    downloadConfigJson(configDraft);
    els.cfgSaveFeedback.textContent = "repos.config.json baixado! Salve na pasta e rode python collect.py.";
  }

  function bindConfigEvents() {
    els.btnGithubAuth?.addEventListener("click", openConfigModal);
    els.btnOpenConfig?.addEventListener("click", openConfigModal);
    els.btnCloseConfig?.addEventListener("click", () => {
      stopDeviceFlowPolling();
      closeConfigModal();
    });
    els.configModal?.addEventListener("click", (e) => {
      if (e.target === els.configModal) {
        stopDeviceFlowPolling();
        closeConfigModal();
      }
    });

    els.btnGhOpenVerify?.addEventListener("click", async () => {
      if (ghSession.activeUserCode) {
        try {
          await navigator.clipboard.writeText(ghSession.activeUserCode);
          if (els.cfgGhDeviceStatus) {
            els.cfgGhDeviceStatus.textContent = `Código ${ghSession.activeUserCode} copiado! Autorize na aba aberta e aguarde...`;
          }
        } catch {}
      }
      window.open(ghSession.activeVerifyUrl || "https://github.com/login/device", "_blank", "noopener,noreferrer");
    });

    els.btnGhDeviceCancel?.addEventListener("click", stopDeviceFlowPolling);

    els.cfgGhClientId?.addEventListener("input", () => {
      try {
        localStorage.setItem(STORAGE_KEYS.ghClientId, els.cfgGhClientId.value.trim());
      } catch {}
    });

    els.btnUsePat?.addEventListener("click", async () => {
      const token = els.cfgGhToken?.value?.trim();
      if (!token) return;
      const ok = await fetchGitHubAccountAndOrgs(token);
      if (ok) {
        els.cfgGhToken.value = "";
        if (!activeConfigOrg && ghSession.orgs.length) {
          await ensureOrgSelected(ghSession.orgs[0].login, { forceApi: true });
        } else if (activeConfigOrg) {
          await ensureOrgSelected(activeConfigOrg, { forceApi: true });
        } else {
          renderConfigModal();
        }
      }
    });

    els.cfgOrgForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      ensureOrgSelected(els.cfgOrgUrl.value, { forceApi: Boolean(getActiveGitHubToken()) });
    });

    els.cfgRepoSearch?.addEventListener("input", renderConfigModal);
    els.cfgRepoFilterState?.addEventListener("change", renderConfigModal);
    els.cfgDevSearch?.addEventListener("input", renderConfigModal);
    els.cfgDevFilterState?.addEventListener("change", renderConfigModal);

    els.btnLinkConfig?.addEventListener("click", async () => {
      if (!("showOpenFilePicker" in window)) {
        els.cfgSaveFeedback.textContent = "Seu navegador não suporta escrita direta; use Exportar/Importar JSON.";
        return;
      }
      try {
        const [handle] = await window.showOpenFilePicker({
          multiple: false,
          types: [{ description: "JSON Config", accept: { "application/json": [".json"] } }]
        });
        if (!handle) return;
        configFileHandle = handle;
        await saveStoredFileHandle(handle);
        const file = await handle.getFile();
        configDraft = normalizeConfigObject(JSON.parse(await file.text()));
        activeConfigOrg = configDraft.org || configDraft.orgs[0] || "";
        persistConfigDraftLocal();
        renderConfigModal();
        if (activeConfigOrg) await ensureOrgSelected(activeConfigOrg);
        els.cfgSaveFeedback.textContent = `Arquivo ${handle.name} vinculado!`;
      } catch (err) {
        if (err?.name !== "AbortError") {
          els.cfgSaveFeedback.textContent = `Erro ao vincular: ${err.message}`;
        }
      }
    });

    els.cfgImportInput?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        configDraft = normalizeConfigObject(JSON.parse(await file.text()));
        activeConfigOrg = configDraft.org || configDraft.orgs[0] || "";
        persistConfigDraftLocal();
        renderConfigModal();
        if (activeConfigOrg) await ensureOrgSelected(activeConfigOrg);
        els.cfgSaveFeedback.textContent = "Configuração importada!";
      } catch (err) {
        els.cfgSaveFeedback.textContent = `JSON inválido: ${err.message}`;
      } finally {
        e.target.value = "";
      }
    });

    els.btnExportConfig?.addEventListener("click", () => {
      if (!configDraft) return;
      persistConfigDraftLocal();
      downloadConfigJson(configDraft);
      els.cfgSaveFeedback.textContent = "repos.config.json exportado.";
    });

    els.cfgAddDomainForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!configDraft) return;
      const label = els.cfgDomainLabel.value.trim();
      const color = els.cfgDomainColor.value || "#3B82F6";
      if (!label) return;
      let id = slugifyId(label);
      while (configDraft.domains.some((d) => d.id === id)) {
        id = `${id}-2`;
      }
      configDraft.domains.push({ id, label, color, repos: [] });
      els.cfgDomainLabel.value = "";
      persistConfigDraftLocal();
      renderConfigModal();
    });

    els.btnCopyCollectCmd?.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(els.cfgCollectCmd.textContent.trim());
        els.cfgSaveFeedback.textContent = "Comando copiado!";
      } catch {}
    });

    els.btnSaveConfig?.addEventListener("click", saveConfigToDiskOrDownload);
    els.btnSaveAndCollect?.addEventListener("click", saveAndCollectNow);
  }

  function bindEvents() {
    document.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        els.globalSearch.focus();
      }
      if (e.key === "Escape" && !els.configModal.classList.contains("hidden")) {
        closeConfigModal();
      }
    });

    els.globalSearch.addEventListener("input", () => {
      state.searchQuery = els.globalSearch.value;
      if (!state.data) return;
      const ctx = computeContext();
      renderLeaderboard(ctx);
      renderRepos(ctx);
    });

    els.periodControl.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.period = btn.dataset.period;
        els.periodControl.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
        renderAll();
      });
    });

    els.repoFilter.addEventListener("change", () => {
      state.repo = els.repoFilter.value;
      renderAll();
    });

    els.focusUserSelect?.addEventListener("change", () => {
      const val = els.focusUserSelect.value;
      if (!val) return;
      setFocusUser(val);
      renderAll();
    });

    els.toggleFocusOnly?.addEventListener("click", () => {
      if (!state.focusUser) return;
      state.focusOnly = !state.focusOnly;
      syncFocusUi();
      renderAll();
    });

    els.userFilter.addEventListener("change", () => {
      const val = els.userFilter.value;
      if (val === "all") {
        state.focusOnly = false;
      } else {
        setFocusUser(val);
        state.focusOnly = true;
      }
      syncFocusUi();
      renderAll();
    });

    els.toggleTeam?.addEventListener("click", () => {
      state.teamOnly = !state.teamOnly;
      resolveFocusUser();
      populateUserSelect();
      syncFocusUi();
      renderAll();
    });

    els.toggleBots.addEventListener("click", () => {
      state.includeBots = !state.includeBots;
      els.toggleBots.classList.toggle("active", state.includeBots);
      els.botsLabel.textContent = state.includeBots ? "Bots on" : "Bots off";
      resolveFocusUser();
      populateUserSelect();
      syncFocusUi();
      renderAll();
    });

    els.togglePrivacy.addEventListener("click", () => {
      state.privacyMode = !state.privacyMode;
      els.togglePrivacy.classList.toggle("active", state.privacyMode);
      populateRepoSelect();
      populateUserSelect();
      syncFocusUi();
      renderAll();
    });

    els.btnReloadData?.addEventListener("click", async () => {
      const token = getActiveGitHubToken();
      if (token) {
        await runBrowserCollectionNow({ fromModal: false });
      } else {
        await loadStatsSnapshot({ silent: false });
        if (!state.data) {
          await openConfigModal();
        }
      }
    });

    els.toggleAutoCollect?.addEventListener("click", () => {
      state.autoCollect = !state.autoCollect;
      try {
        localStorage.setItem(STORAGE_KEYS.autoCollect, state.autoCollect ? "1" : "0");
      } catch {}
      syncAutoCollectUi();
      if (state.autoCollect && getActiveGitHubToken() && !state.data) {
        runBrowserCollectionNow({ fromModal: false, silentNoConfig: true });
      }
    });

    els.heatmapMode.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.heatmapMode = btn.dataset.mode;
        els.heatmapMode.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
        if (state.data) renderHeatmap(computeContext());
      });
    });

    els.accentPicker?.querySelectorAll(".accent-swatch").forEach((btn) => {
      btn.addEventListener("click", () => {
        applyAccentColor(btn.dataset.color);
        renderAll();
      });
    });

    els.accentCustomInput?.addEventListener("input", () => {
      applyAccentColor(els.accentCustomInput.value);
      renderAll();
    });

    els.velocityMetricMode.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.velocityMode = btn.dataset.mode;
        els.velocityMetricMode.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
        if (state.data) renderVelocityChart(computeContext());
      });
    });

    bindConfigEvents();
  }

  function applyStatsData(data, sourceLabel = "") {
    const isFirstLoad = !state.data;
    state.data = data;
    seedCatalogFromStats(data);
    privacyMaps = buildPrivacyMaps(data);
    els.errorBanner.classList.add("hidden");

    const teamLogins = getTeamLogins(data);
    if (isFirstLoad) {
      state.teamOnly = teamLogins.length > 0;
    } else if (teamLogins.length === 0) {
      state.teamOnly = false;
    }

    resolveFocusUser();

    const genDate = new Date(data.generatedAt).toLocaleString("pt-BR");
    const suffix = sourceLabel ? ` (${sourceLabel})` : "";
    els.snapshotMeta.textContent = `${data.org || "Workspace"} — atualizado em ${genDate}${suffix}`;

    populateFilterControls();
    renderAll();
  }

  async function loadStatsSnapshot({ silent = false } = {}) {
    let fileData = null;
    try {
      const res = await fetch("./data/stats.json", { cache: "no-store" });
      if (res.ok) {
        fileData = await res.json();
      }
    } catch {}

    const idbData = await loadSnapshotFromIdb();

    let chosen = null;
    let sourceLabel = "";
    if (fileData && idbData) {
      const fileTs = new Date(fileData.generatedAt || 0).getTime();
      const idbTs = new Date(idbData.generatedAt || 0).getTime();
      if (idbTs > fileTs) {
        chosen = idbData;
        sourceLabel = "navegador";
      } else {
        chosen = fileData;
      }
    } else if (fileData) {
      chosen = fileData;
    } else if (idbData) {
      chosen = idbData;
      sourceLabel = "navegador";
    }

    if (chosen) {
      if (silent && state.data?.generatedAt && chosen.generatedAt === state.data.generatedAt) {
        return;
      }
      applyStatsData(chosen, sourceLabel);
      return;
    }

    if (silent && state.data) return;
    els.snapshotMeta.textContent = "Aguardando primeira coleta";
    els.errorBanner.classList.remove("hidden");
    els.errorBanner.innerHTML = `
      <strong>Nenhum snapshot carregado ainda.</strong><br/>
      Conecte sua conta GitHub, selecione a organização, os projetos e os devs e clique em <strong>Salvar e coletar agora</strong> (ou rode <code>python collect.py</code> localmente).
      <div class="onboarding-actions">
        <button type="button" class="cta-pill active" id="btn-onboarding-config">Conectar GitHub &amp; Configurar</button>
        <button type="button" class="cta-pill" id="btn-onboarding-retry">Tentar carregar novamente</button>
      </div>
    `;
    document.getElementById("btn-onboarding-config")?.addEventListener("click", openConfigModal);
    document.getElementById("btn-onboarding-retry")?.addEventListener("click", () => {
      loadStatsSnapshot({ silent: false });
    });
  }

  async function init() {
    let savedAccent = "#3B82F6";
    let savedToken = "";
    let savedClientId = "";
    let savedAutoCollect = false;
    try {
      savedAccent = localStorage.getItem(STORAGE_KEYS.accent) || "#3B82F6";
      savedToken = localStorage.getItem(STORAGE_KEYS.ghToken) || "";
      savedClientId = localStorage.getItem(STORAGE_KEYS.ghClientId) || "";
      savedAutoCollect = localStorage.getItem(STORAGE_KEYS.autoCollect) === "1";
    } catch {}
    state.autoCollect = savedAutoCollect;
    syncAutoCollectUi();
    applyAccentColor(savedAccent, false);
    if (els.cfgGhClientId && savedClientId) {
      els.cfgGhClientId.value = savedClientId;
    }

    configFileHandle = await loadStoredFileHandle();
    bindEvents();
    checkSfsDeviceSupport();
    if (savedToken) {
      ghSession.token = savedToken;
      fetchGitHubAccountAndOrgs(savedToken).then((ok) => {
        if (ok && !els.configModal.classList.contains("hidden")) {
          renderConfigModal();
        }
      });
    } else {
      syncTopbarAuthUi();
    }
    await loadStatsSnapshot({ silent: false });

    // Poll every 60s for updated snapshots and trigger hourly browser collection during work hours when enabled
    setInterval(() => {
      if (document.visibilityState !== "visible") return;
      loadStatsSnapshot({ silent: true });

      if (state.autoCollect && !state.collecting && getActiveGitHubToken()) {
        const now = new Date();
        const day = now.getDay();
        const hour = now.getHours();
        const isWorkHours = day >= 1 && day <= 5 && hour >= 8 && hour <= 19;
        const lastGen = state.data?.generatedAt ? new Date(state.data.generatedAt).getTime() : 0;
        if (isWorkHours && Date.now() - lastGen >= 3_600_000) {
          runBrowserCollectionNow({ fromModal: false, silentNoConfig: true });
        }
      }
    }, 60_000);
  }

  init();
})();
