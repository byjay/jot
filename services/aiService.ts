/**
 * AI Chatbot for Payment Inquiries (Zhipu AI / GLM)
 */

const API_KEY = import.meta.env.VITE_GEMINI_API_KEY || "";

export async function askGeminiAboutPayments(prompt: string, context: string): Promise<string> {
    if (!API_KEY) {
        return "API 키가 설정되지 않았습니다. 관리자에게 문의해주세요.";
    }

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
- 불필요한 설명은 생옥하고 핵심 정보 위주로`;

    // API Key Validation
    if (!API_KEY) {
        console.error("AI_SERVICE: API Key is missing.");
        return "API Key가 설정되지 않았습니다. 관리자에게 문의하세요.";
    }

    // Google API Key Pattern Check (starts with AIza) - Optional Warning
    if (!API_KEY.startsWith("AIza")) {
        console.warn("AI_SERVICE: API Key does not look like a Google API Key (should start with 'AIza').");
    }

    try {
        console.log(`[AI] Sending request to Gemini 1.5 Flash... (Key length: ${API_KEY.length})`);

        // Gemini 1.5 Flash API
        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${API_KEY}`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    contents: [{
                        parts: [{
                            text: `${systemPrompt}\n\nUser: ${prompt}`
                        }]
                    }]
                }),
            }
        );

        if (!response.ok) {
            const errorData = await response.json();
            console.error("Gemini API Error Details:", errorData);
            const errorMessage = errorData.error?.message || `HTTP ${response.status}`;
            throw new Error(`API 오류: ${errorMessage}`);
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

// Receipt analysis disabled
export async function analyzeReceiptWithGemini(base64Image: string): Promise<any | null> {
    console.warn("Receipt analysis is currently disabled.");
    return null;
}
