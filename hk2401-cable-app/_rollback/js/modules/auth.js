/**
 * Auth — CF /api/config 기반 보안 로그인 어댑터
 * 단독 운영(standalone) 위주. 통합(integrated) 시 부모로부터 토큰 수신 가능.
 *
 * 사용:
 *   const cfg = await Auth.loadConfig();        // CF env에서 비밀번호/사용자 가져옴
 *   if (Auth.isAllowedOperator(name)) {...}
 *   if (Auth.checkOperatorPw(pw)) {...}
 *   if (Auth.checkAdmin(id, pw)) {...}
 */
"use strict";
window.Auth = (function () {
  // ⚠️ main-core.js의 USER_SESSION_KEY와 반드시 동일해야 함 (그렇지 않으면 로그인이 인식 안 됨)
  const STORE_KEY = "hk2401-cable-system:operator";
  const FALLBACK_USERS = ["신도식", "김용수"]; // CF 미설정 시 폴백
  let allowedNames = FALLBACK_USERS.slice();
  let operatorPassword = "";
  let adminId = "";
  let adminPassword = "";
  let configLoaded = false;

  async function loadConfig() {
    try {
      const resp = await fetch("/api/config", { cache: "no-store" });
      if (!resp.ok) throw new Error("config " + resp.status);
      const cfg = await resp.json();
      if (Array.isArray(cfg.users) && cfg.users.length) allowedNames = cfg.users.slice();
      if (cfg.userPassword) operatorPassword = String(cfg.userPassword);
      if (cfg.adminId) adminId = String(cfg.adminId);
      if (cfg.adminPassword) adminPassword = String(cfg.adminPassword);
      configLoaded = true;
      return { ok: true, source: "cf" };
    } catch (err) {
      // CF 환경이 아닌 로컬/오프라인 — 폴백 (개발 모드)
      console.warn("[Auth] CF /api/config 실패, 폴백 사용:", err.message);
      configLoaded = true;
      return { ok: false, source: "fallback", error: err.message };
    }
  }

  function isAllowedOperator(name) {
    if (!name) return false;
    const n = String(name).trim();
    if (!allowedNames.length) return true; // 환경변수 미설정 → 누구나 통과(개발 모드)
    return allowedNames.some((u) => u.trim() === n);
  }
  function checkOperatorPw(pw) {
    if (!operatorPassword) return true; // 비번 미설정 → 통과
    return String(pw) === operatorPassword;
  }
  function checkAdmin(id, pw) {
    const idOk = !adminId || String(id).trim() === adminId;
    const pwOk = !adminPassword || String(pw) === adminPassword;
    return idOk && pwOk;
  }

  function saveSession(user) {
    sessionStorage.setItem(STORE_KEY, JSON.stringify(user));
  }
  function loadSession() {
    try { return JSON.parse(sessionStorage.getItem(STORE_KEY) || "null"); }
    catch { return null; }
  }
  function clearSession() {
    sessionStorage.removeItem(STORE_KEY);
  }

  return {
    loadConfig,
    isAllowedOperator,
    checkOperatorPw,
    checkAdmin,
    saveSession, loadSession, clearSession,
    get config() {
      return { allowedNames, hasOperatorPw: !!operatorPassword, hasAdminId: !!adminId, hasAdminPw: !!adminPassword, loaded: configLoaded };
    },
  };
})();
