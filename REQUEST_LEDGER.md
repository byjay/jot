# 요청 원장 (REQUEST_LEDGER)

마스터 2026-06-21 요청사항 추적

## 미완료 (❌)

### ✅ 2. 배팅 게임 UI 개선 (완료!)
- **✅ 요청 1**: "1등만 경품" 
  - grid-cols-3 → flex justify-center (중앙 정렬)
  - 카드 확대: text-2xl → text-5xl, w-48, p-5
  - 그라데이션 + 그림자 강화
  
- **✅ 요청 2**: "좋게 장부로 바로가기도 연결버튼 만들어"
  - BettingApp: "👀 결과 보기" + "💰 장부 돌아가기" 버튼 추가
  - Worker /bat: "← 돌아가기" → "← 장부로 돌아가기" (명확성)
  - 모두 jot.blogreet.com으로 연결

### 3. ❌ bat.blogreet.com 배포 (별도 도메인)
- **요청**: "https://bat.seastar.work/을 차용한 페이지를 https://bat.blogreet.com/으로 연동해"
- **현재 상태**: jot.blogreet.com/bat만 배포됨
- **필요한 작업**:
  1. bat.blogreet.com을 Cloudflare에 등록
  2. 같은 worker 코드를 bat.blogreet.com으로도 라우팅
  3. wrangler.toml에 routes 추가 또는 Pages 대시보드 설정

---

## 완료 (✅)

### ✅ 1. /bat에 로그인 게이트 + 배팅 타이틀 반영
- **구현**: 
  - ✅ App.tsx: 로그인 시 `jot_user` 쿠키 저장 (max-age=86400)
  - ✅ App.tsx: 로그아웃 시 쿠키 삭제
  - ✅ Worker: 요청 쿠키에서 `jot_user` 확인
  - ✅ 비로그인: `jot.blogreet.com/?from=bat&next=%2Fbat`로 302 리다이렉트
  - ✅ Login Screen: from=bat 파라미터로 배팅 모드 감지
  - ✅ Login Screen Title: 배팅 모드 시 "사이좋계 월드컵 이벤트" + "한국 vs 남아공 ⚽ 쿼터별 골 예측 게임"
  - ✅ 로그인 후: handleLogin에서 isBattingMode인 경우 /bat으로 자동 리다이렉트
  - ✅ /bat: 사용자명 자동 입력 (decodeURIComponent)
  - ✅ /bat: "← 돌아가기" 버튼: jot.blogreet.com으로 링크
- **검증**: curl로 확인됨
  - 비로그인 요청 → `HTTP 302 Location: https://jot.blogreet.com/?from=bat&next=%2Fbat`
  - 로그인 요청 (쿠키 포함) → 배팅 게임 표시, value="이혜경" 자동 입력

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
- /bat: "← 돌아가기" (jot.blogreet.com으로): ✅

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

