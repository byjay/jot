import { verifyAdmin, unauthorizedResponse, errorResponse, successResponse, Env } from "./_utils";
import { isAdditionalNoticeWriterName, resolveLoginMemberName } from "../../services/memberAccess";
import { sendNoticeCreatedNotification } from "./kakaoNotifyHelpers";

const NOTICE_WRITER_HEADER = "X-Notice-Writer";

const getDelegatedNoticeWriter = (request: Request) => {
    const writer = resolveLoginMemberName(request.headers.get(NOTICE_WRITER_HEADER));
    return isAdditionalNoticeWriterName(writer) ? writer : null;
};

export const onRequestGet = async (context: any) => {
    try {
        const { results } = await context.env.DB.prepare(
            "SELECT * FROM notices ORDER BY timestamp DESC"
        ).all();
        return successResponse(results);
    } catch (e: any) {
        return errorResponse(e.message);
    }
};

export const onRequestPost = async (context: any) => {
    try {
        const { env, request } = context;
        const body = await request.json() as any;
        const { user, content, date, type, meetingDate, meetingTime, meetingLocation,
                expiredAt, settlementData, receiptUrls, targetAmount, memberCount, perMemberAmount } = body;
        const isAuthorizedAdmin = await verifyAdmin(request, env);
        const delegatedWriter = getDelegatedNoticeWriter(request);
        const requestedUser = resolveLoginMemberName(user);

        if (!String(content ?? "").trim()) {
            return errorResponse("Content required", 400);
        }

        if (!isAuthorizedAdmin && (!delegatedWriter || !requestedUser || delegatedWriter !== requestedUser)) {
            return unauthorizedResponse();
        }

        const noticeUser = isAuthorizedAdmin
            ? (requestedUser ?? String(user ?? "").trim())
            : delegatedWriter;
        const timestamp = Date.now();

        await env.DB.prepare(
            "INSERT INTO notices (user, content, date, timestamp, type, meetingDate, meetingTime, meetingLocation, expiredAt, settlementData, receiptUrls, targetAmount, memberCount, perMemberAmount) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
        ).bind(
            noticeUser,
            String(content).trim(),
            date,
            timestamp,
            type || 'general',
            meetingDate || null,
            meetingTime || null,
            meetingLocation || null,
            expiredAt !== undefined && expiredAt !== null ? Number(expiredAt) : null,
            settlementData ? String(settlementData) : null,
            receiptUrls ? String(receiptUrls) : null,
            targetAmount !== undefined && targetAmount !== null ? Number(targetAmount) : null,
            memberCount !== undefined && memberCount !== null ? Number(memberCount) : null,
            perMemberAmount !== undefined && perMemberAmount !== null ? Number(perMemberAmount) : null
        ).run();

        const notification = await sendNoticeCreatedNotification(env, {
            user: noticeUser,
            content: String(content).trim(),
            date,
            type: type || 'general',
            meetingDate: meetingDate || null,
            meetingTime: meetingTime || null,
            meetingLocation: meetingLocation || null,
        }).catch((error: any) => ({
            success: [],
            failed: [error?.message || '카카오 알림 발송 실패']
        }));

        return successResponse({ success: true, notification });
    } catch (e: any) {
        return errorResponse(e.message);
    }
};

export const onRequestDelete = async (context: any) => {
    try {
        const { env, request } = context;
        const isAuthorizedAdmin = await verifyAdmin(request, env);
        const delegatedWriter = getDelegatedNoticeWriter(request);

        const url = new URL(request.url);
        const id = url.searchParams.get('id');
        const deleteAll = url.searchParams.get('all') === 'true' || id === 'all';

        if (deleteAll) {
            if (!isAuthorizedAdmin) {
                return unauthorizedResponse();
            }

            await env.DB.prepare("DELETE FROM notices").run();
            return successResponse({ success: true, deleted: 'all' });
        }

        if (!id) {
            return errorResponse("ID required", 400);
        }

        if (!isAuthorizedAdmin) {
            if (!delegatedWriter) {
                return unauthorizedResponse();
            }

            const notice = await env.DB.prepare(
                "SELECT user FROM notices WHERE id = ?"
            ).bind(id).first() as { user?: string } | null;

            if (!notice?.user) {
                return errorResponse("Notice not found", 404);
            }

            if (resolveLoginMemberName(notice.user) !== delegatedWriter) {
                return unauthorizedResponse();
            }
        }

        await env.DB.prepare(
            "DELETE FROM notices WHERE id = ?"
        ).bind(id).run();

        return successResponse();
    } catch (e: any) {
        return errorResponse(e.message);
    }
};

export const onRequestPut = async (context: any) => {
    try {
        const { env, request } = context;
        const isAuthorizedAdmin = await verifyAdmin(request, env);
        const delegatedWriter = getDelegatedNoticeWriter(request);
        const url = new URL(request.url);
        const body = await request.json() as any;
        const id = Number(url.searchParams.get('id') || body.id);
        const requestedUser = resolveLoginMemberName(body.user);
        const content = String(body.content ?? '').trim();

        if (!Number.isFinite(id) || id <= 0) {
            return errorResponse("ID required", 400);
        }

        if (!content) {
            return errorResponse("Content required", 400);
        }

        if (!isAuthorizedAdmin) {
            if (!delegatedWriter) {
                return unauthorizedResponse();
            }

            const notice = await env.DB.prepare(
                "SELECT user FROM notices WHERE id = ?"
            ).bind(id).first() as { user?: string } | null;

            if (!notice?.user) {
                return errorResponse("Notice not found", 404);
            }

            if (resolveLoginMemberName(notice.user) !== delegatedWriter) {
                return unauthorizedResponse();
            }
        }

        const noticeUser = isAuthorizedAdmin
            ? (requestedUser ?? String(body.user ?? '').trim())
            : delegatedWriter;

        const { expiredAt, settlementData, receiptUrls, targetAmount, memberCount, perMemberAmount } = body;

        await env.DB.prepare(
            "UPDATE notices SET user = ?, content = ?, date = ?, type = ?, meetingDate = ?, meetingTime = ?, meetingLocation = ?, expiredAt = ?, settlementData = ?, receiptUrls = ?, targetAmount = ?, memberCount = ?, perMemberAmount = ? WHERE id = ?"
        ).bind(
            noticeUser,
            content,
            String(body.date ?? '').trim(),
            body.type || 'general',
            body.meetingDate || null,
            body.meetingTime || null,
            body.meetingLocation || null,
            expiredAt !== undefined && expiredAt !== null ? Number(expiredAt) : null,
            settlementData ? String(settlementData) : null,
            receiptUrls ? String(receiptUrls) : null,
            targetAmount !== undefined && targetAmount !== null ? Number(targetAmount) : null,
            memberCount !== undefined && memberCount !== null ? Number(memberCount) : null,
            perMemberAmount !== undefined && perMemberAmount !== null ? Number(perMemberAmount) : null,
            id
        ).run();

        return successResponse({ success: true, id });
    } catch (e: any) {
        return errorResponse(e.message);
    }
};
