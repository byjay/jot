/**
 * Logger — 글로벌 로그 수집기
 *  - console.log/info/warn/error 후킹
 *  - window.error / unhandledrejection 캡처
 *  - LocalStorage 영속 (최근 500건)
 *  - window.LOGS, window.Logger.dump(), window.Logger.clear()
 *  - /api/log로 전송 가능 (옵션, R2 저장 단계에서 활성)
 *
 * 로드: index.html에서 가장 먼저 (다른 스크립트 에러도 캡처하기 위해)
 */
"use strict";
(function () {
  const KEY = "secms-cable:logs";
  const MAX = 500;

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY) || "[]"); }
    catch { return []; }
  }
  function save(arr) {
    try { localStorage.setItem(KEY, JSON.stringify(arr.slice(-MAX))); }
    catch { /* quota — drop */ }
  }

  const buf = load();

  function record(level, args, extra) {
    const entry = {
      t: Date.now(),
      iso: new Date().toISOString(),
      level,
      msg: args.map((a) => {
        if (a instanceof Error) return `${a.name}: ${a.message}\n${a.stack || ""}`;
        if (typeof a === "object") {
          try { return JSON.stringify(a); } catch { return String(a); }
        }
        return String(a);
      }).join(" "),
      url: location.href,
      ...(extra || {}),
    };
    buf.push(entry);
    if (buf.length > MAX) buf.splice(0, buf.length - MAX);
    save(buf);
  }

  // console 후킹
  ["log", "info", "warn", "error", "debug"].forEach((level) => {
    const orig = console[level].bind(console);
    console[level] = function (...args) {
      try { record(level, args); } catch {}
      orig(...args);
    };
  });

  // window error
  window.addEventListener("error", (e) => {
    record("error", [`[window.error] ${e.message}`, e.filename + ":" + e.lineno + ":" + e.colno], {
      stack: e.error?.stack,
    });
  });
  window.addEventListener("unhandledrejection", (e) => {
    record("error", [`[unhandledrejection] ${e.reason?.message || e.reason}`], {
      stack: e.reason?.stack,
    });
  });

  // 페이지 가시성 / 네비게이션 이벤트
  window.addEventListener("DOMContentLoaded", () => record("info", ["[boot] DOMContentLoaded"], {
    perfNav: performance.getEntriesByType?.("navigation")?.[0]?.toJSON?.() || null,
  }));
  window.addEventListener("load", () => {
    const t = performance.timing || {};
    record("info", ["[boot] load complete"], {
      tDom: t.domContentLoadedEventEnd - t.navigationStart,
      tLoad: t.loadEventEnd - t.navigationStart,
    });
  });

  // 노출
  window.LOGS = buf;
  window.Logger = {
    record(level, ...args) { record(level, args); },
    dump() { return buf.slice(); },
    download() {
      const blob = new Blob(
        [buf.map((e) => JSON.stringify(e)).join("\n")],
        { type: "application/x-ndjson" }
      );
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `secms-cable-logs-${Date.now()}.ndjson`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    },
    clear() { buf.length = 0; save(buf); },
    count() { return buf.length; },
    // R2 저장 단계에서 활성: POST /api/log로 전송
    async flush(endpoint = "/api/log") {
      if (buf.length === 0) return { ok: true, sent: 0 };
      const body = JSON.stringify({ logs: buf });
      try {
        const r = await fetch(endpoint, { method: "POST", body, headers: { "Content-Type": "application/json" } });
        if (r.ok) { buf.length = 0; save(buf); return { ok: true, sent: 0 }; }
        return { ok: false, status: r.status };
      } catch (e) {
        return { ok: false, error: e.message };
      }
    },
  };

  record("info", ["[Logger] initialized"]);
})();
