// 정회원 (남자 7명) - 입출금 내역, 회원명단 표시
export const REGULAR_MEMBER_NAMES = [
  '이한욱',
  '이해경',
  '김봉정',
  '김봉철',
  '곽상태',
  '배정길',
  '황상호',
] as const;

// 배팅 전용 (여자 6명) - 회원명부·장부에서 완전 제외. 배팅게임(/bat)만 가능.
// ⚠️ /bat 배팅게임은 jot 회원과 무관한 독립 워커(이름만 입력하는 로그인)이므로
//    이 목록은 메인앱 로그인 허용목록(LOGIN_MEMBER_NAMES)에 포함하지 않는다.
//    → 이 6명은 장부/통계/공지(회원명부)에 절대 노출되지 않고, 게임 로그인만 가능.
//    → 메인앱 로그인 화면에서 이름 입력 시 자동으로 /bat(게임)으로 보낸다(App.tsx handleLogin).
export const BETTING_ONLY_NAMES = [
  '강귀선',
  '이금자',
  '김순영',
  '정미숙',
  '박희정',
  '강옥희',
] as const;

// 메인앱 로그인 가능 멤버 = 정회원만 (배팅 전용은 회원명부에서 제외)
export const LOGIN_MEMBER_NAMES = [
  ...REGULAR_MEMBER_NAMES,
] as const;

export type LoginMemberName = (typeof LOGIN_MEMBER_NAMES)[number];

export const normalizeMemberName = (value: string) => value.replace(/\s+/g, '').trim();

export const resolveLoginMemberName = (value?: string | null): LoginMemberName | null => {
  if (!value) {
    return null;
  }

  const normalizedInput = normalizeMemberName(value);
  const matched = LOGIN_MEMBER_NAMES.find((memberName) => normalizeMemberName(memberName) === normalizedInput);
  return matched ?? null;
};

export const isLoginMemberName = (value?: string | null): value is LoginMemberName =>
  Boolean(resolveLoginMemberName(value));

export const isRegularMember = (value?: string | null) =>
  REGULAR_MEMBER_NAMES.includes(resolveLoginMemberName(value) as any);

export const isBettingOnlyMember = (value?: string | null) => {
  if (!value) {
    return false;
  }
  const normalizedInput = normalizeMemberName(value);
  return BETTING_ONLY_NAMES.some((memberName) => normalizeMemberName(memberName) === normalizedInput);
};

export const isAdminMemberName = (value?: string | null) =>
  resolveLoginMemberName(value) === '김봉정';

export const isAdditionalNoticeWriterName = (value?: string | null) =>
  resolveLoginMemberName(value) === '이한욱';

export const canWriteNotices = (value?: string | null) =>
  isAdminMemberName(value) || isAdditionalNoticeWriterName(value);
