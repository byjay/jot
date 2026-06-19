/**
 * App Orchestrator
 *  - SEcMS Ribbon 메뉴 마운트
 *  - Auth 부트스트랩 (CF /api/config)
 *  - 단일 HTML에서 추출한 main-core (App IIFE)에 메뉴 어댑터 주입
 *  - 통합(?embed=1) 모드 감지 → 메뉴/푸터 숨김 + postMessage 인터페이스 활성
 *
 * 단독 운영 우선. 통합은 훅만 마련.
 */
"use strict";
(function () {
  const params = new URLSearchParams(location.search);
  const isEmbed = params.get("embed") === "1";
  if (isEmbed) document.body.dataset.embed = "1";

  // ── 통합 모드: 부모 윈도우와 통신 인터페이스 (Phase 2에서 확장) ──
  const Bridge = {
    send(type, payload) {
      if (window.parent !== window) {
        try { window.parent.postMessage({ source: "secms-cable", type, payload }, "*"); } catch {}
      }
    },
    on(handler) {
      window.addEventListener("message", (e) => {
        if (!e.data || e.data.target !== "secms-cable") return;
        handler(e.data);
      });
    },
  };
  window.SECMSBridge = Bridge;

  document.addEventListener("DOMContentLoaded", async () => {
    // 1) Auth 설정 로드 (CF env)
    const authResult = await Auth.loadConfig();
    if (window.App && typeof App.applyAuthConfig === "function") {
      App.applyAuthConfig(Auth.config);
    }
    Bridge.send("ready", { authSource: authResult.source });

    // 2) Ribbon 메뉴 마운트
    const titleEl = document.getElementById("secms-titlebar");
    const ribbonEl = document.getElementById("secms-ribbon");
    const ctx = {
      vesselId: (window.Store && Store.getActiveVessel) ? Store.getActiveVessel().id : "HK2401",
      savedCount: 0,
      themeName: "Amber Warm",
      langCode: "KO",
      counterText: "0 C / 0 N",
      currentUser: Auth.loadSession(),
      buildTime: new Date().toISOString().slice(0, 16).replace("T", " "),
      activeId: "cableList",
    };
    // ── 보안 가드: 인증 안 됐으면 거부 (mode가 "app"일 때만 통과) ──
    function requireAuth() {
      const u = Auth.loadSession();
      const mode = document.body.dataset.mode || "";
      // mode가 "app"이거나 비어있으면(부팅 직후) + 세션이 있으면 OK
      if (!u) {
        showToast("로그인 후 사용 가능합니다");
        return false;
      }
      if (mode === "name" || mode === "select") {
        showToast("로그인 후 사용 가능합니다");
        return false;
      }
      return true;
    }

    if (titleEl && ribbonEl) {
      SECMSMenu.mount({
        titleEl, ribbonEl, ctx,
        on: {
          // ── 뷰 전환: hash 변경 → 단일 HTML main-core가 이미 #cableList/#dashboard/#report/#calendar/#shipInfo 라우팅 처리 ──
          view: (viewId) => {
            if (!requireAuth()) return;
            location.hash = viewId;
            // App이 hash 변경을 감지하지 않으면 강제 진입 (init 이후 노출된 게 없으므로 hash 직접 처리)
            // main-core 내부 navigate() 함수가 nav-tabs 클릭으로만 호출되므로,
            // 여기서는 hidden #nav-tabs의 동일한 data-view 버튼을 click()으로 트리거한다
            const navBtn = document.querySelector(`#nav-tabs [data-view="${viewId}"]`);
            if (navBtn) navBtn.click();
            SECMSMenu.setActive(ribbonEl, viewId);
            Bridge.send("view-change", { viewId });
          },
          // ── 액션: hidden 호환 버튼 click() forwarding ──
          action: (action) => {
            const click = (id) => document.getElementById(id)?.click();
            // logout은 항상 허용. 나머지는 인증 필요.
            if (action !== "logout" && action !== "user-menu" && !requireAuth()) return;
            switch (action) {
              case "logout":      Auth.clearSession(); click("btn-logout"); break;
              case "upload":      click("btn-import-file"); break;
              case "export-all":  click("btn-export-all"); break;
              case "undo":        click("btn-undo"); break;
              case "json-save":
                showToast("JSON 저장: 전체 내보내기를 사용하세요 (DATA › Export All)");
                break;
              case "json-load":
                click("btn-import-file"); // 동일 입력창으로 파일 선택 (xlsx/csv/tsv)
                break;
              case "export-cable":
                // Cable List 화면에서 자체 export 버튼 사용
                click("btn-export-all");
                break;
              case "history":
                if (window.AuditLog?.openViewer) AuditLog.openViewer();
                else showToast("작업이력: Cable List 헤더의 📜 버튼을 사용하세요");
                break;
              case "manual":
                window.open("/manual/", "_blank", "noopener");
                break;
              case "whatsnew":
                showToast("✨ Cable 포설관리 v6 · SEcMS Ribbon 통합 빌드");
                break;
              case "user-menu":
                showToast(`👤 ${Auth.loadSession()?.name || "Guest"}`);
                break;
              default:
                showToast(`Action: ${action}`);
            }
          },
          toast: showToast,
        },
      });

      // hashchange로도 메뉴 active 상태 동기화
      window.addEventListener("hashchange", () => {
        const id = decodeURIComponent(location.hash.replace(/^#/, "")) || "cableList";
        SECMSMenu.setActive(ribbonEl, id);
      });

      // ── data-mode/세션 변경 시 Title bar 다시 그리기 (Guest → 실제 이름) ──
      const refreshTitle = () => {
        const u = Auth.loadSession();
        const v = (window.Store && Store.getActiveVessel) ? Store.getActiveVessel() : null;
        SECMSMenu.refreshTitle(titleEl, {
          ...ctx,
          vesselId: v?.id || ctx.vesselId,
          currentUser: u,
        });
        // 새로 그렸으니 Title bar 버튼 핸들러 재바인딩
        titleEl.querySelector("#tb-btn-logout")?.addEventListener("click", () => Auth.clearSession() || document.getElementById("btn-logout")?.click() || location.reload());
        titleEl.querySelector("#tb-btn-undo")?.addEventListener("click", () => document.getElementById("btn-undo")?.click());
        titleEl.querySelector("#tb-btn-json")?.addEventListener("click", () => document.getElementById("btn-export-all")?.click());
        titleEl.querySelector("#tb-btn-user")?.addEventListener("click", () => showToast(`👤 ${u?.name || "Guest"}`));
      };
      const mo = new MutationObserver(refreshTitle);
      mo.observe(document.body, { attributes: true, attributeFilter: ["data-mode"] });
      // 첫 1초 동안 폴링 (App.init이 setMode 호출 시점 대비)
      setTimeout(refreshTitle, 300);
      setTimeout(refreshTitle, 1000);
      setTimeout(refreshTitle, 2500);
    }
  });

  function showToast(msg) {
    const t = document.getElementById("toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("on");
    clearTimeout(showToast._tid);
    showToast._tid = setTimeout(() => t.classList.remove("on"), 2400);
  }
  window.showToast = window.showToast || showToast;
})();
