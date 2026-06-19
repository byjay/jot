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
    <div className="flex h-full w-full flex-col overflow-y-auto pb-20">
      {/* 경품 정보 */}
      <div className="sticky top-0 z-20 space-y-3 border-b border-slate-200 bg-gradient-to-b from-yellow-50 to-white/80 px-4 py-4 backdrop-blur-sm">
        <div className="space-y-1">
          <p className="text-[10px] font-black uppercase tracking-[0.22em] text-amber-700/60">PRIZE</p>
          <h2 className="text-lg font-black text-slate-950">경품 안내</h2>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {BATTING_PRIZES.map(prize => (
            <div key={prize.rank} className="rounded-2xl border border-amber-100 bg-white/70 p-3 text-center">
              <div className="text-2xl">{prize.icon}</div>
              <p className="mt-1 text-[10px] font-bold text-slate-600">{prize.name}</p>
              <p className="mt-1 text-[9px] leading-tight text-amber-700">{prize.reward}</p>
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
          <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
            {/* 매치 제목 */}
            <div className="mb-4 text-center">
              <h3 className="text-sm font-black text-slate-950">축구 경기 베팅</h3>
              <p className="mt-2 text-2xl font-black">{korea} <span className="text-slate-400 mx-2">vs</span> {southAfrica}</p>
              <p className="mt-2 text-[10px] text-slate-500">⏰ {match.startTime}</p>
            </div>

            {/* 베팅 버튼 */}
            <div className="grid grid-cols-2 gap-2">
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
