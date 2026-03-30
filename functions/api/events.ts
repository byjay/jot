import { verifyAdmin, unauthorizedResponse, errorResponse, successResponse, Env } from "./_utils";
import { sendEventCreatedNotification } from "./kakaoNotifyHelpers";

export const onRequestGet: PagesFunction<Env> = async (context) => {
    try {
        const { results } = await context.env.DB.prepare(
            "SELECT * FROM events ORDER BY timestamp DESC"
        ).all();
        return successResponse(results);
    } catch (e: any) {
        return errorResponse(e.message);
    }
};

export const onRequestPost: PagesFunction<Env> = async (context) => {
    try {
        const { env, request } = context;

        // Security check
        if (!(await verifyAdmin(request, env))) {
            return unauthorizedResponse();
        }

        const body: any = await request.json();
        const { user, date, title } = body;
        const timestamp = Date.now();
        await env.DB.prepare(
            "INSERT INTO events (user, date, title, timestamp) VALUES (?, ?, ?, ?)"
        ).bind(user, date, title, timestamp).run();

        const notification = await sendEventCreatedNotification(env, {
            user,
            date,
            title,
        }).catch((error: any) => ({
            success: [],
            failed: [error?.message || '카카오 알림 발송 실패']
        }));

        return successResponse({ success: true, notification });
    } catch (e: any) {
        return errorResponse(e.message);
    }
};

export const onRequestDelete: PagesFunction<Env> = async (context) => {
    try {
        const { env, request } = context;

        // Security check
        if (!(await verifyAdmin(request, env))) {
            return unauthorizedResponse();
        }

        const url = new URL(request.url);
        const id = url.searchParams.get("id");

        let finalId = id;
        if (!finalId) {
            try {
                const body: any = await request.json();
                finalId = body?.id;
            } catch { }
        }

        if (!finalId) throw new Error("ID required");

        await env.DB.prepare(
            "DELETE FROM events WHERE id = ?"
        ).bind(finalId).run();
        return successResponse();
    } catch (e: any) {
        return errorResponse(e.message);
    }
};

export const onRequestPut: PagesFunction<Env> = async (context) => {
    try {
        const { env, request } = context;

        if (!(await verifyAdmin(request, env))) {
            return unauthorizedResponse();
        }

        const url = new URL(request.url);
        const body: any = await request.json();
        const id = Number(url.searchParams.get("id") || body.id);
        const user = String(body.user ?? '').trim();
        const date = String(body.date ?? '').trim();
        const title = String(body.title ?? '').trim();

        if (!Number.isFinite(id) || id <= 0) {
            return errorResponse("ID required", 400);
        }

        if (!title) {
            return errorResponse("Title required", 400);
        }

        if (!date) {
            return errorResponse("Date required", 400);
        }

        if (!user) {
            return errorResponse("User required", 400);
        }

        await env.DB.prepare(
            "UPDATE events SET user = ?, date = ?, title = ? WHERE id = ?"
        ).bind(user, date, title, id).run();

        return successResponse({ success: true, id });
    } catch (e: any) {
        return errorResponse(e.message);
    }
};
