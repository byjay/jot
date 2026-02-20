// Build Version: 2026.02.13.0412
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { INITIAL_DATA } from './constants';
import { Transaction, Notice, Receipt, ChatMessage, Event } from './types';
import { processExcelData, mapContent } from './services/dataService';
import { MEMBERS_LIST, calculateUnpaidStatus, getPaymentSummaryForAI, NICKNAME_MAP } from './services/analysisService';
import { streamChatResponse, analyzeReceiptWithAI } from './services/aiService';
import { getLedger, saveLedger, getNotices, getEvents, saveEvents } from './services/storage';
import { loadChatHistory, saveChatHistory, clearChatHistory } from './services/chatStorage';
import Dashboard from './components/Dashboard';
import Statistics from './components/Statistics';
import Community from './components/Community';
import AdminPanel from './components/AdminPanel';
import HomeGrid from './components/HomeGrid';
import ClaimModal from './components/ClaimModal';
import UsageGuide from './components/UsageGuide';
import CalendarView from './components/CalendarView';
import AdminChatLogs from './components/AdminChatLogs';

// Build Version: 2026.02.13.1105
const BUILD_VERSION = '2026.02.13.1105';

const WeatherInline = ({ city }: { city: string }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/weather?city=${encodeURIComponent(city)}`)
      .then(res => res.json())
      .then(d => {
        setData(d);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [city]);

  if (loading) return <div className="text-xs text-gray-400 p-2 animate-pulse">날씨 물어보는 중...</div>;
  if (!data || data.error) return null;

  return (
    <div className="my-2 p-3 bg-blue-50/50 border border-blue-100 rounded-xl flex items-center gap-3">
      <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
        <span className="material-icons-round text-blue-600">
          {data.weather.includes('맑음') ? 'wb_sunny' :
            data.weather.includes('비') ? 'umbrella' :
              data.weather.includes('눈') ? 'ac_unit' : 'cloud'}
        </span>
      </div>
      <div>
        <p className="text-xs font-bold text-gray-800">{data.location} 날씨</p>
        <p className="text-[10px] text-gray-500">{data.fullText}</p>
      </div>
    </div>
  );
};

export default function App() {
  // Version Check & Cache Bust on Mount
  useEffect(() => {
    const storedVersion = localStorage.getItem('app_build_version');
    if (storedVersion !== BUILD_VERSION) {
      console.log('[App] Version mismatch, clearing cache...');
      localStorage.setItem('app_build_version', BUILD_VERSION);
      // Force reload once to ensure fresh assets
      if (!sessionStorage.getItem('reloaded_once')) {
        sessionStorage.setItem('reloaded_once', 'true');
        window.location.reload();
      }
    }
  }, []);

  // Navigation State
  const [activeTab, setActiveTab] = useState<'home' | 'ledger' | 'stats' | 'community' | 'admin' | 'all'>('home');

  // Data State
  const [transactions, setTransactions] = useState<Transaction[]>(INITIAL_DATA);
  const [totalBalance, setTotalBalance] = useState<number>(0);

  // Sync transactions with localStorage when updated
  useEffect(() => {
    const savedTransactions = getLedger();
    // 저장된 데이터가 현재 데이터보다 많으면 저장된 것 사용
    if (savedTransactions.length > transactions.length) {
      setTransactions(savedTransactions);
    } else if (savedTransactions.length < transactions.length) {
      // 현재 데이터가 더 많으면 저장
      saveLedger(transactions);
    }
  }, [transactions]);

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
    notices?: Notice[],
    events?: Event[]
  }>({});

  // Admin State
  const [isAdmin, setIsAdmin] = useState(false);

  // Chat State
  const [showChat, setShowChat] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [copiedMessageId, setCopiedMessageId] = useState<number | null>(null);
  const [aiProvider, setAiProvider] = useState<'perplexity' | 'groq'>('groq');

  // Input Focus Refs
  const chatInputRef = useRef<HTMLInputElement>(null);

  // Auto-focus logic for chat
  useEffect(() => {
    if (showChat) {
      setTimeout(() => chatInputRef.current?.focus(), 100);
    }
  }, [showChat]);

  useEffect(() => {
    if (!isTyping && showChat) {
      chatInputRef.current?.focus();
    }
  }, [isTyping, showChat]);

  // Claim State
  const [showClaimModal, setShowClaimModal] = useState(false);

  // Admin Auth State for ledger edits
  const [showAdminAuth, setShowAdminAuth] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [adminAuthError, setAdminAuthError] = useState('');
  
  // Admin Chat Logs Modal
  const [showAdminChatLogs, setShowAdminChatLogs] = useState(false);
 
  // Auto-scroll ref
  const chatEndRef = useRef<HTMLDivElement>(null);

  // AI Transaction Suggestion State
  const [suggestedTx, setSuggestedTx] = useState<any | null>(null);

  // HomeGrid Modal State (Lifted for Back Button Handling)
  const [showCalendar, setShowCalendar] = useState(false);

  // Logging Helper
  const logActivity = async (action: string, metadata?: any) => {
    try {
      await fetch('/api/logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user: loginName || 'Guest',
          action,
          metadata: { ...metadata, tab: activeTab, timestamp: new Date().toISOString() }
        })
      });
    } catch (e) {
      console.error("Logging failed:", e);
    }
  };

  // Sync Log with Tab Change
  useEffect(() => {
    if (isLoggedIn) {
      logActivity('TAB_CHANGE', { to: activeTab });
    }
  }, [activeTab, isLoggedIn]);
  const [showSettlement, setShowSettlement] = useState(false);
  const [showUsage, setShowUsage] = useState(false);

  // Back Button Handling State
  const [showExitToast, setShowExitToast] = useState(false);
  const lastBackPress = useRef(0);

  // Back Button Logic
  useEffect(() => {
    // Push initial state to trap back button
    window.history.pushState(null, '', window.location.href);

    const handlePopState = (e: PopStateEvent) => {
      // Priority 1: Close Modals
      if (showChat) { setShowChat(false); window.history.pushState(null, '', window.location.href); return; }
      if (showNotification) { setShowNotification(false); window.history.pushState(null, '', window.location.href); return; }
      if (showClaimModal) { setShowClaimModal(false); window.history.pushState(null, '', window.location.href); return; }
      if (showAdminAuth) { setShowAdminAuth(false); window.history.pushState(null, '', window.location.href); return; }
      if (showYearDropdown) { setShowYearDropdown(false); window.history.pushState(null, '', window.location.href); return; }

      // HomeGrid Modals
      if (showCalendar) { setShowCalendar(false); window.history.pushState(null, '', window.location.href); return; }
      if (showSettlement) { setShowSettlement(false); window.history.pushState(null, '', window.location.href); return; }

      // Priority 2: Navigation to Home
      if (activeTab !== 'home') {
        setActiveTab('home');
        window.history.pushState(null, '', window.location.href);
        return;
      }

      // Priority 3: Exit App (Double Press)
      const now = Date.now();
      if (now - lastBackPress.current < 2000) {
        // Allow exit (browser back)
      } else {
        lastBackPress.current = now;
        setShowExitToast(true);
        setTimeout(() => setShowExitToast(false), 2000);
        window.history.pushState(null, '', window.location.href);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [
    showChat, showNotification, showClaimModal, showAdminAuth, showYearDropdown,
    showCalendar, showSettlement, activeTab
  ]);

  // Event State
  const [events, setEvents] = useState<Event[]>([]);

  const fetchEvents = async () => {
    try {
      const res = await fetch('/api/events');
      if (res.ok) {
        const data = await res.json();
        setEvents(data);
      }
    } catch (e) { console.error(e); }
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  const handleRegisterEvent = async (date: string, title: string) => {
    try {
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user: loginName || '익명',
          date,
          title
        })
      });

      if (res.ok) {
        alert(`${date} ${title} 일정이 등록되었습니다.`);
        fetchEvents();
        setShowChat(false);
      } else {
        alert("일정 등록에 실패했습니다.");
      }
    } catch (e) {
      alert("일정 등록 오류가 발생했습니다.");
    }
  };

  // Notice State (API Backed)
  const [notices, setNotices] = useState<Notice[]>([]);

  const fetchNotices = async () => {
    try {
      const res = await fetch('/api/notices');
      if (res.ok) {
        const data = await res.json();
        setNotices(data);
      }
    } catch (e) {
      console.error("Failed to fetch notices", e);
    }
  };

  useEffect(() => {
    fetchNotices();
  }, []);

  // Delete notice handler
  const handleDeleteNotice = async (id: number) => {
    if (!adminPassword && !showAdminAuth) {
      setShowAdminAuth(true);
      return;
    }

    if (window.confirm('이 게시물을 삭제하시겠습니까?')) {
      try {
        const response = await fetch(`/api/notices?id=${id}`, {
          method: 'DELETE'
        });
        if (response.ok) {
          fetchNotices();
        }
      } catch (err) {
        console.error('Failed to delete notice:', err);
      }
    }
  };

  // Delete vote handler
  const handleDeleteVote = async (id: number) => {
    if (!adminPassword && !showAdminAuth) {
      setShowAdminAuth(true);
      return;
    }

    if (window.confirm('이 투표를 삭제하시겠습니까?')) {
      try {
        const response = await fetch(`/api/votes?id=${id}&admin=true`, {
          method: 'DELETE'
        });
        if (response.ok) {
          window.location.reload();
        }
      } catch (err) {
        console.error('Failed to delete vote:', err);
      }
    }
  };

  const handleDeleteAllNotices = async () => {
    if (!adminPassword && !showAdminAuth) {
      setShowAdminAuth(true);
      return;
    }

    if (window.confirm('모든 공지사항을 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.')) {
      try {
        const response = await fetch(`/api/notices?all=true`, {
          method: 'DELETE'
        });
        if (response.ok) {
          fetchNotices();
        }
      } catch (err) {
        console.error('Failed to delete all notices:', err);
      }
    }
  };

  // Simple Markdown Renderer
  const renderMarkdown = (text: string) => {
    // Remove [ADMIN_AUTH_REQUIRED] tag from display
    let clean = text.replace(/\[ADMIN_AUTH_REQUIRED\]/g, '').trim();

    // Split by lines
    const lines = clean.split('\n');
    const elements: React.ReactNode[] = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];

      // Detect markdown table
      if (line.includes('|') && i + 1 < lines.length && lines[i + 1]?.match(/^[\|\s\-:]+$/)) {
        // Parse table
        const tableLines: string[] = [];
        while (i < lines.length && lines[i].includes('|')) {
          tableLines.push(lines[i]);
          i++;
        }
        const parseRow = (row: string) => row.split('|').map(c => c.trim()).filter(c => c.length > 0);
        const headers = parseRow(tableLines[0]);
        const dataRows = tableLines.slice(2).map(parseRow);

        elements.push(
          <div key={`table-${i}`} className="overflow-x-auto my-2">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-blue-50">
                  {headers.map((h, hi) => (
                    <th key={hi} className="border border-gray-200 px-2 py-1.5 font-bold text-gray-700 text-left">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {dataRows.map((row, ri) => (
                  <tr key={ri} className={ri % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                    {row.map((cell, ci) => (
                      <td key={ci} className="border border-gray-200 px-2 py-1 text-gray-600">{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        continue;
      }

      // Bold text: **text**
      const formatLine = (l: string) => {
        const parts = l.split(/(\*\*[^*]+\*\*)/g);
        return parts.map((part, pi) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return <strong key={pi} className="font-bold">{part.slice(2, -2)}</strong>;
          }
          return part;
        });
      };

      // Confirm Event Button: [[CONFIRM_EVENT|YYYY.MM.DD|Title]]
      if (line.includes('[[CONFIRM_EVENT')) {
        const parts = line.split('|');
        if (parts.length >= 3) {
          const date = parts[1].trim();
          const title = parts[2].replace(']]', '').trim();
          elements.push(
            <div key={`event-btn-${i}`} className="my-2">
              <p className="text-sm font-bold text-gray-800 mb-1">📅 일정 등록: {date}</p>
              <p className="text-xs text-gray-600 mb-2">{title}</p>
              <button
                onClick={() => handleRegisterEvent(date, title)}
                className="w-full bg-pink-500 hover:bg-pink-600 text-white font-bold py-2 px-4 rounded-xl transition-colors shadow-md active:scale-95"
              >
                일정 추가하기
              </button>
            </div>
          );
        }
        i++;
        continue;
      }

      // Weather Search Tag: [[WEATHER_SEARCH|City]]
      if (line.includes('[[WEATHER_SEARCH|')) {
        const parts = line.split('|');
        const city = parts[1].replace(']]', '').trim();
        elements.push(<WeatherInline key={`weather-${i}`} city={city} />);
        i++;
        continue;
      }

      // Ledger Link Button
      if (line.includes('[[GO_TO_LEDGER]]')) {
        const parts = line.split('[[GO_TO_LEDGER]]');
        elements.push(
          <div key={`ledger-link-${i}`}>
            {parts[0] && formatLine(parts[0])}
            <button
              onClick={() => { setShowChat(false); setActiveTab('ledger'); }}
              className="inline-flex items-center gap-1 bg-blue-50 text-blue-600 px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-blue-100 transition-colors my-1 border border-blue-100"
            >
              <span className="material-icons-round text-sm">list_alt</span>
              전체 미납금 장부 보기
            </button>
            {parts[1] && formatLine(parts[1])}
          </div>
        );
        i++;
        continue;
      }

      // List items
      if (line.match(/^\s*[-•]\s/)) {
        elements.push(<div key={`li-${i}`} className="flex gap-1 ml-1"><span className="text-gray-400">•</span><span>{formatLine(line.replace(/^\s*[-•]\s/, ''))}</span></div>);
      } else if (line.match(/^\d+\.\s/)) {
        const num = line.match(/^(\d+)\.\s/);
        elements.push(<div key={`ol-${i}`} className="flex gap-1 ml-1"><span className="text-gray-400 font-bold">{num?.[1]}.</span><span>{formatLine(line.replace(/^\d+\.\s/, ''))}</span></div>);
      } else if (line.trim() === '') {
        elements.push(<div key={`br-${i}`} className="h-1" />);
      } else {
        elements.push(<div key={`p-${i}`}>{formatLine(line)}</div>);
      }
      i++;
    }
    return <>{elements}</>;
  };

  // Auto-scroll logic
  useEffect(() => {
    if (showChat) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, isTyping, showChat]);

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
    "미납 현황",
    "잔액 조회",
    "지출 내역",
    "회비 납부 현황",
  ];

  // Initialize Data
  useEffect(() => {
    // 1. Session Check
    const savedUser = sessionStorage.getItem('memberName');
    if (savedUser && MEMBERS_LIST.includes(savedUser)) {
      setIsLoggedIn(true);
      setLoginName(savedUser);
      setIsAdmin(savedUser === '김봉정');

      // 2. Load User's Chat History
      const userChatHistory = loadChatHistory(savedUser);
      setChatMessages(userChatHistory);
    }

    // 3. Load Data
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

  // Only show greeting if no history exists
  useEffect(() => {
    if (showChat && chatMessages.length === 0) {
      const displayName = NICKNAME_MAP[loginName] || (loginName && loginName.length >= 2
        ? (loginName.length > 2 ? loginName.slice(1) + '이' : loginName)
        : loginName || '친구');

      setChatMessages([{
        id: Date.now(),
        role: 'assistant',
        content: `${displayName} 왔나?\n좋계총무 봉정 아바타 봉구다`,
        timestamp: new Date().toLocaleTimeString()
      }]);
    }
  }, [showChat, loginName, chatMessages.length]);

  const checkLoginNotifications = (name: string) => {
    const unpaidList = calculateUnpaidStatus(transactions);
    const myUnpaid = unpaidList.find(u => u.name === name);

    // Get Recent Notices & Events
    const recentNotices = notices.slice(0, 3);
    if ((myUnpaid && myUnpaid.shortage > 0) || recentNotices.length > 0) {
      setNotificationData({
        unpaid: myUnpaid,
        notices: recentNotices,
        events: []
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
    
    // 현재 사용자의 채팅 내용 삭제
    if (loginName) {
      clearChatHistory(loginName);
    }
    
    setLoginName('');
    setChatMessages([]);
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

      // 기존 데이터 보존하면서 병합
      const existingIds = new Set(transactions.map(t => t.id));

      // 1) 기존 데이터 중 새로운 데이터로 업데이트해야 할 것들 (동일 ID)
      const updatedExisting = transactions.map(t => {
        const newTx = newTransactions.find(n => n.id === t.id);
        return newTx || t;
      });

      // 2) 새로운 데이터만 (기존에 없는 ID)
      const uniqueNewTxs = newTransactions.filter(t => !existingIds.has(t.id));

      // 3) 병합 후 정렬
      const merged = [...updatedExisting, ...uniqueNewTxs].sort((a, b) => b.id - a.id);

      setTransactions(merged);
      await saveLedger(merged);

      // 최신 거래 날짜 및 시간 표시
      const latestTx = merged[0];
      const now = new Date();
      const updateTime = now.toISOString().replace('T', ' ').substring(0, 19);

      alert(`데이터가 ${merged.length}건으로 업데이트 되었습니다.\n\n최종 입금 내역 업데이트 기준일: ${latestTx?.date || 'N/A'}\n시스템 업데이트 시간: ${updateTime}`);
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
    { id: 'chat', icon: 'smart_toy', label: '봉구와대화', image: '/dad_dancing.png' },
    { id: 'community', icon: 'forum', label: '소통' },
    { id: 'all', icon: 'menu', label: '전체' },
  ];

  const handleSendMessage = async (directText?: string) => {
    const text = directText || chatInput;
    if (!text.trim() || isTyping) return;

    const userMsg: ChatMessage = {
      id: Date.now(),
      role: 'user',
      content: text.trim(),
      timestamp: new Date().toLocaleTimeString()
    };

    const updatedMessages = [...chatMessages, userMsg];
    setChatMessages(prev => [...prev, userMsg]);
    setChatInput('');
    setIsTyping(true);

    try {
      const summaryContext = getPaymentSummaryForAI(transactions, loginName);

      const aiMsgId = Date.now() + 1;
      const initialAiMsg: ChatMessage = {
        id: aiMsgId,
        role: 'assistant',
        content: '',
        timestamp: new Date().toLocaleTimeString()
      };
      setChatMessages(prev => [...prev, initialAiMsg]);

      // Filter out initial greeting (Assistant) if it's the first message, to ensure History starts with User
      // Re-read chatMessages after adding initialAiMsg to get complete history
      const validHistory = [...chatMessages].filter((msg, index) => !(index === 0 && msg.role === 'assistant'));

      let currentProvider = aiProvider;
      let stream;

      try {
        stream = streamChatResponse(validHistory, text.trim(), currentProvider, summaryContext, loginName || 'Guest');

        let fullAnswer = "";
        for await (const chunk of stream) {
          fullAnswer += chunk;
          setChatMessages(prev => prev.map(msg =>
            msg.id === aiMsgId ? { ...msg, content: fullAnswer } : msg
          ));
        }

        finishResponse(fullAnswer, aiMsgId, updatedMessages);
      } catch (err: any) {
        // Fallback Logic: If Perplexity fails, try Groq
        if (currentProvider === 'perplexity') {
          console.warn("Perplexity failed, falling back to Groq...", err);
          setChatMessages(prev => prev.map(msg =>
            msg.id === aiMsgId ? { ...msg, content: "⚠️ 아이구~ 퍼플렉시티 서버가 좀 바쁜가 본데이! Groq 라마 엔진으로 바로 전환하겠수다! 잠시만 기다려바예~" } : msg
          ));

          try {
            const fallbackStream = streamChatResponse(validHistory, text.trim(), 'groq', summaryContext, loginName || 'Guest');
            let fallbackAnswer = "";
            for await (const chunk of fallbackStream) {
              fallbackAnswer += chunk;
              setChatMessages(prev => prev.map(msg =>
                msg.id === aiMsgId ? { ...msg, content: fallbackAnswer } : msg
              ));
            }
            finishResponse(fallbackAnswer, aiMsgId, updatedMessages);
          } catch (fallbackErr: any) {
            handleChatError(fallbackErr, aiMsgId);
          }
        } else {
          handleChatError(err, aiMsgId);
        }
      }

    } catch (err: any) {
      console.error(err);
      alert(`에러: ${err.message}`);
    } finally {
      setIsTyping(false);
    }
  };

  const finishResponse = (fullAnswer: string, aiMsgId: number, updatedMessages: ChatMessage[]) => {
    try {
      const potentialJson = fullAnswer.match(/\{[\s\S]*\}/)?.[0];
      if (potentialJson) {
        const parsed = JSON.parse(potentialJson);
        if (parsed.isTransaction) {
          setSuggestedTx(parsed);
        }
      }
    } catch (e) { }

    const finalMessages = [...updatedMessages, {
      id: aiMsgId,
      role: 'assistant',
      content: fullAnswer,
      timestamp: new Date().toLocaleTimeString()
    }];
    
    // 사용자별 채팅 저장
    if (loginName) {
      saveChatHistory(loginName, finalMessages);
    }
    
    if (fullAnswer.includes('[ADMIN_AUTH_REQUIRED]')) {
      setShowAdminAuth(true);
    }
  };

  const handleChatError = (err: any, aiMsgId: number) => {
    console.error(err);

    // 에러 원인 분석
    let errorMessage = "알 수 없는 오류가 발생했습니다.";
    const errorType = err?.message || err?.toString() || '';

    if (errorType.includes('rate limit') || errorType.includes('429')) {
      errorMessage = "⏱️ API 요청이 너무 많습니다. 잠시 후 다시 시도해주세요.";
    } else if (errorType.includes('network') || errorType.includes('fetch')) {
      errorMessage = "🌐 네트워크 연결 오류가 발생했습니다. 인터넷 연결을 확인해주세요.";
    } else if (errorType.includes('timeout') || errorType.includes('timed out')) {
      errorMessage = "⏰ 응답 시간이 초과되었습니다. 다시 시도해주세요.";
    } else if (errorType.includes('unauthorized') || errorType.includes('401')) {
      errorMessage = "🔐 인증 오류가 발생했습니다. 관리자에게 문의해주세요.";
    } else if (errorType.includes('server error') || errorType.includes('500')) {
      errorMessage = "🔴 서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.";
    }

    // 사용자에게 명확한 에러 메시지 표시
    setChatMessages(prev => prev.map(msg =>
      msg.id === aiMsgId ? { ...msg, content: errorMessage } : msg
    ));

    // 에러 로깅
    console.error('[채팅 에러]', {
      message: errorMessage,
      originalError: errorType,
      timestamp: new Date().toISOString()
    });
  };

  const handleQuickPrompt = (prompt: string) => {
    handleSendMessage(prompt);
  };

  const handleClearChat = () => {
    setChatMessages([]);
    
    // 현재 사용자의 채팅만 삭제
    if (loginName) {
      clearChatHistory(loginName);
    }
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
          <div className="absolute left-4 flex items-center gap-1">
            {/* Logo - 클릭 시 홈으로 이동 */}
            <button
              onClick={() => setActiveTab('home')}
              className="h-8 w-auto transition-transform active:scale-95"
              title="홈으로"
            >
              <img src="/logo.png" alt="사이좋계" className="h-full w-auto object-contain" />
            </button>
          </div>

          <div className="flex items-center gap-3 premium-glass-pill py-1.5 px-4 shadow-lg shadow-indigo-100/50">
            <span className="material-icons-round text-indigo-600 text-lg premium-3d-text">
              {activeTab === 'home' ? 'home' :
                activeTab === 'ledger' ? 'account_balance_wallet' :
                  activeTab === 'stats' ? 'pie_chart' :
                    activeTab === 'community' ? 'forum' :
                      activeTab === 'admin' ? 'settings' : 'apps'}
            </span>
            <h1 className="text-sm font-black text-gray-900 tracking-tighter premium-glass-text">
              {activeTab === 'home' ? '사이좋계' :
                activeTab === 'ledger' ? '장부내역' :
                  activeTab === 'stats' ? '자산분석' :
                    activeTab === 'community' ? '공지/영수증' :
                      activeTab === 'admin' ? '관리자' : '전체메뉴'}
            </h1>
          </div>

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
              onShowClaims={() => setShowClaimModal(true)}
              isAdmin={isAdmin}
              transactions={transactions}
              loginName={loginName}
              onStartAI={(msg) => {
                setShowChat(true);
                handleSendMessage(msg);
              }}
              events={events}
              showCalendar={showCalendar}
              setShowCalendar={setShowCalendar}
              showSettlement={showSettlement}
              setShowSettlement={setShowSettlement}
              showUsage={showUsage}
              setShowUsage={setShowUsage}
              notices={notices}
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
          {activeTab === 'community' && <Community notices={notices} onRefreshNotices={fetchNotices} onDeleteAllNotices={handleDeleteAllNotices} />}
          {activeTab === 'admin' && isAdmin && <AdminPanel onUpdateData={handleUpdateData} />}
          {activeTab === 'all' && (
            <div className="p-6">
              <h2 className="text-lg font-bold mb-4">전체 메뉴</h2>
              <div className="bg-white rounded-2xl p-4 shadow-sm space-y-2">
                <button onClick={() => setActiveTab('stats')} className="w-full text-left p-3 hover:bg-gray-50 rounded-xl flex items-center gap-3">
                  <span className="material-icons-round text-blue-500">pie_chart</span>
                  <span className="font-bold">통계 분석</span>
                </button>
                <button onClick={() => { setActiveTab('home'); setShowClaimModal(true); }} className="w-full text-left p-3 hover:bg-gray-50 rounded-xl flex items-center gap-3">
                  <span className="material-icons-round text-blue-500">receipt_long</span>
                  <span className="font-bold">영수증 청구</span>
                </button>
                {isAdmin && (
                  <>
                    <button onClick={() => setActiveTab('admin')} className="w-full text-left p-3 hover:bg-gray-50 rounded-xl flex items-center gap-3">
                      <span className="material-icons-round text-gray-500">admin_panel_settings</span>
                      <span className="font-bold">관리자 패널</span>
                    </button>
                    <button onClick={() => setShowAdminChatLogs(true)} className="w-full text-left p-3 hover:bg-gray-50 rounded-xl flex items-center gap-3">
                      <span className="material-icons-round text-purple-500">chat</span>
                      <span className="font-bold">채팅 내역 조회</span>
                    </button>
                  </>
                )}
                <button onClick={handleLogout} className="w-full text-left p-3 hover:bg-gray-50 rounded-xl flex items-center gap-3 text-red-500">
                  <span className="material-icons-round">logout</span>
                  <span className="font-bold">로그아웃</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {showClaimModal && (
          <ClaimModal onClose={() => setShowClaimModal(false)} />
        )}

        {/* Admin Chat Logs Modal (Kim Bongjung Only) */}
        {showAdminChatLogs && (
          <AdminChatLogs
            show={showAdminChatLogs}
            onClose={() => setShowAdminChatLogs(false)}
            isAdmin={isAdmin}
          />
        )}

        {/* Exit Toast */}
        {showExitToast && (
          <div className="fixed bottom-24 left-1/2 transform -translate-x-1/2 bg-gray-800/90 text-white px-6 py-3 rounded-full text-sm font-bold shadow-lg z-[100] animate-fade-in-up backdrop-blur-sm">
            한 번 더 누르면 종료됩니다
          </div>
        )}

        {showNotification && (
          <div className="absolute inset-0 z-[110] flex items-center justify-center p-6 bg-black/40 backdrop-blur-sm animate-fade-in">
            <div className="w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden animate-scale-in flex flex-col max-h-[85vh]">
              <div className="bg-white p-5 flex items-center gap-3 border-b border-gray-100 shrink-0">
                <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-200">
                  <span className="material-icons-round text-2xl">notifications_active</span>
                </div>
                <div>
                  <h2 className="font-extrabold text-gray-800">알림센터</h2>
                  <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">Notification Center</p>
                </div>
                <button onClick={() => setShowNotification(false)} className="ml-auto w-10 h-10 flex items-center justify-center rounded-xl bg-gray-100 hover:bg-gray-200 active:bg-gray-300 transition-all">
                  <span className="material-icons-round text-gray-400 text-xl">close</span>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4 no-scrollbar bg-gray-50/50">
                {/* Unpaid Section */}
                {notificationData.unpaid && (
                  <div className="bg-red-50 border border-red-100 rounded-2xl p-4 shadow-sm">
                    <div className="flex items-center gap-2 mb-2 text-red-600">
                      <span className="material-icons-round text-lg">error_outline</span>
                      <span className="text-[10px] font-black uppercase tracking-wider">납부 필요</span>
                    </div>
                    <p className="text-gray-700 text-sm leading-relaxed mb-2 font-bold">
                      <span className="text-red-600 underline decoration-2">{notificationData.unpaid.labels}</span> 회비 미납
                    </p>
                    <p className="text-right text-2xl font-black text-red-600 tracking-tighter">
                      ₩{new Intl.NumberFormat('ko-KR').format(notificationData.unpaid.shortage)}
                    </p>
                  </div>
                )}

                {/* Notices Section */}
                {notificationData.notices && notificationData.notices.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 px-1">
                      <span className="material-icons-round text-blue-600 text-sm">campaign</span>
                      <span className="text-[10px] font-black text-blue-600 uppercase tracking-wider">최근 공지사항</span>
                    </div>
                    {notificationData.notices.map(notice => (
                      <div key={notice.id} className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm">
                        <p className="text-gray-800 text-sm leading-relaxed whitespace-pre-wrap font-medium">
                          {notice.content}
                        </p>
                        <div className="flex justify-between items-start mt-3 pt-2 border-t border-gray-50">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold text-gray-400">{notice.user}</span>
                            <span className="text-[10px] text-gray-400">
                              {new Date(notice.timestamp).toLocaleString('ko-KR', {
                                month: 'numeric',
                                day: 'numeric',
                                hour: 'numeric',
                                minute: 'numeric'
                              })}
                            </span>
                          </div>
                          <button
                            onClick={(e) => { e.stopPropagation(); handleDeleteNotice(notice.id); }}
                            className="p-1 text-gray-300 hover:text-red-500 transition-colors"
                            title="삭제"
                          >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Events Section removed from login notification - view in Calendar */}

                {(!notificationData.unpaid && !notificationData.notices?.length) && (
                  <div className="py-20 text-center text-gray-300">
                    <span className="material-icons-round text-5xl mb-2">notifications_off</span>
                    <p className="text-sm font-bold">새로운 알림이 없습니다.</p>
                  </div>
                )}
              </div>

              <div className="p-4 bg-white border-t border-gray-100 shrink-0">
                <button
                  onClick={() => setShowNotification(false)}
                  className="w-full py-4 bg-gray-900 text-white font-black rounded-2xl active:scale-95 transition-all shadow-xl shadow-gray-200"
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
              <header className="h-14 bg-gradient-to-r from-purple-600 via-pink-600 to-indigo-600 flex items-center justify-between px-4 shrink-0 text-white">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center overflow-hidden border border-white/30">
                    <img src="/dad_dancing.png" alt="봉구" className="w-full h-full object-cover" />
                  </div>
                  <span className="font-bold">봉구</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      if (window.confirm("대화 내용을 모두 삭제할까요?")) {
                        handleClearChat();
                      }
                    }}
                    className="h-10 px-3 flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 active:bg-white/30 transition-all text-[11px] font-bold border border-white/20"
                    title="대화 지우기"
                  >
                    <span className="material-icons-round text-sm">delete_sweep</span>
                    기록 삭제
                  </button>
                  <button onClick={() => setShowChat(false)} className="w-14 h-11 flex items-center justify-center rounded-xl bg-red-500 hover:bg-red-600 active:bg-red-700 transition-all shadow-lg ml-1">
                    <span className="material-icons-round text-2xl">close</span>
                  </button>
                </div>
              </header>

              {/* Fixed Quick Action Buttons */}
              <div className="shrink-0 px-4 py-2 bg-white border-b border-gray-100 flex gap-2 overflow-x-auto no-scrollbar">
                {quickPrompts.map((prompt, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSendMessage(prompt)}
                    disabled={isTyping}
                    className="shrink-0 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 active:bg-blue-200 text-blue-700 rounded-full text-xs font-bold transition-all border border-blue-100 disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50 flex flex-col no-scrollbar">
                {chatMessages.length === 0 && (
                  <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 mt-4 text-center">
                    <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-4">
                      <span className="material-icons-round text-white text-2xl">psychology</span>
                    </div>
                    <p className="text-sm text-gray-700 leading-relaxed">
                      <span className="font-bold text-blue-600">{loginName}</span> 안녕~ 난 <span className="font-bold text-purple-600">봉구</span>야! 👋<br />
                      총무 봉정이의 아바타라고 보면 돼.<br />
                      위 버튼 누르면 바로 알려줄게!
                    </p>
                  </div>
                )}
                {chatMessages.map(msg => (
                  <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[80%] group relative`}>
                      <div className={`px-4 py-3 rounded-2xl text-sm shadow-sm ${msg.role === 'user'
                        ? 'bg-blue-600 text-white rounded-tr-none'
                        : 'bg-white text-gray-800 rounded-tl-none border border-gray-100'}`}>
                        {msg.role === 'assistant' ? renderMarkdown(msg.content) : msg.content}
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
                <div ref={chatEndRef} />
              </div>

              <div className="p-4 bg-white border-t border-gray-100 flex gap-2 items-center shrink-0">
                <input
                  ref={chatInputRef}
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                  placeholder="질문을 입력하세요..."
                  className="flex-1 bg-gray-50 border-none rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  disabled={isTyping}
                />
                <button
                  onClick={() => handleSendMessage()}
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

        {/* Admin Auth Modal for Ledger Edits */}
        {showAdminAuth && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-6 bg-black/50 backdrop-blur-sm animate-fade-in">
            <div className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl animate-scale-in">
              <div className="text-center mb-6">
                <div className="w-14 h-14 bg-orange-50 rounded-full flex items-center justify-center mx-auto mb-3">
                  <span className="material-icons-round text-3xl text-orange-500">admin_panel_settings</span>
                </div>
                <h3 className="text-xl font-bold text-gray-800">관리자 인증</h3>
                <p className="text-sm text-gray-500 mt-1">장부 수정은 총무님만 가능합니다.</p>
              </div>

              <div className="mb-6">
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={adminPassword}
                  onChange={(e) => { setAdminPassword(e.target.value); setAdminAuthError(''); }}
                  placeholder="관리자 비밀번호"
                  className="w-full bg-gray-100 border border-gray-200 rounded-xl px-4 py-3 text-center text-lg font-bold outline-none focus:bg-white focus:border-blue-500 transition-all tracking-widest"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      // Verify password
                      fetch('/api/auth', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ password: adminPassword })
                      }).then(r => r.json()).then(result => {
                        if (result.success) {
                          setShowAdminAuth(false);
                          setAdminPassword('');
                          setAdminAuthError('');
                          setActiveTab('admin');
                        } else {
                          setAdminAuthError('비밀번호가 틀렸습니다.');
                          setAdminPassword('');
                        }
                      });
                    }
                  }}
                />
                {adminAuthError && <p className="text-red-500 text-xs mt-2 text-center font-medium">{adminAuthError}</p>}
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => { setShowAdminAuth(false); setAdminPassword(''); setAdminAuthError(''); }}
                  className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold rounded-xl transition-colors"
                >
                  취소
                </button>
                <button
                  onClick={async () => {
                    try {
                      const res = await fetch('/api/auth', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ password: adminPassword })
                      });
                      const result = await res.json();
                      if (result.success) {
                        setShowAdminAuth(false);
                        setAdminPassword('');
                        setAdminAuthError('');
                        setActiveTab('admin');
                      } else {
                        setAdminAuthError('비밀번호가 틀렸습니다.');
                        setAdminPassword('');
                      }
                    } catch (e) {
                      setAdminAuthError('인증 오류가 발생했습니다.');
                    }
                  }}
                  className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-lg shadow-blue-500/30 transition-all active:scale-95"
                >
                  인증
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Notification Modal rendered elsewhere */}

        {/* Fixed Bottom Navigation (iOS Style) */}
        <div className="fixed bottom-0 left-0 right-0 z-50 safe-area-inset-bottom">
          <div className="bg-white/80 backdrop-blur-xl border-t border-white/20 px-4 py-2 pb-safe flex justify-between items-center h-[70px] shadow-[0_-4px_20px_rgba(0,0,0,0.08)]">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  if (item.id === 'chat') {
                    setShowChat(true);
                  } else {
                    setActiveTab(item.id as any);
                  }
                }}
                className={`flex-1 flex flex-col items-center justify-center gap-1 h-full transition-all duration-300 relative group ${activeTab === item.id ? 'text-blue-600' : 'text-gray-400'}`}
              >
                <div className="relative p-1 transition-all duration-300 flex items-center justify-center">
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.label}
                      className={`w-[26px] h-[26px] object-contain ${activeTab === item.id ? '-translate-y-0.5 scale-110' : 'translate-y-0'} transition-all duration-300`}
                    />
                  ) : (
                    <span className={`material-icons-round text-[26px] ${activeTab === item.id ? '-translate-y-0.5 scale-110' : 'translate-y-0 text-gray-400'} transition-all duration-300`}>{item.icon}</span>
                  )}
                  {activeTab === item.id && (
                    <div className="absolute -inset-1 bg-blue-50 rounded-full -z-10 animate-pulse-soft opacity-50"></div>
                  )}
                </div>
                <span className={`text-[9px] font-extrabold ${activeTab === item.id ? 'text-blue-600' : 'text-gray-400 opacity-60'}`}>{item.label}</span>
              </button>
            ))}
          </div>
        </div>


        {/* Global Modals Moved from HomeGrid for perfect stacking */}
        {showCalendar && (
          <CalendarView
            transactions={transactions}
            notices={notices}
            events={events}
            onClose={() => setShowCalendar(false)}
            currentUser={loginName}
            onRefreshEvents={fetchEvents}
          />
        )}

        {showUsage && (
          <UsageGuide onClose={() => setShowUsage(false)} />
        )}

        {showSettlement && (
          <div className="absolute inset-0 z-[120] bg-white flex flex-col animate-fade-in-up">
            <header className="h-14 bg-gradient-to-r from-green-500 to-teal-600 flex items-center justify-between px-4 shrink-0 text-white shadow-md">
              <div className="flex items-center gap-2">
                <span className="material-icons-round">calculate</span>
                <span className="font-bold">월별 정산 내역</span>
              </div>
              <button onClick={() => setShowSettlement(false)} className="w-11 h-11 flex items-center justify-center rounded-xl bg-white/20 hover:bg-white/30 active:bg-white/40 transition-all">
                <span className="material-icons-round text-2xl">close</span>
              </button>
            </header>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-gray-50 no-scrollbar">
              {(() => {
                const grouped: Record<string, { total: number, items: Transaction[] }> = {};
                transactions.forEach(tx => {
                  if (tx.withdrawal > 0) {
                    const monthKey = tx.date.substring(0, 5); // YY.MM
                    if (!grouped[monthKey]) grouped[monthKey] = { total: 0, items: [] };
                    grouped[monthKey].total += tx.withdrawal;
                    grouped[monthKey].items.push(tx);
                  }
                });
                const sorted = Object.entries(grouped).sort((a, b) => b[0].localeCompare(a[0]));

                if (sorted.length === 0) return (
                  <div className="flex flex-col items-center justify-center h-64 text-gray-400">
                    <span className="material-icons-round text-5xl mb-2">receipt_long</span>
                    <p className="text-sm">정산할 지출 내역이 없습니다.</p>
                  </div>
                );

                return sorted.map(([month, data]) => (
                  <div key={month} className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100">
                    <div className="flex justify-between items-center mb-4 border-b border-gray-50 pb-3">
                      <h3 className="text-lg font-extrabold text-gray-800">20{month} 지출</h3>
                      <span className="text-xl font-bold text-red-500">-₩{data.total.toLocaleString()}</span>
                    </div>
                    <div className="space-y-3">
                      {data.items.map(tx => (
                        <div key={tx.id} className="flex justify-between items-center text-sm">
                          <div className="flex flex-col gap-0.5">
                            <span className="font-bold text-gray-700">{tx.content}</span>
                            <span className="text-[10px] text-gray-400">{tx.date}</span>
                          </div>
                          <span className="text-gray-600 font-medium whitespace-nowrap">₩{tx.withdrawal.toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ));
              })()}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}