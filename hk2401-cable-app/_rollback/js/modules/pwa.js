/**
 * PWA 설치 + Service Worker 등록
 *  - beforeinstallprompt 캐치 → 설치 가능 시 ribbon에 [📲 앱 설치] 버튼 표시
 *  - sw.js 등록
 *  - 새 버전 감지 시 알림
 */
"use strict";
(function () {
  // ─── Service Worker 등록 ───
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js")
        .then((reg) => {
          console.info("[PWA] SW 등록됨", reg.scope);
          reg.addEventListener("updatefound", () => {
            const sw = reg.installing;
            sw?.addEventListener("statechange", () => {
              if (sw.state === "installed" && navigator.serviceWorker.controller) {
                showUpdateAvailable();
              }
            });
          });
        })
        .catch((err) => console.warn("[PWA] SW 등록 실패", err));
    });
  }

  // ─── 설치 가능 감지 ───
  let deferredPrompt = null;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    console.info("[PWA] 설치 가능");
    showInstallButton();
  });
  window.addEventListener("appinstalled", () => {
    console.info("[PWA] 설치됨");
    deferredPrompt = null;
    hideInstallButton();
    if (window.showToast) showToast("✅ 앱 설치 완료 — 바탕화면 아이콘에서 실행하세요");
  });

  function showInstallButton() {
    const btn = document.getElementById("tb-btn-install");
    if (btn) btn.hidden = false;
  }
  function hideInstallButton() {
    const btn = document.getElementById("tb-btn-install");
    if (btn) btn.hidden = true;
  }
  async function promptInstall() {
    if (!deferredPrompt) {
      // 이미 설치되었거나 지원 안 함
      if (window.showToast) showToast("이미 설치되었거나 브라우저가 지원하지 않습니다 (Chrome/Edge 권장)");
      return;
    }
    deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    console.info("[PWA] user choice:", choice.outcome);
    deferredPrompt = null;
    hideInstallButton();
  }

  function showUpdateAvailable() {
    if (window.showToast) showToast("🔄 새 버전이 있습니다 — 새로고침으로 업데이트");
  }

  // 외부 노출
  window.PWA = {
    promptInstall,
    isStandalone: () => window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true,
    isInstallable: () => !!deferredPrompt,
    forceUpdate: () => {
      if (navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ type: "skipWaiting" });
        location.reload();
      }
    },
    clearCache: () => {
      navigator.serviceWorker.controller?.postMessage({ type: "clearCache" });
    },
  };

  // 이미 standalone(설치된 PWA)에서 실행 중이면 로그
  if (window.matchMedia("(display-mode: standalone)").matches) {
    console.info("[PWA] standalone 모드로 실행 중");
    document.body.dataset.pwa = "standalone";
  }
})();
