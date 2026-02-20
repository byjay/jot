// 앱 설치 사용법 팝업 컴포넌트
import { useState, useEffect } from 'react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onInstallApp: () => void;
}

export default function AppInstallGuide({ isOpen, onClose, onInstallApp }: Props) {
  const [showGroqChat, setShowGroqChat] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setShowGroqChat(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 animate-fade-in">
      <div className="w-full max-w-2xl bg-white shadow-2xl rounded-3xl overflow-hidden border border-blue-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-6 text-white">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold flex items-center gap-2">
                <span className="material-icons-round">smartphone</span>
                앱 설치 안내
              </h2>
              <p className="text-sm text-blue-100 mt-1">사이좋계 앱 설치 및 사용법</p>
            </div>
            <button
              onClick={onClose}
              className="text-sm bg-white/20 hover:bg-white/30 px-3 py-2 rounded-lg transition-colors"
            >
              닫기
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
          {/* PWA 설치 섹션 */}
          <div className="bg-blue-50 border border-blue-200 rounded-2xl p-5">
            <h3 className="font-bold text-blue-900 text-lg mb-3 flex items-center gap-2">
              <span className="material-icons-round text-blue-600">download</span>
              앱 설치 방법
            </h3>
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <span className="flex-shrink-0 w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold text-sm">1</span>
                <div>
                  <p className="font-semibold text-gray-800">Chrome 또는 Samsung 인터넷 사용</p>
                  <p className="text-sm text-gray-600 mt-1">
                    오른쪽 상단 메뉴(<span className="material-icons-round text-base align-middle">more_vert</span>) 클릭
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="flex-shrink-0 w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold text-sm">2</span>
                <div>
                  <p className="font-semibold text-gray-800">"앱 설치" 또는 "홈 화면에 추가" 클릭</p>
                  <p className="text-sm text-gray-600 mt-1">
                    설치 버튼을 누르면 바로 앱으로 설치됩니다
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-blue-200">
              <p className="text-sm text-blue-700 font-medium flex items-center gap-2">
                <span className="material-icons-round">info</span>
                설치 후 홈 화면에서 바로 아이콘으로 접속 가능합니다!
              </p>
            </div>
          </div>

          {/* AI 명령 센터 섹션 */}
          <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-5">
            <h3 className="font-bold text-indigo-900 text-lg mb-3 flex items-center gap-2">
              <span className="material-icons-round text-indigo-600">psychology</span>
              AI 명령 센터
            </h3>
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <span className="flex-shrink-0 w-8 h-8 bg-indigo-600 text-white rounded-full flex items-center justify-center font-bold text-sm">1</span>
                <div>
                  <p className="font-semibold text-gray-800">강력한 AI 기능</p>
                  <p className="text-sm text-gray-600 mt-1">
                    Groq GPT-4o 모델을 사용하여 빠르고 정확한 응답 제공
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="flex-shrink-0 w-8 h-8 bg-indigo-600 text-white rounded-full flex items-center justify-center font-bold text-sm">2</span>
                <div>
                  <p className="font-semibold text-gray-800">편리한 장부 관리</p>
                  <p className="text-sm text-gray-600 mt-1">
                    AI로 자동으로 장부 내역 분석 및 요약
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="flex-shrink-0 w-8 h-8 bg-indigo-600 text-white rounded-full flex items-center justify-center font-bold text-sm">3</span>
                <div>
                  <p className="font-semibold text-gray-800">깔끔한 연동</p>
                  <p className="text-sm text-gray-600 mt-1">
                    에러 없이 안정적으로 AI 기능 작동
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 장부 기능 섹션 */}
          <div className="bg-green-50 border border-green-200 rounded-2xl p-5">
            <h3 className="font-bold text-green-900 text-lg mb-3 flex items-center gap-2">
              <span className="material-icons-round text-green-600">check_circle</span>
              편리한 장부 확인
            </h3>
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <span className="flex-shrink-0 w-8 h-8 bg-green-600 text-white rounded-full flex items-center justify-center font-bold text-sm">1</span>
                <div>
                  <p className="font-semibold text-gray-800">실시간 미납금 확인</p>
                  <p className="text-sm text-gray-600 mt-1">
                    당월분 제외 미납금을 즉시 확인 가능
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="flex-shrink-0 w-8 h-8 bg-green-600 text-white rounded-full flex items-center justify-center font-bold text-sm">2</span>
                <div>
                  <p className="font-semibold text-gray-800">상세 필터링</p>
                  <p className="text-sm text-gray-600 mt-1">
                    연도/월/회원별/입출금 필터링
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="flex-shrink-0 w-8 h-8 bg-green-600 text-white rounded-full flex items-center justify-center font-bold text-sm">3</span>
                <div>
                  <p className="font-semibold text-gray-800">투표 및 공지 기능</p>
                  <p className="text-sm text-gray-600 mt-1">
                    모임 일정 및 투표 관리
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-green-200">
              <p className="text-sm text-green-700 font-medium flex items-center gap-2">
                <span className="material-icons-round">auto_awesome</span>
                모든 기능이 웹과 앱에서 동일하게 작동합니다!
              </p>
            </div>
          </div>

          {/* 버튼 영역 */}
          <div className="flex gap-3 pt-4 border-t border-gray-200">
            <button
              onClick={() => setShowGroqChat(true)}
              className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-4 rounded-2xl font-bold transition-all flex items-center justify-center gap-2"
            >
              <span className="material-icons-round">psychology</span>
              AI 명령 센터 열기
            </button>
            <button
              onClick={onInstallApp}
              className="flex-1 bg-blue-600 hover:bg-blue-700 text-white px-6 py-4 rounded-2xl font-bold transition-all flex items-center justify-center gap-2"
            >
              <span className="material-icons-round">install_mobile</span>
              앱 설치하기
            </button>
          </div>
        </div>

        {/* Groq Chat Modal */}
        {showGroqChat && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[60] p-4">
            <button
              onClick={() => setShowGroqChat(false)}
              className="absolute top-4 right-4 text-white text-3xl z-[70]"
            >
              ✕
            </button>
            <div className="w-full h-[80vh] bg-slate-900 rounded-2xl overflow-hidden">
              <div className="bg-slate-800 p-5 text-white flex justify-between items-center">
                <div>
                  <h2 className="text-lg font-bold flex items-center gap-2">
                    <span className="w-3 h-3 bg-green-400 rounded-full animate-pulse"></span>
                    Groq AI 명령 센터
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">Target Model: <span className="text-indigo-300 font-mono">openai/gpt-oss-120b</span></p>
                </div>
              </div>
              <div id="chatDisplay" className="flex-1 p-6 flex flex-col overflow-y-auto min-h-0 bg-slate-50">
                <div className="ai bubble">시스템 가동 준비 완료. 사령관님, 명령을 입력하십시오.</div>
              </div>
              <div className="p-4 bg-slate-800 border-t border-slate-700 shrink-0">
                <div className="flex gap-3">
                  <input
                    type="text"
                    placeholder="여기에 명령을 입력하세요 (Enter)"
                    className="flex-1 p-4 rounded-2xl bg-slate-700 border border-slate-600 text-white text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                  <button
                    className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-4 rounded-2xl font-semibold transition-colors"
                  >
                    실행
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        <style>{`
          @keyframes fade-in {
            from { opacity: 0; transform: scale(0.95); }
            to { opacity: 1; transform: scale(1); }
          }
          .animate-fade-in {
            animation: fade-in 0.3s ease-out;
          }
          .bubble { max-width: 85%; padding: 12px; border-radius: 15px; line-height: 1.5; margin-bottom: 10px; }
          .user { background: #3b82f6; color: white; align-self: flex-end; border-bottom-right-radius: 2px; }
          .ai { background: #f3f4f6; color: #1f2937; align-self: flex-start; border-bottom-left-radius: 2px; border: 1px solid #e5e7eb; }
        `}</style>
      </div>
    </div>
  );
}
