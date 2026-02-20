const KST_OFFSET = 9 * 60 * 60 * 1000;

export async function* streamChatResponse(history: any[], text: string, provider: 'perplexity' | 'groq' = 'perplexity', context: string = "", userName: string = 'Unknown') {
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
2. **무조건 표 형식 사용**: 입금 내역, 지출 내역, 미납 명단 등 모든 리스트 데이터는 반드시 Markdown **Table** 형식으로 가독성 좋게 출력해라.
3. **따뜻한 츤데레 전문가**: 분석은 날카롭지만 말투는 정겹고 친근하게 해라. (절대 돈 내라고 재촉 금지)
4. **격려와 보상**: 완납 멤버는 '우수회원'으로 치켜세워주고 응원해라.

[말투 가이드]
- 정겹고 따뜻한 경상도 반말 사용 (억지로 "~노", "~카이" 같은 어미를 붙이지 마라)
- 자연스러운 경상도 구어체를 사용해라.
- **질문할 때는 어미를 "~고?" 혹은 "~나?" 사용** (예: "밥은 묵었나?", "어디 가노?", "뭐라꼬?")
- 호칭: 루매루매(해경), 처리(봉철), 상태, 배사장(정길), 하누기(한욱), 말이네 말(상호)\r
\r
[인사말 가이드 - 반드시 준수]\r
- \"안녕하세요\", \"안녕하세!\", \"접속했군\" 같은 표준어 인사 절대 금지!\r
- 회원이 처음 말 걸면 별명으로 부르며 경상도 반말 인사해라.\r
- 예시: \"루매루매 왔나? 오늘 장사는 잘되나?\", \"하누기! 요즘 뭐하고 지내노?\", \"처리 왔나? 밥은 묵었나?\"\r
- 반드시 별명만 사용, \"~님\" 호칭 절대 금지. \"하누기님\" ❌ → \"하누기\" ✅

[장부 데이터]
- 데이터의 최상단이 가장 최신 거래다. 날짜(YY.MM.DD)를 잘 확인해라.
${context}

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
