/**
 * Gemini AI Receipt Analysis Service
 */

const API_KEY = process.env.GEMINI_API_KEY;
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
