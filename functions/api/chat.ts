interface Env {
    VITE_API_KEY: string;
    VITE_PERPLEXITY_API_KEY?: string;
    VITE_GROQ_API_KEY?: string;
    PERPLEXITY_API_KEY?: string;
    GROQ_API_KEY?: string;
}

/**
 * Shared SSE streaming handler for OpenAI-compatible APIs (Perplexity, Groq)
 * Extracts text from choices[0].delta.content in SSE chunks
 */
async function streamOpenAIResponse(response: Response): Promise<Response> {
    const { readable, writable } = new TransformStream();
    const writer = writable.getWriter();
    const reader = response.body?.getReader();
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    (async () => {
        let buffer = "";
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
                            if (text) await writer.write(encoder.encode(text));
                        } catch (e) {
                            // Silently ignore parsing errors for individual chunks
                        }
                    }
                }
            }
        }
        await writer.close();
    })();
    return new Response(readable, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

export const onRequestPost = async (context: any) => {
    const { request, env } = context;

    let body;
    try {
        body = await request.json() as any;
    } catch (e) {
        return new Response(JSON.stringify({ error: "Invalid JSON body" }), { status: 400 });
    }

    const { prompt, systemPrompt, history = [], provider = 'perplexity', stream = true } = body;
    const apiKeyPplx = env.VITE_PERPLEXITY_API_KEY || env.PERPLEXITY_API_KEY;
    const apiKeyGroq = env.VITE_GROQ_API_KEY || env.GROQ_API_KEY;

    if (!prompt) {
        return new Response(JSON.stringify({ error: "Prompt is required" }), { status: 400 });
    }

    // --- Provider: Perplexity (Primary) ---
    if (provider === 'perplexity') {
        if (!apiKeyPplx) {
            return new Response(JSON.stringify({ error: "Perplexity API Key Missing" }), { status: 500 });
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
            try {
                const errJson = JSON.parse(errDetail);
                errorMessage = errJson.error?.message || errJson.error || errDetail;
            } catch (e) {
                errorMessage = errDetail || response.statusText;
            }
            return new Response(JSON.stringify({ error: errorMessage, details: errDetail }), {
                status: 200, // Return 200 to allow frontend to parse error message
                headers: { "Content-Type": "application/json" }
            });
        }

        if (stream) {
            return streamOpenAIResponse(response);
        }

        const data = await response.json();
        return new Response(JSON.stringify(data), { headers: { "Content-Type": "application/json" } });
    }

    // --- Provider: Groq (Llama 3.3 Fallback) ---
    if (provider === 'groq') {
        if (!apiKeyGroq) {
            return new Response(JSON.stringify({ error: "Groq API Key Missing" }), { status: 500 });
        }

        const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${apiKeyGroq.trim()}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                model: "llama-3.3-70b-versatile",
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
                status: 200,
                headers: { "Content-Type": "application/json" }
            });
        }

        if (stream) {
            return streamOpenAIResponse(response);
        }

        const data = await response.json();
        return new Response(JSON.stringify(data), { headers: { "Content-Type": "application/json" } });
    }

    return new Response(JSON.stringify({ success: true, message: "Provider processed. (Default non-streaming response placeholder)" }), { headers: { "Content-Type": "application/json" } });
};
