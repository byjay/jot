import { verifyAdmin, unauthorizedResponse, errorResponse, successResponse, Env } from "./_utils";

export const onRequest = async (context: any) => {
    const { request, env } = context;
    const url = new URL(request.url);

    // GET: Fetch logs (Admin only, except for presence)
    if (request.method === "GET") {
        const type = url.searchParams.get("type");

        // Public access for presence
        if (type === "presence") {
            try {
                const tenMinutesAgo = Date.now() - (10 * 60 * 1000);
                const activeUsers = await env.DB.prepare(
                    "SELECT DISTINCT user FROM activity_logs WHERE timestamp > ? ORDER BY timestamp DESC"
                ).bind(tenMinutesAgo).all();

                return successResponse({
                    users: activeUsers.results.map((r: any) => r.user)
                });
            } catch (e: any) {
                return errorResponse(e.message);
            }
        }

        // Admin check for full logs
        if (!(await verifyAdmin(request, env))) {
            return unauthorizedResponse();
        }

        try {
            const activityLogs = await env.DB.prepare("SELECT * FROM activity_logs ORDER BY timestamp DESC LIMIT 200").all();
            const chatLogs = await env.DB.prepare("SELECT * FROM chat_logs ORDER BY timestamp DESC LIMIT 200").all();

            return successResponse({
                activity: activityLogs.results,
                chat: chatLogs.results
            });
        } catch (e: any) {
            return errorResponse(e.message);
        }
    }

    // POST: Create activity log
    if (request.method === "POST") {
        try {
            const { user, action, metadata } = await request.json() as any;
            if (!user || !action) {
                return errorResponse("Missing fields", 400);
            }

            await env.DB.prepare(
                "INSERT INTO activity_logs (user, action, metadata, timestamp) VALUES (?, ?, ?, ?)"
            ).bind(user, action, metadata ? JSON.stringify(metadata) : null, Date.now()).run();

            return successResponse();
        } catch (e: any) {
            return errorResponse(e.message);
        }
    }

    return new Response("Method not allowed", { status: 405 });
};
