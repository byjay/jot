// ⚽ 멀티테넌트 배팅 게임 (SEASTAR BET) - Cloudflare Worker
// 경로 /t/<slug>/ 로 모임 구분. 데이터(예측·결과·공지·제목·관리자비번)는 모임별 격리.
// 대진·마감(fixture)은 전 모임 공유(같은 한국 경기). 씨스타=기본 모임(slug 'sista', 기존 키 호환).
// 4쿼터제: 전반 2 + 후반 2 + 연장 1 = 5구간. record={name,k[5],m[5],first,ts,pw}.

import { PRIZE_IMG } from './_prize-img.js';

// 4쿼터(하이드레이션 브레이크) + 연장 = 5구간
const SEGS = [['1쿼터',"전반 0-23'"],['2쿼터',"전반 23-45'"],['3쿼터',"후반 45-68'"],['4쿼터',"후반 68-90'"],['연장',"90-120'"]];
const SN = SEGS.length;
const KOREA_ID = '134517';
const MOUNT = '/bat';
const SPORTSDB = 'https://www.thesportsdb.com/api/v1/json/3';
const DEFAULT_FX = { idEvent: '2391748', oppName: 'South Africa', oppKo: '남아공', oppFlag: '🇿🇦', kickoffMs: Date.UTC(2026, 5, 25, 1, 0, 0), dateEvent: '2026-06-25' };

// 🔒 배팅 참가 허용 명단(기본 모임 'sista' 전용): 정회원 7 + 배팅전용 6 = 13명. 그 외 이름은 입장 거부.
// (다른 테넌트 /bat/t/<slug>/ 는 종전대로 누구나 참가 가능)
const BET_ALLOW = ['이한욱','이해경','김봉정','김봉철','곽상태','배정길','황상호','강귀선','이금자','김순영','정미숙','박희정','강옥희'];
const normNm = (s) => String(s || '').replace(/\s+/g, '').trim();
const betAllowed = (tenant, name) => tenant !== 'sista' || BET_ALLOW.some(n => normNm(n) === normNm(name));

const NATIONS = {
  'Mexico': { ko: '멕시코', flag: '🇲🇽' }, 'Czech Republic': { ko: '체코', flag: '🇨🇿' },
  'Brazil': { ko: '브라질', flag: '🇧🇷' }, 'Argentina': { ko: '아르헨티나', flag: '🇦🇷' },
  'Germany': { ko: '독일', flag: '🇩🇪' }, 'France': { ko: '프랑스', flag: '🇫🇷' },
  'Spain': { ko: '스페인', flag: '🇪🇸' }, 'Portugal': { ko: '포르투갈', flag: '🇵🇹' },
  'England': { ko: '잉글랜드', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿' }, 'Netherlands': { ko: '네덜란드', flag: '🇳🇱' },
  'Italy': { ko: '이탈리아', flag: '🇮🇹' }, 'Belgium': { ko: '벨기에', flag: '🇧🇪' },
  'Croatia': { ko: '크로아티아', flag: '🇭🇷' }, 'Uruguay': { ko: '우루과이', flag: '🇺🇾' },
  'Japan': { ko: '일본', flag: '🇯🇵' }, 'United States': { ko: '미국', flag: '🇺🇸' },
  'USA': { ko: '미국', flag: '🇺🇸' }, 'Canada': { ko: '캐나다', flag: '🇨🇦' },
  'Morocco': { ko: '모로코', flag: '🇲🇦' }, 'Senegal': { ko: '세네갈', flag: '🇸🇳' },
  'South Africa': { ko: '남아공', flag: '🇿🇦' },
  'Switzerland': { ko: '스위스', flag: '🇨🇭' }, 'Denmark': { ko: '덴마크', flag: '🇩🇰' },
  'Poland': { ko: '폴란드', flag: '🇵🇱' }, 'Colombia': { ko: '콜롬비아', flag: '🇨🇴' },
  'Australia': { ko: '호주', flag: '🇦🇺' }, 'Saudi Arabia': { ko: '사우디아라비아', flag: '🇸🇦' },
  'Iran': { ko: '이란', flag: '🇮🇷' }, 'Qatar': { ko: '카타르', flag: '🇶🇦' },
  'Ghana': { ko: '가나', flag: '🇬🇭' }, 'Nigeria': { ko: '나이지리아', flag: '🇳🇬' },
  'Ecuador': { ko: '에콰도르', flag: '🇪🇨' }, 'Serbia': { ko: '세르비아', flag: '🇷🇸' },
  'Wales': { ko: '웨일스', flag: '🏴󠁧󠁢󠁷󠁬󠁳󠁿' }, 'Costa Rica': { ko: '코스타리카', flag: '🇨🇷' },
  'Tunisia': { ko: '튀니지', flag: '🇹🇳' }, 'Cameroon': { ko: '카메룬', flag: '🇨🇲' },
  'Norway': { ko: '노르웨이', flag: '🇳🇴' }, 'Sweden': { ko: '스웨덴', flag: '🇸🇪' },
  'Egypt': { ko: '이집트', flag: '🇪🇬' }, 'Algeria': { ko: '알제리', flag: '🇩🇿' },
  'Turkey': { ko: '튀르키예', flag: '🇹🇷' }, 'Austria': { ko: '오스트리아', flag: '🇦🇹' },
  'Ukraine': { ko: '우크라이나', flag: '🇺🇦' }, 'Scotland': { ko: '스코틀랜드', flag: '🏴󠁧󠁢󠁳󠁣󠁴󠁿' },
  'Peru': { ko: '페루', flag: '🇵🇪' }, 'Chile': { ko: '칠레', flag: '🇨🇱' },
  'Paraguay': { ko: '파라과이', flag: '🇵🇾' }, 'Mexico ': { ko: '멕시코', flag: '🇲🇽' }
};
function nation(name) { return NATIONS[name] || NATIONS[(name || '').trim()] || { ko: name || '상대국', flag: '🏳️' }; }

const arrN = (a) => Array.from({ length: SN }, (_, i) => Math.max(0, parseInt(Array.isArray(a) ? a[i] : 0) || 0));
const sum = (a) => (Array.isArray(a) ? a : []).reduce((x, y) => x + (parseInt(y) || 0), 0);

// ── 멀티테넌트 KV 키 (씨스타=기존 무접두사 키 호환) ──
const kvKey = (tenant, name) => (tenant === 'sista' ? name : 't:' + tenant + ':' + name);

async function loadDB(env, tenant) {
  try { const s = await env.BAT_KV.get(kvKey(tenant, 'state'), 'json'); if (s && Array.isArray(s.predictions)) return s; } catch {}
  return { predictions: [], result: null };
}
async function saveDB(env, tenant, db) { await env.BAT_KV.put(kvKey(tenant, 'state'), JSON.stringify(db)); }
async function loadNotice(env, tenant) { try { return (await env.BAT_KV.get(kvKey(tenant, 'notice'), 'json')) || null; } catch { return null; } }

// 이벤트 로그(모임별, 최근 50개): 자동 대진전환·결과입력·리셋 등
async function logEvent(env, tenant, msg) {
  try {
    const key = kvKey(tenant, 'log');
    const arr = (await env.BAT_KV.get(key, 'json')) || [];
    arr.unshift({ t: Date.now(), msg: String(msg).slice(0, 200) });
    await env.BAT_KV.put(key, JSON.stringify(arr.slice(0, 50)));
  } catch {}
}

// 모임 설정(config): 제목·관리자비번. 미설정 모임은 setup:false.
async function loadConfig(env, tenant) {
  let c = null;
  try { c = await env.BAT_KV.get(kvKey(tenant, 'config'), 'json'); } catch {}
  if (c && c.title) return { title: c.title, adminPin: c.adminPin || null, setup: !!c.adminPin };
  if (tenant === 'sista') return { title: '사이좋계 월드컵 이벤트', adminPin: '2026', setup: true };
  return { title: tenant + ' 배팅 게임', adminPin: null, setup: false };
}

// ── 대진(글로벌 공유) ──────────────────────────
async function loadFixture(env) {
  let fx = null;
  try { fx = await env.BAT_KV.get('fixture', 'json'); } catch {}
  if (!fx || !fx.idEvent) fx = DEFAULT_FX;
  return decorate(fx);
}
function decorate(fx) {
  const kickoffMs = fx.kickoffMs;
  const deadlineMs = kickoffMs + 300000; // 마감 = 킥오프 + 5분
  const k = new Date(kickoffMs + 9 * 3600000), dl = new Date(deadlineMs + 9 * 3600000);
  const W = ['일','월','화','수','목','금','토']; const pad = (n) => String(n).padStart(2, '0');
  const dateKo = `${k.getUTCFullYear()}.${pad(k.getUTCMonth() + 1)}.${pad(k.getUTCDate())} (${W[k.getUTCDay()]})`;
  const kickoffKST = `${pad(k.getUTCHours())}:${pad(k.getUTCMinutes())}`;
  const deadlineLabel = `${dl.getUTCFullYear()}-${pad(dl.getUTCMonth() + 1)}-${pad(dl.getUTCDate())} (${W[dl.getUTCDay()]}) ${pad(dl.getUTCHours())}:${pad(dl.getUTCMinutes())} KST`;
  return { ...fx, hasET: !!fx.hasET, deadlineMs, dateKo, kickoffKST, deadlineLabel, matchInfo: `2026 FIFA 월드컵 · ${dateKo} ${kickoffKST} KST` };
}
async function fetchNextKorea() {
  const r = await fetch(`${SPORTSDB}/eventsnext.php?id=${KOREA_ID}`, { cf: { cacheTtl: 60 } });
  if (!r.ok) return null;
  const evs = (await r.json()).events || [];
  const now = Date.now();
  for (const e of evs) {
    const oppName = e.strHomeTeam === 'South Korea' ? e.strAwayTeam : e.strHomeTeam;
    const kickoffMs = Date.parse((e.strTimestamp || (e.dateEvent + 'T' + (e.strTime || '00:00:00'))) + 'Z');
    if (!oppName || isNaN(kickoffMs)) continue;
    if (kickoffMs < now - 3 * 3600000) continue; // 3시간 전보다 과거면 스킵(진행중은 허용) → 끝난 경기로 회귀 방지
    const nat = nation(oppName);
    return { idEvent: e.idEvent, oppName, oppKo: nat.ko, oppFlag: nat.flag, kickoffMs, dateEvent: e.dateEvent };
  }
  return null;
}
// 실시간 경기 결과 (TheSportsDB). 종료된 경기의 최종 스코어만 신뢰. 쿼터별은 API 미제공 → detail:false
async function fetchResult(fx) {
  try {
    const r = await fetch(`${SPORTSDB}/lookupevent.php?id=${fx.idEvent}`, { cf: { cacheTtl: 60 } });
    if (!r.ok) return null;
    const e = (((await r.json()).events) || [])[0];
    if (!e) return null;
    const hs = parseInt(e.intHomeScore), as = parseInt(e.intAwayScore);
    if (isNaN(hs) || isNaN(as)) return null;
    const st = (e.strStatus || '').toUpperCase();
    const finished = /FT|FINISH|AET|PEN|MATCH FINISHED/.test(st);
    const korHome = e.strHomeTeam === 'South Korea';
    return { finalK: korHome ? hs : as, finalM: korHome ? as : hs, finished, status: e.strStatus || '' };
  } catch { return null; }
}
// 결과 자동 반영: 관리자가 쿼터 상세를 직접 입력(detail:true)했으면 덮어쓰지 않음
async function syncResult(env, tenant, fx) {
  const res = await fetchResult(fx);
  if (!res || !res.finished) return { ok: false, reason: res ? ('경기 진행/예정 (' + res.status + ')') : 'API 결과 없음' };
  const db = await loadDB(env, tenant);
  if (db.result && db.result.detail === true) return { ok: false, reason: '관리자 상세결과 우선(자동 미반영)', result: db.result };
  const prevFirst = (db.result && (db.result.first === 'KOR' || db.result.first === 'MEX')) ? db.result.first : 'NONE';
  db.result = { k: [0, 0, 0, 0, 0], m: [0, 0, 0, 0, 0], first: prevFirst, finalK: res.finalK, finalM: res.finalM, detail: false, source: 'api', ts: Date.now() };
  await saveDB(env, tenant, db);
  await logEvent(env, tenant, `📡 실시간 결과 자동반영: 🇰🇷 ${res.finalK} : ${res.finalM} (${res.status})`);
  return { ok: true, result: db.result };
}
async function syncFixture(env) {
  let cur = null; try { cur = await env.BAT_KV.get('fixture', 'json'); } catch {}
  const now = Date.now();
  // 수동 지정 경기는 그 경기 종료(킥오프+2.5h) 전까지 보호 → 과거 경기로 회귀 방지
  if (cur && cur.manual && now < cur.kickoffMs + 9000000) {
    return { ok: false, reason: '수동 대진 보호(경기 종료 전)' };
  }
  const nx = await fetchNextKorea();
  if (!nx) return { ok: false, reason: '다가오는 한국 경기 없음(소스 미등록)' };
  if (cur && cur.idEvent === nx.idEvent) {
    await env.BAT_KV.put('fixture', JSON.stringify(nx)); // 시각 등 갱신만
    return { ok: true, changed: false, fixture: nx };
  }
  // 새 경기 감지 → 자동 전환: 이전 라운드 아카이브 + 씨스타 새 라운드 리셋 + 로그
  if (cur) {
    const old = await loadDB(env, 'sista');
    if (old.predictions.length || old.result) await env.BAT_KV.put('archive:' + cur.idEvent, JSON.stringify({ fixture: cur, ...old }));
    await saveDB(env, 'sista', { predictions: [], result: null });
  }
  await env.BAT_KV.put('fixture', JSON.stringify(nx));
  await logEvent(env, 'sista', `⚽ 경기 자동 전환 → 한국 vs ${nx.oppKo} (${nx.dateEvent}) · 이전 라운드 아카이브+리셋`);
  return { ok: true, changed: true, fixture: nx };
}

function computeStats(preds) {
  const N = preds.length; if (!N) return { count: 0 };
  let sk = 0, sm = 0; const fg = { KOR: 0, MEX: 0, none: 0 }; const score = {}; const win = { kor: 0, draw: 0, opp: 0 };
  preds.forEach(p => {
    const tk = sum(p.k), tm = sum(p.m); sk += tk; sm += tm;
    if (p.first === 'KOR') fg.KOR++; else if (p.first === 'MEX') fg.MEX++; else fg.none++;
    score[tk + ':' + tm] = (score[tk + ':' + tm] || 0) + 1;
    if (tk > tm) win.kor++; else if (tk < tm) win.opp++; else win.draw++;
  });
  let top = null, topN = 0; Object.entries(score).forEach(([k, v]) => { if (v > topN) { topN = v; top = k; } });
  return { count: N, avgKor: (sk / N).toFixed(1), avgOpp: (sm / N).toFixed(1), firstGoal: fg, topScore: top, topScoreN: topN, win };
}

const STYLE = `
<style>
@import url('https://fonts.googleapis.com/css2?family=Black+Han+Sans&family=Noto+Sans+KR:wght@400;700&display=swap');
*{box-sizing:border-box;margin:0;padding:0}
body{background:#0a0e1a;color:#f0f0f0;font-family:'Noto Sans KR',sans-serif;min-height:100vh;padding:8px}
.wrap{max-width:420px;margin:0 auto}
.userbadge{position:fixed;top:8px;right:8px;z-index:120;display:flex;align-items:center;gap:8px;background:#141929;border:1px solid #2a3352;border-radius:20px;padding:5px 6px 5px 12px;font-size:0.78rem;color:#9bb6ff;box-shadow:0 2px 10px rgba(0,0,0,.4)}
.userbadge button{background:#2a1a1a;border:1px solid #6a2a2a;color:#e88;border-radius:14px;padding:4px 10px;font-size:0.72rem;cursor:pointer;font-family:'Noto Sans KR',sans-serif}
.userbadge button:hover{background:#3a1f1f}
.header{text-align:center;padding:6px 0 4px}
.title{font-family:'Black Han Sans',sans-serif;font-size:1.3rem;letter-spacing:1px;color:#ff3b3b;text-shadow:0 0 14px rgba(255,59,59,.4);margin-bottom:6px}
.info{font-size:0.72rem;color:#aab;letter-spacing:0.5px}
.scoreboard{display:flex;justify-content:center;align-items:center;gap:12px;margin:5px auto 8px}
.team{text-align:center}
.flag{font-size:1.6rem;display:inline-block;transform-origin:10% 50%;animation:flagwave 1.4s ease-in-out infinite;will-change:transform;filter:drop-shadow(2px 3px 3px rgba(0,0,0,.45))}
.flag.korf{animation-delay:0s}.flag.mexf{animation-delay:.5s}
@keyframes flagwave{0%{transform:rotate(-7deg) skewX(0deg) scaleX(1)}20%{transform:rotate(2deg) skewX(-9deg) scaleX(1.06)}40%{transform:rotate(-4deg) skewX(7deg) scaleX(.97)}60%{transform:rotate(4deg) skewX(-6deg) scaleX(1.04)}80%{transform:rotate(-2deg) skewX(5deg) scaleX(.99)}100%{transform:rotate(-7deg) skewX(0deg) scaleX(1)}}
.team-name{font-family:'Black Han Sans',sans-serif;font-size:0.85rem;margin-top:2px}
.kor{color:#4169E1}.mex{color:#4caf7d}
.vs{font-family:'Black Han Sans',sans-serif;font-size:1.4rem;color:#ffd700}
.card{background:#141929;border:1px solid #1e2540;border-radius:10px;padding:11px 12px;margin-bottom:8px;box-shadow:0 0 30px rgba(65,105,225,0.1)}
.label{font-size:0.82rem;color:#aab;margin-bottom:4px;display:block;letter-spacing:0.5px}
input[type=text],input[type=number],input[type=password]{width:100%;background:#0d1120;border:1px solid #2a3352;color:#fff;font-size:0.95rem;padding:8px;border-radius:7px;outline:none;font-family:'Noto Sans KR',sans-serif}
input:focus{border-color:#ffd700;box-shadow:0 0 6px rgba(255,215,0,.3)}
.kor-inp:focus{border-color:#4169E1}.mex-inp:focus{border-color:#4caf7d}
.scoregrid{width:100%;border-collapse:collapse;margin-top:6px}
.scoregrid th{color:#ffd700;font-size:0.8rem;padding:4px 5px;border-bottom:1px solid #2a3352}
.scoregrid td{padding:4px;text-align:center;border-bottom:1px solid #161c30}
.scoregrid th:first-child,.scoregrid td.tcell{text-align:left;font-family:'Black Han Sans',sans-serif;color:#cdd;width:22%;font-size:0.9rem}
.scoregrid td{padding:4px 2px}
.scoregrid input{width:100%;text-align:center;font-size:1.1rem;font-weight:700;font-family:'Black Han Sans',sans-serif;padding:6px 2px;background:#0d1120;border:1px solid #2a3352;color:#fff;border-radius:6px}
/* 점수 올리고 내리는 버튼 (가로 스테퍼) — native 스피너 숨기고 큰 −/+ 버튼 사용 */
.scoregrid input[type=number]::-webkit-inner-spin-button,.scoregrid input[type=number]::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}
.scoregrid input[type=number]{-moz-appearance:textfield;appearance:textfield}
.stpw{display:flex;align-items:stretch;gap:3px}
.stpw input{flex:1 1 auto;min-width:0;width:auto !important;padding:6px 0 !important}
.stp{flex:0 0 auto;width:34px;font-size:1.3rem;font-weight:900;line-height:1;background:linear-gradient(180deg,#2a3352,#1a2138);border:1px solid #3a4570;color:#fff;border-radius:6px;cursor:pointer;-webkit-user-select:none;user-select:none;padding:0;touch-action:manipulation}
.stp:active{background:#3a4570;transform:translateY(1px)}
.stp:disabled{opacity:.35;pointer-events:none}
.scoregrid tr.sumrow td{border-top:2px solid #2a3352;color:#ffd700;font-family:'Black Han Sans',sans-serif;font-size:1.05rem}
.btn{display:block;width:100%;padding:10px;margin-top:5px;font-size:0.95rem;font-weight:700;background:linear-gradient(135deg,#1a2540,#253060);border:1px solid #4169E1;color:#fff;border-radius:10px;cursor:pointer;letter-spacing:1px;font-family:'Noto Sans KR',sans-serif}
.btn:hover{background:#253060}
.btn-gold{background:linear-gradient(135deg,#3a2f0a,#5a4810);border-color:#ffd700;color:#ffd700}
.footer{text-align:center;margin-top:6px;color:#444;font-size:0.68rem;letter-spacing:0.5px}
.nav{text-align:center;margin-bottom:14px}
.nav a{color:#6b8fff;text-decoration:none;font-size:0.8rem;margin:0 8px}
table{width:100%;border-collapse:collapse;font-size:0.85rem;margin-top:8px}
th,td{padding:9px 5px;text-align:center;border-bottom:1px solid #1a2035}
th{color:#ffd700;font-size:0.76rem}
tr.rank1 td{background:rgba(255,215,0,0.08)}
.rk{font-family:'Black Han Sans',sans-serif;font-size:1.1rem}
.rk1{color:#ffd700}.rk2{color:#c0c0c0}.rk3{color:#cd7f32}
.msg{text-align:center;padding:30px;color:#fff}
.big{font-family:'Black Han Sans',sans-serif;font-size:1.45rem;color:#ffd700;text-align:center;margin:4px 0}
.sub{font-size:0.8rem;color:#ccc;text-align:center}
.pick-row{display:flex;gap:12px;margin-top:6px}
.pick{flex:1;padding:9px 6px;border-radius:9px;cursor:pointer;text-align:center;background:#0d1120;border:2px solid #2a3352;color:#ccd;font-weight:700;font-family:'Noto Sans KR',sans-serif;font-size:0.95rem;transition:all .15s}
.pick .pf{font-size:1.3rem;display:block;margin-bottom:1px}
.pick.on-kor{border-color:#4169E1;background:rgba(65,105,225,.18);color:#9bb6ff}
.pick.on-mex{border-color:#4caf7d;background:rgba(76,175,125,.18);color:#8fe0b8}
.pick.on-none{border-color:#ffd700;background:rgba(255,215,0,.15);color:#ffd700}
.hit{color:#4caf7d;font-weight:700}.miss{color:#e06b6b;font-weight:700}.na{color:#667}
.wf{display:inline-block;transform-origin:10% 50%;animation:flagwave 1.4s ease-in-out infinite;will-change:transform}
.pf{animation:flagwave 1.6s ease-in-out infinite;transform-origin:10% 50%}
.notice{background:linear-gradient(135deg,#2a2410,#3a3015);border:1px solid #ffd700;border-radius:12px;padding:12px 14px;margin-bottom:8px;color:#ffe98a;font-size:0.9rem;line-height:1.6;text-align:center;white-space:pre-wrap}
.del{background:none;border:1px solid #6a2a2a;color:#e06b6b;border-radius:6px;padding:3px 8px;cursor:pointer;font-size:0.78rem}
.del:hover{background:#3a1a1a}
.statgrid{display:flex;flex-wrap:wrap;gap:10px;margin-top:6px}
.statbox{flex:1;min-width:120px;background:#0d1120;border:1px solid #2a3352;border-radius:8px;padding:10px;text-align:center}
.statbox .v{font-family:'Black Han Sans',sans-serif;font-size:1.3rem;color:#ffd700}
.statbox .k{font-size:0.72rem;color:#aab;margin-top:2px}
.modal{position:fixed;inset:0;background:rgba(0,0,0,.72);display:none;align-items:center;justify-content:center;z-index:100;padding:16px}
.modal.on{display:flex}
.modal-box{background:#141929;border:1px solid #ffd700;border-radius:12px;padding:18px 16px;max-width:400px;width:100%;max-height:85vh;overflow:auto}
.ball-wrap{display:flex;justify-content:center;gap:34px;padding-top:26px;margin:0 0 4px}
.ball{display:inline-block;font-size:2rem;line-height:1;animation:bounce .8s cubic-bezier(.5,0,.5,1) infinite;filter:drop-shadow(0 5px 5px rgba(0,0,0,.55))}
.ball.b2{animation-delay:.4s}
@keyframes bounce{0%,100%{transform:translateY(-24px) scaleY(1)}45%{transform:translateY(0) scaleY(1)}50%{transform:translateY(0) scaleY(.82) scaleX(1.14)}55%{transform:translateY(0) scaleY(1)}}
@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
img.emoji{height:1em;width:1em;margin:0 .05em 0 .1em;vertical-align:-0.12em;object-fit:contain}
.flag img.emoji{height:1em;width:1.32em}
.ball img.emoji{animation:spin 1.8s linear infinite}
.flag img.emoji,.wf img.emoji,.pf img.emoji{animation:flagwave 1.4s ease-in-out infinite;transform-origin:10% 50%;display:inline-block}
.flag.mexf img.emoji,.pick .pf img.emoji{animation-delay:.5s}
/* ════ SEASTAR 3D-skin 가산 오버레이 (다크 메탈릭 골드) — 외형만 덮어씀 ════ */
body{background:radial-gradient(130% 100% at 50% -5%,#2a2f37,#0a0b0e 72%) !important}
.title{background:linear-gradient(180deg,#f7dd8c,#d8a236 55%,#a87b22);-webkit-background-clip:text;background-clip:text;color:transparent !important;text-shadow:none !important}
.card{background:linear-gradient(160deg,#23262c,#15171b) !important;border:1px solid rgba(0,0,0,.5) !important;box-shadow:0 1px 0 rgba(255,255,255,.08) inset,0 -2px 2px rgba(0,0,0,.5) inset,0 6px 18px rgba(0,0,0,.45) !important}
.userbadge,.modal-box,.statbox{background:linear-gradient(160deg,#23262c,#16181d) !important;box-shadow:0 1px 0 rgba(255,255,255,.07) inset,0 6px 16px rgba(0,0,0,.45) !important}
.modal-box{border:1px solid rgba(201,150,42,.5) !important}
input[type=text],input[type=number],input[type=password],.scoregrid input{background:linear-gradient(180deg,#0d0f13,#181b20) !important;border:1px solid rgba(0,0,0,.55) !important;box-shadow:inset 0 3px 7px rgba(0,0,0,.68),inset 0 1px 0 rgba(255,255,255,.04) !important;color:#e9eaee !important}
.btn{background:linear-gradient(180deg,#3c4047,#2c2f35 52%,#1b1d21) !important;border:none !important;color:#cfd3da !important;box-shadow:0 1px 0 rgba(255,255,255,.13) inset,0 -2px 2px rgba(0,0,0,.4) inset,0 2px 4px rgba(0,0,0,.5),0 6px 14px rgba(0,0,0,.4) !important;transition:filter .1s ease,box-shadow .1s ease,transform .08s ease}
.btn:hover{filter:brightness(1.12);background:linear-gradient(180deg,#3c4047,#2c2f35 52%,#1b1d21) !important;color:#fff !important}
.btn:active{box-shadow:inset 0 3px 8px rgba(0,0,0,.72),inset 0 1px 0 rgba(255,255,255,.04) !important;transform:translateY(1px)}
.btn-gold{background:linear-gradient(180deg,#e7bd56,#c9962a 55%,#9c7320) !important;border:none !important;color:#1a1208 !important;text-shadow:0 1px 0 rgba(255,255,255,.3);box-shadow:0 1px 0 rgba(255,255,255,.45) inset,0 -3px 6px rgba(110,80,20,.5) inset,0 2px 6px rgba(0,0,0,.5),0 0 16px rgba(201,150,42,.4) !important}
.btn-gold:hover{filter:brightness(1.07)}
.pick{background:linear-gradient(180deg,#2c2f35,#1b1d21) !important;box-shadow:0 1px 0 rgba(255,255,255,.08) inset,0 2px 4px rgba(0,0,0,.45) !important}
.notice{background:radial-gradient(ellipse at 50% 0%,rgba(201,150,42,.22),transparent 70%),linear-gradient(180deg,#181b20,#0e1014) !important;border:1px solid rgba(201,150,42,.5) !important;box-shadow:inset 0 2px 8px rgba(0,0,0,.55),0 0 18px rgba(201,150,42,.18) !important}
</style>
<script src="https://cdn.jsdelivr.net/npm/@twemoji/api@latest/dist/twemoji.min.js" crossorigin="anonymous"></script>
<script>function TW(el){try{if(window.twemoji)twemoji.parse(el||document.body,{base:'https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/',folder:'svg',ext:'.svg'});}catch(e){}}document.addEventListener('DOMContentLoaded',function(){TW();});
const SEGS=${JSON.stringify(SEGS)};
function sumA(a){return (a||[]).reduce((x,y)=>x+(parseInt(y)||0),0);}
function tsKst(ts){if(!ts)return '-';const d=new Date(ts+9*3600000),p=n=>String(n).padStart(2,'0');return p(d.getUTCMonth()+1)+'/'+p(d.getUTCDate())+' '+p(d.getUTCHours())+':'+p(d.getUTCMinutes())+':'+p(d.getUTCSeconds());}
</script>`;

function headerHTML(subtitle, fx, title, base, showUser) {
  const ub = showUser ? `<div class="userbadge" id="userBadge" style="display:none"><span id="ubName"></span><button onclick="ubLogout()">로그아웃</button></div>
<script>
function ubInit(){try{var n=localStorage.getItem('betName');var b=document.getElementById('userBadge');if(!b)return;if(n){document.getElementById('ubName').textContent='👤 '+n+'님';b.style.display='flex';}else{b.style.display='none';}}catch(e){}}
function ubLogout(){try{localStorage.removeItem('betName');}catch(e){}location.href='${base || ''}'+'/';}
ubInit();
</script>` : '';
  return `${ub}<div class="header">
    <div class="ball-wrap"><span class="ball">⚽</span><span class="ball b2">⚽</span></div>
    <div class="title">${title}</div>
    ${subtitle ? `<div class="info" style="color:#ffd700;margin-top:4px">${subtitle}</div>` : ''}
  </div>`;
}
function scoreboardHTML(fx) {
  return `<div class="scoreboard">
    <div class="team"><div class="flag korf">🇰🇷</div><div class="team-name kor">대한민국</div></div>
    <div class="vs">VS</div>
    <div class="team"><div class="flag mexf">${fx.oppFlag}</div><div class="team-name mex">${fx.oppKo}</div></div>
  </div>`;
}

// ── 1) 개인 입력 페이지 ────────────────────────
function pageHome(fx, cfg, base, allow) {
  const OF = fx.oppFlag, OK = fx.oppKo;
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>${cfg.title} - 예측 입력</title>${STYLE}</head><body><div class="wrap">
${headerHTML('', fx, cfg.title, base, true)}
${scoreboardHTML(fx)}
<div id="noticeBox" style="display:none"></div>
<div class="card" id="deadlineCard" style="text-align:center">
  <div class="sub">⏰ 등록·수정 마감까지</div>
  <div class="big" id="countdown" style="margin:6px 0">--:--:--</div>
  <div class="sub" id="dlInfo">마감: ${fx.deadlineLabel}</div>
</div>
<div id="nameCard" style="display:none">
  <span id="whoName"></span>
  <input type="hidden" id="name">
  <span class="sub" id="editMsg"></span>
</div>
<div class="card">
  <span class="label" style="text-align:center;color:#ffd700;font-weight:700">⚽ 쿼터별 예상 (왼쪽 시간 / 오른쪽 골 수)</span>
  <div id="scoreBox"></div>
</div>
<div class="card" id="firstCard" style="display:none">
  <span class="label" style="text-align:center;color:#ffd700;font-weight:700">⚡ 선제골(첫 골)은 누가?</span>
  <div class="sub" style="margin-bottom:8px"><b style="color:#9bb6ff">같은 쿼터에서 양 팀이 1골 이상씩</b>(예 1:1) 예상할 때만 선택 · <b style="color:#9bb6ff">점수 가산 아님</b> — 쿼터가 모두 동점일 때 순위 가르는 기준</div>
  <div class="pick-row">
    <div class="pick" id="pickKor" onclick="pickFirst('KOR')"><span class="pf">🇰🇷</span>한국 선제골</div>
    <div class="pick" id="pickMex" onclick="pickFirst('MEX')"><span class="pf">${OF}</span>${OK} 선제골</div>
  </div>
</div>
<div style="display:flex;gap:8px;margin-top:10px">
  <button class="btn btn-gold" id="submitBtn" onclick="submit()" style="flex:1;padding:13px 4px;font-size:0.8rem;margin-top:0">📤 제출</button>
  <button class="btn" onclick="location.href='${base}/board'" style="flex:1;padding:13px 4px;font-size:0.8rem;margin-top:0">👀 현황</button>
  <button class="btn" onclick="showRules()" style="flex:1;padding:13px 4px;font-size:0.8rem;margin-top:0">📐 점수방식</button>
  <button class="btn btn-gold" onclick="showPrize()" style="flex:1;padding:13px 4px;font-size:0.8rem;margin-top:0">🎁 경품</button>
</div>
<div class="modal" id="rulesModal" onclick="if(event.target===this)this.classList.remove('on')">
  <div class="modal-box">
    <div class="label" style="text-align:center;color:#ffd700;font-weight:700;font-size:1rem">📐 점수 산정 방식</div>
    <div class="sub" style="text-align:left;line-height:1.9;margin-top:8px">
      <b style="color:#ff5252;font-size:1.05rem">🥇 1등 = 최종 점수를 맞힌 사람</b><br>
      최종 스코어(예 🇰🇷 2 : 1 ${OK})만 맞으면 <b>쿼터가 다 틀려도</b> 최상위입니다.<br><br>
      <b style="color:#ffd700">최종 점수를 맞힌 사람이 여러 명이면</b> — 아래로 순위를 가립니다.<br>
      <b style="color:#9bb6ff">① 쿼터별 점수</b> = 각 쿼터 한국·${OK} 골수 정확히 맞히면 <span class="hit">각 +1점</span><br>
      <b style="color:#9bb6ff">② 전·후반 합계</b> 정확 시 추가 우선<br>
      <b style="color:#9bb6ff">③ 선제골</b> = <b style="color:#9bb6ff">점수 가산 아님.</b> 쿼터가 모두 동점일 때만 순위를 가르는 최후 기준<br><br>
      <span style="color:#778">최종 점수를 못 맞힌 사람은 위 가산점 순으로 그 아래 정렬됩니다.</span>
    </div>
    <button class="btn btn-gold" onclick="document.getElementById('rulesModal').classList.remove('on')" style="margin-top:14px">닫기</button>
  </div>
</div>
<div class="modal" id="prizeModal" onclick="if(event.target===this)this.classList.remove('on')">
  <div class="modal-box" style="text-align:center;max-width:330px">
    <div class="label" style="color:#ffd700;font-weight:800;font-size:1.12rem">🎁 1등 경품 이벤트</div>
    <img src="${PRIZE_IMG}" alt="배달의민족 상품권 5만원" loading="eager" style="width:100%;max-width:240px;border-radius:14px;margin:12px auto 8px;display:block;box-shadow:0 8px 20px rgba(0,0,0,.5)">
    <div style="color:#fff;font-weight:800;font-size:1.05rem">🥇 1등 · 배달의민족 상품권</div>
    <div style="color:#ffd700;font-weight:900;font-size:1.7rem;margin:2px 0 8px">₩50,000</div>
    <div class="sub" style="color:#cdd;line-height:1.6">최종 점수를 맞히면 <b style="color:#ff5252">1등</b>! 예측을 등록하고 <b style="color:#ffd700">5만원 상품권</b>에 도전하세요.</div>
    <button class="btn btn-gold" onclick="document.getElementById('prizeModal').classList.remove('on');showRules();" style="margin-top:13px">📐 점수 산정 방식 보기</button>
    <button class="btn" onclick="document.getElementById('prizeModal').classList.remove('on')" style="margin-top:8px">닫기</button>
  </div>
</div>
<div class="nav" style="margin-top:14px"><a href="${base}/board">👀 전체 배팅 현황</a> · <a href="${base}/result">🏅 결과/순위</a> · <a href="${base}/admin">🔒 관리자</a></div>
<div style="display:flex;gap:8px;margin-top:12px">
  <button class="btn" onclick="location.href='https://jot.blogreet.com'" style="flex:1;padding:10px 4px;font-size:0.75rem">🏠 사이좋계로</button>
  <button class="btn" onclick="doCloseApp()" style="flex:1;padding:10px 4px;font-size:0.75rem">✕ 닫기</button>
</div>
<div class="footer">${cfg.title}</div>
<div class="modal on" id="loginModal" style="z-index:200">
  <div class="modal-box" style="text-align:center;max-width:340px">
    <div class="label" style="color:#ff5252;font-weight:800;font-size:1.25rem;text-align:center">⚽ ${cfg.title}</div>
    <div class="sub" style="margin:12px 0 8px;color:#fff;font-weight:700">이름을 입력하고 로그인하세요</div>
    <input type="text" id="loginName" placeholder="이름" maxlength="10" style="text-align:center;font-size:1.1rem" onkeydown="if(event.key==='Enter')doLogin()">
    <button class="btn btn-gold" onclick="doLogin()" style="margin-top:14px">🔓 로그인하세요</button>
    <button class="btn" onclick="showSchedule()" style="margin-top:8px">📅 다음게임 일정보기</button>
  </div>
</div>
<div class="modal" id="schedModal" onclick="if(event.target===this)this.classList.remove('on')">
  <div class="modal-box">
    <div class="label" style="text-align:center;color:#ffd700;font-weight:700">📅 대한민국 경기 일정</div>
    <div id="schedBox" class="sub" style="text-align:left;line-height:1.8;margin-top:10px">불러오는 중…</div>
    <button class="btn btn-gold" onclick="document.getElementById('schedModal').classList.remove('on')" style="margin-top:14px">닫기</button>
  </div>
</div>
</div>
<script>
const BASE='${base}', DEADLINE=${fx.deadlineMs}, OPP={flag:'${OF}',ko:'${OK}'}, HASET=${fx.hasET ? 'true' : 'false'};
const ALLOW=${allow ? JSON.stringify(allow) : 'null'};
function nmKey(s){return String(s||'').replace(/\\s+/g,'').trim();}
function betAllowed(n){return !ALLOW || ALLOW.some(function(x){return nmKey(x)===nmKey(n);});}
let firstPick=null, _loaded=false;
function tick(){
  const cd=document.getElementById('countdown'),diff=DEADLINE-Date.now();
  if(diff<=0){cd.textContent='⛔ 등록 마감';cd.style.color='#e06b6b';document.getElementById('dlInfo').textContent='마감되어 더 이상 등록·수정할 수 없습니다';
    document.querySelectorAll('#name,#submitBtn,.pick,.kor-inp,.mex-inp').forEach(e=>{e.disabled=true;e.style.pointerEvents='none';e.style.opacity='0.5';});return false;}
  const s=Math.floor(diff/1000),d=Math.floor(s/86400),h=Math.floor(s%86400/3600),mi=Math.floor(s%3600/60),se=s%60;
  cd.textContent=(d>0?d+'일 ':'')+String(h).padStart(2,'0')+':'+String(mi).padStart(2,'0')+':'+String(se).padStart(2,'0');return true;
}
tick();setInterval(tick,1000);
async function loadMeta(){try{const nr=await (await fetch(BASE+'/api/notice')).json();document.getElementById('noticeBox').innerHTML=(nr&&nr.text)?'<div class="notice">📢 '+nr.text.replace(/</g,'&lt;')+'</div>':'';}catch(e){}}
loadMeta();setInterval(loadMeta,10000);
(function(){
  let g='<table class="scoregrid"><tr><th>쿼터(시간)</th><th><span class="wf">🇰🇷</span>한국</th><th><span class="wf">'+OPP.flag+'</span>'+OPP.ko+'</th></tr>';
  for(let i=0;i<SEGS.length;i++){var dis=(!HASET&&i===SEGS.length-1);var a=dis?'disabled value="0" style="opacity:.4"':'value="0"';var bd=dis?'disabled':'';g+='<tr><td class="tcell">'+SEGS[i][0]+(dis?' <span style="color:#e06b6b;font-size:0.6rem">(연장없음)</span>':'')+'<div style="font-size:0.6rem;color:#778">'+SEGS[i][1]+'</div></td><td><div class="stpw"><button type="button" class="stp" id="kdn'+i+'" '+bd+'>−</button><input type="number" id="k'+i+'" class="kor-inp" min="0" max="20" '+a+' inputmode="numeric"><button type="button" class="stp" id="kup'+i+'" '+bd+'>+</button></div></td><td><div class="stpw"><button type="button" class="stp" id="mdn'+i+'" '+bd+'>−</button><input type="number" id="m'+i+'" class="mex-inp" min="0" max="20" '+a+' inputmode="numeric"><button type="button" class="stp" id="mup'+i+'" '+bd+'>+</button></div></td></tr>';}
  g+='<tr class="sumrow"><td class="tcell">합계</td><td id="ksum">0</td><td id="msum">0</td></tr></table>';
  document.getElementById('scoreBox').innerHTML=g; TW(document.getElementById('scoreBox'));
  for(let i=0;i<SEGS.length;i++){document.getElementById('k'+i).addEventListener('input',onChg);document.getElementById('m'+i).addEventListener('input',onChg);
    ['k','m'].forEach(function(p){var dn=document.getElementById(p+'dn'+i),up=document.getElementById(p+'up'+i);if(dn)dn.addEventListener('click',function(){bump(p+i,-1);});if(up)up.addEventListener('click',function(){bump(p+i,1);});});}
})();
function bump(id,d){var el=document.getElementById(id);if(!el||el.disabled)return;var v=(parseInt(el.value)||0)+d;if(v<0)v=0;if(v>20)v=20;el.value=String(v);onChg();}
function sums(){let k=0,m=0;for(let i=0;i<SEGS.length;i++){k+=parseInt(document.getElementById('k'+i).value)||0;m+=parseInt(document.getElementById('m'+i).value)||0;}return{k,m};}
function firstEligible(){for(let i=0;i<SEGS.length;i++){if((parseInt(document.getElementById('k'+i).value)||0)>=1&&(parseInt(document.getElementById('m'+i).value)||0)>=1)return true;}return false;}
function onChg(){const s=sums();document.getElementById('ksum').textContent=s.k;document.getElementById('msum').textContent=s.m;syncFirst();}
function syncFirst(){const show=firstEligible();document.getElementById('firstCard').style.display=show?'block':'none';if(!show){firstPick=null;document.getElementById('pickKor').className='pick';document.getElementById('pickMex').className='pick';}}
function pickFirst(t){firstPick=t;document.getElementById('pickKor').className='pick'+(t==='KOR'?' on-kor':'');document.getElementById('pickMex').className='pick'+(t==='MEX'?' on-mex':'');}
function showRules(){document.getElementById('rulesModal').classList.add('on');}
function showPrize(){var m=document.getElementById('prizeModal');if(m)m.classList.add('on');}
async function loadMine(){
  const em=document.getElementById('editMsg');const set=(t,c)=>{if(em){em.textContent=t;em.style.color=c||'#9aa';}};
  if(Date.now()>DEADLINE){set('마감되어 수정할 수 없습니다.','#e06b6b');return;}
  const name=document.getElementById('name').value.trim();if(!name)return;
  try{const d=await (await fetch(BASE+'/api/list')).json();const p=(d.predictions||[]).find(x=>x.name===name);
    if(!p){set('"'+name+'"(으)로 등록된 예측이 없습니다. 새로 입력하세요.','#e06b6b');return;}
    for(let i=0;i<SEGS.length;i++){document.getElementById('k'+i).value=(p.k&&p.k[i])||0;document.getElementById('m'+i).value=(p.m&&p.m[i])||0;}
    onChg();if(p.first==='KOR'||p.first==='MEX')pickFirst(p.first);_loaded=true;
    set('✏️ '+name+'님 예측을 불러왔습니다. 값을 고친 뒤 제출하면 갱신됩니다.','#4caf7d');
  }catch(e){set('불러오기 실패','#e06b6b');}
}
syncFirst();
function enterName(nm){document.getElementById('name').value=nm;document.getElementById('whoName').textContent=nm+'님';document.getElementById('loginModal').classList.remove('on');if(window.ubInit)ubInit();setTimeout(loadMine,300);
  // 🎁 로그인/입장 시 경품 안내 팝업 자동 표시 (페이지 진입당 1회)
  try{if(!window.__prizeShown){window.__prizeShown=true;setTimeout(showPrize,400);}}catch(e){}}
function doLogin(){const n=document.getElementById('loginName').value.trim();if(!n){alert('이름을 입력하세요');return;}if(!betAllowed(n)){alert('회원이 아닙니다. 입장할 수 없습니다.');return;}try{localStorage.setItem('betName',n);}catch(e){}enterName(n);}
function logout(){try{localStorage.removeItem('betName');}catch(e){}location.href=BASE+'/';}
async function showSchedule(){const b=document.getElementById('schedBox');document.getElementById('schedModal').classList.add('on');b.textContent='불러오는 중…';
  try{const d=await (await fetch(BASE+'/api/search-next')).json();const ev=(d.events||[]).slice(0,6);
    if(!ev.length){b.innerHTML='다가오는 경기 정보를 찾지 못했습니다.';return;}
    const W=['일','월','화','수','목','금','토'];let h='';
    for(const e of ev){const k=new Date(e.kickoffMs+9*3600000);const wd=W[k.getUTCDay()];const dd=k.getUTCFullYear()+'.'+String(k.getUTCMonth()+1).padStart(2,'0')+'.'+String(k.getUTCDate()).padStart(2,'0');
      h+='<div style="padding:6px 0;border-bottom:1px solid #2a3550">🇰🇷 한국 vs '+e.oppFlag+' '+e.oppKo+'<br><span style="color:#9bb6ff">'+dd+' ('+wd+') '+e.timeKST+' KST</span></div>';}
    b.innerHTML=h;TW(b);
  }catch(e){b.innerHTML='일정을 불러오지 못했습니다.';}}
(function(){let nm='';const ep=new URLSearchParams(location.search).get('edit');if(ep)nm=ep;else{try{nm=localStorage.getItem('betName')||'';}catch(e){}}
  if(nm&&!betAllowed(nm)){try{localStorage.removeItem('betName');}catch(e){}nm='';}
  if(nm)enterName(nm);else setTimeout(()=>{const li=document.getElementById('loginName');if(li)li.focus();},150);
})();
async function submit(){
  if(Date.now()>DEADLINE){alert('등록이 마감되었습니다.');return;}
  const name=document.getElementById('name').value.trim();if(!name){alert('이름을 입력하세요!');return;}
  const K=[],M=[];for(let i=0;i<SEGS.length;i++){K.push(parseInt(document.getElementById('k'+i).value)||0);M.push(parseInt(document.getElementById('m'+i).value)||0);}
  const bothScore=firstEligible();
  if(bothScore&&!firstPick){alert('같은 쿼터에 양 팀이 함께 득점! 선제골(첫 골)을 넣을 팀을 선택하세요.');return;}
  const first=bothScore?firstPick:null;
  try{localStorage.setItem('betName',name);}catch(e){}
  const r=await fetch(BASE+'/api/submit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,k:K,m:M,first})});
  const d=await r.json();
  if(d.ok){alert('✅ 예측 전송 완료!');location.href=BASE+'/board';}
  else alert('오류: '+(d.error||'제출 실패'));
}
function doCloseApp(){
  try{localStorage.removeItem('betName');}catch(e){}
  location.href=BASE+'/';
}
</script></body></html>`;
}

// ── 2) 관리자 페이지 ───────────────────────────
function pageAdmin(fx, cfg, base) {
  const OF = fx.oppFlag, OK = fx.oppKo;
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>${cfg.title} - 관리자</title>${STYLE}</head><body><div class="wrap">
${headerHTML('🔒 관리자', fx, cfg.title, base, false)}
<div class="card">
  <span class="label" style="text-align:center;color:#ffd700;font-weight:700">⚙ 모임 설정</span>
  <div class="sub" style="text-align:left;margin-bottom:6px" id="setupHint"></div>
  <span class="label">📛 모임(대회) 제목</span>
  <input type="text" id="cfgTitle" placeholder="예: 우리회사 배팅" maxlength="30" value="${cfg.title.replace(/"/g,'&quot;')}">
  <span class="label" style="margin-top:8px" id="pinLabel">🔒 관리자 비밀번호</span>
  <input type="password" id="cfgPin" inputmode="numeric" maxlength="12" placeholder="관리자 비밀번호">
  <button class="btn btn-gold" onclick="saveCfg()" style="margin-top:10px">💾 모임 설정 저장</button>
  <div class="sub" id="cfgMsg"></div>
</div>
<div class="card">
  <div class="sub" style="text-align:center">🔄 현재 대진 (전 모임 공유)</div>
  <div class="big" style="font-size:1.3rem;margin:6px 0;text-align:center">🇰🇷 한국 vs ${OF} ${OK}</div>
  <div class="sub" style="text-align:center">${fx.matchInfo} · 마감 ${fx.deadlineLabel}</div>
  <button class="btn" onclick="searchNext()" style="margin-top:10px">🔎 인터넷에서 다음 경기 검색</button>
  <div id="searchBox"></div>
  <div class="label" style="text-align:center;margin-top:14px;color:#ffd700;font-weight:700">✍ 수동 대진 직접 입력</div>
  <input type="text" id="mOpp" placeholder="상대국 영문 (예: South Africa)">
  <input type="text" id="mOppKo" placeholder="상대국 한글 (선택, 예: 남아공)" style="margin-top:4px">
  <input type="datetime-local" id="mKick" style="margin-top:4px;width:100%;background:#0d1120;border:1px solid #2a3352;color:#fff;padding:8px;border-radius:7px;font-family:'Noto Sans KR',sans-serif">
  <input type="password" id="fxPin" placeholder="관리자 비밀번호" style="margin-top:4px">
  <button class="btn btn-gold" onclick="setFixtureManual()" style="margin-top:6px">✅ 이 대진으로 적용 (새 라운드 시작)</button>
  <div class="sub" id="fxMsg"></div>
</div>
<div class="card"><span class="label" style="text-align:center;color:#ffd700;font-weight:700">📊 배팅 통계</span><div id="statsBox"><div class="sub">불러오는 중...</div></div></div>
<div class="card"><span class="label" style="text-align:center;color:#ffd700;font-weight:700">🧾 활동 로그 (자동 대진전환·결과·리셋)</span><div id="logBox"><div class="sub">불러오는 중...</div></div></div>
<div class="card">
  <span class="label" style="text-align:center;color:#ffd700;font-weight:700">📢 공지</span>
  <textarea id="noticeText" rows="2" placeholder="공지 내용(비우고 저장하면 삭제)" style="width:100%;background:#0d1120;border:1px solid #2a3352;color:#fff;padding:10px;border-radius:8px;font-family:'Noto Sans KR',sans-serif;font-size:0.9rem"></textarea>
  <input type="password" id="noticePin" placeholder="관리자 비밀번호" style="margin-top:8px">
  <button class="btn" onclick="saveNotice()" style="margin-top:8px">📢 공지 저장/삭제</button>
  <div class="sub" id="noticeMsg"></div>
</div>
<div class="card" id="listCard"><div class="msg">불러오는 중...</div></div>
<div class="card">
  <span class="label" style="text-align:center;color:#ffd700;font-weight:700">🎯 실제 경기 결과 입력 (쿼터별)</span>
  <div id="resBox"></div>
  <div class="sub" style="margin:10px 0 6px">⚡ 선제골(첫 골)을 넣은 팀</div>
  <div class="pick-row" style="margin-bottom:6px">
    <div class="pick" id="rfKor" onclick="pickRf('KOR')"><span class="pf">🇰🇷</span>한국</div>
    <div class="pick" id="rfMex" onclick="pickRf('MEX')"><span class="pf">${OF}</span>${OK}</div>
    <div class="pick" id="rfNone" onclick="pickRf('NONE')"><span class="pf">∅</span>없음/무득점</div>
  </div>
  <span class="label">🔒 관리자 비밀번호</span>
  <input type="password" id="pin" placeholder="관리자 비밀번호">
  <button class="btn btn-gold" onclick="saveResult()" style="margin-top:12px">💾 결과 저장 → 순위 확정</button>
</div>
<div class="card">
  <span class="label" style="text-align:center;color:#e06b6b;font-weight:700">⚠ 라운드 리셋 (이 모임 예측·결과 삭제)</span>
  <input type="password" id="resetPin" placeholder="관리자 비밀번호">
  <button class="btn" onclick="doReset()" style="margin-top:8px;border-color:#e06b6b;color:#e06b6b">🗑 전체 리셋</button>
  <div class="sub" id="resetMsg"></div>
</div>
<div class="nav"><a href="${base}/">⚽ 예측 입력</a> · <a href="${base}/result">🏅 결과/순위</a></div>
<div class="footer">${cfg.title}</div>
<div class="modal" id="gateModal" style="z-index:300">
  <div class="modal-box" style="text-align:center;max-width:340px">
    <div class="label" style="color:#ffd700;font-weight:800;font-size:1.15rem;text-align:center">🔒 관리자 인증</div>
    <div class="sub" style="margin:10px 0 6px">관리자 비밀번호를 입력하세요</div>
    <input type="password" id="gatePin" inputmode="numeric" maxlength="12" placeholder="관리자 비밀번호" style="text-align:center;font-size:1.1rem" onkeydown="if(event.key==='Enter')gateCheck()">
    <button class="btn btn-gold" onclick="gateCheck()" style="margin-top:12px">🔓 입장</button>
    <button class="btn" onclick="location.href=BASE+'/'" style="margin-top:8px">↩ 예측 화면으로</button>
    <div class="sub" id="gateMsg" style="margin-top:8px"></div>
  </div>
</div>
</div>
<script>
const BASE='${base}', OPP={flag:'${OF}',ko:'${OK}'}, SETUP=${cfg.setup}, HASET=${fx.hasET ? 'true' : 'false'};
// 관리자 진입 즉시 비밀번호 게이트 (이미 소유된 모임만). 새 모임은 설정으로 통과.
const _ab=document.querySelector('.wrap');
function showGate(){document.getElementById('gateModal').classList.add('on');document.querySelectorAll('.wrap > .card, .wrap > .nav').forEach(e=>e.style.filter='blur(7px)');setTimeout(()=>{const g=document.getElementById('gatePin');if(g)g.focus();},150);}
function passGate(pin){window.ADMIN_PIN=pin;try{sessionStorage.setItem('adminPin',pin);}catch(e){}document.getElementById('gateModal').classList.remove('on');document.querySelectorAll('.wrap > .card, .wrap > .nav').forEach(e=>e.style.filter='');['cfgPin','fxPin','noticePin','pin','resetPin'].forEach(id=>{const el=document.getElementById(id);if(el)el.value=pin;});}
async function gateCheck(){const pin=document.getElementById('gatePin').value.trim();const msg=document.getElementById('gateMsg');if(!pin){msg.textContent='비밀번호를 입력하세요';msg.style.color='#e06b6b';return;}
  try{const d=await (await fetch(BASE+'/api/verify-admin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({pin})})).json();
    if(d.ok){passGate(pin);}else{msg.textContent='❌ 비밀번호가 틀렸습니다';msg.style.color='#e06b6b';}
  }catch(e){msg.textContent='확인 실패 — 다시 시도';msg.style.color='#e06b6b';}}
if(SETUP){let _sp='';try{_sp=sessionStorage.getItem('adminPin')||'';}catch(e){} if(_sp)passGate(_sp);else showGate();}
document.getElementById('setupHint').innerHTML = SETUP ? '이 모임 관리자입니다. 제목·비번을 바꾸려면 현재 비번 입력 후 저장.' : '<b style="color:#ffd700">🆕 새 모임입니다.</b> 제목과 관리자 비밀번호를 정해 저장하면 이 모임의 관리자가 됩니다.';
document.getElementById('pinLabel').textContent = SETUP ? '🔒 관리자 비밀번호 (변경 시 입력 = 현재 비번)' : '🔒 새 관리자 비밀번호 설정';
(function(){let g='<table class="scoregrid"><tr><th>쿼터(시간)</th><th><span class="wf">🇰🇷</span>한국</th><th><span class="wf">'+OPP.flag+'</span>'+OPP.ko+'</th></tr>';
  for(let i=0;i<SEGS.length;i++){var dis=(!HASET&&i===SEGS.length-1);var a=dis?'disabled value="0" style="opacity:.4"':'value="0"';g+='<tr><td class="tcell">'+SEGS[i][0]+(dis?' <span style="color:#e06b6b;font-size:0.6rem">(연장없음)</span>':'')+'<div style="font-size:0.6rem;color:#778">'+SEGS[i][1]+'</div></td><td><input type="number" id="rk'+i+'" class="kor-inp" min="0" max="20" '+a+' inputmode="numeric"></td><td><input type="number" id="rm'+i+'" class="mex-inp" min="0" max="20" '+a+' inputmode="numeric"></td></tr>';}
  g+='</table>';document.getElementById('resBox').innerHTML=g;TW(document.getElementById('resBox'));})();
async function saveCfg(){
  const title=document.getElementById('cfgTitle').value.trim();const pin=document.getElementById('cfgPin').value.trim();
  if(!title){alert('제목을 입력하세요');return;}
  if(!pin){alert('관리자 비밀번호를 입력하세요');return;}
  const r=await fetch(BASE+'/api/config',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title,pin})});
  const d=await r.json();
  if(d.ok){document.getElementById('cfgMsg').textContent='✅ 저장됨 → 새로고침';setTimeout(()=>location.reload(),900);}
  else document.getElementById('cfgMsg').textContent='⚠ '+(d.error||'실패');
}
async function searchNext(){
  const sb=document.getElementById('searchBox');sb.innerHTML='<div class="sub">🔎 검색 중...</div>';
  try{const d=await (await fetch(BASE+'/api/search-next')).json();
    if(!d.events||!d.events.length){sb.innerHTML='<div class="sub">검색 결과 없음 (소스에 다가오는 한국 경기 미등록 — 수동 입력 사용)</div>';return;}
    window._sr=d.events;
    sb.innerHTML=d.events.map((e,i)=>'<div class="sub" style="border:1px solid #2a3352;border-radius:7px;padding:7px;margin-top:5px">🇰🇷 vs '+e.oppFlag+' '+e.oppKo+' · '+e.dateEvent+' '+e.timeKST+' KST<button class="btn btn-gold" style="margin-top:5px" onclick="applySearch('+i+')">이 경기로 적용</button></div>').join('');
    TW(sb);
  }catch(e){sb.innerHTML='<div class="sub">검색 실패</div>';}
}
async function applySearch(i){
  const e=window._sr[i];const pin=prompt('관리자 비밀번호');if(!pin)return;
  const d=await (await fetch(BASE+'/api/setfixture',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({pin,idEvent:e.idEvent,oppName:e.oppName,oppKo:e.oppKo,kickoffMs:e.kickoffMs,dateEvent:e.dateEvent})})).json();
  if(d.ok){alert('✅ 적용됨! 새 라운드 시작.');location.reload();}else alert('오류: '+(d.error||'실패'));
}
async function setFixtureManual(){
  const oppName=document.getElementById('mOpp').value.trim();const oppKo=document.getElementById('mOppKo').value.trim();
  const kv=document.getElementById('mKick').value;const pin=document.getElementById('fxPin').value.trim();
  if(!kv){alert('킥오프 일시를 선택하세요');return;}if(!pin){alert('관리자 비밀번호');return;}
  if(!oppName&&!oppKo){alert('상대국을 입력하세요');return;}
  const kickoffMs=new Date(kv+':00+09:00').getTime(); // 입력은 KST로 해석
  const d=await (await fetch(BASE+'/api/setfixture',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({pin,oppName,oppKo,kickoffMs})})).json();
  document.getElementById('fxMsg').textContent=d.ok?'✅ 적용됨 → 새로고침':'⚠ '+(d.error||'실패');if(d.ok)setTimeout(()=>location.reload(),900);
}
async function load(){
  const r=await fetch(BASE+'/api/list');const d=await r.json();const c=document.getElementById('listCard');
  if(!d.predictions.length){c.innerHTML='<div class="msg">아직 제출한 사람이 없습니다.</div>';return;}
  let h='<table><tr><th>이름</th><th>합계<br>🇰🇷:'+OPP.flag+'</th><th>선제골</th><th>등록시간</th><th>삭제</th></tr>';
  d.predictions.forEach(p=>{const tk=sumA(p.k),tm=sumA(p.m);const f=p.first==='KOR'?'🇰🇷':p.first==='MEX'?OPP.flag:'-';
    h+='<tr><td>'+p.name+'</td><td style="color:#ffd700">'+tk+':'+tm+'</td><td>'+f+'</td><td style="font-size:0.72rem;color:#9aa">'+tsKst(p.ts)+'</td><td><button class="del" onclick="deleteEntry(\\''+encodeURIComponent(p.name)+'\\')">🗑</button></td></tr>';});
  h+='</table><div class="sub" style="margin-top:10px">총 '+d.predictions.length+'명 제출</div>';c.innerHTML=h;TW(c);
}
let resFirst=null;
function pickRf(t){resFirst=t;document.getElementById('rfKor').className='pick'+(t==='KOR'?' on-kor':'');document.getElementById('rfMex').className='pick'+(t==='MEX'?' on-mex':'');document.getElementById('rfNone').className='pick'+(t==='NONE'?' on-none':'');}
async function saveResult(){
  const K=[],M=[];for(let i=0;i<SEGS.length;i++){K.push(parseInt(document.getElementById('rk'+i).value)||0);M.push(parseInt(document.getElementById('rm'+i).value)||0);}
  const pin=document.getElementById('pin').value.trim();if(!pin){alert('관리자 비밀번호를 입력하세요');return;}
  if(!resFirst){alert('선제골 팀(또는 없음)을 선택하세요');return;}
  const r=await fetch(BASE+'/api/result',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({k:K,m:M,pin,first:resFirst})});
  const d=await r.json();if(d.ok){alert('결과 저장 완료!');location.href=BASE+'/result';}else alert('오류: '+(d.error||'저장 실패'));
}
async function clearResult(){
  const pin=prompt('관리자 비밀번호를 입력하세요');if(!pin)return;if(!confirm('경기 결과를 초기화하시겠습니까? (예측은 유지됩니다)'))return;
  const r=await fetch(BASE+'/api/clear-result',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({pin})});
  const d=await r.json();if(d.ok){alert('✅ 결과 초기화 완료!');location.reload();}else alert('오류: '+(d.error||'실패'));
}
async function deleteEntry(enc){const name=decodeURIComponent(enc);const pin=prompt('"'+name+'" 삭제 — 관리자 비밀번호');if(!pin)return;
  const r=await fetch(BASE+'/api/delete',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,pin})});const d=await r.json();if(d.ok)load();else alert('오류: '+(d.error||'삭제 실패'));}
async function loadStats(){
  const r=await fetch(BASE+'/api/stats');const s=await r.json();const b=document.getElementById('statsBox');
  if(!s.count){b.innerHTML='<div class="sub">아직 제출자가 없습니다.</div>';return;}
  b.innerHTML='<div class="statgrid"><div class="statbox"><div class="v">'+s.count+'</div><div class="k">총 제출</div></div><div class="statbox"><div class="v">'+s.avgKor+':'+s.avgOpp+'</div><div class="k">평균(🇰🇷:'+OPP.flag+')</div></div><div class="statbox"><div class="v">'+(s.topScore||'-')+'</div><div class="k">최다('+s.topScoreN+'명)</div></div></div><div class="statgrid"><div class="statbox"><div class="v">'+s.win.kor+'/'+s.win.draw+'/'+s.win.opp+'</div><div class="k">승/무/패</div></div><div class="statbox"><div class="v">🇰🇷'+s.firstGoal.KOR+' '+OPP.flag+s.firstGoal.MEX+'</div><div class="k">선제골</div></div></div>';TW(b);
}
async function saveNotice(){const text=document.getElementById('noticeText').value;const pin=document.getElementById('noticePin').value.trim();if(!pin){alert('관리자 비밀번호');return;}
  const r=await fetch(BASE+'/api/notice',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text,pin})});const d=await r.json();document.getElementById('noticeMsg').textContent=d.ok?'✅ 저장됨':('⚠ '+(d.error||'실패'));}
async function doReset(){const pin=document.getElementById('resetPin').value.trim();if(!pin){alert('관리자 비밀번호');return;}if(!confirm('이 모임 전체 리셋? 되돌릴 수 없습니다.'))return;
  const r=await fetch(BASE+'/api/reset',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({pin})});const d=await r.json();
  if(d.ok){document.getElementById('resetMsg').textContent='✅ 리셋 완료';load();loadStats();}else document.getElementById('resetMsg').textContent='⚠ '+(d.error||'실패');}
async function loadLog(){
  try{const a=await (await fetch(BASE+'/api/log')).json();const b=document.getElementById('logBox');
  if(!a.length){b.innerHTML='<div class="sub">기록 없음</div>';return;}
  b.innerHTML=a.map(x=>'<div class="sub" style="text-align:left;border-bottom:1px solid #1a2035;padding:3px 0">'+tsKst(x.t)+' · '+String(x.msg).replace(/</g,"&lt;")+'</div>').join('');}catch(e){}
}
load();loadStats();loadLog();setInterval(()=>{load();loadStats();loadLog();},5000);
</script></body></html>`;
}

// ── 3) 결과/순위 페이지 ────────────────────────
function pageResult(fx, cfg, base) {
  const OF = fx.oppFlag, OK = fx.oppKo;
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>${cfg.title} - 순위</title>${STYLE}</head><body><div class="wrap">
${headerHTML('🏅 정확도 순위', fx, cfg.title, base, true)}
<div id="root"><div class="msg">불러오는 중...</div></div>
<div class="nav"><a href="${base}/">⚽ 예측 입력</a> · <a href="${base}/admin">📊 관리자</a></div>
<div class="footer">${cfg.title}</div>
</div>
<script>
const BASE='${base}', OPP={flag:'${OF}',ko:'${OK}'};
async function load(){
  try{await fetch(BASE+'/api/sync-result');}catch(e){} // 실시간 스포츠 API 최종 스코어 자동 반영
  const r=await fetch(BASE+'/api/rank');const d=await r.json();const root=document.getElementById('root');
  if(!d.result){root.innerHTML='<div class="card"><div class="msg">⏳ 아직 경기 결과가 없습니다.<br><br>경기가 종료되면 실시간 스포츠 API로 최종 점수가<br>자동 반영되어 순위가 확정됩니다.<br>(관리자가 쿼터별 상세를 입력하면 동순위가 더 정밀해집니다)</div></div>';TW(root);return;}
  const r1=d.result;const tk=(typeof r1.finalK==='number')?r1.finalK:sumA(r1.k),tm=(typeof r1.finalM==='number')?r1.finalM:sumA(r1.m);
  const rfLabel=r1.first==='KOR'?'🇰🇷 한국':r1.first==='MEX'?OPP.flag+' '+OPP.ko:'없음/무득점';
  let segs='';for(let i=0;i<SEGS.length;i++){const a=(r1.k&&r1.k[i])||0,b=(r1.m&&r1.m[i])||0;if(a||b)segs+='<div class="sub">'+SEGS[i][0]+' 🇰🇷 '+a+' : '+b+' '+OPP.flag+'</div>';}
  let h='<div class="card"><div class="sub">🎯 실제 경기 결과 (쿼터별)</div>'+segs+'<div class="big" style="color:#fff;margin-top:6px">⚽ 최종 🇰🇷 '+tk+' : '+tm+' '+OPP.flag+'</div><div class="sub" style="margin-top:4px">⚡ 선제골: '+rfLabel+'</div></div>';
  if(!d.rank.length){root.innerHTML=h+'<div class="card"><div class="msg">제출자가 없습니다.</div></div>';return;}
  h+='<div class="card"><span class="label" style="text-align:center;color:#ffd700;font-weight:700">📐 점수 산정 방식</span><div class="sub" style="text-align:left;line-height:1.7"><b style="color:#ff5252">🥇 최종 점수를 맞히면 1등</b> (쿼터 무관). 점수 틀리면 0점.<br><b style="color:#ffd700">최종 점수 맞힌 사람이 여럿이면</b>: ① 쿼터 정확 → ② 전·후반 합계 → ③ 선제골(가산 아님, 최후 기준) 순</div></div>';
  h+='<div class="card"><table><tr><th>순위</th><th>이름</th><th>예상<br>🇰🇷:'+OPP.flag+'</th><th>선제골</th><th>점수(산정)</th></tr>';
  d.rank.forEach((p,i)=>{const cls=i===0?'rank1':'';let rk='<span class="rk">'+(i+1)+'</span>';if(i===0)rk='<span class="rk rk1">🥇</span>';else if(i===1)rk='<span class="rk rk2">🥈</span>';else if(i===2)rk='<span class="rk rk3">🥉</span>';
    const pf=p.first==='KOR'?'🇰🇷':p.first==='MEX'?OPP.flag:'-';let fcell='<span class="na">'+pf+'</span>';if(p.firstHit==='hit')fcell='<span class="hit">'+pf+' ✓+2</span>';else if(p.firstHit==='miss')fcell='<span class="miss">'+pf+' ✗</span>';
    const pb=(p.halfHit?' 전후'+'✓'.repeat(p.halfHit):'')+(p.totalHit?' 전체✓':'');
    h+='<tr class="'+cls+'"><td>'+rk+'</td><td>'+p.name+'</td><td>'+sumA(p.k)+':'+sumA(p.m)+'</td><td>'+fcell+'</td><td style="color:#ffd700;font-weight:700">'+p.pts+'점<div style="font-size:0.62rem;color:#899">정답 '+p.segHit+'칸'+(p.firstHit==='hit'?' +선제골':'')+'<span style="color:#4caf7d">'+pb+'</span></div></td></tr>';});
  h+='</table></div><div class="card" id="nextBox"><div class="sub">📅 다음 경기 일정 불러오는 중...</div></div>';
  root.innerHTML=h;TW(root);loadNext();
}
async function loadNext(){try{const n=await (await fetch(BASE+'/api/nextmatch')).json();const b=document.getElementById('nextBox');if(!b)return;
  if(n&&!n.none&&n.oppKo)b.innerHTML='<div class="sub" style="color:#ffd700;font-weight:700">📅 다음 경기 일정</div><div class="big" style="font-size:1.25rem;margin:6px 0">🇰🇷 한국 vs '+n.oppFlag+' '+n.oppKo+'</div><div class="sub">'+n.label+'</div>';
  else b.innerHTML='<div class="sub" style="color:#ffd700;font-weight:700">📅 다음 경기 일정</div><div class="sub" style="margin-top:6px">다음 경기 일정은 확정되는 대로 자동 안내됩니다.</div>';TW(b);}catch(e){}}
load();setInterval(load,4000);
</script></body></html>`;
}

// ── 4) 전체 배팅 현황 ──────────────────────────
function pageBoard(fx, cfg, base) {
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>${cfg.title} - 전체 배팅 현황</title>${STYLE}</head><body><div class="wrap">
${headerHTML('👀 전체 배팅 현황', fx, cfg.title, base, true)}
${scoreboardHTML(fx)}
<div id="noticeBox"></div>
<div class="card" id="listCard"><div class="msg">불러오는 중...</div></div>
<button class="btn btn-gold" onclick="location.href='${base}/'">⚽ 나도 예측 입력하기</button>
<div class="nav" style="margin-top:14px"><a href="${base}/">⚽ 예측 입력</a> · <a href="${base}/result">🏅 결과/순위</a></div>
<div class="footer">${cfg.title}</div>
</div>
<script>
const BASE='${base}', OPP={flag:'${fx.oppFlag}',ko:'${fx.oppKo}'};
async function load(){
  const r=await fetch(BASE+'/api/list');const d=await r.json();const c=document.getElementById('listCard');
  if(!d.predictions.length){c.innerHTML='<div class="msg">아직 제출한 사람이 없습니다.<br>가장 먼저 예측해 보세요!</div>';return;}
  let h='<table><tr><th>이름</th><th>합계<br>🇰🇷:'+OPP.flag+'</th><th>선제골</th><th>등록시간</th><th>수정</th></tr>';
  d.predictions.forEach(p=>{const tk=sumA(p.k),tm=sumA(p.m);const f=p.first==='KOR'?'🇰🇷':p.first==='MEX'?OPP.flag:'-';
    h+='<tr><td>'+p.name+'</td><td style="color:#ffd700">'+tk+':'+tm+'</td><td>'+f+'</td><td style="font-size:0.72rem;color:#9aa">'+tsKst(p.ts)+'</td><td><a class="del" style="text-decoration:none;border-color:#3a55a0;color:#9bb6ff" href="'+BASE+'/?edit='+encodeURIComponent(p.name)+'">✏️</a></td></tr>';});
  h+='</table><div class="sub" style="margin-top:10px">총 '+d.predictions.length+'명 제출</div>';c.innerHTML=h;TW(c);
}
async function loadNotice(){try{const nr=await (await fetch(BASE+'/api/notice')).json();document.getElementById('noticeBox').innerHTML=(nr&&nr.text)?'<div class="notice">📢 '+nr.text.replace(/</g,'&lt;')+'</div>':'';}catch(e){}}
load();setInterval(load,4000);loadNotice();setInterval(loadNotice,10000);
</script></body></html>`;
}

// ── 라우터 ──────────────────────────────────────
const html = (body) => new Response(body, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
const json = (code, obj) => new Response(JSON.stringify(obj), { status: code, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } });
async function readBody(request) { try { return await request.json(); } catch { return {}; } }

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil((async () => {
      await syncFixture(env);
      // 종료된 경기 최종 스코어 실시간 자동 반영 (씨스타)
      try { const fx0 = await loadFixture(env); await syncResult(env, 'sista', fx0); } catch {}
      // 다음 경기(32강 등) 상대 확정 시 자동 공지 — 씨스타, 관리자 공지 없을 때만
      try {
        const fx = await loadFixture(env);
        const r = await fetch(`${SPORTSDB}/eventsnext.php?id=${KOREA_ID}`, { cf: { cacheTtl: 600 } });
        if (r.ok) {
          const nx = (((await r.json()).events) || []).find(e => e.idEvent !== fx.idEvent);
          if (nx) {
            const oppName = nx.strHomeTeam === 'South Korea' ? nx.strAwayTeam : nx.strHomeTeam;
            const nat = nation(oppName);
            const cur = await loadNotice(env, 'sista');
            if (!cur || cur.kind === 'auto-next') {
              await env.BAT_KV.put('notice', JSON.stringify({ kind: 'auto-next', text: `🔜 대한민국 다음 경기: 한국 vs ${nat.ko} · ${nx.dateEvent}`, ts: Date.now() }));
              await logEvent(env, 'sista', `📢 다음 경기 자동 공지 → 한국 vs ${nat.ko} (${nx.dateEvent})`);
            }
          }
        }
      } catch {}
    })());
  },

  async fetch(request, env) {
    const url = new URL(request.url);
    let path = url.pathname, tenant = 'sista', base = MOUNT;
    if (MOUNT && (path === MOUNT || path.startsWith(MOUNT + '/'))) path = path.slice(MOUNT.length) || '/';
    const tm = path.match(/^\/t\/([a-zA-Z0-9_-]{1,30})(\/.*)?$/);
    if (tm) { tenant = tm[1].toLowerCase(); base = MOUNT + '/t/' + tenant; path = tm[2] || '/'; }
    const m = request.method;
    const fx = await loadFixture(env);
    const cfg = await loadConfig(env, tenant);

    if (path === '/' && m === 'GET') return html(pageHome(fx, cfg, base, tenant === 'sista' ? BET_ALLOW : null));
    if (path === '/admin' && m === 'GET') return html(pageAdmin(fx, cfg, base));
    if (path === '/result' && m === 'GET') return html(pageResult(fx, cfg, base));
    if (path === '/board' && m === 'GET') return html(pageBoard(fx, cfg, base));

    if (path === '/api/fixture' && m === 'GET') return json(200, fx);
    if (path === '/api/sync' && m === 'GET') return json(200, await syncFixture(env));
    if (path === '/api/sync-result' && m === 'GET') return json(200, await syncResult(env, tenant, fx));
    if (path === '/api/notice' && m === 'GET') return json(200, (await loadNotice(env, tenant)) || {});
    if (path === '/api/stats' && m === 'GET') { const db = await loadDB(env, tenant); return json(200, computeStats(db.predictions)); }
    if (path === '/api/log' && m === 'GET') { try { return json(200, (await env.BAT_KV.get(kvKey(tenant, 'log'), 'json')) || []); } catch { return json(200, []); } }
    // 다음 경기 인터넷 검색 (한국 대표팀 다가오는 경기 후보)
    if (path === '/api/search-next' && m === 'GET') {
      try {
        const r = await fetch(`${SPORTSDB}/eventsnext.php?id=${KOREA_ID}`, { cf: { cacheTtl: 60 } });
        if (!r.ok) return json(200, { events: [] });
        const evs = (await r.json()).events || [];
        const pad = (x) => String(x).padStart(2, '0');
        const out = evs.map(e => {
          const oppName = e.strHomeTeam === 'South Korea' ? e.strAwayTeam : e.strHomeTeam;
          const ms = Date.parse((e.strTimestamp || (e.dateEvent + 'T' + (e.strTime || '00:00:00'))) + 'Z');
          const nat = nation(oppName); const k = new Date(ms + 9 * 3600000);
          return { idEvent: e.idEvent, oppName, oppKo: nat.ko, oppFlag: nat.flag, kickoffMs: ms, dateEvent: e.dateEvent, timeKST: isNaN(ms) ? '' : (pad(k.getUTCHours()) + ':' + pad(k.getUTCMinutes())) };
        }).filter(x => x.oppName && !isNaN(x.kickoffMs));
        return json(200, { events: out });
      } catch { return json(200, { events: [] }); }
    }
    if (path === '/api/list' && m === 'GET') { const db = await loadDB(env, tenant); return json(200, { predictions: db.predictions.map(({ pw, ...r }) => r), result: db.result }); }
    if (path === '/api/nextmatch' && m === 'GET') {
      try {
        const r = await fetch(`${SPORTSDB}/eventsnext.php?id=${KOREA_ID}`, { cf: { cacheTtl: 300 } });
        if (!r.ok) return json(200, { none: true });
        const nx = (((await r.json()).events) || []).find(e => e.idEvent !== fx.idEvent);
        if (!nx) return json(200, { none: true });
        const oppName = nx.strHomeTeam === 'South Korea' ? nx.strAwayTeam : nx.strHomeTeam; const nat = nation(oppName);
        const ms = Date.parse((nx.strTimestamp || (nx.dateEvent + 'T00:00:00')) + 'Z'); const k = new Date(ms + 9 * 3600000); const pad = (x) => String(x).padStart(2, '0');
        const wd = ['일','월','화','수','목','금','토'][k.getUTCDay()];
        return json(200, { oppKo: nat.ko, oppFlag: nat.flag, label: `${k.getUTCFullYear()}.${pad(k.getUTCMonth() + 1)}.${pad(k.getUTCDate())} (${wd}) ${pad(k.getUTCHours())}:${pad(k.getUTCMinutes())} KST` });
      } catch (e) { return json(200, { none: true }); }
    }

    // 모임 설정 (제목·관리자비번). 미설정이면 입력 pin이 새 관리자비번이 됨(self-serve).
    if (path === '/api/config' && m === 'POST') {
      const { title, pin } = await readBody(request);
      if (!title || !pin) return json(400, { ok: false, error: '제목·비밀번호 필요' });
      const cur = cfg.setup ? cfg.adminPin : null;
      if (cur && pin !== cur) return json(403, { ok: false, error: '관리자 비밀번호 불일치 (이미 소유된 모임)' });
      const newPin = cur || pin; // 미설정이면 입력 pin이 새 관리자비번
      await env.BAT_KV.put(kvKey(tenant, 'config'), JSON.stringify({ title: String(title).slice(0, 30), adminPin: newPin, ts: Date.now() }));
      return json(200, { ok: true });
    }

    // 관리자 인증이 필요한 액션: cfg.adminPin (미설정 모임은 모두 잠금)
    const needAdmin = (pin) => cfg.setup && pin === cfg.adminPin;

    // 관리자 진입 게이트: 비밀번호 검증만 (페이지 진입 시 즉시 호출)
    if (path === '/api/verify-admin' && m === 'POST') {
      const { pin } = await readBody(request);
      return json(200, { ok: needAdmin(pin), setup: cfg.setup });
    }

    if (path === '/api/notice' && m === 'POST') {
      const { text, pin } = await readBody(request);
      if (!needAdmin(pin)) return json(403, { ok: false, error: cfg.setup ? '관리자 비밀번호 불일치' : '먼저 모임 설정(제목·비번)을 하세요' });
      const t = (text || '').toString().trim();
      if (!t) await env.BAT_KV.delete(kvKey(tenant, 'notice'));
      else await env.BAT_KV.put(kvKey(tenant, 'notice'), JSON.stringify({ text: t.slice(0, 500), ts: Date.now() }));
      return json(200, { ok: true });
    }
    if (path === '/api/delete' && m === 'POST') {
      const { name, pin } = await readBody(request);
      if (!needAdmin(pin)) return json(403, { ok: false, error: '관리자 비밀번호 불일치' });
      const db = await loadDB(env, tenant); const before = db.predictions.length;
      db.predictions = db.predictions.filter(p => p.name !== (name || '').trim());
      await saveDB(env, tenant, db); return json(200, { ok: true, removed: before - db.predictions.length });
    }
    if (path === '/api/reset' && m === 'POST') {
      const { pin } = await readBody(request);
      if (!needAdmin(pin)) return json(403, { ok: false, error: '관리자 비밀번호 불일치' });
      const old = await loadDB(env, tenant);
      if (old.predictions.length || old.result) await env.BAT_KV.put(kvKey(tenant, 'archive:' + Date.now()), JSON.stringify(old));
      await saveDB(env, tenant, { predictions: [], result: null });
      await logEvent(env, tenant, `🗑 라운드 리셋 (예측 ${old.predictions.length}건 초기화)`);
      return json(200, { ok: true });
    }
    // 관리자 대진 적용 (검색결과/수동입력) — 새 경기면 이전 라운드 아카이브+리셋+로그
    if (path === '/api/setfixture' && m === 'POST') {
      const { pin, oppName, oppKo, kickoffMs, dateEvent, idEvent } = await readBody(request);
      if (!needAdmin(pin)) return json(403, { ok: false, error: cfg.setup ? '관리자 비밀번호 불일치' : '먼저 모임 설정(제목·비번)을 하세요' });
      const ms = parseInt(kickoffMs);
      if (!ms || isNaN(ms)) return json(400, { ok: false, error: '킥오프 시각이 올바르지 않습니다' });
      const nat = oppName ? nation(oppName) : null;
      const ko = (oppKo && String(oppKo).trim()) || (nat && nat.ko) || oppName || '상대국';
      const flag = (nat && nat.flag) || '🏳️';
      const fx2 = { idEvent: idEvent || ('manual-' + ms), oppName: oppName || ko, oppKo: ko, oppFlag: flag, kickoffMs: ms, dateEvent: dateEvent || new Date(ms).toISOString().slice(0, 10), manual: true };
      let curfx = null; try { curfx = await env.BAT_KV.get('fixture', 'json'); } catch {}
      if (curfx && curfx.idEvent !== fx2.idEvent) {
        const old = await loadDB(env, 'sista');
        if (old.predictions.length || old.result) await env.BAT_KV.put('archive:' + curfx.idEvent, JSON.stringify({ fixture: curfx, ...old }));
        await saveDB(env, 'sista', { predictions: [], result: null });
      }
      await env.BAT_KV.put('fixture', JSON.stringify(fx2));
      await logEvent(env, 'sista', `🛠 관리자 대진 적용 → 한국 vs ${ko} (${fx2.dateEvent})`);
      return json(200, { ok: true });
    }
    if (path === '/api/result' && m === 'POST') {
      const { k, m: mm, pin, first } = await readBody(request);
      if (!needAdmin(pin)) return json(403, { ok: false, error: '관리자 비밀번호 불일치' });
      const rf = (first === 'KOR' || first === 'MEX') ? first : 'NONE';
      const rk2 = arrN(k), rm2 = arrN(mm); if (!fx.hasET) { rk2[SN - 1] = 0; rm2[SN - 1] = 0; }
      const db = await loadDB(env, tenant); db.result = { k: rk2, m: rm2, first: rf, finalK: sum(rk2), finalM: sum(rm2), detail: true, source: 'admin' };
      await saveDB(env, tenant, db);
      await logEvent(env, tenant, `🎯 결과 입력: 🇰🇷 ${sum(arrN(k))} : ${sum(arrN(mm))} (선제골 ${rf})`);
      return json(200, { ok: true });
    }

    if (path === '/api/submit' && m === 'POST') {
      if (Date.now() > fx.deadlineMs) return json(403, { ok: false, error: '등록이 마감되었습니다 (' + fx.deadlineLabel + ')' });
      const { name, k, m: mm, first } = await readBody(request);
      if (!name || typeof name !== 'string') return json(400, { ok: false, error: '이름 필요' });
      if (!betAllowed(tenant, name)) return json(403, { ok: false, error: '참가 명단에 없는 이름입니다. 입장할 수 없습니다.' });
      const K = arrN(k), M = arrN(mm); if (!fx.hasET) { K[SN - 1] = 0; M[SN - 1] = 0; }
      // 선제골: 같은 쿼터에서 양 팀이 1골 이상씩 예상한 쿼터가 있을 때만 유효
      let qBoth = false; for (let i = 0; i < SN; i++) { if (K[i] >= 1 && M[i] >= 1) { qBoth = true; break; } }
      const ff = (qBoth && (first === 'KOR' || first === 'MEX')) ? first : null;
      const rec = { k: K, m: M, first: ff, ts: Date.now() };
      const db = await loadDB(env, tenant);
      const ex = db.predictions.find(p => p.name === name.trim());
      if (ex) { Object.assign(ex, rec); } else db.predictions.push({ name: name.trim(), ...rec });
      await saveDB(env, tenant, db); return json(200, { ok: true });
    }

    if (path === '/api/rank' && m === 'GET') {
      const db = await loadDB(env, tenant);
      if (!db.result) return json(200, { result: null, rank: [] });
      const r = db.result, rk = arrN(r.k), rm = arrN(r.m);
      const rf = (r.first === 'KOR' || r.first === 'MEX') ? r.first : null;
      // 쿼터 상세 입력 여부 (API 최종점수만 들어온 경우 detail=false → 쿼터/전후반 채점 생략)
      const hasDetail = r.detail !== false;
      // 최종(전체) 점수: API/관리자가 명시한 finalK/finalM 우선, 없으면 쿼터 합
      const rTk = (typeof r.finalK === 'number') ? r.finalK : sum(rk);
      const rTm = (typeof r.finalM === 'number') ? r.finalM : sum(rm);
      const rH1k = rk[0] + rk[1], rH1m = rm[0] + rm[1], rH2k = rk[2] + rk[3], rH2m = rm[2] + rm[3];
      const rank = db.predictions.map(p => {
        const pk = arrN(p.k), pm = arrN(p.m);
        const totalHit = (sum(pk) === rTk && sum(pm) === rTm) ? 1 : 0; // ★ 최종 점수 정확 = 1등 자격 (쿼터 무관)
        // 가산점(동순위 정렬용): 쿼터 정확 각 +1, 선제골 +2 — 쿼터 상세가 있을 때만
        let pts = 0, segHit = 0, h1 = 0, h2 = 0, firstHit = 'na';
        if (hasDetail) {
          for (let i = 0; i < SN; i++) {
            if (i === SN - 1 && !fx.hasET) continue;
            if (pk[i] === rk[i]) { pts++; segHit++; }
            if (pm[i] === rm[i]) { pts++; segHit++; }
          }
          h1 = ((pk[0] + pk[1]) === rH1k && (pm[0] + pm[1]) === rH1m) ? 1 : 0;
          h2 = ((pk[2] + pk[3]) === rH2k && (pm[2] + pm[3]) === rH2m) ? 1 : 0;
          // 선제골: 점수 가산 아님 — 모든 쿼터 항목이 동점일 때 순위만 가르는 최후 수단
          if (rf && (p.first === 'KOR' || p.first === 'MEX')) firstHit = (p.first === rf) ? 'hit' : 'miss';
        }
        return { name: p.name, k: pk, m: pm, first: p.first || null, firstHit, pts, segHit, halfHit: h1 + h2, totalHit };
      }).sort((a, b) => b.totalHit - a.totalHit || b.pts - a.pts || b.halfHit - a.halfHit || b.segHit - a.segHit || ((b.firstHit === 'hit' ? 1 : 0) - (a.firstHit === 'hit' ? 1 : 0)));
      return json(200, { result: db.result, rank });
    }

    return new Response('Not Found', { status: 404 });
  }
};
