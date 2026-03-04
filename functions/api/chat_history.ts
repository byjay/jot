interface Env {
    DB: any;
}

export const onRequestGet = async (context: { env: Env, request: Request }) => {
    try {
        // Ensure table exists
        if (context.env.DB) {
            await context.env.DB.prepare(`
                CREATE TABLE IF NOT EXISTS chat_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user TEXT NOT NULL,
                    role TEXT NOT NULL,
                    content TEXT NOT NULL,
                    provider TEXT,
                    timestamp INTEGER NOT NULL
                )
            `).run();
        }

        const url = new URL(context.request.url);
        const userName = url.searchParams.get("user");
        const isAdmin = url.searchParams.get("admin") === "true";

        if (!userName && !isAdmin) {
            return new Response(JSON.stringify({ error: "User name or admin flag is required" }), { status: 400 });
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

        const { results } = await context.env.DB.prepare(query).bind(...params).all();

        return new Response(JSON.stringify(results), {
            headers: { "Content-Type": "application/json" }
        });
    } catch (e: any) {
        return new Response(JSON.stringify({ error: e.message }), { status: 500 });
    }
};

export const onRequestDelete = async (context: { env: Env, request: Request }) => {
    try {
        const url = new URL(context.request.url);
        const userName = url.searchParams.get("user");

        if (!userName) {
            return new Response(JSON.stringify({ error: "User name is required" }), { status: 400 });
        }

        await context.env.DB.prepare("DELETE FROM chat_logs WHERE user = ?").bind(userName).run();

        return new Response(JSON.stringify({ success: true }), {
            headers: { "Content-Type": "application/json" }
        });
    } catch (e: any) {
        return new Response(JSON.stringify({ error: e.message }), { status: 500 });
    }
};
