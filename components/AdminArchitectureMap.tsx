import React, { useMemo, useState } from 'react';

type TopicId =
  | 'overview'
  | 'frontend'
  | 'ledger'
  | 'ai'
  | 'community'
  | 'admin'
  | 'api'
  | 'data'
  | 'deploy';

interface FileNode {
  path: string;
  role: string;
  group: string;
  details: string[];
}

interface Topic {
  id: TopicId;
  title: string;
  subtitle: string;
  stack: string[];
  files: string[];
  flow: string[];
  risks: string[];
}

const topics: Topic[] = [
  {
    id: 'overview',
    title: '전체 아키텍처',
    subtitle: 'React 앱, Cloudflare Pages Functions, D1 데이터베이스가 한 묶음으로 움직이는 모임 장부 시스템',
    stack: ['React 18', 'TypeScript', 'Vite', 'TailwindCSS', 'Cloudflare Pages', 'Cloudflare D1'],
    files: ['App.tsx', 'types.ts', 'constants.ts', 'vite.config.ts', 'wrangler.toml'],
    flow: ['사용자 로그인', '탭 기반 화면 전환', '서비스 계층에서 데이터 정규화', 'Functions API 호출', 'D1 저장 및 재조회'],
    risks: ['App.tsx에 상태와 화면 로직이 집중되어 있어 장기적으로 기능 단위 분리가 필요', '기존 한글 깨짐 문자열은 사용자 메시지 품질을 떨어뜨릴 수 있음'],
  },
  {
    id: 'frontend',
    title: '프론트엔드 화면',
    subtitle: '홈, 장부, 통계, 커뮤니티, 관리자 화면을 React 컴포넌트로 구성',
    stack: ['React Hooks', 'TSX Components', 'Tailwind utility classes', 'Chart.js / react-chartjs-2'],
    files: ['components/HomeGrid.tsx', 'components/Dashboard.tsx', 'components/Statistics.tsx', 'components/Community.tsx', 'components/VoteComponent.tsx'],
    flow: ['App.tsx가 전역 상태 보유', '탭 선택에 따라 컴포넌트 렌더링', '서비스 함수로 계산 결과 주입', '사용자 액션은 API 또는 localStorage 저장으로 연결'],
    risks: ['컴포넌트별 표시 책임과 데이터 수정 책임이 섞인 부분은 테스트 난도가 높음'],
  },
  {
    id: 'ledger',
    title: '장부 계산/정렬',
    subtitle: '입출금 표를 거래 JSON으로 정규화하고 시간순 정렬, 중복 병합, 잔액 및 미납금을 계산',
    stack: ['TypeScript parsing', 'OpenRouter normalization', 'Cloudflare D1 transactions', 'localStorage fallback'],
    files: ['services/dataService.ts', 'services/aiLedgerImport.ts', 'services/ledgerAiNormalizer.ts', 'services/memberLedgerService.ts', 'functions/api/ledger.ts'],
    flow: ['텍스트/표 붙여넣기', 'OpenRouter openai/gpt-oss-120b 정규화 우선', '로컬 파서 fallback', 'merge key로 중복 제거', 'calculateBalances로 잔액 재계산', '회원별 미납 계산에 즉시 반영'],
    risks: ['은행 표 포맷이 크게 바뀌면 AI fallback은 유효하지만 관리자 검토 메시지가 필요', '회원명 별칭 매핑은 새 가족명/입금자명이 생길 때 보강해야 함'],
  },
  {
    id: 'ai',
    title: 'AI/채팅',
    subtitle: '일반 채팅, 영수증 OCR 분석, 장부 업데이트 정규화가 같은 채팅 API를 공유',
    stack: ['Perplexity API', 'Groq API', 'OpenRouter API', 'Tesseract.js OCR', 'Server-Sent Events streaming'],
    files: ['services/aiService.ts', 'services/ledgerAiNormalizer.ts', 'functions/api/chat.ts', 'services/chatStorage.ts'],
    flow: ['채팅 입력 수집', '장부 표 감지 시 OpenRouter 정규화', '일반 대화는 provider 선택', '응답 스트리밍', 'chat_logs에 대화 저장'],
    risks: ['API 키는 Cloudflare 변수 및 암호로만 관리해야 함', 'AI 결과는 JSON 파싱 실패 fallback이 있어야 장부가 멈추지 않음'],
  },
  {
    id: 'community',
    title: '공지/투표/영수증',
    subtitle: '모임 공지, 일정, 투표, 영수증 청구를 Cloudflare Functions와 D1로 관리',
    stack: ['React forms', 'D1 CRUD APIs', 'Kakao notification helpers', 'Base64 receipt storage'],
    files: ['components/Community.tsx', 'components/ClaimModal.tsx', 'components/VoteComponent.tsx', 'functions/api/notices.ts', 'functions/api/votes.ts', 'functions/api/claims.ts', 'functions/api/receipts.ts'],
    flow: ['사용자 입력', '권한 확인이 필요한 작업은 관리자 인증', 'D1 테이블 저장', '목록 재조회', '필요 시 카카오 알림'],
    risks: ['영수증 이미지 Base64 저장은 데이터 크기 증가 위험이 있어 장기적으로 외부 객체 저장소 검토 가능'],
  },
  {
    id: 'admin',
    title: '관리자 운영',
    subtitle: '관리자 비밀번호로 장부 반영, 로그 확인, 데이터 관리, 구조 문서 조회를 제한',
    stack: ['Admin password auth', 'Protected React view', 'Activity logs', 'Chat logs'],
    files: ['components/AdminPanel.tsx', 'components/AdminChatLogs.tsx', 'components/AdminArchitectureMap.tsx', 'functions/api/auth.ts', 'functions/api/logs.ts'],
    flow: ['관리자 비밀번호 입력', '/api/auth 검증', '관리자 탭 활성화', '장부/로그/관리/구조 화면 접근'],
    risks: ['정적 public HTML은 누구나 열 수 있으므로 구조 문서는 관리자 패널 내부 렌더링 방식이 안전'],
  },
  {
    id: 'api',
    title: 'Cloudflare API',
    subtitle: 'Pages Functions가 클라이언트와 D1 사이의 보안 경계 역할 수행',
    stack: ['Cloudflare Pages Functions', 'D1Database prepared statements', 'Workers runtime types'],
    files: ['functions/api/_utils.ts', 'functions/api/auth.ts', 'functions/api/ledger.ts', 'functions/api/chat.ts', 'functions/api/members.ts', 'functions/api/weather.ts'],
    flow: ['브라우저 fetch', 'Function handler', '입력 검증/권한 확인', 'D1 prepared statement', 'JSON 응답'],
    risks: ['POST/DELETE/PUT 작업은 auth header 검증이 누락되지 않도록 API별 점검 필요'],
  },
  {
    id: 'data',
    title: '데이터 모델',
    subtitle: 'types.ts 인터페이스, D1 schema, localStorage 캐시가 데이터 계약을 형성',
    stack: ['TypeScript interfaces', 'SQLite schema', 'D1 migrations', 'localStorage'],
    files: ['types.ts', 'db/schema.sql', 'db/schema_ledger.sql', 'db/migration_0002.sql', 'db/migration_0003.sql', 'services/storage.ts'],
    flow: ['TypeScript 타입 정의', '클라이언트 상태 계산', 'API 저장', 'D1 영속화', 'localStorage fallback/cache'],
    risks: ['스키마 변경 시 함수의 CREATE/ALTER 로직과 db 마이그레이션을 같이 맞춰야 함'],
  },
  {
    id: 'deploy',
    title: '빌드/배포',
    subtitle: 'Vite 빌드 산출물을 Cloudflare Pages에 배포하고 D1 바인딩으로 운영',
    stack: ['npm scripts', 'Vite build', 'GitHub Actions', 'Cloudflare Wrangler', 'Capacitor Android'],
    files: ['package.json', 'vite.config.ts', 'wrangler.toml', '.github/workflows/deploy.yml', '.github/workflows/build-apk.yml', 'android/'],
    flow: ['npm ci', 'npm run build', 'dist 생성', 'wrangler pages deploy', 'Cloudflare Pages + D1 운영'],
    risks: ['환경변수는 GitHub Secrets/Cloudflare Dashboard에 두고 저장소에 커밋하지 않아야 함'],
  },
];

const fileNodes: FileNode[] = [
  { path: 'App.tsx', group: '앱 오케스트레이션', role: '전역 상태, 로그인, 탭 라우팅, 채팅 모달, 장부 업데이트 흐름 연결', details: ['transactions/notices/events/chat 상태 관리', '관리자 확인 후 saveLedger 호출', 'AI 장부 JSON 추출 결과를 화면과 저장소에 반영'] },
  { path: 'components/HomeGrid.tsx', group: '디자인/홈 UX', role: '첫 화면 메뉴와 요약 카드', details: ['장부/통계/커뮤니티/관리자 진입점', '최신 거래와 잔액 요약'] },
  { path: 'components/Dashboard.tsx', group: '장부 UI', role: '장부 내역 보기, 필터, 회원별 납부 현황 표시', details: ['월별 그룹 렌더링', '거래 시간 표시', '관리자 거래 수정 진입'] },
  { path: 'components/Statistics.tsx', group: '계산/시각화', role: '자산 분석 차트와 지출 분석', details: ['Chart.js 기반 월별 추이', '모임별 지출 집계'] },
  { path: 'components/Community.tsx', group: '커뮤니티 UX', role: '공지, 투표, 영수증, 일정 통합 화면', details: ['영수증 OCR 분석 호출', '공지/투표 API 연동'] },
  { path: 'components/AdminPanel.tsx', group: '관리자 운영', role: '관리자 인증 후 장부 업로드, 로그, 데이터 관리, 구조 문서 화면 제공', details: ['비밀번호 검증', '관리자 전용 탭 렌더링', '장부 raw data 입력'] },
  { path: 'components/AdminArchitectureMap.tsx', group: '관리자 문서', role: '프로젝트 구조 트리와 마인드맵 설명 화면', details: ['클릭 가능한 주제별 상세 설명', '파일 역할 그룹과 기술스택 요약'] },
  { path: 'services/dataService.ts', group: '장부 파싱/정렬', role: '은행 표 파싱, 회원명 매핑, 거래 시간 추출, 중복 키 생성', details: ['processExcelData', 'compareTransactionsDesc', 'getTransactionMergeKey'] },
  { path: 'services/ledgerAiNormalizer.ts', group: 'AI 정규화', role: 'OpenRouter openai/gpt-oss-120b로 장부 표를 JSON으로 변환', details: ['provider=openrouter 호출', 'JSON 스키마 강제', 'AI 실패 시 상위 로직 fallback'] },
  { path: 'services/aiLedgerImport.ts', group: 'AI 장부 반영', role: 'AI JSON payload를 Transaction 배열로 변환하고 중복 없이 병합', details: ['extractTransactionsFromAiPayload', 'mergeTransactionsWithoutDuplicates', '미래 날짜 방지'] },
  { path: 'services/memberLedgerService.ts', group: '계산/미납금', role: '잔액 재계산과 회원별 미납금 계산', details: ['calculateBalances', 'calculateUnpaidStatus', 'getMemberMonthlyHistory'] },
  { path: 'services/storage.ts', group: '저장소', role: 'D1 API와 localStorage 캐시 사이의 장부/공지/일정 저장 계층', details: ['getLedger', 'saveLedger', '중복 병합 후 저장'] },
  { path: 'functions/api/chat.ts', group: 'API/AI', role: 'Perplexity, Groq, OpenRouter 호출 및 채팅 로그 저장', details: ['SSE streaming', 'open_API_KEY 사용', 'openai/gpt-oss-120b 고정'] },
  { path: 'functions/api/ledger.ts', group: 'API/장부', role: '거래 D1 테이블 조회/저장', details: ['transactionTime 컬럼 자동 보강', '관리자 인증 후 bulk migration 저장'] },
  { path: 'functions/api/auth.ts', group: 'API/보안', role: '관리자 비밀번호 인증', details: ['ADMIN_PASSWORD 기반 검증', '관리자 화면 접근 전 확인'] },
  { path: 'functions/api/notices.ts', group: 'API/커뮤니티', role: '공지 CRUD', details: ['meeting notice 필드', '관리자 삭제/수정'] },
  { path: 'functions/api/votes.ts', group: 'API/커뮤니티', role: '투표 생성, 참여, 종료, 댓글 처리', details: ['vote_options/vote_records 사용', '종료 공지 생성'] },
  { path: 'functions/api/claims.ts', group: 'API/영수증', role: '청구 데이터 관리', details: ['만료 처리', '상태 변경'] },
  { path: 'db/schema.sql', group: 'DB 스키마', role: '공지/투표/일정/영수증/로그 기본 테이블 정의', details: ['D1 SQLite schema', '운영 테이블 기준 문서'] },
  { path: 'db/schema_ledger.sql', group: 'DB 스키마', role: '장부 거래 테이블 정의', details: ['transactions 테이블', '입출금/잔액/메모 저장'] },
  { path: 'vite.config.ts', group: '빌드', role: 'Vite React 빌드 설정', details: ['vendor chunk 분리', 'KST build timestamp', 'dist output'] },
  { path: 'wrangler.toml', group: '배포', role: 'Cloudflare Pages와 D1 바인딩 설정', details: ['project name jot', 'DB binding', 'public vars only'] },
];

const treeGroups = [
  {
    title: 'Root',
    items: ['App.tsx - 앱 진입 및 상태 조율', 'index.tsx/main.tsx - React mount', 'types.ts - 공통 타입 계약', 'constants.ts - 초기 장부 데이터와 빌드 메타'],
  },
  {
    title: 'components/',
    items: ['화면 컴포넌트: HomeGrid, Dashboard, Statistics, Community, AdminPanel', '모달/서브: CalendarView, ClaimModal, UsageGuide', '운영 문서: AdminArchitectureMap', '안전장치: ErrorBoundary'],
  },
  {
    title: 'services/',
    items: ['계산: memberLedgerService, analysisService', '장부 파싱: dataService, aiLedgerImport, ledgerAiNormalizer', 'AI: aiService, chatStorage', '저장: storage', '표시: ledgerDisplay, nicknameService'],
  },
  {
    title: 'functions/api/',
    items: ['보안: auth, _utils', '장부: ledger', 'AI: chat', '커뮤니티: notices, votes, events', '영수증/청구: receipts, claims', '운영: logs, members, member-login', '외부연동: weather, kakao-*'],
  },
  {
    title: 'db/',
    items: ['schema.sql - 운영 테이블', 'schema_ledger.sql - 장부 테이블', 'migration_0002/0003.sql - 변경 이력'],
  },
  {
    title: 'public/ & android/',
    items: ['정적 이미지: logo, icon, dad_dancing', 'PWA: manifest, headers, redirects', 'Android: Capacitor 산출물과 앱 패키징 설정'],
  },
  {
    title: '배포/품질',
    items: ['package.json - npm scripts/dependencies', 'vite.config.ts - 빌드', 'wrangler.toml - Cloudflare Pages/D1', '.github/workflows - 자동 배포/APK 빌드'],
  },
];

const roleGroups = Array.from(new Set(fileNodes.map((node) => node.group)));

export default function AdminArchitectureMap() {
  const [selectedTopicId, setSelectedTopicId] = useState<TopicId>('overview');
  const [selectedGroup, setSelectedGroup] = useState(roleGroups[0]);

  const selectedTopic = topics.find((topic) => topic.id === selectedTopicId) ?? topics[0];
  const groupedFiles = useMemo(
    () => fileNodes.filter((node) => node.group === selectedGroup),
    [selectedGroup]
  );

  return (
    <div className="w-full min-w-0 space-y-5 overflow-x-hidden text-slate-900 [word-break:keep-all]">
      <section className="rounded-3xl bg-slate-950 p-5 text-white shadow-xl">
        <p className="text-[11px] font-black uppercase tracking-[0.24em] text-cyan-200">Admin Only Architecture HTML View</p>
        <h2 className="mt-2 text-2xl font-black">JOT 프로젝트 구조 마인드맵</h2>
        <p className="mt-2 text-sm font-semibold leading-6 text-slate-300">
          관리자 인증을 통과한 뒤에만 렌더링되는 내부 구조 문서입니다. 주제를 클릭하면 실제 소스 파일 기준으로 기술스택, 데이터 흐름, 담당 역할을 확인할 수 있습니다.
        </p>
      </section>

      <section className="min-w-0 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-black">클릭형 마인드맵</h3>
            <p className="text-xs font-semibold text-slate-500">중앙 주제에서 기능 영역별로 이동합니다.</p>
          </div>
          <span className="rounded-full bg-cyan-50 px-3 py-1 text-[11px] font-black text-cyan-700">source based</span>
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-[220px_minmax(0,1fr)]">
          <button
            onClick={() => setSelectedTopicId('overview')}
            className="flex min-h-[140px] items-center justify-center rounded-3xl bg-slate-900 p-5 text-center text-lg font-black text-white shadow-lg"
          >
            사이좋계 장부
            <br />
            JOT
          </button>
          <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {topics.filter((topic) => topic.id !== 'overview').map((topic) => (
              <button
                key={topic.id}
                onClick={() => setSelectedTopicId(topic.id)}
                className={`min-w-0 rounded-2xl border p-3 text-left transition ${
                  selectedTopicId === topic.id
                    ? 'border-cyan-400 bg-cyan-50 text-cyan-900'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-white'
                }`}
              >
                <span className="block text-xs font-black leading-5">{topic.title}</span>
                <span className="mt-1 block text-[10px] font-semibold leading-4 text-slate-500">{topic.subtitle}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="grid min-w-0 grid-cols-1 gap-4 2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="min-w-0 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-lg font-black">{selectedTopic.title}</h3>
          <p className="mt-1 text-sm font-semibold leading-6 text-slate-600">{selectedTopic.subtitle}</p>
          <div className="mt-4 grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-2">
            <InfoBlock title="기술스택" items={selectedTopic.stack} />
            <InfoBlock title="핵심 파일" items={selectedTopic.files} />
            <InfoBlock title="데이터 흐름" items={selectedTopic.flow} />
            <InfoBlock title="운영 리스크" items={selectedTopic.risks} />
          </div>
        </div>

        <div className="min-w-0 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-lg font-black">루트 기준 트리 구조</h3>
          <div className="mt-4 space-y-3">
            {treeGroups.map((group) => (
              <details key={group.title} open={group.title === 'Root' || group.title === 'services/' || group.title === 'functions/api/'} className="min-w-0 rounded-2xl bg-slate-50 p-3">
                <summary className="cursor-pointer text-sm font-black text-slate-800">{group.title}</summary>
                <ul className="mt-2 space-y-1 border-l-2 border-slate-200 pl-3">
                  {group.items.map((item) => (
                    <li key={item} className="text-xs font-semibold leading-5 text-slate-600">{item}</li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="min-w-0 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-black">역할 그룹별 파일 담당표</h3>
            <p className="text-xs font-semibold text-slate-500">계산, 디자인, API, DB, 배포처럼 담당 역할을 기준으로 파일을 묶었습니다.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {roleGroups.map((group) => (
              <button
                key={group}
                onClick={() => setSelectedGroup(group)}
                className={`rounded-full px-3 py-1.5 text-[11px] font-black ${
                  selectedGroup === group ? 'bg-slate-950 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {group}
              </button>
            ))}
          </div>
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-2 2xl:grid-cols-3">
          {groupedFiles.map((node) => (
            <article key={node.path} className="min-w-0 rounded-2xl border border-slate-100 bg-slate-50 p-4">
              <p className="text-[11px] font-black text-cyan-700">{node.group}</p>
              <h4 className="mt-1 break-words text-sm font-black text-slate-900">{node.path}</h4>
              <p className="mt-2 text-xs font-semibold leading-5 text-slate-600">{node.role}</p>
              <ul className="mt-3 space-y-1">
                {node.details.map((detail) => (
                  <li key={detail} className="text-[11px] font-semibold leading-5 text-slate-500">- {detail}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function InfoBlock({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="min-w-0 rounded-2xl bg-slate-50 p-4">
      <h4 className="text-xs font-black text-slate-900">{title}</h4>
      <ul className="mt-2 space-y-1">
        {items.map((item) => (
          <li key={item} className="text-[11px] font-semibold leading-5 text-slate-600">- {item}</li>
        ))}
      </ul>
    </div>
  );
}
