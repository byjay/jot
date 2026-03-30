export const LOGIN_MEMBER_NAMES = [
  '\uAE40\uBD09\uCCA0',
  '\uAE40\uBD09\uC815',
  '\uBC30\uC815\uAE30',
  '\uC774\uD61C\uACBD',
  '\uD669\uC0C1\uD638',
  '\uACFD\uC0C1\uD0DC',
  '\uC774\uD55C\uC6B1',
  '\uAE30\uD0C0(\uBD80\uC778)',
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
  resolveLoginMemberName(value) === '\uAE40\uBD09\uC815';

export const isAdditionalNoticeWriterName = (value?: string | null) =>
  resolveLoginMemberName(value) === '\uC774\uD55C\uC6B1';

export const canWriteNotices = (value?: string | null) =>
  isAdminMemberName(value) || isAdditionalNoticeWriterName(value);
