// jot.blogreet.com/bat/* → 멀티테넌트 배팅 워커로 위임 (Cloudflare Pages Functions)
// 본체: ./_betting-worker.js (export default { fetch }). KV 바인딩: env.BAT_KV
//
// 프로덕션은 실제 KV(env.BAT_KV)를 그대로 사용한다.
// KV 바인딩이 없는 스테이징에서는 같은 인터페이스(get/put/delete)를 D1로 흉내 내
// /bat 화면·API가 동작하도록 한다(운영 KV 데이터를 건드리지 않기 위함).
import worker from './_betting-worker.js';

const makeD1Kv = (db) => {
  let ready = null;
  const ensure = () => {
    if (!ready) {
      ready = db
        .prepare('CREATE TABLE IF NOT EXISTS bat_kv (key TEXT PRIMARY KEY, value TEXT NOT NULL)')
        .run()
        .catch(() => {});
    }
    return ready;
  };
  return {
    async get(key, type) {
      await ensure();
      try {
        const row = await db.prepare('SELECT value FROM bat_kv WHERE key = ?').bind(String(key)).first();
        if (!row) return null;
        return type === 'json' ? JSON.parse(row.value) : row.value;
      } catch {
        return null;
      }
    },
    async put(key, value) {
      await ensure();
      try {
        await db
          .prepare('INSERT INTO bat_kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
          .bind(String(key), String(value))
          .run();
      } catch {
        /* noop */
      }
    },
    async delete(key) {
      await ensure();
      try {
        await db.prepare('DELETE FROM bat_kv WHERE key = ?').bind(String(key)).run();
      } catch {
        /* noop */
      }
    },
  };
};

export const onRequest = (context) => {
  const env = context.env || {};
  const batKv = env.BAT_KV || (env.DB ? makeD1Kv(env.DB) : undefined);
  return worker.fetch(context.request, { ...env, BAT_KV: batKv }, context);
};
