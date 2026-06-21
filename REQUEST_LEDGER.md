# 요청 원장 (REQUEST_LEDGER)

마스터 2026-06-21~22 요청사항 추적

## 미완료 (❌)

### ❌ 3. bat.blogreet.com 배포 (별도 도메인)
- **요청**: "https://bat.seastar.work/을 차용한 페이지를 https://bat.blogreet.com/으로 연동해"
- **현재 상태**: jot.blogreet.com/bat만 배포됨
- **필요한 작업**:
  1. bat.blogreet.com을 Cloudflare에 등록
  2. 같은 worker 코드를 bat.blogreet.com으로도 라우팅
  3. wrangler.toml에 routes 추가 또는 Pages 대시보드 설정

---

## 완료됨 (✅)

### ✅ 2026-06-22: UI 간소화 (최종)
- **요청**: "장부로 돌아가기만 반영해 예측만 전송하게 만들어서"
- **구현**:
  - ✅ 다른 버튼들 제거 (배팅 현황, 점수 산정 방식)
  - ✅ 네비게이션 링크 제거
  - ✅ 예측 입력 + 제출만 (간단 UI)
  - ✅ 장부로 돌아가기 링크 유지 (상단)
  - ✅ 선제골은 양팀 1점 이상일 때만 (이미 구현)

### ✅ 2026-06-22: 비밀번호 제거
- **요청**: "비밀번호 넣는건 없애버려"
- **구현**:
  - ✅ 제출 시 비밀번호 prompt 제거
  - ✅ 빈 문자열로 처리
  - ✅ 설명 문구 업데이트

### ✅ 2026-06-22: 점수 시스템 변경
- **요청**: "점수는 마이너스가 아니라 가산제노하고 높은사람이 이기는것으로해"
- **구현**: 
  - ✅ 마이너스 → 가산제 (높을수록 이김)
  - ✅ 정확한 쿼터당 10점, 보너스 포인트 추가
  - ✅ 정렬: 높은 점수 우선 (내림차순)
  - ✅ UI: "구간" → "점수", 점수 표시 방식 변경

### ✅ 2. 배팅 게임 UI 개선 (완료!)
- **✅ 요청 1**: "1등만 경품" 
  - grid-cols-3 → flex justify-center (중앙 정렬)
  - 카드 확대: text-2xl → text-5xl, w-48, p-5
  - 그라데이션 + 그림자 강화
  
- **✅ 요청 2**: "좋게 장부로 바로가기도 연결버튼 만들어"
  - BettingApp: "👀 결과 보기" + "💰 장부 돌아가기" 버튼 추가
  - Worker /bat: "← 돌아가기" → "← 장부로 돌아가기" (명확성)
  - 모두 jot.blogreet.com으로 연결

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
- /bat: "← 장부로 돌아가기" (jot.blogreet.com으로): ✅