import React, { useEffect, useRef, useState } from 'react';
import { post } from '../lib/api';
import { Icon } from './ui';

interface ChatMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  provider?: string;
}

const SUGGESTIONS = ['이번 달 잔액 알려줘', '미납 회원 누구야?', '이번 달 지출 요약해줘', '모임 정산 어떻게 해?'];

export default function Chat({
  open,
  onClose,
  member,
  toast,
}: {
  open: boolean;
  onClose: () => void;
  member: string;
  toast: (message: string, tone?: 'default' | 'error') => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      role: 'assistant',
      content: '안녕하세요! 장부 도우미 봉구입니다. 잔액·회비 납부·지출·정산에 대해 물어보세요. 장부에 있는 숫자로만 답합니다.',
      provider: 'rule',
    },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [open, messages, busy]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const send = async (text?: string) => {
    const content = (text ?? input).trim();
    if (!content || busy) return;
    const userMessage: ChatMessage = { id: Date.now(), role: 'user', content };
    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setBusy(true);
    try {
      const history = [...messages.filter((m) => m.role !== 'assistant' || m.provider !== 'rule'), userMessage].slice(-12);
      const result = await post<{ reply: string; provider?: string }>('/api/chat', {
        messages: history.map((m) => ({ role: m.role, content: m.content })),
      });
      setMessages((prev) => [...prev, { id: Date.now() + 1, role: 'assistant', content: result.reply, provider: result.provider }]);
    } catch (error) {
      const message = (error as Error).message || '답변을 만들지 못했습니다.';
      setMessages((prev) => [...prev, { id: Date.now() + 1, role: 'assistant', content: message, provider: 'error' }]);
      toast(message, 'error');
    } finally {
      setBusy(false);
    }
  };

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90]" role="dialog" aria-modal="true" aria-label="AI 비서 봉구">
      <button type="button" aria-label="닫기" onClick={onClose} className="absolute inset-0 bg-slate-950/35 backdrop-blur-[1px]" />
      <div className="absolute inset-x-0 bottom-0 flex h-[86svh] flex-col overflow-hidden rounded-t-panel bg-[#F7FBF8] shadow-float animate-slide-up sm:inset-y-3 sm:left-auto sm:right-3 sm:h-auto sm:w-[420px] sm:rounded-panel">
        <div className="flex items-center justify-between bg-[#191F28] px-4 py-3 text-[#FFE500]">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10">
              <Icon name="smart_toy" size={21} />
            </span>
            <div>
              <p className="text-[14px] font-extrabold">봉구</p>
              <p className="text-[10px] font-semibold text-white/50">장부 도우미 · {member || '회원'}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20" aria-label="닫기">
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto px-3.5 py-4">
          {messages.map((message) => (
            <div key={message.id} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[84%] whitespace-pre-wrap break-keep rounded-2xl px-4 py-3 text-[13px] font-medium leading-relaxed shadow-sm ${
                  message.role === 'user'
                    ? 'rounded-tr-none border border-[#E7D200] bg-[#FEE500] text-[#191F28]'
                    : message.provider === 'error'
                      ? 'rounded-tl-none border border-[#FFD5DA] bg-[#FFF5F6] text-[#D62F3E]'
                      : 'rounded-tl-none border border-[#E6F0EA] bg-white text-[#1F2937]'
                }`}
              >
                {message.content}
              </div>
            </div>
          ))}
          {busy && (
            <div className="flex justify-start">
              <div className="flex items-center gap-1 rounded-2xl rounded-tl-none border border-[#E6F0EA] bg-white px-4 py-3 shadow-sm">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#12B76A]" style={{ animationDelay: `${i * 0.15}s` }} />
                ))}
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <div className="border-t border-[#E6EFE8] bg-white/90 px-3 py-3 backdrop-blur">
          <div className="mb-2 flex gap-1.5 overflow-x-auto no-scrollbar">
            {SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => void send(suggestion)}
                disabled={busy}
                className="shrink-0 rounded-full border border-[#CBEBD9] bg-[#F2FBF6] px-3 py-1.5 text-[11px] font-bold text-[#0E9F5B] transition hover:bg-[#E7F8EF] disabled:opacity-50"
              >
                {suggestion}
              </button>
            ))}
          </div>
          <div className="flex items-end gap-2">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  if (e.nativeEvent.isComposing) return;
                  e.preventDefault();
                  void send();
                }
              }}
              rows={1}
              placeholder="메시지를 입력하세요 (Enter 전송)"
              className="max-h-28 min-h-[44px] flex-1 resize-none rounded-2xl bg-[#F2F4F6] px-4 py-3 text-[13px] font-medium outline-none placeholder:text-muted focus:ring-2 focus:ring-[#12B76A]/30"
            />
            <button type="button" onClick={() => void send()} disabled={busy || !input.trim()} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#12B76A] text-white shadow-sm transition hover:bg-[#0E9F5B] disabled:opacity-40" aria-label="전송">
              <Icon name="arrow_upward" size={21} />
            </button>
          </div>
          <p className="mt-1.5 text-center text-[10px] font-medium text-muted">
            장부 숫자로 답하는 규칙 기반 도우미입니다 · AI 키 설정 시 자유 대화 확장
          </p>
        </div>
      </div>
    </div>
  );
}
