/**
 * AI Chatbot for Payment Inquiries (Perplexity & Groq)
 */

export async function* streamChatResponse(history: any[], text: string, provider: 'perplexity' | 'groq' = 'perplexity', context: string = "") {
    // Client-side check removed to allow server-side key usage.
    // if (!API_KEY) ...

    const systemPrompt = `당신은 '사이좋계' 모임의 회계 관리 AI 비서입니다.
다음은 현재 모임의 입금 및 지출 데이터 요약입니다:
---
${context}
---

사용자의 질문에 친절하고 정확하게 답변하세요.
사용자가 본인의 미납 내역이나 입금 현황을 물으면 위 데이터를 바탕으로 답변하세요.
최대한 간단명료하게 답변하며, 한국어를 사용하세요.

답변 형식 가이드:
- 숫자는 콤마로 구분 (예: 100,000원)
- 날짜는 YY.MM.DD 형식
- 불필요한 설명은 생략하고 핵심 정보 위주로

[특수 기능: 입출금 내역 파싱]
만약 사용자가 "은행 입출금 문자"나 "영수증 텍스트"를 입력하면, 
반드시 아래 JSON 형식으로만 응답하세요 (다른 말 덧붙이지 말 것):
{
  "isTransaction": true,
  "date": "YY.MM.DD",
  "content": "내용",
  "amount": 10000,
  "type": "deposit" | "withdrawal"
}
- 날짜는 현재 연도를 기준으로 추정
- 입금(deposit)은 '+', 출금(withdrawal)은 '-'
- 불확실하면 JSON을 반환하지 말고 그냥 대화하세요.`;

    try {
        console.log(`[AI] Sending request to Serverless API (/api/chat)...`);

        // Call Cloudflare Function (Server-side)
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                prompt: prompt,
                systemPrompt: systemPrompt
            }),
        });

        if (!response.ok) {
            const errorData = await response.json();
            console.error("Server API Error:", errorData);
            const detailMsg = errorData.details ? ` (${errorData.details})` : "";
            throw new Error((errorData.error || `Server Error: ${response.status}`) + detailMsg);
        }

        const data = await response.json();
        const answer = data.candidates?.[0]?.content?.parts?.[0]?.text;

        if (!answer) {
            console.error("AI Error: Empty response structure", data);
            return "답변을 생성할 수 없습니다. (빈 응답)";
        }

        return answer.trim();

    } catch (error: any) {
        console.error("AI Chat failed:", error);
        return `AI 연결 실패: ${error.message || "알 수 없는 오류"}`;
    }
}

// Receipt analysis using Perplexity
export async function analyzeReceiptWithAI(dataUrl: string): Promise<any | null> {
    try {
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                prompt: `이 영수증 이미지를 분석해서 JSON 형식으로 답변줘. { "amount": number, "items": string, "purchaseDate": string, "category": string } 데이터URL: ${dataUrl.substring(0, 100)}...`,
                provider: 'perplexity',
                systemPrompt: '영수증 분석 전문가로서 깔끔하게 품목, 날짜, 카테고리를 정확히 추출해라. JSON 형식으로만 답변해라.',
                stream: false
            })
        });

        if (!response.ok) return null;
        const data = await response.json();
        // Simple heuristic to extract JSON from AI response if it's wrapped in markers
        const text = data.choices?.[0]?.message?.content || "";
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        return jsonMatch ? JSON.parse(jsonMatch[0]) : null;
    } catch (e) {
        console.error("Receipt analysis failed:", e);
        return null;
    }
}
