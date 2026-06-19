# ⛔ DO NOT BUILD OR DEPLOY THIS FOLDER ⛔

**마지막 업데이트: 2026-05-05 (마스터 명령)**

## 사유

이 폴더(`E:\code-project\jot\hk2401-cable-app`)의 코드는
**hs.secms.tech (hk2401-cable Cloudflare Pages 프로젝트)의 실제 소스가 아님**.

### 검증된 사실
- 이 폴더 코드: HTML 단일 파일 + main.js (3,599 lines) + main.css 단일 파일
- 실제 운영 사이트: "SEcMS v6 통합 빌드" + Ribbon Menu + CSS 11개 모듈 + JS 12개 모듈
- 두 코드베이스는 **완전히 다른 프로젝트**

### 사고 이력 (2026-05-05)
1. 이 폴더에서 `npm run build && wrangler pages deploy` 실행
2. 로컬의 안 좋은 로그인 스타일이 hs.secms.tech 에 production 배포됨
3. 마스터가 두 번 롤백 요청
4. 결국 3af17281 의 정적 자산을 직접 다운로드 (`_rollback/`) 해서 17a06948 로 재배포

## 절대 금지

```bash
# ⛔ 절대 실행 금지
npm run build
npx wrangler pages deploy ...
```

## 진짜 hk2401-cable 코드 위치
**모름** — 마스터에게 확인 필요.
스크린샷/구조 분석 결과 다른 경로(예: `E:\code-project\hk2401-cable-v6` 등) 또는 secms 본 프로젝트의 sub-build 일 가능성.

## 안전 작업 흐름 (이 폴더에서 작업이 필요할 때)
1. `_rollback/` 디렉토리: 3af17281 의 정적 산출물 백업 (보존)
2. 새 변경은 **반드시 마스터 명시 승인** 후
3. 배포 전 `wrangler pages deployment list --project-name=hk2401-cable` 로 현재 production 확인
4. 작은 변경부터 → 미리보기 URL(`<hash>.hk2401-cable.pages.dev`)로 직접 검증 후
5. 그 후에야 production 승격
