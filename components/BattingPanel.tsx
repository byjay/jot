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

      {/* 경기 카드 */}
      <div className="space-y-3 px-4 py-4">
        {matches.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center">
            <p className="text-sm font-bold text-slate-500">진행 중인 경기가 없습니다.</p>
          </div>
        ) : (
          matches.map(match => {
            const currentBet = getCurrentBet(match.id);
            const team1Bets = getTeamBets(match.id, match.team1);
            const team2Bets = getTeamBets(match.id, match.team2);

            return (
              <div key={match.id} className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
                {/* 매치 제목 */}
                <div className="mb-3 text-center">
                  <h3 className="text-sm font-black text-slate-950">{match.title}</h3>
                  <p className="mt-1 text-[10px] text-slate-500">⏰ {match.startTime}</p>
                </div>

                {/* 팀 선택 버튼 */}
                <div className="grid grid-cols-2 gap-2">
                  {/* 팀1 */}
                  <button
                    onClick={() => handlePlaceBet(match.id, match.team1)}
                    disabled={match.status !== 'upcoming'}
                    className={`rounded-2xl p-3 text-center font-bold transition-all active:scale-95 ${
                      currentBet?.selectedTeam === match.team1
                        ? 'bg-blue-500 text-white shadow-lg ring-2 ring-blue-300'
                        : match.status !== 'upcoming'
                        ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                        : 'border-2 border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
                    }`}
                  >
                    <div className="text-lg">{match.team1}</div>
                    <p className="mt-1 text-[10px]">{team1Bets.length}명 선택</p>
                  </button>

                  {/* 팀2 */}
                  <button
                    onClick={() => handlePlaceBet(match.id, match.team2)}
                    disabled={match.status !== 'upcoming'}
                    className={`rounded-2xl p-3 text-center font-bold transition-all active:scale-95 ${
                      currentBet?.selectedTeam === match.team2
                        ? 'bg-red-500 text-white shadow-lg ring-2 ring-red-300'
                        : match.status !== 'upcoming'
                        ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                        : 'border-2 border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                    }`}
                  >
                    <div className="text-lg">{match.team2}</div>
                    <p className="mt-1 text-[10px]">{team2Bets.length}명 선택</p>
                  </button>
                </div>

                {/* 베팅 현황 */}
                {(team1Bets.length > 0 || team2Bets.length > 0) && (
                  <div className="mt-3 space-y-2 rounded-xl bg-slate-50 p-3">
                    <p className="text-[10px] font-bold uppercase text-slate-600">베팅 현황</p>
                    {team1Bets.length > 0 && (
                      <div className="text-[10px]">
                        <span className="font-bold text-blue-700">{match.team1}:</span>
                        <span className="ml-1 text-slate-600">{team1Bets.map(b => b.userName).join(', ')}</span>
                      </div>
                    )}
                    {team2Bets.length > 0 && (
                      <div className="text-[10px]">
                        <span className="font-bold text-red-700">{match.team2}:</span>
                        <span className="ml-1 text-slate-600">{team2Bets.map(b => b.userName).join(', ')}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* 베팅 완료 표시 */}
                {currentBet && (
                  <div className="mt-3 rounded-xl bg-green-50 p-2 text-center text-[10px] font-bold text-green-700">
                    ✓ {currentBet.selectedTeam}을(를) 선택했습니다!
                  </div>
                )}

                {/* 경기 종료 표시 */}
                {match.status !== 'upcoming' && (
                  <div className="mt-3 rounded-xl bg-slate-100 p-2 text-center text-[10px] font-bold text-slate-600">
                    경기 {match.status === 'finished' ? '종료' : '진행 중'}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
