interface Env {
    VITE_API_KEY: string;
    VITE_GEMINI_API_KEY?: string;
    GOOGLE_API_KEY?: string;
}

export const onRequestPost = async (context: any) => {
    const { request, env } = context;

    // 1. Get API Key (Support VITE_API_KEY as requested)
    const apiKey = env.VITE_API_KEY || env.VITE_GEMINI_API_KEY || env.GOOGLE_API_KEY;

    if (!apiKey) {
        return new Response(JSON.stringify({ error: "Configuration Error: API Key Missing (VITE_API_KEY)" }), {
            status: 500,
            headers: { "Content-Type": "application/json" }
        });
    }

    // 2. Parse Request Body
    let body;
    try {
        body = await request.json() as any;
    } catch (e) {
        return new Response(JSON.stringify({ error: "Invalid JSON body" }), { status: 400 });
    }

    const { prompt, systemPrompt, stream } = body;

    if (!prompt) {
        return new Response(JSON.stringify({ error: "Prompt is required" }), { status: 400 });
    }

    // 3. Call Google Gemini API
    const baseUrl = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash";
    const method = stream ? "streamGenerateContent" : "generateContent";
    const API_URL = `${baseUrl}:${method}?key=${apiKey}`;

    const contents = [
        {
            role: "user",
            parts: [{ text: (systemPrompt ? systemPrompt + "\n\n" : "") + prompt }]
        }
    ];

    try {
        const response = await fetch(API_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ contents, generationConfig: { temperature: 0.7, maxOutputTokens: 800 } }),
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

                        // Gemini streaming chunks often look like "[{...}, {...}]" or partial parts of it.
                        // We need to extract the "text" parts from candidates.
                        // A more robust way: use regex to find all "text": "..." or parse if it's a complete object.

                        try {
                            // Find all occurrences of text content in the buffer
                            // Example format: "text": "hello"
                            const matches = buffer.matchAll(/"text":\s*"((?:[^"\\]|\\.)*)"/g);
                            let lastIndex = 0;
                            for (const match of matches) {
                                const text = JSON.parse(`"${match[1]}"`); // Use JSON.parse to handle escape characters
                                if (text) {
                                    await writer.write(encoder.encode(text));
                                }
                                lastIndex = match.index + match[0].length;
                            }
                            // Keep the rest of the buffer for next check
                            // Note: This regex approach is a bit "hacky" but very effective for streaming chunks 
                            // where standard JSON.parse fails on partial arrays.
                            buffer = buffer.substring(lastIndex);

                        } catch (e) {
                            // Ignore parse errors on partial chunks
                        }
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
