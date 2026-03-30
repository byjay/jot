import { errorResponse, successResponse, unauthorizedResponse, verifyAdmin } from './_utils';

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

const normalizeName = (value: unknown) => String(value ?? '').replace(/\s+/g, ' ').trim();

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

export const onRequestGet = async (context: any) => {
  try {
    const { env, request } = context;
    await ensureMembersTable(env);

    if (!(await verifyAdmin(request, env))) {
      return unauthorizedResponse();
    }

    const results = await env.DB.prepare(
      'SELECT id, name, created_at, updated_at FROM members ORDER BY created_at ASC, id ASC'
    ).all();

    return successResponse(results.results || []);
  } catch (error: any) {
    return errorResponse(error.message);
  }
};

export const onRequestPost = async (context: any) => {
  try {
    const { env, request } = context;
    await ensureMembersTable(env);

    if (!(await verifyAdmin(request, env))) {
      return unauthorizedResponse();
    }

    const body = await request.json() as any;
    const name = normalizeName(body.name);

    if (!name) {
      return errorResponse('\uD68C\uC6D0 \uC774\uB984\uC744 \uC785\uB825\uD574\uC8FC\uC138\uC694.', 400);
    }

    const existing = await env.DB.prepare(
      'SELECT id, name, created_at, updated_at FROM members WHERE name = ?'
    ).bind(name).first();

    if (existing) {
      return successResponse(existing);
    }

    const now = Date.now();
    const inserted = await env.DB.prepare(
      'INSERT INTO members (name, created_at, updated_at) VALUES (?, ?, ?)'
    ).bind(name, now, now).run();

    return successResponse({
      id: inserted.meta?.last_row_id ?? null,
      name,
      created_at: now,
      updated_at: now,
    });
  } catch (error: any) {
    return errorResponse(error.message);
  }
};

export const onRequestPut = async (context: any) => {
  try {
    const { env, request } = context;
    await ensureMembersTable(env);

    if (!(await verifyAdmin(request, env))) {
      return unauthorizedResponse();
    }

    const body = await request.json() as any;
    const id = Number(body.id);
    const name = normalizeName(body.name);

    if (!Number.isFinite(id) || id <= 0) {
      return errorResponse('\uD68C\uC6D0 ID\uAC00 \uC62C\uBC14\uB974\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.', 400);
    }

    if (!name) {
      return errorResponse('\uD68C\uC6D0 \uC774\uB984\uC744 \uC785\uB825\uD574\uC8FC\uC138\uC694.', 400);
    }

    const duplicate = await env.DB.prepare(
      'SELECT id FROM members WHERE name = ? AND id != ?'
    ).bind(name, id).first();

    if (duplicate) {
      return errorResponse('\uAC19\uC740 \uC774\uB984\uC758 \uD68C\uC6D0\uC774 \uC774\uBBF8 \uC788\uC2B5\uB2C8\uB2E4.', 400);
    }

    const now = Date.now();
    const result = await env.DB.prepare(
      'UPDATE members SET name = ?, updated_at = ? WHERE id = ?'
    ).bind(name, now, id).run();

    if (!result.meta?.changes) {
      return errorResponse('\uD68C\uC6D0 \uC815\uBCF4\uB97C \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.', 404);
    }

    return successResponse({
      id,
      name,
      updated_at: now,
    });
  } catch (error: any) {
    return errorResponse(error.message);
  }
};

export const onRequestDelete = async (context: any) => {
  try {
    const { env, request } = context;
    await ensureMembersTable(env);

    if (!(await verifyAdmin(request, env))) {
      return unauthorizedResponse();
    }

    const url = new URL(request.url);
    const body = await request.json().catch(() => ({})) as any;
    const id = Number(url.searchParams.get('id') || body.id);

    if (!Number.isFinite(id) || id <= 0) {
      return errorResponse('\uD68C\uC6D0 ID\uAC00 \uD544\uC694\uD569\uB2C8\uB2E4.', 400);
    }

    const result = await env.DB.prepare(
      'DELETE FROM members WHERE id = ?'
    ).bind(id).run();

    if (!result.meta?.changes) {
      return errorResponse('\uD68C\uC6D0 \uC815\uBCF4\uB97C \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.', 404);
    }

    return successResponse({ success: true, id });
  } catch (error: any) {
    return errorResponse(error.message);
  }
};
