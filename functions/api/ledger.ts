import { verifyAdmin, unauthorizedResponse, errorResponse, successResponse, Env } from "./_utils";
import { getTransactionMergeKey } from "../../services/dataService";

const getDateTimeValue = (transaction: any) => {
    const dateMatch = String(transaction.date || '').match(/(\d{2,4})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
    if (!dateMatch) return 0;

    let [, year, month, day] = dateMatch;
    if (year.length === 2) year = `20${year}`;

    const timeMatch = String(transaction.transactionTime || '').match(/(\d{1,2})(?::(\d{1,2}))?(?::(\d{1,2}))?/);
    const hour = timeMatch?.[1] || '0';
    const minute = timeMatch?.[2] || '0';
    const second = timeMatch?.[3] || '0';

    return Number(`${year}${month.padStart(2, '0')}${day.padStart(2, '0')}${hour.padStart(2, '0')}${minute.padStart(2, '0')}${second.padStart(2, '0')}`);
};

const sortTransactionsDesc = (left: any, right: any) => {
    const timeDiff = getDateTimeValue(right) - getDateTimeValue(left);
    if (timeDiff !== 0) return timeDiff;

    return Number(right.id) - Number(left.id);
};

const preferLedgerTransaction = (current: any, incoming: any) => {
    const currentMemo = String(current.memo || '').trim();
    const incomingMemo = String(incoming.memo || '').trim();

    if (!currentMemo && incomingMemo) return incoming;
    if (!current.balance && incoming.balance) return incoming;
    if (!current.transactionTime && incoming.transactionTime) return incoming;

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

const ensureTransactionsTable = async (env: Env) => {
    await env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS transactions (
            id INTEGER PRIMARY KEY,
            date TEXT NOT NULL,
            transactionTime TEXT,
            rawContent TEXT,
            content TEXT NOT NULL,
            withdrawal INTEGER DEFAULT 0,
            deposit INTEGER DEFAULT 0,
            balance INTEGER DEFAULT 0,
            memo TEXT
        )
    `).run();

    try {
        await env.DB.prepare("ALTER TABLE transactions ADD COLUMN transactionTime TEXT").run();
    } catch (e) {
        // Column already exists on upgraded databases.
    }
};

export const onRequestGet: PagesFunction<Env> = async (context) => {
    try {
        const { env } = context;
        await ensureTransactionsTable(env);

        const { results } = await env.DB.prepare(
            "SELECT * FROM transactions ORDER BY date DESC, transactionTime DESC, id DESC"
        ).all();

        return successResponse(canonicalizeTransactions(results));
    } catch (e: any) {
        return errorResponse(e.message);
    }
};

export const onRequestPost: PagesFunction<Env> = async (context) => {
    try {
        const { env, request } = context;
        await ensureTransactionsTable(env);

        if (!(await verifyAdmin(request, env))) {
            return unauthorizedResponse();
        }

        const body = await request.json() as any;
        const { transactions, migration } = body;

        if (migration && Array.isArray(transactions)) {
            const canonicalTransactions = canonicalizeTransactions(transactions);

            await env.DB.prepare("DELETE FROM transactions").run();

            const statements = canonicalTransactions.map((tx: any) => {
                return env.DB.prepare(
                    "INSERT INTO transactions (id, date, transactionTime, rawContent, content, withdrawal, deposit, balance, memo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
                ).bind(tx.id, tx.date, tx.transactionTime || "", tx.rawContent, tx.content, tx.withdrawal || 0, tx.deposit || 0, tx.balance || 0, tx.memo || "");
            });

            const chunkSize = 50;
            for (let i = 0; i < statements.length; i += chunkSize) {
                const chunk = statements.slice(i, i + chunkSize);
                await env.DB.batch(chunk);
            }

            return successResponse({ count: canonicalTransactions.length });
        } else if (body.id) {
            const tx = body;
            const existingRows = await env.DB.prepare(
                "SELECT id, date, transactionTime, rawContent, content, withdrawal, deposit, balance, memo FROM transactions"
            ).all();
            const existingKeys = new Set((existingRows.results || []).map((row: any) => getTransactionMergeKey(row)));

            if (existingKeys.has(getTransactionMergeKey(tx))) {
                return successResponse({ skippedDuplicate: true });
            }

            await env.DB.prepare(
                "INSERT INTO transactions (id, date, transactionTime, rawContent, content, withdrawal, deposit, balance, memo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
            ).bind(tx.id, tx.date, tx.transactionTime || "", tx.rawContent, tx.content, tx.withdrawal || 0, tx.deposit || 0, tx.balance || 0, tx.memo || "").run();

            return successResponse();
        }

        return errorResponse("Invalid request", 400);
    } catch (e: any) {
        return errorResponse(e.message);
    }
};
