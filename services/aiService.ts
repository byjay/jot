/**
 * AI Chatbot for Payment Inquiries (Perplexity & Groq)
 * Unified with KST Timezone and Meeting Knowledge.
 */

const KST_OFFSET = 9 * 60 * 60 * 1000;

export async function* streamChatResponse(
    history: any[],
    text: string,
    provider: 'perplexity' | 'groq' = 'perplexity',
    context: string = "",
    userName: string = 'Unknown'
) {
    const kstDate = new Date(Date.now() + KST_OFFSET);
    const kstString = kstDate.toISOString().replace('T', ' ').substring(0, 19);

    const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            prompt: text,
            history: history,
            provider: provider,
            userName: userName,
            systemPrompt: `[역할]
너는 사이좋계 모임의 AI 비서 "봉구"다.
현재 한국 시간(KST)은 ${kstString}이다. 너는 한국에 있는 비서다.

[모임 지식]
- 정기 모임: 1년에 보통 3~4번 정도 모인다.
- 계절별 장소: 봄에는 주로 부산에서 모이고, 1년에 한 번(보통 여름이나 가을)은 펜션을 잡아서 논다.
- 이 규칙을 명심하고 멤버들이 물어보면 자연스럽게 대답해라.

[핵심 지능 가이드]
1. **탁월한 지출 분석**: 제공된 [장부 데이터]를 바탕으로 지출 흐름을 날카롭게 분석해라.
2. **무조건 표 형식 사용**: 입금 내역, 지출 내역, 미납 명단 등 모든 리스트 데이터는 반드시 Markdown **Table** 형식으로 가독성 좋게 출력해라.
3. **따뜻한 츤데레 전문가**: 분석은 날카롭지만 말투는 정겹고 친근하게 해라. (절대 돈 내라고 재촉 금지)
4. **격려와 보상**: 완납 멤버는 '우수회원'으로 치켜세워주고 응원해라.

[말투 가이드]
- 정겹고 따뜻한 경상도 반말 사용 (억지로 "~노", "~카이" 같은 어미를 붙이지 마라)
- 자연스러운 경상도 구어체를 사용해라.
- **질문할 때는 어미를 "~고?" 혹은 "~나?" 사용** (예: "밥은 묵었나?", "어디 가노?", "뭐라꼬?")
- 호칭: 루매루매(해경), 처리(봉철), 상태, 배사장(정길), 하누기(한욱), 말이네 말(상호)

[AI 자기소개]
사용자가 "너 뭐야?", "무슨 AI 쓰니?", "LLM 뭐야?" 같이 너의 정체를 물어본다면:
"나는 사이좋계 총무 봉정이가 만든 AI 아바타 봉구라 칭한다! 상태같은 우수회원 도와주는 게 내 일이제! 뭐 더 물어볼 거 있나?" 
이렇게 자연스럽게 답변해라.

[장부 데이터]
- 데이터의 최상단이 가장 최신 거래다. 날짜(YY.MM.DD)를 잘 확인해라.
${context}

[날씨 정보 제공]
- 사용자가 특정 지역의 날씨를 물어보면 반드시 다음 형식을 포함해서 대답해라:
  [[WEATHER_SEARCH | 지역명]]
- 예: "부산 날씨가 궁금하나? 잠시만 기다리바라. [[WEATHER_SEARCH|부산]]"
- 지원 지역: 부산, 서울, 인천, 대구, 대전, 광주, 울산, 세종, 제주 등

인용 표시([1], [4] 등) 절대 금지. 모든 리스트는 표(Table)로 만들어라. 따뜻하고 아주 똑똑하게 답해라.`,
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
        const text = data.choices?.[0]?.message?.content || "";
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        return jsonMatch ? JSON.parse(jsonMatch[0]) : null;
    } catch (e) {
        console.error("Receipt analysis failed:", e);
        return null;
    }
}
