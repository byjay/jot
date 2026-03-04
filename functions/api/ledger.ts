interface Env {
    DB: any;
}

export const onRequestGet = async (context: any) => {
    try {
        // Ensure table exists on first load
        await context.env.DB.prepare(`
            CREATE TABLE IF NOT EXISTS transactions (
                id INTEGER PRIMARY KEY,
                date TEXT NOT NULL,
                rawContent TEXT,
                content TEXT NOT NULL,
                withdrawal INTEGER DEFAULT 0,
                deposit INTEGER DEFAULT 0,
                balance INTEGER DEFAULT 0,
                memo TEXT
            )
        `).run();

        const { results } = await context.env.DB.prepare(
            "SELECT * FROM transactions ORDER BY date DESC, id DESC"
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
        const { transactions, migration } = body;

        if (migration && Array.isArray(transactions)) {
            // Bulk insert / Replace entire ledger
            // Delete existing
            await context.env.DB.prepare("DELETE FROM transactions").run();

            // Insert all
            // Note: D1 batching has a hard limit of 100 statements. We chunk them into sizes of 50.
            const statements = transactions.map((tx: any) => {
                return context.env.DB.prepare(
                    "INSERT INTO transactions (id, date, rawContent, content, withdrawal, deposit, balance, memo) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
                ).bind(tx.id, tx.date, tx.rawContent, tx.content, tx.withdrawal || 0, tx.deposit || 0, tx.balance || 0, tx.memo || "");
            });

            const chunkSize = 50;
            for (let i = 0; i < statements.length; i += chunkSize) {
                const chunk = statements.slice(i, i + chunkSize);
                await context.env.DB.batch(chunk);
            }

            return new Response(JSON.stringify({ success: true, count: transactions.length }), {
                headers: { "Content-Type": "application/json" }
            });
        } else if (body.id) {
            // Single insert
            const tx = body;
            await context.env.DB.prepare(
                "INSERT INTO transactions (id, date, rawContent, content, withdrawal, deposit, balance, memo) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
            ).bind(tx.id, tx.date, tx.rawContent, tx.content, tx.withdrawal || 0, tx.deposit || 0, tx.balance || 0, tx.memo || "").run();

            return new Response(JSON.stringify({ success: true }), {
                headers: { "Content-Type": "application/json" }
            });
        }

        return new Response("Invalid request", { status: 400 });
    } catch (e: any) {
        return new Response(JSON.stringify({ error: e.message }), { status: 500 });
    }
};
