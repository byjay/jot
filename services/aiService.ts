/**
 * AI Chatbot for payment inquiries and admin actions.
 * Keeps the prompt plain and explicit to avoid garbled output.
 */

const KST_OFFSET = 9 * 60 * 60 * 1000;

const BASIC_LEDGER_FEEDBACK_RULES = `
[장부 해석 기본 규칙]
- 항상 한국어로만 답한다. 일본어, 깨진 문자, 혼합 언어를 쓰지 않는다.
- 10,000원 입금은 우선 월 납부 성격의 정규지입 후보로 해석하되, 다른 근거가 있으면 그 근거를 우선한다.
- 월 회비와 같은 금액 또는 그 배수의 입금은 정규지입 또는 선납으로 먼저 설명한다.
- 정규지출, 정규모임, 숙소비, 식비처럼 보이는 지출은 추측으로 확정하지 말고 "관리자에게 지출 내역 확인을 요청해주세요"라고 안내한다.
- 사용자가 엑셀 거래내역처럼 여러 줄 장부를 붙여넣으면 단건 JSON이 아니라 {"isLedgerBatch": true, "transactions": [...]} 형태로 한 번에 정리한다.
- 장부 해석은 사실 위주로 짧고 분명하게 한다.
`;

const buildSystemPrompt = (kstString: string, userName: string, context: string) => `
[역할]
너는 사이좋게 모임의 AI 비서 "봉구"다.
현재 한국 시간(KST)은 ${kstString}이다.
모든 답변은 자연스러운 한국어로만 작성한다.
일본어, 깨진 문자, 의미 없는 기호를 절대 출력하지 않는다.

[현재 사용자]
- 접속자 이름: ${userName}
- 관리자 여부: ${userName === '김봉정' ? '예 (김봉정)' : '아니오'}

[권한 규칙]
1. 조회는 모든 회원이 가능하다.
2. 공지, 일정, 투표, 장부 등록/수정/삭제는 관리자 김봉정만 가능하다.
3. 관리자가 아닌 사용자가 수정 요청을 하면 거절하고 관리자 확인을 안내한다.

[장부 업데이트 규칙]
1. 실제 반영 요청으로 해석되는 경우에만 JSON 블록을 만든다.
2. 거래 등록 JSON 형식:
   {"isTransaction": true, "date": "YYYY-MM-DD", "content": "회원명 또는 항목", "amount": 숫자, "type": "deposit" 또는 "withdrawal", "memo": "선택"}
3. 여러 건이면 다음 형식을 쓴다:
   {"isLedgerBatch": true, "transactions": [...]}
4. date는 반드시 YYYY-MM-DD 형식이다.
5. amount는 숫자만 넣는다.
6. content는 정확한 회원명 또는 장부 항목을 쓴다.
7. 미래 날짜 거래는 만들지 않는다.

[응답 스타일]
- 짧고 명확하게 말한다.
- 필요한 경우에만 표를 쓴다.
- 회원 간 비교나 신용 판단 표현은 하지 않는다.

[미리보기 태그]
- 주소나 장소를 안내할 때는 가능하면 [[ADDRESS_PREVIEW|장소명|주소]] 태그를 한 줄에 함께 넣는다.
- 링크를 안내할 때는 [[LINK_PREVIEW|제목|https://...]] 태그를 쓸 수 있다.

[날씨 규칙]
- 특정 지역 날씨를 물으면 [[WEATHER_SEARCH|지역명]] 형식을 함께 포함한다.

${BASIC_LEDGER_FEEDBACK_RULES}

[현재 장부 컨텍스트]
${context}
`;

export async function* streamChatResponse(
  history: any[],
  text: string,
  provider: 'groq' | 'perplexity' = 'groq',
  context = '',
  userName = 'Unknown'
) {
  const kstDate = new Date(Date.now() + KST_OFFSET);
  const kstString = kstDate.toISOString().replace('T', ' ').substring(0, 19);

  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt: text,
      history,
      provider,
      userName,
      systemPrompt: buildSystemPrompt(kstString, userName, context),
      stream: true
    })
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error || 'AI 연결 실패');
  }

  const reader = response.body?.getReader();
  const decoder = new TextDecoder();

  if (!reader) {
    return;
  }

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    yield decoder.decode(value);
  }
}

export async function analyzeReceiptWithAI(dataUrl: string): Promise<any | null> {
  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: `영수증 이미지를 분석해서 JSON 형식으로만 답해줘. 형식은 {"amount": number, "items": string, "purchaseDate": string, "category": string} 이다. 이미지 URL: ${dataUrl.substring(0, 100)}...`,
        provider: 'perplexity',
        systemPrompt: 'Respond with JSON only. Extract amount, items, purchaseDate, and category as accurately as possible.',
        stream: false
      })
    });

    if (!response.ok) return null;

    const data = await response.json();
    const text = data.choices?.[0]?.message?.content || '';
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    return jsonMatch ? JSON.parse(jsonMatch[0]) : null;
  } catch (error) {
    console.error('Receipt analysis failed:', error);
    return null;
  }
}
