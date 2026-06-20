# 배팅 게임 - 다음 경기 업데이트 가이드

## 📋 현재 구조
- **팝업**: 작은 메뉴 버튼 → 팝업 열기 → 임시 구현
- **메인 메뉴**: 배팅 제거 (임시 기능)
- **관리자**: 경기 결과 입력 + 순위 자동 계산
- **사용자**: 예측 제출 + 실시간 순위 조회

---

## 🎯 다음 경기로 업데이트하는 방법

### 1️⃣ 경기 정보 변경 (constants.ts)

```typescript
// E:\code-project\jot\constants.ts

export const BATTING_MATCHES = [
  {
    id: 1,
    team1: '한국',        // 팀 이름 변경
    team2: '일본',        // 상대팀 변경
    date: '2026-06-30',   // 경기 날짜 (YYYY-MM-DD)
    time: '20:00',        // 경기 시간
    stage: '8강',         // 토너먼트 단계
  }
];
```

### 2️⃣ 상금 변경 (필요시)
```typescript
export const BATTING_PRIZES = {
  '1등': '5만원 배달의민족 상품권',
  '2등': '1만원 스벅 상품권',
  '3등': '5천원 스벅 상품권',
};
```

### 3️⃣ 관리자가 할 일

#### ✅ 경기 시작 전
- 경기 정보 업데이트 완료 확인
- 유저들이 예측 제출 대기

#### ✅ 경기 끝난 후
1. BettingApp → "관리 탭" 들어가기
2. 쿼터별 골 입력 (1쿼터, 2쿼터, 3쿼터, 4쿼터, 연장)
3. 선제골 팀 선택 (한국 / 일본)
4. "결과 저장" 클릭
5. → 자동으로 순위 계산됨

#### ✅ 다음 경기 준비
- constants.ts에서 팀/날짜 변경
- 모든 예측 초기화 (optional: 관리자만 가능)
- Build + Deploy

---

## 🏗️ 기술 구조 (개발자용)

### 데이터 흐름
```
사용자 예측 (name, k[], m[], first, pw)
    ↓
D1 DB: batting_predictions 테이블
    ↓
[관리자 결과 입력]
    ↓
D1 DB: batting_result 테이블
    ↓
순위 계산 (오차 합산 + 선제골 + 동점처리)
    ↓
리더보드 실시간 업데이트
```

### API 엔드포인트
- **GET /api/batting** → 예측 목록 조회
- **POST /api/batting** → 예측 제출/수정 (4자리 비밀번호 필요)
- **POST /api/batting/result** → 경기 결과 입력 (관리자)
- **GET /api/batting/rank** → 순위 계산 + 조회

### 파일 구조
```
components/
├── BettingApp.tsx         ← 메인 배팅 앱 (3 탭: 예측/결과/관리)
├── BattingModal.tsx       ← 팝업 래퍼
└── BattingPanel.tsx       ← 예측 UI

functions/api/
├── batting.ts             ← GET/POST 예측 처리
├── batting/
│   ├── result.ts          ← 경기 결과 입력
│   └── rank.ts            ← 순위 계산

constants.ts              ← BATTING_MATCHES 정의
types.ts                  ← QuarterPrediction, RankEntry 타입
```

---

## ⚠️ 주의사항

### 1️⃣ 경기 결과 한 번만 저장 가능
- 한 번 저장되면 덮어쓰기만 가능
- 수정할 때는 "결과 저장" 다시 클릭

### 2️⃣ 선제골 논리
```
- 둘 다 선제골 예측을 했으면 ✅ 1점 감점
- 한쪽만 예측했거나 틀리면 ❌ 1점 가산
- 아무도 예측 안 했으면 영향 없음
```

### 3️⃣ 순위 우선순위
1. **기본 오차가 낮을수록 1등** (구간별 |차이| 합)
2. 기본 오차 같으면: **전반·후반 정확도** (몇 개 맞혔는지)
3. 그것도 같으면: **전체 점수 정확도**

---

## 📅 다음 경기 일정 (2026 World Cup)
- 한국 vs 멕시코 → 2026-06-25 (조별 리그)
- 8강, 4강, 결승 → 경기 끝난 후 동적으로 업데이트

---

## 🚀 배포 체크리스트

```
☐ constants.ts BATTING_MATCHES 수정
☐ 로컬 테스트 (npm run dev)
☐ 빌드 (npm run build)
☐ 배포 (npm run deploy)
☐ 라이브 확인 (jot.blogreet.com/bat)
☐ 관리자 결과 입력 테스트
☐ 순위 계산 테스트
```

---

## 💬 예상 Q&A

**Q: 예측 초기화는?**  
A: DB 직접 수정 필요 (미구현). 필요시 Cloudflare D1 대시보드에서 `DELETE FROM batting_predictions`

**Q: 여러 경기 동시 진행?**  
A: 현재는 1경기만 지원. 다중 경기는 `match_id` 추가 필요

**Q: 팝업 기능 확장?**  
A: `App.tsx`의 `showBattingModal` 상태를 통해 관리. 필요시 메뉴에 추가 가능

