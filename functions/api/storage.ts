interface Env {
    DB: D1Database;
}

// GET /api/storage?key=ledger
export const onRequestGet: PagesFunction<Env> = async (context) => {
    const url = new URL(context.request.url);
    const key = url.searchParams.get("key");

    if (!key) {
        return new Response("Missing key", { status: 400 });
    }

    try {
        const stmt = context.env.DB.prepare("SELECT value FROM storage WHERE key = ?");
        const result = await stmt.bind(key).first("value");

        if (!result) {
            return new Response(JSON.stringify([]), { headers: { "Content-Type": "application/json" } });
        }

        return new Response(result as string, {
            headers: { "Content-Type": "application/json" }
        });
    } catch (err) {
        return new Response(JSON.stringify([]), { headers: { "Content-Type": "application/json" } });
    }
}

// POST /api/storage
// Body: { key: "ledger", value: [...] }
export const onRequestPost: PagesFunction<Env> = async (context) => {
    try {
        const { key, value } = await context.request.json() as { key: string, value: any };

        if (!key || value === undefined) {
            return new Response("Missing key or value", { status: 400 });
        }

        const jsonString = JSON.stringify(value);

        // D1 "UPSERT" logic
        // SQLite: INSERT OR REPLACE INTO storage (key, value) VALUES (?, ?)
        const stmt = context.env.DB.prepare(
            "INSERT OR REPLACE INTO storage (key, value) VALUES (?, ?)"
        );

        await stmt.bind(key, jsonString).run();

        return new Response("Saved", { status: 200 });
    } catch (err) {
        return new Response(`Error: ${err}`, { status: 500 });
    }
}
