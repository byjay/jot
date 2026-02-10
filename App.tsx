import React, { useState, useEffect } from 'react';
import { INITIAL_DATA } from './constants';
import { Transaction, Notice } from './types';
import { processExcelData } from './services/dataService';
import { MEMBERS_LIST, calculateUnpaidStatus } from './services/analysisService';
import { getLedger, saveLedger, getNotices } from './services/storage';
import Dashboard from './components/Dashboard';
import Statistics from './components/Statistics';
import Community from './components/Community';
import AdminPanel from './components/AdminPanel';

export default function App() {
  const [activeTab, setActiveTab] = useState<'home' | 'stats' | 'community' | 'admin'>('home');
  const [transactions, setTransactions] = useState<Transaction[]>(INITIAL_DATA);
  const [totalBalance, setTotalBalance] = useState<number>(0);
  
  // Login State
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [loginName, setLoginName] = useState('');
  const [loginError, setLoginError] = useState('');

  // Notification Modal State
  const [showNotification, setShowNotification] = useState(false);
  const [notificationData, setNotificationData] = useState<{
    unpaid?: { shortage: number, labels: string },
    notice?: Notice
  }>({});

  // Admin State
  const [isAdmin, setIsAdmin] = useState(false);

  // Initialize Data
  useEffect(() => {
    // 1. Session Check
    const savedUser = sessionStorage.getItem('memberName');
    if (savedUser && MEMBERS_LIST.includes(savedUser)) {
      setIsLoggedIn(true);
      setLoginName(savedUser);
      setIsAdmin(savedUser === '김봉정');
    }

    // 2. Load Data
    const savedTransactions = getLedger();
    if (savedTransactions.length > 0) {
      setTransactions(savedTransactions);
    }
  }, []);

  useEffect(() => {
    if (transactions.length > 0) {
      setTotalBalance(transactions[0].balance);
    }
  }, [transactions]);

  const checkLoginNotifications = (name: string) => {
    const unpaidList = calculateUnpaidStatus(transactions);
    const myUnpaid = unpaidList.find(u => u.name === name);
    
    // Get Latest Notice
    const notices = getNotices();
    const latestNotice = notices.length > 0 ? notices[0] : undefined;

    if ((myUnpaid && myUnpaid.shortage > 0) || latestNotice) {
      setNotificationData({
        unpaid: myUnpaid,
        notice: latestNotice
      });
      setShowNotification(true);
    }
  };

  const handleLogin = () => {
    const name = loginName.trim();
    if (MEMBERS_LIST.includes(name)) {
      setIsLoggedIn(true);
      sessionStorage.setItem('memberName', name);
      setLoginError('');
      
      const adminStatus = name === '김봉정';
      setIsAdmin(adminStatus);
      
      checkLoginNotifications(name);
    } else {
      setLoginError('등록된 회원이 아닙니다.');
    }
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setIsAdmin(false);
    sessionStorage.removeItem('memberName');
    setLoginName('');
    setActiveTab('home');
    setShowNotification(false);
  };

  const handleUpdateData = async (rawData: string) => {
    try {
      const newTransactions = processExcelData(rawData);
      if (newTransactions.length === 0) {
        alert("유효한 데이터가 없습니다.");
        return;
      }
      const sorted = [...newTransactions].sort((a, b) => b.id - a.id);
      
      setTransactions(sorted);
      await saveLedger(sorted);
      alert(`데이터가 ${sorted.length}건으로 업데이트 되었습니다.`);
    } catch (error) {
      alert("데이터 처리 중 오류가 발생했습니다.");
      console.error(error);
    }
  };

  const handleEditTransaction = async (updatedTx: Transaction) => {
    const updatedList = transactions.map(t => t.id === updatedTx.id ? updatedTx : t);
    setTransactions(updatedList);
    await saveLedger(updatedList);
  };

  // Login Overlay
  if (!isLoggedIn) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-bg-dark p-6 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/20 via-bg-dark to-bg-dark pointer-events-none"></div>
        <div className="glass w-full max-w-sm p-8 rounded-3xl relative z-10 text-center shadow-2xl">
           <div className="w-16 h-16 bg-primary rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-primary/30">
             <span className="material-icons-round text-3xl text-white">lock</span>
           </div>
           <h1 className="text-2xl font-extrabold text-white mb-2">사이좋계 장부</h1>
           <p className="text-white/40 text-xs mb-8">회원 이름을 입력하여 접속하세요.</p>
           
           <input 
             type="text" 
             value={loginName}
             onChange={(e) => setLoginName(e.target.value)}
             placeholder="이름 입력"
             className="w-full bg-black/30 border border-white/10 rounded-xl px-4 py-3 text-white text-center mb-2 focus:border-primary outline-none transition-colors"
             onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
           />
           {loginError && <p className="text-red-400 text-xs mb-4">{loginError}</p>}
           
           <button 
             onClick={handleLogin}
             className="w-full bg-primary hover:bg-primary-dark text-white font-bold py-3 rounded-xl shadow-lg shadow-primary/20 transition-all active:scale-95"
           >
             입장하기
           </button>
        </div>
      </div>
    );
  }

  // Navigation Items
  const navItems = [
    { id: 'home', icon: 'dashboard', label: '메인' },
    { id: 'stats', icon: 'pie_chart', label: '통계' },
    { id: 'community', icon: 'forum', label: '소통' },
  ];

  if (isAdmin) {
    navItems.push({ id: 'admin', icon: 'settings', label: '관리' });
  }

  return (
    <div className="flex justify-center min-h-screen bg-bg-dark font-sans text-white">
      <div className="w-full max-w-md bg-bg-dark flex flex-col relative h-screen overflow-hidden shadow-2xl">
        
        {/* Global Header */}
        <header className="h-14 bg-bg-dark/95 backdrop-blur-xl border-b border-white/5 flex items-center justify-center shrink-0 z-50">
           <h1 className="text-lg font-extrabold text-white tracking-tight">사이좋계 장부</h1>
        </header>

        {/* Main Content Area */}
        <div className="flex-1 overflow-y-auto no-scrollbar pb-20 relative">
          {activeTab === 'home' && (
            <Dashboard 
              transactions={transactions} 
              totalBalance={totalBalance} 
              currentUser={sessionStorage.getItem('memberName')}
              onEditTransaction={handleEditTransaction}
            />
          )}
          {activeTab === 'stats' && <Statistics transactions={transactions} />}
          {activeTab === 'community' && <Community />}
          {activeTab === 'admin' && isAdmin && <AdminPanel onUpdateData={handleUpdateData} />}
        </div>

        {/* Login Notification Modal */}
        {showNotification && (
          <div className="absolute inset-0 z-[60] flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm animate-fade-in">
             <div className="w-full bg-surface-dark border border-white/10 rounded-3xl shadow-2xl overflow-hidden animate-scale-in">
                <div className="bg-primary/20 p-4 flex items-center gap-2 border-b border-white/5">
                   <span className="material-icons-round text-primary-300">notifications_active</span>
                   <h2 className="font-bold text-white">알림</h2>
                </div>
                
                <div className="p-5 space-y-5">
                   {/* Unpaid Section */}
                   {notificationData.unpaid && (
                     <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4">
                        <div className="flex items-center gap-2 mb-2 text-red-400">
                           <span className="material-icons-round text-lg">warning</span>
                           <span className="text-xs font-bold uppercase tracking-wider">회비 미납 안내</span>
                        </div>
                        <p className="text-white text-sm leading-relaxed">
                           <span className="font-bold">{loginName}</span>님, 현재 <span className="text-red-400 font-bold">{notificationData.unpaid.labels}</span>이 확인되었습니다.
                        </p>
                        <p className="text-right text-xl font-extrabold text-red-400 mt-1">
                           ₩{new Intl.NumberFormat('ko-KR').format(notificationData.unpaid.shortage)}
                        </p>
                     </div>
                   )}

                   {/* Notice Section */}
                   {notificationData.notice && (
                     <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                        <div className="flex items-center gap-2 mb-2 text-primary-300">
                           <span className="material-icons-round text-lg">campaign</span>
                           <span className="text-xs font-bold uppercase tracking-wider">최근 공지사항</span>
                        </div>
                        <p className="text-white/80 text-sm leading-relaxed whitespace-pre-wrap">
                           {notificationData.notice.content}
                        </p>
                        <p className="text-right text-[10px] text-white/30 mt-2">
                           {notificationData.notice.date} · {notificationData.notice.user}
                        </p>
                     </div>
                   )}
                </div>

                <div className="p-4 bg-black/20 border-t border-white/5">
                   <button 
                     onClick={() => setShowNotification(false)}
                     className="w-full py-3 bg-white text-bg-dark font-bold rounded-xl active:scale-95 transition-transform"
                   >
                     확인했습니다
                   </button>
                </div>
             </div>
          </div>
        )}

        {/* Bottom Navigation */}
        <nav className="absolute bottom-0 w-full bg-surface-dark/95 backdrop-blur-xl border-t border-white/5 pb-safe pt-1 px-2 flex justify-between items-center z-50 h-[84px]">
          {navItems.map((item) => (
            <button 
              key={item.id}
              onClick={() => setActiveTab(item.id as any)}
              className={`flex-1 flex flex-col items-center justify-center gap-1 h-full transition-all duration-300 relative group ${activeTab === item.id ? 'text-white' : 'text-white/30'}`}
            >
              <div className={`relative p-1.5 rounded-xl transition-all duration-300 ${activeTab === item.id ? 'bg-white/10 -translate-y-1' : 'group-hover:bg-white/5'}`}>
                <span className="material-icons-round text-2xl">{item.icon}</span>
              </div>
              <span className={`text-[10px] font-medium transition-all duration-300 ${activeTab === item.id ? 'opacity-100' : 'opacity-60'}`}>{item.label}</span>
            </button>
          ))}
        </nav>
        
        {/* Quick Logout Button */}
        <button onClick={handleLogout} className="absolute top-3 right-3 z-[60] p-2 bg-black/20 rounded-full text-white/30 hover:text-white hover:bg-red-500/20 transition-all">
           <span className="material-icons-round text-sm">logout</span>
        </button>

      </div>
    </div>
  );
}