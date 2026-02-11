import React, { useState, useEffect, useRef, useMemo } from 'react';
import { INITIAL_DATA } from './constants';
import { Transaction, Notice, Receipt, ChatMessage } from './types';
import { processExcelData, mapContent } from './services/dataService';
import { MEMBERS_LIST, calculateUnpaidStatus, getPaymentSummaryForAI } from './services/analysisService';
import { streamChatResponse } from './services/geminiService';
import { getLedger, saveLedger, getNotices } from './services/storage';
import Dashboard from './components/Dashboard';
import Statistics from './components/Statistics';
import Community from './components/Community';
import AdminPanel from './components/AdminPanel';
import HomeGrid from './components/HomeGrid';
import { askGeminiAboutPayments } from './services/aiService';

export default function App() {
  // Navigation State
  const [activeTab, setActiveTab] = useState<'home' | 'ledger' | 'stats' | 'community' | 'admin' | 'all'>('home');

  // Data State
  const [transactions, setTransactions] = useState<Transaction[]>(INITIAL_DATA);
  const [totalBalance, setTotalBalance] = useState<number>(0);

  // Global Filter State
  const [filterYear, setFilterYear] = useState<string>('all');
  const [filterMonth, setFilterMonth] = useState<string>('all');
  const [filterContent, setFilterContent] = useState<string>('all');
  const [filterType, setFilterType] = useState<'all' | 'deposit' | 'withdrawal'>('all');
  const [showYearDropdown, setShowYearDropdown] = useState(false);
  const yearDropdownRef = React.useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (yearDropdownRef.current && !yearDropdownRef.current.contains(event.target as Node)) {
        setShowYearDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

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

  // Chat State
  const [showChat, setShowChat] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [copiedMessageId, setCopiedMessageId] = useState<number | null>(null);

  // AI Transaction Suggestion State
  const [suggestedTx, setSuggestedTx] = useState<any | null>(null);

  const handleConfirmTransaction = async () => {
    if (!suggestedTx) return;

    // Create new transaction
    const newTx: Transaction = {
      id: Date.now(),
      date: suggestedTx.date,
      content: mapContent(suggestedTx.content), // Apply consistent mapping rule
      deposit: suggestedTx.type === 'deposit' ? suggestedTx.amount : 0,
      withdrawal: suggestedTx.type === 'withdrawal' ? suggestedTx.amount : 0,
      balance: 0, // Will be recalculated
      rawContent: "AI Auto-Registered",
      memo: ""
    };

    // Add to list and save
    const updatedList = [newTx, ...transactions].sort((a, b) => b.date.localeCompare(a.date));
    await saveLedger(updatedList);

    alert("장부에 등록되었습니다.");
    setSuggestedTx(null);
    setShowChat(false);
    setActiveTab('ledger');
  };

  // Quick Prompts (추천 질문)
  const quickPrompts = [
    "내가 미납한 달은 언제야?",
    "이번 달 총 지출액是多少?",
    "누가 가장 많이 냈어?",
    "내 총 납부액是多少?",
  ];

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

  // Load chat history on mount
  useEffect(() => {
    const saved = localStorage.getItem('chatHistory');
    if (saved) {
      try {
        setChatMessages(JSON.parse(saved));
      } catch (e) {
        console.error('Failed to load chat history:', e);
      }
    }
  }, []);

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
    console.log('[Login] Attempting login with name:', `"${name}"`);
    console.log('[Login] MEMBERS_LIST:', MEMBERS_LIST);
    console.log('[Login] Is in list:', MEMBERS_LIST.includes(name));

    if (MEMBERS_LIST.includes(name)) {
      console.log('[Login] Login successful for:', name);
      setIsLoggedIn(true);
      sessionStorage.setItem('memberName', name);
      setLoginError('');

      const adminStatus = name === '김봉정';
      setIsAdmin(adminStatus);
      console.log('[Login] Admin status:', adminStatus);

      checkLoginNotifications(name);
    } else {
      console.log('[Login] Login failed - not in list');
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

  // Login Overlay (SOL Style)
  if (!isLoggedIn) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-white p-6 relative overflow-hidden">
        <div className="w-full max-w-sm p-8 bg-white rounded-3xl shadow-2xl relative z-10 text-center animate-fade-in-up border border-gray-100">
          <div className="w-20 h-20 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-6">
            <span className="material-icons-round text-4xl text-blue-600">lock_open</span>
          </div>
          <h1 className="text-2xl font-extrabold text-gray-800 mb-2 tracking-tight">사이좋계</h1>
          <p className="text-gray-400 text-xs mb-8">안전한 서비스 이용을 위해 이름을 입력해주세요</p>

          <input
            type="text"
            value={loginName}
            onChange={(e) => setLoginName(e.target.value)}
            placeholder="이름을 입력하세요"
            className="w-full bg-blue-50 border-2 border-transparent focus:border-blue-500 focus:bg-white rounded-2xl px-4 py-4 text-gray-800 text-center mb-3 font-bold text-lg outline-none transition-all placeholder:font-normal placeholder:text-gray-400"
            onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
          />
          {loginError && <p className="text-red-500 text-xs mb-4 font-medium">{loginError}</p>}

          <button
            onClick={handleLogin}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-2xl shadow-lg shadow-blue-500/30 transition-all active:scale-95 text-lg"
          >
            시작하기
          </button>
        </div>
      </div>
    );
  }

  // Navigation Items
  const navItems = [
    { id: 'home', icon: 'home', label: '홈' },
    { id: 'ledger', icon: 'account_balance_wallet', label: '장부' },
    { id: 'stats', icon: 'pie_chart', label: '통계' },
    { id: 'community', icon: 'forum', label: '소통' },
    { id: 'all', icon: 'menu', label: '전체' },
  ];

  // AI Provider State
  const [aiProvider, setAiProvider] = useState<'gemini' | 'perplexity'>('gemini');

  const handleSendMessage = async () => {
    if (!chatInput.trim() || isTyping) return;

    const userMsg: ChatMessage = {
      id: Date.now(),
      role: 'user',
      content: chatInput,
      timestamp: new Date().toLocaleTimeString()
    };

    const updatedMessages = [...chatMessages, userMsg];
    setChatMessages(updatedMessages);
    setChatInput('');
    setIsTyping(true);

    try {
      const summaryContext = getPaymentSummaryForAI(transactions, loginName);

      // AI Placeholder for streaming
      const aiMsgId = Date.now() + 1;
      const initialAiMsg: ChatMessage = {
        id: aiMsgId,
        role: 'assistant',
        content: '',
        timestamp: new Date().toLocaleTimeString()
      };
      setChatMessages(prev => [...prev, initialAiMsg]);

      let fullAnswer = "";
      // Pass full history (excluding the current prompt as it's passed separately in text)
      // Actually, my new streamChatResponse takes history and text.
      const stream = streamChatResponse(chatMessages, chatInput, aiProvider);

      for await (const chunk of stream) {
        fullAnswer += chunk;
        setChatMessages(prev => prev.map(msg =>
          msg.id === aiMsgId ? { ...msg, content: fullAnswer } : msg
        ));
      }

      // After streaming, check for JSON (Transaction Parsing)
      try {
        const potentialJson = fullAnswer.match(/\{[\s\S]*\}/)?.[0];
        if (potentialJson) {
          const parsed = JSON.parse(potentialJson);
          if (parsed.isTransaction) {
            setSuggestedTx(parsed);
          }
        }
      } catch (e) { }

      localStorage.setItem('chatHistory', JSON.stringify([...updatedMessages, {
        id: aiMsgId,
        role: 'assistant',
        content: fullAnswer,
        timestamp: new Date().toLocaleTimeString()
      }]));

    } catch (err: any) {
      console.error(err);
      alert(`에러: ${err.message}`);
    } finally {
      setIsTyping(false);
    }
  };

  const handleQuickPrompt = (prompt: string) => {
    setChatInput(prompt);
    setTimeout(() => {
      handleSendMessage();
    }, 100);
  };

  const handleClearChat = () => {
    setChatMessages([]);
    localStorage.removeItem('chatHistory');
  };

  const handleCopyMessage = (content: string, id: number) => {
    navigator.clipboard.writeText(content);
    setCopiedMessageId(id);
    setTimeout(() => setCopiedMessageId(null), 2000);
  };




  // Login Overlay (SOL Style)

  return (
    <div className="flex justify-center min-h-screen bg-gray-100 font-sans text-gray-900">
      <div className="w-full max-w-md bg-white flex flex-col relative h-screen overflow-hidden shadow-2xl">

        {/* Global Header (SOL Style: Centered Title) */}
        <header className="h-14 bg-white/80 backdrop-blur-md sticky top-0 z-40 flex items-center justify-center shrink-0 border-b border-gray-100/50">
          <div className="absolute left-4 flex items-center gap-2">
            <div onClick={() => setActiveTab('home')} className="w-8 h-8 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 font-bold text-xs ring-2 ring-white shadow-sm cursor-pointer hover:bg-blue-100 transition-colors">
              <span className="material-icons-round text-lg">home</span>
            </div>
          </div>

          <h1 className="text-md font-extrabold text-gray-900 tracking-tight">
            {activeTab === 'home' ? '사이좋계' :
              activeTab === 'ledger' ? '장부 내역' :
                activeTab === 'stats' ? '자산 분석' :
                  activeTab === 'community' ? '공지/영수증 등록' :
                    activeTab === 'admin' ? '관리자 모드' : '전체 메뉴'}
          </h1>

          <div className="absolute right-4 flex items-center gap-1">
            <button onClick={() => setShowNotification(true)} className="p-2 relative rounded-full hover:bg-gray-100 transition-colors">
              <span className="material-icons-round text-gray-700 text-xl">notifications</span>
              {notificationData.unpaid && <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full ring-2 ring-white"></span>}
            </button>
            {isAdmin && (
              <button onClick={() => setActiveTab('admin')} className="p-2 rounded-full hover:bg-gray-100 transition-colors">
                <span className="material-icons-round text-gray-500 text-xl">settings</span>
              </button>
            )}
          </div>
        </header>

        {/* Global Filter Bar - Only for Ledger Tab */}
        {activeTab === 'ledger' && (() => {
          const years = Array.from(new Set(transactions.map(t => '20' + t.date.split('.')[0]))).sort().reverse();
          const months = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
          const isFiltered = filterType !== 'all' || filterYear !== 'all' || filterMonth !== 'all' || filterContent !== 'all';

          return (
            <div className="bg-white border-b border-gray-200 px-3 py-2 z-30 sticky top-14 shadow-sm space-y-2">
              <div className="flex justify-between items-center mb-1">
                <div className="flex items-center gap-1.5">
                  <span className="material-icons-round text-base text-blue-600">filter_list</span>
                  <span className="text-xs font-bold text-gray-800 tracking-tight">상세 필터</span>
                </div>
                {isFiltered && (
                  <button
                    onClick={() => { setFilterYear('all'); setFilterMonth('all'); setFilterContent('all'); setFilterType('all'); }}
                    className="text-[9px] bg-red-100 text-red-600 px-2.5 py-1 rounded-full font-black hover:bg-red-200 transition-colors uppercase tracking-wider"
                  >
                    Reset
                  </button>
                )}
              </div>

              {/* Compact Year & Type Row */}
              <div className="flex flex-col gap-1.5">
                <div className="flex gap-1 overflow-x-auto no-scrollbar pb-1">
                  <button onClick={() => setFilterYear('all')} className={`shrink-0 px-2.5 py-1.5 rounded-lg text-[10px] font-bold border transition-all whitespace-nowrap ${filterYear === 'all' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-500 border-gray-200'}`}>전체</button>
                  {years.map(year => (
                    <button key={year} onClick={() => setFilterYear(year)} className={`shrink-0 px-2.5 py-1.5 rounded-lg text-[10px] font-bold border transition-all whitespace-nowrap ${filterYear === year ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-500 border-gray-200'}`}>{year}년</button>
                  ))}
                </div>

                <div className="flex gap-1 overflow-x-auto no-scrollbar pb-1">
                  <button onClick={() => setFilterMonth('all')} className={`shrink-0 px-2.5 py-1.5 rounded-lg text-[10px] font-bold border transition-all whitespace-nowrap ${filterMonth === 'all' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-500 border-gray-200'}`}>전체</button>
                  {months.map(month => (
                    <button key={month} onClick={() => setFilterMonth(month)} className={`shrink-0 px-2.5 py-1.5 rounded-lg text-[10px] font-bold border transition-all whitespace-nowrap ${filterMonth === month ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-500 border-gray-200'}`}>{month}월</button>
                  ))}
                </div>

                <div className="flex gap-1 overflow-x-auto no-scrollbar pb-1">
                  {['all', 'deposit', 'withdrawal'].map(type => (
                    <button key={type} onClick={() => setFilterType(type as any)} className={`shrink-0 px-3 py-1.5 rounded-lg text-[10px] font-bold border transition-all ${filterType === type ? (type === 'deposit' ? 'bg-emerald-500 text-white border-emerald-500' : type === 'withdrawal' ? 'bg-rose-500 text-white border-rose-500' : 'bg-gray-800 text-white border-gray-800') : 'bg-white text-gray-500 border-gray-200'}`}>
                      {type === 'all' ? '전체유형' : type === 'deposit' ? '입금' : '출금'}
                    </button>
                  ))}
                </div>

                <div className="flex gap-1 overflow-x-auto no-scrollbar pb-1">
                  <button onClick={() => setFilterContent('all')} className={`shrink-0 px-2.5 py-1.5 rounded-lg text-[10px] font-bold border transition-all whitespace-nowrap ${filterContent === 'all' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-gray-500 border-gray-200'}`}>전체멤버</button>
                  {MEMBERS_LIST.map(name => (
                    <button key={name} onClick={() => setFilterContent(name)} className={`shrink-0 px-2.5 py-1.5 rounded-lg text-[10px] font-bold border transition-all whitespace-nowrap ${filterContent === name ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-gray-500 border-gray-200'}`}>{name}</button>
                  ))}
                </div>
              </div>
            </div>
          );
        })()}

        {/* Main Content Area */}
        <div className="flex-1 overflow-y-auto no-scrollbar pb-24">
          {activeTab === 'home' && (
            <HomeGrid
              onNavigate={(tab) => setActiveTab(tab)}
              isAdmin={isAdmin}
              transactions={transactions}
              loginName={loginName}
            />
          )}
          {activeTab === 'ledger' && (
            <Dashboard
              transactions={transactions}
              totalBalance={totalBalance}
              currentUser={sessionStorage.getItem('memberName')}
              onEditTransaction={handleEditTransaction}
              filterYear={filterYear}
              filterMonth={filterMonth}
              filterContent={filterContent}
              filterType={filterType}
              setFilterYear={setFilterYear}
              setFilterMonth={setFilterMonth}
              setFilterContent={setFilterContent}
              setFilterType={setFilterType}
            />
          )}
          {activeTab === 'stats' && <Statistics transactions={transactions} />}
          {activeTab === 'community' && <Community />}
          {activeTab === 'admin' && isAdmin && <AdminPanel onUpdateData={handleUpdateData} />}
          {activeTab === 'all' && (
            <div className="p-6">
              <h2 className="text-lg font-bold mb-4">전체 메뉴</h2>
              <div className="bg-white rounded-2xl p-4 shadow-sm space-y-2">
                <button onClick={() => setActiveTab('stats')} className="w-full text-left p-3 hover:bg-gray-50 rounded-xl flex items-center gap-3">
                  <span className="material-icons-round text-blue-500">pie_chart</span>
                  <span className="font-bold">통계 분석</span>
                </button>
                {isAdmin && (
                  <button onClick={() => setActiveTab('admin')} className="w-full text-left p-3 hover:bg-gray-50 rounded-xl flex items-center gap-3">
                    <span className="material-icons-round text-gray-500">admin_panel_settings</span>
                    <span className="font-bold">관리자 패널</span>
                  </button>
                )}
                <button onClick={handleLogout} className="w-full text-left p-3 hover:bg-gray-50 rounded-xl flex items-center gap-3 text-red-500">
                  <span className="material-icons-round">logout</span>
                  <span className="font-bold">로그아웃</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Notification Modal */}
        {showNotification && (
          <div className="absolute inset-0 z-[60] flex items-center justify-center p-6 bg-black/40 backdrop-blur-sm animate-fade-in">
            <div className="w-full bg-white rounded-3xl shadow-2xl overflow-hidden animate-scale-in">
              <div className="bg-gray-50 p-4 flex items-center gap-2 border-b border-gray-100">
                <h2 className="font-bold text-gray-800 ml-1">알림센터</h2>
                <button onClick={() => setShowNotification(false)} className="ml-auto w-11 h-11 flex items-center justify-center rounded-xl bg-gray-200 hover:bg-gray-300 active:bg-gray-400 transition-all">
                  <span className="material-icons-round text-gray-700 text-2xl">close</span>
                </button>
              </div>

              <div className="p-5 space-y-5">
                {/* Unpaid Section */}
                {notificationData.unpaid && (
                  <div className="bg-red-50 border border-red-100 rounded-2xl p-4">
                    <div className="flex items-center gap-2 mb-2 text-red-600">
                      <span className="material-icons-round text-lg">error_outline</span>
                      <span className="text-xs font-bold uppercase tracking-wider">납부 필요</span>
                    </div>
                    <p className="text-gray-700 text-sm leading-relaxed mb-2">
                      <span className="font-bold">{notificationData.unpaid.labels}</span> 회비가 미납되었습니다.
                    </p>
                    <p className="text-right text-xl font-extrabold text-red-600">
                      ₩{new Intl.NumberFormat('ko-KR').format(notificationData.unpaid.shortage)}
                    </p>
                  </div>
                )}

                {/* Notice Section */}
                {notificationData.notice && (
                  <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4">
                    <div className="flex items-center gap-2 mb-2 text-blue-600">
                      <span className="material-icons-round text-lg">campaign</span>
                      <span className="text-xs font-bold uppercase tracking-wider">공지사항</span>
                    </div>
                    <p className="text-gray-700 text-sm leading-relaxed whitespace-pre-wrap">
                      {notificationData.notice.content}
                    </p>
                    <p className="text-right text-[10px] text-gray-400 mt-2">
                      {notificationData.notice.date} · {notificationData.notice.user}
                    </p>
                  </div>
                )}
              </div>

              <div className="p-4 bg-gray-50 border-t border-gray-100">
                <button
                  onClick={() => setShowNotification(false)}
                  className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl active:scale-95 transition-transform shadow-lg shadow-blue-500/20"
                >
                  확인했습니다
                </button>
              </div>
            </div>
          </div>
        )}

        {/* AI Chat Modal */}
        {showChat && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
            <div className="w-full max-w-md h-[80vh] bg-white rounded-3xl shadow-2xl flex flex-col animate-scale-in overflow-hidden">
              <header className="h-14 bg-gemini-gradient flex items-center justify-between px-4 shrink-0 text-white">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center overflow-hidden border border-white/30">
                    <img src="/dad_dancing.png" alt="AI" className="w-full h-full object-cover" />
                  </div>
                  <span className="font-bold">사이좋계 AI 비서</span>
                  <div className="flex bg-white/20 p-0.5 rounded-lg ml-2">
                    <button
                      onClick={() => setAiProvider('gemini')}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-all ${aiProvider === 'gemini' ? 'bg-white text-blue-600 shadow-sm' : 'text-white/70 hover:text-white'}`}
                    >
                      Gemini
                    </button>
                    <button
                      onClick={() => setAiProvider('perplexity')}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-all ${aiProvider === 'perplexity' ? 'bg-white text-purple-600 shadow-sm' : 'text-white/70 hover:text-white'}`}
                    >
                      PPLX
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleClearChat}
                    className="w-11 h-11 flex items-center justify-center rounded-xl hover:bg-white/20 transition-colors"
                    title="대화 지우기"
                  >
                    <span className="material-icons-round text-xl">delete_outline</span>
                  </button>
                  <button onClick={() => setShowChat(false)} className="w-14 h-11 flex items-center justify-center rounded-xl bg-red-500 hover:bg-red-600 active:bg-red-700 transition-all shadow-lg">
                    <span className="material-icons-round text-2xl">close</span>
                  </button>
                </div>
              </header>

              <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50 flex flex-col no-scrollbar">
                {chatMessages.length === 0 && (
                  <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 mt-4 text-center">
                    <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-4">
                      <span className="material-icons-round text-white text-2xl">psychology</span>
                    </div>
                    <p className="text-sm text-gray-700 leading-relaxed mb-4">
                      안녕하세요, <span className="font-bold text-blue-600">{loginName}</span>님!<br />
                      계무 업무를 도와드리는 AI 비서입니다.
                    </p>

                    {/* Quick Prompts */}
                    <div className="mt-4 space-y-2">
                      <p className="text-xs text-gray-500 font-medium mb-2">빠른 질문</p>
                      {quickPrompts.map((prompt, idx) => (
                        <button
                          key={idx}
                          onClick={() => handleQuickPrompt(prompt)}
                          className="w-full text-left px-3 py-2 bg-gray-50 hover:bg-blue-50 rounded-xl text-sm text-gray-700 hover:text-blue-700 transition-colors flex items-center gap-2"
                        >
                          <span className="material-icons-round text-base text-gray-400">flash_on</span>
                          <span>{prompt}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {chatMessages.map(msg => (
                  <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[80%] group relative`}>
                      <div className={`px-4 py-3 rounded-2xl text-sm shadow-sm ${msg.role === 'user'
                        ? 'bg-blue-600 text-white rounded-tr-none'
                        : 'bg-white text-gray-800 rounded-tl-none border border-gray-100'}`}>
                        {msg.content}
                      </div>
                      <div className={`flex items-center gap-1 mt-1 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <span className="text-[10px] text-gray-400">{msg.timestamp}</span>
                        {msg.role === 'assistant' && (
                          <button
                            onClick={() => handleCopyMessage(msg.content, msg.id)}
                            className="opacity-0 group-hover:opacity-100 transition-opacity p-1"
                          >
                            <span className="material-icons-round text-xs text-gray-400">
                              {copiedMessageId === msg.id ? 'check' : 'content_copy'}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                {isTyping && (
                  <div className="flex justify-start">
                    <div className="bg-white px-4 py-3 rounded-2xl rounded-tl-none border border-gray-100 flex items-center gap-1 shadow-sm">
                      <div className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce"></div>
                      <div className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce [animation-delay:0.2s]"></div>
                      <div className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce [animation-delay:0.4s]"></div>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 bg-white border-t border-gray-100 flex gap-2 items-center shrink-0">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                  placeholder="질문을 입력하세요..."
                  className="flex-1 bg-gray-50 border-none rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  disabled={isTyping}
                />
                <button
                  onClick={handleSendMessage}
                  disabled={isTyping || !chatInput.trim()}
                  className="w-12 h-12 bg-blue-600 text-white rounded-xl flex items-center justify-center shadow-lg shadow-blue-200 disabled:opacity-50 transition-all active:scale-95"
                >
                  <span className="material-icons-round">send</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* AI Transaction Confirmation Modal */}
        {suggestedTx && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm animate-fade-in">
            <div className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl animate-scale-in">
              <div className="text-center mb-6">
                <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="material-icons-round text-3xl">add_card</span>
                </div>
                <h3 className="text-xl font-bold text-gray-800">자동 등록 감지</h3>
                <p className="text-sm text-gray-500 mt-1">
                  AI가 입출금 내역을 분석했습니다.<br />
                  <span className="text-red-500 font-bold">관리자 인증</span> 후 등록됩니다.
                </p>
              </div>

              <div className="bg-gray-50 p-4 rounded-xl space-y-3 mb-6 border border-gray-100">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">날짜</span>
                  <span className="font-bold text-gray-800">{suggestedTx.date}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">내용</span>
                  <span className="font-bold text-gray-800">{mapContent(suggestedTx.content)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">금액</span>
                  <span className={`font-bold ${suggestedTx.type === 'deposit' ? 'text-blue-600' : 'text-red-500'}`}>
                    {suggestedTx.type === 'deposit' ? '+' : '-'} {new Intl.NumberFormat('ko-KR').format(suggestedTx.amount)}원
                  </span>
                </div>
              </div>

              <div className="mb-6">
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  placeholder="관리자 패스코드 4자리"
                  className="w-full bg-gray-100 border border-gray-200 rounded-xl px-4 py-3 text-center text-lg font-bold outline-none focus:bg-white focus:border-blue-500 transition-all tracking-widest"
                  id="ai-auth-password"
                />
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setSuggestedTx(null)}
                  className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold rounded-xl transition-colors"
                >
                  취소
                </button>
                <button
                  onClick={async () => {
                    const pwInput = document.getElementById('ai-auth-password') as HTMLInputElement;
                    const password = pwInput.value;

                    if (!password) {
                      alert("비밀번호를 입력해주세요.");
                      return;
                    }

                    try {
                      const res = await fetch('/api/auth', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ password })
                      });
                      const result = await res.json();

                      if (result.success) {
                        handleConfirmTransaction();
                      } else {
                        alert("비밀번호가 일치하지 않습니다.");
                        pwInput.value = '';
                      }
                    } catch (e) {
                      alert("인증 오류가 발생했습니다.");
                    }
                  }}
                  className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-lg shadow-blue-500/30 transition-all active:scale-95"
                >
                  인증 및 등록
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Floating AI Assistant Button */}
        {!showChat && (
          <button
            onClick={() => setShowChat(true)}
            className="absolute bottom-28 right-6 z-40 w-16 h-16 rounded-full shadow-xl shadow-purple-500/40 flex items-center justify-center animate-bounce transition-all active:scale-90 overflow-hidden border-2 border-white/20 bg-white"
          >
            <img src="/dad_dancing.png" alt="AI 비서" className="w-full h-full object-cover" />
          </button>
        )}

        {/* Fixed Bottom Navigation (iOS Style) */}
        <div className="fixed bottom-0 left-0 right-0 z-50 safe-area-inset-bottom">
          <div className="bg-white/80 backdrop-blur-xl border-t border-white/20 px-4 py-2 pb-safe flex justify-between items-center h-[70px] shadow-[0_-4px_20px_rgba(0,0,0,0.08)]">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id as any)}
                className={`flex-1 flex flex-col items-center justify-center gap-1 h-full transition-all duration-300 relative group ${activeTab === item.id ? 'text-blue-600' : 'text-gray-400'}`}
              >
                <div className="relative p-1 transition-all duration-300 flex items-center justify-center">
                  <span className={`material-icons-round text-[26px] ${activeTab === item.id ? '-translate-y-0.5 scale-110' : 'translate-y-0 text-gray-400'} transition-all duration-300`}>{item.icon}</span>
                  {activeTab === item.id && (
                    <div className="absolute -inset-1 bg-blue-50 rounded-full -z-10 animate-pulse-soft opacity-50"></div>
                  )}
                </div>
                <span className={`text-[9px] font-extrabold ${activeTab === item.id ? 'text-blue-600' : 'text-gray-400 opacity-60'}`}>{item.label}</span>
              </button>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}