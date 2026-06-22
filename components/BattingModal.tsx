import React from 'react';

interface BattingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function BattingModal({ isOpen, onClose }: BattingModalProps) {
  if (!isOpen) return null;

  return (
    <div className="bm3d fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in">
      {/* 모달 카드 — 다크 메탈릭 3D */}
      <div className="bm3d-card relative z-50 w-full max-w-sm sm:rounded-3xl rounded-t-3xl overflow-hidden flex flex-col animate-slide-up sm:animate-scale-in">
        {/* 헤더 */}
        <div className="bm3d-head flex items-center justify-between px-6 py-4">
          <h2 className="text-lg font-black bm3d-gold-text">⚽ 사이좋계 총무배 경품게임</h2>
          <button
            onClick={onClose}
            className="bm3d-x rounded-full p-2 active:scale-95 transition"
            aria-label="닫기"
          >
            <span className="material-icons-round text-2xl">close</span>
          </button>
        </div>

        {/* 컨텐츠 */}
        <div className="px-6 py-6 space-y-4 flex flex-col">
          <div className="text-center space-y-1">
            <h3 className="text-lg font-black bm3d-title">2026 월드컵 예측하기</h3>
            <p className="text-xs bm3d-sub">당신의 예측을 등록하고 경품을 노려보세요!</p>
          </div>

          {/* 경품 정보 — 다크 골드 글로우 */}
          <div className="bm3d-prize rounded-2xl p-5 text-center space-y-2">
            <div className="text-5xl drop-shadow-[0_2px_8px_rgba(201,150,42,.6)]">🏆</div>
            <div className="text-xl font-black bm3d-gold-text">1등 상품</div>
            <div className="text-sm font-bold bm3d-sub">배달의민족 상품권</div>
            <div className="text-3xl font-black bm3d-gold-amt">₩50,000</div>
          </div>

          <a
            href="https://jot.blogreet.com/bat"
            target="_self"
            className="bm3d-cta w-full py-3.5 rounded-2xl font-black text-lg active:scale-95 transition text-center no-underline"
          >
            🚀 지금 배팅하기
          </a>

          <button
            onClick={onClose}
            className="bm3d-close w-full py-2.5 rounded-xl font-bold active:scale-95 transition"
          >
            닫기
          </button>
        </div>
      </div>

      {/* 배경 클릭으로 닫기 */}
      <div className="absolute inset-0 z-40" onClick={onClose} aria-hidden="true" />

      {/* 다크 메탈릭 3D 스킨 + 애니메이션 (SEASTAR 3D-skin 레시피 참조) */}
      <style>{`
        /* 메탈 면 */
        .bm3d-card{
          background:linear-gradient(160deg,#23262c,#15171b);
          box-shadow:0 1px 0 rgba(255,255,255,.10) inset, 0 -2px 2px rgba(0,0,0,.5) inset,
                     0 10px 30px rgba(0,0,0,.6), 0 0 0 1px rgba(0,0,0,.55);
          color:#e9eaee;
        }
        .bm3d-head{
          background:linear-gradient(180deg,#23262c,#1b1d21);
          border-bottom:1px solid rgba(0,0,0,.5);
          box-shadow:0 1px 0 rgba(255,255,255,.08) inset, 0 -1px 0 rgba(0,0,0,.5) inset;
        }
        /* ⚠️ 전역 index.css 의 h*/p/div/button{color:#0f172a !important} 를 이기려면 !important 필수 */
        .bm3d-title{ color:#ffffff !important; font-weight:900 !important; text-shadow:0 1px 3px rgba(0,0,0,.7); }
        .bm3d-sub{ color:#ffffff !important; font-weight:800 !important; text-shadow:0 1px 2px rgba(0,0,0,.7); }
        /* 골드 텍스트 — 밝은 금색으로 끌어올려 검은 배경에서도 또렷하게 (color:transparent 유지가 핵심) */
        .bm3d-gold-text{
          background:linear-gradient(180deg,#ffeeb0,#ffd35e);
          -webkit-background-clip:text; background-clip:text; color:transparent !important;
          filter:drop-shadow(0 1px 2px rgba(0,0,0,.55));
        }
        .bm3d-gold-amt{
          background:linear-gradient(180deg,#fff0bd,#ffce5a 55%,#f0a92e);
          -webkit-background-clip:text; background-clip:text; color:transparent !important;
          filter:drop-shadow(0 1px 2px rgba(0,0,0,.5));
          text-shadow:0 0 22px rgba(255,200,70,.45);
        }

        /* 닫기(X) — 중립 다크 베벨 */
        .bm3d-x{ color:#d6d9e0 !important; }
        .bm3d-x:hover{ background:rgba(255,255,255,.10); color:#ffffff !important; }

        /* 경품 박스 — 인셋 다크 + 골드 글로우 테두리 */
        .bm3d-prize{
          background:radial-gradient(ellipse at 50% 0%, rgba(201,150,42,.22), transparent 70%),
                     linear-gradient(180deg,#181b20,#0e1014);
          border:1px solid rgba(201,150,42,.45);
          box-shadow:inset 0 3px 10px rgba(0,0,0,.6),
                     0 0 22px rgba(201,150,42,.18),
                     0 1px 0 rgba(255,255,255,.04) inset;
        }

        /* 1차 액션 — 골드 메탈릭 베벨 */
        .bm3d-cta{
          background:linear-gradient(180deg,#e7bd56,#c9962a 55%,#9c7320);
          color:#1a1208 !important;
          text-shadow:0 1px 0 rgba(255,255,255,.3);
          box-shadow:0 1px 0 rgba(255,255,255,.45) inset, 0 -3px 6px rgba(110,80,20,.5) inset,
                     0 2px 6px rgba(0,0,0,.5), 0 0 18px rgba(201,150,42,.45);
          transition:filter .1s ease, box-shadow .1s ease, transform .08s ease;
        }
        .bm3d-cta:hover{ filter:brightness(1.07); }
        .bm3d-cta:active{
          box-shadow:inset 0 3px 8px rgba(0,0,0,.72), inset 0 1px 0 rgba(255,255,255,.04);
          transform:translateY(1px);
        }

        /* 보조 액션 — 중립 다크 글로시 베벨 */
        .bm3d-close{
          background:linear-gradient(180deg,#3c4047,#2c2f35 52%,#1b1d21);
          color:#ffffff !important;
          font-weight:700 !important;
          box-shadow:0 1px 0 rgba(255,255,255,.13) inset, 0 -2px 2px rgba(0,0,0,.4) inset,
                     0 2px 3px rgba(0,0,0,.5), 0 6px 14px rgba(0,0,0,.4);
          transition:filter .1s ease, box-shadow .1s ease, transform .08s ease;
        }
        .bm3d-close:hover{ filter:brightness(1.12); color:#ffffff !important; }
        .bm3d-close:active{
          box-shadow:inset 0 3px 8px rgba(0,0,0,.72), inset 0 1px 0 rgba(255,255,255,.04);
          transform:translateY(1px);
        }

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
