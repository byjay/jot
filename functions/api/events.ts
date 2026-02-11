interface Env {
    DB: D1Database;
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
    try {
        const { results } = await context.env.DB.prepare(
            "SELECT * FROM events ORDER BY timestamp DESC"
        ).all();
        return new Response(JSON.stringify(results), { headers: { "Content-Type": "application/json" } });
    } catch (e: any) {
        return new Response(JSON.stringify({ error: e.message }), { status: 500 });
    }
};

export const onRequestPost: PagesFunction<Env> = async (context) => {
    try {
        const body: any = await context.request.json();
        const { user, date, title } = body;
        const timestamp = Date.now();
        await context.env.DB.prepare(
            "INSERT INTO events (user, date, title, timestamp) VALUES (?, ?, ?, ?)"
        ).bind(user, date, title, timestamp).run();
        return new Response(JSON.stringify({ success: true }), { headers: { "Content-Type": "application/json" } });
    } catch (e: any) {
        return new Response(JSON.stringify({ error: e.message }), { status: 500 });
    }
};

export const onRequestDelete: PagesFunction<Env> = async (context) => {
    try {
        const url = new URL(context.request.url);
        const id = url.searchParams.get("id");

        let finalId = id;
        if (!finalId) {
            try {
                const body: any = await context.request.json();
                finalId = body?.id;
            } catch { }
        }

        if (!finalId) throw new Error("ID required");

        await context.env.DB.prepare(
            "DELETE FROM events WHERE id = ?"
        ).bind(finalId).run();
        return new Response(JSON.stringify({ success: true }), { headers: { "Content-Type": "application/json" } });
    } catch (e: any) {
        return new Response(JSON.stringify({ error: e.message }), { status: 500 });
    }
};
