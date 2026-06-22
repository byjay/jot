# 🏆 !!!! /bat — 멀티테넌트 배팅 게임 (jot에 이식됨)

> **이 폴더(jot) 안에 외부 코드가 들어와 있습니다.** `jot.blogreet.com/bat` 에서 동작하는 **멀티테넌트 예측 배팅 게임**입니다.
> 출처: `bat.seastar.work` (seastarbat) / 부품창고 `E:\code-project\_warehouse\13-misc-app-parts\multitenant-betting-worker`. 이식일 2026-06-19.
> jot 본체(React SPA + D1)와 **완전 독립** — 데이터·KV·라우트 분리. jot 코드는 건드리지 않음.

---

## 📍 무엇이 어디에
| 파일 | 역할 |
|------|------|
| `functions/bat/_betting-worker.js` | 배팅 게임 본체 (Cloudflare Worker, 단일파일 614줄). `MOUNT='/bat'` 로 `/bat` 하위에 마운트, KV 바인딩 `env.BAT_KV` |
| `functions/bat/[[path]].js` | Pages Function 어댑터 — `/bat/*` 요청을 본체 `fetch`로 위임 |
| `wrangler.toml` | `[[kv_namespaces]] binding="BAT_KV"` 추가됨 (id `2142bf01827b40db81dd7f3ceca7342a`) |

## 🌐 접속 URL
- 기본 모임(씨스타): **`https://jot.blogreet.com/bat`** (입력) · `/bat/board` (현황) · `/bat/result` (순위) · `/bat/admin` (관리자, 비번 `2026`)
- **다른 모임(멀티테넌트)**: `https://jot.blogreet.com/bat/t/<모임명>/` — 새 URL 접속 후 `/bat/t/<모임명>/admin` 에서 첫 사용자가 **제목+관리자 비번 설정**하면 그 모임 소유
- 데이터는 모임별 격리(KV 키 `t:<모임>:*`), 대진·마감만 전 모임 공유

## 🚀 배포 (jot 기존 방식 그대로)
```bash
cd E:\code-project\jot
npm run deploy        # = vite build → wrangler pages deploy dist --project-name jot
```
- 배포하면 `functions/` 가 Pages Functions로 함께 올라가 `/bat/*` 가 활성화됩니다.
- jot SPA는 그대로, `/bat/*` 만 배팅 게임이 가로챔(Pages Function 우선).

## 🎛 입맛대로 수정 포인트 (`_betting-worker.js`)
| 바꿀 것 | 위치 |
|--------|------|
| 마운트 경로(`/bat` → 다른 경로) | `const MOUNT = '/bat'` |
| 구간 정의(쿼터/전후반/세트…) | `const SEGS = [...]` |
| 대진·팀·국기 | `scoreboardHTML`, `NATIONS`, 대진소스 `KOREA_ID/fetchNextKorea/DEFAULT_FX` |
| 마감 규칙 | `decorate()` 의 `deadlineMs = kickoffMs + 300000` (킥오프+5분) |
| 채점/동점 우선순위 | `/api/rank` — **🥇 최종 점수 정확 = 1등(쿼터 무관)**, 동순위는 쿼터정확+선제골+전후반합 가산점순 |
| 실시간 결과 연동 | `fetchResult`/`syncResult` (TheSportsDB 최종 스코어 자동) · `/api/sync-result` (결과 페이지 진입 시 자동 호출 + cron) · 관리자 쿼터 상세 입력 시 `detail:true`로 우선 |
| 로그인 흐름 | 첫 진입 = 로그인 모달(제목+이름+로그인 버튼+다음게임 일정보기). 이름 localStorage 기억 → 재방문 시 점수만 입력. 비밀번호 전면 제거 |
| KV 바인딩명 | `env.BAT_KV` (wrangler.toml과 일치) |

## ⚠️ 주의
- **Cron 자동 대진 동기화는 Pages에선 안 돎** (Pages Functions는 cron 미지원). 대진은 `/bat/api/sync` 수동 호출 또는 KV `fixture` 직접 설정. 자동화가 꼭 필요하면 별도 Worker로 분리.
- 한글 데이터를 git-bash `curl -d` 로 넣지 말 것(UTF-8 손상) — 브라우저 또는 `wrangler kv key put --path`(UTF-8 파일) 사용.
- KV `BAT_KV` 는 jot D1(`DB`)과 별개 저장소. 배팅 데이터만 들어감.
- 검증 완료(2026-06-19): `/bat`·`/bat/board`·`/bat/t/<모임>/`·`/bat/api/*` 200, 모임별 키 격리, 제목 동적 — 스텁 fetch 테스트 통과. 실제 동작은 `npm run deploy` 후 `jot.blogreet.com/bat` 에서 확인.
