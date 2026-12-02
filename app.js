(() => {
  "use strict";

  const state = {
    data: null,
    period: "all",
    domain: "all",
    repo: "all",
    user: "all",
    includeBots: false,
    privacyMode: false,
    heatmapMode: "org",
    velocityMode: "commits",
    searchQuery: "",
    accentColor: "#3B82F6"
  };

  const els = {
    snapshotMeta: document.getElementById("snapshot-meta"),
    errorBanner: document.getElementById("error-banner"),
    globalSearch: document.getElementById("global-search"),
    periodControl: document.getElementById("period-control"),
    domainFilters: document.getElementById("domain-filters"),
    repoFilter: document.getElementById("repo-filter"),
    userFilter: document.getElementById("user-filter"),
    toggleMe: document.getElementById("toggle-me"),
    accentPicker: document.getElementById("accent-picker"),
    accentCustomInput: document.getElementById("accent-custom-input"),
    toggleBots: document.getElementById("toggle-bots"),
    botsLabel: document.getElementById("bots-label"),
    togglePrivacy: document.getElementById("toggle-privacy"),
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
    repoTableWrap: document.getElementById("repo-table-wrap")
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
        localStorage.setItem("leds_insights_accent", valid);
      } catch {}
    }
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
        if (u.isMe || u.isBot) {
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

  function displayUser(key) {
    const u = state.data.users[key];
    if (!u) return key || "desconhecido";
    if (state.privacyMode && !u.isMe && !u.isBot) {
      return privacyMaps.userAliases[key] || "Dev";
    }
    return u.login || u.name || key;
  }

  function displayRepo(name) {
    if (state.privacyMode) {
      return privacyMaps.repoAliases[name] || "private-repo";
    }
    return name;
  }

  function isUserAllowed(key) {
    const u = state.data.users[key];
    if (!state.includeBots && u?.isBot) return false;
    return true;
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

    const matchesUser = (key) => state.user === "all" || key === state.user;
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
    const commitCounts = {};
    state.data.commits.forEach((c) => {
      if (isUserAllowed(c.a)) commitCounts[c.a] = (commitCounts[c.a] || 0) + 1;
    });
    const keys = Object.keys(state.data.users)
      .filter((k) => isUserAllowed(k))
      .sort((a, b) => (commitCounts[b] || 0) - (commitCounts[a] || 0));

    const options = [`<option value="all">Todos os devs (${keys.length})</option>`];
    keys.forEach((k) => {
      const tag = state.data.users[k].isMe ? " (você)" : "";
      options.push(
        `<option value="${esc(k)}" ${state.user === k ? "selected" : ""}>${esc(
          displayUser(k)
        )}${tag}</option>`
      );
    });
    els.userFilter.innerHTML = options.join("");
  }

  /* Card 1: Me vs Org + Concentric Orbital Radar */
  function renderMeCard(ctx) {
    const meKey = ctx.d.me;
    const meCommits = ctx.orgCommits.filter((c) => c.a === meKey);
    const mePrs = ctx.orgPrs.filter((p) => p.a === meKey);
    const meReviews = ctx.orgReviews.filter((r) => r.a === meKey);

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
    const rankIdx = ranked.findIndex(([k]) => k === meKey);

    els.meHeading.textContent = ctx.d.users[meKey]?.name || meKey;
    els.meRankBadge.textContent =
      rankIdx >= 0 ? `#${rankIdx + 1} de ${ranked.length}` : "Sem commits";

    els.meTripleMetrics.innerHTML = `
      <div class="metric-col">
        <span class="m-label">Commits</span>
        <span class="m-val c-accent">${fmtNum(meCommits.length)}</span>
        <span class="m-sub">${commitShare}% da org</span>
      </div>
      <div class="metric-col">
        <span class="m-label">Pull requests</span>
        <span class="m-val c-emerald">${fmtNum(mePrs.length)}</span>
        <span class="m-sub">${prShare}% da org</span>
      </div>
      <div class="metric-col">
        <span class="m-label">Reviews</span>
        <span class="m-val">${fmtNum(meReviews.length)}</span>
        <span class="m-sub">${revShare}% da org</span>
      </div>
    `;

    // Domain counts for configured user to place on concentric orbital radar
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

    // Coordinates (percentages) on the half-dome orbital arcs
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

    const meAvatar = ctx.d.users[meKey]?.avatarUrl;
    els.meOrbitalStage.innerHTML = `
      <svg viewBox="0 0 360 174" preserveAspectRatio="none" aria-hidden="true">
        <circle cx="180" cy="176" r="56" fill="none" stroke="rgba(255,255,255,0.08)" />
        <circle cx="180" cy="176" r="96" fill="none" stroke="rgba(255,255,255,0.06)" />
        <circle cx="180" cy="176" r="136" fill="none" stroke="rgba(255,255,255,0.045)" />
      </svg>
      ${pillsHtml}
      <div class="orbital-hub" title="${esc(meKey)}">${
        meAvatar ? `<img src="${esc(meAvatar)}" alt="${esc(meKey)}" />` : "GP"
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
    const meKey = ctx.d.me;

    ctx.viewCommits.forEach((c) => {
      if (!c.dt) return;
      const dt = new Date(c.dt);
      orgByDay[dt.getDay()]++;
      if (c.a === meKey) meByDay[dt.getDay()]++;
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
          <span class="dot-swatch"><i style="background:var(--accent)"></i>${esc(meKey)}</span>
        </div>
        <span style="font-family:var(--font-mono);font-size:11px;">Pico ${String(peakHour).padStart(2, "0")}h</span>
      </div>
    `;

    els.rhythmChart.querySelectorAll(".capsule-col").forEach((col) => {
      const i = Number(col.dataset.day);
      col.addEventListener("mousemove", (e) => {
        showTooltip(e, days[i], [
          `Total escopo: ${fmtNum(orgByDay[i])} commits`,
          `${meKey}: ${fmtNum(meByDay[i])} commits`
        ]);
      });
      col.addEventListener("mouseleave", hideTooltip);
    });
  }

  /* Card 4: Bezier Flow Ribbons (Domain -> Top Repos) matching Sankey card in Image 1 */
  function renderDomainFlow(ctx) {
    const commits = ctx.viewCommits;
    const prs = ctx.viewPrs;
    const meKey = ctx.d.me;

    const myTotal = commits.filter((c) => c.a === meKey).length;
    els.flowHeadlineStats.innerHTML = `
      <div><span>Commits</span><strong>${fmtNum(commits.length)}</strong></div>
      <div><span>${esc(meKey)}</span><strong>${fmtNum(myTotal)}</strong></div>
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
    const meKey = ctx.d.me;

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
      if (item.a === meKey) b.me++;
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
        showTooltip(e, useMonthly ? `Mês ${s.key}` : `Semana ${s.key}`, [
          `${isPrMode ? "PRs mergeadas" : "Commits"}: ${fmtNum(s.org)}`,
          `${meKey}: ${fmtNum(s.me)}`
        ]);
      });
      rect.addEventListener("mouseleave", hideTooltip);
    });
  }

  function renderHeatmap(ctx) {
    const meKey = ctx.d.me;
    const onlyMe = state.heatmapMode === "me";
    const daily = new Map();

    const bump = (iso, field) => {
      if (!iso) return;
      const key = iso.slice(0, 10);
      if (!daily.has(key)) daily.set(key, { commits: 0, prs: 0, reviews: 0, total: 0 });
      const row = daily.get(key);
      row[field]++;
      row.total++;
    };

    const baseCommits = onlyMe ? ctx.orgCommits.filter((c) => c.a === meKey) : ctx.viewCommits;
    const basePrs = onlyMe ? ctx.orgPrs.filter((p) => p.a === meKey) : ctx.viewPrs;
    const baseReviews = onlyMe ? ctx.orgReviews.filter((r) => r.a === meKey) : ctx.viewReviews;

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
                  const isMe = state.data.users[key]?.isMe;
                  return `
                  <div class="bucket-row" style="grid-template-columns: 118px 1fr 42px;">
                    <span class="bucket-label" style="${isMe ? "color:var(--ink);font-weight:600;" : ""}">${esc(displayUser(key))}</span>
                    <div class="bucket-track"><div class="bucket-fill ${isMe ? "bucket-fill-bright" : ""}" style="width:${((count / maxRev) * 100).toFixed(1)}%"></div></div>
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
              const isMe = Boolean(u?.isMe);
              const name = displayUser(row.key);
              const initials = name.slice(0, 2).toUpperCase();
              const showImg = u?.avatarUrl && (!state.privacyMode || isMe);
              const activeCls = state.user === row.key || (isMe && state.user === "all") ? "is-me" : "";
              return `
              <tr class="clickable ${activeCls}" data-user="${esc(row.key)}">
                <td>${idx + 1}</td>
                <td>
                  <div class="user-cell">
                    <span class="avatar">${showImg ? `<img src="${esc(u.avatarUrl)}" alt="" loading="lazy"/>` : esc(initials)}</span>
                    <span>${esc(name)}${isMe ? " (você)" : ""}</span>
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
        state.user = state.user === key ? "all" : key;
        els.userFilter.value = state.user;
        els.toggleMe.classList.toggle("active", state.user === state.data.me);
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

    const meKey = ctx.d.me;
    const anchor = ctx.d.generatedAt ? new Date(ctx.d.generatedAt) : new Date();
    const statsByRepo = {};
    ctx.scopedRepos.forEach((r) => {
      statsByRepo[r.name] = { repo: r, commits: 0, meCommits: 0, prs: 0, bins: [0, 0, 0, 0, 0, 0] };
    });

    ctx.viewCommits.forEach((c) => {
      const entry = statsByRepo[c.r];
      if (!entry) return;
      entry.commits++;
      if (c.a === meKey) entry.meCommits++;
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
            <th class="num">Sua %</th>
            <th class="num">Push</th>
          </tr>
        </thead>
        <tbody>
          ${rows
            .map(({ repo, commits, meCommits, prs, bins }) => {
              const dom = ctx.domainMap.get(repo.domainId);
              const myPct = commits ? ((meCommits / commits) * 100).toFixed(0) : "0";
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
                <td class="num ${meCommits > 0 ? "c-accent" : ""}" style="${meCommits === 0 ? "color:var(--ink-muted);" : ""}">${myPct}%</td>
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

  function bindEvents() {
    document.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        els.globalSearch.focus();
      }
    });

    els.globalSearch.addEventListener("input", () => {
      state.searchQuery = els.globalSearch.value;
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

    els.userFilter.addEventListener("change", () => {
      state.user = els.userFilter.value;
      els.toggleMe.classList.toggle("active", state.user === state.data?.me);
      renderAll();
    });

    els.toggleMe.addEventListener("click", () => {
      const meKey = state.data?.me;
      if (!meKey) return;
      state.user = state.user === meKey ? "all" : meKey;
      els.userFilter.value = state.user;
      els.toggleMe.classList.toggle("active", state.user === meKey);
      renderAll();
    });

    els.toggleBots.addEventListener("click", () => {
      state.includeBots = !state.includeBots;
      els.toggleBots.classList.toggle("active", state.includeBots);
      els.botsLabel.textContent = state.includeBots ? "Bots on" : "Bots off";
      populateUserSelect();
      renderAll();
    });

    els.togglePrivacy.addEventListener("click", () => {
      state.privacyMode = !state.privacyMode;
      els.togglePrivacy.classList.toggle("active", state.privacyMode);
      populateRepoSelect();
      populateUserSelect();
      renderAll();
    });

    els.heatmapMode.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.heatmapMode = btn.dataset.mode;
        els.heatmapMode.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
        renderHeatmap(computeContext());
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
        renderVelocityChart(computeContext());
      });
    });
  }

  async function init() {
    let savedAccent = "#3B82F6";
    try {
      savedAccent = localStorage.getItem("leds_insights_accent") || "#3B82F6";
    } catch {}
    applyAccentColor(savedAccent, false);

    bindEvents();

    try {
      const res = await fetch("./data/stats.json", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      state.data = data;
      privacyMaps = buildPrivacyMaps(data);

      const genDate = new Date(data.generatedAt).toLocaleString("pt-BR");
      els.snapshotMeta.textContent = `${data.org} — atualizado em ${genDate}`;
      if (data.me) {
        els.toggleMe.textContent = `Apenas ${data.me}`;
        const hmMeBtn = els.heatmapMode.querySelector('button[data-mode="me"]');
        if (hmMeBtn) hmMeBtn.textContent = data.me;
      }

      populateFilterControls();
      renderAll();
    } catch (err) {
      els.snapshotMeta.textContent = "Falha ao carregar data/stats.json";
      els.errorBanner.classList.remove("hidden");
      els.errorBanner.innerHTML = `
        <strong>Não foi possível carregar <code>data/stats.json</code> (${esc(err.message)}).</strong><br/>
        Execute <code>python collect.py</code> e sirva esta pasta por HTTP local (ex.: <code>powershell -ExecutionPolicy Bypass -File .\\serve.ps1</code>).
      `;
    }
  }

  init();
})();
