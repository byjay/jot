/**
 * Gemini AI Receipt Analysis Service
 */

const API_KEY = (import.meta as any).env.VITE_GEMINI_API_KEY || "";
const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${API_KEY}`;

export interface ReceiptAnalysis {
    purchaseDate: string;
    amount: number;
    items: string;
    category: string;
}

export async function analyzeReceiptWithGemini(base64Image: string): Promise<ReceiptAnalysis | null> {
    if (!API_KEY) {
        console.error("Gemini API Key is missing.");
        return null;
    }

    // Remove the data:image/png;base64, prefix
    const base64Data = base64Image.split(',')[1];

    const prompt = `
    Extract the following information from this receipt image. 
    1. Purchase Date (format: YYYY.MM.DD)
    2. Total Amount (number only, remove currency symbols and commas)
    3. Major Items (a short string list of items bought)
    4. Category (choose one: 식비, 교통, 숙박, 비품, 기타)

    Response MUST be a valid JSON object with these keys: purchaseDate, amount, items, category.
    Do NOT include any markdown or code block tags in your response, just the raw JSON.
    `;

    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                contents: [
                    {
                        parts: [
                            { text: prompt },
                            {
                                inline_data: {
                                    mime_type: "image/jpeg",
                                    data: base64Data
                                }
                            }
                        ]
                    }
                ]
            }),
        });

        if (!response.ok) {
            throw new Error(`Gemini API error: ${response.statusText}`);
        }

        const data = await response.json();
        const textResponse = data.candidates?.[0]?.content?.parts?.[0]?.text;

        if (!textResponse) return null;

        // Cleanup potential markdown code blocks
        const jsonStr = textResponse.replace(/```json/g, '').replace(/```/g, '').trim();
        return JSON.parse(jsonStr) as ReceiptAnalysis;
    } catch (error) {
        console.error("Receipt analysis failed:", error);
        return null;
    }
}

/**
 * AI Chatbot for Payment Inquiries
 */
export async function askGeminiAboutPayments(prompt: string, context: string): Promise<string> {
    console.log("AI Request Initiated");
    if (!API_KEY) {
        console.error("AI Error: API Key is missing (Empty)");
        return "AI API 키(VITE_GEMINI_API_KEY)가 설정되지 않았습니다. .env.local 파일 또는 Cloudflare 설정을 확인해주세요.";
    }
    if (API_KEY === "PLACEHOLDER_API_KEY") {
        console.error("AI Error: API Key is still the placeholder");
        return "API 키가 아직 'PLACEHOLDER'입니다. 실제 Gemini API 키를 설정해주세요.";
    }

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
        console.log("Sending request to Gemini API...");
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [
                    {
                        parts: [
                            { text: systemPrompt + "\n\n사용자 질문: " + prompt }
                        ]
                    }
                ]
            }),
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error("Gemini API Error Response:", response.status, errorText);
            throw new Error(`API 연동 실패: ${response.status}`);
        }

        const data = await response.json();
        const answer = data.candidates?.[0]?.content?.parts?.[0]?.text;

        if (!answer) {
            console.error("AI Error: No content in response", data);
            return "답변을 생성할 수 없습니다 (응답 데이터 없음).";
        }

        return answer;
    } catch (error) {
        console.error("AI Chat failed:", error);
        return "죄송합니다. AI 서비스 연결에 실패했습니다. (콘솔 로그를 확인해주세요)";
    }
}
