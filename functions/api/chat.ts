interface Env {
    DB: D1Database;
    VITE_API_KEY: string;
    VITE_PERPLEXITY_API_KEY?: string;
    VITE_GROQ_API_KEY?: string;
    VITE_GROQ_API_KEY_2?: string;
    open_API_KEY?: string;
    PERPLEXITY_API_KEY?: string;
    GROQ_API_KEY?: string;
    GROQ_API_KEY_2?: string;
}

const ensureChatLogTable = async (db?: D1Database) => {
    if (!db) {
        return;
    }

    await db.prepare(`
        CREATE TABLE IF NOT EXISTS chat_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user TEXT NOT NULL,
            role TEXT NOT NULL,
            content TEXT NOT NULL,
            provider TEXT,
            timestamp INTEGER NOT NULL
        )
    `).run();
};

// Groq 모델 순환 풀 (a.html의 openai/gpt-oss-120b 포함)
const GROQ_MODEL_POOL = [
    "llama-3.3-70b-versatile",
    "llama-3.1-8b-instant"
];
let groqRotationIndex = 0;
const OPENROUTER_MODEL = "openai/gpt-oss-120b";

/**
 * Shared SSE streaming handler for OpenAI-compatible APIs (Perplexity, Groq)
 * Extracts text from choices[0].delta.content in SSE chunks
 */
async function streamOpenAIResponse(
    response: Response,
    logContext?: { db: D1Database, user: string, provider: string, context?: { waitUntil: (promise: Promise<any>) => void } }
): Promise<Response> {
    const { readable, writable } = new TransformStream();
    const writer = writable.getWriter();
    const reader = response.body?.getReader();
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    // Fire-and-forget background task
    if (logContext && logContext.context && logContext.context.waitUntil) {
        logContext.context.waitUntil((async () => {
            let buffer = "";
            let fullContent = "";
            if (reader) {
                try {
                    while (true) {
                        const { done, value } = await reader.read();
                        if (done) break;
                        buffer += decoder.decode(value, { stream: true });
                        const lines = buffer.split("\n");
                        buffer = lines.pop() || "";
                        for (const line of lines) {
                            if (line.startsWith("data: ")) {
                                const dataStr = line.slice(6).trim();
                                if (dataStr === "[DONE]") continue;
                                try {
                                    const json = JSON.parse(dataStr);
                                    const text = json.choices[0]?.delta?.content;
                                    if (text) {
                                        fullContent += text;
                                        await writer.write(encoder.encode(text));
                                    }
                                } catch (e) {
                                    // Parse error on individual chunk, usually safe to ignore during SSE
                                }
                            }
                        }
                    }
                } catch (e) {
                    console.error("Stream reader error: ", e);
                } finally {
                    await writer.close();
                }
            }

            // Log assistant message ONLY ONCE after stream ends
            if (fullContent && logContext.db) {
                try {
                    await logContext.db.prepare(
                        "INSERT INTO chat_logs (user, role, content, provider, timestamp) VALUES (?, ?, ?, ?, ?)"
                    ).bind(logContext.user, 'assistant', fullContent, logContext.provider, Date.now()).run();
                } catch (e) {
                    console.error("Failed to log final assistant response:", e);
                }
            }
        })());
    } else {
        // Fallback for execution without waituntil (e.g local dev or omitted context)
        (async () => {
            let buffer = "";
            let fullContent = "";
            if (reader) {
                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    buffer += decoder.decode(value, { stream: true });
                    const lines = buffer.split("\n");
                    buffer = lines.pop() || "";
                    for (const line of lines) {
                        if (line.startsWith("data: ")) {
                            const dataStr = line.slice(6).trim();
                            if (dataStr === "[DONE]") continue;
                            try {
                                const json = JSON.parse(dataStr);
                                const text = json.choices[0]?.delta?.content;
                                if (text) {
                                    fullContent += text;
                                    await writer.write(encoder.encode(text));
                                }
                            } catch (e) { }
                        }
                    }
                }
            }

            if (logContext && logContext.db && fullContent) {
                try {
                    await logContext.db.prepare(
                        "INSERT INTO chat_logs (user, role, content, provider, timestamp) VALUES (?, ?, ?, ?, ?)"
                    ).bind(logContext.user, 'assistant', fullContent, logContext.provider, Date.now()).run();
                } catch (e) {
                    console.error("Failed to log assistant response:", e);
                }
            }
            await writer.close();
        })();
    }

    return new Response(readable, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

interface ChatRequestBody {
    prompt: string;
    systemPrompt?: string;
    history?: { role: string; content: string }[];
    provider?: string;
    stream?: boolean;
    userName?: string;
}

export const onRequestPost = async (context: { request: Request, env: Env, waitUntil: (promise: Promise<any>) => void }) => {
    const { request, env } = context;

    await ensureChatLogTable(env.DB);

    let body: ChatRequestBody;
    try {
        body = await request.json() as ChatRequestBody;
    } catch (e) {
        return new Response(JSON.stringify({ error: "Invalid JSON body" }), { status: 400 });
    }

    const { prompt, systemPrompt, history = [], provider = 'groq', stream = true } = body;
    const apiKeyPplx = env.VITE_PERPLEXITY_API_KEY || env.PERPLEXITY_API_KEY;
    const openRouterKey = env.open_API_KEY;
    // Groq API 키 2개 풀
    const groqKeys = [
        env.VITE_GROQ_API_KEY || env.GROQ_API_KEY,
        env.VITE_GROQ_API_KEY_2 || env.GROQ_API_KEY_2
    ].filter(Boolean) as string[];

    if (!prompt) {
        return new Response(JSON.stringify({ error: "Prompt is required" }), { status: 400 });
    }

    // Capture user message for logging
    const userMsg = { user: body.userName || 'Unknown', role: 'user', content: prompt, provider, timestamp: Date.now() };
    if (env.DB) {
        context.waitUntil(env.DB.prepare(
            "INSERT INTO chat_logs (user, role, content, provider, timestamp) VALUES (?, ?, ?, ?, ?)"
        ).bind(userMsg.user, userMsg.role, userMsg.content, userMsg.provider, userMsg.timestamp).run());
    }

    // --- Provider: Perplexity (Primary) ---
    if (provider === 'perplexity') {
        if (!apiKeyPplx) {
            console.error("[Config] Missing Perplexity API Key in ENV. Checked: VITE_PERPLEXITY_API_KEY, PERPLEXITY_API_KEY");
            return new Response(JSON.stringify({
                error: "Perplexity API Key Missing",
                details: "Cloudflare 환경 변수(VITE_PERPLEXITY_API_KEY)가 설정되지 않았습니다."
            }), {
                status: 500,
                headers: { "Content-Type": "application/json" }
            });
        }

        const response = await fetch("https://api.perplexity.ai/chat/completions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${apiKeyPplx.trim()}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                model: "sonar",
                messages: [
                    { role: "system", content: systemPrompt || "You are a helpful assistant." },
                    ...history.map((m: any) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content })),
                    { role: "user", content: prompt }
                ],
                stream: stream
            }),
        });

        if (!response.ok) {
            const errDetail = await response.text();
            let errorMessage = "Perplexity Error";
            let statusCode = response.status;

            try {
                const errJson = JSON.parse(errDetail);
                errorMessage = errJson.error?.message || errJson.error || errDetail;
            } catch (e) {
                errorMessage = errDetail || response.statusText;
            }

            console.error(`[Perplexity] API Error (${statusCode}): ${errorMessage}`);

            return new Response(JSON.stringify({
                error: errorMessage,
                details: errDetail,
                statusCode: statusCode,
                suggestion: statusCode === 401 ? "Invalid API Key. Please check Cloudflare environment variables." : undefined
            }), {
                status: 500, // Error status so client catch triggers
                headers: { "Content-Type": "application/json" }
            });
        }

        if (stream) {
            return streamOpenAIResponse(response, { db: env.DB, user: userMsg.user, provider, context });
        }

        const data = await response.json();
        return new Response(JSON.stringify(data), { headers: { "Content-Type": "application/json" } });
    }

    // --- Provider: Groq (모델+키 동시 순환) ---
    if (provider === 'groq') {
        if (groqKeys.length === 0) {
            return new Response(JSON.stringify({ error: "Groq API Key Missing" }), { status: 500 });
        }

        // 라운드 로빈: 모델 + API 키 동시 순환
        const selectedModel = GROQ_MODEL_POOL[groqRotationIndex % GROQ_MODEL_POOL.length];
        const selectedKey = groqKeys[groqRotationIndex % groqKeys.length];
        groqRotationIndex++;
        console.log(`[Groq] model: ${selectedModel}, key: #${(groqRotationIndex - 1) % groqKeys.length + 1}/${groqKeys.length}`);

        const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${selectedKey.trim()}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                model: selectedModel,
                messages: [
                    { role: "system", content: systemPrompt || "You are a helpful assistant." },
                    ...history.map((m: any) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content })),
                    { role: "user", content: prompt }
                ],
                stream: stream
            }),
        });

        if (!response.ok) {
            const errDetail = await response.text();
            return new Response(JSON.stringify({ error: "Groq Error", details: errDetail }), {
                status: 500,
                headers: { "Content-Type": "application/json" }
            });
        }

        if (stream) {
            return streamOpenAIResponse(response, { db: env.DB, user: userMsg.user, provider, context });
        }

        const data = await response.json();
        return new Response(JSON.stringify(data), { headers: { "Content-Type": "application/json" } });
    }

    // --- Provider: OpenRouter (ledger normalization model) ---
    if (provider === 'openrouter') {
        if (!openRouterKey) {
            return new Response(JSON.stringify({ error: "open_API_KEY Missing" }), {
                status: 500,
                headers: { "Content-Type": "application/json" }
            });
        }

        const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${openRouterKey.trim()}`,
                "Content-Type": "application/json",
                "HTTP-Referer": request.headers.get("origin") || "https://jot.pages.dev",
                "X-Title": "JOT Ledger"
            },
            body: JSON.stringify({
                model: OPENROUTER_MODEL,
                messages: [
                    { role: "system", content: systemPrompt || "You are a helpful assistant." },
                    ...history.map((m: any) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content })),
                    { role: "user", content: prompt }
                ],
                stream: stream
            }),
        });

        if (!response.ok) {
            const errDetail = await response.text();
            return new Response(JSON.stringify({ error: "OpenRouter Error", details: errDetail }), {
                status: 500,
                headers: { "Content-Type": "application/json" }
            });
        }

        if (stream) {
            return streamOpenAIResponse(response, { db: env.DB, user: userMsg.user, provider, context });
        }

        const data = await response.json();
        return new Response(JSON.stringify(data), { headers: { "Content-Type": "application/json" } });
    }

    return new Response(JSON.stringify({ success: true, message: "Provider processed. (Default non-streaming response placeholder)" }), { headers: { "Content-Type": "application/json" } });
};
