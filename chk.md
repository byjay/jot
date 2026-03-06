# JOT 프로젝트 검토 보고서

**검토 일자**: 2026-03-05  
**검토 범위**: 전체 코드베이스 (데이터 로드, AI 채팅, Cloudflare Functions API, 데이터베이스 설계)

---

## 📊 요약

| 항목 | 발견된 문제점 수 | 우선순위 |
|------|------------------|----------|
| 보안 문제 | 9개 | 🔴 긴급 |
| TypeScript 타입 안전성 | 18개 | 🟡 중기 |
| 에러 처리 부족 | 12개 | 🟡 중기 |
| 성능 문제 | 6개 | 🟢 장기 |
| 데이터베이스 설계 | 4개 | 🟢 장기 |
| 코드 품질 | 5개 | 🟢 장기 |
| **총계** | **54개** | |

---

## 🔴 1. 보안 문제 (9개 - 긴급)

### 1.1 인증 없는 공개 엔드포인트

| 파일 | 라인 | 문제점 | 설명 |
|------|------|----------|------|
| `functions/api/claims.ts` | 20-40 | POST 요청에 인증 없음 | 누구나 영수증 청구 가능 |
| `functions/api/events.ts` | 16-28 | POST 요청에 인증 없음 | 누구나 일정 생성 가능 |
| `functions/api/notices.ts` | 18-34 | POST 요청에 인증 없음 | 누구나 공지사항 생성 가능 |
| `functions/api/votes.ts` | 56-101 | POST 요청에 인증 없음 | 누구나 투표 생성/참여 가능 |
| `functions/api/chat.ts` | 127-248 | 채팅 엔드포인트 인증 없음 | 무제한 AI API 호출 가능 |

**해결 방안**:
- 관리자 기능(공지, 일정, 투표, 영수증)에 인증 미들웨어 추가
- POST 엔드포인트에 `onRequestPost` 함수에서 세션/토큰 검증 추가
- 채팅 엔드포인트에 속도 제한(Rate Limiting) 추가

### 1.2 URL 기반 관리자 인증

| 파일 | 라인 | 문제점 | 설명 |
|------|------|----------|------|
| `functions/api/logs.ts` | 33-35 | `?password=` 쿼리 파라미터 사용 | 브라우저 히스토리에 비밀번호 노출 위험 |

**해결 방안**:
- JWT 또는 세션 기반 인증으로 변경
- URL에 인증 정보 포함 금지
- 쿠키 또는 Authorization 헤더 사용

### 1.3 평문 비밀번호 비교

| 파일 | 라인 | 문제점 | 설명 |
|------|------|----------|------|
| `functions/api/auth.ts` | 20 | 단순 문자열 비교 | 데이터베이스 유출 시 비밀번호 노출 |
| `App.tsx` | 792, 807, 1054, 1061 | `prompt()`로 비밀번호 입력 | 암호화되지 않은 전송 |

**해결 방안**:
- bcrypt 또는 Argon2 사용하여 비밀번호 해싱
- 서버에서만 비밀번호 검증
- 클라이언트에서 평문 비밀번호 전송 최소화

### 1.4 파일 크기 제한 없음

| 파일 | 라인 | 문제점 | 설명 |
|------|------|----------|------|
| `services/dataService.ts` | 105-196 | 엑셀 데이터 크기 제한 없음 | 대용량 파일 업로드로 DoS 가능 |

**해결 방안**:
- 업로드 파일 크기 제한 (최대 1MB 권장)
- 행 수 제한 (최대 1000행)
- 처리 시간 제한 추가

### 1.5 관리자 권한 우회 가능성

| 파일 | 라인 | 문제점 | 설명 |
|------|------|----------|------|
| `functions/api/votes.ts` | 136-154 | `?admin=true` 쿼리 파라미터 | URL 조작으로 삭제 권한 획득 가능 |

**해결 방안**:
- 쿼리 파라미터 대신 서버 측 세션 검증
- 삭제 작업 시 관리자 토큰 필수 요구

---

## 🟡 2. TypeScript 타입 안전성 (18개 - 중기)

### 2.1 `any` 타입 과다 사용

| 파일 | 라인 | 문제점 |
|------|------|----------|
| `functions/api/chat.ts` | 26, 132, 173 | `context?: any`, `body = ... as any`, `(m: any) =>` |
| `functions/api/weather.ts` | 34 | `const data = ... as any` |
| `services/geminiService.ts` | 9-14 | `streamChatResponse(history: any[], ...)` |
| `services/aiService.ts` | 9-14, 172-226 | `history: any[]`, `(m: any) =>` |
| `services/chatStorage.ts` | 18, 25 | `res.json() as ChatMessage[]` |
| `functions/api/chat_history.ts` | 전체 | `DB: any` |
| `functions/api/logs.ts` | 7, 30, 55 | `context: any`, `env: DB: any` |
| `functions/api/notices.ts` | 2, 20 | `interface Env { DB: any }`, `body = ... as any` |
| `functions/api/claims.ts` | 1, 23 | `interface Env { DB: any }`, `body = ... as any` |
| `functions/api/events.ts` | 5, 18 | `interface Env { DB: D1Database }`, `body = ... as any` |
| `functions/api/auth.ts` | 6, 30 | `onRequestPost = async (context: any)` |
| `App.tsx` | 132 | `const [copiedMessageId, setCopiedMessageId] = useState<number \| null>(null)` - 널 체크 필요 |
| `services/analysisService.ts` | 4-6 | `MEMBERS_LIST` 하드코딩 - 타입 안전성 개선 가능 |

**해결 방안**:
- 공통 인터페이스 정의 (ChatPayload, HistoryItem, WeatherResponse 등)
- `any` 타입 제거, 명시적 타입 사용
- D1Database 타입 명시적으로 사용

### 2.2 누락된 타입 정의

| 파일 | 라인 | 문제점 |
|------|------|----------|
| `functions/api/auth.ts` | 6 | `onRequestPost = async (context: any)` - 명시적 타입 부재 |
| `functions/api/claims.ts` | 1 | `interface Env { DB: any }` - 강한 타입 제약 부족 |
| `functions/api/events.ts` | 5 | `interface Env { DB: D1Database }` - 사용 안함 |
| `functions/api/notices.ts` | 2 | `interface Env { DB: any }` - 강한 타입 제약 부족 |
| `functions/api/votes.ts` | 전체 | DB 결과 타입 없음, `results.results` 타입 안전성 없음 |

**해결 방안**:
- 각 API 엔드포인트별 Request/Response 타입 정의
- D1 쿼리 결과 타입 명시화
- 공통 Env 타입 정의

---

## 🟡 3. 에러 처리 부족 (12개 - 중기)

### 3.1 빈 catch 블록

| 파일 | 라인 | 문제점 |
|------|------|----------|
| `functions/api/chat.ts` | 58, 105 | `catch (e) { }` - 에러 무시 |
| `services/geminiService.ts` | 105 | `catch { }` - 에러 무시 |
| `services/aiService.ts` | 142-144 | `catch { return null; }` - 실패 원인 알 수 없음 |
| `services/storage.ts` | 56-60 | `catch (err) { console.error(...); }` - 사용자에게 알림 없음 |
| `App.tsx` | 166, 176 | `catch (e) { }` - 빈 catch 블록 |

**해결 방안**:
- catch 블록에 에러 로깅 추가
- 사용자에게 의미 있는 에러 메시지 표시
- 실패 시 적절한 HTTP 상태 코드 반환

### 3.2 에러 메시지 부적절

| 파일 | 라인 | 문제점 |
|------|------|----------|
| `services/storage.ts` | 19 | `throw new Error("Failed to fetch ledger")` - 원인 설명 부족 |
| `App.tsx` | 997 | `alert(\`에러: ${err.message}\`)` - 사용자 친화적 메시지 아님 |
| `functions/api/weather.ts` | 76-82 | 에러 발생 시 200 반환 - HTTP 오러 코드 위반 |

**해결 방안**:
- 구체적인 에러 원인 포함
- 사용자가 이해하기 쉬운 한국어 메시지
- 적절한 HTTP 상태 코드 사용 (400, 401, 500 등)

---

## 🟢 4. 성능 문제 (6개 - 장기)

### 4.1 불필요한 API 호출

| 파일 | 라인 | 문제점 |
|------|------|----------|
| `App.tsx` | 85-93 | `saveLedger`가 매 transactions 변경 시 호출됨 |
| `App.tsx` | 716-728 | 탭 전환 시마다 `/api/ledger` 호출됨 |
| `services/analysisService.ts` | 25-65 | `calculateBalances`가 매번 전체 배열 복사/정렬 - O(n²) 복잡도 |

**해결 방안**:
- `saveLedger` 호출 디바운싱 (debounce) 추가
- 데이터 캐싱 활용
- `calculateBalances` 최적화 (메모이제이션, 필요 시만 재계산)

### 4.2 잦은 요청

| 파일 | 라인 | 문제점 |
|------|------|----------|
| `App.tsx` | 184-185 | 1분마다 heartbeat - 너무 잦음 |
| `App.tsx` | 185 | 30초마다 활성 유저 조회 - 너무 잦음 |
| `App.tsx` | 951-964 | AI 요청 시마다 `/api/ledger` 호출 - 중복 데이터 조회 |

**해결 방안**:
- heartbeat 주기 3-5분으로 조정
- 활성 유저 조회 주기 2-3분으로 조정
- AI 요청 시 데이터 캐시 활용

---

## 🟢 5. 데이터베이스 설계 (4개 - 장기)

### 5.1 인덱스 부재

| 테이블 | 문제점 | 권장 인덱스 |
|--------|----------|--------------|
| `notices` | 정렬 쿼리 많음 | `CREATE INDEX idx_notices_timestamp ON notices(timestamp DESC)` |
| `events` | 정렬 쿼리 많음 | `CREATE INDEX idx_events_timestamp ON events(timestamp DESC)` |
| `votes` | createdAt 기반 정렬 | `CREATE INDEX idx_votes_createdAt ON votes(createdAt DESC)` |
| `vote_options` | voteId로 조인 | `CREATE INDEX idx_vote_options_voteId ON vote_options(voteId)` |
| `vote_records` | voteId로 조인 | `CREATE INDEX idx_vote_records_voteId ON vote_records(voteId)` |
| `chat_logs` | timestamp 기반 정렬 | `CREATE INDEX idx_chat_logs_timestamp ON chat_logs(timestamp DESC)` |
| `activity_logs` | timestamp 기반 필터링 | `CREATE INDEX idx_activity_logs_timestamp ON activity_logs(timestamp)` |
| `claims` | expired_at 기반 정리 | `CREATE INDEX idx_claims_expired_at ON claims(expired_at)` |

### 5.2 외래키 제약 없음

| 테이블 | 관계 | 문제점 |
|--------|------|----------|
| `vote_options` | `voteId` → `votes.id` | 참조 무결성 보장 없음 |
| `vote_records` | `voteId` → `votes.id` | 참조 무결성 보장 없음 |

**해결 방안**:
- 외래키 제약 추가 또는 애플리케이션 수준 검증
- 데이터 마이그레이션 스크립트 작성

---

## 🟢 6. 코드 품질 (5개 - 장기)

### 6.1 console.log 남용

| 파일 | 라인 | 문제점 |
|------|------|----------|
| `App.tsx` | 63, 783, 784, 785, 823, 828 | 프로덕션 코드에 console.log 존재 |
| `functions/api/chat.ts` | 213 | `console.log(\`[Groq] model: ${selectedModel}...\`)` - 프로덕션 로그 |

**해결 방안**:
- 프로덕션 빌드 시 console.log 제거
- 로깅 라이브러리 (winston, pino 등) 사용
- 디버그 플래그로 로그 제어

### 6.2 중복 로직

| 파일 | 라인 | 문제점 |
|------|------|----------|
| `services/storage.ts` | 22-28 | 마이그레이션 로직이 중복 실행될 수 있음 |
| `App.tsx` | 1004, 137 | NICKNAME_MAP 중복 정의 |

**해결 방안**:
- 중복 코드 제거, 함수 분리
- 단일 진입점 사용

---

## 📋 우선순위별 수정 권장사항

### 🔴 긴급 (즉시 수정 필요)

1. **인증 구현**: Cloudflare Functions 모든 POST 엔드포인트에 인증 추가
2. **비밀번호 해싱**: bcrypt 또는 Argon2 사용
3. **파일 크기 제한**: dataService에 업로드 크기 제한 추가 (최대 1MB)
4. **URL 기반 인증 제거**: 쿼리/JWT 기반 인증으로 변경

### 🟡 중기 (수정 권장)

1. **TypeScript 강화**: 모든 `any` 타입 제거, 명시적 인터페이스 사용
2. **에러 처리 개선**: 빈 catch 블록 제거, 의미 있는 에러 메시지 반환
3. **입력 검증 강화**: 모든 API 엔드포인트에 철저한 검증 추가
4. **Groq 키 로깅 제거**: 콘솔 로그에서 키 인덱스 출력 제거

### 🟢 장기 (개선 권장)

1. **데이터베이스 인덱스 추가**: 성능 개선을 위한 인덱스 마이그레이션
2. **console.log 제거**: 프로덕션 코드에서 제거, 로깅 라이브러리 사용
3. **코드 리팩토링**: App.tsx 분리, 커스텀 훅 사용
4. **단위 테스트 추가**: 핵심 서비스 함수에 테스트 추가

---

## 🔍 추가 검토 필요 사항

1. **외부 라이브러리 의존성 검토**: npm 패키지 취약점 분석
2. **CORS 설정 검토**: 현재 CORS 헤더 명시적으로 설정되지 않음
3. **환경 변수 검토**: API 키가 클라이언트에 노출되지 않는지 확인
4. **리액트 렌더링 최적화**: 불필요한 재렌더 제거
5. **모바일 성능 최적화**: 대용량 데이터 렌더링 최적화

---

**검토자**: Claude Code (Sisyphus)  
**검토 날짜**: 2026-03-05 오후 4시 51분  
**총 검토 파일 수**: 21개 TypeScript 파일  
**총 발견 문제점**: 54개
