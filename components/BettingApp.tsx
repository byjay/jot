import React, { useState, useEffect } from 'react';
import { BattingMatch } from '../types';
import { QUARTERS, BATTING_PRIZES } from '../constants';

interface BettingAppProps {
  onClose: () => void;
  currentUser?: string;
  matches: BattingMatch[];
}

type TabType = 'home' | 'result' | 'admin';

export function BettingApp({ onClose, currentUser, matches }: BettingAppProps) {
  const [activeTab, setActiveTab] = useState<TabType>('home');
  const [predictions, setPredictions] = useState<any[]>([]);
  const [result, setResult] = useState<any>(null);
  const [rankList, setRankList] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [showScoringGuide, setShowScoringGuide] = useState(false);
  const [predictions_input, setPredictionsInput] = useState<{ k: number[], m: number[], first?: string }>({
    k: Array(5).fill(0),
    m: Array(5).fill(0),
  });
  const [scores, setScores] = useState<{ k: number[], m: number[], first?: string }>({
    k: Array(5).fill(0),
    m: Array(5).fill(0),
  });

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 4000);
    return () => clearInterval(interval);
  }, []);

  // 로그인 사용자명 자동 입력
  useEffect(() => {
    if (currentUser) {
      setName(currentUser);
    }
  }, [currentUser]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [predRes, rankRes] = await Promise.all([
        fetch('/api/batting'),
        fetch('/api/batting/rank')
      ]);
      if (predRes.ok) {
        const data = await predRes.json();
        setPredictions(data.predictions || []);
        setResult(data.result || null);
      }
      if (rankRes.ok) {
        const rankData = await rankRes.json();
        setRankList(rankData.rank || []);
      }
    } catch (e) {
      console.error('Failed to fetch:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!name.trim()) { alert('이름을 입력하세요'); return; }
    if (!/^[0-9]{4}$/.test(password)) { alert('비밀번호는 4자리 숫자'); return; }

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
        fetchData();
      } else {
        const err = await res.json();
        alert('❌ ' + (err.error || '저장 실패'));
      }
    } catch (e) {
      alert('저장 중 오류 발생');
    }
  };

  const handleSaveResult = async () => {
    if (currentUser !== '김봉정') { alert('관리자만 가능'); return; }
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
        alert('✅ 경기 결과 저장!');
        fetchData();
      } else {
        const err = await res.json();
        alert('❌ ' + (err.error || '저장 실패'));
      }
    } catch (e) {
      alert('저장 중 오류 발생');
    }
  };

  const match = matches[0];
  const korea = match?.team1 || '🇰🇷 대한민국';
  const opponent = match?.team2 || '🇿🇦 남아공';
  const korGoals = result?.k.reduce((a: number, b: number) => a + b, 0) || 0;
  const oppGoals = result?.m.reduce((a: number, b: number) => a + b, 0) || 0;

  return (
    <div className="h-full flex flex-col bg-gradient-to-b from-slate-900 to-slate-800">
      <style>{`
        @keyframes float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-10px); } }
        .animate-float { animation: float 2s ease-in-out infinite; }
      `}</style>

      {/* 헤더 */}
      <div className="bg-gradient-to-r from-amber-600 to-yellow-600 px-4 py-4 text-white shadow-lg">
        <div className="flex items-center justify-between mb-3">
          <div>
            <div className="text-3xl font-black animate-float">⚽</div>
            <h1 className="text-2xl font-black mt-2">사이좋계 월드컵 이벤트</h1>
            <p className="text-xs text-amber-100 mt-1">2026 FIFA 월드컵 4쿼터 예측</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setShowScoringGuide(true)}
              className="p-2 hover:bg-white/20 rounded-full transition"
              title="점수 계산 방식"
            >
              <span className="material-icons-round text-2xl">info</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 hover:bg-white/20 rounded-full transition"
            >
              <span className="material-icons-round text-2xl">close</span>
            </button>
          </div>
        </div>

        {/* 경기 정보 */}
        <div className="bg-black/30 rounded-lg p-3 text-center">
          <p className="text-sm font-bold">{korea} vs {opponent}</p>
          <p className="text-xs text-amber-100 mt-1">{match?.startTime || '시간 미정'}</p>
        </div>
      </div>

      {/* 탭 네비게이션 */}
      <div className="flex gap-2 px-4 py-3 bg-slate-800 border-b border-slate-700">
        {[
          { id: 'home' as const, label: '⚽ 예측', icon: 'sports_soccer' },
          { id: 'result' as const, label: '🏅 결과', icon: 'emoji_events' },
          { id: 'admin' as const, label: '🔒 관리', icon: 'admin_panel_settings' },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex-1 py-2 rounded-lg font-bold text-sm transition ${
              activeTab === tab.id
                ? 'bg-amber-500 text-white shadow-lg'
                : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 컨텐츠 */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {/* 예측 입력 탭 */}
        {activeTab === 'home' && (
          <div className="space-y-4">
            {/* 경품: 1등만 중앙 정렬 */}
            <div className="flex justify-center">
              {BATTING_PRIZES.map((prize, idx) => (
                <div key={idx} className="w-48 bg-gradient-to-br from-amber-50 via-amber-100 to-yellow-100 rounded-2xl p-5 text-center border-2 border-amber-400 shadow-lg">
                  <div className="text-5xl mb-2">{prize.icon}</div>
                  <p className="text-lg font-black text-amber-950 mb-2">{prize.name}</p>
                  <p className="text-sm font-bold text-amber-800 whitespace-pre-wrap">{prize.reward}</p>
                </div>
              ))}
            </div>

            {/* 입력 폼 */}
            {!result && (
              <div className="bg-slate-700 rounded-lg p-4 space-y-3">
                <p className="text-sm font-bold text-white">👤 내 정보</p>
                <input
                  type="text"
                  placeholder="이름"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={10}
                  className="w-full px-3 py-2 bg-slate-600 text-white rounded border border-slate-500 text-sm"
                />
                <input
                  type="password"
                  placeholder="비밀번호 (4자리 숫자)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  maxLength={4}
                  inputMode="numeric"
                  className="w-full px-3 py-2 bg-slate-600 text-white rounded border border-slate-500 text-sm"
                />

                <p className="text-sm font-bold text-white mt-4">⚽ 쿼터별 예상</p>
                <div className="bg-slate-600 rounded overflow-x-auto">
                  <table className="w-full text-center text-xs">
                    <thead>
                      <tr className="bg-slate-500">
                        <th className="px-2 py-2 text-white">쿼터</th>
                        <th className="px-2 py-2 text-blue-300">🇰🇷</th>
                        <th className="px-2 py-2 text-green-300">상대</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(match?.hasOvertime !== false ? QUARTERS : QUARTERS.slice(0, 4)).map((q, idx) => (
                        <tr key={idx} className="border-t border-slate-500">
                          <td className="px-2 py-2 text-slate-300 text-[9px] font-bold">{q.name}</td>
                          <td className="px-1 py-1">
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
                              className="w-full px-1 py-1 bg-slate-500 text-white rounded text-sm font-bold border border-blue-500"
                            />
                          </td>
                          <td className="px-1 py-1">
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
                              className="w-full px-1 py-1 bg-slate-500 text-white rounded text-sm font-bold border border-green-500"
                            />
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-amber-700/50 border-t-2 border-amber-600">
                        <td className="px-2 py-2 text-white font-bold">합계</td>
                        <td className="px-2 py-2 text-blue-300 font-bold">{predictions_input.k.reduce((a, b) => a + (b || 0), 0)}</td>
                        <td className="px-2 py-2 text-green-300 font-bold">{predictions_input.m.reduce((a, b) => a + (b || 0), 0)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* 선제골 */}
                {predictions_input.k.some(v => v > 0) && predictions_input.m.some(v => v > 0) && (
                  <div className="pt-3 border-t border-slate-500">
                    <p className="text-sm font-bold text-white mb-2">⚡ 선제골 (첫 골)</p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setPredictionsInput({ ...predictions_input, first: 'KOR' })}
                        className={`flex-1 py-2 rounded font-bold text-sm ${
                          predictions_input.first === 'KOR'
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-600 text-slate-300 hover:bg-slate-500'
                        }`}
                      >
                        🇰🇷 한국
                      </button>
                      <button
                        onClick={() => setPredictionsInput({ ...predictions_input, first: 'MEX' })}
                        className={`flex-1 py-2 rounded font-bold text-sm ${
                          predictions_input.first === 'MEX'
                            ? 'bg-green-600 text-white'
                            : 'bg-slate-600 text-slate-300 hover:bg-slate-500'
                        }`}
                      >
                        🇿🇦 상대
                      </button>
                    </div>
                  </div>
                )}

                <button
                  onClick={handleSubmit}
                  className="w-full bg-gradient-to-r from-amber-500 to-yellow-500 text-white font-bold py-3 rounded-lg hover:from-amber-600 hover:to-yellow-600 active:scale-95 transition mt-3"
                >
                  📤 예측 제출하기
                </button>

                {/* 추가 버튼들 */}
                <div className="grid grid-cols-2 gap-2 mt-3">
                  <button
                    onClick={() => setActiveTab('result')}
                    className="bg-blue-600 text-white font-bold py-2 rounded-lg hover:bg-blue-700 active:scale-95 transition text-sm"
                  >
                    👀 결과 보기
                  </button>
                  <button
                    onClick={() => window.location.href = 'https://jot.blogreet.com'}
                    className="bg-slate-600 text-white font-bold py-2 rounded-lg hover:bg-slate-700 active:scale-95 transition text-sm"
                  >
                    💰 장부 돌아가기
                  </button>
                </div>
              </div>
            )}

            {/* 예측 목록 */}
            {predictions.length > 0 && (
              <div className="bg-slate-700 rounded-lg p-4">
                <p className="text-sm font-bold text-white mb-3">📋 제출됨 ({predictions.length}명)</p>
                <div className="space-y-2 max-h-[150px] overflow-y-auto">
                  {predictions.map((pred, idx) => (
                    <div key={idx} className="bg-slate-600 rounded p-2 text-xs text-slate-200">
                      <div className="font-bold text-white">{pred.name}</div>
                      <div>🇰🇷 {pred.k.reduce((a: number, b: number) => a + b, 0)} : {pred.m.reduce((a: number, b: number) => a + b, 0)} 🇿🇦</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 결과/순위 탭 */}
        {activeTab === 'result' && (
          <div className="space-y-4">
            {result ? (
              <>
                <div className="bg-gradient-to-b from-blue-600 to-blue-700 rounded-lg p-4 text-center text-white">
                  <p className="text-sm font-bold mb-2">✅ 경기 결과</p>
                  <div className="text-4xl font-black">
                    {korea.split(' ')[0]} {korGoals} - {oppGoals} {opponent.split(' ')[0]}
                  </div>
                </div>

                {rankList.length > 0 && (
                  <div className="bg-slate-700 rounded-lg p-4">
                    <p className="text-sm font-bold text-white mb-3">🏅 순위</p>
                    <div className="space-y-2">
                      {rankList.slice(0, 10).map((entry, idx) => (
                        <div key={idx} className={`rounded p-2 text-xs ${
                          idx === 0 ? 'bg-yellow-600 text-white' :
                          idx === 1 ? 'bg-gray-500 text-white' :
                          idx === 2 ? 'bg-orange-600 text-white' :
                          'bg-slate-600 text-slate-200'
                        }`}>
                          <div className="font-bold">{idx + 1}등. {entry.name}</div>
                          <div>오차: {entry.diff}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="bg-slate-700 rounded-lg p-4 text-center text-slate-300">
                <p>⏳ 경기 결과 입력 대기 중</p>
              </div>
            )}
          </div>
        )}

        {/* 관리자 탭 */}
        {activeTab === 'admin' && currentUser === '김봉정' && (
          <div className="bg-slate-700 rounded-lg p-4 space-y-3">
            <p className="text-sm font-bold text-white">📊 경기 결과 입력</p>
            <div className="bg-slate-600 rounded overflow-x-auto">
              <table className="w-full text-center text-xs">
                <thead>
                  <tr className="bg-slate-500">
                    <th className="px-2 py-2 text-white">쿼터</th>
                    <th className="px-2 py-2 text-blue-300">🇰🇷</th>
                    <th className="px-2 py-2 text-green-300">상대</th>
                  </tr>
                </thead>
                <tbody>
                  {(match?.hasOvertime !== false ? QUARTERS : QUARTERS.slice(0, 4)).map((q, idx) => (
                    <tr key={idx} className="border-t border-slate-500">
                      <td className="px-2 py-2 text-slate-300 text-[9px] font-bold">{q.name}</td>
                      <td className="px-1 py-1">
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
                          className="w-full px-1 py-1 bg-slate-500 text-white rounded text-sm border border-blue-500"
                        />
                      </td>
                      <td className="px-1 py-1">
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
                          className="w-full px-1 py-1 bg-slate-500 text-white rounded text-sm border border-green-500"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button
              onClick={handleSaveResult}
              className="w-full bg-gradient-to-r from-emerald-600 to-green-600 text-white font-bold py-3 rounded-lg hover:from-emerald-700 hover:to-green-700"
            >
              💾 결과 저장
            </button>
          </div>
        )}

        {activeTab === 'admin' && currentUser !== '김봉정' && (
          <div className="bg-slate-700 rounded-lg p-4 text-center text-slate-300">
            <p>🔒 관리자만 접근 가능</p>
          </div>
        )}
      </div>

      {/* 점수 계산 방식 모달 */}
      {showScoringGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-slate-900 rounded-2xl p-6 max-w-md w-full mx-4 border border-amber-500/30 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-black text-amber-400">⚽ 점수 계산 방식</h2>
              <button
                onClick={() => setShowScoringGuide(false)}
                className="p-1 hover:bg-slate-800 rounded transition"
              >
                <span className="material-icons-round text-xl text-slate-400">close</span>
              </button>
            </div>

            <div className="space-y-4 text-sm text-slate-200">
              {/* 기본 점수 */}
              <div className="bg-slate-800 rounded-lg p-3 border-l-4 border-blue-500">
                <div className="font-bold text-blue-400 mb-1">📌 기본점수</div>
                <p className="text-xs">각 쿼터를 정확히 맞춘 개수</p>
                <p className="text-xs text-amber-300 mt-1">예: 4쿼터 맞춤 = 4점</p>
              </div>

              {/* 선제골 */}
              <div className="bg-slate-800 rounded-lg p-3 border-l-4 border-yellow-500">
                <div className="font-bold text-yellow-400 mb-1">⚡ 선제골 (+1점)</div>
                <p className="text-xs">선제골을 한 팀을 정확히 예측</p>
              </div>

              {/* 전반전 */}
              <div className="bg-slate-800 rounded-lg p-3 border-l-4 border-purple-500">
                <div className="font-bold text-purple-400 mb-1">🏃 전반전 (+1점)</div>
                <p className="text-xs">1,2쿼터 합계를 정확히 예측</p>
              </div>

              {/* 후반전 */}
              <div className="bg-slate-800 rounded-lg p-3 border-l-4 border-green-500">
                <div className="font-bold text-green-400 mb-1">🏃 후반전 (+1점)</div>
                <p className="text-xs">3,4쿼터 합계를 정확히 예측</p>
              </div>

              {/* 전체점수 */}
              <div className="bg-slate-800 rounded-lg p-3 border-l-4 border-red-500">
                <div className="font-bold text-red-400 mb-1">🎯 전체점수 (+1점)</div>
                <p className="text-xs">전체 합계를 정확히 예측</p>
              </div>

              {/* 최대 점수 */}
              <div className="bg-gradient-to-r from-amber-900 to-yellow-900 rounded-lg p-3 border border-amber-500">
                <div className="font-bold text-amber-300 mb-2">🏆 최대점수: 9점</div>
                <ul className="text-xs space-y-1 text-amber-100">
                  <li>✅ 5쿼터 모두 맞춤 = 5점</li>
                  <li>✅ 선제골 맞춤 = +1점</li>
                  <li>✅ 전반전 맞춤 = +1점</li>
                  <li>✅ 후반전 맞춤 = +1점</li>
                  <li>✅ 전체점수 맞춤 = +1점</li>
                </ul>
              </div>

              {/* 동점 */}
              <div className="bg-slate-800 rounded-lg p-3 border-l-4 border-slate-500">
                <div className="font-bold text-slate-400 mb-1">🤝 동점 처리</div>
                <p className="text-xs">총점이 같으면 오차가 적은 사람이 우승!</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
