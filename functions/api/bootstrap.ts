import { ensureSchema, guardSession, ok, type AppEnv } from './_guard';
import { getClaims, getEvents, getLedger, getMeetingSplits, getMembers, getNotices, getReceipts, getSettings, getVotes } from './_repo';

export const onRequestGet: PagesFunction<AppEnv> = async ({ request, env }) => {
  const auth = await guardSession(request, env);
  if (auth instanceof Response) return auth;

  await ensureSchema(env);

  const [members, ledger, notices, meetingSplits, receipts, claims, events, votes, settings] = await Promise.all([
    getMembers(env),
    getLedger(env),
    getNotices(env),
    getMeetingSplits(env),
    getReceipts(env),
    getClaims(env),
    getEvents(env),
    getVotes(env, auth.m),
    getSettings(env),
  ]);

  return ok(
    {
      session: {
        authenticated: true,
        memberName: auth.m,
        role: auth.r,
        kakaoId: auth.k,
        expiresAt: auth.exp * 1000,
      },
      members,
      ledger,
      notices,
      meetingSplits,
      receipts,
      claims,
      events,
      votes,
      settings: {
        bankName: settings.bankName || '우리은행',
        accountNumber: settings.accountNumber || '1002-047-157925',
        accountHolder: settings.accountHolder || '김봉정',
      },
    },
    { 'Cache-Control': 'no-store' }
  );
};
