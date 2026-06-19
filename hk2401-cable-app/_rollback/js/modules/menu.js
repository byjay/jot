/**
 * SEcMS Ribbon Menu — 2단 (Title + Ribbon) 컴포넌트
 * 레퍼런스: 3D-Tool FreeViewer · SEcMS TopNavBar.tsx
 *
 * 의존: 없음 (vanilla)
 * 마운트: window.SECMSMenu.mount({ titleEl, ribbonEl, views, on })
 * 활성 탭: window.SECMSMenu.setActive(viewId)
 * 그룹/항목 정의는 NAV_GROUPS 상수.
 *
 * 단독 운영 시 Cable 포설관리 코어 5뷰만 활성, 나머지는 disabled (Pro 안내).
 */
"use strict";
(function () {
  // ─── 메뉴 데이터 (SEcMS 메인 메뉴와 1:1 매핑) ───
  const NAV_GROUPS = [
    {
      id: "master", label: "MASTER",
      items: [
        { id: "cabletype", label: "Cable Type", icon: "▦", pro: true },
        { id: "shipInfo",  label: "Ship Info",  icon: "🚢", view: "shipInfo" },
      ],
    },
    {
      id: "schedule", label: "SCHEDULE",
      items: [
        { id: "cableList", label: "Cable List", icon: "≡", view: "cableList" },
      ],
    },
    {
      id: "routing", label: "ROUTING",
      items: [
        { id: "routing",    label: "Routing",   icon: "🗺", pro: true },
        { id: "nodemap",    label: "Node Map",  icon: "◈",  pro: true },
        { id: "fill3d",     label: "Fill & 3D", icon: "▣",  pro: true },
        { id: "3dmap",      label: "3D Map",    icon: "◧",  pro: true },
      ],
    },
    {
      id: "report", label: "REPORT",
      items: [
        { id: "dashboard", label: "Dashboard", icon: "▥", view: "dashboard" },
        { id: "report",    label: "Analysis",  icon: "📊", view: "report" },
        { id: "history",   label: "History",   icon: "🕘", action: "history" },
      ],
    },
    {
      id: "validation", label: "VALIDATION",
      items: [
        { id: "interference", label: "Interference", icon: "⚠", pro: true },
        { id: "voltagedrop",  label: "Voltage Drop", icon: "⚡", pro: true },
        { id: "classrule",    label: "Class Rules",  icon: "🛡", pro: true },
        { id: "failedroutes", label: "Failed Routes",icon: "✖",  pro: true },
      ],
    },
    {
      id: "quantity", label: "QUANTITY",
      items: [
        { id: "bom",        label: "BOM+",       icon: "📦", pro: true },
        { id: "drum",       label: "Drum",       icon: "◯",  pro: true },
        { id: "deckqty",    label: "Deck Qty",   icon: "▤",  pro: true },
        { id: "bottleneck", label: "Bottleneck", icon: "▼",  pro: true },
      ],
    },
    {
      id: "sourcing", label: "SOURCING",
      items: [
        { id: "procurement", label: "Procurement", icon: "🛒", pro: true },
        { id: "pos",         label: "POS",         icon: "📋", pro: true },
        { id: "installation",label: "Installation",icon: "🗓",  view: "calendar" },
        { id: "inventory",   label: "Inventory",   icon: "🏪", pro: true },
      ],
    },
    {
      id: "tools", label: "TOOLS",
      items: [
        { id: "manual",     label: "Cable Manual", icon: "📖", action: "manual" },
        { id: "whatsnew",   label: "What's New",   icon: "✨", action: "whatsnew" },
        { id: "converter",  label: "Converter",    icon: "⇄",  pro: true },
        { id: "pricing",    label: "Pricing",      icon: "💎", pro: true },
      ],
    },
    {
      id: "data", label: "DATA",
      items: [
        { id: "upload",      label: "Upload",       icon: "↑", action: "upload" },
        { id: "export-cable",label: "Export Cable", icon: "↓", action: "export-cable" },
        { id: "export-all",  label: "Export All",   icon: "📥", action: "export-all" },
      ],
    },
  ];

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function renderTitleBar(titleEl, ctx) {
    const { vesselId, savedCount, themeName, langCode, counterText, currentUser } = ctx;
    titleEl.innerHTML = `
      <a class="tb-logo" href="https://secms.tech" target="_blank" rel="noopener" title="secms.tech 메인" style="display:inline-flex;align-items:center;gap:6px;text-decoration:none;">
        <img class="tb-logo-img" src="assets/logo.png?v=20260505e" alt="SEcMS" style="height:22px;object-fit:contain;display:block;">
        <span style="font-weight:800;letter-spacing:0.02em;">SEcMS</span>
      </a>
      <span class="tb-version">v6</span>
      <span class="tb-build" id="tb-buildtime">${escapeHtml(ctx.buildTime || "")}</span>
      <span class="tb-pill" title="현재 호선">📁 ${escapeHtml(vesselId || "호선 미선택")}</span>
      <button class="tb-btn" id="tb-btn-undo" type="button" title="되돌리기 (Ctrl+Z)" disabled>↶ Undo</button>
      <span class="tb-spacer"></span>
      <span class="tb-pill ${savedCount > 0 ? "success" : "muted"}" title="자동 저장">💾 저장됨 · ${savedCount || 0}</span>
      <button class="tb-btn" id="tb-btn-json" type="button" title="JSON 저장">{} JSON</button>
      <span class="tb-pill muted">🎨 ${escapeHtml(themeName || "Default")}</span>
      <span class="tb-pill muted">🌐 ${escapeHtml(langCode || "KO")}</span>
      <span class="tb-pill" title="0건 / 0건">${escapeHtml(counterText || "0 C / 0 N")}</span>
      <button class="tb-btn primary" id="tb-btn-user" type="button" title="${escapeHtml((currentUser && currentUser.name) || "Guest")}">
        👤 ${escapeHtml((currentUser && currentUser.name) || "Guest")}
      </button>
      <button class="tb-btn danger" id="tb-btn-logout" type="button">Logout</button>`;
  }

  function renderRibbon(ribbonEl, ctx) {
    const html = NAV_GROUPS.map((group) => `
      <div class="ribbon-group" data-group="${group.id}">
        <div class="ribbon-group-items">
          ${group.items.map((item) => `
            <button class="ribbon-btn ${item.id === ctx.activeId ? "active" : ""}"
                    data-item="${item.id}"
                    data-view="${item.view || ""}"
                    data-action="${item.action || ""}"
                    data-disabled="${item.pro ? 1 : 0}"
                    title="${escapeHtml(item.label)}${item.pro ? " · Pro 기능 (secms.tech 통합 시 활성)" : ""}"
                    type="button">
              <span class="ic">${item.icon}</span>
              <span>${escapeHtml(item.label)}</span>
            </button>
          `).join("")}
        </div>
        <div class="ribbon-group-label">${escapeHtml(group.label)}</div>
      </div>`).join("");
    ribbonEl.innerHTML = html;
  }

  function bind(titleEl, ribbonEl, on) {
    // Title bar 액션
    titleEl.querySelector("#tb-btn-logout")?.addEventListener("click", () => on.action && on.action("logout"));
    titleEl.querySelector("#tb-btn-undo")?.addEventListener("click", () => on.action && on.action("undo"));
    titleEl.querySelector("#tb-btn-json")?.addEventListener("click", () => on.action && on.action("json-save"));
    titleEl.querySelector("#tb-btn-user")?.addEventListener("click", () => on.action && on.action("user-menu"));

    // Ribbon 위임 클릭
    ribbonEl.addEventListener("click", (e) => {
      const btn = e.target.closest(".ribbon-btn");
      if (!btn) return;
      if (btn.dataset.disabled === "1") {
        on.toast && on.toast(`${btn.querySelector("span:last-child")?.textContent} · SEcMS 통합 시 활성됩니다.`);
        return;
      }
      const view = btn.dataset.view;
      const action = btn.dataset.action;
      if (view) on.view && on.view(view);
      else if (action) on.action && on.action(action);
    });
  }

  function setActive(ribbonEl, viewId) {
    ribbonEl.querySelectorAll(".ribbon-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === viewId);
    });
  }

  window.SECMSMenu = {
    NAV_GROUPS,
    mount(opts) {
      renderTitleBar(opts.titleEl, opts.ctx || {});
      renderRibbon(opts.ribbonEl, opts.ctx || {});
      bind(opts.titleEl, opts.ribbonEl, opts.on || {});
    },
    refreshTitle(titleEl, ctx) { renderTitleBar(titleEl, ctx); },
    setActive,
  };
})();
