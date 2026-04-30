import type { Transaction } from '../types';
import { extractTransactionsFromAiPayload } from './aiLedgerImport';

const JSON_PATTERN = /\{[\s\S]*\}/;

const buildLedgerPrompt = (rawData: string) => [
  '다음 은행 입출금 내역 표를 장부 반영용 JSON으로만 변환하세요.',
  '설명 문장 없이 JSON 객체 하나만 반환하세요.',
  '',
  '[반환 스키마]',
  '{',
  '  "isLedgerBatch": true,',
  '  "transactions": [',
  '    {',
  '      "date": "YYYY-MM-DD HH:mm",',
  '      "transactionTime": "HH:mm",',
  '      "rawContent": "기재내용 원문",',
  '      "content": "기재내용 원문",',
  '      "withdrawal": 0,',
  '      "deposit": 30000,',
  '      "balance": 2172050,',
  '      "type": "deposit",',
  '      "amount": 30000,',
  '      "memo": "적요 또는 빈 문자열"',
  '    }',
  '  ]',
  '}',
  '',
  '[규칙]',
  '- 날짜와 시간이 있으면 반드시 보존합니다.',
  '- 찾으신금액은 withdrawal, 맡기신금액은 deposit 입니다.',
  '- 거래후 잔액은 balance 입니다.',
  '- 금액은 쉼표를 제거한 숫자로 반환합니다.',
  '- 행 순서는 원본 표 순서를 유지합니다.',
  '- 보이지 않는 값은 추정하지 말고 빈 문자열 또는 0으로 둡니다.',
  '',
  '[원본]',
  rawData
].join('\n');

export const normalizeLedgerUpdateWithOpenRouter = async (rawData: string): Promise<Transaction[]> => {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: 'openrouter',
      stream: false,
      prompt: buildLedgerPrompt(rawData),
      systemPrompt: 'You convert Korean bank ledger tables into strict JSON only. Do not add prose.',
      userName: 'ledger-admin'
    })
  });

  if (!response.ok) {
    throw new Error('OpenRouter ledger normalization failed');
  }

  const data = await response.json();
  const text = data.choices?.[0]?.message?.content || data.content || '';
  const jsonText = typeof text === 'string' ? (text.match(JSON_PATTERN)?.[0] || text) : JSON.stringify(data);
  const parsed = JSON.parse(jsonText);

  return extractTransactionsFromAiPayload(parsed, Date.now());
};
