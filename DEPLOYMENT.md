# Cloudflare 배포 및 테스트 자동화 스킬

JOT 프로젝트의 Cloudflare Pages 배포와 테스트를 자동으로 수행하는 스크립트입니다.

---

## 📋 스크립트 목록

| 스크립트 | 설명 | 사용법 |
|---------|--------|--------|
| `scripts/cloudflare-deploy.sh` | 빌드 → Git 커밋 → GitHub Actions 푸쉬 → 배포 대기 | `npm run deploy` |
| `scripts/test-deployment.sh` | 배포된 사이트 접속 테스트 | `npm run test` |

---

## 🚀 배포 자동화 (cloudflare-deploy.sh)

### 기능
1. **자동 빌드**: `npm run build` 실행
2. **Git 상태 확인**: 변경사항 유무 체크
3. **자동 커밋**: 커밋 메시지 작성 및 커밋
4. **자동 푸쉬**: GitHub에 푸쉬
5. **배포 대기**: GitHub Actions 배포 실행 대기 (최대 30초)
6. **배포 확인**: GitHub Actions 완료 상태 확인

### 사용법

```bash
# 방법 1: 전체 배포 파이프라인 실행
npm run deploy

# 방법 2: 단계별 실행
# 빌드만
npm run build

# Git 상태 확인 후 커밋/푸쉬
bash scripts/cloudflare-deploy.sh
```

### 파일 구조

```
scripts/
├── cloudflare-deploy.sh      # 배포 자동화 스크립트
└── test-deployment.sh         # 배포 후 테스트 스크립트
```

---

## 🧪 배포 테스트 (test-deployment.sh)

### 기능
1. **사이트 접속 테스트**: HTTPS 200 상태 확인
2. **로드 시간 테스트**: 응답 시간 < 3초 여부 확인
3. **AI 채팅 API 테스트**: `/api/chat` 엔드포인트 테스트
4. **공지사항 API 테스트**: `/api/notices` 엔드포인트 테스트
5. **투표 API 테스트**: `/api/votes` 엔드포인트 테스트
6. **종합 리포트**: 테스트 결과 요약

### 사용법

```bash
# 배포 후 테스트 실행
npm run test
```

### 테스트 항목

| 항목 | 엔드포인트 | 기준 |
|------|----------|--------|
| 사이트 접속 | `GET /` | HTTP 200 OK |
| 로드 시간 | 응답 < 3초 | 양호 |
| AI 채팅 API | `POST /api/chat` | 200 + 에러 없음 |
| 공지사항 API | `GET /api/notices` | 200 + 에러 없음 |
| 투표 API | `GET /api/votes` | 200 + 에러 없음 |

### 결과 리턴 코드

```bash
# 성공 (모든 테스트 통과)
exit 0

# 실패 (하나라도 실패)
exit 1
```

---

## ⚙️ 주의사항

### 배포 관련
- **GitHub Actions 사용**: 이 스크립트는 GitHub Actions를 통해 배포합니다.
  - Cloudflare API 토큰을 직접 사용자에게 요구하지 마십시오.
  - 대신 GitHub의 `CLOUDFLARE_API_TOKEN` 시크릿 비밀을 사용합니다.
- **배포 시간**: GitHub Actions 실행 후 약 2-3분 소요됩니다.

### 테스트 관련
- **테스트 순서**: 배포 완료 후에만 테스트를 수행해야 합니다.
- **API 키 관리**: Cloudflare Secrets에 등록된 키를 사용합니다.
  - `GROQ_API_KEY`, `PERPLEXITY_API_KEY` 등 이미 등록됨.
- **네트워크 문제**: 배포된 사이트가 아직 접근되지 않을 수 있습니다.
  - DNS 전파, CDN 캐시 등으로 인해 최대 5분 대기합니다.

---

## 📞 사용 가이드

### 로컬 개발
```bash
# 개발 서버 실행
npm run dev

# 빌드 테스트
npm run build
```

### CI/CD 파이프라인
```
.github/workflows/deploy.yml
├── Checkout 코드
├── Node.js 설치
├── 의존성 설치
├── 빌드
└── Cloudflare Pages로 배포
```

---

## 🔗 관련 링크

- **Cloudflare 대시보드**: https://dash.cloudflare.com/65a3e734c27681a2734f87c0c5721ccb/pages/view/jot
- **배포된 사이트**: https://jot.blogreet.com
- **GitHub Actions**: https://github.com/YOUR_USERNAME/jot/actions/workflows/deploy.yml

---

## 📝 업데이트 로그

### 2026-02-20
- 배포 자동화 스크립트 추가
- 배포 후 테스트 자동화 스크립트 추가
- 사용 설명서(DEPLOYMENT.md) 생성

---

## 💡 팁

1. **배포 전 확인사항**:
   - Git 상태가 깨끗하지 않은지 확인하세요.
   - `.env.local` 파일의 API 키 정보가 필요한 경우 로컬 테스트 확인하세요.

2. **배포 후**:
   - 배포 완료 후 `npm run test`로 테스트를 실행하세요.
   - 테스트 실패 시 Cloudflare 대시보드에서 배포 로그를 확인하세요.

3. **자동화 장점**:
   - 별도의 Git 커밋 메시지 작성을 자동으로 수행합니다.
   - GitHub Actions를 통해 배포하므로 로컬 환경에서 Cloudflare API 토큰이 필요하지 않습니다.

4. **문제 해결**:
   - 배포 실패 시 스크립트가 에러 메시지를 출력하고 종료합니다.
   - 테스트 실패 시 각 실패 원인을 명확히 표시합니다.
---

## 💡 팁
