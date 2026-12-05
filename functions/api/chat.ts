import { ensureSchema, fail, guardSession, ok, readJson, type AppEnv } from './_guard';
import { getEvents, getLedger, getMeetingSplits, getNotices } from './_repo';

interface ChatBody {
  messages?: { role: 'user' | 'assistant'; content: string }[];
}

const fmt = (value: number) => `${Math.round(value).toLocaleString('ko-KR')}원`;

const monthKey = (date: string) => {
  const match = String(date).match(/(\d{2,4})[.\-/](\d{1,2})/);
  if (!match) return '';
  const year = match[1].length === 2 ? `20${match[1]}` : match[1];
  return `${year}-${String(match[2]).padStart(2, '0')}`;
};

const currentMonth = () => {
  const now = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
};

export const onRequestPost: PagesFunction<AppEnv> = async ({ request, env }) => {
  const auth = await guardSession(request, env);
  if (auth instanceof Response) return auth;

  try {
    await ensureSchema(env);
    const body = await readJson<ChatBody>(request);
    const messages = (body.messages || []).filter((m) => m && typeof m.content === 'string').slice(-12);
    const question = String(messages.filter((m) => m.role === 'user').slice(-1)[0]?.content || '').trim();
    if (!question) return fail('질문이 비어 있습니다.', 400);

    const [ledger, splits, notices, events] = await Promise.all([getLedger(env), getMeetingSplits(env), getNotices(env), getEvents(env)]);

    const sorted = [...ledger].sort((a: any, b: any) => String(b.date).localeCompare(String(a.date)));
    const balance = sorted.length ? Number(sorted[0].balance || 0) : 0;
    const thisMonth = currentMonth();
    const monthRows = ledger.filter((tx: any) => monthKey(tx.date) === thisMonth);
    const deposit = monthRows.reduce((sum: number, tx: any) => sum + Number(tx.deposit || 0), 0);
    const withdrawal = monthRows.reduce((sum: number, tx: any) => sum + Number(tx.withdrawal || 0), 0);

    const latestSplit = Object.values(splits)
      .sort((a: any, b: any) => String(b.meetingKey).localeCompare(String(a.meetingKey)))[0] as any;
    const unpaid = latestSplit
      ? Object.values(latestSplit.members || {})
          .filter((member: any) => member.status === 'unpaid')
          .map((member: any) => `${member.member}(${fmt(Number(member.targetAmount || 0) - Number(member.amount || 0))} 미납)`)
      : [];
    const absent = latestSplit
      ? Object.values(latestSplit.members || {})
          .filter((member: any) => member.status === 'absent')
          .map((member: any) => member.member)
      : [];

    const topExpenses = [...ledger]
      .filter((tx: any) => Number(tx.withdrawal || 0) > 0)
      .sort((a: any, b: any) => Number(b.withdrawal) - Number(a.withdrawal))
      .slice(0, 3)
      .map((tx: any) => `${tx.content || tx.memo} ${fmt(Number(tx.withdrawal))}`);

    const nextEvent = events
      .filter((event: any) => String(event.date) >= new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10))
      .sort((a: any, b: any) => String(a.date).localeCompare(String(b.date)))[0] as any;

    const openNotices = notices.filter((notice: any) => !notice.expiredAt);
    const ruleReply = () => {
      const lower = question.toLowerCase();
      if (/안녕|반가|hello|하이/.test(lower)) {
        return `${auth.m}님, 반갑습니다! 봉구입니다. 현재 모임통장 잔액은 ${fmt(balance)}이고, 이번 달 입금 ${fmt(deposit)}·지출 ${fmt(withdrawal)}입니다. 미납·지출·일정 무엇이든 물어보세요.`;
      }
      if (/미납|안낸|체납|납부/.test(lower)) {
        if (!latestSplit) return '등록된 모임 정산이 없습니다. 모임 정산 메뉴에서 정산을 먼저 만들어 주세요.';
        const paid = Object.values(latestSplit.members || {}).filter((member: any) => member.status === 'paid').length;
        return `${latestSplit.meetingKey} 정산 기준입니다. 납부 완료 ${paid}명, 미납 ${unpaid.length ? unpaid.join(', ') : '없음'}${absent.length ? `, 불참 ${absent.join(', ')}` : ''}.`;
      }
      if (/지출|쓴|소비|비용/.test(lower)) {
        return `이번 달(${thisMonth}) 지출은 ${fmt(withdrawal)}입니다. 장부 기준 큰 지출은 ${topExpenses.length ? topExpenses.join(', ') : '없습니다'}.`;
      }
      if (/입금|회비|수입|들어온/.test(lower)) {
        return `이번 달 입금은 ${fmt(deposit)}입니다. 현재 잔액은 ${fmt(balance)}입니다.`;
      }
      if (/잔액|잔고|얼마|돈/.test(lower)) {
        return `현재 모임통장 잔액은 ${fmt(balance)}입니다. 장부 ${ledger.length}건 기준 마지막 거래는 ${sorted[0]?.date || '-'} ${sorted[0]?.content || ''}입니다.`;
      }
      if (/일정|모임|언제|날짜/.test(lower)) {
        if (nextEvent) return `다음 일정은 ${nextEvent.date} “${nextEvent.title}”입니다. 모임 공지 ${openNotices.filter((n: any) => n.type === 'meeting').length}건이 등록되어 있습니다.`;
        return '등록된 다음 일정이 없습니다. 일정 달력에서 추가할 수 있습니다.';
      }
      if (/정산|분담|1\/n|n분의/.test(lower)) {
        return latestSplit
          ? `${latestSplit.meetingKey} 정산은 1인 ${fmt(Number(latestSplit.baseAmount || 0))}, 납부 ${Object.values(latestSplit.members || {}).filter((m: any) => m.status === 'paid').length}명입니다. 모임 정산 메뉴에서 회원별 상태를 바꿀 수 있습니다.`
          : '아직 정산이 없습니다. 모임 정산 메뉴에서 월별 정산을 만들 수 있습니다.';
      }
      if (/공지/.test(lower)) {
        const latest = openNotices[0];
        return latest ? `최근 공지는 “${String(latest.content).slice(0, 60)}” (${latest.date}, ${latest.user})입니다.` : '활성 공지가 없습니다.';
      }
      return `장부 기준으로 답할 수 있는 질문은 잔액, 이번 달 입금·지출, 미납 회원, 정산, 다음 일정, 공지입니다. 예: “미납 회원 누구야?”\n현재 잔액은 ${fmt(balance)}입니다.`;
    };

    let reply = ruleReply();
    let provider = 'rule';

    if (env.GROQ_API_KEY) {
      try {
        const context = [
          `오늘: ${new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10)}`,
          `모임통장 잔액: ${fmt(balance)} (장부 ${ledger.length}건)`,
          `이번 달(${thisMonth}) 입금 ${fmt(deposit)} / 지출 ${fmt(withdrawal)}`,
          latestSplit ? `최근 정산 ${latestSplit.meetingKey}: 1인 ${fmt(Number(latestSplit.baseAmount || 0))}, 미납 ${unpaid.join(', ') || '없음'}` : '정산 없음',
          nextEvent ? `다음 일정: ${nextEvent.date} ${nextEvent.title}` : '다음 일정 없음',
        ].join('\n');
        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.GROQ_API_KEY}` },
          body: JSON.stringify({
            model: env.GROQ_MODEL || 'openai/gpt-oss-120b',
            temperature: 0.2,
            max_tokens: 400,
            messages: [
              { role: 'system', content: `너는 사이좋계 모임 장부 도우미 '봉구'다. 아래 장부 컨텍스트에 있는 숫자만 사용하고, 없으면 모른다고 말한다. 한국어로 짧고 친근하게 답한다.\n\n[장부 컨텍스트]\n${context}` },
              ...messages.map((m) => ({ role: m.role, content: m.content.slice(0, 2000) })),
            ],
          }),
        });
        if (response.ok) {
          const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
          const content = data.choices?.[0]?.message?.content?.trim();
          if (content) {
            reply = content;
            provider = 'groq';
          }
        }
      } catch {
        /* fall back to rule */
      }
    }

    try {
      const now = Date.now();
      await env.DB.prepare('INSERT INTO chat_logs (user, role, content, provider, timestamp) VALUES (?, ?, ?, ?, ?)')
        .bind(auth.m, 'user', question.slice(0, 2000), provider, now)
        .run();
      await env.DB.prepare('INSERT INTO chat_logs (user, role, content, provider, timestamp) VALUES (?, ?, ?, ?, ?)')
        .bind(auth.m, 'assistant', reply.slice(0, 4000), provider, now + 1)
        .run();
    } catch {
      /* noop */
    }

    return ok({ reply, provider });
  } catch (error) {
    return fail((error as Error).message || '답변을 만들지 못했습니다.', 400);
  }
};
