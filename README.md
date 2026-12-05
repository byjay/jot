> **2026-12-05 스테이징 재구축본** — 라이브 `jot.codeb.app`(FINTECH_V6) 기준으로 화면·기능을 다시 구현하고 서명 세션·카카오 서버 OAuth·전 API 인증 가드·데스크톱 반응형 디자인을 적용했다. 배포: `https://jot-staging.pages.dev` (브랜치 `feat/fintech-v6-staging`). 상세: [docs/staging-v6.md](docs/staging-v6.md)

# 사이좋계 장부 (JOT)

JOT는 모임 회비, 입출금 장부, 미납 현황, 공지, 일정, 투표, 영수증 청구를 한 화면에서 관리하는 React 기반 장부 앱입니다. Cloudflare Pages와 D1을 사용하며, AI 채팅을 통해 장부 업데이트와 관리자 업무 등록을 보조합니다.

## 핵심 기능

- 장부 내역 조회, 월별 필터, 회원별 납부 현황 확인
- 은행 입출금 표 붙여넣기 기반 장부 업데이트
- OpenRouter `openai/gpt-oss-120b` 기반 장부 표 JSON 정규화
- 회원명/입금자명 자동 매핑 및 거래 시간순 정렬
- 잔액 재계산과 미납금 계산 연동
- AI 채팅 기반 공지, 모임공지, 일정, 투표, 영수증 청구 등록
- 관리자 비밀번호 확인 후 쓰기 작업 실행
- 영수증 이미지 OCR 분석 및 청구/장부 지출 반영
- Cloudflare D1 기반 공지, 투표, 일정, 로그, 영수증 저장
- 관리자 전용 프로젝트 구조 마인드맵 문서 화면

## 기술 스택

- Frontend: React 18, TypeScript, Vite, TailwindCSS
- Charts: Chart.js, react-chartjs-2
- Runtime/Hosting: Cloudflare Pages, Pages Functions
- Database: Cloudflare D1 (SQLite)
- AI: Perplexity API, Groq API, OpenRouter API
- OCR: Tesseract.js
- Mobile packaging: Capacitor Android

## 프로젝트 구조

```text
jot/
├─ App.tsx                         # 앱 상태, 탭 라우팅, AI 채팅, 관리자 작업 연결
├─ constants.ts                    # 초기 장부 데이터와 빌드/동기화 기준
├─ types.ts                        # 공통 TypeScript 타입
├─ components/
│  ├─ HomeGrid.tsx                 # 홈 메뉴와 요약
│  ├─ Dashboard.tsx                # 장부 내역, 필터, 회원 납부 현황
│  ├─ Statistics.tsx               # 자산/지출 통계 차트
│  ├─ Community.tsx                # 공지, 투표, 캘린더, 영수증 화면
│  ├─ AdminPanel.tsx               # 관리자 인증, 업로드, 로그, 데이터 관리
│  ├─ AdminArchitectureMap.tsx     # 관리자 전용 구조/마인드맵 문서
│  ├─ ClaimModal.tsx               # 영수증 청구 폼
│  └─ VoteComponent.tsx            # 투표 UI
├─ services/
│  ├─ dataService.ts               # 은행 표 파싱, 회원명 매핑, 시간순 정렬
│  ├─ ledgerAiNormalizer.ts        # OpenRouter 장부 JSON 정규화
│  ├─ aiLedgerImport.ts            # AI 장부 payload 변환/중복 병합
│  ├─ memberLedgerService.ts       # 잔액, 월별 납부, 미납금 계산
│  ├─ aiService.ts                 # AI 채팅/OCR 프롬프트
│  └─ storage.ts                   # D1 API/localStorage 저장 계층
├─ functions/api/
│  ├─ chat.ts                      # Perplexity/Groq/OpenRouter AI API
│  ├─ ledger.ts                    # 장부 D1 조회/저장
│  ├─ auth.ts                      # 관리자 인증
│  ├─ notices.ts                   # 공지 CRUD
│  ├─ votes.ts                     # 투표 생성/참여/종료
│  ├─ events.ts                    # 일정 CRUD
│  ├─ claims.ts                    # 영수증 청구
│  ├─ receipts.ts                  # 영수증 저장/OCR 결과
│  └─ logs.ts                      # 활동/채팅 로그
├─ db/                             # D1 스키마와 마이그레이션
├─ public/                         # 로고, PWA, 정적 이미지
├─ android/                        # Capacitor Android 설정
├─ vite.config.ts                  # Vite 빌드 설정
└─ wrangler.toml                   # Cloudflare Pages/D1 설정
```

## 환경변수

Cloudflare Pages의 `설정 > 변수 및 암호`에 아래 값을 설정합니다.

```text
ADMIN_PASSWORD=관리자 비밀번호
open_API_KEY=OpenRouter API Key
PERPLEXITY_API_KEY=Perplexity API Key
GROQ_API_KEY=Groq API Key
GROQ_API_KEY_2=Groq API Key 보조
```

`open_API_KEY`는 OpenRouter 호출에 사용하며, 모델은 코드에서 `openai/gpt-oss-120b`로 고정되어 있습니다. API 키는 저장소에 커밋하지 않습니다.

## 로컬 실행

```bash
npm install
npm run dev
```

개발 서버 기본 주소는 Vite 설정 기준 `http://localhost:3000`입니다.

## 빌드

```bash
npm run build
```

빌드 결과물은 `dist/`에 생성됩니다.

## Cloudflare Pages 배포

Cloudflare Pages 수동 업로드를 사용할 경우 전체 프로젝트 폴더가 아니라 `dist/` 폴더를 업로드합니다.

GitHub 연동 배포를 사용할 경우:

```bash
git add .
git commit -m "Update JOT ledger app"
git push origin main
```

이후 Cloudflare Pages가 연결된 GitHub 저장소를 기준으로 자동 빌드/배포합니다.

## 관리자 AI 작업 흐름

AI 채팅에서 관리자가 아래처럼 요청하면 JSON 액션을 생성하고, 앱은 관리자 비밀번호를 다시 확인한 뒤 등록합니다.

```text
4월 장부 업데이트해줘
5월 정기모임 공지 등록해줘
5월 10일 일정 추가해줘
정기모임 날짜 투표 만들어줘. 선택지는 5/10, 5/17, 5/24
영수증 청구 등록해줘. 식비 45000원, 4월 29일
```

필수값이 부족하면 해당 등록 양식을 열고 입력을 요구합니다. 쓰기 작업은 반드시 관리자 비밀번호 확인을 거칩니다.

## 장부 업데이트 규칙

- 은행 표의 거래일시를 `YY.MM.DD + transactionTime`으로 보존합니다.
- 같은 날짜 거래는 시간순으로 정렬합니다.
- `김봉정계비`, `이금자` 같은 입금자명을 실제 회원명으로 매핑합니다.
- 중복 거래는 날짜, 회원명, 금액, 메모 기준으로 병합합니다.
- 장부 반영 후 `calculateBalances`로 잔액을 재계산하고 미납금 계산에 즉시 연결합니다.

## 테스트/검증

```bash
npm run build
```

현재 별도 유닛 테스트 러너는 구성되어 있지 않습니다. 핵심 계산 검증은 TypeScript 실행 스크립트 또는 앱 내 관리자/채팅 흐름으로 확인합니다.

## 운영 메모

- 관리자 전용 구조 문서는 앱 내부 `관리자 > 구조 문서`에서 확인합니다.
- D1 스키마 변경 시 `functions/api/*`의 `CREATE TABLE`/`ALTER TABLE` 보강 로직과 `db/` 마이그레이션을 함께 관리합니다.
- API 키, 비밀번호, OAuth 토큰은 Cloudflare Dashboard 또는 GitHub Secrets에서만 관리합니다.
