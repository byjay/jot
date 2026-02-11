export async function* streamChatResponse(history: any[], text: string, provider: 'gemini' | 'perplexity' = 'perplexity') {
    const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            prompt: text,
            history: history, // Pass history for context
            provider: provider, // Toggle between Gemini and Perplexity
            systemPrompt: "당신은 '사이좋계' 모임의 회계 관리 AI 비서 '좋계총무'입니다. 사용자의 질문에 친절하고 정확하게 답변하세요.",
            stream: true
        })
    });

    if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || "AI 연결 실패");
    }

    const reader = response.body?.getReader();
    const decoder = new TextDecoder();

    if (reader) {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            const chunk = decoder.decode(value);
            yield chunk;
        }
    }
}
