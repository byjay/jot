import React, { useState, useEffect } from 'react';
import { BattingMatch, BattingBet } from '../types';
import { BATTING_PRIZES } from '../constants';

interface BattingPanelProps {
  currentUser?: string;
  matches: BattingMatch[];
  onPlaceBet?: (matchId: number, team: string) => void;
}

export function BattingPanel({ currentUser, matches = [], onPlaceBet }: BattingPanelProps) {
  const [bets, setBets] = useState<BattingBet[]>([]);
  const [loading, setLoading] = useState(false);
  const [showScoreInput, setShowScoreInput] = useState(false);
  const [scoreForm, setScoreForm] = useState({ korea: 0, southAfrica: 0 });

  useEffect(() => {
    fetchBets();
  }, []);

  const fetchBets = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/batting');
      if (res.ok) {
        const data = await res.json();
        setBets(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.error('Failed to fetch bets:', e);
    } finally {
      setLoading(false);
    }
  };

  const handlePlaceBet = async (matchId: number, team: string) => {
    if (!currentUser) {
      alert('로그인이 필요합니다.');
      return;
    }

    try {
      const res = await fetch('/api/batting', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ matchId, selectedTeam: team, userName: currentUser })
      });

      if (res.ok) {
        fetchBets();
        onPlaceBet?.(matchId, team);
      }
    } catch (e) {
      console.error('Failed to place bet:', e);
      alert('베팅 등록에 실패했습니다.');
    }
  };

  const handleSaveScore = async () => {
    if (!currentUser || currentUser !== '김봉정') {
      alert('관리자만 점수를 입력할 수 있습니다.');
      return;
    }

    try {
      const res = await fetch('/api/batting/result', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          matchId: 1,
          koreaScore: scoreForm.korea,
          southAfricaScore: scoreForm.southAfrica,
          timestamp: new Date().toISOString()
        })
      });

      if (res.ok) {
        alert('점수가 저장되었습니다. 경품이 산정됩니다.');
        setShowScoreInput(false);
        fetchBets();
      }
    } catch (e) {
      console.error('Failed to save score:', e);
      alert('점수 저장에 실패했습니다.');
    }
  };

  const getCurrentBet = (matchId: number) => {
    return bets.find(b => b.matchId === matchId && b.userName === currentUser);
  };

  const getTeamBets = (matchId: number, team: string) => {
    return bets.filter(b => b.matchId === matchId && b.selectedTeam === team);
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <span className="text-sm text-slate-500">로딩 중...</span>
      </div>
    );
  }

  const match = matches[0];
  const korea = match?.team1 || '🇰🇷 대한민국';
  const southAfrica = match?.team2 || '🇿🇦 남아공';

  return (
    <div className="flex h-full w-full flex-col overflow-y-auto pb-20 relative">
      {/* World Cup Background Animation */}
      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(-20px) rotate(5deg); }
        }
        @keyframes pulse-glow {
          0%, 100% { box-shadow: 0 0 20px rgba(251, 191, 36, 0.3); }
          50% { box-shadow: 0 0 40px rgba(251, 191, 36, 0.6); }
        }
        @keyframes spin-slow {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes bounce-in {
          0% { transform: scale(0) rotate(-180deg); opacity: 0; }
          100% { transform: scale(1) rotate(0deg); opacity: 1; }
        }
        .animate-float { animation: float 3s ease-in-out infinite; }
        .animate-pulse-glow { animation: pulse-glow 2s ease-in-out infinite; }
        .animate-spin-slow { animation: spin-slow 20s linear infinite; }
        .animate-bounce-in { animation: bounce-in 0.6s cubic-bezier(0.34, 1.56, 0.64, 1); }
      `}</style>

      {/* 경품 정보 - 월드컵 테마 */}
      <div className="sticky top-0 z-20 space-y-3 border-b-4 border-amber-400 bg-gradient-to-b from-amber-100 via-yellow-50 to-white px-4 py-4 backdrop-blur-sm relative overflow-hidden">
        {/* Decorative Balls */}
        <div className="absolute top-2 right-4 text-2xl animate-float">⚽</div>
        <div className="absolute top-8 left-6 text-xl animate-float" style={{animationDelay: '0.5s'}}>🏆</div>

        <div className="space-y-1 relative z-10">
          <p className="text-[10px] font-black uppercase tracking-[0.22em] text-amber-700">🌍 WORLD CUP BETTING 🌍</p>
          <h2 className="text-xl font-black text-slate-950 animate-pulse-glow">🏅 경품 안내</h2>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {BATTING_PRIZES.map((prize, idx) => (
            <div
              key={prize.rank}
              className="rounded-2xl border-2 border-amber-300 bg-gradient-to-b from-white to-amber-50 p-3 text-center animate-bounce-in shadow-lg hover:shadow-2xl transition-all duration-300 transform hover:scale-105"
              style={{animationDelay: `${idx * 0.15}s`}}
            >
              <div className="text-4xl animate-float">{prize.icon}</div>
              <p className="mt-2 text-[11px] font-black text-slate-800">{prize.name}</p>
              <p className="mt-1 text-[9px] font-bold leading-tight text-amber-700 bg-amber-100 rounded-lg py-1 px-1">{prize.reward}</p>
            </div>
          ))}
        </div>
      </div>

      {/* 점수 입력 (관리자용) */}
      {currentUser === '김봉정' && (
        <div className="border-b border-emerald-100 bg-emerald-50 px-4 py-3">
          {!showScoreInput ? (
            <button
              onClick={() => setShowScoreInput(true)}
              className="w-full rounded-2xl bg-emerald-600 py-3 text-sm font-black text-white shadow-md hover:bg-emerald-700"
            >
              📊 경기 결과 입력
            </button>
          ) : (
            <div className="space-y-3">
              <p className="text-[11px] font-bold text-emerald-800">경기 결과 입력 (현재 이전 경기 시뮬레이션)</p>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-slate-700">대한민국</label>
                  <input
                    type="number"
                    min="0"
                    value={scoreForm.korea}
                    onChange={(e) => setScoreForm({ ...scoreForm, korea: Number(e.target.value) })}
                    className="w-full mt-1 rounded-lg border border-emerald-200 px-3 py-2 text-center font-bold outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-700">남아공</label>
                  <input
                    type="number"
                    min="0"
                    value={scoreForm.southAfrica}
                    onChange={(e) => setScoreForm({ ...scoreForm, southAfrica: Number(e.target.value) })}
                    className="w-full mt-1 rounded-lg border border-emerald-200 px-3 py-2 text-center font-bold outline-none"
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handleSaveScore}
                  className="flex-1 rounded-lg bg-slate-950 py-2 text-sm font-black text-yellow-300"
                >
                  저장
                </button>
                <button
                  onClick={() => setShowScoreInput(false)}
                  className="flex-1 rounded-lg border border-emerald-200 bg-white py-2 text-sm font-black text-emerald-700"
                >
                  취소
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 경기 카드 */}
      <div className="space-y-3 px-4 py-4">
        {!match ? (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center">
            <p className="text-sm font-bold text-slate-500">진행 중인 경기가 없습니다.</p>
          </div>
        ) : (
          <div className="rounded-3xl border-3 border-amber-300 bg-gradient-to-b from-white via-amber-50 to-yellow-50 p-4 shadow-xl relative overflow-hidden">
            {/* 월드컵 데코레이션 */}
            <div className="absolute top-2 right-3 text-xl animate-bounce-in">🏆</div>
            <div className="absolute bottom-4 left-2 text-lg opacity-30 animate-float">⚽</div>

            {/* 매치 제목 - 월드컵 스타일 */}
            <div className="mb-4 text-center relative z-10">
              <h3 className="text-[13px] font-black uppercase text-amber-700 tracking-widest">{match.title}</h3>
              <p className="mt-3 text-3xl font-black text-slate-950 animate-pulse-glow">
                {korea} <span className="text-amber-500 mx-2 text-2xl">VS</span> {southAfrica}
              </p>
              <div className="mt-3 space-y-1">
                <p className="text-[10px] font-bold text-amber-700 bg-amber-100 rounded-full px-3 py-1 inline-block">
                  ⏰ 2026-06-25 10:00 KST
                </p>
                {match.location && (
                  <p className="text-[9px] font-bold text-amber-600">📍 {match.location}</p>
                )}
              </div>
              {match.description && (
                <p className="mt-2 text-[9px] text-amber-700 bg-amber-50 rounded px-2 py-1 inline-block">
                  {match.description}
                </p>
              )}
            </div>

            {/* 경기 결과 표시 (경기 종료시) */}
            {match.status === 'finished' && match.score && (
              <div className="mt-4 rounded-2xl bg-gradient-to-b from-blue-50 to-blue-100 border-2 border-blue-300 p-4 text-center">
                <p className="text-[10px] font-bold uppercase text-blue-700 mb-3">⏱️ 경기 종료</p>
                <div className="flex items-center justify-center gap-4">
                  <div className="text-center">
                    <p className="text-3xl font-black text-blue-900">{match.score.team1}</p>
                    <p className="mt-1 text-[9px] font-bold text-blue-700">{korea}</p>
                  </div>
                  <p className="text-2xl font-black text-blue-500">:</p>
                  <div className="text-center">
                    <p className="text-3xl font-black text-red-900">{match.score.team2}</p>
                    <p className="mt-1 text-[9px] font-bold text-red-700">{southAfrica}</p>
                  </div>
                </div>
                {match.resultNotes && (
                  <p className="mt-3 text-[9px] text-blue-600 bg-white rounded px-2 py-1">{match.resultNotes}</p>
                )}
              </div>
            )}

            {/* 베팅 버튼 */}
            {match.status === 'upcoming' && (
            <div className="grid grid-cols-2 gap-2 mt-4">
              {/* 대한민국 */}
              <button
                onClick={() => handlePlaceBet(match.id, korea)}
                disabled={match.status !== 'upcoming'}
                className={`rounded-2xl p-3 text-center font-bold transition-all active:scale-95 ${
                  getCurrentBet(match.id)?.selectedTeam === korea
                    ? 'bg-blue-500 text-white shadow-lg ring-2 ring-blue-300'
                    : match.status !== 'upcoming'
                    ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                    : 'border-2 border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
                }`}
              >
                <div className="text-lg">{korea}</div>
                <p className="mt-1 text-[10px]">{getTeamBets(match.id, korea).length}명</p>
              </button>

              {/* 남아공 */}
              <button
                onClick={() => handlePlaceBet(match.id, southAfrica)}
                disabled={match.status !== 'upcoming'}
                className={`rounded-2xl p-3 text-center font-bold transition-all active:scale-95 ${
                  getCurrentBet(match.id)?.selectedTeam === southAfrica
                    ? 'bg-red-500 text-white shadow-lg ring-2 ring-red-300'
                    : match.status !== 'upcoming'
                    ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                    : 'border-2 border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                }`}
              >
                <div className="text-lg">{southAfrica}</div>
                <p className="mt-1 text-[10px]">{getTeamBets(match.id, southAfrica).length}명</p>
              </button>
            </div>
            )}

            {/* 베팅 현황 */}
            {(getTeamBets(match.id, korea).length > 0 || getTeamBets(match.id, southAfrica).length > 0) && (
              <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-3">
                <p className="text-[10px] font-bold uppercase text-slate-600">📋 베팅 현황</p>
                {getTeamBets(match.id, korea).length > 0 && (
                  <div className="text-[10px]">
                    <span className="font-bold text-blue-700">{korea}:</span>
                    <span className="ml-2 text-slate-600">{getTeamBets(match.id, korea).map(b => b.userName).join(', ')}</span>
                  </div>
                )}
                {getTeamBets(match.id, southAfrica).length > 0 && (
                  <div className="text-[10px]">
                    <span className="font-bold text-red-700">{southAfrica}:</span>
                    <span className="ml-2 text-slate-600">{getTeamBets(match.id, southAfrica).map(b => b.userName).join(', ')}</span>
                  </div>
                )}
              </div>
            )}

            {/* 베팅 완료 표시 */}
            {getCurrentBet(match.id) && (
              <div className="mt-4 rounded-xl bg-green-50 p-2 text-center text-[10px] font-bold text-green-700">
                ✅ {getCurrentBet(match.id)!.selectedTeam}을(를) 선택했습니다!
              </div>
            )}
          </div>
        )}
      </div>

      {/* 규칙 설명 */}
      <div className="space-y-2 px-4 py-4 border-t border-slate-200 bg-slate-50">
        <p className="text-[10px] font-black uppercase tracking-widest text-slate-700">📌 경품 산정 방법</p>
        <div className="space-y-2 text-[9px] text-slate-600 leading-relaxed">
          <p>✓ <strong>당첨</strong>: 선택한 팀이 이기면 당첨</p>
          <p>✓ <strong>무승부</strong>: 점수가 같으면 전원 환급 (경품 없음)</p>
          <p>✓ <strong>꽝</strong>: 선택한 팀이 지면 꽝</p>
          <p className="mt-2 pt-2 border-t border-slate-300">
            🏆 당첨자가 여러 명일 경우:
          </p>
          <p>• <strong>1등 (1명)</strong> → 5만원 배달의민족</p>
          <p>• <strong>2등 (2-3명)</strong> → 1만원 스벅</p>
          <p>• <strong>3등 (4명 이상)</strong> → 5천원 스벅</p>
          <p className="mt-2 pt-2 border-t border-slate-300">
            📝 결과는 경기 종료 후 관리자가 입력하면 자동 산정됩니다.
          </p>
        </div>
      </div>
    </div>
  );
}
