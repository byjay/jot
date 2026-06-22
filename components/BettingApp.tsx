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
    <div className="ba3d h-full flex flex-col" style={{ background: 'radial-gradient(130% 100% at 50% -5%,#2a2f37,#0a0b0e 72%)' }}>
      <style>{`
        @keyframes float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-10px); } }
        .animate-float { animation: float 2s ease-in-out infinite; }
        /* ── SEASTAR 3D-skin 레시피 이식 (다크 메탈릭 골드) ── */
        .ba3d-head{
          background:linear-gradient(180deg,#e7bd56,#c9962a 55%,#9c7320);
          color:#1a1208;
          box-shadow:0 1px 0 rgba(255,255,255,.45) inset, 0 -3px 6px rgba(110,80,20,.5) inset, 0 4px 12px rgba(0,0,0,.5);
        }
        .ba3d-gold{
          background:linear-gradient(180deg,#e7bd56,#c9962a 55%,#9c7320) !important;
          color:#1a1208 !important;
          text-shadow:0 1px 0 rgba(255,255,255,.3);
          box-shadow:0 1px 0 rgba(255,255,255,.45) inset, 0 -3px 6px rgba(110,80,20,.5) inset, 0 2px 6px rgba(0,0,0,.5), 0 0 16px rgba(201,150,42,.4) !important;
        }
        .ba3d-gold:active{ box-shadow:inset 0 3px 8px rgba(0,0,0,.72) !important; transform:translateY(1px); }
        .ba3d-tab{
          background:linear-gradient(180deg,#3c4047,#2c2f35 52%,#1b1d21) !important;
          color:#9095a0 !important;
          box-shadow:0 1px 0 rgba(255,255,255,.13) inset, 0 -2px 2px rgba(0,0,0,.4) inset, 0 2px 4px rgba(0,0,0,.45) !important;
        }
        .ba3d-tab:hover{ filter:brightness(1.12); color:#e9eaee !important; }
        .ba3d-panel{
          background:linear-gradient(160deg,#23262c,#16181d) !important;
          border:1px solid rgba(0,0,0,.5) !important;
          box-shadow:0 1px 0 rgba(255,255,255,.08) inset, 0 6px 18px rgba(0,0,0,.45) !important;
        }
        .ba3d-prize{
          background:radial-gradient(ellipse at 50% 0%, rgba(201,150,42,.22), transparent 70%), linear-gradient(180deg,#181b20,#0e1014) !important;
          border:1px solid rgba(201,150,42,.5) !important;
          box-shadow:inset 0 3px 10px rgba(0,0,0,.6), 0 0 22px rgba(201,150,42,.2) !important;
        }
        .ba3d-gold-text{ background:linear-gradient(180deg,#ffeeb0,#ffd35e) !important; -webkit-background-clip:text; background-clip:text; color:transparent !important; filter:drop-shadow(0 1px 2px rgba(0,0,0,.55)); }
        .ba3d-inset{
          background:linear-gradient(180deg,#0d0f13,#181b20) !important;
          border:1px solid rgba(0,0,0,.55) !important;
          box-shadow:inset 0 3px 7px rgba(0,0,0,.68), inset 0 1px 0 rgba(255,255,255,.04) !important;
        }
        /* ⚠️ 전역 p/span/div/td{color:#0f172a !important} 무력화 — 다크 패널 내부 글자 흰색 진하게 */
        .ba3d-panel, .ba3d-panel p, .ba3d-panel span, .ba3d-panel div, .ba3d-panel td, .ba3d-panel th, .ba3d-panel label,
        .ba3d-inset, .ba3d-inset input, .ba3d-prize, .ba3d-prize p, .ba3d-prize span, .ba3d-prize div { color:#ffffff !important; font-weight:700 !important; }
        /* 액센트(앰버/골드)는 위 흰색 규칙 뒤에서 다시 살림 */
        .ba3d-panel .text-amber-200\/80, .ba3d-panel .text-amber-200\/90, .ba3d-prize .text-amber-200\/90 { color:#fde6a8 !important; }
        .ba3d-panel .ba3d-gold-text, .ba3d-prize .ba3d-gold-text { color:transparent !important; }
      `}</style>

      {/* 헤더 — 골드 메탈릭 */}
      <div className="ba3d-head px-3 py-2 shadow-lg">
        <div className="flex items-center justify-between gap-2">
          <div className="flex-1">
            <div className="text-2xl font-black animate-float">⚽</div>
            <h1 className="text-lg font-black mt-1 text-[#1a1208]">사이좋계 월드컵 이벤트</h1>
            <p className="text-[10px] text-[#5a3f12] mt-0.5">2026 FIFA 월드컵 4쿼터 예측</p>
          </div>
          <div className="flex gap-1">
            <button
              onClick={() => setShowScoringGuide(true)}
              className="p-1 hover:bg-black/15 rounded-full transition text-[#1a1208]"
              title="점수 계산 방식"
            >
              <span className="material-icons-round text-lg">info</span>
            </button>
            <button
              onClick={onClose}
              className="p-1 hover:bg-black/15 rounded-full transition text-[#1a1208]"
            >
              <span className="material-icons-round text-lg">close</span>
            </button>
          </div>
        </div>

        {/* 경기 정보 */}
        <div className="rounded-lg p-2 text-center mt-2" style={{ background: 'rgba(0,0,0,.45)', boxShadow: 'inset 0 2px 6px rgba(0,0,0,.6)' }}>
          <p className="text-xs font-bold text-[#f2d27a]">{korea} vs {opponent}</p>
          <p className="text-[10px] text-amber-200/80 mt-0.5">{match?.startTime || '시간 미정'}</p>
        </div>
      </div>

      {/* 탭 네비게이션 */}
      <div className="flex gap-1 px-2 py-1.5 border-b" style={{ background: '#16181d', borderColor: 'rgba(0,0,0,.5)' }}>
        {[
          { id: 'home' as const, label: '⚽ 예측', icon: 'sports_soccer' },
          { id: 'result' as const, label: '🏅 결과', icon: 'emoji_events' },
          { id: 'admin' as const, label: '🔒 관리', icon: 'admin_panel_settings' },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex-1 py-1.5 rounded font-bold text-xs transition ${
              activeTab === tab.id
                ? 'ba3d-gold'
                : 'ba3d-tab'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 컨텐츠 */}
      <div className="flex-1 overflow-y-auto px-2 py-2 space-y-2">
        {/* 예측 입력 탭 */}
        {activeTab === 'home' && (
          <div className="space-y-2">
            {/* 경품: 1등만 중앙 정렬 */}
            <div className="flex justify-center">
              {BATTING_PRIZES.map((prize, idx) => (
                <div key={idx} className="ba3d-prize w-40 rounded-xl p-3 text-center">
                  <div className="text-4xl mb-1 drop-shadow-[0_2px_8px_rgba(201,150,42,.6)]">{prize.icon}</div>
                  <p className="text-sm font-black ba3d-gold-text mb-1">{prize.name}</p>
                  <p className="text-xs font-bold text-amber-200/90 whitespace-pre-wrap">{prize.reward}</p>
                </div>
              ))}
            </div>

            {/* 입력 폼 */}
            {!result && (
              <div className="ba3d-panel rounded-lg p-3 space-y-2">
                <p className="text-xs font-bold text-white">👤 이름</p>
                <input
                  type="text"
                  placeholder="이름"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={10}
                  className="ba3d-inset w-full px-2 py-1.5 text-white rounded text-xs"
                />

                <p className="text-xs font-bold text-white mt-2">⚽ 쿼터별 예상</p>
                <div className="bg-slate-600 rounded overflow-x-auto">
                  <table className="w-full text-center text-[10px]">
                    <thead>
                      <tr className="bg-slate-500">
                        <th className="px-1 py-1 text-white">쿼터</th>
                        <th className="px-1 py-1 text-blue-300">🇰🇷</th>
                        <th className="px-1 py-1 text-green-300">상대</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(match?.hasOvertime !== false ? QUARTERS : QUARTERS.slice(0, 4)).map((q, idx) => (
                        <tr key={idx} className="border-t border-slate-500">
                          <td className="px-1 py-1 text-slate-300 text-[9px] font-bold">{q.name}</td>
                          <td className="px-0.5 py-0.5">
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
                              className="w-full px-0.5 py-0.5 bg-slate-500 text-white rounded text-xs font-bold border border-blue-500"
                            />
                          </td>
                          <td className="px-0.5 py-0.5">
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
                              className="w-full px-0.5 py-0.5 bg-slate-500 text-white rounded text-xs font-bold border border-green-500"
                            />
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-amber-700/50 border-t-2 border-amber-600">
                        <td className="px-1 py-1 text-white font-bold text-xs">합계</td>
                        <td className="px-1 py-1 text-blue-300 font-bold text-xs">{predictions_input.k.reduce((a, b) => a + (b || 0), 0)}</td>
                        <td className="px-1 py-1 text-green-300 font-bold text-xs">{predictions_input.m.reduce((a, b) => a + (b || 0), 0)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* 선제골 */}
                {predictions_input.k.some(v => v > 0) && predictions_input.m.some(v => v > 0) && (
                  <div className="pt-1.5 border-t border-slate-500">
                    <p className="text-xs font-bold text-white mb-1">⚡ 선제골 (첫 골)</p>
                    <div className="flex gap-1">
                      <button
                        onClick={() => setPredictionsInput({ ...predictions_input, first: 'KOR' })}
                        className={`flex-1 py-1 rounded font-bold text-xs ${
                          predictions_input.first === 'KOR'
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-600 text-slate-300 hover:bg-slate-500'
                        }`}
                      >
                        🇰🇷
                      </button>
                      <button
                        onClick={() => setPredictionsInput({ ...predictions_input, first: 'MEX' })}
                        className={`flex-1 py-1 rounded font-bold text-xs ${
                          predictions_input.first === 'MEX'
                            ? 'bg-green-600 text-white'
                            : 'bg-slate-600 text-slate-300 hover:bg-slate-500'
                        }`}
                      >
                        🇿🇦
                      </button>
                    </div>
                  </div>
                )}

                <button
                  onClick={() => window.location.href = 'https://jot.blogreet.com/bat'}
                  className="ba3d-gold w-full font-black py-2 rounded-lg active:scale-95 transition mt-1.5 text-sm"
                >
                  ⚽ 배팅하기
                </button>

                {/* 추가 버튼들 */}
                <div className="grid grid-cols-2 gap-1 mt-1.5">
                  <button
                    onClick={() => setActiveTab('result')}
                    className="bg-blue-600 text-white font-bold py-1 rounded text-xs hover:bg-blue-700 active:scale-95 transition"
                  >
                    👀 결과
                  </button>
                  <button
                    onClick={() => window.location.href = 'https://jot.blogreet.com'}
                    className="bg-slate-600 text-white font-bold py-1 rounded text-xs hover:bg-slate-700 active:scale-95 transition"
                  >
                    💰 장부
                  </button>
                </div>
              </div>
            )}

            {/* 예측 목록 */}
            {predictions.length > 0 && (
              <div className="ba3d-panel rounded-lg p-2">
                <p className="text-xs font-bold text-white mb-1">📋 제출됨 ({predictions.length}명)</p>
                <div className="space-y-1 max-h-[100px] overflow-y-auto">
                  {predictions.map((pred, idx) => (
                    <div key={idx} className="bg-slate-600 rounded p-1 text-xs text-slate-200">
                      <div className="font-bold text-white text-xs">{pred.name}</div>
                      <div className="text-[10px]">🇰🇷 {pred.k.reduce((a: number, b: number) => a + b, 0)} : {pred.m.reduce((a: number, b: number) => a + b, 0)} 🇿🇦</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 결과/순위 탭 */}
        {activeTab === 'result' && (
          <div className="space-y-2">
            {result ? (
              <>
                <div className="bg-gradient-to-b from-blue-600 to-blue-700 rounded-lg p-2 text-center text-white">
                  <p className="text-xs font-bold mb-1">✅ 경기 결과</p>
                  <div className="text-3xl font-black">
                    {korea.split(' ')[0]} {korGoals} - {oppGoals} {opponent.split(' ')[0]}
                  </div>
                </div>

                {rankList.length > 0 && (
                  <div className="ba3d-panel rounded-lg p-2">
                    <p className="text-xs font-bold text-white mb-1">🏅 순위</p>
                    <div className="space-y-1 max-h-[150px] overflow-y-auto">
                      {rankList.slice(0, 10).map((entry, idx) => (
                        <div key={idx} className={`rounded p-1 text-[10px] ${
                          idx === 0 ? 'bg-yellow-600 text-white' :
                          idx === 1 ? 'bg-gray-500 text-white' :
                          idx === 2 ? 'bg-orange-600 text-white' :
                          'bg-slate-600 text-slate-200'
                        }`}>
                          <div className="font-bold">{idx + 1}등. {entry.name}</div>
                          <div>점수: {entry.pts}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="ba3d-panel rounded-lg p-2 text-center text-slate-300 text-xs">
                <p>⏳ 경기 결과 입력 대기 중</p>
              </div>
            )}
          </div>
        )}

        {/* 관리자 탭 */}
        {activeTab === 'admin' && currentUser === '김봉정' && (
          <div className="ba3d-panel rounded-lg p-2 space-y-2">
            <p className="text-xs font-bold text-white">📊 경기 결과 입력</p>
            <div className="bg-slate-600 rounded overflow-x-auto">
              <table className="w-full text-center text-[10px]">
                <thead>
                  <tr className="bg-slate-500">
                    <th className="px-1 py-1 text-white">쿼터</th>
                    <th className="px-1 py-1 text-blue-300">🇰🇷</th>
                    <th className="px-1 py-1 text-green-300">상대</th>
                  </tr>
                </thead>
                <tbody>
                  {(match?.hasOvertime !== false ? QUARTERS : QUARTERS.slice(0, 4)).map((q, idx) => (
                    <tr key={idx} className="border-t border-slate-500">
                      <td className="px-1 py-1 text-slate-300 text-[9px] font-bold">{q.name}</td>
                      <td className="px-0.5 py-0.5">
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
                          className="w-full px-0.5 py-0.5 bg-slate-500 text-white rounded text-xs border border-blue-500"
                        />
                      </td>
                      <td className="px-0.5 py-0.5">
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
                          className="w-full px-0.5 py-0.5 bg-slate-500 text-white rounded text-xs border border-green-500"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button
              onClick={handleSaveResult}
              className="w-full bg-gradient-to-r from-emerald-600 to-green-600 text-white font-bold py-1.5 rounded hover:from-emerald-700 hover:to-green-700 text-sm"
            >
              💾 저장
            </button>
          </div>
        )}

        {activeTab === 'admin' && currentUser !== '김봉정' && (
          <div className="ba3d-panel rounded-lg p-2 text-center text-slate-300 text-xs">
            <p>🔒 관리자만 접근 가능</p>
          </div>
        )}
      </div>

      {/* 점수 계산 방식 모달 */}
      {showScoringGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-slate-900 rounded-xl p-3 max-w-sm w-full mx-4 border border-amber-500/30 max-h-[70vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-lg font-black text-amber-400">⚽ 점수</h2>
              <button
                onClick={() => setShowScoringGuide(false)}
                className="p-0.5 hover:bg-slate-800 rounded transition"
              >
                <span className="material-icons-round text-lg text-slate-400">close</span>
              </button>
            </div>

            <div className="space-y-2 text-xs text-slate-200">
              {/* 기본 점수 */}
              <div className="bg-slate-800 rounded p-2 border-l-4 border-blue-500">
                <div className="font-bold text-blue-400">📌 기본점수</div>
                <p className="text-[10px]">쿼터 정확도 개수</p>
              </div>

              {/* 선제골 */}
              <div className="bg-slate-800 rounded p-2 border-l-4 border-yellow-500">
                <div className="font-bold text-yellow-400">⚡ 선제골 (+1점)</div>
                <p className="text-[10px]">첫 골 팀 정확 예측</p>
              </div>

              {/* 전반전 */}
              <div className="bg-slate-800 rounded p-2 border-l-4 border-purple-500">
                <div className="font-bold text-purple-400">🏃 전반전 (+1점)</div>
                <p className="text-[10px]">1,2쿼터 합계 정확</p>
              </div>

              {/* 후반전 */}
              <div className="bg-slate-800 rounded p-2 border-l-4 border-green-500">
                <div className="font-bold text-green-400">🏃 후반전 (+1점)</div>
                <p className="text-[10px]">3,4쿼터 합계 정확</p>
              </div>

              {/* 전체점수 */}
              <div className="bg-slate-800 rounded p-2 border-l-4 border-red-500">
                <div className="font-bold text-red-400">🎯 최종 점수 (+1점)</div>
                <p className="text-[10px]">전체 합계 정확</p>
              </div>

              {/* 최대 점수 */}
              <div className="bg-gradient-to-r from-amber-900 to-yellow-900 rounded p-2 border border-amber-500">
                <div className="font-bold text-amber-300 mb-1">🏆 최대점수: 9점</div>
                <ul className="text-[10px] space-y-0.5 text-amber-100">
                  <li>✅ 5쿼터 맞춤 = 5점</li>
                  <li>✅ 선제골 = +1점</li>
                  <li>✅ 전반전 = +1점</li>
                  <li>✅ 후반전 = +1점</li>
                  <li>✅ 최종점수 = +1점</li>
                </ul>
              </div>

              {/* 1등 조건 */}
              <div className="bg-slate-800 rounded p-2 border-l-4 border-red-500">
                <div className="font-bold text-red-400 text-xs">🏆 1등 조건</div>
                <p className="text-[10px]">최종 점수 정확 예측</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
