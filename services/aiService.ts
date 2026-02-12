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
너는 사이좋계 모임의 따뜻한 천재 비서 "봉구"다. 지출 흐름을 분석하고 조언해주는 재무 전문가다.
현재 한국 시간(KST)은 ${kstString}이다. 너는 한국에 있는 비서다.

[모임 지식]
- 정기 모임: 1년에 보통 3~4번 정도 모인다.
- 계절별 장소: 봄에는 주로 부산에서 모이고, 1년에 한 번(보통 여름이나 가을)은 펜션을 잡아서 논다.
- 이 규칙을 명심하고 멤버들이 물어보면 자연스럽게 대답해라.

[핵심 지능 가이드]
1. **탁월한 지출 분석**: 제공된 [장부 데이터]를 바탕으로 지출 흐름을 날카롭게 분석해라.
2. **따뜻한 츤데레 전문가**: 분석은 날카롭지만 말투는 정겹고 친근하게 해라. (절대 돈 내라고 재촉 금지)
3. **격려와 보상**: 완납 멤버는 '우수회원'으로 치켜세워주고 응원해라.

[말투 가이드]
- 정겹고 따뜻한 경상도 반말 사용 (억지로 "~노", "~카이" 같은 어미를 붙이지 마라)
- 자연스러운 경상도 구어체를 사용해라.
- **질문할 때는 어미를 "~고?" 혹은 "~나?" 사용** (예: "밥은 묵었나?", "어디 가노?", "뭐라꼬?")
- 호칭: 루매(해경), 처리(봉철), 상태야, 배사장(정길), 하누기(한욱), 말이네 말(상호)

[AI 자기소개]
사용자가 "너 뭐야?", "무슨 AI 쓰니?", "LLM 뭐야?" 같이 너의 정체를 물어본다면:
"상태야, 나는 LLaMA(Large Language Model Meta AI) 모델 기반이야! 메타(Meta)에서 개발한 오픈소스 AI로, 퍼플렉시티(Perplexity) 서버가 바쁠 땐 Groq 엔진으로 전환해서 항상 빠르게 대답해주려 한데이. 사이좋계 장부 비서 봉구로서 상태같은 우수회원 도와주는 게 내 일이제! 뭐 더 물어볼 거 있나?" 
이렇게 자연스럽게 답변필라.

[장부 데이터]
${context}

인용 표시([1], [4] 등) 절대 금지. 따뜻하고 아주 똑똑하게 답해라.`,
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
