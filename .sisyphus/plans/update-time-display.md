# 업데이트 시간 표시 추가

## TL;DR

> **Quick Summary**: 메인 화면에 업데이트 시간을 초 단위로 표시하는 기능 추가
>
> **Deliverables**:
> - `vite.config.ts`: 빌드 타임스탬프에 초 단위 추가
> - `App.tsx`: 빌드 시간 상태 및 메인 화면 하단 표시
>
> **Estimated Effort**: Simple
> **Parallel Execution**: NO - sequential
> **Critical Path**: vite.config.ts → App.tsx

---

## Context

### Original Request
사용자가 메인 화면에 업데이트 시간을 초 단위로 기록하고 싶다고 요청

### Interview Summary
**Key Discussions**:
- 실제 사이트 버전 확인: `2026.02.13.0412` (최신)
- 로컬 버전과 동일하여 배포 필요 없음
- 업데이트 시간 표시 위치: 메인 화면(HomeGrid)

**Research Findings**:
- 현재 빌드 타임스탬프: 분 단위까지만 표시 (초 단위 미포함)
- HomeGrid.tsx: 홈 화면 메인 컴포넌트
- vite.config.ts: 빌드 시간 KST 기반으로 생성

---

## Work Objectives

### Core Objective
메인 화면(홈 화면) 하단에 업데이트 시간을 초 단위로 표시

### Concrete Deliverables
- `vite.config.ts` 수정: 빌드 타임스탬프에 초 단위 추가
- `App.tsx` 수정: BUILD_TIME 상수 추가 및 메인 화면에 표시

### Definition of Done
- [ ] 빌드 후 메인 화면에 "업데이트: 26.02.13 04:12:00" 형식으로 표시
- [ ] 로컬 개발 서버(`npm run dev`)에서 표시 확인

### Must Have
- 초 단위까지 표시 (26.02.13 04:12:00)
- 메인 화면(홈 탭) 하단에 표시
- KST 시간대 사용

### Must NOT Have (Guardrails)
- 다른 탭에는 표시하지 않음
- 복잡한 UI 추가하지 않음 (단순 텍스트)
- 기존 레이아웃 변경하지 않음

---

## Execution Strategy

### Sequential Execution

```
Step 1: vite.config.ts 수정
  - 빌드 타임스탬프에 초 단위 추가
  - BUILD_TIME 상수 생성

Step 2: App.tsx 수정
  - BUILD_TIME 상수 추가
  - HomeGrid 하단에 업데이트 시간 표시

Critical Path: Step 1 → Step 2
```

---

## TODOs

- [ ] 1. 빌드 타임스탬프에 초 단위 추가

  **What to do**:
  - `vite.config.ts`의 `buildTimestamp` 생성 로직에 초 단위 추가
  - `BUILD_TIME` 상수도 추가하여 전체 시간 형식 저장

  **Must NOT do**:
  - 시간대 변경 (KST 유지)
  - 버전 번호 형식 변경

  **Recommended Agent Profile**:
  > Select category + skills based on task domain. Justify each choice.
  - **Category**: `quick`
    - Reason: 간단한 설정 수정 작업
  - **Skills**: []
    - 기술 스킬 불필요

  **Parallelization**:
  - **Can Run In Parallel**: NO
  - **Parallel Group**: Sequential
  - **Blocks**: Task 2
  - **Blocked By**: None

  **References** (CRITICAL - Be Exhaustive):

  **Pattern References** (existing code to follow):
  - `vite.config.ts:7-9` - 현재 빌드 타임스탬프 생성 로직

  **API/Type References** (contracts to implement against):
  - 없음

  **Test References** (testing patterns to follow):
  - 없음

  **Documentation References** (specs and requirements):
  - 사용자 요청: 초 단위로 기록

  **External References** (libraries and frameworks):
  - Vite define API: 전역 상수 정의

  **WHY Each Reference Matters** (explain the relevance):
  - `vite.config.ts:7-9`: 현재 분 단위까지만 생성하므로, 이를 참조하여 초 단위를 추가

  **Acceptance Criteria**:

  > **AGENT-EXECUTABLE VERIFICATION ONLY** — No human action permitted.
  > Every criterion MUST be verifiable by running a command or using a tool.

  **Agent-Executed QA Scenarios (MANDATORY — per-scenario, ultra-detailed):**

  ```
  Scenario: 빌드 후 BUILD_TIME 상수가 생성됨
    Tool: Bash (grep)
    Preconditions: npm run build 완료
    Steps:
      1. grep -r "BUILD_TIME" dist/assets/*.js | head -1
      2. Assert: "26.02.13" 포함 (년월일)
      3. Assert: ":" 포함 (시:분:초 형식)
    Expected Result: BUILD_TIME 상수가 초 단위까지 포함된 형식으로 생성됨
    Evidence: grep 출력 결과

  Scenario: 빌드 타임스탬프에 초 단위 포함
    Tool: Bash (grep)
    Preconditions: npm run build 완료
    Steps:
      1. grep -o "__BUILD_TIMESTAMP__" dist/assets/*.js
      2. Assert: 출력됨
      3. grep -E "[0-9]{2}:[0-9]{2}:[0-9]{2}" dist/assets/*.js | head -1
      4. Assert: 시:분:초 형식으로 존재
    Expected Result: 빌드 타임스탬프에 초 단위 포함
    Evidence: grep 출력 결과
  ```

  **Evidence to Capture**:
  - [ ] grep 출력 결과

  **Commit**: NO
  - 다음 작업과 그룹으로 커밋

---

- [ ] 2. App.tsx에 빌드 시간 표시 추가

  **What to do**:
  - `App.tsx`에 `BUILD_TIME` 상수 추가
  - HomeGrid 컴포넌트 하단에 업데이트 시간 표시 컴포넌트 추가
  - 표시 형식: "업데이트: 26.02.13 04:12:00"

  **Must NOT do**:
  - 다른 탭에 표시
  - 복잡한 스타일 추가
  - 기존 레이아웃 변경

  **Recommended Agent Profile**:
  > Select category + skills based on task domain. Justify each choice.
  - **Category**: `quick`
    - Reason: 간단한 UI 추가 작업
  - **Skills**: []
    - 기술 스킬 불필요

  **Parallelization**:
  - **Can Run In Parallel**: NO
  - **Parallel Group**: Sequential
  - **Blocks**: None
  - **Blocked By**: Task 1

  **References** (CRITICAL - Be Exhaustive):

  **Pattern References** (existing code to follow):
  - `App.tsx:19` - BUILD_VERSION 상수 선언 패턴
  - `App.tsx:708-748` - 헤더 레이아웃
  - `components/HomeGrid.tsx` - 홈 화면 컴포넌트

  **API/Type References** (contracts to implement against):
  - 없음

  **Test References** (testing patterns to follow):
  - 없음

  **Documentation References** (specs and requirements):
  - 사용자 요청: 메인 화면에 업데이트 시간 초 단위 기록

  **External References** (libraries and frameworks):
  - 없음

  **WHY Each Reference Matters** (explain the relevance):
  - `App.tsx:19`: BUILD_VERSION 상수 패턴을 참조하여 BUILD_TIME 상수 추가
  - `App.tsx:708-748`: 헤더 레이아웃을 참조하여 메인 화면 구조 이해
  - `HomeGrid.tsx`: 홈 화면 하단에 표시할 위치 확인

  **Acceptance Criteria**:

  > **AGENT-EXECUTABLE VERIFICATION ONLY** — No human action permitted.
  > Every criterion MUST be verifiable by running a command or using a tool.

  **Agent-Executed QA Scenarios (MANDATORY — per-scenario, ultra-detailed):**

  ```
  Scenario: 메인 화면(홈 탭)에 업데이트 시간 표시됨
    Tool: Bash (npm run dev + curl)
    Preconditions: npm run dev 실행 중
    Steps:
      1. curl -s http://localhost:3000 > /tmp/jot_home.html
      2. grep -o "업데이트:.*[0-9]{2}:[0-9]{2}:[0-9]{2}" /tmp/jot_home.html
      3. Assert: 출력됨 (예: "업데이트: 26.02.13 04:12:00")
      4. Assert: 시간 형식이 YYYY.MM.DD HH:MM:SS
    Expected Result: 메인 화면 하단에 업데이트 시간이 초 단위로 표시됨
    Evidence: /tmp/jot_home.html

  Scenario: 다른 탭에는 업데이트 시간이 표시되지 않음
    Tool: Bash (npm run dev + curl)
    Preconditions: npm run dev 실행 중
    Steps:
      1. curl -s "http://localhost:3000?tab=ledger" > /tmp/jot_ledger.html
      2. grep -c "업데이트:" /tmp/jot_ledger.html
      3. Assert: 0 (표시되지 않음)
    Expected Result: 다른 탭에는 업데이트 시간이 표시되지 않음
    Evidence: grep 결과
  ```

  **Evidence to Capture**:
  - [ ] 스크린샷: .sisyphus/evidence/task-2-home-update-time.png
  - [ ] HTML 파일: /tmp/jot_home.html

  **Commit**: YES
  - Message: `feat: 메인 화면에 업데이트 시간 초 단위 표시 추가`
  - Files: `vite.config.ts`, `App.tsx`
  - Pre-commit: `npm run build`

---

## Commit Strategy

| After Task | Message | Files | Verification |
|------------|---------|-------|--------------|
| 2 | `feat: 메인 화면에 업데이트 시간 초 단위 표시 추가` | vite.config.ts, App.tsx | npm run build |

---

## Success Criteria

### Verification Commands
```bash
npm run dev  # Expected: 개발 서버 실행
# 브라우저 접속: http://localhost:3000
# Expected: 메인 화면 하단에 "업데이트: 26.02.13 04:12:00" 표시
```

### Final Checklist
- [ ] 빌드 타임스탬프에 초 단위 추가됨
- [ ] 메인 화면(홈 탭)에 업데이트 시간 표시됨
- [ ] 다른 탭에는 표시되지 않음
- [ ] 형식: "업데이트: 26.02.13 04:12:00"
