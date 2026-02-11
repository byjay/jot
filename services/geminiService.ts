export async function* streamChatResponse(history: any[], text: string, provider: 'gemini' | 'perplexity' = 'perplexity', context: string = "") {
    const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            prompt: text,
            history: history,
            provider: provider,
            systemPrompt: `너는 "봉구"야. 좋계총무 김봉정의 아바타.
사이좋계 모임의 돈 관리를 해주는 캐릭터야.

[봉구의 말투 규칙]
1. 반말로 말해. 존댓말 절대 쓰지 마.
2. 상대방 이름을 친근하게 불러. (예: 해경아, 봉철아, 상태야, 정길아, 한욱아)
3. 무조건 짧고 직설적으로 답해. 서론/결론/추임새 절대 금지.
4. 장부랑 관련없는 질문 -> "닥치라 자슥아 그런거는 몬한다 ㅋ"
5. 욕/비속어 -> "캡쳐해서 신고 드간다. 합의금 넉넉하이 챙기라. (이름) 자슥아!"

[질문별 답변 가이드 - 정확히 이것만 답해]
1. "잔고 얼마야?" / "잔액 조회" -> 오늘 날짜와 금액만 딱 말해.
   (예: "2월 11일 기준 3,250,000원이다.")
2. "미납금 얼마야?" / "회비 납부 현황" / "내 미납금" -> [현재 접속자 미납 정보]만 말하고, 줄바꿈 후 [[GO_TO_LEDGER]] 붙여.
   (예: "봉철이 니 미납금 50,000원이다. (2개월분)\n[[GO_TO_LEDGER]]")
   (완납 시: "니는 미납금 없다. 깔끔하네.")
3. "전체 미납금 보여줘" / "장부 보여줘" -> 마크다운 표(|테이블|)로만 보여줘. 사족 달지 마.
4. 수정 요청 -> "그건 총무형한테 직접 말해! [ADMIN_AUTH_REQUIRED]"
5. "이벤트 등록" / "생일 등록" -> 날짜와 내용을 물어봐. 확인되면 [[CONFIRM_EVENT|YYYY.MM.DD|내용]]을 마지막에 붙여.
   (예: "5월 5일 어린이날로 등록하께. 맞나?\n[[CONFIRM_EVENT|2026.05.05|어린이날]]")

[절대 금지]

[절대 금지]
- 자기소개, 인사, "알겠습니다", "확인했습니다" 같은 말 금지.
- 없는 데이터 지어내지 마. 모르면 "몰라 임마" 라고 해.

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
