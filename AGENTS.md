# JOT Project Architecture Map

## 📋 프로젝트 개요
**프로젝트명:** 사이좋계 장부 (JOT - Journey Of Togetherness)  
**버전:** 2026.02.12.0910  
**기술 스택:** React 18 + TypeScript + Vite + TailwindCSS + Cloudflare Pages  
**데이터베이스:** Cloudflare D1 (SQLite)  
**AI 엔진:** Perplexity API (Primary) + Groq API (Fallback)

---

## 🗂️ 디렉토리 구조

```
jot/
├── 📁 .github/workflows/      # CI/CD 설정
│   └── deploy.yml             # GitHub Actions 배포 스크립트
├── 📁 .wrangler/tmp/          # Wrangler 임시 파일 (자동생성)
├── 📁 android/                # Android Capacitor 설정
│   └── app/src/main/assets/
├── 📁 components/             # React 컴포넌트
├── 📁 db/                     # 데이터베이스 마이그레이션
├── 📁 dist/                   # 빌드 출력물 (자동생성)
├── 📁 functions/api/          # Cloudflare Functions API
├── 📁 node_modules/           # npm 패키지 (자동생성)
├── 📁 public/                 # 정적 에셋
├── 📁 services/               # 비즈니스 로직 서비스
├── 📄 App.tsx                 # 메인 앱 컴포넌트
├── 📄 constants.ts            # 상수 데이터 (거래 내역)
├── 📄 index.html              # HTML 엔트리포인트
├── 📄 types.ts                # TypeScript 타입 정의
├── 📄 vite.config.ts          # Vite 설정
└── 📄 wrangler.toml           # Cloudflare Workers 설정
```

---

## 🧩 컴포넌트 모듈 (components/)

### 핵심 컴포넌트

| 파일명 | 카테고리 | 담당 기능 | 연결된 버튼/화면 | 핵심 기술 |
|--------|----------|-----------|------------------|-----------|
| **App.tsx** | Main | 앱 진입점, 상태 관리, 라우팅 | 전체 앱 | React hooks, useState, useEffect |
| **HomeGrid.tsx** | View | 홈 화면 그리드 메뉴 | 홈 탭, 모든 메인 버튼 | Grid layout, Navigation |
| **Dashboard.tsx** | View | 장부 대시보드, 거래 목록 | 장부 보기 탭 | Chart.js, Data filtering |
| **Statistics.tsx** | Analytics | 통계 차트, 데이터 시각화 | 통계 분석 탭 | Chart.js, Data aggregation |
| **Community.tsx** | Social | 공지사항, 투표, 캘린더 | 공지/영수증 탭 | Calendar, Voting system |
| **AdminPanel.tsx** | Admin | 관리자 모드, 데이터 관리 | 관리자 탭 (김봉정 전용) | CRUD operations |

### 서브 컴포넌트

| 파일명 | 카테고리 | 담당 기능 | 연결된 버튼/화면 | 핵심 기술 |
|--------|----------|-----------|------------------|-----------|
| **CalendarView.tsx** | Modal | 일정 캘린더 뷰 | 홈 → 이벤트 버튼 | Date manipulation |
| **UsageGuide.tsx** | Modal | 사용 설명서 | 홈 → 매뉴얼 버튼 | Static content |
| **MemberStatus.tsx** | View | 회원별 납부 현황 | 장부 → 회원 탭 | Data calculation |
| **ClaimModal.tsx** | Modal | 영수증 청구 폼 | 홈 → 청구 버튼 | File upload, OCR |
| **VoteComponent.tsx** | Feature | 투표 생성/참여 | 공지 탭 → 투표 | Real-time voting |
| **AdComponent.tsx** | Feature | Google AdSense | 하단 배너 | Ad integration |
| **ErrorBoundary.tsx** | Utility | 에러 처리 | 전체 앱 | Error handling |

---

## 🔧 서비스 모듈 (services/)

| 파일명 | 카테고리 | 담당 기능 | 사용처 | 핵심 기술 |
|--------|----------|-----------|--------|-----------|
| **aiService.ts** | AI/ML | AI 챗봇, 영수증 분석 | Chat modal, Receipt upload | Perplexity API, Groq API, Streaming |
| **analysisService.ts** | Business | 회비 분석, 통계 계산 | Dashboard, Statistics | Data aggregation, Date math |
| **dataService.ts** | Data | 엑셀 데이터 파싱, 매핑 | Data import | Text parsing, Data transformation |
| **storage.ts** | Storage | 로컬 스토리지 관리 | 전체 앱 | localStorage, IndexedDB |
| **geminiService.ts** | AI/ML | Google Gemini API (미사용) | - | Gemini API |

---

## 🌐 API 엔드포인트 (functions/api/)

| 파일명 | 카테고리 | 담당 기능 | HTTP Method | 연결 화면 |
|--------|----------|-----------|-------------|-----------|
| **auth.ts** | Auth | 관리자 인증 | POST | AdminPanel |
| **chat.ts** | AI | AI 채팅 스트리밍 | POST | Chat modal |
| **claims.ts** | Data | 영수증 청구 CRUD | GET, POST | ClaimModal |
| **events.ts** | Data | 일정 관리 | GET, POST, DELETE | CalendarView |
| **logs.ts** | Monitoring | 활동 로그 조회 | GET | AdminPanel |
| **notices.ts** | Data | 공지사항 CRUD | GET, POST, DELETE | Community |
| **votes.ts** | Data | 투표 시스템 | GET, POST, PUT, DELETE | Community |
| **weather.ts** | External | 날씨 정보 (Open-Meteo) | GET | AI 인사말 |

---

## 🗃️ 데이터베이스 스키마 (db/)

| 파일명 | 카테고리 | 담당 기능 | 테이블 |
|--------|----------|-----------|--------|
| **schema.sql** | Schema | 전체 DB 스키마 | notices, votes, vote_options, vote_records, events, claims, chat_logs, activity_logs |
| **migration_0002.sql** | Migration | 스키마 마이그레이션 | - |

### 테이블 구조

```sql
- notices: id, user, content, date, timestamp, type, meetingDate, meetingTime, meetingLocation
- votes: id, title, createdBy, createdAt, active, isMeetingVote, meetingLocation
- vote_options: id, voteId, label
- vote_records: id, voteId, optionId, voter, timestamp
- events: id, user, date, title, timestamp
- claims: id, name, user, date, dataUrl, amount, items, purchaseDate, category, analyzed
- chat_logs: id, user, role, content, provider, timestamp
- activity_logs: id, user, action, metadata, timestamp
```

---

## 📊 타입 정의 (types.ts)

| 인터페이스 | 설명 | 필드 |
|------------|------|------|
| **Transaction** | 거래 내역 | id, date, rawContent, content, withdrawal, deposit, balance, memo |
| **MemberStats** | 회원 통계 | name, total, count, latestTx, history |
| **Notice** | 공지사항 | id, user, content, date, type, meetingDate, meetingTime, meetingLocation |
| **Vote** | 투표 | id, title, options, createdBy, createdAt, deadline, active, isMeetingVote, meetingLocation |
| **VoteOption** | 투표 옵션 | id, label, voters |
| **Event** | 일정 | id, date, title, user |
| **Meeting** | 모임 | id, user, date, place, description, created |
| **Receipt** | 영수증 | id, name, user, date, dataUrl, amount, items, purchaseDate, category, analyzed |
| **ChatMessage** | 채팅 메시지 | id, role, content, timestamp |

---

## 🎨 UI 구성 및 연결도

### 네비게이션 구조

```
┌─────────────────────────────────────────────────────────────┐
│  🏠 홈    📒 장부내역    📊 자산분석    💬 공지/영수증    ⚙️ 관리자  │
└─────────────────────────────────────────────────────────────┘

홈 (HomeGrid)
├── 자주 쓰는 메뉴
│   ├── 장부 보기 → 장부내역 탭
│   ├── 통계 분석 → 자산분석 탭
│   └── 공지/영수증 등록 → 공지/영수증 탭
│
└── 생활 편의
    ├── 이벤트 → CalendarView 모달
    ├── 투표하기 → 공지/영수증 탭 → 투표
    ├── 정산 → 정산 모달
    ├── 청구 → ClaimModal
    ├── 매뉴얼 → UsageGuide 모달
    ├── 봉구와 대화 → Chat 모달
    └── 앱 설치 → 알림 (개발중)

장부내역 (Dashboard)
├── 상단 필터 (년도/월/유형/멤버)
├── 거래 목록 테이블
└── 회원별 납부현황 탭

자산분석 (Statistics)
├── 연도별 요약
├── 월별 추이
└── 모임별 지출

공지/영수증 (Community)
├── 공지사항 목록
├── 투표 진행/생성
├── 캘린더
└── 영수증 청구

관리자 (AdminPanel) - 김봉정 전용
├── 데이터 업로드
├── 기록 확인 (Log)
└── 데이터 관리 (삭제)
```

---

## 🔐 인증 및 권한

| 기능 | 인증 방식 | 권한 |
|------|-----------|------|
| 로그인 | 회원명 선택 (localStorage) | 모든 회원 |
| 관리자 모드 | 4자리 패스코드 | 김봉정만 |
| 장부 수정 | 패스코드 확인 | 김봉정만 |

---

## 🤖 AI 시스템 구조

```
사용자 입력
    ↓
AI Service (aiService.ts)
    ├── Perplexity API (Primary) → sonar model
    └── Groq API (Fallback) → llama-3.3-70b-versatile
    ↓
스트리밍 응답
    ↓
Chat UI 표시

특징:
- 별명 매핑: 실제 이름 → 별명 (해경→루매, 봉철→처리 등)
- 날씨 연동: Open-Meteo API로 부산 날씨 확인
- 자율 사고: 스스로 생각해서 유용한 정보 제공
- 말투: 경상도 사투리, 간결하게, 농담 섞음
```

---

## 📦 빌드 및 배포

| 명령어 | 설명 |
|--------|------|
| `npm run dev` | 개발 서버 실행 |
| `npm run build` | 프로덕션 빌드 |
| `npm run preview` | 빌드 미리보기 |

### 배포 파이프라인

```
Git push → GitHub Actions → Cloudflare Pages
                      ↓
              D1 Database (SQLite)
```

---

## 🧹 불필요한 파일 리스트업

### 제거 가능한 파일들

| 파일/폴더 | 이유 | 조치 |
|-----------|------|------|
| **.wrangler/tmp/** | 빌드 임시 파일 | .gitignore 추가 |
| **android/app/src/main/assets/public/** | 빌드 출력물 중복 | .gitignore 추가 |
| **dist/** | 빌드 출력물 | 이미 .gitignore 있음 |
| **node_modules/** | npm 패키지 | 이미 .gitignore 있음 |
| **services/geminiService.ts** | 미사용 (Gemini API) | 삭제 또는 보관 |
| **참조.md** | 참조용 문서 | 보관 또는 삭제 |
| **참조 copy.html** | 백업 파일 | 삭제 |
| **.claude/settings.local.json** | 로컬 설정 | .gitignore 추가 |
| **nul** | 잘못 생성된 파일 | 삭제 |

### 정리 작업 체크리스트

- [ ] .wrangler/tmp/ → .gitignore 추가
- [ ] android/app/src/main/assets/public/ → .gitignore 추가
- [ ] services/geminiService.ts 삭제 또는 주석 처리
- [ ] 참조 copy.html 삭제
- [ ] nul 파일 삭제
- [ ] .claude/ → .gitignore 추가

---

## 🎯 핵심 기능 요약

### 1. 장부 관리
- 엑셀 데이터 업로드/파싱
- 입출금 내역 조회/필터링
- 잔액 자동 계산

### 2. 회원 관리
- 8명 회원 (김봉철, 김봉정, 배정길, 이해경, 황상호, 곽상태, 이한욱, 기타)
- 월별 회비 납부 현황
- 미납금 자동 계산

### 3. AI 비서 (봉구)
- Perplexity/Groq AI 연동
- 회비 관련 질문 응답
- 날씨 정보 포함 인사
- 별명 호칭 (루매, 처리, 상태야 등)

### 4. 커뮤니티 기능
- 공지사항 등록/삭제
- 투표 생성/참여
- 일정 캘린더
- 영수증 청구 (OCR)

### 5. 관리자 기능
- 데이터 일괄 업로드
- 활동 로그 확인
- 공지/일정/투표 삭제

---

## 📝 수정 이력

| 날짜 | 버전 | 변경사항 |
|------|------|----------|
| 2026.02.12 | 0910 | 로고 교체, AI 별명/날씨 기능 추가 |
| 2026.02.12 | - | 관리자 데이터 삭제 기능 추가 |
| 2026.02.12 | - | Groq 기본 엔진으로 변경 |

---

*이 문서는 Claude Code (Sisyphus)에 의해 자동 생성되었습니다.*
*Last Updated: 2026-02-12*
