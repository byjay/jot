import { verifyAdmin, unauthorizedResponse, errorResponse, successResponse, Env } from "./_utils";

const ensureLogTables = async (env: Env) => {
    await env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS activity_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user TEXT NOT NULL,
            action TEXT NOT NULL,
            metadata TEXT,
            timestamp INTEGER NOT NULL
        )
    `).run();

    await env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS chat_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user TEXT NOT NULL,
            role TEXT NOT NULL,
            content TEXT NOT NULL,
            provider TEXT,
            timestamp INTEGER NOT NULL
        )
    `).run();
};

export const onRequest = async (context: any) => {
    const { request, env } = context;
    const url = new URL(request.url);

    await ensureLogTables(env);

    // GET: Fetch logs (Admin only, except for presence)
    if (request.method === "GET") {
        const type = url.searchParams.get("type");

        // Public access for presence
        if (type === "presence") {
            try {
                const tenMinutesAgo = Date.now() - (10 * 60 * 1000);
                const resetRow = await env.DB.prepare(
                    "SELECT MAX(timestamp) AS resetAt FROM activity_logs WHERE action = ?"
                ).bind("FORCE_LOGOUT_ALL").first();
                const activeUsers = await env.DB.prepare(
                    "SELECT DISTINCT user FROM activity_logs WHERE action = ? AND timestamp > ? ORDER BY timestamp DESC"
                ).bind("presence", tenMinutesAgo).all();

                return successResponse({
                    users: activeUsers.results.map((r: any) => r.user),
                    resetAt: Number(resetRow?.resetAt || 0)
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

    if (request.method === "DELETE") {
        if (!(await verifyAdmin(request, env))) {
            return unauthorizedResponse();
        }

        const type = url.searchParams.get("type");

        if (type === "all") {
            try {
                await env.DB.batch([
                    env.DB.prepare("DELETE FROM activity_logs"),
                    env.DB.prepare("DELETE FROM chat_logs"),
                    env.DB.prepare(
                        "INSERT INTO activity_logs (user, action, metadata, timestamp) VALUES (?, ?, ?, ?)"
                    ).bind("SYSTEM", "LOGS_CLEARED", JSON.stringify({ clearedAt: Date.now() }), Date.now())
                ]);
                return successResponse({ success: true, message: "모든 활동 및 채팅 기록이 삭제되었습니다." });
            } catch (e: any) {
                return errorResponse(e.message);
            }
        }

        if (type !== "presence") {
            return errorResponse("Unsupported reset type", 400);
        }

        try {
            const resetAt = Date.now();
            await env.DB.batch([
                env.DB.prepare("DELETE FROM activity_logs WHERE action = ?").bind("presence"),
                env.DB.prepare(
                    "INSERT INTO activity_logs (user, action, metadata, timestamp) VALUES (?, ?, ?, ?)"
                ).bind("ADMIN", "FORCE_LOGOUT_ALL", JSON.stringify({ type: "presence-reset" }), resetAt)
            ]);

            return successResponse({ success: true, resetAt });
        } catch (e: any) {
            return errorResponse(e.message);
        }
    }

    return new Response("Method not allowed", { status: 405 });
};
