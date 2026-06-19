/**
 * Sync — Store ↔ R2 자동 동기화
 *
 * 동작:
 *   - 부팅 시 GET /api/load 시도 → 성공하면 Store에 import (LocalStorage보다 신뢰)
 *   - Store.subscribe(...) 변경 감지 → debounce 1500ms → POST /api/save
 *   - 종료 직전 (beforeunload/pagehide) sendBeacon 으로 강제 flush
 *   - 30초마다 Logger.flush() 로 R2에 로그 push
 *
 * 사용:
 *   Sync.init();   // index.html boot 끝부분 또는 app.js 끝에서 호출
 *   Sync.now();    // 즉시 강제 저장 (파일 업로드 후 등)
 *   Sync.status(); // {lastSavedAt, pending, online, ...}
 */
"use strict";
window.Sync = (function () {
  const DEBOUNCE_MS = 1500;
  const LOG_FLUSH_MS = 30000;
  let pendingTimer = null;
  let lastSavedAt = null;
  let lastSaveOk = null;
  let lastError = null;
  let inFlight = false;
  let queueAfter = false;
  let initialized = false;

  function vesselId() {
    try { return window.Store?.getActiveVessel?.()?.id || "HK2401"; }
    catch { return "HK2401"; }
  }

  function buildPayload() {
    if (!window.Store) return null;
    try {
      const state = window.Store.getState?.() || {};
      return {
        version: 1,
        savedAt: new Date().toISOString(),
        vessels: state.vessels || [],
        cablesByVessel: state.cablesByVessel || {},
        phonesByVessel: state.phonesByVessel || {},
        activeVesselId: state.activeVesselId || null,
      };
    } catch (e) {
      console.error("[Sync] buildPayload 실패", e);
      return null;
    }
  }

  async function doSave(source) {
    if (!isAuthed()) return { ok: false, error: "not authed" };
    const payload = buildPayload();
    if (!payload) return { ok: false, error: "no payload" };
    if (inFlight) { queueAfter = true; return { ok: false, error: "in-flight" }; }
    inFlight = true;
    try {
      const r = await fetch("/api/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vesselId: vesselId(), payload, source: source || "auto" }),
      });
      const json = await r.json().catch(() => ({}));
      if (r.ok && json.ok) {
        lastSavedAt = json.savedAt || new Date().toISOString();
        lastSaveOk = true; lastError = null;
        updateBadge();
        console.info("[Sync] saved", json.snapshotKey, json.size + "B");
        return json;
      }
      lastSaveOk = false; lastError = json.error || `HTTP ${r.status}`;
      console.warn("[Sync] save 실패", lastError);
      return { ok: false, error: lastError };
    } catch (e) {
      lastSaveOk = false; lastError = e.message;
      console.warn("[Sync] save 예외", e.message);
      return { ok: false, error: e.message };
    } finally {
      inFlight = false;
      if (queueAfter) { queueAfter = false; schedule("queued"); }
    }
  }

  function schedule(reason) {
    if (pendingTimer) clearTimeout(pendingTimer);
    pendingTimer = setTimeout(() => { pendingTimer = null; doSave(reason); }, DEBOUNCE_MS);
  }

  async function loadFromR2() {
    try {
      const r = await fetch(`/api/load?vessel=${encodeURIComponent(vesselId())}`, { cache: "no-store" });
      if (r.status === 404) { console.info("[Sync] R2에 데이터 없음 — 로컬 사용"); return null; }
      if (!r.ok) { console.warn("[Sync] load HTTP " + r.status); return null; }
      const json = await r.json();
      if (!json.ok) return null;
      console.info("[Sync] R2에서 로드됨", json.savedAt, json.size + "B");
      return json;
    } catch (e) {
      console.warn("[Sync] load 예외", e.message);
      return null;
    }
  }

  function applyPayloadToStore(payload) {
    if (!window.Store || !payload) return false;
    try {
      // Store가 직접 import할 수 있는 함수가 있으면 사용, 없으면 setState 시도
      if (typeof Store.replaceState === "function") {
        Store.replaceState(payload);
        return true;
      }
      // 폴백: localStorage 키 직접 덮어쓰고 reload
      const stateKey = "hk2401-cable-system:v3";
      const oldRaw = localStorage.getItem(stateKey);
      const oldState = oldRaw ? JSON.parse(oldRaw) : {};
      const merged = {
        ...oldState,
        vessels: payload.vessels || oldState.vessels || [],
        cablesByVessel: payload.cablesByVessel || oldState.cablesByVessel || {},
        phonesByVessel: payload.phonesByVessel || oldState.phonesByVessel || {},
        activeVesselId: payload.activeVesselId || oldState.activeVesselId,
      };
      localStorage.setItem(stateKey, JSON.stringify(merged));
      console.info("[Sync] LocalStorage에 R2 데이터 머지됨 — 새로고침 권장");
      return true;
    } catch (e) {
      console.error("[Sync] applyPayloadToStore 실패", e);
      return false;
    }
  }

  function updateBadge() {
    const el = document.querySelector("#secms-titlebar .tb-pill.success, #secms-titlebar .tb-pill.muted");
    if (el && el.textContent.includes("저장됨")) {
      const when = lastSavedAt ? new Date(lastSavedAt).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" }) : "—";
      el.textContent = `💾 R2 저장 · ${when}`;
      el.className = `tb-pill ${lastSaveOk ? "success" : "danger"}`;
    }
  }

  function bindStoreSubscription() {
    if (!window.Store?.subscribe) {
      console.warn("[Sync] Store.subscribe 없음 — 자동 저장 비활성");
      return;
    }
    Store.subscribe((evt) => {
      schedule(evt?.reason || "store-change");
    });
  }

  function bindUnload() {
    const flush = () => {
      const payload = buildPayload();
      if (!payload) return;
      const blob = new Blob(
        [JSON.stringify({ vesselId: vesselId(), payload, source: "unload" })],
        { type: "application/json" }
      );
      try { navigator.sendBeacon("/api/save", blob); } catch {}
    };
    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", flush);
  }

  function bindLogFlush() {
    setInterval(() => { window.Logger?.flush?.("/api/log").catch(() => {}); }, LOG_FLUSH_MS);
  }

  function isAuthed() {
    try {
      const mode = document.body.dataset.mode || "";
      const u = window.Auth?.loadSession?.();
      return !!u && (mode === "app" || mode === "");
    } catch { return false; }
  }

  async function init() {
    if (initialized) return;
    initialized = true;
    console.info("[Sync] init (대기: 로그인 후 활성)");

    // 인증 후 1회 부팅 동기화
    let booted = false;
    const tryBoot = async () => {
      if (booted || !isAuthed()) return;
      booted = true;
      for (let i = 0; i < 20; i++) {
        if (window.Store?.getState) break;
        await new Promise((r) => setTimeout(r, 100));
      }
      const r = await loadFromR2();
      if (r?.payload) applyPayloadToStore(r.payload);
      bindStoreSubscription();
      bindUnload();
      bindLogFlush();
      console.info("[Sync] 활성화됨 (인증 확인)");
    };
    // body data-mode 변화 감지 → app 모드 전환 시 init
    const obs = new MutationObserver(() => tryBoot());
    obs.observe(document.body, { attributes: true, attributeFilter: ["data-mode"] });
    setTimeout(tryBoot, 500);
    setTimeout(tryBoot, 1500);
  }

  return {
    init,
    now: (source) => doSave(source || "manual"),
    status: () => ({ lastSavedAt, lastSaveOk, lastError, inFlight, vesselId: vesselId() }),
    forceLoad: loadFromR2,
  };
})();

// 자동 init (DOMContentLoaded 후)
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => Sync.init(), { once: true });
} else {
  Sync.init();
}
