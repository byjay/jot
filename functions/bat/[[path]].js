// jot.blogreet.com/bat/* → 멀티테넌트 배팅 워커로 위임 (Cloudflare Pages Functions)
// 본체: ./_betting-worker.js (export default { fetch }). KV 바인딩: env.BAT_KV
import worker from './_betting-worker.js';
export const onRequest = (context) => worker.fetch(context.request, context.env, context);
