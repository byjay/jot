import React, { useState, useEffect } from 'react';

interface Props {
  onUpdateData: (data: string) => void;
}

export default function AdminPanel({ onUpdateData }: Props) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [excelData, setExcelData] = useState('');
  const [viewMode, setViewMode] = useState<'upload' | 'logs'>('upload');
  const [logs, setLogs] = useState<{ activity: any[], chat: any[] }>({ activity: [], chat: [] });
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });
      const result = await res.json();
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
      const res = await fetch(`/api/logs?password=${password}`);
      const data = await res.json();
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
  }, [isAuthenticated, viewMode]);

  const handleSubmitData = () => {
    if (!excelData.trim()) return;
    if (window.confirm("데이터를 업데이트 하시겠습니까?")) {
      onUpdateData(excelData);
      setExcelData('');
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
          </div>
        </div>
        <button onClick={() => setIsAuthenticated(false)} className="w-10 h-10 rounded-full bg-white flex items-center justify-center shadow-sm border border-gray-100">
          <span className="material-icons-round text-gray-500">logout</span>
        </button>
      </header>

      {viewMode === 'upload' ? (
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 flex-1 flex flex-col">
          <textarea
            value={excelData}
            onChange={(e) => setExcelData(e.target.value)}
            placeholder="여기에 엑셀 데이터를 붙여넣으세요..."
            className="w-full flex-1 bg-gray-50 border border-gray-200 rounded-xl p-4 text-xs font-mono text-gray-600 focus:border-blue-500 focus:bg-white outline-none ring-0 resize-none leading-loose"
          />
          <button
            onClick={handleSubmitData}
            disabled={!excelData.trim()}
            className="mt-4 w-full bg-blue-600 disabled:opacity-50 text-white font-bold py-4 rounded-xl shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2"
          >
            <span className="material-icons-round">save</span>
            데이터 처리 및 저장
          </button>
        </div>
      ) : (
        <div className="flex-1 flex flex-col gap-4 overflow-hidden">
          <div className="flex-1 bg-white rounded-3xl p-4 shadow-sm border border-gray-100 overflow-y-auto no-scrollbar">
            <h3 className="text-xs font-black text-gray-400 mb-4 uppercase tracking-widest flex items-center gap-1">
              <span className="material-icons-round text-sm">history</span> 활동 기록 (Activity)
            </h3>
            <div className="space-y-2">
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
      )}
    </div>
  );
}