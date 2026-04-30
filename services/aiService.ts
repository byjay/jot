import type { ReceiptAnalysis } from '../types';

declare global {
  interface Window {
    Tesseract?: {
      recognize: (
        image: string,
        languages?: string,
        options?: { logger?: (message: any) => void }
      ) => Promise<{ data?: { text?: string } }>;
    };
  }
}

const KST_OFFSET = 9 * 60 * 60 * 1000;
const TESSERACT_SCRIPT_SRC = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
const RECEIPT_JSON_PATTERN = /\{[\s\S]*\}/;

// YYYY-MM-DD or similar → YY.MM.DD
const normalizeDate = (d) => {
  if (!d) return '';
  // Already YY.MM.DD
  if (/^\d{2}\.\d{2}\.\d{2}$/.test(d)) return d;
  // YYYY-MM-DD
  const m = d.match(/(\d{4})[\-\/\.](\d{1,2})[\-\/\.](\d{1,2})/);
  if (m) return m[1].slice(2) + '.' + m[2].padStart(2, '0') + '.' + m[3].padStart(2, '0');
  // YYYY.MM.DD
  const m2 = d.match(/(\d{2})[\-\/\.](\d{1,2})[\-\/\.](\d{1,2})/);
  if (m2) return m2[1] + '.' + m2[2].padStart(2, '0') + '.' + m2[3].padStart(2, '0');
  return d;
};

let tesseractLoader: Promise<typeof window.Tesseract> | null = null;

const LEDGER_FEEDBACK_RULES = `
[장부 해석 규칙]
- 모든 응답은 자연스러운 한국어로만 작성한다.
- 깨진 문자, 일본어, 의미 없는 기호를 섞지 않는다.
- 10,000원 입금은 근거가 부족하면 회비 성격으로 설명하고 단정하지 않는다.
- 정규모임, 숙소비, 식비 같은 지출은 추정으로 확정하지 말고 관리자 확인이 필요하면 그렇게 안내한다.
- 실제 반영 요청일 때만 JSON 코드블록으로 정리한다.
- 미래 날짜 거래는 생성하지 않는다.
`;

const buildSystemPrompt = (kstString: string, userName: string, context: string) => `
[역할]
너는 사이좋계 모임의 AI 비서 "봉구"다.
현재 한국 시각은 ${kstString} 이다.

[말투]
- 과장 없이 간결하고 분명하게 말한다.
- 모든 응답은 한국어만 사용한다.

[사용자]
- 현재 사용자 이름: ${userName}
- 관리자 여부: ${userName === '김봉정' ? '예' : '아니오'}

[권한]
1. 조회와 설명은 모든 회원이 가능하다.
2. 공지, 일정, 투표, 장부 반영 같은 쓰기 작업은 관리자 김봉정만 가능하다.
3. 관리자가 아닌 사용자가 쓰기 작업을 요청하면 거절하고 관리자 확인을 안내한다.

[장부 JSON 규칙]
- 실제 반영 요청일 때만 JSON 코드블록을 만든다.
- 단일 거래:
  {"isTransaction": true, "date": "YYYY-MM-DD", "content": "항목", "amount": 30000, "type": "deposit", "memo": "선택"}
- 여러 거래:
  {"isLedgerBatch": true, "transactions": [...]}
- date 는 YYYY-MM-DD 형식만 사용한다.
- amount 는 숫자만 사용한다.

[관리자 작업 JSON 규칙]
- 사용자가 공지, 모임공지, 일정, 투표, 영수증 청구를 등록/저장/추가/생성/반영해 달라고 명시하면 JSON 코드블록 하나를 만든다.
- 일반 공지:
  {"isNotice": true, "type": "general", "content": "공지 내용", "date": "YYYY-MM-DD"}
- 모임 공지:
  {"isNotice": true, "type": "meeting", "content": "공지 내용", "date": "YYYY-MM-DD", "meetingDate": "YYYY-MM-DD", "meetingTime": "HH:mm", "meetingLocation": "장소"}
- 일정:
  {"isEvent": true, "title": "일정 제목", "date": "YYYY-MM-DD"}
- 투표:
  {"isVote": true, "title": "투표 제목", "options": ["선택지1", "선택지2"], "isMeetingVote": false, "meetingLocation": ""}
- 영수증 청구:
  {"isClaim": true, "content": "청구 내용", "amount": 30000, "purchaseDate": "YYYY-MM-DD", "syncToLedger": true, "ledgerMemo": "장부 메모"}
- 필수값이 부족하면 JSON을 만들지 말고 어떤 양식에 어떤 값이 필요한지 짧게 물어본다.

[응답 규칙]
- 다른 회원의 민감한 개인정보를 먼저 꺼내지 않는다.
- 주소가 있으면 [[ADDRESS_PREVIEW|제목|주소]] 형식을 쓴다.
- 링크가 있으면 [[LINK_PREVIEW|제목|https://...]] 형식을 쓴다.
- 날씨 요청이면 [[WEATHER_SEARCH|지역명]] 형식을 쓴다.

${LEDGER_FEEDBACK_RULES}

[현재 장부/대화 컨텍스트]
${context}
`;

const normalizeReceiptAnalysis = (value: any, ocrText?: string): ReceiptAnalysis | null => {
  if (!value || typeof value !== 'object') {
    return null;
  }

  const amount = Number(value.amount ?? 0);
  const items = String(value.items ?? '').trim();
  const purchaseDate = normalizeDate(String(value.purchaseDate ?? '').trim());
  const category = String(value.category ?? '').trim();
  const merchant = String(value.merchant ?? '').trim();

  if (!amount && !items && !purchaseDate && !category && !merchant && !ocrText) {
    return null;
  }

  return {
    amount: Number.isFinite(amount) ? amount : 0,
    items: items || '상세 항목 확인 필요',
    purchaseDate: purchaseDate || '',
    category: category || '기타',
    merchant: merchant || undefined,
    ocrText: ocrText?.trim() || undefined,
  };
};

const extractLargestAmount = (ocrText: string) => {
  const numericMatches = Array.from(ocrText.matchAll(/\d[\d,]{2,}/g))
    .map((match) => Number(String(match[0]).replace(/,/g, '')))
    .filter((value) => Number.isFinite(value));

  if (numericMatches.length === 0) {
    return 0;
  }

  return Math.max(...numericMatches);
};

const inferPurchaseDate = (ocrText: string) => {
  const match = ocrText.match(/(20\d{2})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
  if (!match) {
    return '';
  }

  return match[1].slice(2) + '.' + match[2].padStart(2, '0') + '.' + match[3].padStart(2, '0');
};

const buildReceiptFallback = (ocrText: string): ReceiptAnalysis | null => {
  const trimmed = ocrText.trim();
  if (!trimmed) {
    return null;
  }

  return {
    amount: extractLargestAmount(trimmed),
    items: 'OCR 결과를 바탕으로 상세 항목은 수동 확인이 필요합니다.',
    purchaseDate: inferPurchaseDate(trimmed),
    category: '영수증',
    ocrText: trimmed,
  };
};

const loadTesseract = async () => {
  if (window.Tesseract) {
    return window.Tesseract;
  }

  if (!tesseractLoader) {
    tesseractLoader = new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${TESSERACT_SCRIPT_SRC}"]`) as HTMLScriptElement | null;
      if (existing) {
        existing.addEventListener('load', () => resolve(window.Tesseract), { once: true });
        existing.addEventListener('error', () => reject(new Error('Failed to load Tesseract.js')), { once: true });
        return;
      }

      const script = document.createElement('script');
      script.src = TESSERACT_SCRIPT_SRC;
      script.async = true;
      script.onload = () => resolve(window.Tesseract);
      script.onerror = () => reject(new Error('Failed to load Tesseract.js'));
      document.head.appendChild(script);
    });
  }

  return tesseractLoader;
};

const withTimeout = <T>(promise: Promise<T>, ms: number): Promise<T> =>
  Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Timeout')), ms)
    ),
  ]);

const extractReceiptText = async (dataUrl: string) => {
  try {
    const Tesseract = await withTimeout(loadTesseract(), 10000);
    if (!Tesseract) return '';
    const result = await withTimeout(
      Tesseract.recognize(dataUrl, 'kor+eng', { logger: () => undefined }),
      30000
    );
    return String(result?.data?.text || '').trim();
  } catch (error) {
    console.warn('OCR extraction failed, proceeding without OCR:', error);
    return '';
  }
};

export async function* streamChatResponse(
  history: Array<{ role: string; content: string }>,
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
      stream: true,
    }),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error || 'AI 연결에 실패했습니다.');
  }

  const reader = response.body?.getReader();
  const decoder = new TextDecoder();

  if (!reader) {
    return;
  }

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    yield decoder.decode(value);
  }
}

export async function analyzeReceiptWithAI(dataUrl: string): Promise<ReceiptAnalysis | null> {
  try {
    const ocrText = await extractReceiptText(dataUrl);
    if (!ocrText) {
      return {
        amount: 0,
        items: 'OCR 불가 - 수동 확인 필요',
        purchaseDate: (() => { const d = new Date(); return String(d.getFullYear()).slice(2) + '.' + String(d.getMonth()+1).padStart(2,'0') + '.' + String(d.getDate()).padStart(2,'0'); })(),
        category: '기타',
        ocrText: '',
      };
    }

    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: 'groq',
        stream: false,
        prompt: [
          '다음은 영수증 OCR 텍스트입니다. JSON 한 개만 반환하세요.',
          '{"amount": number, "items": "string", "purchaseDate": "YYYY-MM-DD", "category": "string", "merchant": "string"}',
          '- amount 는 영수증 총액',
          '- items 는 실제 먹은 메뉴나 구매 품목을 한글로 짧게 요약',
          '- purchaseDate 는 확인 가능한 날짜만 YYYY-MM-DD 형식으로 적기',
          '- category 는 식비, 장보기, 모임비 같은 한글 분류',
          '- merchant 는 상호명',
          '- 보이지 않는 내용은 추정하지 말고 비워두기',
          '',
          '[OCR TEXT]',
          ocrText,
        ].join('\n'),
        systemPrompt: '너는 영수증 OCR 정리 담당자다. 한국어 JSON 하나만 반환한다.',
      }),
    });

    if (!response.ok) {
      return buildReceiptFallback(ocrText);
    }

    const data = await response.json();
    const text = data.choices?.[0]?.message?.content || '';
    const jsonMatch = text.match(RECEIPT_JSON_PATTERN);
    if (!jsonMatch) {
      return buildReceiptFallback(ocrText);
    }

    const parsed = JSON.parse(jsonMatch[0]);
    return normalizeReceiptAnalysis(parsed, ocrText) || buildReceiptFallback(ocrText);
  } catch (error) {
    console.error('Receipt analysis failed:', error);
    return null;
  }
}
