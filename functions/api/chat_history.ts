import { verifyAdmin, unauthorizedResponse, errorResponse, successResponse, Env } from "./_utils";

export const onRequestGet: PagesFunction<Env> = async (context) => {
    try {
        const { env, request } = context;
        // Ensure table exists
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

        const url = new URL(request.url);
        const userName = url.searchParams.get("user");
        const isAdmin = url.searchParams.get("admin") === "true";

        if (!userName && !isAdmin) {
            return errorResponse("User name or admin flag is required", 400);
        }

        if (isAdmin) {
            // Admin authentication check
            if (!(await verifyAdmin(request, env))) {
                return unauthorizedResponse();
            }
        }

        let query = "";
        let params: any[] = [];

        if (isAdmin) {
            // Fetch all logs for admin, grouped by user
            query = "SELECT * FROM chat_logs WHERE role IN ('user', 'assistant') ORDER BY user, timestamp ASC";
        } else {
            // Fetch logs for a specific user
            query = "SELECT * FROM chat_logs WHERE user = ? AND role IN ('user', 'assistant') ORDER BY timestamp ASC";
            params = [userName];
        }

        const { results } = await env.DB.prepare(query).bind(...params).all();
        return successResponse(results);
    } catch (e: any) {
        return errorResponse(e.message);
    }
};

export const onRequestDelete: PagesFunction<Env> = async (context) => {
    try {
        const { env, request } = context;
        const url = new URL(request.url);
        const userName = url.searchParams.get("user");

        if (!userName) {
            return errorResponse("User name is required", 400);
        }

        // Ideally, we'd check if the user is deleting their own history or is an admin.
        // For now, at least we have the name. In a more robust system, we'd check a session token.

        await env.DB.prepare("DELETE FROM chat_logs WHERE user = ?").bind(userName).run();
        return successResponse();
    } catch (e: any) {
        return errorResponse(e.message);
    }
};
