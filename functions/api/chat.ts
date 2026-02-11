interface Env {
    VITE_GEMINI_API_KEY: string;
    GOOGLE_API_KEY?: string;
    PERPLEXITY_API_KEY?: string;
}

export const onRequestPost = async (context: any) => {
    const { request, env } = context;

    // 1. Get API Key (Support both names)
    const apiKey = env.VITE_GEMINI_API_KEY || env.GOOGLE_API_KEY;

    if (!apiKey) {
        return new Response(JSON.stringify({ error: "Server-side API Configuration Missing" }), {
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

    const { prompt, systemPrompt } = body;

    if (!prompt) {
        return new Response(JSON.stringify({ error: "Prompt is required" }), { status: 400 });
    }

    // 3. Call Perplexity API
    const API_URL = "https://api.perplexity.ai/chat/completions";
    const PERPLEXITY_API_KEY = env.PERPLEXITY_API_KEY;

    if (!PERPLEXITY_API_KEY) {
        return new Response(JSON.stringify({ error: "Server-side Configuration Error: API Key Missing" }), {
            status: 500,
            headers: { "Content-Type": "application/json" }
        });
    }

    const messages = [
        { role: "system", content: systemPrompt || "You are a helpful assistant." },
        { role: "user", content: prompt }
    ];

    try {
        const response = await fetch(API_URL, {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${PERPLEXITY_API_KEY}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                model: "sonar-pro", // or "sonar"
                messages: messages,
                temperature: 0.2,
                top_p: 0.9,
                return_citations: true,
                search_domain_filter: ["perplexity.ai"],
                return_images: false,
                return_related_questions: false,
                search_recency_filter: "month",
                presence_penalty: 0,
                frequency_penalty: 1
            }),
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error("Perplexity API Error:", errorText);
            return new Response(JSON.stringify({ error: `Perplexity API Error: ${response.status}`, details: errorText }), {
                status: response.status,
                headers: { "Content-Type": "application/json" }
            });
        }

        const data = await response.json();

        // Normalize response structure to match what frontend expects (Gemini-like or just standard)
        // Frontend expects: data.candidates[0].content.parts[0].text
        // Perplexity returns OpenAI format: choices[0].message.content

        const content = data.choices?.[0]?.message?.content || "No response generated.";

        // Map to Gemini format for frontend compatibility (or update frontend, but mapping here is easier)
        const mappedResponse = {
            candidates: [{
                content: {
                    parts: [{
                        text: content
                    }]
                }
            }]
        };

        return new Response(JSON.stringify(mappedResponse), {
            headers: { "Content-Type": "application/json" }
        });

    } catch (err: any) {
        return new Response(JSON.stringify({ error: "Internal Server Error", details: err.message }), {
            status: 500,
            headers: { "Content-Type": "application/json" }
        });
    }
};
