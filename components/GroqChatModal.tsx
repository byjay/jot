// Groq AI API와 연동된 채팅 컴포넌트
// a.html과 동일한 기능 제공

import { useState, useRef, useEffect } from 'react';

interface Message {
  id: number;
  role: 'user' | 'ai';
  content: string;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  currentUser: string;
}

// 서버 프록시를 통해 Groq API 호출 (API 키는 서버에서 관리)
const ENDPOINT = "/api/chat";

export default function GroqChatModal({ isOpen, onClose, currentUser }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen && messages.length === 0) {
      // 모달 열리면 첫 인사말 추가
      setMessages([{
        id: Date.now(),
        role: 'ai',
        content: '시스템 가동 준비 완료. 사령관님, 명령을 입력하십시오.'
      }]);
    }
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendToGroq = async () => {
    const text = input.trim();
    if (!text) return;

    // 1. 사용자 메시지 추가
    const userMsg: Message = {
      id: Date.now(),
      role: 'user',
      content: text
    };
    setMessages(prev => [...prev, userMsg]);
    setInput('');

    // 2. 로딩 상태로 변경
    setIsLoading(true);
    const loadingMsg: Message = {
      id: Date.now() + 1,
      role: 'ai',
      content: '분석 중...'
    };
    setMessages(prev => [...prev, loadingMsg]);

    try {
      // 서버 프록시를 통한 Groq API 호출 (모델 순환 자동 적용)
      const response = await fetch(ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt: text,
          provider: 'groq',
          userName: currentUser,
          history: messages.filter(m => m.content !== '분석 중...').map(m => ({
            role: m.role === 'ai' ? 'assistant' : 'user',
            content: m.content
          })),
          stream: false
        })
      });

      const result = await response.json() as any;

      // 서버 프록시 응답 처리
      const aiContent = result.choices?.[0]?.message?.content || result.error || '오류: 응답을 찾을 수 없습니다.';
      setMessages(prev => {
        const updated = [...prev];
        const loadingIndex = updated.findIndex(m => m.content === '분석 중...');
        if (loadingIndex !== -1) {
          updated[loadingIndex] = {
            ...updated[loadingIndex],
            content: aiContent
          };
        }
        return updated;
      });

    } catch (err: any) {
      setMessages(prev => {
        const updated = [...prev];
        const loadingIndex = updated.findIndex(m => m.content === '분석 중...');
        if (loadingIndex !== -1) {
          updated[loadingIndex] = {
            ...updated[loadingIndex],
            content: `시스템 연결 오류: ${err.message || '알 수 없는 오류'}`
          };
        }
        return updated;
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 animate-fade-in">
      <div className="w-full max-w-3xl bg-white shadow-2xl rounded-2xl overflow-hidden border border-slate-200 flex flex-col max-h-[80vh]">
        {/* Header */}
        <div className="bg-slate-900 p-5 text-white flex justify-between items-center shrink-0">
          <div>
            <h2 className="text-lg font-bold flex items-center gap-2">
              <span className="w-3 h-3 bg-green-400 rounded-full animate-pulse"></span>
              Groq AI 명령 센터
            </h2>
            <p className="text-xs text-slate-400 mt-1">Target Model: <span className="text-indigo-300 font-mono">openai/gpt-oss-120b</span></p>
          </div>
          <button
            onClick={onClose}
            className="text-[10px] bg-slate-700 px-2 py-1 rounded text-slate-300 uppercase tracking-widest hover:bg-slate-600 transition-colors"
          >
            닫기
          </button>
        </div>

        {/* Chat Display */}
        <div id="chatDisplay" className="flex-1 p-6 flex flex-col box-border overflow-y-auto min-h-0">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`max-w-[85%] p-4 rounded-2xl mb-3 leading-relaxed ${msg.role === 'user'
                ? 'bg-blue-600 text-white ml-auto rounded-br-none'
                : 'bg-gray-100 text-gray-800 mr-auto rounded-bl-none'
                }`}
            >
              <div className="text-[10px] font-bold mb-1 opacity-70">
                {msg.role === 'user' ? '사용자' : 'AI'}
              </div>
              <div>{msg.content}</div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 shrink-0">
          <div className="flex gap-3">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && !isLoading && sendToGroq()}
              placeholder="여기에 명령을 입력하세요 (Enter)"
              disabled={isLoading}
              className="flex-1 p-4 rounded-2xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none transition-all disabled:opacity-50 disabled:bg-gray-100 text-sm"
            />
            <button
              onClick={sendToGroq}
              disabled={isLoading || !input.trim()}
              className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:bg-gray-400 text-white px-6 py-4 rounded-2xl font-semibold transition-colors flex items-center gap-2 shrink-0"
            >
              {isLoading ? (
                <>
                  <div className="w-5 h-5 border-3 border-white border-t-transparent rounded-full animate-spin"></div>
                  분석 중...
                </>
              ) : (
                '실행'
              )}
            </button>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes fade-in {
          from { opacity: 0; transform: scale(0.95); }
          to { opacity: 1; transform: scale(1); }
        }
        .animate-fade-in {
          animation: fade-in 0.3s ease-out;
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
        .animate-spin {
          animation: spin 1s linear infinite;
        }
      `}</style>
    </div>
  );
}
