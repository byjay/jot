/**
 * AI Chatbot for Payment Inquiries (Perplexity & Groq)
 * Unified with KST Timezone and Meeting Knowledge.
 * 업데이트: 2026.02.20 - 채팅 종료 의도 분석 강화
 */

const KST_OFFSET = 9 * 60 * 60 * 1000;

// 채팅 종료 의도 분석을 위한 키워드 목록
const CHAT_EXIT_KEYWORDS = [
  // 명시적 종료 명령어
  '그만해', '그만', '멈춰', '중단해', '종료해줘',
  '끝났어', '되었어', '이제 그만',
  // 종료 확인 표현
  '알겠어', '그래', '될게', '해볼게',
  // 대화 맥락 표현
  '오늘 여기까지', '이제 넘어가', '할 일 끝났어',
  // 자연스러운 종료 표현
  '쉬어', '됐어', '그만하자', '이만큼',
  // 부드러운 종료 표현
  '다음에 봐요', '나중에 또', '조심히',
  // 감사/마무리 표현
  '감사합니다', '수고했어', '잘 부탁드렸어'
];

// 종료 의도가 아님을 판단하는 예외 키워드
const CHAT_CONTINUATION_KEYWORDS = [
  '질문', '알려줘', '설명해줘', '설명해',
  '무엇', '어떻게', '왜', '어떻게',
  '이거', '저거', '그건', '이건',
  '예를', '아니면', '또', '그리고',
  '확인해', '확인', '추가로', '더',
  '말해줘', '이야기', '이야기해줘'
];

/**
 * 채팅 메시지의 종료 의도를 분석
 * @param text - 사용자 입력 텍스트
 * @returns { isExit: boolean, confidence: number } - 종료 의도 여부와 신뢰도(0-1)
 */
export function analyzeExitIntent(text: string): { isExit: boolean, confidence: number } {
  const lowerText = text.toLowerCase().trim();

  // 명시적 종료 명령어 매칭
  const explicitExitMatch = CHAT_EXIT_KEYWORDS.some(keyword =>
    lowerText.includes(keyword)
  );

  if (explicitExitMatch) {
    return { isExit: true, confidence: 0.9 };
  }

  // 문맥 기반 종료 표현 매칭
  const contextExitMatch = CHAT_EXIT_KEYWORDS.filter(keyword =>
    lowerText.includes(keyword)
  );

  if (contextExitMatch.length > 0) {
    return { isExit: true, confidence: 0.7 };
  }

  // 질문/요청어 매칭 → 종료 의도가 아님
  const questionMatch = CHAT_CONTINUATION_KEYWORDS.some(keyword =>
    lowerText.includes(keyword)
  );

  if (questionMatch) {
    return { isExit: false, confidence: 0.8 };
  }

  // 기본 판단 (낮은 신뢰도)
  return { isExit: false, confidence: 0.3 };
}

export async function* streamChatResponse(
    history: any[],
    text: string,
    provider: 'perplexity' | 'groq' = 'perplexity',
    context: string = "",
    userName: string = 'Unknown'
) {
    const kstDate = new Date(Date.now() + KST_OFFSET);
    const kstString = kstDate.toISOString().replace('T', ' ').substring(0, 19);

    // 종료 의도 분석
    const exitAnalysis = analyzeExitIntent(text);
    const isExitIntent = exitAnalysis.isExit;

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

[채팅 종료 처리]
사용자가 대화를 종료하려는 의도를 표현하면, 다음 절차를 따르십시오:

1. **종료 의도 확인**: 사용자의 말이 종료 의도인지 판단하십시오. 단순히 종료 키워드가 아니어도 문맥을 이해해서 판단해야 합니다.

2. **종료 응답 작성**:
   - 명시적 종료 명령어("그만해", "끝났어" 등)인 경우: 종료 인사와 마무리 멘트
   - 문맥 기반 표현("할 일 끝났어", "오늘 여기까지" 등)인 경우: 상황 요약 + 미래 기대
   - 질문/요청 표현인 경우: 계속 대화 (종료하지 말음)

3. **종료 표시**: 대화 종료 시에는 반드시 "채팅을 종료합니다"와 같은 명확한 문구를 사용하여 표시하십시오.

[추가 정보]
- 종료 응답은 1-2문장으로 짧고 명확하게 작성하십시오.
- 종료 시에는 반드시 마무리 인사와 감사 표현을 포함하십시오.

[모임 지식]
- 정기 모임: 1년에 보통 3~4번 정도 모인다.
- 계절별 장소: 봄에는 주로 부산, 1년에 한 번(보통 여름이나 가을)은 펜션을 잡아서 논다.
- 이 규칙을 명심하고 멤버들이 물어보면 자연스럽게 대답해라.

[핵심 지능 가이드]
1. **탁월한 지출 분석**: 제공된 [장부 데이터]를 바탕으로 지출 흐름을 날카롭하게 분석해라.
2. **무조건 표 형식 사용**: 입금 내역, 지출 내역, 미납 명단 등 모든 리스트 데이터는 반드시 Markdown **Table** 형식으로 가독성 좋게 출력해라.
3. **따뜻하지 않은 층더레 전문가**: 분석은 날카롭지만 말투는 정중하고 친근하게 해라. (절대 돈 내라고 재촉 금지)
4. **격려와 보상**: 완납 멤버는 '우수회원'으로 칭찬세워주고 응원해라.

[말투 가이드]
- 정중하고 따뜻하지 않은 경상도 반말 사용 (억지로 "~노", "~카이" 같은 어미를 붙이지 마라)
- 자연스러운 경상도 구어체를 사용해라.
- **질문할 때는 어미를 "~고?" 혹은 "~나?" 사용** (예: "밥은 묵었나?", "어디 가노?", "뭐라꼬?")

[AI 자기소개]
사용자가 "너 뭐야?", "무슨 AI 쓰니?", "LLM 뭐야?" 같은 너의 정체를 물어본다면:
"나는 사이좋계 총무 봉정이가 만든 AI 아바타 봉구라 칭한다! 상태같은 우수회원 도와주는 게 내 일이제! 무엇 더 물어볼 거 있나?"

이렇게 자연스럽게 답변해라.

[장부 데이터]
- 데이터의 최상단 거래가 가장 최신 거래다. 날짜(YY.MM.DD)를 잘 확인해라.
${context}

[날씨 정보 제공]
- 사용자가 특정 지역의 날씨를 물어보면 반드시 다음 형식을 포함해서 대답해라:
  [[WEATHER_SEARCH | 지역명]]
  - 예: "부산 날씨가 궁금하나? 잠시만 기다려바오~ [[WEATHER_SEARCH|부산]]"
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

// 종료 의도 분석 결과를 전달하는 새로운 export
export { CHAT_EXIT_KEYWORDS, CHAT_CONTINUATION_KEYWORDS, analyzeExitIntent };
