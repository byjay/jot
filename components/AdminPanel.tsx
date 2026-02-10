import React, { useState } from 'react';

interface Props {
  onUpdateData: (data: string) => void;
}

export default function AdminPanel({ onUpdateData }: Props) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [excelData, setExcelData] = useState('');

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    // Admin password set to 1435 as requested
    if (password === '1435') {
      setIsAuthenticated(true);
    } else {
      alert("Incorrect Password");
      setPassword('');
    }
  };

  const handleSubmitData = () => {
    if (!excelData.trim()) return;
    if (window.confirm("Are you sure you want to update the ledger with this data?")) {
      onUpdateData(excelData);
      setExcelData('');
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-6 animate-fade-in">
        <div className="glass p-8 rounded-3xl w-full max-w-sm text-center shadow-2xl shadow-black/50">
          <div className="w-16 h-16 bg-primary/20 text-primary rounded-2xl flex items-center justify-center mx-auto mb-6 transform rotate-3">
            <span className="material-icons-round text-3xl">admin_panel_settings</span>
          </div>
          <h2 className="text-2xl font-extrabold mb-2">Admin Access</h2>
          <p className="text-white/40 text-sm mb-8">Enter passcode to manage ledger data</p>
          
          <form onSubmit={handleLogin} className="space-y-4">
            <input 
              type="password" 
              inputMode="numeric"
              pattern="[0-9]*"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Passcode"
              className="w-full bg-bg-dark/50 border border-white/10 rounded-xl px-4 py-4 text-center text-lg text-white focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary transition-all placeholder:text-white/20 tracking-widest"
              autoFocus
            />
            <button 
              type="submit"
              className="w-full bg-gradient-to-r from-primary to-primary-dark text-white font-bold py-4 rounded-xl transition-all hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-primary/25"
            >
              Unlock Dashboard
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 pt-12 space-y-6 animate-fade-in h-full flex flex-col">
      <header className="flex justify-between items-center">
        <div>
           <h1 className="text-2xl font-bold">Data Management</h1>
           <p className="text-white/50 text-sm">Update ledger via Excel paste</p>
        </div>
        <button 
          onClick={() => setIsAuthenticated(false)}
          className="w-10 h-10 rounded-full glass flex items-center justify-center hover:bg-white/10 transition-colors"
        >
          <span className="material-icons-round text-white/70">logout</span>
        </button>
      </header>

      <div className="glass p-6 rounded-3xl space-y-4 flex-1 flex flex-col">
        <div className="flex items-start gap-3 text-yellow-400 bg-yellow-400/5 border border-yellow-400/10 p-4 rounded-xl text-xs">
          <span className="material-icons-round text-lg mt-0.5">info</span>
          <div>
            <p className="font-bold mb-1">Excel Copy Format Required</p>
            <p className="opacity-70 leading-relaxed">
              No | 거래일시 | 적요 | 기재내용 | 찾으신금액 | 맡기신금액 | 거래후 잔액 | 취급기관
            </p>
          </div>
        </div>

        <textarea 
          value={excelData}
          onChange={(e) => setExcelData(e.target.value)}
          placeholder="Paste Excel data here (Select all cells and Copy)..."
          className="w-full flex-1 bg-bg-dark/50 border border-white/10 rounded-xl p-4 text-xs font-mono text-white/80 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary resize-none placeholder:text-white/10 leading-loose"
        />

        <button 
          onClick={handleSubmitData}
          disabled={!excelData.trim()}
          className="w-full bg-gradient-to-r from-primary to-primary-dark disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-4 rounded-xl transition-all hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-primary/25 flex items-center justify-center gap-2"
        >
          <span className="material-icons-round">save</span>
          Process & Update Ledger
        </button>
      </div>
    </div>
  );
}