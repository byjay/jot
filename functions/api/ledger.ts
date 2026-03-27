import { verifyAdmin, unauthorizedResponse, errorResponse, successResponse, Env } from "./_utils";
import { getTransactionMergeKey } from "../../services/dataService";

const sortTransactionsDesc = (left: any, right: any) => {
    if (left.date === right.date) {
        return Number(right.id) - Number(left.id);
    }

    return String(right.date).localeCompare(String(left.date));
};

const preferLedgerTransaction = (current: any, incoming: any) => {
    const currentMemo = String(current.memo || '').trim();
    const incomingMemo = String(incoming.memo || '').trim();

    if (!currentMemo && incomingMemo) {
        return incoming;
    }

    if (!current.balance && incoming.balance) {
        return incoming;
    }

    return Number(incoming.id || 0) >= Number(current.id || 0) ? incoming : current;
};

const canonicalizeTransactions = (transactions: any[]) => {
    const merged = new Map<string, any>();

    for (const transaction of [...transactions].sort(sortTransactionsDesc)) {
        const mergeKey = getTransactionMergeKey(transaction);
        const existing = merged.get(mergeKey);

        if (!existing) {
            merged.set(mergeKey, transaction);
            continue;
        }

        merged.set(mergeKey, preferLedgerTransaction(existing, transaction));
    }

    return Array.from(merged.values()).sort(sortTransactionsDesc);
};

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

        return successResponse(canonicalizeTransactions(results));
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
            const canonicalTransactions = canonicalizeTransactions(transactions);

            // Bulk insert / Replace entire ledger
            await env.DB.prepare("DELETE FROM transactions").run();

            // Insert all in batches
            const statements = canonicalTransactions.map((tx: any) => {
                return env.DB.prepare(
                    "INSERT INTO transactions (id, date, rawContent, content, withdrawal, deposit, balance, memo) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
                ).bind(tx.id, tx.date, tx.rawContent, tx.content, tx.withdrawal || 0, tx.deposit || 0, tx.balance || 0, tx.memo || "");
            });

            const chunkSize = 50;
            for (let i = 0; i < statements.length; i += chunkSize) {
                const chunk = statements.slice(i, i + chunkSize);
                await env.DB.batch(chunk);
            }

            return successResponse({ count: canonicalTransactions.length });
        } else if (body.id) {
            // Single insert
            const tx = body;
            const existingRows = await env.DB.prepare(
                "SELECT id, date, rawContent, content, withdrawal, deposit, balance, memo FROM transactions"
            ).all();
            const existingKeys = new Set((existingRows.results || []).map((row: any) => getTransactionMergeKey(row)));

            if (existingKeys.has(getTransactionMergeKey(tx))) {
                return successResponse({ skippedDuplicate: true });
            }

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
