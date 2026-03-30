import { errorResponse, successResponse } from './_utils';

const DEFAULT_MEMBERS = [
  '\uAE40\uBD09\uCCA0',
  '\uAE40\uBD09\uC815',
  '\uBC30\uC815\uAE38',
  '\uC774\uD574\uACBD',
  '\uD669\uC0C1\uD638',
  '\uACFD\uC0C1\uD0DC',
  '\uC774\uD55C\uC6B1',
  '\uAE30\uD0C0(\uBD80\uC778)',
];

const normalizeName = (value: unknown) => String(value ?? '').replace(/\s+/g, '').trim();

const ensureMembersTable = async (env: any) => {
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    )
  `).run();

  const now = Date.now();
  for (const memberName of DEFAULT_MEMBERS) {
    await env.DB.prepare(
      'INSERT OR IGNORE INTO members (name, created_at, updated_at) VALUES (?, ?, ?)'
    ).bind(memberName, now, now).run();
  }
};

export const onRequestPost = async (context: any) => {
  try {
    const { env, request } = context;
    await ensureMembersTable(env);

    const body = await request.json() as any;
    const inputName = normalizeName(body.name);
    if (!inputName) {
      return errorResponse('Name required', 400);
    }

    const results = await env.DB.prepare(
      'SELECT name FROM members ORDER BY created_at ASC, id ASC'
    ).all();

    const memberRows = (results.results || []) as Array<{ name?: string }>;
    const matched = memberRows.find((row) => normalizeName(row.name) === inputName);

    if (!matched?.name) {
      return errorResponse('Member not found', 404);
    }

    return successResponse({ memberName: matched.name });
  } catch (error: any) {
    return errorResponse(error.message);
  }
};
