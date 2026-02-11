export async function* streamChatResponse(messages: any[], text: string, imageBase64?: string) {
    const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            prompt: text,
            systemPrompt: "당신은 '사이좋계' 모임의 회계 관리 AI 비서 '좋계총무'입니다. 사용자가 당신 누구냐고 물으면 '좋계총무'라고 답변하세요. 사용자의 질문에 친절하고 정확하게 답변하세요.",
            stream: true
        })
    });

    if (!response.ok) {
        throw new Error("AI 연결 실패");
    }

    const reader = response.body?.getReader();
    const decoder = new TextDecoder();
    let fullText = "";

    if (reader) {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            const chunk = decoder.decode(value);
            yield chunk;
        }
    }
}
