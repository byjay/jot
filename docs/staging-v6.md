# 사이좋계 FINTECH V6 — 스테이징 재구축·보안·디자인 (2026-12-05)

대상: `https://jot-staging.pages.dev` · 소스 브랜치 `feat/fintech-v6-staging`
기준: 라이브 `jot.codeb.app` (2026-11-04 배포, `FINTECH_V6`, 번들 `/assets/index-ca29a027.js`)

프로덕션(`jot.codeb.app`)은 이번 단계에서 **덮어쓰지 않았다.** 스테이징만 배포·검증했다.

## 1. 라이브 기준 분석(실측)

| 항목 | 라이브 실측 |
| --- | --- |
| 화면 | 로그인(카카오) · 홈(잔액·월 입출금·완납률·최근거래) · 입출금 장부(필터·피드/표·회비 납부현황·CSV) · 공지·투표·영수증/청구 · 자산 분석(차트·지출 명세·추가 갹출) · 모임 정산 · 일정 달력 · 전체 메뉴 · 관리자 콘솔 · AI '봉구' 채팅 |
| API | `/api/ledger` `/api/notices` `/api/meeting-splits` `/api/receipts` `/api/members` `/api/claims` `/api/votes` `/api/events` `/api/logs` `/api/chat` `/api/woori-webhook` `/api/auth/*` `/auth/kakao/*` |
| 보안 결함 | 공개 번들에 관리자 비번 `"2239"` 하드코딩(`He === "2239"` 폴백), `?kakao_login=1&kakao_member=<실명>` 무인증 입장, 무세션 GET API 200(재무데이터 노출), `jot_user` 평문 쿠키 신뢰 |
| 디자인 결함 | 1440×900에서도 430px 모바일 프레임 고정, 로그인 직후 알림센터가 하단 절반을 자동으로 덮음 |

## 2. 재구축 결과

- React 18 + TypeScript + Vite + Tailwind(로컬 빌드, CDN 미사용) + Chart.js
- 데스크톱(≥1024px): 260px 사이드 내비 + `max-w-[1240px]` 본문, 홈 3열(잔액·요약 / 최근거래·완납률·빠른메뉴 / 공지)
- 모바일(<1024px): 단일 컬럼 + 하단 5탭(홈·장부·봉구·공지·전체), 안전영역 대응
- 알림센터: 자동 오픈 제거. 종 아이콘(미읽음 배지)을 눌렀을 때만 우측 패널로 열리고, 배경은 화면을 막지 않는다.
- 대비·가독성: 본문 `text-slate-900`, 보조 텍스트 `#4E5968`(4.5:1 이상), 카드 `rounded-[22px]`·`shadow-card`·1px 링.

## 3. 보안 통합

| 계층 | 적용 |
| --- | --- |
| 세션 | HMAC-SHA256 서명 토큰 `jot_session` (HttpOnly, Secure, SameSite=Lax, 30일) — `functions/api/_session.ts` |
| 관리자 로그인 | `POST /api/auth/admin` — `ADMIN_PASSWORD` 환경변수와 상수시간 비교, IP당 8회/10분 제한, 실패 401 |
| 카카오 | `GET /auth/kakao/login`(state 쿠키) → `GET /auth/kakao/callback`(state 검증 → code 교환 → `/v2/user/me` 실명 → `members` 대조 → 세션 발급). 실명 미동의·비회원은 세션 없음 |
| 실명 연결 | `POST /api/auth/link` — 카카오가 확인한 실명과 입력 이름이 같고 명부에 있을 때만 세션 발급(타인 실명 도용 차단) |
| API 가드 | 읽기 `requireSession`, 쓰기 `requireAdminSession` + SameSite 보완 Origin 검사. `/api/ledger` `/api/notices` `/api/meeting-splits` `/api/receipts` `/api/members` `/api/claims` `/api/votes` `/api/events` `/api/logs` `/api/bootstrap` 전부 무세션 401 |
| 우리은행 웹훅 | `X-Woori-Signature: HMAC-SHA256("<timestamp>.<body>")`, ±5분 타임스탬프, `webhook_events` 멱등 처리, 입금 시 해당 월 정산 자동 납부 처리 |
| 하드코딩 | `"2239"`·`kakao_login`·`ADMIN_PASSWORD` 문자열이 공개 번들에 없음을 검증. 구 `/api/auth`는 410 |
| 헤더 | `_headers`: X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy, noindex |

## 4. API · DB

- `db/v6-schema.sql` — `members`, `transactions`, `notices`, `receipts`, `claims`, `events`, `votes`, `vote_options`, `vote_records`, `chat_logs`, `activity_logs`, `meeting_splits`, `settings`, `webhook_events`, `rate_events`
- `db/v6-seed.sql` — 라이브 공개 API 실데이터(거래 51건, 공지 3건, 2026-07 정산, 영수증 5건, 일정 1건, 회원 7명)
- 쓰기 API: `POST /api/ledger`·`/api/ledger/import`, `POST/PATCH/DELETE /api/notices[/:id]`, `POST /api/meeting-splits`, `POST/DELETE /api/receipts[/:id]`, `POST /api/claims`, `PATCH /api/claims/:id`, `POST /api/votes`, `POST /api/votes/:id`(vote·close), `POST/DELETE /api/events[/:id]`, `POST /api/chat`, `POST /api/woori-webhook`
- AI 채팅: `GROQ_API_KEY`가 있으면 Groq로, 없으면 장부 숫자 기반 규칙 응답(잔액·미납·지출·정산·일정·공지). 숫자를 지어내지 않는다.

## 5. 배포

```bash
# 스테이징 D1
npx wrangler d1 execute jot-staging --remote -c wrangler.staging.toml --file=db/v6-reset.sql
npx wrangler d1 execute jot-staging --remote -c wrangler.staging.toml --file=db/v6-schema.sql
npx wrangler d1 execute jot-staging --remote -c wrangler.staging.toml --file=db/v6-seed.sql

# 빌드·배포 (Pages는 기본 경로 wrangler.toml만 읽으므로 스테이징 설정을 잠시 복사)
npx vite build
cp wrangler.staging.toml wrangler.toml
npx wrangler pages deploy dist --project-name jot-staging --branch main --commit-dirty=true
git checkout wrangler.toml   # 운영 설정 복원
```

환경변수(스테이징, `wrangler pages secret put`): `SESSION_SECRET`, `ADMIN_PASSWORD`, `KAKAO_REST_API_KEY`, `WOORI_WEBHOOK_SECRET`.
비밀 아님(`[vars]`): `PUBLIC_ORIGIN`, `KAKAO_SCOPES`, `ADMIN_NAME`, `STAGING_MODE`.

## 6. 검증 결과 (2026-12-05)

- `sh scripts/verify-security.sh https://jot-staging.pages.dev` → **전부 통과**(무세션 읽기 10개 401, 무세션 쓰기 8개 401, `/api/auth` 410, 잘못된 관리자 비번 401, 카카오 302·state 차단, 웹훅 서명 401, 번들 비밀값 없음)
- `python3 scripts/verify-ui.py https://jot-staging.pages.dev desktop|mobile` → 1440×900·390×800 모두 **콘솔 에러 0 · 페이지 에러 0 · 실패 요청 0 · 가로 오버플로 0**, 8개 탭 전부 렌더
- 기능 실측: 공지 등록(201) → 삭제, 정산 저장(201), 규칙 채팅 응답, 서명 웹훅 insert 1건 + 멱등 재전송 duplicate 처리 확인 후 테스트 데이터 정리
- `npm run test:security` → 세션·카카오 콜백 단위 테스트 전부 통과

## 7. 제약·남은 일

1. **카카오 스테이징 콜백 미등록** — 카카오 콘솔에 `https://jot-staging.pages.dev/auth/kakao/callback`이 없고 콘솔 권한이 없어 실제 카카오 로그인 완료는 검증하지 못했다. 리다이렉트·state 검증까지는 검증됨. 콘솔에서 Redirect URI 한 줄 추가하면 동작한다.
2. **AI 자유 대화** — 스테이징에 `GROQ_API_KEY`가 없어 규칙 응답으로 동작. 키를 넣으면 자유 대화로 확장된다.
3. **영수증 OCR** — 스테이징에서는 사진 + 수기 금액/품목 입력으로 저장. 자동 분석은 Vision 키 설정 후 연결.
4. **`/bat`** — 기존 멀티테넌트 워커를 그대로 포함하고, KV 바인딩이 없는 스테이징에서는 D1 기반 KV 호환 어댑터(`functions/bat/[[path]].js`)로 동작하도록 했다(`/bat` 200, `/bat/api/fixture·list·notice` 200). 프로덕션은 실제 `BAT_KV`를 그대로 쓴다.
5. **프로덕션 전환 전 확인** — ① 운영 D1 백업(`wrangler d1 export jot-db`) ② `jot-db`에 `v6-schema.sql` 적용(기존 테이블 컬럼명 차이 주의) ③ `members` 명부 채우기 ④ `SESSION_SECRET`·`WOORI_WEBHOOK_SECRET` 신규 발급 ⑤ 카카오 Redirect URI 유지 ⑥ `verify-security.sh https://jot.codeb.app` 전수 통과 후에만 컷오버.

### 7-1. 운영 D1 마이그레이션 주의 (컷오버 전 필수)

운영 `jot-db`의 기존 테이블은 컬럼명이 다르다. `v6-schema.sql`은 `CREATE TABLE IF NOT EXISTS`라 기존 테이블을 바꾸지 않으므로, 그대로 배포하면 영수증·청구 조회가 깨진다. 컷오버 전에 아래 매핑으로 마이그레이션한다.

| 테이블 | 기존 | 신규 |
| --- | --- | --- |
| receipts | `data_url`, `purchase_date`, `created_at` | `dataUrl`, `purchaseDate`, `createdAt` |
| claims | `receipt_url`, `created_at`, `expired_at` | `receiptUrl`, `createdAt`, `expiredAt` |
| members | `id`, `created_at`, `updated_at` | `joined_at` 추가(기존 컬럼 유지 가능) |
| notices | 8컬럼 | `expiresAt`, `expiredAt`, `settlementData`, `receiptUrls`, `targetAmount`, `memberCount`, `perMemberAmount` 추가 |
| transactions | `id INTEGER` | `id TEXT`(신규 적재 시 문자열 ID) |

권장 절차: ① `wrangler d1 export jot-db`로 백업 → ② 새 테이블(`*_v6`) 생성 후 `INSERT ... SELECT`로 이관 → ③ 이름 교체 → ④ `verify-security.sh https://jot.codeb.app` 통과 확인. 스테이징처럼 데이터가 비어 있으면 `v6-reset.sql` 후 `v6-schema.sql`·`v6-seed.sql`로 재구성하면 된다.
