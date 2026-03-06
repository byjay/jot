import { verifyAdmin, unauthorizedResponse, errorResponse, successResponse } from "./_utils";

export const onRequestGet = async (context: any) => {
    try {
        const { env } = context;

        // Auto-cleanup expired data (> 3 months)
        await env.DB.prepare("DELETE FROM claims WHERE expired_at < ?").bind(Date.now()).run();

        const results = await env.DB.prepare(
            "SELECT * FROM claims ORDER BY created_at DESC LIMIT 50"
        ).all();

        return successResponse(results.results);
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
        const { user, content, amount, receipt_url } = body;

        const now = Date.now();
        const threeMonths = 90 * 24 * 60 * 60 * 1000;
        const expired_at = now + threeMonths;

        await env.DB.prepare(
            "INSERT INTO claims (user, content, amount, receipt_url, created_at, expired_at) VALUES (?, ?, ?, ?, ?, ?)"
        ).bind(user, content, amount, receipt_url, now, expired_at).run();

        return successResponse();
    } catch (e: any) {
        return errorResponse(e.message);
    }
};

export const onRequestPatch = async (context: any) => {
    try {
        const { env, request } = context;

        // Security check
        if (!(await verifyAdmin(request, env))) {
            return unauthorizedResponse();
        }

        const body = await request.json() as any;
        const { id, status } = body;

        await env.DB.prepare(
            "UPDATE claims SET status = ? WHERE id = ?"
        ).bind(status, id).run();

        return successResponse();
    } catch (e: any) {
        return errorResponse(e.message);
    }
};
