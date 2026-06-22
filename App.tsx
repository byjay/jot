import React, { useState, useEffect, useRef, useMemo } from 'react';
import { INITIAL_DATA, BATTING_MATCHES, CONTENT_NORMALIZE_MAP } from './constants';
import { BattingPanel } from './components/BattingPanel';
import BattingModal from './components/BattingModal';
import { BettingApp } from './components/BettingApp';
import type { Transaction, Notice, Receipt, ChatAttachment, ChatMessage, Event, ReceiptAnalysis, ReceiptMemory, ClaimDraft } from './types';
import { processExcelData, mapContent, getTransactionMergeKey } from './services/dataService';
import { detectLedgerTransactionsFromChat, extractTransactionsFromAiPayload, isFutureLedgerDate, mergeTransactionsWithoutDuplicates, normalizeLedgerDate } from './services/aiLedgerImport';
import { normalizeLedgerUpdateWithOpenRouter } from './services/ledgerAiNormalizer';
import { calculateUnpaidStatus, getPaymentSummaryForAI, NICKNAME_MAP, calculateBalances, parseTransactionDate } from './services/memberLedgerService';
import { streamChatResponse, analyzeReceiptWithAI } from './services/aiService';
import { getLedger, saveLedger, getNotices, getEvents, saveEvents, saveReceipt } from './services/storage';
import { loadChatHistory, saveChatHistory, clearChatHistory, loadReceiptMemories, saveReceiptMemories } from './services/chatStorage';
import { LOGIN_MEMBER_NAMES, REGULAR_MEMBER_NAMES, canWriteNotices, isAdminMemberName, isAdditionalNoticeWriterName, isBettingOnlyMember, normalizeMemberName, resolveLoginMemberName } from './services/memberAccess';
import { getLedgerTransactionTitle } from './services/ledgerDisplay';
import Dashboard from './components/Dashboard';
import Statistics from './components/Statistics';
import Community from './components/Community';
import AdminPanel, { type AdminPanelView } from './components/AdminPanel';
import HomeGrid from './components/HomeGrid';
import ClaimModal from './components/ClaimModal';
import UsageGuide from './components/UsageGuide';
import CalendarView from './components/CalendarView';
import AdminChatLogs from './components/AdminChatLogs';
import AppInstallGuide from './components/AppInstallGuide';

// Build Version: Cache-busting for latest UI changes
const BUILD_VERSION = '2026.06.22.2200';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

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

const buildMapLinks = (address: string) => {
  const encoded = encodeURIComponent(address);
  return {
    kakao: `https://map.kakao.com/?q=${encoded}`,
    naver: `https://map.naver.com/v5/search/${encoded}`,
    google: `https://www.google.com/maps/search/?api=1&query=${encoded}`
  };
};

const LinkPreviewCard = ({ title, url }: { title: string; url: string }) => {
  let hostname = url;
  try {
    hostname = new URL(url).hostname.replace(/^www\./, '');
  } catch {
    hostname = url;
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="block my-2 rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-sm transition hover:border-sky-200 hover:bg-sky-50/60"
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-10 w-10 items-center justify-center rounded-2xl bg-sky-100 text-sky-600">
          <span className="material-icons-round text-xl">link</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-black text-slate-800">{title}</p>
          <p className="mt-1 truncate text-[11px] font-semibold uppercase tracking-wider text-slate-400">{hostname}</p>
          <p className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-sky-600">
            미리보기 열기
            <span className="material-icons-round text-sm">open_in_new</span>
          </p>
        </div>
      </div>
    </a>
  );
};

const AddressPreviewCard = ({ title, address }: { title: string; address: string }) => {
  const links = buildMapLinks(address);

  return (
    <div className="my-2 rounded-[22px] border border-amber-100 bg-gradient-to-br from-amber-50 via-white to-orange-50 p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-100 text-amber-600">
          <span className="material-icons-round text-xl">place</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-black text-slate-800">{title}</p>
          <p className="mt-1 whitespace-pre-wrap text-xs font-medium leading-relaxed text-slate-600">{address}</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <a href={links.kakao} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-full bg-yellow-300 px-3 py-1.5 text-[11px] font-black text-yellow-950">
          카카오맵
        </a>
        <a href={links.naver} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-3 py-1.5 text-[11px] font-black text-white">
          네이버지도
        </a>
        <a href={links.google} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-3 py-1.5 text-[11px] font-black text-white">
          구글지도
        </a>
      </div>
    </div>
  );
};

const ChatAttachmentCard = ({
  attachment,
  compact = false
}: {
  attachment: ChatAttachment;
  compact?: boolean;
}) => {
  const analysis = attachment.analysis;
  const isPreviewableImage = attachment.kind !== 'file' && Boolean(attachment.dataUrl);
  const icon =
    attachment.kind === 'receipt'
      ? 'receipt_long'
      : attachment.kind === 'image'
        ? 'image'
        : 'attach_file';
  const metaLine =
    attachment.kind === 'receipt'
      ? `${analysis?.purchaseDate || '날짜 확인 필요'} · ${analysis?.category || '미분류'}`
      : attachment.mimeType || (attachment.size ? `${Math.round(attachment.size / 1024)}KB` : '파일 정보');
  const bodyText =
    attachment.kind === 'receipt'
      ? (analysis?.items || '항목 분석 전입니다. 보내면 AI가 현재 맥락과 함께 검토합니다.')
      : (attachment.summary || attachment.textContent || '첨부 파일 정보와 함께 AI에게 질문할 수 있습니다.');

  return (
    <div className={`overflow-hidden rounded-2xl border border-slate-200 bg-white/95 ${compact ? '' : 'my-2 shadow-sm'}`}>
      <div className={`grid gap-0 ${compact ? 'grid-cols-[88px_1fr]' : 'grid-cols-[108px_1fr]'}`}>
        <div className={`${compact ? 'h-24' : 'h-28'} bg-slate-100`}>
          {isPreviewableImage ? (
            <img src={attachment.dataUrl} alt={attachment.name} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-slate-100 text-slate-500">
              <span className="material-icons-round text-3xl">{icon}</span>
            </div>
          )}
        </div>
        <div className={`${compact ? 'p-3' : 'p-4'}`}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-black text-slate-800">{attachment.name}</p>
              <p className="mt-1 text-[11px] font-semibold text-slate-400">{metaLine}</p>
            </div>
            {attachment.kind === 'receipt' && attachment.remember && (
              <span className="rounded-full bg-amber-100 px-2 py-1 text-[10px] font-black text-amber-700">
                기억 중
              </span>
            )}
          </div>
          <p className="mt-2 text-sm font-black text-blue-600">
            {attachment.kind === 'receipt'
              ? (analysis?.amount ? `₩${analysis.amount.toLocaleString()}` : '금액 분석 전')
              : (attachment.kind === 'image' ? '이미지 첨부' : '파일 첨부')}
          </p>
          <p className="mt-2 max-h-16 overflow-hidden whitespace-pre-wrap text-xs font-medium leading-relaxed text-slate-600">
            {bodyText}
          </p>
        </div>
      </div>
    </div>
  );
};

const formatKakaoNotificationSummary = (label: string, payload: any) => {
  const successCount = Array.isArray(payload?.notification?.success) ? payload.notification.success.length : 0;
  const failedCount = Array.isArray(payload?.notification?.failed) ? payload.notification.failed.length : 0;

  if (!payload?.notification) {
    return `${label}이 등록되었습니다.`;
  }

  return `${label}이 등록되었습니다.\n카카오 알림 성공 ${successCount}명, 실패 ${failedCount}명`;
};

const getMeetingLabelFromDate = (value?: string) => {
  if (!value) {
    return '정규모임';
  }

  const match = value.match(/(?:\d{2,4})[.\-/년\s]*(\d{1,2})/);
  const month = match ? Number(match[1]) : NaN;
  if (!Number.isFinite(month) || month < 1 || month > 12) {
    return '정규모임';
  }

  return `${month}월정규모임`;
};

const buildClaimDraftFromReceipt = (receipt: Pick<Receipt, 'amount' | 'purchaseDate' | 'items' | 'dataUrl' | 'merchant'>): ClaimDraft => {
  const label = getMeetingLabelFromDate(receipt.purchaseDate);
  const itemLabel = receipt.items?.trim() || receipt.merchant?.trim() || '영수증';
  return {
    content: label,
    amount: Number(receipt.amount || 0),
    receiptUrl: receipt.dataUrl,
    sourceLabel: `${label} · ${itemLabel}`,
    receiptAnalysis: {
      amount: Number(receipt.amount || 0),
      items: receipt.items || itemLabel,
      purchaseDate: receipt.purchaseDate || '',
      category: label,
      merchant: receipt.merchant,
    },
    syncToLedger: true,
    ledgerDate: normalizeLedgerDate(receipt.purchaseDate),
    ledgerMemo: label,
  };
};

export default function App() {
  // Version Check & Cache Bust on Mount
  useEffect(() => {
    const storedVersion = localStorage.getItem('app_build_version');
    if (storedVersion !== BUILD_VERSION) {
      console.log('[App] Version mismatch, clearing cache...');
      // 전체 localStorage 정리 (오래된 거래 내역 캐시 제거)
      localStorage.removeItem('jot_ledger');
      localStorage.removeItem('app_build_version');
      localStorage.setItem('app_build_version', BUILD_VERSION);
      // Force reload once to ensure fresh assets
      if (!sessionStorage.getItem('reloaded_once')) {
        sessionStorage.setItem('reloaded_once', 'true');
        window.location.reload();
      }
    }
  }, []);

  // 배팅 모드 감지 (from=bat 파라미터)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('from') === 'bat') {
      setIsBattingMode(true);
      // 파라미터 정리 (히스토리 깔끔하게)
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  // Navigation State
  const [activeTab, setActiveTab] = useState<'home' | 'ledger' | 'stats' | 'community' | 'admin' | 'all'>('home');
  const [isBattingMode, setIsBattingMode] = useState(false); // /bat에서 로그인 리다이렉트된 경우

  // Data State
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoadingLedger, setIsLoadingLedger] = useState(true);
  const [totalBalance, setTotalBalance] = useState<number>(0);

  // DB에서 READ한 경우 saveLedger 자동 호출 방지 (루프 차단)
  const isFromDBRef = useRef(false);

  // 사용자가 직접 편집한 경우에만 DB에 저장
  useEffect(() => {
    if (isFromDBRef.current) {
      isFromDBRef.current = false;
      return;
    }
    if (!isLoadingLedger && transactions.length > 0) {
      saveLedger(transactions);
    }
  }, [transactions, isLoadingLedger]);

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
  const [activeFilterDropdown, setActiveFilterDropdown] = useState<'year' | 'month' | 'member' | null>(null);
  const [loginName, setLoginName] = useState('');
  const [loginError, setLoginError] = useState('');
  const [memberOptions, setMemberOptions] = useState<string[]>([...LOGIN_MEMBER_NAMES]);

  // Betting Modal State (임시 접근용 팝업)
  const [showBattingModal, setShowBattingModal] = useState(false);
  const [battingMatches, setBattingMatches] = useState(BATTING_MATCHES);

  // 홈 진입 시 배팅 팝업 자동 표시
  useEffect(() => {
    if (activeTab === 'home' && isLoggedIn) {
      setShowBattingModal(true);
    }
  }, [activeTab, isLoggedIn]);

  // Notification Modal State
  const [showNotification, setShowNotification] = useState(false);
  const [notificationData, setNotificationData] = useState<{
    unpaid?: { shortage: number, labels: string },
    notices?: Notice[],
    events?: Event[]
  }>({});
  const loginNotificationCheckedRef = useRef(false);
  const [isNoticesLoaded, setIsNoticesLoaded] = useState(false);

  // Admin State
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminPassword, setAdminPassword] = useState<string | null>(null);
  const [adminInitialView, setAdminInitialView] = useState<AdminPanelView>('upload');

  // Chat State
  const [showChat, setShowChat] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatAttachment, setChatAttachment] = useState<ChatAttachment | null>(null);
  const [receiptMemories, setReceiptMemories] = useState<ReceiptMemory[]>([]);
  const [rememberReceiptInChat, setRememberReceiptInChat] = useState(true);
  const [isAnalyzingChatAttachment, setIsAnalyzingChatAttachment] = useState(false);
  const [copiedMessageId, setCopiedMessageId] = useState<number | null>(null);
  const [aiProvider, setAiProvider] = useState<'perplexity' | 'groq'>('groq');
  const sessionStartedAtRef = useRef(Date.now());

  // Input Focus Refs
  const chatInputRef = useRef<HTMLTextAreaElement>(null);
  const chatImageInputRef = useRef<HTMLInputElement>(null);
  const chatFileInputRef = useRef<HTMLInputElement>(null);

  // Auto-focus logic for chat
  useEffect(() => {
    if (showChat) {
      setTimeout(() => chatInputRef.current?.focus(), 100);
    }
  }, [showChat]);

  // URL-based routing (e.g., /bat for betting)
  useEffect(() => {
    const path = window.location.pathname;
    if (path === '/bat' || path.endsWith('/bat')) {
      if (isLoggedIn) {
        setActiveTab('batting');
      } else {
        // 로그인 안 되면 로그인 페이지로 리다이렉트
        setActiveTab('login');
      }
    }
  }, [isLoggedIn]);

  // 월드컵 경기 일정 자동 크롤링
  useEffect(() => {
    const fetchSchedule = async () => {
      try {
        const response = await fetch('/api/batting/schedule');
        if (response.ok) {
          const data = await response.json();
          if (data.matches && data.matches.length > 0) {
            setBattingMatches(data.matches);
          }
        }
      } catch (e) {
        console.log('경기 일정 로드 실패, 기본값 사용');
      }
    };

    fetchSchedule();
    // 30분마다 업데이트
    const interval = setInterval(fetchSchedule, 30 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  // Presence Tracking (Heartbeat)
  const [activeUsers, setActiveUsers] = useState<string[]>([]);

  useEffect(() => {
    if (!isLoggedIn || !loginName) return;

    const sendHeartbeat = async () => {
      try {
        await fetch('/api/logs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            user: loginName,
            action: 'presence',
            metadata: { type: 'heartbeat' }
          })
        });
      } catch (e) { }
    };

    const fetchActiveUsers = async () => {
      try {
        const res = await fetch('/api/logs?type=presence');
        const data = await res.json() as any;
        if (Number(data.resetAt || 0) > sessionStartedAtRef.current) {
          const currentMember = loginName;

          // 전체 상태 초기화 (안정적인 순서)
          setIsLoggedIn(false);
          setIsAdmin(false);
          setAdminPassword(null);
          setLoginName('');
          setChatMessages([]);
          setActiveUsers([]);
          setActiveTab('home');
          setShowNotification(false);
          setLoginError('');
          setReceiptMemories([]);
          clearChatAttachment();

          // 저장소 정리
          sessionStorage.removeItem('memberName');
          document.cookie = 'jot_user=; path=/; max-age=0; Secure; SameSite=Strict';
          loginNotificationCheckedRef.current = false;

          // 채팅 히스토리 정리
          if (currentMember) {
            try {
              clearChatHistory(currentMember);
            } catch (e) {
              console.warn('Failed to clear chat history:', e);
            }
          }

          alert('관리자가 전체 로그아웃을 실행했습니다.\n다시 로그인하면 모든 기능을 사용할 수 있습니다.');
          return;
        }
        if (data.users) {
          setActiveUsers(data.users);
        }
      } catch (e) { }
    };

    // Initial calls
    sendHeartbeat();
    fetchActiveUsers();

    // Intervals
    const heartbeatInterval = setInterval(sendHeartbeat, 60000); // 1 min
    const fetchInterval = setInterval(fetchActiveUsers, 30000); // 30 sec

    return () => {
      clearInterval(heartbeatInterval);
      clearInterval(fetchInterval);
    };
  }, [isLoggedIn, loginName]);

  useEffect(() => {
    if (!isTyping && showChat) {
      chatInputRef.current?.focus();
    }
  }, [isTyping, showChat]);

  useEffect(() => {
    if (!chatAttachment || chatAttachment.kind !== 'receipt') {
      return;
    }

    setChatAttachment((prev) => prev ? { ...prev, remember: rememberReceiptInChat } : prev);
  }, [rememberReceiptInChat]);

  // Claim State
  const [showClaimModal, setShowClaimModal] = useState(false);
  const [claimDraft, setClaimDraft] = useState<ClaimDraft | null>(null);

  // Admin Auth State for ledger edits
  const [showAdminAuth, setShowAdminAuth] = useState(false);
  const [adminAuthError, setAdminAuthError] = useState('');

  // Admin Chat Logs Modal
  const [showAdminChatLogs, setShowAdminChatLogs] = useState(false);

  // App Install Guide Modal
  const [showAppInstallGuide, setShowAppInstallGuide] = useState(false);
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  // Auto-scroll ref
  const chatEndRef = useRef<HTMLDivElement>(null);

  // AI Suggestion State
  const [suggestedNotice, setSuggestedNotice] = useState<any | null>(null);
  const [suggestedEvent, setSuggestedEvent] = useState<any | null>(null);
  const [suggestedVote, setSuggestedVote] = useState<any | null>(null);

  // HomeGrid Modal State (Lifted for Back Button Handling)
  const [showCalendar, setShowCalendar] = useState(false);

  useEffect(() => {
    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredInstallPrompt(event as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt as EventListener);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt as EventListener);
    };
  }, []);

  // Logging Helper
  const logActivity = async (action: string, metadata?: any, userOverride?: string) => {
    try {
      await fetch('/api/logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user: userOverride || loginName || 'Guest',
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
      if (showAdminChatLogs) { setShowAdminChatLogs(false); window.history.pushState(null, '', window.location.href); return; }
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
    showCalendar, showSettlement, activeTab, showAdminChatLogs
  ]);

  // Event State
  const [events, setEvents] = useState<Event[]>([]);

  const fetchEvents = async () => {
    try {
      const res = await fetch('/api/events');
      if (res.ok) {
        const data = await res.json() as any;
        setEvents(data);
      }
    } catch (e) { console.error(e); }
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  const handleRegisterEvent = async (date: string, title: string) => {
    const verifiedPassword = await getVerifiedAdminPassword();
    if (!verifiedPassword) return;

    try {
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': verifiedPassword
        },
        body: JSON.stringify({
          user: loginName || '익명',
          date,
          title
        })
      });

      if (res.ok) {
        const result = await res.json().catch(() => ({}));
        alert(formatKakaoNotificationSummary(`${date} ${title} 일정`, result));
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
        const data = await res.json() as any;
        setNotices(data);
      }
    } catch (e) {
      console.error("Failed to fetch notices", e);
    } finally {
      setIsNoticesLoaded(true);
    }
  };

  useEffect(() => {
    fetchNotices();
  }, []);

  // Delete notice handler
  const handleDeleteNotice = async (id: number) => {
    const verifiedPassword = await getVerifiedAdminPassword({
      forcePrompt: true,
      promptMessage: '공지사항을 삭제하려면 관리자 비밀번호를 입력해주세요.'
    });
    if (!verifiedPassword) return;

    if (window.confirm('이 게시물을 삭제하시겠습니까?')) {
      try {
        const response = await fetch(`/api/notices?id=${id}`, {
          method: 'DELETE',
          headers: {
            Authorization: verifiedPassword
          }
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
    const verifiedPassword = await getVerifiedAdminPassword({
      forcePrompt: true,
      promptMessage: '투표를 삭제하려면 관리자 비밀번호를 입력해주세요.'
    });
    if (!verifiedPassword) return;

    if (window.confirm('이 투표를 삭제하시겠습니까?')) {
      try {
        const response = await fetch(`/api/votes?id=${id}&admin=true`, {
          method: 'DELETE',
          headers: {
            Authorization: verifiedPassword
          }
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
    const verifiedPassword = await getVerifiedAdminPassword({
      forcePrompt: true,
      promptMessage: '공지사항 전체 삭제를 하려면 관리자 비밀번호를 입력해주세요.'
    });
    if (!verifiedPassword) return;

    if (window.confirm('모든 공지사항을 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.')) {
      try {
        const response = await fetch(`/api/notices?all=true`, {
          method: 'DELETE',
          headers: {
            Authorization: verifiedPassword
          }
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
      const renderLinks = (value: string, keyPrefix: string) => {
        const urlParts = value.split(/(https?:\/\/[^\s]+)/g);
        return urlParts.map((part, partIndex) => {
          if (/^https?:\/\/[^\s]+$/.test(part)) {
            return (
              <a
                key={`${keyPrefix}-${partIndex}`}
                href={part}
                target="_blank"
                rel="noreferrer"
                className="break-all font-bold text-sky-600 underline underline-offset-2"
              >
                {part}
              </a>
            );
          }

          return <React.Fragment key={`${keyPrefix}-${partIndex}`}>{part}</React.Fragment>;
        });
      };

      const formatLine = (l: string) => {
        const parts = l.split(/(\*\*[^*]+\*\*)/g);
        return parts.map((part, pi) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return <strong key={pi} className="font-bold">{renderLinks(part.slice(2, -2), `bold-${i}-${pi}`)}</strong>;
          }
          return <React.Fragment key={pi}>{renderLinks(part, `text-${i}-${pi}`)}</React.Fragment>;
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

      if (line.includes('[[ADDRESS_PREVIEW|')) {
        const parts = line.split('|');
        const title = parts[1]?.trim() || '장소 미리보기';
        const address = parts[2]?.replace(']]', '').trim() || '';
        if (address) {
          elements.push(<AddressPreviewCard key={`address-${i}`} title={title} address={address} />);
        }
        i++;
        continue;
      }

      if (line.includes('[[LINK_PREVIEW|')) {
        const parts = line.split('|');
        const title = parts[1]?.trim() || '링크 미리보기';
        const url = parts[2]?.replace(']]', '').trim() || '';
        if (url) {
          elements.push(<LinkPreviewCard key={`link-preview-${i}`} title={title} url={url} />);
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

      const addressMatch = line.match(/(?:주소|장소)\s*[:：]\s*(.+)$/);
      if (addressMatch) {
        const address = addressMatch[1].trim();
        elements.push(
          <div key={`address-line-${i}`}>
            <div>{formatLine(line)}</div>
            <AddressPreviewCard title="주소 미리보기" address={address} />
          </div>
        );
        i++;
        continue;
      }

      const urlMatch = line.match(/https?:\/\/[^\s]+/);
      if (urlMatch) {
        const url = urlMatch[0];
        elements.push(
          <div key={`url-line-${i}`}>
            <div>{formatLine(line)}</div>
            <LinkPreviewCard title="링크 미리보기" url={url} />
          </div>
        );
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

  // --- AI Admin Action: Verify Password Helper ---
  const getVerifiedAdminPassword = async (
    options?: { forcePrompt?: boolean; promptMessage?: string }
  ): Promise<string | null> => {
    if (loginName !== '김봉정') {
      alert('관리자(김봉정)만 이 작업을 수행할 수 있습니다.');
      return null;
    }

    if (!options?.forcePrompt && adminPassword) {
      return adminPassword;
    }

    const password = prompt(options?.promptMessage || '데이터베이스 수정 권한 확인을 위해 관리자 비밀번호를 입력해주세요.');
    if (!password) {
      alert('확인이 취소되었습니다.');
      return null;
    }

    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });
      const result = await res.json() as any;

      if (!result.success) {
        alert('비밀번호가 일치하지 않습니다.');
        return null;
      }

      setAdminPassword(password);
      setIsAdmin(true);
      return password;
    } catch (error) {
      alert('인증 서버 통신 오류가 발생했습니다.');
      return null;
    }
  };

  const openAdminLogs = async () => {
    const verifiedPassword = await getVerifiedAdminPassword({
      forcePrompt: !adminPassword,
      promptMessage: '전체 사용자 기록을 보려면 관리자 비밀번호를 입력해주세요.'
    });
    if (!verifiedPassword) {
      return;
    }

    setShowAdminChatLogs(true);
  };

  const openAdminPanel = async (view: AdminPanelView = 'upload') => {
    // 관리자 패널 진입 시 비밀번호 확인
    const password = prompt('관리자 패널 접근 - 비밀번호를 입력해주세요.');
    if (!password) {
      return;
    }

    try {
      const response = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });

      if (!response.ok) {
        alert('인증 서버 통신 오류가 발생했습니다.');
        return;
      }

      const result = await response.json() as any;

      if (!result.success) {
        alert('관리자 비밀번호가 일치하지 않습니다.');
        return;
      }

      setAdminInitialView(view);
      setActiveTab('admin');
    } catch (error) {
      console.error('Auth error:', error);
      alert('인증 서버와 통신할 수 없습니다.');
    }
  };

  const clearChatAttachment = () => {
    setChatAttachment(null);
    setRememberReceiptInChat(true);
    if (chatImageInputRef.current) {
      chatImageInputRef.current.value = '';
    }
    if (chatFileInputRef.current) {
      chatFileInputRef.current.value = '';
    }
  };

  const buildReceiptMemoryRecord = (attachment: ChatAttachment, note: string): ReceiptMemory | null => {
    if (attachment.kind !== 'receipt' || !attachment.analysis?.amount) {
      return null;
    }

    return {
      id: Date.now(),
      amount: attachment.analysis.amount,
      items: attachment.analysis.items || '항목 분석 없음',
      purchaseDate: attachment.analysis.purchaseDate || new Date().toLocaleDateString('ko-KR'),
      category: attachment.analysis.category || '기타',
      note,
      rememberedAt: new Date().toISOString()
    };
  };

  const rememberChatReceipt = (attachment: ChatAttachment, note: string) => {
    if (!attachment.remember) {
      return;
    }

    const memory = buildReceiptMemoryRecord(attachment, note);
    if (!memory) {
      return;
    }

    setReceiptMemories((prev) => [memory, ...prev].slice(0, 12));
  };

  const buildReceiptMemoryContext = () => {
    if (receiptMemories.length === 0) {
      return '';
    }

    const latestMemories = receiptMemories.slice(0, 5).map((memory, index) =>
      `${index + 1}. ${memory.purchaseDate} / ₩${memory.amount.toLocaleString()} / ${memory.items}${memory.note ? ` / 메모: ${memory.note}` : ''}`
    );

    return `\n[최근 기억 중인 영수증]\n${latestMemories.join('\n')}`;
  };

  const buildReceiptAttachmentContext = (attachment: ChatAttachment | null) => {
    if (!attachment) {
      return '';
    }

    if (attachment.kind === 'file') {
      return [
        '',
        '[이번 첨부 파일]',
        `- 파일명: ${attachment.name}`,
        `- 형식: ${attachment.mimeType || '알 수 없음'}`,
        `- 크기: ${attachment.size ? `${Math.round(attachment.size / 1024)}KB` : '확인 필요'}`,
        `- 요약: ${attachment.summary || '파일이 첨부되었습니다.'}`,
        attachment.textContent ? `- 본문 발췌:\n${attachment.textContent.slice(0, 1500)}` : '- 본문 추출: 지원하지 않는 형식입니다.'
      ].join('\n');
    }

    if (attachment.kind === 'image') {
      return [
        '',
        '[이번 첨부 이미지]',
        `- 파일명: ${attachment.name}`,
        `- 형식: ${attachment.mimeType || 'image/*'}`,
        `- 설명: ${attachment.summary || '일반 이미지가 첨부되었습니다. 이미지 내용이 중요하면 사용자가 함께 설명하도록 안내하세요.'}`
      ].join('\n');
    }

    const analysis = attachment.analysis;
    return [
      '',
      '[이번 첨부 영수증]',
      `- 파일명: ${attachment.name}`,
      `- 금액: ${analysis?.amount ? `₩${analysis.amount.toLocaleString()}` : '분석 전'}`,
      `- 구매일: ${analysis?.purchaseDate || '확인 필요'}`,
      `- 카테고리: ${analysis?.category || '미분류'}`,
      `- 항목 분석: ${analysis?.items || '항목 분석 전'}`,
      `- 기억 저장: ${attachment.remember ? '켜짐' : '꺼짐'}`
    ].join('\n');
  };

  const deriveReceiptClaimContent = (message: string, attachment: ChatAttachment) => {
    if (attachment.kind !== 'receipt') {
      return '첨부 자료 청구';
    }

    const trimmed = message.trim();
    if (trimmed) {
      return trimmed.replace(/^청구해줘[:\s-]*/u, '').trim() || `${attachment.analysis?.purchaseDate || ''} 영수증 청구`.trim();
    }

    if (attachment.analysis?.category) {
      return `${attachment.analysis.category} 영수증 청구`;
    }

    return '영수증 청구';
  };

  const openClaimModalWithDraft = (draft: ClaimDraft | null) => {
    setClaimDraft(draft);
    setShowClaimModal(true);
  };

  const createClaimRecord = async (
    payload: { content: string; amount: number; receiptUrl?: string; ledgerDate?: string; ledgerMemo?: string; syncToLedger?: boolean },
    promptMessage = '영수증 청구를 등록하려면 관리자 비밀번호를 입력해주세요.'
  ) => {
    const verifiedPassword = await getVerifiedAdminPassword({
      forcePrompt: true,
      promptMessage
    });
    if (!verifiedPassword) {
      return false;
    }

    const response = await fetch('/api/claims', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': verifiedPassword
      },
      body: JSON.stringify({
        user: loginName || '익명',
        content: payload.content,
        amount: payload.amount,
        receipt_url: payload.receiptUrl || ''
      })
    });

    if (!response.ok) {
      const errorPayload = await response.json().catch(() => ({}));
      throw new Error(errorPayload?.error || '영수증 청구 등록에 실패했습니다.');
    }

    if (payload.syncToLedger) {
      await syncClaimToLedger({
        content: payload.content,
        amount: payload.amount,
        ledgerDate: payload.ledgerDate,
        ledgerMemo: payload.ledgerMemo
      }, verifiedPassword);
    }

    return true;
  };

  const buildTodayLedgerDate = () => {
    const now = new Date();
    return `${String(now.getFullYear()).slice(2)}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;
  };

  const syncClaimToLedger = async (
    payload: { content: string; amount: number; ledgerDate?: string; ledgerMemo?: string },
    verifiedPassword: string
  ) => {
    const amount = Math.round(Number(payload.amount || 0));
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error('장부 반영 금액이 올바르지 않습니다.');
    }

    const nextTransaction: Transaction = {
      id: Date.now(),
      date: normalizeLedgerDate(payload.ledgerDate) || buildTodayLedgerDate(),
      rawContent: '!정규모임',
      content: '!정규모임',
      withdrawal: amount,
      deposit: 0,
      balance: 0,
      memo: payload.ledgerMemo?.trim() || payload.content.trim()
    };

    const response = await fetch('/api/ledger', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: verifiedPassword
      },
      body: JSON.stringify(nextTransaction)
    });

    if (!response.ok) {
      const errorPayload = await response.json().catch(() => ({}));
      throw new Error(errorPayload?.error || '장부 반영에 실패했습니다.');
    }

    const result = await response.json().catch(() => ({}));
    if (result?.skippedDuplicate) {
      return { added: false, duplicate: true };
    }

    const freshRes = await fetch('/api/ledger');
    if (!freshRes.ok) {
      throw new Error('장부 반영 후 최신 장부를 다시 불러오지 못했습니다.');
    }

    const freshData = await freshRes.json() as Transaction[];
    const balancedTransactions = calculateBalances(Array.isArray(freshData) ? freshData : []);
    isFromDBRef.current = true;
    setTransactions(balancedTransactions);
    return { added: true, duplicate: false };
  };

  const isReceiptClaimIntent = (message: string) => {
    const compact = message.replace(/\s+/g, '');
    return /(영수증청구|청구해|청구등록|청구리스트|청구목록|청구추가)/.test(compact);
  };

  const isTextLikeFile = (file: File) => {
    const extension = file.name.split('.').pop()?.toLowerCase() || '';
    const textExtensions = ['txt', 'md', 'csv', 'tsv', 'json', 'js', 'ts', 'jsx', 'tsx', 'html', 'css', 'xml'];
    return file.type.startsWith('text/') || ['application/json', 'text/csv'].includes(file.type) || textExtensions.includes(extension);
  };

  const readFileAsDataUrl = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error('파일을 읽지 못했습니다.'));
      reader.readAsDataURL(file);
    });

  const readFileAsText = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('텍스트 파일을 읽지 못했습니다.'));
      reader.readAsText(file, 'utf-8');
    });

  const handleChatImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    if (!file.type.startsWith('image/')) {
      alert('이미지 파일만 첨부할 수 있습니다.');
      return;
    }

    setIsAnalyzingChatAttachment(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);

      const analysis = await analyzeReceiptWithAI(dataUrl) as ReceiptAnalysis | null;
      const looksLikeReceipt = Boolean(
        analysis && (
          Number(analysis.amount || 0) > 0 ||
          Boolean(analysis.purchaseDate) ||
          Boolean(analysis.merchant) ||
          Boolean(analysis.ocrText)
        )
      );

      const receiptRecord: Receipt = {
        id: Date.now(),
        name: file.name,
        user: loginName || '익명',
        date: new Date().toLocaleDateString('ko-KR'),
        dataUrl,
        amount: analysis?.amount || 0,
        items: analysis?.items || '항목 확인 필요',
        purchaseDate: analysis?.purchaseDate || new Date().toLocaleDateString('ko-KR'),
        category: analysis?.category || '기타',
        analyzed: Boolean(analysis),
        merchant: analysis?.merchant,
      };

      if (looksLikeReceipt) {
        await saveReceipt(receiptRecord);
      }

      setChatAttachment({
        kind: looksLikeReceipt ? 'receipt' : 'image',
        name: file.name,
        mimeType: file.type,
        dataUrl,
        size: file.size,
        analysis: analysis || undefined,
        remember: looksLikeReceipt ? rememberReceiptInChat : false,
        summary: looksLikeReceipt ? '영수증으로 분석된 이미지입니다.' : '일반 이미지가 첨부되었습니다.'
      });
    } catch (error) {
      console.error(error);
      alert('이미지 처리 중 오류가 발생했습니다.');
    } finally {
      setIsAnalyzingChatAttachment(false);
    }
  };

  const handleChatFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    setIsAnalyzingChatAttachment(true);
    try {
      const textContent = isTextLikeFile(file)
        ? (await readFileAsText(file)).slice(0, 4000)
        : '';

      setChatAttachment({
        kind: 'file',
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        size: file.size,
        textContent,
        summary: textContent
          ? '텍스트를 읽을 수 있는 파일이라 본문 일부를 AI와 함께 검토합니다.'
          : '이 파일 형식은 본문 자동 추출 없이 이름과 형식만 AI에게 전달합니다.',
        remember: false
      });
    } catch (error) {
      console.error(error);
      alert('파일 첨부 중 오류가 발생했습니다.');
    } finally {
      setIsAnalyzingChatAttachment(false);
    }
  };

  const hasExplicitWriteIntent = (message: string): boolean => {
    const compact = message.replace(/\s+/g, '').toLowerCase();
    return /(업데이트|반영|저장|등록|추가|입력|적용|수정|삭제|생성|장부에넣|장부넣|업로드)/.test(compact);
  };

  const getMissingAdminActionForm = (message: string): null | 'claim' | 'notice' | 'event' | 'vote' => {
    const compact = message.replace(/\s+/g, '').toLowerCase();
    if (!hasExplicitWriteIntent(message)) return null;
    if (/(영수증|청구|receipt|claim)/.test(compact)) return 'claim';
    if (/(투표|vote|설문)/.test(compact)) return 'vote';
    if (/(일정|캘린더|calendar|event)/.test(compact)) return 'event';
    if (/(공지|모임공지|notice|announcement)/.test(compact)) return 'notice';
    return null;
  };

  const openAdminActionForm = (kind: 'claim' | 'notice' | 'event' | 'vote') => {
    if (kind === 'claim') {
      openClaimModalWithDraft({
        content: '',
        amount: 0,
        syncToLedger: true,
        ledgerDate: buildTodayLedgerDate(),
        ledgerMemo: ''
      });
      return '영수증 청구 양식을 열었습니다. 청구 내용, 금액, 구매일을 입력해주세요.';
    }

    setActiveTab('community');
    if (kind === 'notice') {
      setSuggestedNotice({
        user: loginName,
        content: '',
        date: new Date().toISOString().slice(0, 10),
        type: 'general',
        meetingDate: null,
        meetingTime: null,
        meetingLocation: null,
        needsInput: true
      });
      return '공지 등록 양식을 열었습니다. 내용과 날짜를 입력해주세요.';
    }

    if (kind === 'event') {
      setSuggestedEvent({
        user: loginName,
        date: new Date().toISOString().slice(0, 10),
        title: '',
        needsInput: true
      });
      return '일정 등록 양식을 열었습니다. 일정 제목과 날짜를 입력해주세요.';
    }

    setSuggestedVote({
      title: '',
      options: ['', ''],
      createdBy: loginName,
      createdAt: Date.now(),
      active: 1,
      isMeetingVote: false,
      meetingLocation: null,
      needsInput: true
    });
    return '투표 생성 양식을 열었습니다. 투표 제목과 선택지를 입력해주세요.';
  };

  const verifyAdminPassword = async (): Promise<boolean> => {
    if (loginName !== '김봉정') {
      alert('관리자(김봉정)만 이 작업을 수행할 수 있습니다.');
      return false;
    }

    // Check if we already have a verified password in this session
    if (adminPassword) {
      return true;
    }

    const pwd = prompt('데이터베이스 수정 권한 승인을 위해 관리자 비밀번호를 입력하세요.');
    if (!pwd) { alert('승인이 취소되었습니다.'); return false; }
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: pwd })
      });
      const result = await res.json() as any;
      if (!result.success) { alert('비밀번호가 일치하지 않습니다.'); return false; }

      // Store password for subsequent actions in this session
      setAdminPassword(pwd);
      setIsAdmin(true);
      return true;
    } catch (err) {
      alert('인증 서버 통신 오류가 발생했습니다.');
      return false;
    }
  };

  // --- AI Admin Action: Confirm Notice ---
  const handleConfirmNotice = async () => {
    if (!suggestedNotice) return;
    if (!String(suggestedNotice.content || '').trim()) {
      alert('공지 내용을 입력해주세요.');
      return;
    }
    if (!canWriteNotices(loginName)) {
      alert('공지 등록은 김봉정 관리자와 이한욱만 할 수 있습니다.');
      return;
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (isAdmin) {
      const verifiedPassword = await getVerifiedAdminPassword({
        forcePrompt: true,
        promptMessage: 'AI 공지를 등록하려면 관리자 비밀번호를 입력해주세요.'
      });
      if (!verifiedPassword) return;
      headers.Authorization = verifiedPassword;
    } else if (isAdditionalNoticeWriterName(loginName)) {
      headers['X-Notice-Writer'] = loginName;
    }

    try {
      const res = await fetch('/api/notices', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          user: loginName,
          content: suggestedNotice.content,
          date: suggestedNotice.date || new Date().toISOString().slice(0, 10),
          type: suggestedNotice.type || 'general',
          meetingDate: suggestedNotice.meetingDate || null,
          meetingTime: suggestedNotice.meetingTime || null,
          meetingLocation: suggestedNotice.meetingLocation || null
        })
      });
      if (res.ok) {
        const result = await res.json().catch(() => ({}));
        alert(formatKakaoNotificationSummary('공지사항', result));
        fetchNotices();
      } else {
        alert('공지 등록 실패');
      }
    } catch (err) {
      alert('공지 등록 중 오류가 발생했습니다.');
    }
    setSuggestedNotice(null);
  };

  const createNoticeFromAi = async (notice: any, verifiedPassword: string) => {
    const content = String(notice?.content || '').trim();
    if (!content) {
      setSuggestedNotice({
        user: loginName,
        content: '',
        date: notice?.date || new Date().toISOString().slice(0, 10),
        type: notice?.type || 'general',
        meetingDate: notice?.meetingDate || null,
        meetingTime: notice?.meetingTime || null,
        meetingLocation: notice?.meetingLocation || null,
        needsInput: true
      });
      return '공지 내용이 비어 있어 공지 등록 양식을 열었습니다.';
    }

    const response = await fetch('/api/notices', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: verifiedPassword
      },
      body: JSON.stringify({
        user: loginName,
        content,
        date: notice?.date || new Date().toISOString().slice(0, 10),
        type: notice?.type || 'general',
        meetingDate: notice?.meetingDate || null,
        meetingTime: notice?.meetingTime || null,
        meetingLocation: notice?.meetingLocation || null
      })
    });

    if (!response.ok) {
      throw new Error('공지 등록에 실패했습니다.');
    }

    await fetchNotices();
    return notice?.type === 'meeting' ? '모임 공지를 등록했습니다.' : '공지사항을 등록했습니다.';
  };

  // --- AI Admin Action: Confirm Event ---
  const handleConfirmEvent = async () => {
    if (!suggestedEvent) return;
    if (!String(suggestedEvent.title || '').trim() || !String(suggestedEvent.date || '').trim()) {
      alert('일정 제목과 날짜를 입력해주세요.');
      return;
    }
    const verifiedPassword = await getVerifiedAdminPassword();
    if (!verifiedPassword) return;
    try {
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': verifiedPassword
        },
        body: JSON.stringify({
          user: loginName,
          date: suggestedEvent.date,
          title: suggestedEvent.title,
          timestamp: Date.now()
        })
      });
      if (res.ok) {
        const result = await res.json().catch(() => ({}));
        alert(formatKakaoNotificationSummary('일정', result));
        fetchEvents();
      } else {
        alert('일정 등록 실패');
      }
    } catch (err) {
      alert('일정 등록 중 오류가 발생했습니다.');
    }
    setSuggestedEvent(null);
  };

  const createEventFromAi = async (eventPayload: any, verifiedPassword: string) => {
    const title = String(eventPayload?.title || '').trim();
    const date = String(eventPayload?.date || '').trim();
    if (!title || !date) {
      setSuggestedEvent({
        user: loginName,
        title,
        date: date || new Date().toISOString().slice(0, 10),
        needsInput: true
      });
      return '일정 제목 또는 날짜가 부족해 일정 등록 양식을 열었습니다.';
    }

    const response = await fetch('/api/events', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: verifiedPassword
      },
      body: JSON.stringify({
        user: loginName,
        date,
        title
      })
    });

    if (!response.ok) {
      throw new Error('일정 등록에 실패했습니다.');
    }

    await fetchEvents();
    return '일정을 등록했습니다.';
  };

  // --- AI Admin Action: Confirm Vote ---
  const handleConfirmVote = async () => {
    if (!suggestedVote) return;
    const cleanOptions = Array.isArray(suggestedVote.options)
      ? suggestedVote.options.map((option: any) => String(option || '').trim()).filter(Boolean)
      : [];
    if (!String(suggestedVote.title || '').trim() || cleanOptions.length < 2) {
      alert('투표 제목과 선택지 2개 이상을 입력해주세요.');
      return;
    }
    const verifiedPassword = await getVerifiedAdminPassword({
      forcePrompt: true,
      promptMessage: 'AI 일정을 등록하려면 관리자 비밀번호를 입력해주세요.'
    });
    if (!verifiedPassword) return;
    try {
      const res = await fetch('/api/votes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': verifiedPassword
        },
        body: JSON.stringify({
          title: suggestedVote.title,
          options: cleanOptions,
          createdBy: loginName,
          createdAt: Date.now(),
          active: 1,
          isMeetingVote: suggestedVote.isMeetingVote || false,
          meetingLocation: suggestedVote.meetingLocation || null
        })
      });
      if (res.ok) {
        alert('투표가 생성되었습니다!');
      } else {
        alert('투표 생성 실패');
      }
    } catch (err) {
      alert('투표 생성 중 오류가 발생했습니다.');
    }
    setSuggestedVote(null);
  };

  const createVoteFromAi = async (votePayload: any, verifiedPassword: string) => {
    const title = String(votePayload?.title || '').trim();
    const options = Array.isArray(votePayload?.options)
      ? votePayload.options.map((option: any) => String(option || '').trim()).filter(Boolean)
      : [];

    if (!title || options.length < 2) {
      setSuggestedVote({
        title,
        options: options.length > 0 ? options : ['', ''],
        createdBy: loginName,
        createdAt: Date.now(),
        active: 1,
        isMeetingVote: votePayload?.isMeetingVote || false,
        meetingLocation: votePayload?.meetingLocation || null,
        needsInput: true
      });
      return '투표 제목 또는 선택지가 부족해 투표 생성 양식을 열었습니다.';
    }

    const response = await fetch('/api/votes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: verifiedPassword
      },
      body: JSON.stringify({
        title,
        options,
        createdBy: loginName,
        isMeetingVote: votePayload?.isMeetingVote || false,
        meetingLocation: votePayload?.meetingLocation || null,
        anonymous: votePayload?.anonymous || false
      })
    });

    if (!response.ok) {
      throw new Error('투표 생성에 실패했습니다.');
    }

    await fetchNotices();
    return '투표를 생성했습니다.';
  };

  const createClaimFromAi = async (claimPayload: any, verifiedPassword: string) => {
    const content = String(claimPayload?.content || claimPayload?.items || '').trim();
    const amount = Math.round(Number(claimPayload?.amount || 0));
    if (!content || !Number.isFinite(amount) || amount <= 0) {
      openClaimModalWithDraft({
        content,
        amount: Number.isFinite(amount) ? amount : 0,
        syncToLedger: Boolean(claimPayload?.syncToLedger),
        ledgerDate: normalizeLedgerDate(claimPayload?.purchaseDate || claimPayload?.ledgerDate) || buildTodayLedgerDate(),
        ledgerMemo: claimPayload?.ledgerMemo || content
      });
      return '영수증 청구 내용 또는 금액이 부족해 청구 양식을 열었습니다.';
    }

    const response = await fetch('/api/claims', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: verifiedPassword
      },
      body: JSON.stringify({
        user: loginName || '익명',
        content,
        amount,
        receipt_url: claimPayload?.receiptUrl || ''
      })
    });

    if (!response.ok) {
      throw new Error('영수증 청구 등록에 실패했습니다.');
    }

    if (claimPayload?.syncToLedger) {
      await syncClaimToLedger({
        content,
        amount,
        ledgerDate: claimPayload?.ledgerDate || claimPayload?.purchaseDate,
        ledgerMemo: claimPayload?.ledgerMemo || content
      }, verifiedPassword);
    }

    return claimPayload?.syncToLedger ? '영수증 청구와 장부 지출 반영을 완료했습니다.' : '영수증 청구를 등록했습니다.';
  };

  // Quick Prompts (추천 질문)
  const quickPrompts = [
    "미납 현황",
    "잔액 조회",
    "지출 내역",
    "회비 납부 현황",
  ];

  const resolveSelectableMemberName = (value?: string | null) => {
    if (!value) {
      return null;
    }

    const registeredMember = resolveLoginMemberName(value);
    if (registeredMember) {
      return registeredMember;
    }

    const normalizedInput = normalizeMemberName(value);
    if (!normalizedInput) {
      return null;
    }

    return memberOptions.find((memberName) => normalizeMemberName(memberName) === normalizedInput) ?? null;
  };

  const resolveSelectableMemberNameAsync = async (value?: string | null) => {
    const localMatch = resolveSelectableMemberName(value);
    if (localMatch) {
      return localMatch;
    }

    const normalizedInput = normalizeMemberName(value ?? '');
    if (!normalizedInput) {
      return null;
    }

    try {
      const response = await fetch('/api/member-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: value })
      });

      if (!response.ok) {
        return null;
      }

      const payload = await response.json() as { memberName?: string; data?: { memberName?: string } };
      const memberName = String(payload.memberName || payload.data?.memberName || '').trim();
      if (!memberName) {
        return null;
      }

      setMemberOptions((current) => Array.from(new Set([...current, memberName])));
      return memberName;
    } catch (error) {
      console.error('Failed to resolve member login:', error);
      return null;
    }
  };

  // Initialize Data
  useEffect(() => {
    const initializeApp = async () => {
      // 1. Session Check
      const savedUser = await resolveSelectableMemberNameAsync(sessionStorage.getItem('memberName'));
      if (savedUser) {
        setIsLoggedIn(true);
        setLoginName(savedUser);
        setIsAdmin(isAdminMemberName(savedUser));

        // 2. Load User's Chat History
        const userChatHistory = await loadChatHistory(savedUser);
        setChatMessages(userChatHistory);
      }

      // 3. Load Data from D1 / Storage
      setIsLoadingLedger(true);
      try {
        const savedTransactions = await getLedger();
        if (savedTransactions && savedTransactions.length > 0) {
          setTransactions(calculateBalances(savedTransactions));
        }
      } catch (e) {
        console.error("Failed to load initial ledger:", e);
      } finally {
        setIsLoadingLedger(false);
      }
    };

    initializeApp();
  }, []);

  useEffect(() => {
    if (!loginName || chatMessages.length === 0) {
      return;
    }

    saveChatHistory(loginName, chatMessages);
  }, [chatMessages, loginName]);

  useEffect(() => {
    if (!loginName) {
      setReceiptMemories([]);
      return;
    }

    setReceiptMemories(loadReceiptMemories(loginName));
  }, [loginName]);

  useEffect(() => {
    if (!loginName) {
      return;
    }

    saveReceiptMemories(loginName, receiptMemories);
  }, [loginName, receiptMemories]);

  useEffect(() => {
    if (transactions.length > 0) {
      const balance = transactions[0].balance;
      setTotalBalance(isNaN(balance) ? 0 : balance);
    } else {
      setTotalBalance(0);
    }
  }, [transactions]);

  // 탭 전환 시 DB에서 최신 데이터 자동 새로고침 (장부/홈/통계)
  useEffect(() => {
    if (!isLoggedIn) return;
    const tabs = ['home', 'ledger', 'stats'];
    if (!tabs.includes(activeTab)) return;

    const refreshLedger = async () => {
      try {
        const data = await getLedger();
        if (Array.isArray(data) && data.length > 0) {
          isFromDBRef.current = true; // saveLedger 자동 호출 방지
          setTransactions(calculateBalances(data));
        }
      } catch (e) {
        console.warn('[refreshLedger] fetch failed:', e);
      }
    };

    refreshLedger();
  }, [activeTab, isLoggedIn]);

  // Only show greeting if no history exists
  useEffect(() => {
    if (showChat && chatMessages.length === 0) {
      const displayName = NICKNAME_MAP[loginName] || (loginName && loginName.length >= 2
        ? (loginName.length > 2 ? loginName.slice(1) + '이' : loginName)
        : loginName || '친구');

      // 회원별 맞춤 인사 (자연스러운 경상도 반말)
      const personalGreetings: Record<string, string[]> = {
        '이해경': [`루매루매! 오늘 장사는 잘되나?`, `루매루매 왔나~ 요즘 어떻노?`],
        '김봉철': [`처리! 밥은 묵었나?`, `처리 왔나~ 요즘 뭐하노?`],
        '김봉정': [`마스터! 요즘 바쁜가?`, `마스터 왔나~ 오늘 뭐 할끼고?`],
        '배정길': [`배사장! 잘 지내나?`, `배사장 왔나~ 일은 잘 되가나?`],
        '황상호': [`말이네말! 잘 있었나?`, `말이네말 왔나~ 요즘 어떻노?`],
        '곽상태': [`상태! 요새 잘 지내나?`, `상태 왔나~ 밥은 묵었나?`],
        '이한욱': ['회장님 행차하셨나이까?'],
      };

      const greetings = personalGreetings[loginName];
      const greeting = greetings
        ? greetings[Math.floor(Math.random() * greetings.length)]
        : `${displayName} 왔나~ 반갑다!`;

      setChatMessages([{
        id: Date.now(),
        role: 'assistant',
        content: `${greeting}\n뭐 궁금한 거 있으면 물어봐라~`,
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

  useEffect(() => {
    if (!isLoggedIn || !loginName || isLoadingLedger || !isNoticesLoaded) return;
    if (loginNotificationCheckedRef.current) return;

    loginNotificationCheckedRef.current = true;
    checkLoginNotifications(loginName);
  }, [isLoggedIn, loginName, isLoadingLedger, isNoticesLoaded, transactions, notices]);

  const handleLogin = async () => {
    try {
      // 배팅 전용 6명(여자)은 사이좋게 회원도 부인도 아님 → 메인앱 입장 거부.
      // (배팅게임 /bat 은 독립 워커라 거기서 이름만으로 별도 참여)
      if (isBettingOnlyMember(loginName)) {
        setLoginError('회원이 아닙니다. 입장할 수 없습니다.');
        return;
      }

      const memberName = await resolveSelectableMemberNameAsync(loginName);
      if (!memberName) {
        setLoginError('입력한 이름을 다시 확인해주세요.');
        return;
      }

      let adminPassword: string | null = null;

      if (isAdminMemberName(memberName)) {
        const password = prompt('관리자(김봉정) 로그인입니다. 관리자 비밀번호를 입력해주세요.');
        if (!password) {
          setLoginError('관리자 로그인 확인이 취소되었습니다.');
          return;
        }

        try {
          const response = await fetch('/api/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password })
          });

          if (!response.ok) {
            setLoginError('인증 서버 통신 오류가 발생했습니다.');
            return;
          }

          const result = await response.json() as any;

          if (!result.success) {
            setLoginError('관리자 비밀번호가 일치하지 않습니다.');
            return;
          }

          adminPassword = password;
        } catch (error) {
          console.error('Auth error:', error);
          setLoginError('인증 서버와 통신할 수 없습니다. 다시 시도해주세요.');
          return;
        }
      }

      // 모든 검증 완료 후 상태 업데이트
      setLoginError('');
      setIsLoggedIn(true);
      setLoginName(memberName);
      setIsAdmin(isAdminMemberName(memberName));

      // 비밀번호는 저장하지 않음 (매번 재입력)

      // 저장소 업데이트
      sessionStorage.setItem('memberName', memberName);
      document.cookie = `jot_user=${encodeURIComponent(memberName)}; path=/; max-age=86400; Secure; SameSite=Strict`;

      // 채팅 히스토리 로드
      const userChatHistory = await loadChatHistory(memberName);
      setChatMessages(userChatHistory);
      clearChatAttachment();

      // 알림 상태 초기화
      loginNotificationCheckedRef.current = false;
      setFilterContent(memberName);

      // 활동 로그
      try {
        await logActivity('LOGIN', { member: memberName }, memberName);
      } catch (e) {
        console.warn('Failed to log activity:', e);
      }

      // 배팅 모드면 /bat으로 리다이렉트
      if (isBattingMode) {
        window.location.href = '/bat';
      }
    } catch (error) {
      console.error('Login error:', error);
      setLoginError('로그인 처리 중 예기치 않은 오류가 발생했습니다.');
    }
  };

  const handleLogout = () => {
    const currentMember = loginName;
    if (currentMember) {
      void logActivity('LOGOUT', { member: currentMember }, currentMember);
    }

    // 쿠키 삭제
    document.cookie = 'jot_user=; path=/; max-age=0; Secure; SameSite=Strict';
    setIsLoggedIn(false);
    setIsAdmin(false);
    setAdminPassword(null);
    setReceiptMemories([]);
    clearChatAttachment();
    sessionStorage.removeItem('memberName');
    loginNotificationCheckedRef.current = false;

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
      let newTransactions = processExcelData(rawData);
      let usedOpenRouter = false;

      try {
        const aiTransactions = await normalizeLedgerUpdateWithOpenRouter(rawData);
        if (aiTransactions.length >= newTransactions.length) {
          newTransactions = aiTransactions;
          usedOpenRouter = true;
        }
      } catch (aiError) {
        console.warn('OpenRouter ledger normalization failed, using local parser:', aiError);
      }

      if (newTransactions.length === 0) {
        alert("유효한 데이터가 없습니다.");
        return;
      }

      // Normalize content (김봉정계비 → 김봉정, 이금자 → 배정길, 등)
      newTransactions = newTransactions.map(tx => ({
        ...tx,
        content: CONTENT_NORMALIZE_MAP[tx.content] || tx.content
      }));

      const mergedByKey = new Map<string, Transaction>();

      for (const transaction of transactions) {
        mergedByKey.set(getTransactionMergeKey(transaction), transaction);
      }

      for (const transaction of newTransactions) {
        mergedByKey.set(getTransactionMergeKey(transaction), transaction);
      }

      const merged = calculateBalances(Array.from(mergedByKey.values()));

    const verifiedPassword = await getVerifiedAdminPassword({
      forcePrompt: true,
      promptMessage: '거래내역 장부를 저장하려면 관리자 비밀번호를 입력해주세요.'
    });
      if (!verifiedPassword) {
        return;
      }

      setTransactions(merged);
      await saveLedger(merged, false, verifiedPassword);

      // 최신 거래 날짜 및 시간 표시
      const latestTx = merged[0];
      const now = new Date();
      const updateTime = now.toISOString().replace('T', ' ').substring(0, 19);

      alert(`데이터가 ${merged.length}건으로 업데이트 되었습니다.\n\n정규화 엔진: ${usedOpenRouter ? 'OpenRouter openai/gpt-oss-120b' : '로컬 파서'}\n최종 입금 내역 업데이트 기준일: ${latestTx?.date || 'N/A'} ${latestTx?.transactionTime || ''}\n시스템 업데이트 시간: ${updateTime}`);
    } catch (error) {
      alert("데이터 처리 중 오류가 발생했습니다.");
      console.error(error);
    }
  };

  const handleEditTransaction = async (updatedTx: Transaction) => {
    const updatedList = transactions.map(t => t.id === updatedTx.id ? updatedTx : t);
    const verifiedPassword = await getVerifiedAdminPassword({
      forcePrompt: true,
      promptMessage: '장부 수정을 저장하려면 관리자 비밀번호를 입력해주세요.'
    });
    if (!verifiedPassword) {
      return;
    }

    setTransactions(updatedList);
    await saveLedger(updatedList, false, verifiedPassword);
  };

  const handleUpdateTransactions = async (updatedList: Transaction[]): Promise<boolean> => {
    try {
      // Normalize content before saving
      const normalized = updatedList.map(tx => ({
        ...tx,
        content: CONTENT_NORMALIZE_MAP[tx.content] || tx.content
      }));

      const verifiedPassword = await getVerifiedAdminPassword({
        forcePrompt: true,
        promptMessage: '거래내역을 저장하려면 관리자 비밀번호를 입력해주세요.'
      });
      if (!verifiedPassword) {
        return false;
      }

      const balanced = calculateBalances(normalized);
      setTransactions(balanced);

      // DB 저장 후 localStorage 완전 초기화 (오래된 캐시 제거)
      await saveLedger(balanced, false, verifiedPassword);
      localStorage.removeItem('jot_ledger'); // DB 저장 완료 후 캐시 제거

      return true;
    } catch (error) {
      console.error('Failed to update transactions:', error);
      alert('거래내역 저장에 실패했습니다.');
      return false;
    }
  };

  // Login Overlay (SOL Style)
  if (!isLoggedIn) {
    return (
      <div className="app-login-bg relative flex min-h-[100svh] items-center justify-center overflow-hidden px-5 py-6">
        <div className="pointer-events-none absolute -left-24 -top-20 h-64 w-64 rounded-full bg-[#FEE500]/45 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 -right-20 h-80 w-80 rounded-full bg-[#03C75A]/35 blur-3xl" />
        <div className="relative w-full max-w-[380px] overflow-hidden rounded-[30px] border border-[#03C75A]/20 bg-white/[0.94] p-5 text-center shadow-[0_32px_90px_rgba(15,23,42,0.16)] ring-1 ring-white/80 backdrop-blur-2xl animate-fade-in-up sm:p-6">
          <div className="mx-auto mb-5 flex h-[60px] w-[60px] items-center justify-center rounded-[22px] bg-slate-950 text-[#FEE500] shadow-[0_14px_30px_rgba(15,23,42,0.18)]">
            <span className="material-icons-round text-[32px]">lock_open</span>
          </div>
          <p className="mb-2 text-[11px] font-black uppercase tracking-[0.26em] text-[#03C75A]">{isBattingMode ? '⚽ World Cup' : 'Private Ledger App'}</p>
          <h1 className="mb-2 text-[32px] font-black leading-none tracking-tight text-slate-950">
            {isBattingMode ? '사이좋계 월드컵 이벤트' : '사이좋계'}
          </h1>
          <p className="mb-6 text-sm font-bold leading-relaxed text-slate-500">
            {isBattingMode ? (
              <>한국 vs 남아공<br />⚽ 쿼터별 골 예측 게임</>
            ) : (
              <>함께 쓰는 장부, 일정, 공지를<br />한 화면에서 빠르게 확인합니다.</>
            )}
          </p>

          <input
            type="text"
            value={loginName}
            onChange={(e) => setLoginName(e.target.value)}
            placeholder="실명을 입력하세요"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            className="mb-3 w-full rounded-[18px] border border-[#03C75A]/25 bg-white px-4 py-4 text-center text-base font-black text-slate-950 outline-none transition-all placeholder:font-black placeholder:text-slate-400 focus:border-[#03C75A] focus:shadow-[0_0_0_4px_rgba(3,199,90,0.13)]"
            onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
          />
          {loginError && <p className="mb-3 text-xs font-medium text-red-500">{loginError}</p>}

          <button
            onClick={handleLogin}
            className="w-full rounded-[18px] bg-slate-950 py-4 text-base font-black text-[#FEE500] shadow-[0_16px_32px_rgba(15,23,42,0.20)] transition-all active:scale-[0.98] hover:bg-slate-900"
            style={{ color: '#FEE500', fontWeight: 900 }}
          >
            입장하기
          </button>
          <div className="mt-5 grid grid-cols-3 gap-2 text-left">
            {[
              ['장부', '잔액 확인', 'bg-[#FFF8B5] text-slate-950 border-[#FEE500]'],
              ['모임', '공지 공유', 'bg-[#F7FBF8] text-slate-950 border-[#03C75A]/20'],
              ['청구', '영수증 등록', 'bg-[#F8FFE7] text-slate-950 border-lime-200'],
            ].map(([title, subtitle, chipClass]) => (
              <div key={title} className={`rounded-[16px] border p-3 ${chipClass}`}>
                <p className="text-xs font-black text-slate-900">{title}</p>
                <p className="mt-1 text-[10px] font-black text-[#03C75A]">{subtitle}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Navigation Items
  const navItems = [
    { id: 'home', icon: 'home', label: '홈' },
    { id: 'ledger', icon: 'account_balance_wallet', label: '장부' },
    { id: 'chat', image: '/dad_dancing.png', label: '봉구' },
    { id: 'stats', icon: 'pie_chart', label: '통계' },
    { id: 'all', icon: 'menu', label: '전체' },
  ];

  const handleSendMessage = async (directText?: string) => {
    const rawText = directText ?? chatInput;
    const trimmedText = rawText.trim();
    const attachmentToSend = chatAttachment
      ? {
        ...chatAttachment,
        remember: chatAttachment.kind === 'receipt' ? rememberReceiptInChat : false
      }
      : null;

    if ((!trimmedText && !attachmentToSend) || isTyping) return;

    const promptText = trimmedText || (
      attachmentToSend?.kind === 'receipt'
        ? '이 영수증 내용을 검토해줘.'
        : attachmentToSend?.kind === 'image'
          ? '이 이미지를 참고해서 답해줘.'
          : attachmentToSend?.kind === 'file'
            ? '이 첨부 파일을 참고해서 정리해줘.'
            : ''
    );

    const userMsg: ChatMessage = {
      id: Date.now(),
      role: 'user',
      content: promptText,
      timestamp: new Date().toLocaleTimeString(),
      attachment: attachmentToSend || undefined
    };

    const updatedMessages = [...chatMessages, userMsg];
    setChatMessages(prev => [...prev, userMsg]);
    setChatInput('');
    clearChatAttachment();
    setIsTyping(true);

    try {
      // 항상 최신 DB 데이터로 AI context 생성 (캐시된 state 대신 실시간 fetch)
      let freshTransactions = transactions;
      try {
        const freshRes = await fetch('/api/ledger');
        if (freshRes.ok) {
          const freshData = await freshRes.json() as any;
          if (Array.isArray(freshData) && freshData.length > 0) {
            freshTransactions = calculateBalances(freshData);
            isFromDBRef.current = true;
            setTransactions(freshTransactions); // 화면 상태도 최신화
          }
        }
      } catch (fetchErr) {
        console.warn('Fresh ledger fetch failed, using cached state:', fetchErr);
      }

      if (attachmentToSend?.kind === 'receipt' && isReceiptClaimIntent(promptText)) {
        if (!attachmentToSend.analysis?.amount) {
          setChatMessages(prev => [...prev, {
            id: Date.now() + 1,
            role: 'assistant',
            content: '첨부한 영수증에서 금액을 정확히 읽지 못했습니다. 금액을 텍스트로 같이 적어주거나 다시 선명한 사진으로 올려주세요.',
            timestamp: new Date().toLocaleTimeString()
          }]);
          return;
        }

        const claimContent = deriveReceiptClaimContent(promptText, attachmentToSend);
        try {
          const created = await createClaimRecord({
            content: claimContent,
            amount: attachmentToSend.analysis.amount,
            receiptUrl: attachmentToSend.dataUrl,
            ledgerDate: attachmentToSend.analysis.purchaseDate,
            ledgerMemo: claimContent,
            syncToLedger: true
          }, '채팅에서 영수증 청구를 등록하려면 관리자 비밀번호를 입력해주세요.');
          if (!created) {
            setChatMessages(prev => [...prev, {
              id: Date.now() + 2,
              role: 'assistant',
              content: '관리자 비밀번호 확인이 취소되어 영수증 청구를 등록하지 않았습니다.',
              timestamp: new Date().toLocaleTimeString()
            }]);
            return;
          }
        } catch (error: any) {
          setChatMessages(prev => [...prev, {
            id: Date.now() + 2,
            role: 'assistant',
            content: error?.message || '영수증 청구 등록 중 오류가 발생했습니다.',
            timestamp: new Date().toLocaleTimeString()
          }]);
          return;
        }

        if (attachmentToSend.remember) {
          rememberChatReceipt(attachmentToSend, claimContent);
        }

        setChatMessages(prev => [...prev, {
          id: Date.now() + 2,
          role: 'assistant',
          content: [
            '영수증 청구를 등록했습니다.',
            `- 청구 내역: ${claimContent}`,
            `- 금액: ₩${attachmentToSend.analysis.amount.toLocaleString()}`,
            `- 구매일: ${attachmentToSend.analysis.purchaseDate || '확인 필요'}`,
            attachmentToSend.analysis.items ? `- 분석 항목: ${attachmentToSend.analysis.items}` : ''
          ].filter(Boolean).join('\n'),
          timestamp: new Date().toLocaleTimeString()
        }]);
        return;
      }

      let importedTransactions = detectLedgerTransactionsFromChat(trimmedText);
      let usedOpenRouterForChatLedger = false;

      if (trimmedText.length > 20 && (trimmedText.includes('장부') || trimmedText.includes('거래') || trimmedText.includes('입금') || trimmedText.includes('출금') || trimmedText.includes('\t') || trimmedText.split('\n').length >= 2)) {
        try {
          const aiTransactions = await normalizeLedgerUpdateWithOpenRouter(trimmedText);
          if (aiTransactions.length >= importedTransactions.length) {
            importedTransactions = aiTransactions;
            usedOpenRouterForChatLedger = true;
          }
        } catch (aiError) {
          console.warn('OpenRouter chat ledger normalization failed, using local parser:', aiError);
        }
      }

      if (importedTransactions.length > 0) {
        const shouldWriteLedger = hasExplicitWriteIntent(trimmedText);
        const verifiedPassword = shouldWriteLedger ? await getVerifiedAdminPassword({
          forcePrompt: true,
          promptMessage: 'AI 채팅에서 입출금 엑셀 내역으로 장부를 업데이트하려면 관리자 비밀번호를 다시 입력해주세요.'
        }) : null;

        if (shouldWriteLedger && !verifiedPassword) {
          setChatMessages(prev => [...prev, {
            id: Date.now() + 1,
            role: 'assistant',
            content: '관리자 비밀번호 확인이 취소되어 장부 업데이트를 진행하지 않았습니다.',
            timestamp: new Date().toLocaleTimeString()
          }]);
          return;
        }

        const validTransactions = importedTransactions.filter(tx => !isFutureLedgerDate(tx.date));
        const skippedFutureCount = importedTransactions.length - validTransactions.length;
        const mergeResult = mergeTransactionsWithoutDuplicates(freshTransactions, validTransactions);
        const merged = calculateBalances(mergeResult.merged);
        const { added, duplicates } = mergeResult;

        if (shouldWriteLedger && added.length > 0) {
          isFromDBRef.current = true;
          setTransactions(merged);
          await saveLedger(merged, false, verifiedPassword);
        }

        const previewTransactions = (added.length > 0 ? added : validTransactions).slice(0, 10).map(tx => ({
          date: tx.date,
          time: tx.transactionTime || '',
          member: tx.content,
          rawContent: tx.rawContent,
          deposit: tx.deposit,
          withdrawal: tx.withdrawal,
          memo: tx.memo || ''
        }));

        const assistantLines = [
          '엑셀 입출금 내역을 검토했습니다.',
          `- 정규화 엔진: ${usedOpenRouterForChatLedger ? 'OpenRouter openai/gpt-oss-120b' : '로컬 파서'}`,
          `- 파싱 성공: ${importedTransactions.length}건`,
          `- 신규 반영: ${added.length}건`,
          `- 중복 유지: ${duplicates.length}건`
        ];

        if (skippedFutureCount > 0) {
          assistantLines.push(`- 미래 날짜 제외: ${skippedFutureCount}건`);
        }

        assistantLines.push(`- 장부 총 건수: ${merged.length}건`);
        assistantLines.push(`- 최신 기준일: ${merged[0]?.date || '-'}`);
        if (!shouldWriteLedger) {
          assistantLines.push('- 검토만 진행했고 장부에는 아직 반영하지 않았습니다.');
          assistantLines.push('- "장부 업데이트", "반영", "저장", "등록"처럼 실제 반영 요청이 있을 때만 비밀번호를 묻고 저장합니다.');
        }

        assistantLines.push('');
        assistantLines.push('```json');
        assistantLines.push(JSON.stringify(previewTransactions, null, 2));
        assistantLines.push('```');

        setChatMessages(prev => [...prev, {
          id: Date.now() + 2,
          role: 'assistant',
          content: assistantLines.join('\n'),
          timestamp: new Date().toLocaleTimeString()
        }]);
        return;
      }

      const summaryContext = `${getPaymentSummaryForAI(freshTransactions, loginName)}${buildReceiptMemoryContext()}${buildReceiptAttachmentContext(attachmentToSend)}`;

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
      const validHistory = [...updatedMessages].filter((msg, index) => !(index === 0 && msg.role === 'assistant'));

      let currentProvider = aiProvider;
      let stream;

      stream = streamChatResponse(validHistory, promptText, currentProvider, summaryContext, loginName || 'Guest');

      let fullAnswer = "";
      for await (const chunk of stream) {
        fullAnswer += chunk;
        setChatMessages(prev => prev.map(msg =>
          msg.id === aiMsgId ? { ...msg, content: fullAnswer } : msg
        ));
      }

      if (attachmentToSend?.kind === 'receipt' && attachmentToSend?.remember) {
        rememberChatReceipt(attachmentToSend, promptText);
      }

      await finishResponse(fullAnswer, aiMsgId, updatedMessages, promptText);
      // Fallback logic moved to outer catch.
    } catch (err: any) {
      handleChatError(err, (chatMessages.filter(m => m.role === 'assistant').slice(-1)[0]?.id ?? Date.now()));
    } finally {
      setIsTyping(false);
    }
  };

  const finishResponse = async (fullAnswer: string, aiMsgId: number, updatedMessages: ChatMessage[], userPrompt: string) => {
    try {
      // Find ALL JSON blocks in the response that look like actual data (contains specific keys)
      // Extract everything that looks like a JSON object first
      const potentialJsonBlocks = fullAnswer.match(/\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g) || [];

      // Filter the blocks to only those that actually parse and contain our target keys
      const jsonMatches = potentialJsonBlocks.filter(block => {
        try {
          const parsed = JSON.parse(block);
          return parsed.isTransaction || parsed.isLedgerBatch || Array.isArray(parsed.transactions) || parsed.isNotice || parsed.isEvent || parsed.isVote || parsed.isClaim;
        } catch (e) {
          return false;
        }
      });

      // JSON 블록이 없으면 DB 수정 작업이 아니므로 관리자 권한 확인 생략
      if (!jsonMatches || jsonMatches.length === 0) {
        const missingForm = getMissingAdminActionForm(userPrompt);
        if (missingForm) {
          if (loginName !== '김봉정') {
            setChatMessages(prev => prev.map(msg =>
              msg.id === aiMsgId ? { ...msg, content: `${fullAnswer}\n\n관리자만 등록 양식을 열 수 있습니다.` } : msg
            ));
            return;
          }

          const verifiedFormPassword = await getVerifiedAdminPassword({
            forcePrompt: true,
            promptMessage: 'AI를 통해 관리자 등록 양식을 열려면 관리자 비밀번호를 입력해주세요.'
          });
          if (!verifiedFormPassword) {
            setChatMessages(prev => prev.map(msg =>
              msg.id === aiMsgId ? { ...msg, content: `${fullAnswer}\n\n관리자 비밀번호 확인이 취소되어 양식을 열지 않았습니다.` } : msg
            ));
            return;
          }

          const formMessage = openAdminActionForm(missingForm);
          setChatMessages(prev => prev.map(msg =>
            msg.id === aiMsgId ? { ...msg, content: `${fullAnswer}\n\n${formMessage}` } : msg
          ));
        }
        return;
      }

      if (!hasExplicitWriteIntent(userPrompt)) {
        return;
      }

      // 먼저 관리자 권한 확인
      if (loginName !== '김봉정') {
        alert('관리자(김봉정)만 데이터 수정 작업을 수행할 수 있습니다.');
        return;
      }

      let verifiedPassword: string | null | undefined;
      const getAiWritePassword = async () => {
        if (verifiedPassword !== undefined) {
          return verifiedPassword;
        }

        verifiedPassword = await getVerifiedAdminPassword({
          forcePrompt: true,
          promptMessage: 'AI가 추출한 등록/수정 작업을 실행하려면 관리자 비밀번호를 다시 입력해주세요.'
        });

        if (!verifiedPassword) {
          alert('관리자 비밀번호가 일치하지 않습니다. 데이터 수정이 취소되었습니다.');
        }

        return verifiedPassword;
      };

      if (jsonMatches) {
        for (const jsonStr of jsonMatches) {
          try {
            const parsed = JSON.parse(jsonStr);

            // 날짜 형식 변환: YY.MM.DD → YYYY-MM-DD
            const formatDate = (dateStr: string): string => {
              if (!dateStr || !dateStr.includes('.')) return dateStr;
              const parts = dateStr.split('.');
              if (parts.length >= 2) {
                const yy = parseInt(parts[0], 10);
                let yyyy = yy < 100 ? 2000 + yy : yy;
                if (yyyy < 100) yyyy += 2000; // 2000년도 이전은 2000을 더함
                const mm = parts[1].padStart(2, '0');
                const dd = parts[2] ? parts[2].padStart(2, '0') : '01';
                return `${yyyy}-${mm}-${dd}`;
              }
              return dateStr;
            };

            // isTransaction 처리
            const extractedTransactions = extractTransactionsFromAiPayload(parsed, Date.now());
            if (!parsed.isTransaction && extractedTransactions.length > 0) {
              const validTransactions = extractedTransactions.filter(tx => !isFutureLedgerDate(tx.date));
              if (validTransactions.length !== extractedTransactions.length) {
                alert('誘몃옒 ?좎쭨 嫄곕옒?뒗 ?깅줉???섏? ?딆뒿?덈떎.');
              }

              const { merged, added } = mergeTransactionsWithoutDuplicates(transactions, validTransactions);
              if (added.length > 0) {
                const nextVerifiedPassword = await getAiWritePassword();
                if (!nextVerifiedPassword) {
                  return;
                }
                isFromDBRef.current = true;
                setTransactions(merged);
                await saveLedger(merged, false, nextVerifiedPassword);
              }
              continue;
            }

            if (parsed.isTransaction) {
              if (extractedTransactions.length > 0) {
                const validTransactions = extractedTransactions.filter(tx => !isFutureLedgerDate(tx.date));
                if (validTransactions.length !== extractedTransactions.length) {
                  alert('誘몃옒 ?좎쭨 嫄곕옒?뒗 ?깅줉???섏? ?딆뒿?덈떎.');
                }

                const { merged, added } = mergeTransactionsWithoutDuplicates(transactions, validTransactions);
                if (added.length > 0) {
                  const nextVerifiedPassword = await getAiWritePassword();
                  if (!nextVerifiedPassword) {
                    return;
                  }
                  isFromDBRef.current = true;
                  setTransactions(merged);
                  await saveLedger(merged, false, nextVerifiedPassword);
                }
                continue;
              }

              const txDateStr = formatDate(parsed.date || new Date().toISOString().slice(0, 10));
              const txDateObj = new Date(txDateStr);
              const todayObj = new Date();
              todayObj.setHours(0, 0, 0, 0);

              if (txDateObj > todayObj) {
                alert(`미래 날짜(${txDateStr})의 거래는 등록할 수 없습니다.`);
                return;
              }

              const tx: Transaction = {
                id: Date.now(),
                date: txDateStr,
                content: mapContent(parsed.content || ''),
                deposit: parsed.type === 'deposit' ? parsed.amount : 0,
                withdrawal: parsed.type === 'withdrawal' ? parsed.amount : 0,
                balance: 0, // balance는 calculateBalances에서 재계산됨
                rawContent: '',
                memo: ''
              };
              // DB에 저장 (동기 balance 계산 후 setTransactions로 자동 재계산)
              try {
                const nextVerifiedPassword = await getAiWritePassword();
                if (!nextVerifiedPassword) {
                  return;
                }
                await saveLedger([tx, ...transactions], false, nextVerifiedPassword);
              } catch (err) {
                console.error('Transaction save failed:', err);
              }
            }

            // isNotice 처리
            if (parsed.isNotice) {
              const nextVerifiedPassword = await getAiWritePassword();
              if (!nextVerifiedPassword) {
                return;
              }
              const resultMessage = await createNoticeFromAi({
                ...parsed,
                date: formatDate(parsed.date || new Date().toISOString().slice(0, 10)),
                meetingDate: parsed.meetingDate ? formatDate(parsed.meetingDate) : null
              }, nextVerifiedPassword);
              setChatMessages(prev => prev.map(msg =>
                msg.id === aiMsgId ? { ...msg, content: `${msg.content}\n\n${resultMessage}` } : msg
              ));
              continue;
            }

            // isEvent 처리
            if (parsed.isEvent) {
              const nextVerifiedPassword = await getAiWritePassword();
              if (!nextVerifiedPassword) {
                return;
              }
              const resultMessage = await createEventFromAi({
                ...parsed,
                date: formatDate(parsed.date || new Date().toISOString().slice(0, 10))
              }, nextVerifiedPassword);
              setChatMessages(prev => prev.map(msg =>
                msg.id === aiMsgId ? { ...msg, content: `${msg.content}\n\n${resultMessage}` } : msg
              ));
              continue;
            }

            // isVote 처리
            if (parsed.isVote) {
              const nextVerifiedPassword = await getAiWritePassword();
              if (!nextVerifiedPassword) {
                return;
              }
              const resultMessage = await createVoteFromAi(parsed, nextVerifiedPassword);
              setChatMessages(prev => prev.map(msg =>
                msg.id === aiMsgId ? { ...msg, content: `${msg.content}\n\n${resultMessage}` } : msg
              ));
              continue;
            }

            // isClaim 처리
            if (parsed.isClaim) {
              const nextVerifiedPassword = await getAiWritePassword();
              if (!nextVerifiedPassword) {
                return;
              }
              const resultMessage = await createClaimFromAi(parsed, nextVerifiedPassword);
              setChatMessages(prev => prev.map(msg =>
                msg.id === aiMsgId ? { ...msg, content: `${msg.content}\n\n${resultMessage}` } : msg
              ));
              continue;
            }
          } catch (innerE) { /* skip non-JSON matches */ }
        }
      }
    } catch (e) { }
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
    clearChatAttachment();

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
    <div className="app-desktop-bg flex min-h-screen justify-center font-sans text-slate-900">
      <div className={`relative flex h-[100svh] w-full max-w-md flex-col overflow-hidden border-x border-white/60 bg-app-surface shadow-[0_0_46px_rgba(15,23,42,0.16)] ${activeTab === 'home' ? 'show-ads' : ''}`}>

        {/* Global Header (SOL Style: Centered Title) */}
        <header className="sticky top-0 z-40 flex h-14 shrink-0 items-center justify-center border-b border-slate-200/60 bg-white/[0.88] backdrop-blur-2xl">
          <div className="absolute left-4 flex items-center gap-1">
            {/* Logo - 클릭 시 홈으로 이동 */}
            <button
              onClick={() => setActiveTab('home')}
              className="flex h-10 w-10 items-center justify-center rounded-[15px] bg-slate-950 text-yellow-300 shadow-[0_10px_20px_rgba(15,23,42,0.16)] transition-all active:scale-95"
              title="홈으로"
            >
              <img src="/logo.png" alt="사이좋계" className="h-6 w-6 object-contain" />
            </button>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-emerald-100/80 bg-white/[0.72] px-3.5 py-1.5 shadow-[0_7px_18px_rgba(15,23,42,0.045)] ring-1 ring-white/70">
            <span className="material-icons-round text-[18px] text-emerald-700">
              {activeTab === 'home' ? 'home' :
                activeTab === 'ledger' ? 'account_balance_wallet' :
                  activeTab === 'stats' ? 'pie_chart' :
                    activeTab === 'community' ? 'forum' :
                      activeTab === 'admin' ? 'settings' : 'apps'}
            </span>
            <h1 className="text-[13px] font-black tracking-tight text-slate-950">
              {activeTab === 'home' ? '사이좋계' :
                activeTab === 'ledger' ? '장부내역' :
                  activeTab === 'stats' ? '자산분석' :
                    activeTab === 'community' ? '공지/영수증' :
                      activeTab === 'admin' ? '관리자' : '전체메뉴'}
            </h1>
          </div>

          <div className="absolute right-4 flex items-center gap-2">
            {isLoggedIn && loginName && (
              <div className="px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/60 ring-1 ring-emerald-100/50">
                <span className="text-[12px] font-bold text-emerald-800 tracking-tight">
                  {NICKNAME_MAP[loginName] || loginName}
                </span>
              </div>
            )}
            <button
              onClick={handleLogout}
              className="flex h-10 w-10 items-center justify-center rounded-[15px] bg-white/[0.76] text-slate-400 shadow-sm ring-1 ring-emerald-100/80 transition-colors hover:text-emerald-600 active:scale-95"
              title="로그아웃"
            >
              <span className="material-icons-round text-[22px]">logout</span>
            </button>
          </div>

        </header>

        {/* Global Filter Bar - Only for Ledger Tab */}
        {
          activeTab === 'ledger' && (() => {
            const years = Array.from(new Set(transactions.map(t => {
              const parsed = parseTransactionDate(t.date);
              return parsed ? String(parsed.year) : '2026';
            }))).sort().reverse();
            const months = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
            const isFiltered = filterType !== 'all' || filterYear !== 'all' || filterMonth !== 'all' || filterContent !== 'all';

            return (
              <div className="sticky top-16 z-30 border-b border-emerald-100/60 bg-gradient-to-b from-white/95 to-emerald-50/30 px-4 py-3 shadow-sm backdrop-blur-xl">
                {/* Header */}
                <div className="flex justify-between items-center mb-3 px-1">
                  <div className="flex items-center gap-2">
                    <span className="material-icons-round text-base text-emerald-700">filter_list</span>
                    <span className="text-xs font-black text-slate-950 tracking-wide uppercase">필터</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {/* Type Toggle: 입금/출금/전체 */}
                    <div className="flex items-center bg-slate-100 p-0.5 rounded-full gap-0.5">
                      {['all', 'deposit', 'withdrawal'].map(type => (
                        <button
                          key={type}
                          onClick={() => setFilterType(type as any)}
                          className={`px-2.5 py-1.5 rounded-full text-[10px] font-bold transition-all duration-200 ${
                            filterType === type
                              ? (type === 'deposit'
                                ? 'bg-emerald-500 text-white shadow-md'
                                : type === 'withdrawal'
                                ? 'bg-rose-500 text-white shadow-md'
                                : 'bg-slate-950 text-white shadow-md')
                              : 'text-slate-600 hover:text-slate-950'
                          }`}>
                          {type === 'all' ? '전체' : type === 'deposit' ? '입금' : '출금'}
                        </button>
                      ))}
                    </div>
                    {isFiltered && (
                      <button
                        onClick={() => { setFilterYear('all'); setFilterMonth('all'); setFilterContent('all'); setFilterType('all'); setActiveFilterDropdown(null); }}
                        className="text-[10px] bg-rose-100 text-rose-600 px-2.5 py-1.5 rounded-full font-black hover:bg-rose-200 transition-all duration-200 uppercase tracking-wide"
                      >
                        초기화
                      </button>
                    )}
                  </div>
                </div>

                {/* 3 Dropdown Buttons Row */}
                <div className="flex gap-2">
                  <button
                    onClick={() => setActiveFilterDropdown(activeFilterDropdown === 'year' ? null : 'year')}
                    className={`flex-1 flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-bold border-2 transition-all duration-200 ${
                      activeFilterDropdown === 'year'
                        ? 'bg-emerald-100 border-emerald-400 text-emerald-800 shadow-md'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-200'
                    }`}>
                    <span>{filterYear === 'all' ? '연도' : `${filterYear}년`}</span>
                    <span className="material-icons-round text-sm">{activeFilterDropdown === 'year' ? 'expand_less' : 'expand_more'}</span>
                  </button>
                  <button
                    onClick={() => setActiveFilterDropdown(activeFilterDropdown === 'month' ? null : 'month')}
                    className={`flex-1 flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-bold border-2 transition-all duration-200 ${
                      activeFilterDropdown === 'month'
                        ? 'bg-blue-100 border-blue-400 text-blue-800 shadow-md'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-blue-200'
                    }`}>
                    <span>{filterMonth === 'all' ? '월' : `${filterMonth}월`}</span>
                    <span className="material-icons-round text-sm">{activeFilterDropdown === 'month' ? 'expand_less' : 'expand_more'}</span>
                  </button>
                  <button
                    onClick={() => setActiveFilterDropdown(activeFilterDropdown === 'member' ? null : 'member')}
                    className={`flex-1 flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-bold border-2 transition-all duration-200 ${
                      activeFilterDropdown === 'member'
                        ? 'bg-amber-100 border-amber-400 text-amber-800 shadow-md'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-amber-200'
                    }`}>
                    <span className="truncate max-w-[70px]">{filterContent === 'all' ? '회원' : filterContent}</span>
                    <span className="material-icons-round text-sm">{activeFilterDropdown === 'member' ? 'expand_less' : 'expand_more'}</span>
                  </button>
                </div>

                {/* Dropdown Menus */}
                {activeFilterDropdown && (
                  <div className="absolute left-0 right-0 top-full mt-2 px-3 z-50">
                    <div className="bg-white border-2 border-slate-100 shadow-2xl rounded-3xl p-3 max-h-[60vh] overflow-y-auto w-full animate-fade-in-down grid gap-1.5 grid-cols-2">
                      {activeFilterDropdown === 'year' && (
                        <>
                          <button onClick={() => { setFilterYear('all'); setActiveFilterDropdown(null); }} className={`col-span-2 px-3 py-3 rounded-2xl text-sm font-bold text-center transition-all duration-150 ${filterYear === 'all' ? 'bg-gradient-to-r from-emerald-500 to-emerald-600 text-white shadow-lg' : 'bg-slate-50 text-slate-700 hover:bg-slate-100 active:scale-95'}`}>전체 연도</button>
                          {years.map(year => (
                            <button key={year} onClick={() => { setFilterYear(year); setActiveFilterDropdown(null); }} className={`col-span-1 px-3 py-2.5 rounded-xl text-sm font-bold text-center transition-all duration-150 ${filterYear === year ? 'bg-emerald-500 text-white shadow-md' : 'bg-slate-50 text-slate-600 hover:bg-slate-100 active:scale-95'}`}>{year}년</button>
                          ))}
                        </>
                      )}
                      {activeFilterDropdown === 'month' && (
                        <>
                          <button onClick={() => { setFilterMonth('all'); setActiveFilterDropdown(null); }} className={`col-span-2 px-3 py-3 rounded-2xl text-sm font-bold text-center transition-all duration-150 ${filterMonth === 'all' ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg' : 'bg-slate-50 text-slate-700 hover:bg-slate-100 active:scale-95'}`}>전체 월</button>
                          {months.map(month => (
                            <button key={month} onClick={() => { setFilterMonth(month); setActiveFilterDropdown(null); }} className={`col-span-1 px-3 py-2.5 rounded-xl text-sm font-bold text-center transition-all duration-150 ${filterMonth === month ? 'bg-blue-500 text-white shadow-md' : 'bg-slate-50 text-slate-600 hover:bg-slate-100 active:scale-95'}`}>{month}월</button>
                          ))}
                        </>
                      )}
                      {activeFilterDropdown === 'member' && (
                        <>
                          <button onClick={() => { setFilterContent('all'); setActiveFilterDropdown(null); }} className={`col-span-2 px-3 py-3 rounded-2xl text-sm font-bold text-center transition-all duration-150 ${filterContent === 'all' ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-white shadow-lg' : 'bg-slate-50 text-slate-700 hover:bg-slate-100 active:scale-95'}`}>전체 멤버</button>
                          {REGULAR_MEMBER_NAMES.map(name => (
                            <button key={name} onClick={() => { setFilterContent(name); setActiveFilterDropdown(null); }} className={`col-span-1 px-3 py-2.5 rounded-xl text-sm font-bold text-center transition-all duration-150 ${filterContent === name ? 'bg-amber-500 text-white shadow-md' : 'bg-slate-50 text-slate-600 hover:bg-slate-100 active:scale-95'}`}>{name}</button>
                          ))}
                        </>
                      )}
                    </div>
                  </div>
                )}

                {/* Backdrop overlay for closing dropdown */}
                {activeFilterDropdown && (
                  <div className="fixed inset-0 z-40" onClick={() => setActiveFilterDropdown(null)}></div>
                )}
              </div>
            );
          })()
        }


        {/* Main Content - Active Tab Based Rendering */}
        <div className="flex-1 overflow-y-auto bg-app-surface no-scrollbar">
          {activeTab === 'home' && (
            <HomeGrid
              onNavigate={(tab) => {
                if (tab === 'admin') {
                  openAdminPanel('upload');
                  return;
                }
                setActiveTab(tab);
              }}
              onShowAdminArchitecture={() => openAdminPanel('architecture')}
              onShowClaims={() => openClaimModalWithDraft(null)}
              onShowInstall={() => setShowAppInstallGuide(true)}
              onShowBetting={() => setShowBattingModal(true)}
              isAdmin={isAdmin}
              transactions={transactions}
              loginName={loginName}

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
              onEditTransaction={handleEditTransaction}
              onUpdateTransactions={handleUpdateTransactions}
              filterYear={filterYear}
              filterMonth={filterMonth}
              filterContent={filterContent}
              filterType={filterType}
              setFilterYear={setFilterYear}
              setFilterMonth={setFilterMonth}
              setFilterContent={setFilterContent}
              setFilterType={setFilterType}
              currentUser={loginName}
            />
          )}

          {activeTab === 'stats' && (
            <Statistics transactions={transactions} />
          )}

          {activeTab === 'community' && (
            <Community
              notices={notices}
              currentUser={loginName}
              isAdmin={isAdmin}
              getVerifiedAdminPassword={getVerifiedAdminPassword}
              onRefreshNotices={fetchNotices}
              onQueueClaimFromReceipt={(receipt) => openClaimModalWithDraft(buildClaimDraftFromReceipt(receipt))}
              onDeleteAllNotices={handleDeleteAllNotices}
            />
          )}

          {activeTab === 'admin' && isAdmin && (
            <AdminPanel
              onUpdateData={handleUpdateData}
              onShowChatLogs={openAdminLogs}
              initialView={adminInitialView}
            />
          )}

          {activeTab === 'all' && (
            <div className="space-y-3 px-4 py-4 animate-fade-in">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.22em] text-emerald-700/60">ALL MENU</p>
                <h2 className="mt-1 text-lg font-black text-slate-950">전체 메뉴</h2>
              </div>
              {[
                { icon: 'account_balance_wallet', label: '장부 보기', tab: 'ledger', color: 'text-emerald-700', bg: 'bg-emerald-50' },
                { icon: 'pie_chart', label: '통계 분석', tab: 'stats', color: 'text-yellow-700', bg: 'bg-yellow-50' },
                { icon: 'sports_soccer', label: '경기 배팅', tab: 'batting', color: 'text-orange-700', bg: 'bg-orange-50' },
                { icon: 'forum', label: '공지/영수증', tab: 'community', color: 'text-green-700', bg: 'bg-green-50' },
                { icon: 'celebration', label: '이벤트/캘린더', tab: 'calendar', color: 'text-lime-700', bg: 'bg-lime-50' },
                { icon: 'calculate', label: '월별 정산', tab: 'settlement', color: 'text-emerald-700', bg: 'bg-emerald-50' },
                { icon: 'menu_book', label: '사용 매뉴얼', tab: 'usage', color: 'text-slate-950', bg: 'bg-yellow-50' },
              ].map(item => (
                <button
                  key={item.tab}
                  onClick={() => {
                    if (item.tab === 'calendar') setShowCalendar(true);
                    else if (item.tab === 'settlement') setShowSettlement(true);
                    else if (item.tab === 'usage') setShowUsage(true);
                    else setActiveTab(item.tab as any);
                  }}
                  className="group flex w-full items-center gap-3 rounded-[20px] border border-white/85 bg-white/[0.84] p-3.5 text-left shadow-[0_14px_35px_rgba(15,23,42,0.06)] ring-1 ring-emerald-100/55 backdrop-blur-xl transition-all hover:-translate-y-0.5 hover:shadow-[0_18px_40px_rgba(15,23,42,0.10)] active:scale-[0.98]"
                >
                  <div className={`flex h-10 w-10 items-center justify-center rounded-[15px] ${item.bg}`}>
                    <span className={`material-icons-round text-[22px] ${item.color}`}>{item.icon}</span>
                  </div>
                  <span className="text-sm font-black text-slate-800">{item.label}</span>
                  <span className="material-icons-round ml-auto text-emerald-600/35 transition-transform group-hover:translate-x-0.5">chevron_right</span>
                </button>
              ))}
              {isAdmin && (
                <>
                  <button
                    onClick={() => openAdminPanel('upload')}
                    className="group flex w-full items-center gap-3 rounded-[20px] border border-white/85 bg-white/[0.84] p-3.5 text-left shadow-[0_14px_35px_rgba(15,23,42,0.06)] ring-1 ring-emerald-100/55 backdrop-blur-xl transition-all hover:-translate-y-0.5 hover:shadow-[0_18px_40px_rgba(15,23,42,0.10)] active:scale-[0.98]"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-[15px] bg-slate-950">
                      <span className="material-icons-round text-[22px] text-yellow-300">admin_panel_settings</span>
                    </div>
                    <span className="text-sm font-black text-slate-800">관리자 패널</span>
                    <span className="material-icons-round ml-auto text-emerald-600/35 transition-transform group-hover:translate-x-0.5">chevron_right</span>
                  </button>
                  <button
                    onClick={() => openAdminPanel('architecture')}
                    className="group flex w-full items-center gap-3 rounded-[20px] border border-white/85 bg-white/[0.84] p-3.5 text-left shadow-[0_14px_35px_rgba(15,23,42,0.06)] ring-1 ring-emerald-100/55 backdrop-blur-xl transition-all hover:-translate-y-0.5 hover:shadow-[0_18px_40px_rgba(15,23,42,0.10)] active:scale-[0.98]"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-[15px] bg-emerald-50">
                      <span className="material-icons-round text-[22px] text-emerald-700">account_tree</span>
                    </div>
                    <span className="text-sm font-black text-slate-800">프로젝트 구조 문서</span>
                    <span className="material-icons-round ml-auto text-emerald-600/35 transition-transform group-hover:translate-x-0.5">chevron_right</span>
                  </button>
                  <button
                    onClick={() => { void openAdminLogs(); }}
                    className="group flex w-full items-center gap-3 rounded-[20px] border border-white/85 bg-white/[0.84] p-3.5 text-left shadow-[0_14px_35px_rgba(15,23,42,0.06)] ring-1 ring-emerald-100/55 backdrop-blur-xl transition-all hover:-translate-y-0.5 hover:shadow-[0_18px_40px_rgba(15,23,42,0.10)] active:scale-[0.98]"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-[15px] bg-yellow-50">
                      <span className="material-icons-round text-[22px] text-yellow-700">chat</span>
                    </div>
                    <span className="text-sm font-black text-slate-800">심층 채팅 로그</span>
                    <span className="material-icons-round ml-auto text-emerald-600/35 transition-transform group-hover:translate-x-0.5">chevron_right</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>
        {/* Chat Mobile-Frame Overlay */}
        {
          showChat && (
            <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/45 p-0 backdrop-blur-sm animate-fade-in sm:p-5">
              <div className="relative flex h-[100svh] w-full max-w-[430px] flex-col overflow-hidden bg-gray-50 shadow-[0_28px_90px_rgba(15,23,42,0.35)] sm:h-[min(860px,calc(100svh-40px))] sm:rounded-[32px] sm:border sm:border-white/70">
              <div className="sticky top-0 z-20 shrink-0 shadow-sm">
                <header className="h-12 bg-slate-950 flex items-center justify-between px-3 text-[#FEE500]">
                  <div className="flex items-center gap-2">
                    <span className="material-icons-round text-lg">psychology</span>
                    <span className="font-bold text-[13px]">봉구와 대화</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        handleClearChat();
                      }}
                      className="flex h-9 items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-2.5 text-[10px] font-bold transition-all hover:bg-white/20 active:bg-white/30"
                      title="대화 지우기"
                    >
                      <span className="material-icons-round text-sm">delete_sweep</span>
                      기록 삭제
                    </button>
                    <button onClick={() => setShowChat(false)} className="ml-1 flex h-9 w-11 items-center justify-center rounded-xl bg-white/10 text-white transition-all shadow-lg hover:bg-white/20 active:bg-white/30">
                      <span className="material-icons-round text-xl">close</span>
                    </button>
                  </div>
                </header>

                <div className="flex gap-1.5 overflow-x-auto border-b border-[#03C75A]/15 bg-white/95 px-3 py-1.5 backdrop-blur-md no-scrollbar">
                  {
                    quickPrompts.map((prompt, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleSendMessage(prompt)}
                        disabled={isTyping}
                        className="shrink-0 rounded-full border border-[#03C75A]/20 bg-[#F7FBF8] px-2.5 py-1 text-[11px] font-black text-[#03C75A] transition-all hover:bg-emerald-50 active:bg-emerald-100 disabled:opacity-50"
                      >
                        {prompt}
                      </button>
                    ))
                  }
                </div>
              </div>

              <div className="flex flex-1 flex-col space-y-3 overflow-y-auto bg-[#F7FBF8] px-3 pt-3 pb-28 no-scrollbar">
                {chatMessages.length === 0 && (
                  <div className="mt-2 rounded-2xl border border-gray-100 bg-white p-4 text-center shadow-sm">
                    <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-purple-600">
                      <span className="material-icons-round text-xl text-white">psychology</span>
                    </div>
                    <p className="text-[13px] leading-relaxed text-gray-700">
                      <span className="font-bold text-blue-600">{loginName || '손님'}</span>! 나 <span className="font-bold text-purple-600">봉구</span>다~ 👋<br />
                      궁금한 거 있으면 바로 물어봐라!<br />
                      위에 추천 질문 눌러도 된다~
                    </p>
                  </div>
                )}
                {chatMessages.map(msg => (
                  <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[80%] group relative`}>
                      {msg.attachment && (
                        <div className="mb-2">
                          <ChatAttachmentCard attachment={msg.attachment} compact />
                        </div>
                      )}
                      <div className={`px-4 py-3 rounded-2xl text-sm shadow-sm ${msg.role === 'user'
                        ? 'bg-[#FEE500] text-slate-950 rounded-tr-none border border-[#E7D200]'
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

              <div className="sticky bottom-0 z-20 shrink-0 bg-gradient-to-t from-[#F7FBF8] via-[#F7FBF8] to-transparent px-3 pb-2 pt-3">
                <div className="rounded-[22px] border border-white/70 bg-white/95 px-3 py-2.5 backdrop-blur-xl shadow-[0_-8px_24px_rgba(15,23,42,0.10)]">
                  {chatAttachment && (
                    <div className="mb-2">
                      <ChatAttachmentCard attachment={chatAttachment} compact />
                    </div>
                  )}
                  {isAnalyzingChatAttachment && (
                    <div className="mb-2 rounded-2xl border border-blue-100 bg-blue-50 px-4 py-2.5 text-xs font-bold text-blue-600">
                      첨부한 이미지나 파일을 준비하고 있습니다...
                    </div>
                  )}
                  <div className="flex items-end gap-2">
                    <input
                      ref={chatImageInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleChatImageUpload}
                      className="hidden"
                    />
                    <input
                      ref={chatFileInputRef}
                      type="file"
                      accept=".txt,.md,.csv,.tsv,.json,.js,.ts,.jsx,.tsx,.html,.css,.xml,.pdf,.xls,.xlsx,.doc,.docx,.hwp"
                      onChange={handleChatFileUpload}
                      className="hidden"
                    />
                    <button
                      onClick={() => chatImageInputRef.current?.click()}
                      disabled={isTyping || isAnalyzingChatAttachment}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 transition-all active:scale-95 disabled:opacity-50"
                      title="이미지 첨부"
                    >
                      <span className="material-icons-round">image</span>
                    </button>
                    <button
                      onClick={() => chatFileInputRef.current?.click()}
                      disabled={isTyping || isAnalyzingChatAttachment}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 transition-all active:scale-95 disabled:opacity-50"
                      title="파일 첨부"
                    >
                      <span className="material-icons-round">attach_file</span>
                    </button>
                    <div className="flex-1 rounded-2xl bg-gray-50 px-3 py-2">
                      <textarea
                        ref={chatInputRef}
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                            e.preventDefault();
                            handleSendMessage();
                          }
                        }}
                        placeholder="엑셀 표를 붙여넣거나 이미지·파일을 첨부해 대화하세요. 전송은 Ctrl+Enter 입니다."
                        className="min-h-[64px] w-full resize-none border-none bg-transparent px-1 py-1 text-sm outline-none"
                        disabled={isTyping}
                        rows={3}
                      />
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          {chatAttachment?.kind === 'receipt' && (
                            <label className="flex items-center gap-2 text-[11px] font-bold text-slate-500">
                              <input
                                type="checkbox"
                                checked={rememberReceiptInChat}
                                onChange={(e) => setRememberReceiptInChat(e.target.checked)}
                                className="h-4 w-4 rounded border-gray-300 text-blue-600"
                              />
                              영수증 분석 기억하기
                            </label>
                          )}
                          {chatAttachment?.kind === 'receipt' && chatAttachment.analysis?.amount ? (
                            <button
                              onClick={() => openClaimModalWithDraft(buildClaimDraftFromReceipt({
                                amount: chatAttachment.analysis?.amount,
                                purchaseDate: chatAttachment.analysis?.purchaseDate,
                                items: chatAttachment.analysis?.items,
                                dataUrl: chatAttachment.dataUrl,
                                merchant: chatAttachment.analysis?.merchant,
                              }))}
                              className="rounded-full bg-blue-100 px-3 py-1.5 text-[11px] font-black text-blue-700"
                            >
                              영수증 청구
                            </button>
                          ) : null}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-bold text-slate-400">줄바꿈은 Enter, 전송은 Ctrl+Enter</span>
                          {chatAttachment && (
                            <button
                              onClick={clearChatAttachment}
                              className="text-[11px] font-bold text-slate-400 hover:text-slate-600"
                            >
                              첨부 지우기
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => handleSendMessage()}
                      disabled={isTyping || (!chatInput.trim() && !chatAttachment)}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-200 transition-all active:scale-95 disabled:opacity-50"
                    >
                      <span className="material-icons-round">send</span>
                    </button>
                  </div>
                </div>
              </div>
              </div>
            </div>
          )
        }

        {/* AI Notice Confirmation Modal */}
        {suggestedNotice && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm animate-fade-in">
            <div className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl animate-scale-in">
              <div className="text-center mb-4">
                <div className="w-14 h-14 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-3">
                  <span className="material-icons-round text-3xl">campaign</span>
                </div>
                <h3 className="text-lg font-bold text-gray-800">공지사항 등록</h3>
                <p className="text-xs text-gray-500 mt-1">AI가 공지 등록을 요청합니다.</p>
              </div>
              <div className="bg-gray-50 p-4 rounded-xl space-y-2 mb-4 border border-gray-100">
                <label className="block text-xs font-bold text-gray-500">
                  내용
                  <textarea
                    value={suggestedNotice.content || ''}
                    onChange={(event) => setSuggestedNotice({ ...suggestedNotice, content: event.target.value })}
                    rows={4}
                    className="mt-1 w-full rounded-xl bg-white p-3 text-sm font-bold text-gray-800 outline-none ring-1 ring-gray-200"
                    placeholder="공지 내용을 입력하세요"
                  />
                </label>
                <label className="block text-xs font-bold text-gray-500">
                  날짜
                  <input
                    type="date"
                    value={String(suggestedNotice.date || '').slice(0, 10)}
                    onChange={(event) => setSuggestedNotice({ ...suggestedNotice, date: event.target.value })}
                    className="mt-1 w-full rounded-xl bg-white p-3 text-sm font-bold text-gray-800 outline-none ring-1 ring-gray-200"
                  />
                </label>
                <label className="block text-xs font-bold text-gray-500">
                  유형
                  <select
                    value={suggestedNotice.type || 'general'}
                    onChange={(event) => setSuggestedNotice({ ...suggestedNotice, type: event.target.value })}
                    className="mt-1 w-full rounded-xl bg-white p-3 text-sm font-bold text-gray-800 outline-none ring-1 ring-gray-200"
                  >
                    <option value="general">일반공지</option>
                    <option value="meeting">모임공지</option>
                  </select>
                </label>
                {suggestedNotice.type === 'meeting' && (
                  <div className="grid grid-cols-1 gap-2">
                    <input
                      type="date"
                      value={String(suggestedNotice.meetingDate || '').slice(0, 10)}
                      onChange={(event) => setSuggestedNotice({ ...suggestedNotice, meetingDate: event.target.value })}
                      className="rounded-xl bg-white p-3 text-sm font-bold text-gray-800 outline-none ring-1 ring-gray-200"
                      placeholder="모임 날짜"
                    />
                    <input
                      type="time"
                      value={suggestedNotice.meetingTime || ''}
                      onChange={(event) => setSuggestedNotice({ ...suggestedNotice, meetingTime: event.target.value })}
                      className="rounded-xl bg-white p-3 text-sm font-bold text-gray-800 outline-none ring-1 ring-gray-200"
                    />
                    <input
                      type="text"
                      value={suggestedNotice.meetingLocation || ''}
                      onChange={(event) => setSuggestedNotice({ ...suggestedNotice, meetingLocation: event.target.value })}
                      className="rounded-xl bg-white p-3 text-sm font-bold text-gray-800 outline-none ring-1 ring-gray-200"
                      placeholder="모임 장소"
                    />
                  </div>
                )}
              </div>
              <div className="flex gap-3">
                <button onClick={() => setSuggestedNotice(null)} className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold rounded-xl transition-colors">취소</button>
                <button onClick={handleConfirmNotice} className="flex-1 py-3 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-xl shadow-lg transition-all active:scale-95">등록</button>
              </div>
            </div>
          </div>
        )}

        {/* AI Event Confirmation Modal */}
        {suggestedEvent && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm animate-fade-in">
            <div className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl animate-scale-in">
              <div className="text-center mb-4">
                <div className="w-14 h-14 bg-pink-100 text-pink-600 rounded-full flex items-center justify-center mx-auto mb-3">
                  <span className="material-icons-round text-3xl">event</span>
                </div>
                <h3 className="text-lg font-bold text-gray-800">일정 등록</h3>
                <p className="text-xs text-gray-500 mt-1">AI가 일정 등록을 요청합니다.</p>
              </div>
              <div className="bg-gray-50 p-4 rounded-xl space-y-2 mb-4 border border-gray-100">
                <label className="block text-xs font-bold text-gray-500">
                  제목
                  <input
                    type="text"
                    value={suggestedEvent.title || ''}
                    onChange={(event) => setSuggestedEvent({ ...suggestedEvent, title: event.target.value })}
                    className="mt-1 w-full rounded-xl bg-white p-3 text-sm font-bold text-gray-800 outline-none ring-1 ring-gray-200"
                    placeholder="일정 제목"
                  />
                </label>
                <label className="block text-xs font-bold text-gray-500">
                  날짜
                  <input
                    type="date"
                    value={String(suggestedEvent.date || '').slice(0, 10)}
                    onChange={(event) => setSuggestedEvent({ ...suggestedEvent, date: event.target.value })}
                    className="mt-1 w-full rounded-xl bg-white p-3 text-sm font-bold text-gray-800 outline-none ring-1 ring-gray-200"
                  />
                </label>
              </div>
              <div className="flex gap-3">
                <button onClick={() => setSuggestedEvent(null)} className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold rounded-xl transition-colors">취소</button>
                <button onClick={handleConfirmEvent} className="flex-1 py-3 bg-pink-500 hover:bg-pink-600 text-white font-bold rounded-xl shadow-lg transition-all active:scale-95">등록</button>
              </div>
            </div>
          </div>
        )}

        {/* AI Vote Confirmation Modal */}
        {suggestedVote && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm animate-fade-in">
            <div className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl animate-scale-in">
              <div className="text-center mb-4">
                <div className="w-14 h-14 bg-purple-100 text-purple-600 rounded-full flex items-center justify-center mx-auto mb-3">
                  <span className="material-icons-round text-3xl">how_to_vote</span>
                </div>
                <h3 className="text-lg font-bold text-gray-800">투표 생성</h3>
                <p className="text-xs text-gray-500 mt-1">AI가 투표 생성을 요청합니다.</p>
              </div>
              <div className="bg-gray-50 p-4 rounded-xl space-y-2 mb-4 border border-gray-100">
                <label className="block text-xs font-bold text-gray-500">
                  주제
                  <input
                    type="text"
                    value={suggestedVote.title || ''}
                    onChange={(event) => setSuggestedVote({ ...suggestedVote, title: event.target.value })}
                    className="mt-1 w-full rounded-xl bg-white p-3 text-sm font-bold text-gray-800 outline-none ring-1 ring-gray-200"
                    placeholder="투표 주제"
                  />
                </label>
                <div className="text-sm text-gray-500 mt-2">선택지:</div>
                {(suggestedVote.options || ['', '']).map((opt: string, i: number) => (
                  <input
                    key={i}
                    type="text"
                    value={opt}
                    onChange={(event) => {
                      const nextOptions = [...(suggestedVote.options || [])];
                      nextOptions[i] = event.target.value;
                      setSuggestedVote({ ...suggestedVote, options: nextOptions });
                    }}
                    className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-bold text-gray-700 outline-none"
                    placeholder={`선택지 ${i + 1}`}
                  />
                ))}
                <button
                  onClick={() => setSuggestedVote({ ...suggestedVote, options: [...(suggestedVote.options || []), ''] })}
                  className="w-full rounded-lg bg-purple-50 px-3 py-2 text-xs font-bold text-purple-600"
                >
                  선택지 추가
                </button>
              </div>
              <div className="flex gap-3">
                <button onClick={() => setSuggestedVote(null)} className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold rounded-xl transition-colors">취소</button>
                <button onClick={handleConfirmVote} className="flex-1 py-3 bg-purple-500 hover:bg-purple-600 text-white font-bold rounded-xl shadow-lg transition-all active:scale-95">생성</button>
              </div>
            </div>
          </div>
        )}

        {/* Admin Auth Modal for Ledger Edits */}
        {
          showAdminAuth && (
            <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/45 p-6 backdrop-blur-sm animate-fade-in">
              <div className="w-full max-w-sm rounded-[28px] border border-white/80 bg-white/[0.92] p-5 shadow-[0_28px_80px_rgba(15,23,42,0.24)] ring-1 ring-emerald-100/70 backdrop-blur-xl animate-scale-in">
                <div className="text-center mb-6">
                  <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-[20px] bg-slate-950 shadow-lg shadow-emerald-200/50">
                    <span className="material-icons-round text-3xl text-yellow-300">admin_panel_settings</span>
                  </div>
                  <h3 className="text-xl font-black text-slate-950">관리자 인증</h3>
                  <p className="mt-1 text-sm font-semibold text-slate-500">장부 수정은 총무님만 가능합니다.</p>
                </div>

                <div className="mb-6">
                  <input
                    type="password"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={adminPassword}
                    onChange={(e) => { setAdminPassword(e.target.value); setAdminAuthError(''); }}
                    placeholder="관리자 비밀번호"
                    className="w-full rounded-[18px] border border-emerald-100 bg-white/[0.78] px-4 py-3 text-center text-lg font-black tracking-widest text-slate-900 outline-none transition-all focus:border-emerald-400 focus:bg-white focus:shadow-[0_0_0_4px_rgba(34,197,94,0.14)]"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        // Verify password
                        fetch('/api/auth', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ password: adminPassword })
                        }).then(r => r.json()).then((result: any) => {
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
                    className="flex-1 rounded-[16px] border border-emerald-100 bg-white py-3 font-black text-slate-500 transition-colors hover:bg-emerald-50"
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
                        const result = await res.json() as any;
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
                    className="flex-1 rounded-[16px] bg-slate-950 py-3 font-black text-yellow-300 shadow-lg shadow-emerald-200/60 transition-all hover:bg-slate-900 active:scale-95"
                  >
                    인증
                  </button>
                </div>
              </div>
            </div>
          )
        }

        {/* Notification Modal */}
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
                        <div className="flex justify-between items-center mt-3 pt-2 border-t border-gray-50">
                          <span className="text-[10px] font-bold text-gray-400">{notice.user}</span>
                          <span className="text-[10px] text-gray-400">{notice.date}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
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

        {/* Active Users Status (Mini) */}
        {isLoggedIn && activeUsers.length > 0 && (
          <div className="fixed bottom-[75px] left-0 right-0 z-40 flex justify-center pointer-events-none">
            <div className="bg-white/60 backdrop-blur-md px-3 py-1 rounded-full border border-gray-100 shadow-sm flex items-center gap-2 animate-fade-in">
              <div className="flex -space-x-1">
                {activeUsers.slice(0, 3).map((user, idx) => (
                  <div key={idx} className="w-5 h-5 rounded-full bg-blue-100 border border-white flex items-center justify-center text-[8px] font-bold text-blue-600">
                    {user.slice(1, 3)}
                  </div>
                ))}
                {activeUsers.length > 3 && (
                  <div className="w-5 h-5 rounded-full bg-gray-100 border border-white flex items-center justify-center text-[8px] font-bold text-gray-500">
                    +{activeUsers.length - 3}
                  </div>
                )}
              </div>
              <span className="text-[10px] font-bold text-gray-400">
                {activeUsers.length}명 접속 중
              </span>
            </div>
          </div>
        )}

        {/* Fixed Bottom Navigation */}
        <div className="fixed bottom-0 left-0 right-0 z-50 safe-area-inset-bottom pointer-events-none">
          <div className="mx-auto max-w-md px-3 pb-3 pointer-events-auto">
          <div className="flex h-[62px] items-center justify-between rounded-[23px] border border-emerald-100/80 bg-white/[0.92] px-2.5 py-1.5 shadow-[0_-7px_30px_rgba(15,23,42,0.12)] backdrop-blur-2xl">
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
                className={`group relative flex h-full flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl transition-all duration-300 ${activeTab === item.id ? 'text-slate-950' : 'text-slate-400'}`}
              >
                <div className={`relative flex h-8 w-8 items-center justify-center rounded-[14px] transition-all duration-300 ${activeTab === item.id ? 'bg-slate-950 text-yellow-300 shadow-[0_8px_18px_rgba(15,23,42,0.20)]' : 'bg-transparent'}`}>
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.label}
                      className={`h-[24px] w-[24px] object-contain ${activeTab === item.id ? 'scale-105' : ''} transition-all duration-300`}
                    />
                  ) : (
                    <span className={`material-icons-round text-[22px] transition-all duration-300 ${activeTab === item.id ? 'scale-100' : 'text-slate-400'}`}>{item.icon}</span>
                  )}
                </div>
                <span className={`text-[10px] font-black leading-none ${activeTab === item.id ? 'text-slate-950' : 'text-slate-400'}`}>{item.label}</span>
              </button>
            ))}
          </div>
          </div>
        </div>


        {/* Claim Modal Rendering */}
        {showClaimModal && (
            <ClaimModal
              onClose={() => {
                setShowClaimModal(false);
                setClaimDraft(null);
            }}
            loginName={loginName}
            isAdmin={isAdmin}
            initialDraft={claimDraft}
            getVerifiedAdminPassword={getVerifiedAdminPassword}
            onSyncToLedger={syncClaimToLedger}
          />
        )}

        {/* Admin Chat Logs Rendering */}
        {showAdminChatLogs && (
          <AdminChatLogs
            show={showAdminChatLogs}
            isAdmin={isAdmin}
            adminPassword={adminPassword || ''}
            onClose={() => setShowAdminChatLogs(false)}
          />
        )}


        {/* Global Modals Moved from HomeGrid for perfect stacking */}
        {
          showCalendar && (
            <CalendarView
              transactions={transactions}
              notices={notices}
              events={events}
              onClose={() => setShowCalendar(false)}
              currentUser={loginName}
              isAdmin={isAdmin}
              getVerifiedAdminPassword={getVerifiedAdminPassword}
              onRefreshEvents={fetchEvents}
            />
          )
        }

        {
          showUsage && (
            <UsageGuide onClose={() => setShowUsage(false)} />
          )
        }

        {
          showSettlement && (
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
                  const grouped: Record<string, { year: number; month: number; total: number; items: Transaction[] }> = {};
                  transactions.forEach(tx => {
                    if (tx.withdrawal > 0) {
                      const parsed = parseTransactionDate(tx.date);
                      if (!parsed) {
                        return;
                      }

                      const monthKey = `${parsed.year}.${String(parsed.month).padStart(2, '0')}`;
                      if (!grouped[monthKey]) {
                        grouped[monthKey] = {
                          year: parsed.year,
                          month: parsed.month,
                          total: 0,
                          items: []
                        };
                      }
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
                    <div key={month} className="rounded-[28px] border border-gray-100 bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,0.06)]">
                      <div className="mb-4 flex items-center justify-between border-b border-gray-100 pb-3">
                        <h3 className="text-lg font-black tracking-tighter text-slate-900 sm:text-[28px]">
                          {data.year}.{String(data.month).padStart(2, '0')} 지출
                        </h3>
                        <span className="text-xl font-black tracking-tighter text-red-500">
                          -₩{data.total.toLocaleString()}
                        </span>
                      </div>
                      <div className="space-y-5">
                        {[...data.items]
                          .sort((left, right) => right.id - left.id)
                          .map(tx => (
                          <div key={tx.id} className="flex items-start justify-between gap-4">
                            <div className="min-w-0 flex-1">
                              <span className="block text-base font-black leading-tight text-slate-800">
                                {getLedgerTransactionTitle(tx)}
                              </span>
                              <span className="mt-1 block text-[11px] font-semibold text-slate-400">
                                {tx.date}
                              </span>
                            </div>
                            <span className="whitespace-nowrap pt-1 text-lg font-semibold tracking-tight text-slate-600">
                              ₩{tx.withdrawal.toLocaleString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ));
                })()}
              </div>
            </div>
          )
        }

        {/* Betting Modal - 홈 진입 시 팝업 */}
        {showBattingModal && (
          <BattingModal isOpen={showBattingModal} onClose={() => setShowBattingModal(false)} />
        )}

        {/* App Install Guide Modal */}
        {
          showAppInstallGuide && (
            <AppInstallGuide
              isOpen={showAppInstallGuide}
              onClose={() => setShowAppInstallGuide(false)}
              onInstallApp={() => {
                const event = new Event('beforeinstallprompt');
                window.dispatchEvent(event);
              }}
            />
          )
        }

        {/* Global Footer: Active Users Indicator */}
        {isLoggedIn && activeUsers.length > 0 && (
          <div className="sticky bottom-0 z-40 bg-white border-t border-gray-100 px-4 py-3 pb-safe shadow-[0_-4px_20px_-10px_rgba(0,0,0,0.05)]">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              <span className="shrink-0 text-[10px] font-bold text-gray-400 uppercase tracking-wider bg-gray-50 px-2 py-1 rounded-full">접속중</span>
              <div className="flex items-center gap-1.5 flex-1">
                {activeUsers.map((user, idx) => (
                  <div key={idx} className={`shrink-0 flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full border ${user === loginName ? 'border-blue-200 bg-blue-50 text-blue-700' : 'border-gray-200 bg-white text-gray-600'}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${user === loginName ? 'bg-blue-500 animate-pulse' : 'bg-emerald-400'}`}></span>
                    {user === loginName ? '나' : (NICKNAME_MAP[user] || user)}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div >
    </div >
  );
}
