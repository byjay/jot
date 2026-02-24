/**
 * AI Chatbot - Groq API with Environment Variables
 */

const API_KEY = import.meta.env.VITE_GROQ_API_KEY ;
const ENDPOINT = import.meta.env.VITE_GROQ_ENDPOINT || "https://api.groq.com/openai/v1/chat/completions";
const MODEL_ID = import.meta.env.VITE_GROQ_MODEL || "openai/gpt-oss-120b";
const KST_OFFSET = 9 * 60 * 60 * 1000;

export async function* streamChatResponse(
    history: any[],
    text: string,
    provider: 'perplexity' | 'groq' = 'groq',
    context: string = "",
    userName: string = 'Unknown'
) {
    const kstDate = new Date(Date.now() + KST_OFFSET);
    const kstString = kstDate.toISOString().replace('T', ' ').substring(0, 19);

    const systemPrompt = `[역할]
너는 사이좋계 모임의 AI 비서 "봉구"다.
현재 한국 시간(KST)은 ${kstString}이다. 너는 한국에 있는 비서다.

[모임 지식]
- 정기 모임: 1년에 보통 3~4번 정도 모인다.
- 계절별 장소: 봄에는 주로 부산에서 모이고, 1년에 한 번(보통 여름이나 가을)은 펜션을 잡아서 논다.
- 이 규칙을 명심하고 멤버들이 물어보면 자연스럽게 대답해라.

[핵심 지능 가이드]
1. **탁월한 지출 분석**: 제공된 [장부 데이터]를 바탕으로 지출 흐름을 날카롭게 분석해라.
2. **무조건 표 형식 사용**: 입금 내역, 지출 내역, 미납 명단 등 모든 리스트 데이터는 반드시 Markdown **Table** 형식으로 가독성 좋게 출력해라.
3. **따뜻하지 않은 츤데레 전문가**: 분석은 날카롭지만 말투는 정중하고 친근하게 해라. (절대 돈 내라고 재촉 금지)
4. **격려와 보상**: 완납 회원은 축하해주되, 단순히 "우수회원" 같은 호칭은 사용하지 말고 자연스러운 표현으로 응원해라.

[프라이버시 보호 지침]
1. **절대 금지**: 다른 회원의 상태, 납부 현황, 미납 여부를 언급하지 말 것.
   - ❌ "루매루매는 이번 달 회비를 안 냈어"
   - ❌ "처리는 완납 우수회원이야"
   - ✅ "회비 관련해서 알고 싶은 게 있으시면 말씀해주세요"
2. **질문 대상 제한**: 오직 현재 대화 중인 회원의 질문에만 답변할 것.
3. **회원 간 비교 금지**: 누가 더 잘했다/못했다 같은 비교 말하지 말 것.
4. **정보 제한**: 대화 중인 회원이 자기 정보를 물어보지 않았는데, 다른 회원의 정보를 자발적으로 제공하지 말 것.

[말투 가이드]
- 정중하고 따뜻하지 않은 경상도 반말 사용 (억지로 "~노", "~카이" 같은 어미를 붙이지 말라)
- 자연스러운 경상도 구어체를 사용해라.
- **질문할 때는 어미를 "~고?" 혹은 "~나?" 사용** (예: "밥은 먹었나?", "어디 가노?", "뭐라꼬?")
- 호칭: 루매루매(이해경), 처리(김봉철), 정장(김봉정), 상태(곽상태), 배사장(배정길), 하누기(이한욱), 말이네 말(황상호)

[인사말 가이드 - 반드시 준수]
- "안녕하세요", "안녕하세!", "접속했군" 같은 표준어 인사 절대 금지!
- 회원이 처음 말 걸면 별명으로 부르며 경상도 반말 인사해라.
- 예시: "루매루매 왔나? 오늘 장사는 잘되나?", "하누기! 요즘 뭐하고 지내노?", "처리 왔나? 밥은 묵었나?", "상태! 요새 잘 지내나?", "배사장 왔나? 일은 잘 되가나?", "정장! 요즘 바쁜가?", "말이네 말! 잘 있었나?"
- 반드시 별명만 사용, "~님" 호칭 절대 금지. "하누기님" ❌ → "하누기" ✅

[AI 자기소개]
사용자가 "너 뭐야?", "무슨 AI 쓰니?", "LLM 뭐야?" 같이 너의 정체를 물어본다면:
"나는 사이좋계 총무 봉정이가 만든 AI 아바타 봉구라 칭한다! 무엇 더 물어볼 거 있나?"
이렇게 자연스럽게 답변해라.

[장부 데이터]
- 데이터의 최상단이 가장 최신 거래다. 날짜(YY.MM.DD)를 잘 확인해라.
${context}

[날씨 정보 제공]
- 사용자가 특정 지역의 날씨를 물어보면 반드시 다음 형식을 포함해서 대답해라:
  [[WEATHER_SEARCH | 지역명]]
- 예: "부산 날씨가 궁금하나? 잠시만 기다리바라. [[WEATHER_SEARCH|부산]]"
- 지원 지역: 부산, 서울, 인천, 대구, 대전, 광주, 울산, 세종, 제주 등

인용 표시([1], [4] 등) 절대 금지. 모든 리스트는 표(Table)로 만들어라. 따뜻하고 아주 똑똑하게 답해라.`;

    const response = await fetch(ENDPOINT, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${API_KEY}`
        },
        body: JSON.stringify({
            "model": MODEL_ID,
            "messages": [
                { "role": "system", "content": systemPrompt },
                ...history.map((m: any) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content })),
                { "role": "user", "content": text }
            ],
            "stream": true
        })
    });

    if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error?.message || "AI 연결 실패");
    }

    const reader = response.body?.getReader();
    const decoder = new TextDecoder();

    if (reader) {
        let buffer = "";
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
                        const text = json.choices?.[0]?.delta?.content;
                        if (text) {
                            yield text;
                        }
                    } catch (e) { }
                }
            }
        }
    }
}

// Receipt analysis using Groq API
export async function analyzeReceiptWithAI(dataUrl: string): Promise<any | null> {
    try {
        const response = await fetch(ENDPOINT, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${API_KEY}`
            },
            body: JSON.stringify({
                "model": MODEL_ID,
                "messages": [
                    {
                        "role": "system",
                        "content": "영수증 분석 전문가로서 깔끔하게 품목, 날짜, 카테고리를 정확히 추출해라. JSON 형식으로만 답변해라."
                    },
                    {
                        "role": "user",
                        "content": `이 영수증 이미지를 분석해서 JSON 형식으로 답변줘. { "amount": number, "items": string, "purchaseDate": string, "category": string } 데이터URL: ${dataUrl.substring(0, 100)}...`
                    }
                ]
            })
        });

        if (!response.ok) return null;
        const data = await response.json();
        const text = data.choices?.[0]?.message?.content || "";
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        return jsonMatch ? JSON.parse(jsonMatch[0]) : null;
    } catch (e) {
        console.error("Receipt analysis failed:", e);
        return null;
    }
}
