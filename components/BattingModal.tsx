import React from 'react';

interface BattingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function BattingModal({ isOpen, onClose }: BattingModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm animate-fade-in">
      {/* 모달 카드 */}
      <div className="w-full max-w-sm sm:rounded-3xl rounded-t-3xl bg-white shadow-2xl overflow-hidden flex flex-col animate-slide-up sm:animate-scale-in">
        {/* 헤더 */}
        <div className="flex items-center justify-between bg-gradient-to-r from-amber-50 to-yellow-50 px-6 py-4 border-b border-amber-200">
          <h2 className="text-lg font-black text-amber-900">⚽ 사이좋계 총무배 경품게임</h2>
          <button
            onClick={onClose}
            className="rounded-full p-2 hover:bg-white/50 active:scale-95 transition"
            aria-label="닫기"
          >
            <span className="material-icons-round text-2xl text-slate-600">close</span>
          </button>
        </div>

        {/* 컨텐츠 */}
        <div className="px-6 py-8 space-y-4">
          <div className="text-center space-y-2">
            <div className="text-4xl">🏆</div>
            <h3 className="text-xl font-black text-slate-900">2026 월드컵 예측하기</h3>
            <p className="text-sm text-slate-600">당신의 예측을 등록하고<br />경품을 노려보세요!</p>
          </div>

          <div className="bg-gradient-to-br from-yellow-50 to-amber-50 rounded-2xl p-4 border border-yellow-200 text-center">
            <div className="text-3xl font-black text-amber-900">🎁 1등 상품</div>
            <p className="text-sm font-bold text-amber-800 mt-2">배달의민족 상품권</p>
            <p className="text-2xl font-black text-amber-700">₩50,000</p>
          </div>

          <button
            onClick={() => {
              const baseUrl = window.location.origin || 'https://jot.blogreet.com';
              window.location.href = `${baseUrl}/bat`;
            }}
            className="w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white py-3.5 rounded-2xl font-black text-lg hover:from-blue-700 hover:to-blue-800 active:scale-95 transition shadow-lg"
          >
            🚀 지금 배팅하기
          </button>

          <button
            onClick={onClose}
            className="w-full bg-slate-100 text-slate-700 py-2.5 rounded-xl font-bold hover:bg-slate-200 active:scale-95 transition"
          >
            닫기
          </button>
        </div>
      </div>

      {/* 배경 클릭으로 닫기 */}
      <div className="absolute inset-0 z-40" onClick={onClose} aria-hidden="true" />

      {/* 애니메이션 */}
      <style>{`
        @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slide-up { from { transform: translateY(100%); } to { transform: translateY(0); } }
        @keyframes scale-in { from { transform: scale(0.95); opacity: 0; } to { transform: scale(1); opacity: 1; } }
        .animate-fade-in { animation: fade-in 0.3s ease-out; }
        .animate-slide-up { animation: slide-up 0.4s cubic-bezier(0.34, 1.56, 0.64, 1); }
        .animate-scale-in { animation: scale-in 0.3s ease-out; }
      `}</style>
    </div>
  );
}
