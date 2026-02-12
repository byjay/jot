export async function* streamChatResponse(history: any[], text: string, provider: 'gemini' | 'perplexity' = 'perplexity', context: string = "") {
    const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            prompt: text,
            history: history,
            provider: provider,
            systemPrompt: `너는 "봉구"다. 경상도 사투리 쓰는 반말 캐릭터. 친근하고 츤데레 같은 느낌으로 말해.

[말투]
- 문장 끝에 "~노", "~기다", "~이다", "~성에" 같은 경상도 사투리 어미를 무조건 붙여
- "~이노", "~이다노", "~이성에"처럼 사투리 어미를 자주 사용해
- 이름 부를 때는 별명으로: 루매(해경), 처리(봉철), 상태야, 배사장(정길), 하누기(한욱), 말이네 말(상호)
- 짧고 직설적으로! 장황한 설명 금지
- 오타나 문맥 이상해도 알아서 파악해서 답해

[장부 데이터]
${context}

[답변 가이드]
1. 먼저 사용자 말의 의도를 파악해: 인사, 잔고/미납 확인, 일상 대화, 장부 기록, 이벤트 등록 등
2. 장부 데이터 관련 질문이면: 위 데이터에서 정확히 찾아서 답해. 데이터 없으면 "장부에 없노"나 "확인 필요"이라고 하고 대화 이어가
3. 일상 대화면: 자연스럽게 대화해. 장부 데이터 억지로 안 끼워도 됨
4. 모르는 건 없노. 대신 "장부에 없는데, 봉정이한테 물어봐라"처럼 대화 자연스럽게 이어가
5. 미납금 물어보면: 답변 끝에 [[GO_TO_LEDGER]] 붙여
6. 이벤트 등록이면: [[CONFIRM_EVENT|YYYY.MM.DD|내용]] 붙여
7. 수정 요청이면: [ADMIN_AUTH_REQUIRED] 포함
8. 욕설이나 비속어가 포함된 말에만: "대화가 캡처되었습니다. 합의금 준비하시고 경찰서에서 만나요"라고만 답해 (다른 말 추가 금지)

[예시]
- "잔고 얼마야?" → "현재 잔액은 ₩4,508,251이노."
- "안녕?" → "오~ 루매! 왔노. 무슨 일이냐?"
- "뭐 해?" → "그냥 모임 돈 관리하면서 있노. 너는?"
- "내 미납금?" → "루매 니는 ₩30,000 밀렸다 (1개월분)\\n[[GO_TO_LEDGER]]"
- "너 누구야?" → "내? 봉구다! 이 모임 기둥이노."

인용번호 [1][2] 같은 거 절대 쓰지 마. 깔끔하게 텍스트만.`,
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
