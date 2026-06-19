import React, { useState, useEffect } from 'react';
import { BattingMatch } from '../types';
import { QUARTERS, BATTING_PRIZES } from '../constants';

interface BattingPanelProps {
  currentUser?: string;
  matches: BattingMatch[];
  onPlaceBet?: (matchId: number, team: string) => void;
}

export function BattingPanel({ currentUser, matches = [], onPlaceBet }: BattingPanelProps) {
  const [predictions, setPredictions] = useState<any[]>([]);
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [showScoreInput, setShowScoreInput] = useState(false);
  const [scores, setScores] = useState<{ k: number[], m: number[], first?: string }>({
    k: Array(5).fill(0),
    m: Array(5).fill(0),
  });
  const [predictions_input, setPredictionsInput] = useState<{ k: number[], m: number[], first?: string }>({
    k: Array(5).fill(0),
    m: Array(5).fill(0),
  });
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    fetchPredictions();
    const interval = setInterval(fetchPredictions, 5000);
    return () => clearInterval(interval);
  }, []);

  const fetchPredictions = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/batting');
      if (res.ok) {
        const data = await res.json();
        setPredictions(data.predictions || []);
        setResult(data.result || null);
      }
    } catch (e) {
      console.error('Failed to fetch predictions:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitPrediction = async () => {
    if (!name.trim()) {
      alert('이름을 입력하세요');
      return;
    }
    if (!/^[0-9]{4}$/.test(password)) {
      alert('비밀번호는 4자리 숫자여야 합니다');
      return;
    }

    try {
      const res = await fetch('/api/batting', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          k: predictions_input.k,
          m: predictions_input.m,
          first: predictions_input.first || null,
          pw: password,
        })
      });

      if (res.ok) {
        alert('✅ 예측이 저장되었습니다!');
        setName('');
        setPassword('');
        setPredictionsInput({ k: Array(5).fill(0), m: Array(5).fill(0) });
        fetchPredictions();
      } else {
        const err = await res.json();
        alert('❌ ' + (err.error || '저장 실패'));
      }
    } catch (e) {
      console.error('Failed to submit:', e);
      alert('저장 중 오류 발생');
    }
  };

  const handleSaveResult = async () => {
    if (!currentUser || currentUser !== '김봉정') {
      alert('관리자만 결과를 입력할 수 있습니다');
      return;
    }

    try {
      const res = await fetch('/api/batting/result', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          k: scores.k,
          m: scores.m,
          first: scores.first || 'NONE',
        })
      });

      if (res.ok) {
        alert('✅ 경기 결과가 저장되었습니다!');
        setShowScoreInput(false);
        fetchPredictions();
      } else {
        const err = await res.json();
        alert('❌ ' + (err.error || '저장 실패'));
      }
    } catch (e) {
      console.error('Failed to save result:', e);
      alert('저장 중 오류 발생');
    }
  };

  if (loading) {
    return <div className="text-center p-4 text-slate-500">로딩 중...</div>;
  }

  const match = matches[0];
  const korea = match?.team1 || '🇰🇷 대한민국';
  const opponent = match?.team2 || '🇿🇦 남아공';

  return (
    <div className="flex h-full w-full flex-col overflow-y-auto pb-20">
      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
        }
        @keyframes pulse-glow {
          0%, 100% { box-shadow: 0 0 20px rgba(251, 191, 36, 0.3); }
          50% { box-shadow: 0 0 40px rgba(251, 191, 36, 0.6); }
        }
        .animate-float { animation: float 2s ease-in-out infinite; }
        .animate-pulse-glow { animation: pulse-glow 2s ease-in-out infinite; }
      `}</style>

      {/* 헤더 */}
      <div className="sticky top-0 z-20 bg-gradient-to-b from-amber-50 to-yellow-50 px-4 py-4 border-b-2 border-amber-300">
        <h2 className="text-lg font-black text-amber-900 animate-pulse-glow">🌍 월드컵 쿼터별 예측</h2>
        <p className="text-xs text-amber-700 mt-1">4쿼터 + 연장 = 5구간 득점 예측</p>
      </div>

      {/* 경품 안내 */}
      <div className="px-4 py-3 space-y-2 bg-white border-b border-amber-100">
        <p className="text-xs font-bold text-amber-700 uppercase">🏆 경품</p>
        <div className="grid grid-cols-3 gap-2">
          {BATTING_PRIZES.map((prize, idx) => (
            <div key={idx} className="rounded-xl bg-gradient-to-b from-amber-50 to-yellow-50 border border-amber-200 p-2 text-center text-[9px]">
              <span className="text-xl">{prize.icon}</span>
              <p className="font-bold text-amber-900 mt-1">{prize.name}</p>
              <p className="text-[8px] text-amber-700">{prize.reward}</p>
            </div>
          ))}
        </div>
      </div>

      {/* 예측 입력 폼 */}
      {!result && (
        <div className="flex-1 px-4 py-4 space-y-4">
          <div className="bg-white rounded-2xl border-2 border-amber-300 p-4">
            <p className="text-sm font-bold text-amber-900 mb-3">👤 내 정보</p>
            <input
              type="text"
              placeholder="이름 (10자 이내)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={10}
              className="w-full px-3 py-2 border border-amber-200 rounded-lg text-sm mb-2"
            />
            <input
              type="password"
              placeholder="비밀번호 (4자리 숫자)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              maxLength={4}
              inputMode="numeric"
              className="w-full px-3 py-2 border border-amber-200 rounded-lg text-sm"
            />
            <p className="text-[9px] text-amber-600 mt-2">비밀번호로 나중에 수정 가능합니다</p>
          </div>

          {/* 쿼터별 점수 입력 */}
          <div className="bg-white rounded-2xl border-2 border-amber-300 p-4">
            <p className="text-sm font-bold text-amber-900 mb-3">⚽ 쿼터별 예상 득점</p>
            <div className="overflow-x-auto">
              <table className="w-full text-center text-xs border-collapse">
                <thead>
                  <tr>
                    <th className="border border-amber-100 px-2 py-2 bg-amber-50">쿼터</th>
                    <th className="border border-amber-100 px-2 py-2 bg-blue-50">🇰🇷</th>
                    <th className="border border-amber-100 px-2 py-2 bg-green-50">상대</th>
                  </tr>
                </thead>
                <tbody>
                  {QUARTERS.map((q, idx) => (
                    <tr key={idx}>
                      <td className="border border-amber-100 px-2 py-2 bg-amber-50 font-bold text-[9px]">
                        <div>{q.name}</div>
                        <div className="text-[7px] text-amber-600">{q.timeRange}</div>
                      </td>
                      <td className="border border-amber-100 px-1 py-1">
                        <input
                          type="number"
                          min="0"
                          max="10"
                          value={predictions_input.k[idx] || 0}
                          onChange={(e) => {
                            const newK = [...predictions_input.k];
                            newK[idx] = parseInt(e.target.value) || 0;
                            setPredictionsInput({ ...predictions_input, k: newK });
                          }}
                          className="w-full px-1 py-1 border border-blue-200 rounded text-sm font-bold"
                        />
                      </td>
                      <td className="border border-amber-100 px-1 py-1">
                        <input
                          type="number"
                          min="0"
                          max="10"
                          value={predictions_input.m[idx] || 0}
                          onChange={(e) => {
                            const newM = [...predictions_input.m];
                            newM[idx] = parseInt(e.target.value) || 0;
                            setPredictionsInput({ ...predictions_input, m: newM });
                          }}
                          className="w-full px-1 py-1 border border-green-200 rounded text-sm font-bold"
                        />
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-amber-100 font-bold">
                    <td className="border border-amber-300 px-2 py-2">합계</td>
                    <td className="border border-amber-300 px-2 py-2">
                      {predictions_input.k.reduce((a, b) => a + (b || 0), 0)}
                    </td>
                    <td className="border border-amber-300 px-2 py-2">
                      {predictions_input.m.reduce((a, b) => a + (b || 0), 0)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* 선제골 선택 */}
            {predictions_input.k.some(v => v > 0) && predictions_input.m.some(v => v > 0) && (
              <div className="mt-4 pt-4 border-t border-amber-200">
                <p className="text-sm font-bold text-amber-900 mb-2">⚡ 선제골 (첫 골)은?</p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setPredictionsInput({ ...predictions_input, first: 'KOR' })}
                    className={`flex-1 py-2 rounded-lg font-bold text-sm transition ${
                      predictions_input.first === 'KOR'
                        ? 'bg-blue-500 text-white'
                        : 'bg-blue-50 text-blue-700 border border-blue-200'
                    }`}
                  >
                    🇰🇷 한국
                  </button>
                  <button
                    onClick={() => setPredictionsInput({ ...predictions_input, first: 'MEX' })}
                    className={`flex-1 py-2 rounded-lg font-bold text-sm transition ${
                      predictions_input.first === 'MEX'
                        ? 'bg-green-500 text-white'
                        : 'bg-green-50 text-green-700 border border-green-200'
                    }`}
                  >
                    🇿🇦 상대
                  </button>
                </div>
              </div>
            )}

            <button
              onClick={handleSubmitPrediction}
              className="w-full mt-4 bg-gradient-to-r from-amber-500 to-yellow-500 text-white font-bold py-3 rounded-lg hover:from-amber-600 hover:to-yellow-600 active:scale-95 transition"
            >
              📤 예측 제출하기
            </button>
          </div>
        </div>
      )}

      {/* 경기 결과 입력 (관리자) */}
      {currentUser === '김봉정' && (
        <div className="px-4 py-3 bg-emerald-50 border-t-2 border-emerald-300">
          {!showScoreInput ? (
            <button
              onClick={() => setShowScoreInput(true)}
              className="w-full bg-emerald-600 text-white font-bold py-3 rounded-lg hover:bg-emerald-700 active:scale-95 transition"
            >
              📊 경기 결과 입력
            </button>
          ) : (
            <div className="space-y-3">
              <p className="text-sm font-bold text-emerald-800">경기 결과 입력</p>
              <div className="overflow-x-auto">
                <table className="w-full text-center text-xs border-collapse">
                  <thead>
                    <tr>
                      <th className="border border-emerald-200 px-2 py-2 bg-emerald-100">쿼터</th>
                      <th className="border border-emerald-200 px-2 py-2 bg-blue-50">🇰🇷</th>
                      <th className="border border-emerald-200 px-2 py-2 bg-green-50">상대</th>
                    </tr>
                  </thead>
                  <tbody>
                    {QUARTERS.map((q, idx) => (
                      <tr key={idx}>
                        <td className="border border-emerald-200 px-2 py-2 font-bold text-[9px]">{q.name}</td>
                        <td className="border border-emerald-200 px-1 py-1">
                          <input
                            type="number"
                            min="0"
                            max="10"
                            value={scores.k[idx] || 0}
                            onChange={(e) => {
                              const newK = [...scores.k];
                              newK[idx] = parseInt(e.target.value) || 0;
                              setScores({ ...scores, k: newK });
                            }}
                            className="w-full px-1 py-1 border border-blue-200 rounded"
                          />
                        </td>
                        <td className="border border-emerald-200 px-1 py-1">
                          <input
                            type="number"
                            min="0"
                            max="10"
                            value={scores.m[idx] || 0}
                            onChange={(e) => {
                              const newM = [...scores.m];
                              newM[idx] = parseInt(e.target.value) || 0;
                              setScores({ ...scores, m: newM });
                            }}
                            className="w-full px-1 py-1 border border-green-200 rounded"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={handleSaveResult}
                  className="flex-1 bg-slate-950 text-yellow-300 font-bold py-2 rounded-lg hover:bg-slate-800 active:scale-95"
                >
                  💾 저장
                </button>
                <button
                  onClick={() => setShowScoreInput(false)}
                  className="flex-1 bg-white border border-emerald-300 text-emerald-700 font-bold py-2 rounded-lg hover:bg-emerald-50"
                >
                  취소
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 예측 목록 */}
      {predictions.length > 0 && (
        <div className="px-4 py-4 border-t border-amber-100">
          <p className="text-sm font-bold text-amber-900 mb-3">📋 제출된 예측 ({predictions.length}명)</p>
          <div className="space-y-2 overflow-y-auto max-h-[200px]">
            {predictions.map((pred, idx) => (
              <div key={idx} className="bg-amber-50 border border-amber-200 rounded-lg p-2 text-xs">
                <div className="font-bold text-amber-900">{pred.name}</div>
                <div className="text-amber-700">
                  🇰🇷 {pred.k.reduce((a: number, b: number) => a + b, 0)} : {pred.m.reduce((a: number, b: number) => a + b, 0)} 🇿🇦
                </div>
                {pred.first && <div className="text-[9px] text-amber-600">⚡ {pred.first === 'KOR' ? '한국' : '상대'} 선제골</div>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 경기 결과 표시 */}
      {result && (
        <div className="px-4 py-4 bg-blue-50 border-t-2 border-blue-300">
          <p className="text-sm font-bold text-blue-900 mb-3">✅ 경기 결과</p>
          <div className="bg-white rounded-lg border-2 border-blue-300 p-3 text-center">
            <div className="text-2xl font-black text-blue-900">
              🇰🇷 {result.k.reduce((a: number, b: number) => a + b, 0)} : {result.m.reduce((a: number, b: number) => a + b, 0)} 🇿🇦
            </div>
            <p className="text-xs text-blue-700 mt-2">
              순위가 자동으로 산정되었습니다. 상위 3명을 확인하세요!
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
