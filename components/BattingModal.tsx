import React from 'react';
import { BattingMatch } from '../types';
import { BattingPanel } from './BattingPanel';

interface BattingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExpand?: () => void;  // 팝업을 클릭하면 풀스크린으로 확대
  currentUser?: string;
  matches: BattingMatch[];
  onPlaceBet?: (matchId: number, team: string) => void;
}

export default function BattingModal({
  isOpen,
  onClose,
  onExpand,
  currentUser,
  matches,
  onPlaceBet,
}: BattingModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm animate-fade-in">
      {/* 모달 카드 - 클릭하면 풀스크린으로 확대 */}
      <div
        onClick={onExpand}
        className="w-full max-w-2xl max-h-[90vh] sm:rounded-3xl rounded-t-3xl bg-white shadow-2xl overflow-hidden flex flex-col animate-slide-up sm:animate-scale-in cursor-pointer hover:shadow-3xl transition-all duration-300"
      >
        {/* 헤더 - 닫기 버튼 */}
        <div className="sticky top-0 z-10 flex items-center justify-between bg-gradient-to-r from-amber-50 to-yellow-50 px-6 py-4 border-b border-amber-200">
          <h2 className="text-lg font-black text-amber-900">🌍 월드컵 베팅</h2>
          <button
            onClick={onClose}
            className="rounded-full p-2 hover:bg-white/50 active:scale-95 transition"
            aria-label="닫기"
          >
            <span className="material-icons-round text-2xl text-slate-600">close</span>
          </button>
        </div>

        {/* 컨텐츠 */}
        <div className="flex-1 overflow-y-auto">
          <BattingPanel
            currentUser={currentUser}
            matches={matches}
            onPlaceBet={onPlaceBet}
          />
        </div>
      </div>

      {/* 배경 클릭으로 닫기 */}
      <div
        className="absolute inset-0 z-40"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* 애니메이션 */}
      <style>{`
        @keyframes fade-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes slide-up {
          from { transform: translateY(100%); }
          to { transform: translateY(0); }
        }
        @keyframes scale-in {
          from { transform: scale(0.95); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }
        .animate-fade-in { animation: fade-in 0.3s ease-out; }
        .animate-slide-up { animation: slide-up 0.4s cubic-bezier(0.34, 1.56, 0.64, 1); }
        .animate-scale-in { animation: scale-in 0.3s ease-out; }
      `}</style>
    </div>
  );
}
