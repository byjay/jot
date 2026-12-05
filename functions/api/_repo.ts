import type { AppEnv } from './_guard';

export const getMembers = async (env: AppEnv) => {
  try {
    const { results } = await env.DB.prepare('SELECT name, joined_at AS joinedAt, active FROM members ORDER BY rowid ASC').all();
    return results || [];
  } catch {
    return [];
  }
};

export const getSettings = async (env: AppEnv) => {
  try {
    const { results } = await env.DB.prepare('SELECT key, value FROM settings').all<{ key: string; value: string }>();
    const out: Record<string, string> = {};
    for (const row of results || []) out[row.key] = row.value;
    return out;
  } catch {
    return {} as Record<string, string>;
  }
};

export const getLedger = async (env: AppEnv) => {
  try {
    const { results } = await env.DB.prepare(
      `SELECT id, date, transactionTime, rawContent, content, withdrawal, deposit, balance, memo
       FROM transactions ORDER BY date DESC, transactionTime DESC, id DESC`
    ).all();
    return (results || []).map((row: any) => ({
      id: row.id,
      date: row.date,
      transactionTime: row.transactionTime || '',
      rawContent: row.rawContent || '',
      content: row.content || '',
      withdrawal: Number(row.withdrawal || 0),
      deposit: Number(row.deposit || 0),
      balance: Number(row.balance || 0),
      memo: row.memo || '',
    }));
  } catch {
    return [];
  }
};

export const getNotices = async (env: AppEnv) => {
  try {
    const { results } = await env.DB.prepare(
      `SELECT id, user, content, date, timestamp, type, meetingDate, meetingTime, meetingLocation,
              expiresAt, expiredAt, settlementData, receiptUrls, targetAmount, memberCount, perMemberAmount
       FROM notices ORDER BY timestamp DESC`
    ).all();
    return (results || []).map((row: any) => ({
      ...row,
      settlementData: row.settlementData ? safeParse(row.settlementData) : null,
    }));
  } catch {
    return [];
  }
};

export const getMeetingSplits = async (env: AppEnv) => {
  try {
    const { results } = await env.DB.prepare('SELECT meeting_key, payload FROM meeting_splits').all<{ meeting_key: string; payload: string }>();
    const out: Record<string, unknown> = {};
    for (const row of results || []) out[row.meeting_key] = safeParse(row.payload);
    return out;
  } catch {
    return {};
  }
};

export const getReceipts = async (env: AppEnv) => {
  try {
    const { results } = await env.DB.prepare(
      `SELECT id, name, user, date, dataUrl, amount, items, purchaseDate, category, analyzed, merchant, createdAt
       FROM receipts ORDER BY createdAt DESC`
    ).all();
    return results || [];
  } catch {
    return [];
  }
};

export const getClaims = async (env: AppEnv) => {
  try {
    const { results } = await env.DB.prepare(
      `SELECT id, user, content, amount, receiptUrl, status, createdAt, expiredAt FROM claims ORDER BY createdAt DESC`
    ).all();
    return results || [];
  } catch {
    return [];
  }
};

export const getEvents = async (env: AppEnv) => {
  try {
    const { results } = await env.DB.prepare('SELECT id, user, date, title, timestamp FROM events ORDER BY date ASC').all();
    return results || [];
  } catch {
    return [];
  }
};

export const getVotes = async (env: AppEnv, voter?: string) => {
  try {
    const { results: votes } = await env.DB.prepare(
      'SELECT id, title, createdBy, createdAt, active, isMeetingVote, meetingLocation FROM votes ORDER BY createdAt DESC'
    ).all<any>();
    const { results: options } = await env.DB.prepare('SELECT id, voteId, label FROM vote_options').all<any>();
    const { results: records } = await env.DB.prepare('SELECT voteId, optionId, voter FROM vote_records').all<any>();
    return (votes || []).map((vote: any) => {
      const voteOptions = (options || []).filter((o: any) => Number(o.voteId) === Number(vote.id));
      const voteRecords = (records || []).filter((r: any) => Number(r.voteId) === Number(vote.id));
      return {
        ...vote,
        options: voteOptions.map((option: any) => ({
          id: option.id,
          label: option.label,
          votes: voteRecords.filter((r: any) => Number(r.optionId) === Number(option.id)).length,
        })),
        myVoteOptionId: voter ? voteRecords.find((r: any) => r.voter === voter)?.optionId ?? null : null,
        totalVotes: voteRecords.length,
      };
    });
  } catch {
    return [];
  }
};

export const safeParse = <T = unknown>(value: string): T | null => {
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
};
