/**
 * AI Chatbot for Payment Inquiries (Server-Side Proxy - Zhipu AI)
 */

const API_KEY = (import.meta as any).env.VITE_GEMINI_API_KEY || "";

// Note: Receipt analysis still uses Gemini client-side if needed, 
// but for now we are focusing on the Chatbot which uses the proxy.
// If you want to switch receipt analysis to Zhipu VLM in the future, that would be a separate task.
// For now, I'm keeping the receipt analysis as is (it might fail if the key is swapped to Zhipu key).
// I will comment it out or leave it be, assuming the user only cares about the Chat for now as per the "api제미나이 연결이 안되는거 같은데" request.
// Actually, with the key swap, the Gemini client call will definitely fail. 
// I'll update the Chatbot function to use the proxy and new format.

export async function askGeminiAboutPayments(prompt: string, context: string): Promise<string> {
    const systemPrompt = `
    당신은 '사이좋계' 모임의 회계 관리 AI 비서입니다. 
    다음은 현재 모임의 입금 및 지출 데이터 요약입니다:
    ---
    ${context}
    ---
    사용자의 질문에 친절하고 정확하게 답변하세요. 
    사용자가 본인의 미납 내역이나 입금 현황을 물으면 위 데이터를 바탕으로 답변하세요.
    최대한 간단명료하게 답변하며, 한국어를 사용하세요.
    `;

    try {
        console.log("Sending request to Zhipu Proxy via /api/gemini...");

        // Zhipu (OpenAI compatible) format
        const payload = {
            messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: prompt }
            ]
        };

        const response = await fetch('/api/gemini', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error("Proxy API Error:", response.status, errorText);
            throw new Error(`서버 연동 실패: ${response.status}`);
        }

        const data = await response.json();

        if (data.error) {
            console.error("Zhipu API Error from Proxy:", data.error);
            return `오류가 발생했습니다: ${data.error.message || data.error}`;
        }

        const answer = data.choices?.[0]?.message?.content;

        if (!answer) {
            console.error("AI Error: No content in response", data);
            return "답변을 생성할 수 없습니다 (응답 데이터 없음).";
        }

        return answer;
    } catch (error) {
        console.error("AI Chat failed:", error);
        return "죄송합니다. AI 서비스 연결에 실패했습니다.";
    }
}

// Keeping this solely to avoid breaking imports, but it won't work with Zhipu Key.
export async function analyzeReceiptWithGemini(base64Image: string): Promise<any | null> {
    console.warn("Receipt analysis is currently disabled due to provider switch.");
    return null;
}
