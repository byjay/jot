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

// 배팅 전용 (여자 6명) - 배팅게임만 참여, 입출금·회원명단에서 제외
export const BETTING_ONLY_NAMES = [
  '강귀선',
  '이금자',
  '김순영',
  '정미숙',
  '박희정',
  '강옥희',
] as const;

// 전체 로그인 가능 멤버 (정회원 + 배팅 전용)
export const LOGIN_MEMBER_NAMES = [
  ...REGULAR_MEMBER_NAMES,
  ...BETTING_ONLY_NAMES,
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

export const isBettingOnlyMember = (value?: string | null) =>
  BETTING_ONLY_NAMES.includes(resolveLoginMemberName(value) as any);

export const isAdminMemberName = (value?: string | null) =>
  resolveLoginMemberName(value) === '김봉정';

export const isAdditionalNoticeWriterName = (value?: string | null) =>
  resolveLoginMemberName(value) === '이한욱';

export const canWriteNotices = (value?: string | null) =>
  isAdminMemberName(value) || isAdditionalNoticeWriterName(value);
