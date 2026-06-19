import { errorResponse, successResponse, unauthorizedResponse, verifyAdmin } from './_utils';

const MAX_RECEIPT_NAME_LENGTH = 200;
const MAX_RECEIPT_URL_LENGTH = 6_000_000;
const MAX_RECEIPT_ITEMS_LENGTH = 2_000;
const MAX_RECEIPT_CATEGORY_LENGTH = 120;
const MAX_RECEIPT_MERCHANT_LENGTH = 200;

const normalizeText = (value: unknown) => String(value ?? '').trim();

const parseAmount = (value: unknown) => {
  const amount = Number(value);
  return Number.isFinite(amount) ? Math.round(amount) : 0;
};

const parseAnalyzed = (value: unknown) => {
  if (typeof value === 'boolean') {
    return value;
  }

  if (typeof value === 'number') {
    return value > 0;
  }

  return String(value ?? '').toLowerCase() === 'true';
};

const ensureReceiptsTable = async (env: any) => {
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS receipts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      user TEXT NOT NULL,
      date TEXT NOT NULL,
      data_url TEXT NOT NULL,
      amount INTEGER DEFAULT 0,
      items TEXT DEFAULT '',
      purchase_date TEXT DEFAULT '',
      category TEXT DEFAULT '기타',
      analyzed INTEGER DEFAULT 0,
      merchant TEXT DEFAULT '',
      created_at INTEGER NOT NULL
    )
  `).run();
};

const mapReceiptRow = (row: any) => ({
  id: Number(row.id),
  name: String(row.name ?? ''),
  user: String(row.user ?? ''),
  date: String(row.date ?? ''),
  dataUrl: String(row.data_url ?? ''),
  amount: Number(row.amount ?? 0),
  items: String(row.items ?? ''),
  purchaseDate: String(row.purchase_date ?? ''),
  category: String(row.category ?? '기타'),
  analyzed: Boolean(row.analyzed),
  merchant: String(row.merchant ?? ''),
});

export const onRequestGet = async (context: any) => {
  try {
    const { env } = context;
    await ensureReceiptsTable(env);

    const results = await env.DB.prepare(
      `SELECT id, name, user, date, data_url, amount, items, purchase_date, category, analyzed, merchant
       FROM receipts
       ORDER BY created_at DESC, id DESC
       LIMIT 200`
    ).all();

    return successResponse((results.results || []).map(mapReceiptRow));
  } catch (error: any) {
    return errorResponse(error.message);
  }
};

export const onRequestPost = async (context: any) => {
  try {
    const { env, request } = context;
    await ensureReceiptsTable(env);

    const body = await request.json() as any;
    const user = normalizeText(body.user);
    const name = normalizeText(body.name);
    const date = normalizeText(body.date);
    const dataUrl = normalizeText(body.dataUrl);
    const amount = parseAmount(body.amount);
    const items = normalizeText(body.items);
    const purchaseDate = normalizeText(body.purchaseDate);
    const category = normalizeText(body.category) || '기타';
    const analyzed = parseAnalyzed(body.analyzed);
    const merchant = normalizeText(body.merchant);

    if (!user) {
      return errorResponse('영수증 등록에는 로그인한 회원 이름이 필요합니다.', 400);
    }

    if (!name) {
      return errorResponse('영수증 파일 이름이 필요합니다.', 400);
    }

    if (!date) {
      return errorResponse('영수증 등록일이 필요합니다.', 400);
    }

    if (!dataUrl) {
      return errorResponse('영수증 이미지가 필요합니다.', 400);
    }

    if (name.length > MAX_RECEIPT_NAME_LENGTH) {
      return errorResponse('영수증 파일 이름이 너무 깁니다.', 400);
    }

    if (dataUrl.length > MAX_RECEIPT_URL_LENGTH) {
      return errorResponse('영수증 이미지가 너무 큽니다.', 400);
    }

    if (items.length > MAX_RECEIPT_ITEMS_LENGTH) {
      return errorResponse('영수증 항목 내용이 너무 깁니다.', 400);
    }

    if (category.length > MAX_RECEIPT_CATEGORY_LENGTH) {
      return errorResponse('영수증 분류가 너무 깁니다.', 400);
    }

    if (merchant.length > MAX_RECEIPT_MERCHANT_LENGTH) {
      return errorResponse('가맹점 이름이 너무 깁니다.', 400);
    }

    const existing = await env.DB.prepare(
      `SELECT id, name, user, date, data_url, amount, items, purchase_date, category, analyzed, merchant
       FROM receipts
       WHERE user = ? AND data_url = ?
       LIMIT 1`
    ).bind(user, dataUrl).first();

    if (existing) {
      return successResponse(mapReceiptRow(existing));
    }

    const now = Date.now();
    const inserted = await env.DB.prepare(
      `INSERT INTO receipts (name, user, date, data_url, amount, items, purchase_date, category, analyzed, merchant, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      name,
      user,
      date,
      dataUrl,
      amount,
      items,
      purchaseDate,
      category,
      analyzed ? 1 : 0,
      merchant,
      now
    ).run();

    return successResponse({
      id: inserted.meta?.last_row_id ?? null,
      name,
      user,
      date,
      dataUrl,
      amount,
      items,
      purchaseDate,
      category,
      analyzed,
      merchant,
    });
  } catch (error: any) {
    return errorResponse(error.message);
  }
};

export const onRequestPut = async (context: any) => {
  try {
    const { env, request } = context;
    await ensureReceiptsTable(env);

    const body = await request.json() as any;

    // Allow admin OR original uploader
    const isAdminUser = await verifyAdmin(request, env);
    const requestUser = String(body.user || '').trim();
    if (!isAdminUser) {
      // Check if the requester is the owner
      const existing = await env.DB.prepare('SELECT user FROM receipts WHERE id = ?').bind(Number(body.id)).first() as any;
      if (!existing || existing.user !== requestUser) {
        return unauthorizedResponse();
      }
    }
    const id = Number(body.id);
    const user = normalizeText(body.user);
    const name = normalizeText(body.name);
    const date = normalizeText(body.date);
    const dataUrl = normalizeText(body.dataUrl);
    const amount = parseAmount(body.amount);
    const items = normalizeText(body.items);
    const purchaseDate = normalizeText(body.purchaseDate);
    const category = normalizeText(body.category) || '기타';
    const analyzed = parseAnalyzed(body.analyzed);
    const merchant = normalizeText(body.merchant);

    if (!Number.isFinite(id) || id <= 0) {
      return errorResponse('영수증 ID가 올바르지 않습니다.', 400);
    }

    if (!user) {
      return errorResponse('영수증 등록자 정보가 필요합니다.', 400);
    }

    if (!name || !date || !dataUrl) {
      return errorResponse('필수 영수증 정보가 누락되었습니다.', 400);
    }

    if (name.length > MAX_RECEIPT_NAME_LENGTH) {
      return errorResponse('영수증 파일 이름이 너무 깁니다.', 400);
    }

    if (dataUrl.length > MAX_RECEIPT_URL_LENGTH) {
      return errorResponse('영수증 이미지가 너무 큽니다.', 400);
    }

    if (items.length > MAX_RECEIPT_ITEMS_LENGTH) {
      return errorResponse('영수증 항목 내용이 너무 깁니다.', 400);
    }

    if (category.length > MAX_RECEIPT_CATEGORY_LENGTH) {
      return errorResponse('영수증 분류가 너무 깁니다.', 400);
    }

    if (merchant.length > MAX_RECEIPT_MERCHANT_LENGTH) {
      return errorResponse('가맹점 이름이 너무 깁니다.', 400);
    }

    await env.DB.prepare(
      `UPDATE receipts
       SET name = ?, user = ?, date = ?, data_url = ?, amount = ?, items = ?, purchase_date = ?, category = ?, analyzed = ?, merchant = ?
       WHERE id = ?`
    ).bind(
      name,
      user,
      date,
      dataUrl,
      amount,
      items,
      purchaseDate,
      category,
      analyzed ? 1 : 0,
      merchant,
      id
    ).run();

    return successResponse({
      id,
      name,
      user,
      date,
      dataUrl,
      amount,
      items,
      purchaseDate,
      category,
      analyzed,
      merchant,
    });
  } catch (error: any) {
    return errorResponse(error.message);
  }
};


// DELETE: 영수증 삭제 (올린사람 또는 관리자)
export const onRequestDelete = async (context: any) => {
  try {
    const { env, request } = context;
    await ensureReceiptsTable(env);

    const url = new URL(request.url);
    const id = Number(url.searchParams.get('id'));
    const requestUser = url.searchParams.get('user') || '';

    if (!Number.isFinite(id) || id <= 0) {
      return errorResponse('영수증 ID가 올바르지 않습니다.', 400);
    }

    // Check if receipt exists
    const existing = await env.DB.prepare(
      'SELECT user FROM receipts WHERE id = ?'
    ).bind(id).first() as any;

    if (!existing) {
      return errorResponse('영수증을 찾을 수 없습니다.', 404);
    }

    // Allow: admin OR the original uploader
    const isAdminUser = await verifyAdmin(request, env);
    const isOwner = existing.user === requestUser;

    if (!isAdminUser && !isOwner) {
      return unauthorizedResponse();
    }

    await env.DB.prepare('DELETE FROM receipts WHERE id = ?').bind(id).run();
    return successResponse({ deleted: true, id });
  } catch (error: any) {
    return errorResponse(error.message);
  }
};
