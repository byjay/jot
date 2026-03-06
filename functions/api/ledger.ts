import { verifyAdmin, unauthorizedResponse, errorResponse, successResponse, Env } from "./_utils";

export const onRequestGet: PagesFunction<Env> = async (context) => {
    try {
        const { env } = context;
        // Ensure table exists on first load
        await env.DB.prepare(`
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

        const { results } = await env.DB.prepare(
            "SELECT * FROM transactions ORDER BY date DESC, id DESC"
        ).all();

        return successResponse(results);
    } catch (e: any) {
        return errorResponse(e.message);
    }
};

export const onRequestPost: PagesFunction<Env> = async (context) => {
    try {
        const { env, request } = context;

        // Security check
        if (!(await verifyAdmin(request, env))) {
            return unauthorizedResponse();
        }

        const body = await request.json() as any;
        const { transactions, migration } = body;

        if (migration && Array.isArray(transactions)) {
            // Bulk insert / Replace entire ledger
            await env.DB.prepare("DELETE FROM transactions").run();

            // Insert all in batches
            const statements = transactions.map((tx: any) => {
                return env.DB.prepare(
                    "INSERT INTO transactions (id, date, rawContent, content, withdrawal, deposit, balance, memo) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
                ).bind(tx.id, tx.date, tx.rawContent, tx.content, tx.withdrawal || 0, tx.deposit || 0, tx.balance || 0, tx.memo || "");
            });

            const chunkSize = 50;
            for (let i = 0; i < statements.length; i += chunkSize) {
                const chunk = statements.slice(i, i + chunkSize);
                await env.DB.batch(chunk);
            }

            return successResponse({ count: transactions.length });
        } else if (body.id) {
            // Single insert
            const tx = body;
            await env.DB.prepare(
                "INSERT INTO transactions (id, date, rawContent, content, withdrawal, deposit, balance, memo) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
            ).bind(tx.id, tx.date, tx.rawContent, tx.content, tx.withdrawal || 0, tx.deposit || 0, tx.balance || 0, tx.memo || "").run();

            return successResponse();
        }

        return errorResponse("Invalid request", 400);
    } catch (e: any) {
        return errorResponse(e.message);
    }
};
