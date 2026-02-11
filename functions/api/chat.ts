interface Env {
    VITE_API_KEY: string;
    VITE_GEMINI_API_KEY?: string;
    VITE_PERPLEXITY_API_KEY?: string;
    GOOGLE_API_KEY?: string;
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

    if (!prompt) {
        return new Response(JSON.stringify({ error: "Prompt is required" }), { status: 400 });
    }

    // --- Provider: Perplexity ---
    if (provider === 'perplexity') {
        if (!apiKeyPplx) {
            return new Response(JSON.stringify({ error: "Perplexity API Key Missing" }), { status: 500 });
        }

        const response = await fetch("https://api.perplexity.ai/chat/completions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${apiKeyPplx}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                model: "llama-3.1-sonar-small-128k-online",
                messages: [
                    { role: "system", content: systemPrompt || "You are a helpful assistant." },
                    ...history.map((m: any) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content })),
                    { role: "user", content: prompt }
                ],
                stream: stream
            }),
        });

        if (!response.ok) {
            const err = await response.text();
            return new Response(JSON.stringify({ error: "Perplexity Error", details: err }), { status: response.status });
        }

        if (stream) {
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
                                } catch (e) { }
                            }
                        }
                    }
                }
                await writer.close();
            })();
            return new Response(readable, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
        }
        const data = await response.json();
        return new Response(JSON.stringify(data), { headers: { "Content-Type": "application/json" } });
    }

    // --- Provider: Gemini (Default) ---
    const apiKeyGemini = env.VITE_API_KEY || env.VITE_GEMINI_API_KEY || env.GOOGLE_API_KEY || env.GEMINI_API_KEY;

    if (!apiKeyGemini) {
        return new Response(JSON.stringify({ error: "Gemini API Key Missing (VITE_GEMINI_API_KEY / GEMINI_API_KEY)" }), { status: 500 });
    }

    // Use v1 for stability if v1beta has issues, or stick to v1beta for features
    const baseUrl = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash";
    const method = stream ? "streamGenerateContent" : "generateContent";
    const API_URL = `${baseUrl}:${method}?key=${apiKeyGemini}`;

    const contents = [
        ...history.map((m: any) => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: m.content }]
        })),
        {
            role: "user",
            parts: [{ text: prompt }]
        }
    ];

    const systemInstruction = systemPrompt ? {
        parts: [{ text: systemPrompt }]
    } : undefined;

    try {
        const response = await fetch(API_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                contents,
                system_instruction: systemInstruction,
                generationConfig: { temperature: 0.7, maxOutputTokens: 1024 }
            }),
        });

        if (!response.ok) {
            const errorText = await response.text();
            return new Response(JSON.stringify({ error: `Gemini Error: ${response.status}`, details: errorText }), { status: response.status });
        }

        if (stream) {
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
                        const matches = buffer.matchAll(/"text":\s*"((?:[^"\\]|\\.)*)"/g);
                        let lastIndex = 0;
                        for (const match of matches) {
                            try {
                                const text = JSON.parse(`"${match[1]}"`);
                                if (text) await writer.write(encoder.encode(text));
                            } catch (e) { }
                            lastIndex = match.index + match[0].length;
                        }
                        buffer = buffer.substring(lastIndex);
                    }
                }
                await writer.close();
            })();

            return new Response(readable, {
                headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-cache" }
            });
        }

        const data = await response.json();
        return new Response(JSON.stringify(data), { headers: { "Content-Type": "application/json" } });
    } catch (error: any) {
        return new Response(JSON.stringify({ error: "Internal Error", details: error.message }), { status: 500 });
    }
};
