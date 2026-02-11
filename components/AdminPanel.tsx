import React, { useState } from 'react';

interface Props {
  onUpdateData: (data: string) => void;
}

export default function AdminPanel({ onUpdateData }: Props) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [excelData, setExcelData] = useState('');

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
              className="w-full bg-gray-900 text-white font-bold py-4 rounded-xl transition-all hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-gray-200"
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
          <h1 className="text-xl font-extrabold text-gray-900">데이터 관리</h1>
          <p className="text-gray-400 text-xs">엑셀 데이터를 복사하여 붙여넣으세요.</p>
        </div>
        <button
          onClick={() => setIsAuthenticated(false)}
          className="w-10 h-10 rounded-full bg-white flex items-center justify-center hover:bg-gray-50 transition-colors shadow-sm border border-gray-100"
        >
          <span className="material-icons-round text-gray-500">logout</span>
        </button>
      </header>

      <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 flex-1 flex flex-col">
        <div className="flex items-start gap-3 bg-yellow-50 border border-yellow-100 p-4 rounded-xl text-xs text-yellow-700 mb-4">
          <span className="material-icons-round text-lg mt-0.5 text-yellow-500">info</span>
          <div>
            <p className="font-bold mb-1">엑셀 양식 안내</p>
            <p className="opacity-80 leading-relaxed font-mono text-[10px]">
              No | 거래일시 | 적요 | 기재내용 | 찾으신금액 | 맡기신금액 | 거래후 잔액 | 취급기관
            </p>
          </div>
        </div>

        <textarea
          value={excelData}
          onChange={(e) => setExcelData(e.target.value)}
          placeholder="여기에 엑셀 데이터를 붙여넣으세요..."
          className="w-full flex-1 bg-gray-50 border border-gray-200 rounded-xl p-4 text-xs font-mono text-gray-600 focus:border-blue-500 focus:bg-white outline-none ring-0 resize-none placeholder:text-gray-300 leading-loose"
        />

        <button
          onClick={handleSubmitData}
          disabled={!excelData.trim()}
          className="mt-4 w-full bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-4 rounded-xl transition-all hover:bg-blue-700 active:scale-[0.98] shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2"
        >
          <span className="material-icons-round">save</span>
          데이터 처리 및 저장
        </button>
      </div>
    </div>
  );
}