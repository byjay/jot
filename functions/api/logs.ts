interface Env {
    DB: D1Database;
    ADMIN_PASSWORD?: string;
}

export const onRequest = async (context: any) => {
    const { request, env } = context;
    const url = new URL(request.url);

    // GET: Fetch logs (Admin only, except for presence)
    if (request.method === "GET") {
        const type = url.searchParams.get("type");
        const password = url.searchParams.get("password");

        // Public access for presence
        if (type === "presence") {
            try {
                const tenMinutesAgo = Date.now() - (10 * 60 * 1000);
                const activeUsers = await env.DB.prepare(
                    "SELECT DISTINCT user FROM activity_logs WHERE timestamp > ? ORDER BY timestamp DESC"
                ).bind(tenMinutesAgo).all();

                return new Response(JSON.stringify({
                    users: activeUsers.results.map((r: any) => r.user)
                }), {
                    headers: { "Content-Type": "application/json" }
                });
            } catch (e: any) {
                return new Response(JSON.stringify({ error: e.message }), { status: 500 });
            }
        }

        if (password !== env.ADMIN_PASSWORD) {
            return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
        }

        try {
            const activityLogs = await env.DB.prepare("SELECT * FROM activity_logs ORDER BY timestamp DESC LIMIT 200").all();
            const chatLogs = await env.DB.prepare("SELECT * FROM chat_logs ORDER BY timestamp DESC LIMIT 200").all();

            return new Response(JSON.stringify({
                activity: activityLogs.results,
                chat: chatLogs.results
            }), {
                headers: { "Content-Type": "application/json" }
            });
        } catch (e: any) {
            return new Response(JSON.stringify({ error: e.message }), { status: 500 });
        }
    }

    // POST: Create activity log
    if (request.method === "POST") {
        try {
            const { user, action, metadata } = await request.json() as any;
            if (!user || !action) {
                return new Response(JSON.stringify({ error: "Missing fields" }), { status: 400 });
            }

            await env.DB.prepare(
                "INSERT INTO activity_logs (user, action, metadata, timestamp) VALUES (?, ?, ?, ?)"
            ).bind(user, action, metadata ? JSON.stringify(metadata) : null, Date.now()).run();

            return new Response(JSON.stringify({ success: true }), {
                headers: { "Content-Type": "application/json" }
            });
        } catch (e: any) {
            return new Response(JSON.stringify({ error: e.message }), { status: 500 });
        }
    }

    return new Response("Method not allowed", { status: 405 });
};
