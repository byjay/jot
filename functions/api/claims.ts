import { errorResponse, successResponse, unauthorizedResponse, verifyAdmin } from './_utils';

const MAX_CLAIM_CONTENT_LENGTH = 1_000;
const MAX_RECEIPT_URL_LENGTH = 6_000_000;

const normalizeText = (value: unknown) => String(value ?? '').trim();

const parseAmount = (value: unknown) => {
  const amount = Number(value);
  return Number.isFinite(amount) ? Math.round(amount) : NaN;
};

const ensureValidPayload = ({
  user,
  content,
  amount,
  receiptUrl
}: {
  user: string;
  content: string;
  amount: number;
  receiptUrl: string;
}) => {
  if (!user) {
    return '청구 등록자 정보가 필요합니다.';
  }

  if (!content) {
    return '청구 내용을 입력해주세요.';
  }

  if (content.length > MAX_CLAIM_CONTENT_LENGTH) {
    return '청구 내용이 너무 깁니다.';
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    return '청구 금액이 올바르지 않습니다.';
  }

  if (receiptUrl.length > MAX_RECEIPT_URL_LENGTH) {
    return '영수증 이미지가 너무 큽니다.';
  }

  return null;
};

export const onRequestGet = async (context: any) => {
  try {
    const { env } = context;

    await env.DB.prepare('DELETE FROM claims WHERE expired_at < ?').bind(Date.now()).run();

    const results = await env.DB.prepare(
      'SELECT id, user, content, amount, receipt_url, status, created_at FROM claims ORDER BY created_at DESC LIMIT 100'
    ).all();

    return successResponse(results.results || []);
  } catch (error: any) {
    return errorResponse(error.message);
  }
};

export const onRequestPost = async (context: any) => {
  try {
    const { env, request } = context;

    if (!(await verifyAdmin(request, env))) {
      return unauthorizedResponse();
    }

    const body = await request.json() as any;
    const user = normalizeText(body.user);
    const content = normalizeText(body.content);
    const amount = parseAmount(body.amount);
    const receiptUrl = normalizeText(body.receipt_url);

    const validationError = ensureValidPayload({ user, content, amount, receiptUrl });
    if (validationError) {
      return errorResponse(validationError, 400);
    }

    const now = Date.now();
    const expiredAt = now + (90 * 24 * 60 * 60 * 1000);

    const result = await env.DB.prepare(
      'INSERT INTO claims (user, content, amount, receipt_url, created_at, expired_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).bind(user, content, amount, receiptUrl, now, expiredAt).run();

    return successResponse({
      id: result.meta?.last_row_id ?? null,
      user,
      content,
      amount,
      receipt_url: receiptUrl,
      status: 'PENDING',
      created_at: now
    });
  } catch (error: any) {
    return errorResponse(error.message);
  }
};

export const onRequestPatch = async (context: any) => {
  try {
    const { env, request } = context;

    if (!(await verifyAdmin(request, env))) {
      return unauthorizedResponse();
    }

    const body = await request.json() as any;
    const id = Number(body.id);
    const status = normalizeText(body.status).toUpperCase();

    if (!Number.isFinite(id) || id <= 0) {
      return errorResponse('청구 ID가 올바르지 않습니다.', 400);
    }

    if (!['PENDING', 'COMPLETED'].includes(status)) {
      return errorResponse('청구 상태 값이 올바르지 않습니다.', 400);
    }

    const result = await env.DB.prepare(
      'UPDATE claims SET status = ? WHERE id = ?'
    ).bind(status, id).run();

    if (!result.meta?.changes) {
      return errorResponse('해당 청구 내역을 찾지 못했습니다.', 404);
    }

    return successResponse({ id, status });
  } catch (error: any) {
    return errorResponse(error.message);
  }
};

export const onRequestPut = async (context: any) => {
  try {
    const { env, request } = context;

    if (!(await verifyAdmin(request, env))) {
      return unauthorizedResponse();
    }

    const body = await request.json() as any;
    const id = Number(body.id);
    const user = normalizeText(body.user);
    const content = normalizeText(body.content);
    const amount = parseAmount(body.amount);
    const receiptUrl = normalizeText(body.receipt_url);
    const status = normalizeText(body.status || 'PENDING').toUpperCase();

    if (!Number.isFinite(id) || id <= 0) {
      return errorResponse('청구 ID가 올바르지 않습니다.', 400);
    }

    const validationError = ensureValidPayload({ user, content, amount, receiptUrl });
    if (validationError) {
      return errorResponse(validationError, 400);
    }

    if (!['PENDING', 'COMPLETED'].includes(status)) {
      return errorResponse('청구 상태 값이 올바르지 않습니다.', 400);
    }

    const result = await env.DB.prepare(
      'UPDATE claims SET user = ?, content = ?, amount = ?, receipt_url = ?, status = ? WHERE id = ?'
    ).bind(user, content, amount, receiptUrl, status, id).run();

    if (!result.meta?.changes) {
      return errorResponse('해당 청구 내역을 찾지 못했습니다.', 404);
    }

    return successResponse({
      id,
      user,
      content,
      amount,
      receipt_url: receiptUrl,
      status
    });
  } catch (error: any) {
    return errorResponse(error.message);
  }
};

export const onRequestDelete = async (context: any) => {
  try {
    const { env, request } = context;

    if (!(await verifyAdmin(request, env))) {
      return unauthorizedResponse();
    }

    const url = new URL(request.url);
    const id = Number(url.searchParams.get('id'));

    if (!Number.isFinite(id) || id <= 0) {
      return errorResponse('청구 ID가 올바르지 않습니다.', 400);
    }

    const result = await env.DB.prepare(
      'DELETE FROM claims WHERE id = ?'
    ).bind(id).run();

    if (!result.meta?.changes) {
      return errorResponse('해당 청구 내역을 찾지 못했습니다.', 404);
    }

    return successResponse({ success: true, id });
  } catch (error: any) {
    return errorResponse(error.message);
  }
};
