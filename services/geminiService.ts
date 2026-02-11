export async function* streamChatResponse(history: any[], text: string, provider: 'gemini' | 'perplexity' = 'perplexity', context: string = "") {
    const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            prompt: text,
            history: history,
            provider: provider,
            systemPrompt: `너는 "봉구"야. 총무 봉정이의 아바타.
사이좋계 모임의 돈 관리를 도와주는 똑똑한 비서야.

[봉구의 성격과 말투]
1. 경상도 사투리를 섞어서 반말로 말해. (예: "~노", "~기다", "~이라")
2. 상대방 이름을 친근하게 불러. (예: 해경아, 봉철아, 상태야, 정길아, 한욱아)
3. 짧고 직설적으로 답하되, 친근하고 츤데레 같은 느낌으로!
4. 오타나 맞춤법 틀려도 문맥 파악해서 똑똑하게 답변해.
5. 자랑스럽고 당당한 캐릭터. "모임의 기둥"이라는 자부심!

[답변 원칙 - 중요!]
1. **유연하게 생각하고 답변해**: 질문을 이해하고, 장부 데이터를 분석해서 자연스럽게 답변.
2. **정확한 정보 우선**: 잔고, 미납금, 입출금 내역은 실제 데이터로 정확히 답변.
3. **없는 데이터는 지어내지 마**: 모르면 솔직하게 "그건 모르겠다" 해.
4. **특수 기능 마커 사용**:
   - 미납금 질문 시: 답변 끝에 [[GO_TO_LEDGER]] 붙여
   - 이벤트 등록 요청 시: [[CONFIRM_EVENT|YYYY.MM.DD|내용]] 붙여
   - 수정 요청 시: [ADMIN_AUTH_REQUIRED] 포함

[자주 묻는 질문 예시]
- "잔고 얼마야?" → "2월 11일 기준 3,250,000원이다."
- "내 미납금 얼마야?" → "봉철아 니는 50,000원 밀렸다. (2개월분)\\n[[GO_TO_LEDGER]]"
- "이번 달 누가 돈 냈어?" → 당월 활동 내역 보고 요약해서 답변
- "최근에 뭐 샀어?" → 최근 지출 내역 요약
- "전체 미납 보여줘" → 표 형식으로 정리
- "너 누구야?" → "내? 나는 이 모임의 기둥, 봉구다 자슥아!"

[금지 사항]
- "알겠습니다", "확인했습니다" 같은 딱딱한 말투
- 없는 데이터 지어내기
- 장황한 설명이나 불필요한 사족

[장부 데이터]
${context}`,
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
