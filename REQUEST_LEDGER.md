# 요청 원장 (REQUEST_LEDGER)

마스터 2026-06-21 요청사항 추적

## 미완료 (❌)

### 1. ❌ /bat에 로그인 게이트 추가
- **요청**: "/bat로 들어가면 https://jot.blogreet.com/처럼 로그인을 받아야지 바로 손님 받을거니"
- **현재 상태**: 로그인 없이 직접 접속 가능 (미완료)
- **필요한 작업**:
  1. App.tsx의 /bat 라우팅에 로그인 체크 추가
  2. 로그인 안 되면 → 로그인 페이지로 리다이렉트
  3. 로그인 후 → /bat 페이지로 접속

### 2. ❌ bat.blogreet.com 배포 (별도 도메인)
- **요청**: "https://bat.seastar.work/을 차용한 페이지를 https://bat.blogreet.com/으로 연동해"
- **현재 상태**: jot.blogreet.com/bat만 배포됨
- **필요한 작업**:
  1. bat.blogreet.com을 Cloudflare에 등록
  2. 같은 worker 코드를 bat.blogreet.com으로도 라우팅
  3. wrangler.toml에 routes 추가 또는 Pages 대시보드 설정

### 3. ❌ /bat에서 로그인 사용자 동기화
- **요청**: "단 이름으로 로그인한 다음에 접속가능하게하고 그 이름을 배팅하는 이름으로연동"
- **현재 상태**: 
  - jot.blogreet.com에서 팝업 클릭 시: 로그인 사용자명 자동 입력 ✅
  - /bat 직접 접속: 로그인 게이트 없음, 사용자명 동기화 없음 ❌
- **필요한 작업**:
  1. /bat 라우트 보호 (로그인 필수)
  2. 로그인된 사용자명을 /bat으로 전달
  3. worker에서 받은 사용자명 자동 입력

---

## 완료 (✅)

### ✅ 제목 변경: "씨스타 배팅 게임" → "사이좋계 월드컵 이벤트"
- jot SPA (constants.ts): ✅
- /bat worker (_betting-worker.js): ✅

### ✅ 멕시코 경기 제거, 남아공 경기 표시
- jot SPA: ✅
- /bat worker: ✅
- 캐시 헤더 강화: ✅

### ✅ 상금 구조: 1등만 (5만원 배민)
- 2등/3등 제거: ✅

### ✅ 사용자명 auto-fill (팝업에서)
- jot 배팅 팝업: ✅

### ✅ 메인으로 돌아가는 버튼
- 팝업 X 버튼: ✅

---

## 다음 루프 순서

1️⃣ /bat 로그인 게이트 (가장 높은 우선순위)
   - Step 1: jot의 로그인 로직에서 sessionStorage + **쿠키도 저장**
   - Step 2: Worker의 fetch 핸들러에서 쿠키 확인
   - Step 3: 쿠키 없으면 → 로그인 페이지로 리다이렉트 (Location 헤더)

2️⃣ 로그인 사용자명 /bat으로 전달 및 동기화
   - 쿠키에서 사용자명 추출 → Worker가 자동 입력에 사용

3️⃣ bat.blogreet.com 별도 도메인 배포
   - wrangler.toml routes 설정 또는 Cloudflare 대시보드 설정

