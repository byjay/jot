import React, { useState, useEffect } from 'react';

interface Props {
  onUpdateData: (rawData: string) => Promise<void>;
  onShowChatLogs?: () => void;
}

export default function AdminPanel({ onUpdateData, onShowChatLogs }: Props) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [tableData, setTableData] = useState<string[][]>([Array(8).fill('')]);
  const [viewMode, setViewMode] = useState<'upload' | 'logs' | 'manage'>('upload');
  const [logs, setLogs] = useState<{ activity: any[], chat: any[] }>({ activity: [], chat: [] });
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);

  // 관리용 데이터 상태
  const [notices, setNotices] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [votes, setVotes] = useState<any[]>([]);
  const [isLoadingManage, setIsLoadingManage] = useState(false);
  const [activeManageTab, setActiveManageTab] = useState<'notices' | 'events' | 'votes'>('notices');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });
      const result = await res.json() as any;
      if (result.success) {
        setIsAuthenticated(true);
      } else {
        alert("비밀번호가 맞지 않습니다.");
        setPassword('');
      }
    } catch (err) {
      alert("인증 서버 오류");
    }
  };

  const fetchLogs = async () => {
    setIsLoadingLogs(true);
    try {
      const res = await fetch('/api/logs', {
        headers: {
          'Authorization': password
        }
      });
      const data = await res.json() as any;
      if (data.activity || data.chat) {
        setLogs(data);
      }
    } catch (err) {
      console.error("Failed to fetch logs:", err);
    } finally {
      setIsLoadingLogs(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && viewMode === 'logs') {
      fetchLogs();
    }
    if (isAuthenticated && viewMode === 'manage') {
      fetchManageData();
    }
  }, [isAuthenticated, viewMode]);

  // 관리용 데이터 불러오기
  const fetchManageData = async () => {
    setIsLoadingManage(true);
    try {
      // 공지사항 불러오기
      const noticesRes = await fetch('/api/notices');
      if (noticesRes.ok) {
        const noticesData = await noticesRes.json() as any[];
        setNotices(noticesData);
      }

      // 일정 불러오기
      const eventsRes = await fetch('/api/events');
      if (eventsRes.ok) {
        const eventsData = await eventsRes.json() as any[];
        setEvents(eventsData);
      }

      // 투표 불러오기
      const votesRes = await fetch('/api/votes');
      if (votesRes.ok) {
        const votesData = await votesRes.json() as any[];
        setVotes(votesData);
      }
    } catch (err) {
      console.error("Failed to fetch manage data:", err);
      alert("데이터를 불러오는 중 오류가 발생했습니다.");
    } finally {
      setIsLoadingManage(false);
    }
  };

  // 공지사항 삭제
  const handleDeleteNotice = async (id: number) => {
    if (!window.confirm("이 공지사항을 삭제하시겠습니까?")) return;
    try {
      const res = await fetch(`/api/notices?id=${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': password
        }
      });
      if (res.ok) {
        alert("삭제되었습니다.");
        fetchManageData();
      } else {
        alert("삭제에 실패했습니다.");
      }
    } catch (err) {
      console.error(err);
      alert("삭제 중 오류가 발생했습니다.");
    }
  };

  // 일정 삭제
  const handleDeleteEvent = async (id: number) => {
    if (!window.confirm("이 일정을 삭제하시겠습니까?")) return;
    try {
      const res = await fetch(`/api/events?id=${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': password
        }
      });
      if (res.ok) {
        alert("삭제되었습니다.");
        fetchManageData();
      } else {
        alert("삭제에 실패했습니다.");
      }
    } catch (err) {
      console.error(err);
      alert("삭제 중 오류가 발생했습니다.");
    }
  };

  // 투표 삭제
  const handleDeleteVote = async (id: number) => {
    if (!window.confirm("이 투표를 삭제하시겠습니까?\n(관련된 모든 투표 기록도 함께 삭제됩니다)")) return;
    try {
      const res = await fetch(`/api/votes?id=${id}&admin=true`, {
        method: 'DELETE',
        headers: {
          'Authorization': password
        }
      });
      if (res.ok) {
        alert("삭제되었습니다.");
        fetchManageData();
      } else {
        alert("삭제에 실패했습니다.");
      }
    } catch (err) {
      console.error(err);
      alert("삭제 중 오류가 발생했습니다.");
    }
  };

  const handleSubmitData = () => {
    const validData = tableData.filter(row => row.some(cell => cell.trim() !== ''));
    if (validData.length === 0) {
      alert("입력된 데이터가 없습니다.");
      return;
    }
    if (window.confirm(`${validData.length}건의 데이터를 업데이트 하시겠습니까?`)) {
      const tsvString = validData.map(row => row.join('\t')).join('\n');
      onUpdateData(tsvString);
      setTableData([Array(8).fill('')]);
    }
  };

  const handleClipboardUpdate = async () => {
    try {
      const text = await navigator.clipboard.readText();
      const rows = text.split('\n').map(row => row.split('\t').map(cell => cell.trim())).filter(row => row.join('').trim() !== '');
      if (rows.length === 0) {
        alert("클립보드에 유효한 데이터가 없습니다.");
        return;
      }
      if (rows[0][0]?.includes('월별')) rows.shift(); // Remove header if pasted
      if (rows.length === 0) {
        alert("데이터가 없습니다.");
        return;
      }

      if (window.confirm(`클립보드에서 ${rows.length}건의 데이터를 감지했습니다.\n바로 업데이트 하시겠습니까?`)) {
        const tsvString = rows.map(row => row.join('\t')).join('\n');
        onUpdateData(tsvString);
        setTableData([Array(8).fill('')]);
      }
    } catch (err) {
      console.error('Failed to read clipboard contents: ', err);
      alert("클립보드를 읽어오는 데 실패했습니다. 브라우저 권한을 확인해주세요.");
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="flex flex-col items-center justify-center p-6 h-full bg-[#f5f7fa]">
        <div className="w-full max-w-sm bg-white p-8 rounded-3xl shadow-lg border border-gray-100 text-center">
          <div className="w-16 h-16 bg-gray-900 text-white rounded-2xl flex items-center justify-center mx-auto mb-6 transform rotate-3 shadow-lg shadow-gray-200">
            <span className="material-icons-round text-3xl">admin_panel_settings</span>
          </div>
          <h2 className="text-xl font-extrabold text-gray-900 mb-2">관리자 모드</h2>
          <p className="text-gray-400 text-xs mb-8">데이터 관리를 위한 인증이 필요합니다.</p>
          <form onSubmit={handleLogin} className="space-y-4">
            <input
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="패스코드 4자리"
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-4 text-center text-lg text-gray-900 focus:border-gray-900 focus:bg-white outline-none transition-all placeholder:text-gray-300 tracking-widest font-bold"
              autoFocus
            />
            <button
              type="submit"
              className="w-full bg-gray-900 text-white font-bold py-4 rounded-xl shadow-lg shadow-gray-200"
            >
              접속하기
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-[#f5f7fa] animate-fade-in p-6 overflow-y-auto no-scrollbar pb-24">
      <header className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-xl font-extrabold text-gray-900">시스템 관리</h1>
          <div className="flex gap-2 mt-2">
            <button
              onClick={() => setViewMode('upload')}
              className={`px-3 py-1 rounded-full text-[10px] font-bold transition-all ${viewMode === 'upload' ? 'bg-gray-900 text-white' : 'bg-white text-gray-400 border border-gray-100'}`}
            >
              데이터 업로드
            </button>
            <button
              onClick={() => setViewMode('logs')}
              className={`px-3 py-1 rounded-full text-[10px] font-bold transition-all ${viewMode === 'logs' ? 'bg-gray-900 text-white' : 'bg-white text-gray-400 border border-gray-100'}`}
            >
              기록 확인 (Log)
            </button>
            <button
              onClick={() => setViewMode('manage')}
              className={`px-3 py-1 rounded-full text-[10px] font-bold transition-all ${viewMode === 'manage' ? 'bg-gray-900 text-white' : 'bg-white text-gray-400 border border-gray-100'}`}
            >
              데이터 관리
            </button>
          </div>
        </div>
        <button onClick={() => setIsAuthenticated(false)} className="w-10 h-10 rounded-full bg-white flex items-center justify-center shadow-sm border border-gray-100">
          <span className="material-icons-round text-gray-500">logout</span>
        </button>
      </header>

      {viewMode === 'upload' ? (
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 flex-1 flex flex-col overflow-hidden">
          <h3 className="text-sm font-bold text-gray-800 mb-2">데이터 입력 (표 형태)</h3>
          <p className="text-xs text-gray-500 mb-4">
            아래 표에 직접 입력하거나, 엑셀에서 복사하여 표 영역에 붙여넣으세요 (Ctrl+V).
          </p>
          <div className="flex-1 overflow-auto border border-gray-200 rounded-xl relative bg-white">
            <table className="w-full text-left border-collapse text-xs min-w-max">
              <thead>
                <tr className="bg-gray-100 sticky top-0 z-10 shadow-sm">
                  <th className="p-2 w-10 text-center border-b border-r border-gray-200 text-gray-400 font-bold"></th>
                  {['월별', '월', '내용', '지출', '지입(수입)', '잔액', '구분', '비고2'].map((header, idx) => (
                    <th key={idx} className="p-2 border-b border-r border-gray-200 text-gray-700 font-bold whitespace-nowrap text-center">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody
                onPaste={(e) => {
                  e.preventDefault();
                  const paste = e.clipboardData.getData('text');
                  const rows = paste.split('\n').map(row => row.split('\t').map(cell => cell.trim())).filter(row => row.join('').trim() !== '');
                  if (rows.length > 0) {
                    if (rows[0][0]?.includes('월별')) rows.shift(); // Remove header if pasted
                    if (rows.length > 0) setTableData(rows);
                  }
                }}
              >
                {tableData.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-blue-50/30 transition-colors group">
                    <td className="p-1 border-b border-r border-gray-200 text-center text-gray-400 bg-gray-50 group-hover:bg-blue-50/50">
                      <button
                        onClick={() => setTableData(tableData.filter((_, i) => i !== rIdx))}
                        className="hover:text-red-500 text-lg leading-none transition-colors"
                        title="행 삭제"
                      >
                        &times;
                      </button>
                    </td>
                    {Array.from({ length: 8 }).map((_, cIdx) => (
                      <td key={cIdx} className="p-0 border-b border-r border-gray-200 bg-white">
                        <input
                          type="text"
                          value={row[cIdx] || ''}
                          onChange={(e) => {
                            const newData = [...tableData];
                            if (!newData[rIdx]) newData[rIdx] = [];
                            newData[rIdx][cIdx] = e.target.value;
                            setTableData(newData);
                          }}
                          className="w-full h-full p-2 outline-none focus:bg-blue-50/30 bg-transparent transition-colors text-center"
                          placeholder={cIdx === 0 || cIdx === 1 ? '숫자' : ''}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex gap-2 mt-4 shrink-0">
            <button
              onClick={handleClipboardUpdate}
              className="flex-1 bg-green-600 hover:bg-green-700 text-white font-bold py-4 rounded-xl shadow-lg shadow-green-500/20 flex items-center justify-center gap-2 active:scale-95 transition-all"
            >
              <span className="material-icons-round">content_paste</span>
              클립보드에서 바로 업데이트 (추천)
            </button>
            <button
              onClick={() => setTableData([...tableData, Array(8).fill('')])}
              className="px-5 py-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 active:scale-95"
            >
              <span className="material-icons-round text-sm">add</span> 행 추가
            </button>
            <button
              onClick={handleSubmitData}
              className="flex-1 bg-blue-600 text-white font-bold py-4 rounded-xl shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2 hover:bg-blue-700 active:scale-95 transition-all"
            >
              <span className="material-icons-round">save</span>
              데이터 처리 및 저장
            </button>
          </div>
        </div>
      ) : viewMode === 'logs' ? (
        <div className="flex-1 flex flex-col gap-4 overflow-hidden">
          <div className="flex-1 bg-white rounded-3xl p-4 shadow-sm border border-gray-100 overflow-y-auto no-scrollbar">
            <h3 className="text-xs font-black text-gray-400 mb-4 uppercase tracking-widest flex items-center gap-1">
              <span className="material-icons-round text-sm">history</span> 활동 기록 (Activity)
            </h3>
            <div className="space-y-2">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-gray-700">시스템 로그</h3>
                <div className="flex gap-2">
                  <button
                    onClick={onShowChatLogs}
                    className="px-3 py-1.5 bg-indigo-50 text-indigo-600 rounded-lg text-[10px] font-bold border border-indigo-100 hover:bg-indigo-100 transition-all flex items-center gap-1"
                  >
                    <span className="material-icons-round text-sm">chat</span>
                    상세 채팅 로그
                  </button>
                  <button
                    onClick={fetchLogs}
                    className="p-1.5 bg-gray-50 text-gray-400 rounded-lg hover:bg-gray-100 transition-all"
                    title="새로고침"
                  >
                    <span className="material-icons-round text-sm">refresh</span>
                  </button>
                </div>
              </div>
              {logs.activity.length === 0 ? (
                <p className="text-center py-10 text-gray-300 text-xs">기록이 없습니다.</p>
              ) : (
                logs.activity.map(l => (
                  <div key={l.id} className="text-[10px] border-b border-gray-50 pb-2">
                    <div className="flex justify-between items-center mb-1">
                      <span className="font-black text-blue-600">{l.user}</span>
                      <span className="text-gray-300">{new Date(l.timestamp).toLocaleString('ko-KR')}</span>
                    </div>
                    <p className="text-gray-800 font-bold">{l.action}</p>
                    {l.metadata && <p className="text-gray-400 mt-0.5 truncate">{l.metadata}</p>}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="flex-1 bg-white rounded-3xl p-4 shadow-sm border border-gray-100 overflow-y-auto no-scrollbar">
            <h3 className="text-xs font-black text-purple-600 mb-4 uppercase tracking-widest flex items-center gap-1">
              <span className="material-icons-round text-sm">chat_bubble</span> AI 대화 기록 (Chat)
            </h3>
            <div className="space-y-3">
              {logs.chat.length === 0 ? (
                <p className="text-center py-10 text-gray-300 text-xs">기록이 없습니다.</p>
              ) : (
                logs.chat.filter(l => l.role !== 'assistant_chunk').map(l => (
                  <div key={l.id} className={`p-3 rounded-2xl text-[10px] ${l.role === 'user' ? 'bg-blue-50 ml-4' : 'bg-gray-50 mr-4'}`}>
                    <div className="flex justify-between mb-1">
                      <span className="font-black">{l.user} ({l.role})</span>
                      <span className="text-gray-300">{new Date(l.timestamp).toLocaleTimeString('ko-KR')}</span>
                    </div>
                    <p className="text-gray-700 leading-relaxed">{l.content}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : (
        // 데이터 관리 화면
        <div className="flex-1 flex flex-col gap-4">
          {/* 탭 선택 */}
          <div className="flex gap-2">
            <button
              onClick={() => setActiveManageTab('notices')}
              className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${activeManageTab === 'notices' ? 'bg-blue-600 text-white' : 'bg-white text-gray-500 border border-gray-200'}`}
            >
              공지사항 ({notices.length})
            </button>
            <button
              onClick={() => setActiveManageTab('events')}
              className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${activeManageTab === 'events' ? 'bg-green-600 text-white' : 'bg-white text-gray-500 border border-gray-200'}`}
            >
              일정 ({events.length})
            </button>
            <button
              onClick={() => setActiveManageTab('votes')}
              className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${activeManageTab === 'votes' ? 'bg-purple-600 text-white' : 'bg-white text-gray-500 border border-gray-200'}`}
            >
              투표 ({votes.length})
            </button>
          </div>

          {/* 공지사항 관리 */}
          {activeManageTab === 'notices' && (
            <div className="bg-white rounded-3xl p-4 shadow-sm border border-gray-100 flex-1 overflow-y-auto no-scrollbar">
              <h3 className="text-xs font-black text-blue-600 mb-4 uppercase tracking-widest flex items-center gap-1">
                <span className="material-icons-round text-sm">campaign</span> 공지사항 관리
              </h3>
              <div className="space-y-2">
                {isLoadingManage ? (
                  <p className="text-center py-10 text-gray-300 text-xs">불러오는 중...</p>
                ) : notices.length === 0 ? (
                  <p className="text-center py-10 text-gray-300 text-xs">공지사항이 없습니다.</p>
                ) : (
                  notices.map(n => (
                    <div key={n.id} className="flex justify-between items-start p-3 bg-gray-50 rounded-xl">
                      <div className="flex-1 min-w-0 pr-2">
                        <p className="text-xs font-bold text-gray-800 leading-relaxed">{n.content}</p>
                        <p className="text-[10px] text-gray-400 mt-1">{n.user} · {n.date}</p>
                      </div>
                      <button
                        onClick={() => handleDeleteNotice(n.id)}
                        className="p-2 bg-red-100 text-red-500 rounded-lg hover:bg-red-200 transition-colors shrink-0"
                        title="삭제"
                      >
                        <span className="material-icons-round text-sm">delete</span>
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 일정 관리 */}
          {activeManageTab === 'events' && (
            <div className="bg-white rounded-3xl p-4 shadow-sm border border-gray-100 flex-1 overflow-y-auto no-scrollbar">
              <h3 className="text-xs font-black text-green-600 mb-4 uppercase tracking-widest flex items-center gap-1">
                <span className="material-icons-round text-sm">event</span> 일정 관리
              </h3>
              <div className="space-y-2">
                {isLoadingManage ? (
                  <p className="text-center py-10 text-gray-300 text-xs">불러오는 중...</p>
                ) : events.length === 0 ? (
                  <p className="text-center py-10 text-gray-300 text-xs">등록된 일정이 없습니다.</p>
                ) : (
                  events.map(e => (
                    <div key={e.id} className="flex justify-between items-center p-3 bg-gray-50 rounded-xl">
                      <div className="flex-1 min-w-0 pr-2">
                        <p className="text-xs font-bold text-gray-800">{e.title}</p>
                        <p className="text-[10px] text-gray-400 mt-1">{e.user} · {e.date}</p>
                      </div>
                      <button
                        onClick={() => handleDeleteEvent(e.id)}
                        className="p-2 bg-red-100 text-red-500 rounded-lg hover:bg-red-200 transition-colors shrink-0"
                        title="삭제"
                      >
                        <span className="material-icons-round text-sm">delete</span>
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 투표 관리 */}
          {activeManageTab === 'votes' && (
            <div className="bg-white rounded-3xl p-4 shadow-sm border border-gray-100 flex-1 overflow-y-auto no-scrollbar">
              <h3 className="text-xs font-black text-purple-600 mb-4 uppercase tracking-widest flex items-center gap-1">
                <span className="material-icons-round text-sm">how_to_vote</span> 투표 관리
              </h3>
              <div className="space-y-2">
                {isLoadingManage ? (
                  <p className="text-center py-10 text-gray-300 text-xs">불러오는 중...</p>
                ) : votes.length === 0 ? (
                  <p className="text-center py-10 text-gray-300 text-xs">진행중인 투표가 없습니다.</p>
                ) : (
                  votes.map(v => (
                    <div key={v.id} className="flex justify-between items-center p-3 bg-gray-50 rounded-xl">
                      <div className="flex-1 min-w-0 pr-2">
                        <p className="text-xs font-bold text-gray-800">{v.title}</p>
                        <p className="text-[10px] text-gray-400 mt-1">
                          {v.createdBy} · {v.options?.length || 0}개 옵션
                          {v.isMeetingVote && <span className="ml-2 text-orange-500">📍 모임투표</span>}
                        </p>
                      </div>
                      <button
                        onClick={() => handleDeleteVote(v.id)}
                        className="p-2 bg-red-100 text-red-500 rounded-lg hover:bg-red-200 transition-colors shrink-0"
                        title="삭제"
                      >
                        <span className="material-icons-round text-sm">delete</span>
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 새로고침 버튼 */}
          <button
            onClick={fetchManageData}
            disabled={isLoadingManage}
            className="w-full py-3 bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <span className="material-icons-round text-sm">refresh</span>
            새로고침
          </button>
        </div>
      )}
    </div>
  );
}