export const onRequestGet = async (context: any) => {
    try {
        const { env } = context;

        // Auto-cleanup expired data (> 3 months)
        await env.DB.prepare("DELETE FROM claims WHERE expired_at < ?").bind(Date.now()).run();

        const results = await env.DB.prepare(
            "SELECT * FROM claims ORDER BY created_at DESC LIMIT 50"
        ).all();

        return new Response(JSON.stringify(results.results), {
            headers: { "Content-Type": "application/json" }
        });
    } catch (e: any) {
        return new Response(JSON.stringify({ error: e.message }), { status: 500 });
    }
};

export const onRequestPost = async (context: any) => {
    try {
        const { env, request } = context;
        const body = await request.json() as any;
        const { user, content, amount, receipt_url } = body;

        const now = Date.now();
        const threeMonths = 90 * 24 * 60 * 60 * 1000;
        const expired_at = now + threeMonths;

        await env.DB.prepare(
            "INSERT INTO claims (user, content, amount, receipt_url, created_at, expired_at) VALUES (?, ?, ?, ?, ?, ?)"
        ).bind(user, content, amount, receipt_url, now, expired_at).run();

        return new Response(JSON.stringify({ success: true }), {
            headers: { "Content-Type": "application/json" }
        });
    } catch (e: any) {
        return new Response(JSON.stringify({ error: e.message }), { status: 500 });
    }
};

export const onRequestPatch = async (context: any) => {
    try {
        const { env, request } = context;
        const body = await request.json() as any;
        const { id, status } = body;

        await env.DB.prepare(
            "UPDATE claims SET status = ? WHERE id = ?"
        ).bind(status, id).run();

        return new Response(JSON.stringify({ success: true }), {
            headers: { "Content-Type": "application/json" }
        });
    } catch (e: any) {
        return new Response(JSON.stringify({ error: e.message }), { status: 500 });
    }
};
