export const LOGIN_MEMBER_NAMES = [
  '김봉철',
  '김봉정',
  '배정길',
  '이혜경',
  '황상호',
  '곽상태',
  '이한응',
  '기타(부의)',
  '이금자',
  '강귀선',
  '정미숙',
  '박희정',
  '강옥희',
  '김순영',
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

export const isAdminMemberName = (value?: string | null) =>
  resolveLoginMemberName(value) === '김봉정';

export const isAdditionalNoticeWriterName = (value?: string | null) =>
  resolveLoginMemberName(value) === '이한응';

export const canWriteNotices = (value?: string | null) =>
  isAdminMemberName(value) || isAdditionalNoticeWriterName(value);
