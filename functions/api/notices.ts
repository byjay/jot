interface Env {
    DB: any;
}

export const onRequestGet = async (context: any) => {
    try {
        const { results } = await context.env.DB.prepare(
            "SELECT * FROM notices ORDER BY timestamp DESC"
        ).all();
        return new Response(JSON.stringify(results), {
            headers: { "Content-Type": "application/json" }
        });
    } catch (e: any) {
        return new Response(JSON.stringify({ error: e.message }), { status: 500 });
    }
};

export const onRequestPost = async (context: any) => {
    try {
        const body = await context.request.json() as any;
        const { user, content, date, type, meetingDate, meetingTime, meetingLocation } = body;
        const timestamp = Date.now();

        await context.env.DB.prepare(
            "INSERT INTO notices (user, content, date, timestamp, type, meetingDate, meetingTime, meetingLocation) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
        ).bind(user, content, date, timestamp, type || 'general', meetingDate || null, meetingTime || null, meetingLocation || null).run();

        return new Response(JSON.stringify({ success: true }), {
            headers: { "Content-Type": "application/json" }
        });
    } catch (e: any) {
        return new Response(JSON.stringify({ error: e.message }), { status: 500 });
    }
};

export const onRequestDelete = async (context: any) => {
    try {
        const url = new URL(context.request.url);
        const id = url.searchParams.get('id');

        if (!id) {
            return new Response("ID required", { status: 400 });
        }

        await context.env.DB.prepare(
            "DELETE FROM notices WHERE id = ?"
        ).bind(id).run();

        return new Response(JSON.stringify({ success: true }), {
            headers: { "Content-Type": "application/json" }
        });
    } catch (e: any) {
        return new Response(JSON.stringify({ error: e.message }), { status: 500 });
    }
};
