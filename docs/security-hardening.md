# 사이좋계(JOT) 보안 경화 — 서버 세션 + 카카오 OAuth

작성 2026-12-05. 대상: `jot.codeb.app` (Cloudflare Pages `jot` / `jot-8pj.pages.dev`, D1 `jot-db`).
이 문서는 **라이브 소스(FINTECH_V6)에 그대로 이식하기 위한 변경 목록**과 검증 절차를 담는다.

## 0. 라이브 현황(실측 근거)

| 항목 | 실측값 |
| --- | --- |
| 프로덕션 배포 | 2026-11-04 08:39Z, branch `main`, commit `a756c21f…`, `commit_dirty: true` |
| GitHub `byjay/jot` `main` | `810b8c2` — 라이브와 다른 구버전(번들 500KB vs 라이브 923KB) |
| 공개 번들 | `/assets/index-ca29a027.js` 에 관리자 비번 `"2239"` 하드코딩 |
| 무인증 GET | `/api/ledger`, `/api/notices`, `/api/meeting-splits`, `/api/receipts` 모두 200 |
| 카카오 | JS SDK 동의화면 정상. `redirect_uri=https://jot.codeb.app/auth/kakao/callback`, `client_id=ca3357c6e9725b8582608d63c12f4ca7` |
| 우회 | `?kakao_login=1&kakao_member=<실명>` 으로 무인증 입장(관리자 포함) |

## 1. 추가된 파일 (이 저장소)

| 파일 | 역할 |
| --- | --- |
| `functions/api/_session.ts` | HMAC-SHA256 서명 세션 토큰·쿠키, `getSession` / `requireSession` / `requireAdminSession`, same-origin 검사 |
| `functions/auth/kakao/login.ts` | `GET /auth/kakao/login` — state 쿠키 생성 후 카카오 authorize 로 302 |
| `functions/auth/kakao/callback.ts` | `GET /auth/kakao/callback` — state 검증 → 코드 교환 → `/v2/user/me` 실명 확인 → `members` 대조 → 세션 쿠키 발급 |
| `functions/api/auth/me.ts` | `GET` 세션 정보, `DELETE` 로그아웃 |
| `services/sessionAuth.ts` | 클라이언트: 서버 로그인 시작, `/api/auth/me`만 신뢰, 오류 문구 매핑 |
| `tests/session.test.ts` | 토큰 서명·변조·만료·쿠키 속성·관리자 판별 (9건) |
| `tests/kakao-callback.test.ts` | 로그인 시작/state 불일치/정상 발급/me/401/관리자/이름 미동의/비회원/교환실패/fail-closed (15건) |

## 2. Cloudflare Pages 환경변수

| 이름 | 값 | 비고 |
| --- | --- | --- |
| `SESSION_SECRET` | 32자 이상 랜덤 | **필수.** 없으면 로그인·세션 API가 503으로 닫힘 |
| `KAKAO_REST_API_KEY` | `ca3357c6e9725b8582608d63c12f4ca7` | 기존 값 유지(공개 번들에서 확인) |
| `KAKAO_CLIENT_SECRET` | 카카오 콘솔 > 보안 > 코드 | REST API 키 앱에서 클라이언트 시크릿 사용 시 |
| `KAKAO_SCOPES` | `name` | 이름 동의항목이 승인된 앱에서만. 미설정 시 이름이 안 와 `name_required`로 거부 |
| `PUBLIC_ORIGIN` | `https://jot.codeb.app` | preview 배포에서 redirect_uri 고정용 |
| `ADMIN_PASSWORD` | 기존 값 유지 | 서버 검증용. **클라이언트 번들에서 제거** |

카카오 콘솔 추가 등록은 필요 없다. 이미 `https://jot.codeb.app/auth/kakao/callback`이 등록되어 있다.

## 3. 라이브 소스에 적용할 변경

### 3-1. 로그인 (App.tsx)

1. 이름 입력·`localStorage(jot_remembered_member)`·`document.cookie(jot_user)` 기반 로그인 제거.
2. 부팅 시 `fetchSession()`(`/api/auth/me`)만으로 로그인 상태 결정. 401이면 로그인 화면.
3. 버튼은 `startKakaoLogin()` → `/auth/kakao/login`. JS SDK 직접 호출(`Kakao.Auth.authorize`)과 `?kakao_login=1` 분기는 삭제.
4. `?auth=ok|error&code=` 결과는 `consumeAuthResult()`로 읽고 주소창 정리.
5. 관리자 판별은 `session.role === 'admin'`(서버 발급)만 사용. `"2239"` 비교·`adminPassword: … ? "2239"`·`et("2239")` 전부 삭제.
6. 관리자 쓰기는 `Authorization: Bearer <password>` 대신 세션 쿠키 + 서버 `requireAdminSession`으로. 비밀번호를 매번 묻는 UX는 유지하려면 서버에서 검증 후 세션을 승격(`POST /api/auth/admin`)하는 방식으로.

### 3-2. 알림센터 (App.tsx)

로그인 직후 자동 오픈(`wx(S)` → `F(true)`)을 제거한다. 대신 상단 종 아이콘에 배지(미읽음 수)만 표시하고, 사용자가 눌렀을 때 연다. 오버레이는 `max-h-[80vh]` 바텀시트/사이드패널로 바꿔 첫 화면을 가리지 않게 한다.

### 3-3. 읽기 API 인증 (functions/api/*)

```ts
import { requireSession, unauthorized } from './_session';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const auth = await requireSession(context.request, context.env);
  if (auth instanceof Response) return auth;   // 401/503
  // 이하 기존 조회 로직
};
```

적용 대상: `ledger.ts`(GET), `notices.ts`(GET), `meeting-splits`(GET), `receipts.ts`(GET), `logs.ts`(GET, 관리자), `members.ts`(GET).
쓰기는 `requireAdminSession`(또는 작성자 권한) + `isSameOrigin(context.request)` 확인.

### 3-4. index.html

`canonical`, `og:url`, `og:image`, `twitter:url`, favicon 절대 URL을 `https://jot.codeb.app/...`로 교체. `title`은 "사이좋계 — 우리 모임 장부"로 정리(현재 "똑똑한 금융 모임통장").

### 3-5. 데스크톱 레이아웃

현재 1920px에서도 430px 모바일 프레임만 렌더한다. `>=1024px`에서
- 좌측 240px 고정 내비(홈·장부·공지·통계·관리자), 본문 `max-w-[1120px]`
- 홈은 2열(잔액 카드 + 최근 거래 / 공지·일정), 카드는 `rounded-2xl`·`shadow-sm`·`ring-1`
- 하단 탭바는 `lg:hidden`
- 본문 텍스트 `text-[15px] leading-relaxed`, 보조 텍스트 `text-slate-500` 이상(WCAG 4.5:1)

## 4. 검증

```bash
node node_modules/typescript/bin/tsc --noEmit      # 신규 파일 0 error
esbuild tests/session.test.ts ... && node …        # 9/9
esbuild tests/kakao-callback.test.ts ... && node … # 15/15
sh scripts/verify-security.sh https://jot.codeb.app
```

`scripts/verify-security.sh`는 배포 후 아래를 확인한다.

1. `GET /api/ledger` 무쿠키 → 401
2. `POST /api/auth {"password":"2239"}` → 401 (하드코딩 비번 무효)
3. `GET /auth/kakao/login` → 302 `kauth.kakao.com`
4. `GET /auth/kakao/callback?code=x&state=y` (state 쿠키 없음) → `/?auth=error&code=invalid_state`
5. `GET /api/auth/me` 무쿠키 → 401
6. 공개 번들에 `2239`·`kakao_login=` 문자열 부재
