import { verifyAdmin, unauthorizedResponse, errorResponse, successResponse, Env } from "./_utils";
import { sendNoticeCreatedNotification } from "./kakaoNotifyHelpers";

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

        // Security check
        if (!(await verifyAdmin(request, env))) {
            return unauthorizedResponse();
        }

        const body = await request.json() as any;
        const { user, content, date, type, meetingDate, meetingTime, meetingLocation } = body;
        const timestamp = Date.now();

        await env.DB.prepare(
            "INSERT INTO notices (user, content, date, timestamp, type, meetingDate, meetingTime, meetingLocation) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
        ).bind(user, content, date, timestamp, type || 'general', meetingDate || null, meetingTime || null, meetingLocation || null).run();

        const notification = await sendNoticeCreatedNotification(env, {
            user,
            content,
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

        // Security check
        if (!(await verifyAdmin(request, env))) {
            return unauthorizedResponse();
        }

        const url = new URL(request.url);
        const id = url.searchParams.get('id');

        if (!id) {
            return errorResponse("ID required", 400);
        }

        await env.DB.prepare(
            "DELETE FROM notices WHERE id = ?"
        ).bind(id).run();

        return successResponse();
    } catch (e: any) {
        return errorResponse(e.message);
    }
};
