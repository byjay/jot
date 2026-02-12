# 관리자 기능 강화 및 봉구 아이콘 추가

## TL;DR

> **Quick Summary**: 김봉정에게 투표 및 모든 등록글 삭제 기능 추가, 메인 화면에 봉구 아이콘 배치
>
> **Deliverables**:
> - AdminPanel.tsx: 전체 삭제 기능 추가 (공지/투표 일괄 삭제)
> - HomeGrid.tsx: community 메뉴 옆에 봉구 아이콘 추가
>
> **Estimated Effort**: Short
> **Parallel Execution**: YES - 2개 작업 병렬 가능
> **Critical Path**: 없음 (독립적 작업)

---

## Context

### Original Request
1. 김봉정은 투표나 등록된 모든글을 삭제 가능하게 하고
2. bong-ai 아이콘은 f:\genmini\jot\dist\dad_dancing.png으로 반영해서 하단의 메뉴 소통 옆에 반영해줘

### Interview Summary
**Key Discussions**:
- dad_dancing.png 파일 확인: dist 폴더에 존재
- 현재 삭제 권한: 공지사항, 일정, 투표 개별 삭제 가능
- 전체 삭제 기능 미구현
- HomeGrid community 메뉴 위치: "생활 편의" 섹션

**Research Findings**:
- AdminPanel.tsx: handleDeleteNotice, handleDeleteEvent, handleDeleteVote 함수 존재 (개별 삭제)
- API 엔드포인트: notices, events, votes DELETE 메서드 지원
- dad_dancing.png 경로: /dad_dancing.png (public/dist에서 접근 가능)
- HomeGrid.tsx: community 메뉴가 subApps 배열에 존재 (ID: 'vote', label: '투표하기')

---

## Work Objectives

### Core Objective
김봉정이 투표 및 모든 등록글을 삭제 가능하도록 기능 강화, 메인 화면에 봉구 아이콘 표시

### Concrete Deliverables
- AdminPanel.tsx: 공지사항/투표 전체 삭제 버튼 추가
- HomeGrid.tsx: community 메뉴 옆에 봉구 아이콘 배치

### Definition of Done
- [ ] 김봉정이 공지사항 전체 삭제 가능
- [ ] 김봉정이 투표 전체 삭제 가능
- [ ] 메인 화면(홈)의 community 메뉴 옆에 봉구 아이콘 표시
- [ ] 봉구 아이콘 클릭 시 AI 채팅 모달 열림

### Must Have
- 삭제 확인 대화상자 (confirm)
- 삭제 후 데이터 갱신
- 봉구 아이콘: /dad_dancing.png 사용

### Must NOT Have (Guardrails)
- 일반 사용자에게 삭제 권한 부여하지 않음
- 일정 전체 삭제 (요청 없음)
- 복잡한 UI 추가하지 않음 (간단한 버튼과 아이콘)

---

## Execution Strategy

### Parallel Execution Waves

```
Wave 1 (Start Immediately):
├── Task 1: AdminPanel에 전체 삭제 기능 추가
└── Task 2: HomeGrid에 봉구 아이콘 추가

Parallel Speedup: ~50% faster than sequential
```

### Dependency Matrix

| Task | Depends On | Blocks | Can Parallelize With |
|------|------------|--------|---------------------|
| 1 | None | None | 2 |
| 2 | None | None | 1 |

### Agent Dispatch Summary

| Wave | Tasks | Recommended Agents |
|------|-------|-------------------|
| 1 | 1, 2 | task(category="quick", load_skills=[], run_in_background=false) for each task (parallel) |

---

## TODOs

- [ ] 1. AdminPanel에 공지/투표 전체 삭제 기능 추가

  **What to do**:
  - AdminPanel의 "관리" 탭에서 공지사항 전체 삭제 버튼 추가
  - AdminPanel의 "관리" 탭에서 투표 전체 삭제 버튼 추가
  - 각 전체 삭제 함수 구현 (handleDeleteAllNotices, handleDeleteAllVotes)
  - 삭제 시 confirm 대화상자 표시
  - 삭제 후 fetchManageData() 호출로 데이터 갱신

  **Must NOT do**:
  - 일정 전체 삭제 (요청 없음)
  - 일반 사용자에게 삭제 권한 노출
  - API 엔드포인트 수정 (기존 DELETE 활용)

  **Recommended Agent Profile**:
  > Select category + skills based on task domain. Justify each choice.
  - **Category**: `quick`
    - Reason: 간단한 버튼 추가 및 함수 구현
  - **Skills**: []
    - 기술 스킬 불필요

  **Parallelization**:
  - **Can Run In Parallel**: YES
  - **Parallel Group**: Wave 1 (with Task 2)
  - **Blocks**: None
  - **Blocked By**: None

  **References** (CRITICAL - Be Exhaustive):

  **Pattern References** (existing code to follow):
  - `components/AdminPanel.tsx:98-147` - 개별 삭제 함수 패턴 (handleDeleteNotice, handleDeleteVote)
  - `components/AdminPanel.tsx:98-113` - 공지사항 삭제 패턴 (fetch + confirm + alert + refresh)
  - `components/AdminPanel.tsx:132-147` - 투표 삭제 패턴 (admin 파라미터 포함)

  **API/Type References** (contracts to implement against):
  - `functions/api/notices.ts` - DELETE endpoint 구현 확인
  - `functions/api/votes.ts` - DELETE endpoint with admin parameter 확인

  **Test References** (testing patterns to follow):
  - 없음

  **Documentation References** (specs and requirements):
  - 사용자 요청: 투표나 등록된 모든글을 삭제 가능하게

  **External References** (libraries and frameworks):
  - 없음

  **WHY Each Reference Matters** (explain the relevance):
  - `AdminPanel.tsx:98-147`: 개별 삭제 함수 패턴을 참조하여 전체 삭제 함수 구현
  - `api/notices.ts, votes.ts`: 기존 DELETE 엔드포인트를 반복 호출하여 전체 삭제 구현

  **Acceptance Criteria**:

  > **AGENT-EXECUTABLE VERIFICATION ONLY** — No human action permitted.
  > Every criterion MUST be verifiable by running a command or using a tool.

  **Agent-Executed QA Scenarios (MANDATORY — per-scenario, ultra-detailed):**

  ```
  Scenario: 관리자 로그인 후 공지사항 전체 삭제 가능
    Tool: Playwright (playwright skill)
    Preconditions: Dev server running on localhost:3000, 관리자 계정으로 로그인, 공지사항 2개 이상 존재
    Steps:
      1. Navigate to: http://localhost:3000
      2. Login as admin with password
      3. Click "관리자" tab
      4. Click "데이터 관리" view mode
      5. Click "공지사항" manage tab
      6. Click "전체 삭제" button
      7. Wait for: confirm dialog visible (timeout: 3s)
      8. Click "확인" on confirm dialog
      9. Wait for: "삭제되었습니다." alert (timeout: 5s)
      10. Assert: 공지사항 목록이 비어있음
      11. Screenshot: .sisyphus/evidence/task-1-delete-all-notices.png
    Expected Result: 모든 공지사항 삭제됨, 목록 비어있음
    Evidence: .sisyphus/evidence/task-1-delete-all-notices.png

  Scenario: 관리자 로그인 후 투표 전체 삭제 가능
    Tool: Playwright (playwright skill)
    Preconditions: Dev server running, 관리자 로그인, 투표 2개 이상 존재
    Steps:
      1. Navigate to: http://localhost:3000
      2. Login as admin with password
      3. Click "관리자" tab
      4. Click "데이터 관리" view mode
      5. Click "투표" manage tab
      6. Click "전체 삭제" button
      7. Wait for: confirm dialog visible (timeout: 3s)
      8. Click "확인" on confirm dialog
      9. Wait for: "삭제되었습니다." alert (timeout: 5s)
      10. Assert: 투표 목록이 비어있음
      11. Screenshot: .sisyphus/evidence/task-1-delete-all-votes.png
    Expected Result: 모든 투표 삭제됨, 목록 비어있음
    Evidence: .sisyphus/evidence/task-1-delete-all-votes.png

  Scenario: 일반 사용자에게는 전체 삭제 버튼이 표시되지 않음
    Tool: Playwright (playwright skill)
    Preconditions: Dev server running, 일반 사용자로 로그인
    Steps:
      1. Navigate to: http://localhost:3000
      2. Login as regular user (not admin)
      3. Click "장부 보기" or "통계 분석" tab
      4. Assert: "관리자" tab이 표시되지 않음
      5. Screenshot: .sisyphus/evidence/task-1-no-admin-access.png
    Expected Result: 일반 사용자에게 관리자 기능 노출 안됨
    Evidence: .sisyphus/evidence/task-1-no-admin-access.png
  ```

  **Evidence to Capture**:
  - [ ] Screenshots in .sisyphus/evidence/ for all scenarios

  **Commit**: YES
  - Message: `feat: 김봉정에게 공지/투표 전체 삭제 기능 추가`
  - Files: `components/AdminPanel.tsx`
  - Pre-commit: `npm run build`

---

- [ ] 2. HomeGrid community 메뉴 옆에 봉구 아이콘 추가

  **What to do**:
  - HomeGrid의 subApps 배열에서 community 메뉴 찾기
  - community 메뉴 버튼 옆에 봉구 아이콘(img) 추가
  - 아이콘 경로: /dad_dancing.png
  - 아이콘 클릭 시 AI 채팅 모달 열림 (onStartAI 호출)
  - 아이콘 스타일: 원형, 배경 색상 (indigo-50), 그림자

  **Must NOT do**:
  - 기존 community 메뉴 레이아웃 변경
  - 아이콘 위치 변경 (항상 오른쪽)
  - 다른 메뉴에 아이콘 추가

  **Recommended Agent Profile**:
  > Select category + skills based on task domain. Justify each choice.
  - **Category**: `visual-engineering`
    - Reason: UI 컴포넌트 수정 및 아이콘 배치
  - **Skills**: [`frontend-ui-ux`]
    - `frontend-ui-ux`: UI/UX 디자인 및 배치 최적화

  **Parallelization**:
  - **Can Run In Parallel**: YES
  - **Parallel Group**: Wave 1 (with Task 1)
  - **Blocks**: None
  - **Blocked By**: None

  **References** (CRITICAL - Be Exhaustive):

  **Pattern References** (existing code to follow):
  - `components/HomeGrid.tsx:52-60` - subApps 배열 (community 메뉴 포함)
  - `components/HomeGrid.tsx:58` - 봉구와 대화 아이콘 패턴 (AI 메뉴 아이콘)
  - `App.tsx:971` - dad_dancing.png 사용 패턴 (채팅 모달 헤더)

  **API/Type References** (contracts to implement against):
  - 없음

  **Test References** (testing patterns to follow):
  - 없음

  **Documentation References** (specs and requirements):
  - 사용자 요청: 하단의 메뉴 소통 옆에 봉구 아이콘 반영
  - 아이콘 경로: f:\genmini\jot\dist\dad_dancing.png

  **External References** (libraries and frameworks):
  - 없음

  **WHY Each Reference Matters** (explain the relevance):
  - `HomeGrid.tsx:52-60`: subApps 배열을 참조하여 community 메뉴의 레이아웃 이해
  - `HomeGrid.tsx:58`: 기존 봉구 아이콘 스타일을 참조하여 새 아이콘 배치
  - `App.tsx:971`: dad_dancing.png 사용 방법 확인 (이미지 경로)

  **Acceptance Criteria**:

  > **AGENT-EXECUTABLE VERIFICATION ONLY** — No human action permitted.
  > Every criterion MUST be verifiable by running a command or using a tool.

  **Agent-Executed QA Scenarios (MANDATORY — per-scenario, ultra-detailed):**

  ```
  Scenario: 메인 화면 community 메뉴 옆에 봉구 아이콘 표시됨
    Tool: Playwright (playwright skill)
    Preconditions: Dev server running on localhost:3000
    Steps:
      1. Navigate to: http://localhost:3000
      2. Wait for: Home 화면 로드 (timeout: 3s)
      3. Scroll to: "생활 편의" section
      4. Assert: "투표하기" 버튼 표시됨
      5. Assert: "투표하기" 버튼 오른쪽에 봉구 아이콘 표시됨
      6. Assert: 아이콘 이미지가 /dad_dancing.png 로드됨
      7. Screenshot: .sisyphus/evidence/task-2-bong-icon-community.png
    Expected Result: community 메뉴 옆에 봉구 아이콘 표시됨
    Evidence: .sisyphus/evidence/task-2-bong-icon-community.png

  Scenario: 봉구 아이콘 클릭 시 AI 채팅 모달 열림
    Tool: Playwright (playwright skill)
    Preconditions: Dev server running, Home 화면 로드됨
    Steps:
      1. Navigate to: http://localhost:3000
      2. Click: 봉구 아이콘 (community 메뉴 옆)
      3. Wait for: AI 채팅 모달 visible (timeout: 3s)
      4. Assert: 채팅 모달 헤더에 봉구 아이콘 표시됨
      5. Assert: 채팅 입력창 표시됨
      6. Screenshot: .sisyphus/evidence/task-2-bong-icon-chat-modal.png
    Expected Result: 봉구 아이콘 클릭 시 AI 채팅 모달 열림
    Evidence: .sisyphus/evidence/task-2-bong-icon-chat-modal.png

  Scenario: 봉구 아이콘이 다른 메뉴에 영향주지 않음
    Tool: Playwright (playwright skill)
    Preconditions: Dev server running
    Steps:
      1. Navigate to: http://localhost:3000
      2. Assert: "이벤트", "정산", "청구" 메뉴 옆에는 아이콘이 없음
      3. Assert: "투표하기" 메뉴 옆에만 봉구 아이콘 있음
      4. Screenshot: .sisyphus/evidence/task-2-only-community-icon.png
    Expected Result: community 메뉴 옆에만 봉구 아이콘 표시됨
    Evidence: .sisyphus/evidence/task-2-only-community-icon.png
  ```

  **Evidence to Capture**:
  - [ ] Screenshots in .sisyphus/evidence/ for all scenarios

  **Commit**: YES
  - Message: `feat: community 메뉴 옆에 봉구 아이콘 추가`
  - Files: `components/HomeGrid.tsx`
  - Pre-commit: `npm run build`

---

## Commit Strategy

| After Task | Message | Files | Verification |
|------------|---------|-------|--------------|
| 1, 2 (together) | `feat: 김봉정 삭제 권한 강화 및 봉구 아이콘 추가` | components/AdminPanel.tsx, components/HomeGrid.tsx | npm run build |

---

## Success Criteria

### Verification Commands
```bash
npm run dev  # Expected: 개발 서버 실행
# 관리자 로그인 → 데이터 관리 → 전체 삭제 버튼 표시
# 홈 화면 → community 메뉴 옆에 봉구 아이콘 표시
```

### Final Checklist
- [ ] 김봉정이 공지사항 전체 삭제 가능
- [ ] 김봉정이 투표 전체 삭제 가능
- [ ] 메인 화면 community 메뉴 옆에 봉구 아이콘 표시
- [ ] 봉구 아이콘 클릭 시 AI 채팅 모달 열림
- [ ] 일반 사용자에게 삭제 기능 노출 안됨
