import React, { useEffect, useState, useMemo, useCallback } from 'react';
import AdminArchitectureMap from './AdminArchitectureMap';

interface Props {
  onUpdateData: (rawData: string) => Promise<void>;
  onShowChatLogs?: () => void; // Keeping for compatibility, though we integrate directly
  initialView?: AdminPanelView;
}

export type AdminPanelView = 'upload' | 'logs' | 'manage' | 'architecture';

interface NoticeItem {
  id: number;
  user: string;
  content: string;
  date: string;
  type?: 'general' | 'meeting' | 'meeting_popup';
  meetingDate?: string;
  meetingTime?: string;
  meetingLocation?: string;
  expiredAt?: number;
  settlementData?: string; // JSON string of SettlementItem[]
  receiptUrls?: string;    // JSON string of string[] (Base64)
  targetAmount?: number;
  memberCount?: number;
  perMemberAmount?: number;
}

interface EventItem {
  id: number;
  user: string;
  title: string;
  date: string;
}

interface VoteItem {
  id: number;
  title: string;
  createdBy: string;
  active: boolean;
  isMeetingVote: boolean;
  meetingLocation?: string;
  options: Array<{ id: string; label: string; voters: string[] }>;
}

interface MemberItem {
  id: number;
  name: string;
}

interface ActivityLogRecord {
  id: number;
  user: string;
  action: string;
  metadata?: string | null;
  timestamp: number;
}

interface ChatLogRecord {
  id: number;
  user: string;
  role: 'user' | 'assistant' | 'assistant_chunk';
  content: string;
  provider?: string | null;
  timestamp: number;
}

interface SettlementItem {
  item: string;
  amount: number;
  note: string;
}

const readList = async <T,>(response: Response): Promise<T[]> => {
  const payload = await response.json() as T[] | { data?: T[] };
  return Array.isArray(payload) ? payload : (payload.data || []);
};

const formatTimestamp = (value: number) =>
  new Date(value).toLocaleString('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });

const parseMetadata = (value?: string | null) => {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
};

const getActionLabel = (action: string) => {
  switch (action) {
    case 'TAB_CHANGE': return '화면 이동';
    case 'LOGIN': return '로그인';
    case 'LOGOUT': return '로그아웃';
    case 'presence': return '접속 상태 유지';
    case 'CLAIM_SUBMIT': return '영수증 청구';
    case 'VOTE_SUBMIT': return '투표 참여';
    case 'NOTICE_CREATE': return '공지 등록';
    case 'EVENT_CREATE': return '일정 추가';
    case 'LOGS_CLEARED': return '로그 초기화';
    case 'FORCE_LOGOUT_ALL': return '강제 로그아웃';
    default: return action;
  }
};

const getActionColor = (action: string) => {
  switch (action) {
    case 'TAB_CHANGE': return 'bg-blue-50 text-blue-700 border-blue-100';
    case 'LOGIN': return 'bg-emerald-50 text-emerald-700 border-emerald-100';
    case 'LOGOUT': return 'bg-slate-100 text-slate-700 border-slate-200';
    case 'presence': return 'bg-cyan-50 text-cyan-700 border-cyan-100';
    case 'CLAIM_SUBMIT': return 'bg-amber-50 text-amber-700 border-amber-100';
    case 'VOTE_SUBMIT': return 'bg-purple-50 text-purple-700 border-purple-100';
    case 'NOTICE_CREATE': return 'bg-pink-50 text-pink-700 border-pink-100';
    case 'EVENT_CREATE': return 'bg-rose-50 text-rose-700 border-rose-100';
    case 'LOGS_CLEARED': return 'bg-red-50 text-red-700 border-red-100';
    default: return 'bg-gray-50 text-gray-700 border-gray-100';
  }
};

const getActionDescription = (action: string, metadata: any) => {
  if (!metadata) return '추가 정보가 없습니다.';
  let data = metadata;
  if (typeof metadata === 'string') {
    try {
      data = JSON.parse(metadata);
    } catch {
      return metadata;
    }
  }
  switch (action) {
    case 'TAB_CHANGE': {
      const tabNames: Record<string, string> = {
        home: '🏠 홈',
        ledger: '📒 장부내역',
        stats: '📊 자산분석',
        community: '💬 공지/영수증',
        admin: '⚙️ 관리자 콘솔'
      };
      const toTab = data.to || data.tab || '';
      return `"${tabNames[toTab] || toTab}" 화면으로 이동했습니다.`;
    }
    case 'LOGIN': return `서비스에 성공적으로 로그인했습니다.`;
    case 'LOGOUT': return `서비스에서 로그아웃했습니다.`;
    case 'presence': return '현재 서비스 앱을 열어두고 온라인 상태를 유지하고 있습니다.';
    case 'CLAIM_SUBMIT': return `청구 금액: ₩${Number(data.amount || 0).toLocaleString()}원 / 내용: "${data.content || ''}"`;
    case 'VOTE_SUBMIT': return `투표 제목: "${data.voteTitle || ''}"에 참여를 완료했습니다.`;
    case 'NOTICE_CREATE': return `공지 등록 내용: "${data.content || ''}"`;
    case 'EVENT_CREATE': return `일정 등록 - 제목: "${data.title || ''}" (${data.date || ''})`;
    case 'LOGS_CLEARED': return '이전 활동 및 채팅 기록 전체가 관리자에 의해 삭제되었습니다.';
    case 'FORCE_LOGOUT_ALL': return '시스템의 전체 접속 세션 표시가 강제로 로그아웃 리셋되었습니다.';
    default: return typeof data === 'object' ? JSON.stringify(data, null, 2) : String(data);
  }
};

const getFormattedToday = () => {
  const d = new Date();
  const yy = String(d.getFullYear()).slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yy}.${mm}.${dd}`;
};

const timestampToDatetimeLocal = (ts?: number) => {
  if (!ts) return '';
  const d = new Date(ts);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
};

const datetimeLocalToTimestamp = (str: string) => {
  if (!str) return 0;
  return new Date(str).getTime();
};

export default function AdminPanel({ onUpdateData, onShowChatLogs, initialView = 'upload' }: Props) {
  const [password, setPassword] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [viewMode, setViewMode] = useState<AdminPanelView>(initialView);
  const [manageTab, setManageTab] = useState<'notices' | 'events' | 'votes' | 'members'>('notices');
  const [rawData, setRawData] = useState('');

  // Integrated Logs View state
  const [activityLogs, setActivityLogs] = useState<ActivityLogRecord[]>([]);
  const [chatLogs, setChatLogs] = useState<ChatLogRecord[]>([]);
  const [selectedUser, setSelectedUser] = useState<string>('');
  const [logsActiveTab, setLogsActiveTab] = useState<'activity' | 'chat'>('activity');
  const [logsLoading, setLogsLoading] = useState(false);
  const [logsError, setLogsError] = useState('');

  // Data management state
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [votes, setVotes] = useState<VoteItem[]>([]);
  const [members, setMembers] = useState<MemberItem[]>([]);
  
  // Notice composers
  const [newNoticeContent, setNewNoticeContent] = useState('');
  const [newNoticeType, setNewNoticeType] = useState<'general' | 'meeting' | 'meeting_popup'>('general');
  const [newMeetingDate, setNewMeetingDate] = useState('');
  const [newMeetingTime, setNewMeetingTime] = useState('');
  const [newMeetingLocation, setNewMeetingLocation] = useState('');
  const [newExpiredAt, setNewExpiredAt] = useState('');
  const [newTargetAmount, setNewTargetAmount] = useState<number>(0);
  const [newMemberCount, setNewMemberCount] = useState<number>(0);
  const [newPerMemberAmount, setNewPerMemberAmount] = useState<number>(0);
  const [newSettlementItems, setNewSettlementItems] = useState<SettlementItem[]>([
    { item: '', amount: 0, note: '' }
  ]);
  const [newReceiptUrls, setNewReceiptUrls] = useState<string[]>([]);

  // Editing notice state
  const [editingNotice, setEditingNotice] = useState<NoticeItem | null>(null);
  const [editSettlementItems, setEditSettlementItems] = useState<SettlementItem[]>([]);
  const [editReceiptUrls, setEditReceiptUrls] = useState<string[]>([]);

  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [editingVote, setEditingVote] = useState<VoteItem | null>(null);
  const [newMemberName, setNewMemberName] = useState('');
  const [editingMemberId, setEditingMemberId] = useState<number | null>(null);
  const [editingMemberName, setEditingMemberName] = useState('');

  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: password,
  };

  useEffect(() => {
    setViewMode(initialView);
  }, [initialView]);

  // Integrated Fetch Logs
  const fetchLogs = useCallback(async () => {
    if (!isAuthenticated) return;
    setLogsLoading(true);
    setLogsError('');
    try {
      const response = await fetch('/api/logs', {
        headers: { Authorization: password }
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload?.error || '기록을 불러오지 못했습니다.');
      }
      const payload = await response.json() as { activity?: ActivityLogRecord[]; chat?: ChatLogRecord[] };
      const nextActivity = Array.isArray(payload.activity) ? payload.activity : [];
      const nextChat = Array.isArray(payload.chat) ? payload.chat : [];

      setActivityLogs(nextActivity);
      setChatLogs(nextChat);

      const nextUsers = Array.from(new Set([...nextActivity, ...nextChat].map((r) => r.user).filter(Boolean)));
      setSelectedUser((current) => current || nextUsers[0] || '');
    } catch (err: any) {
      console.error(err);
      setLogsError(err?.message || '기록을 불러오는 중 오류가 발생했습니다.');
    } finally {
      setLogsLoading(false);
    }
  }, [isAuthenticated, password]);

  // Integrated Clear Logs
  const handleClearAllLogs = async () => {
    if (!isAuthenticated) return;
    if (!window.confirm('경고: 정말로 이전 모든 활동 로그와 채팅 로그 기록을 데이터베이스에서 영구 삭제하시겠습니까?\n이 작업은 되돌릴 수 없습니다.')) {
      return;
    }
    try {
      const response = await fetch('/api/logs?type=all', {
        method: 'DELETE',
        headers: { Authorization: password }
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload?.error || '기록 삭제에 실패했습니다.');
      }
      alert('이전 모든 활동 및 채팅 기록이 삭제되었습니다.');
      await fetchLogs();
    } catch (err: any) {
      alert(err?.message || '기록 삭제 중 오류가 발생했습니다.');
    }
  };

  const users = useMemo(() => {
    return Array.from(new Set([...activityLogs, ...chatLogs].map((r) => r.user).filter(Boolean)));
  }, [activityLogs, chatLogs]);

  const filteredActivity = useMemo(() => {
    return activityLogs.filter((r) => !selectedUser || r.user === selectedUser);
  }, [activityLogs, selectedUser]);

  const filteredChat = useMemo(() => {
    return chatLogs
      .filter((r) => r.role !== 'assistant_chunk')
      .filter((r) => !selectedUser || r.user === selectedUser);
  }, [chatLogs, selectedUser]);

  const fetchManageData = async () => {
    const [noticeResponse, eventResponse, voteResponse, memberResponse] = await Promise.all([
      fetch('/api/notices'),
      fetch('/api/events'),
      fetch('/api/votes'),
      fetch('/api/members', { headers: { Authorization: password } }),
    ]);

    setNotices(noticeResponse.ok ? await readList<NoticeItem>(noticeResponse) : []);
    setEvents(eventResponse.ok ? await readList<EventItem>(eventResponse) : []);
    setVotes(voteResponse.ok ? await readList<VoteItem>(voteResponse) : []);
    setMembers(memberResponse.ok ? await readList<MemberItem>(memberResponse) : []);
  };

  useEffect(() => {
    if (!isAuthenticated) return;

    if (viewMode === 'logs') {
      void fetchLogs();
    }
    if (viewMode === 'manage') {
      void fetchManageData();
    }
  }, [isAuthenticated, viewMode, fetchLogs]);

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    const response = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    const payload = await response.json() as { success?: boolean };
    if (!payload.success) {
      alert('관리자 비밀번호가 일치하지 않습니다.');
      setPassword('');
      return;
    }
    setIsAuthenticated(true);
  };

  const handleSaveUpload = async () => {
    if (!rawData.trim()) {
      alert('붙여넣을 데이터를 입력해주세요.');
      return;
    }
    await onUpdateData(rawData);
    setRawData('');
  };

  const handlePasteClipboard = async () => {
    try {
      const clipboardText = await navigator.clipboard.readText();
      setRawData(clipboardText);
    } catch (error) {
      console.error(error);
      alert('클립보드를 읽지 못했습니다.');
    }
  };

  // Auto calculate perMemberAmount when targetAmount or memberCount changes
  useEffect(() => {
    if (newTargetAmount > 0 && newMemberCount > 0) {
      setNewPerMemberAmount(Math.round(newTargetAmount / newMemberCount));
    }
  }, [newTargetAmount, newMemberCount]);

  useEffect(() => {
    if (editingNotice && editingNotice.targetAmount && editingNotice.memberCount) {
      setEditingNotice({
        ...editingNotice,
        perMemberAmount: Math.round(editingNotice.targetAmount / editingNotice.memberCount)
      });
    }
  }, [editingNotice?.targetAmount, editingNotice?.memberCount]);

  // Handle file select for receipt images (Base64)
  const handleReceiptsChange = async (files: FileList | null, isEdit: boolean) => {
    if (!files) return;
    const currentCount = isEdit ? editReceiptUrls.length : newReceiptUrls.length;
    if (currentCount + files.length > 5) {
      alert('영수증 이미지는 최대 5장까지만 등록 가능합니다.');
      return;
    }

    const base64Promises = Array.from(files).map((file) => {
      return new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
    });

    try {
      const nextUrls = await Promise.all(base64Promises);
      if (isEdit) {
        setEditReceiptUrls((prev) => [...prev, ...nextUrls]);
      } else {
        setNewReceiptUrls((prev) => [...prev, ...nextUrls]);
      }
    } catch (err) {
      console.error(err);
      alert('이미지 파일 변환 중 오류가 발생했습니다.');
    }
  };

  const removeReceiptUrl = (index: number, isEdit: boolean) => {
    if (isEdit) {
      setEditReceiptUrls((prev) => prev.filter((_, i) => i !== index));
    } else {
      setNewReceiptUrls((prev) => prev.filter((_, i) => i !== index));
    }
  };

  // Settlement items editor handlers
  const handleAddSettlementItem = (isEdit: boolean) => {
    const newItem = { item: '', amount: 0, note: '' };
    if (isEdit) {
      setEditSettlementItems((prev) => [...prev, newItem]);
    } else {
      setNewSettlementItems((prev) => [...prev, newItem]);
    }
  };

  const handleRemoveSettlementItem = (index: number, isEdit: boolean) => {
    if (isEdit) {
      setEditSettlementItems((prev) => prev.filter((_, i) => i !== index));
    } else {
      setNewSettlementItems((prev) => prev.filter((_, i) => i !== index));
    }
  };

  const handleSettlementItemChange = (index: number, field: keyof SettlementItem, value: any, isEdit: boolean) => {
    const updater = (prev: SettlementItem[]) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    };
    if (isEdit) {
      setEditSettlementItems(updater);
    } else {
      setNewSettlementItems(updater);
    }
  };

  // Post Notice Handler
  const handleCreateNotice = async () => {
    if (!newNoticeContent.trim()) {
      alert('공지 내용을 입력해주세요.');
      return;
    }

    const todayDateStr = getFormattedToday();
    const payload: Partial<NoticeItem> = {
      user: '관리자',
      content: newNoticeContent.trim(),
      date: todayDateStr,
      type: newNoticeType,
    };

    if (newNoticeType === 'meeting') {
      payload.meetingDate = newMeetingDate || undefined;
      payload.meetingTime = newMeetingTime || undefined;
      payload.meetingLocation = newMeetingLocation || undefined;
    } else if (newNoticeType === 'meeting_popup') {
      payload.meetingDate = newMeetingDate || undefined;
      payload.meetingTime = newMeetingTime || undefined;
      payload.meetingLocation = newMeetingLocation || undefined;
      payload.expiredAt = newExpiredAt ? datetimeLocalToTimestamp(newExpiredAt) : undefined;
      payload.targetAmount = newTargetAmount || undefined;
      payload.memberCount = newMemberCount || undefined;
      payload.perMemberAmount = newPerMemberAmount || undefined;
      payload.settlementData = JSON.stringify(newSettlementItems.filter(i => i.item.trim() || i.amount > 0));
      payload.receiptUrls = JSON.stringify(newReceiptUrls);
    }

    try {
      const response = await fetch('/api/notices', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error('공지사항 작성에 실패했습니다.');
      }

      alert('공지사항이 성공적으로 등록되었습니다.');
      // Reset composer state
      setNewNoticeContent('');
      setNewNoticeType('general');
      setNewMeetingDate('');
      setNewMeetingTime('');
      setNewMeetingLocation('');
      setNewExpiredAt('');
      setNewTargetAmount(0);
      setNewMemberCount(0);
      setNewPerMemberAmount(0);
      setNewSettlementItems([{ item: '', amount: 0, note: '' }]);
      setNewReceiptUrls([]);

      await fetchManageData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleSaveNotice = async () => {
    if (!editingNotice || !editingNotice.content.trim()) {
      alert('공지 내용을 입력해주세요.');
      return;
    }

    const payload = { ...editingNotice };
    if (editingNotice.type === 'meeting_popup') {
      payload.settlementData = JSON.stringify(editSettlementItems.filter(i => i.item.trim() || i.amount > 0));
      payload.receiptUrls = JSON.stringify(editReceiptUrls);
    }

    const response = await fetch(`/api/notices?id=${editingNotice.id}`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      alert('공지 수정에 실패했습니다.');
      return;
    }

    setEditingNotice(null);
    setEditSettlementItems([]);
    setEditReceiptUrls([]);
    await fetchManageData();
  };

  const handleDeleteNotice = async (id: number) => {
    if (!window.confirm('이 공지사항을 삭제할까요?')) {
      return;
    }

    const response = await fetch(`/api/notices?id=${id}`, {
      method: 'DELETE',
      headers: { Authorization: password },
    });

    if (!response.ok) {
      alert('공지 삭제에 실패했습니다.');
      return;
    }

    await fetchManageData();
  };

  const handleAddMember = async () => {
    if (!newMemberName.trim()) {
      alert('회원 이름을 입력해주세요.');
      return;
    }

    const response = await fetch('/api/members', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ name: newMemberName }),
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => ({})) as { error?: string };
      alert(payload.error || '회원 추가에 실패했습니다.');
      return;
    }

    setNewMemberName('');
    await fetchManageData();
  };

  const handleSaveMember = async () => {
    if (!editingMemberId || !editingMemberName.trim()) {
      alert('회원 이름을 입력해주세요.');
      return;
    }

    const response = await fetch('/api/members', {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({ id: editingMemberId, name: editingMemberName }),
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => ({})) as { error?: string };
      alert(payload.error || '회원 수정에 실패했습니다.');
      return;
    }

    setEditingMemberId(null);
    setEditingMemberName('');
    await fetchManageData();
  };

  const handleDeleteMember = async (id: number) => {
    if (!window.confirm('이 회원을 명단에서 삭제할까요?')) {
      return;
    }

    const response = await fetch(`/api/members?id=${id}`, {
      method: 'DELETE',
      headers: { Authorization: password },
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => ({})) as { error?: string };
      alert(payload.error || '회원 삭제에 실패했습니다.');
      return;
    }

    if (editingMemberId === id) {
      setEditingMemberId(null);
      setEditingMemberName('');
    }

    await fetchManageData();
  };

  const handleForceLogoutAll = async () => {
    if (!window.confirm('현재 접속 중인 회원을 모두 로그아웃하고 접속 표시를 초기화할까요?')) {
      return;
    }

    const response = await fetch('/api/logs?type=presence', {
      method: 'DELETE',
      headers: { Authorization: password },
    });

    if (!response.ok) {
      alert('전체 로그아웃 초기화에 실패했습니다.');
      return;
    }

    alert('전체 로그아웃 초기화를 요청했습니다.');
    await fetchLogs();
  };

  const startEditNotice = (notice: NoticeItem) => {
    setEditingNotice({ ...notice });
    if (notice.type === 'meeting_popup') {
      try {
        setEditSettlementItems(notice.settlementData ? JSON.parse(notice.settlementData) : []);
      } catch {
        setEditSettlementItems([]);
      }
      try {
        setEditReceiptUrls(notice.receiptUrls ? JSON.parse(notice.receiptUrls) : []);
      } catch {
        setEditReceiptUrls([]);
      }
    } else {
      setEditSettlementItems([]);
      setEditReceiptUrls([]);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="flex h-full items-center justify-center bg-app-surface p-6 font-pretendard break-keep-all">
        <form onSubmit={handleLogin} className="w-full max-w-sm rounded-[28px] border border-white/85 bg-white/[0.9] p-6 text-center shadow-[0_24px_70px_rgba(15,23,42,0.14)] ring-1 ring-emerald-100/70 backdrop-blur-xl">
          <div className="mx-auto mb-5 flex h-[60px] w-[60px] items-center justify-center rounded-[22px] bg-slate-950 text-yellow-300 shadow-xl shadow-emerald-200/50">
            <span className="material-icons-round text-3xl">admin_panel_settings</span>
          </div>
          <p className="mb-2 text-[10px] font-black uppercase tracking-[0.2em] text-emerald-700/70">ADMIN GUARD</p>
          <h2 className="mb-2 text-xl font-black text-slate-950">관리자 모드</h2>
          <p className="mb-5 text-xs font-semibold leading-relaxed text-slate-500">관리자 비밀번호를 입력하면<br />장부와 공지 수정 기능을 사용할 수 있습니다.</p>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="관리자 비밀번호"
            className="w-full rounded-[18px] border border-emerald-100 bg-white/[0.8] px-4 py-3.5 text-center text-lg font-black tracking-widest text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-emerald-400 focus:bg-white focus:shadow-[0_0_0_4px_rgba(34,197,94,0.14)]"
          />
          <button type="submit" className="mt-4 w-full rounded-[18px] bg-slate-950 py-3.5 font-black text-yellow-300 shadow-xl shadow-emerald-200/60 transition-all hover:bg-slate-900 active:scale-[0.98]">
            관리자 접속
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="flex h-full min-w-0 flex-col overflow-y-auto bg-app-surface px-3 py-4 pb-24 sm:p-6 font-pretendard break-keep-all">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-black uppercase tracking-[0.22em] text-emerald-700/60">ADMIN</p>
          <h1 className="mt-1 text-xl font-black text-slate-950">시스템 관리</h1>
          <div className="mt-2 flex flex-wrap gap-2">
            {(['upload', 'logs', 'manage', 'architecture'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={`rounded-full px-3 py-1.5 text-[10px] font-black transition-all ${viewMode === mode ? 'bg-slate-950 text-yellow-300 shadow-lg shadow-emerald-200/60' : 'border border-emerald-100/70 bg-white/[0.84] text-emerald-700'}`}
              >
                {mode === 'upload' ? '데이터 업로드' : mode === 'logs' ? '기록 확인' : mode === 'manage' ? '데이터 관리' : '구조 문서'}
              </button>
            ))}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            onClick={() => void handleForceLogoutAll()}
            className="rounded-full border border-red-100 bg-red-50 px-3 py-2 text-[11px] font-black text-red-600"
          >
            전체 로그아웃
          </button>
          <button onClick={() => setIsAuthenticated(false)} className="flex h-10 w-10 items-center justify-center rounded-full border border-emerald-100 bg-white/[0.84] shadow-sm">
            <span className="material-icons-round text-emerald-700">logout</span>
          </button>
        </div>
      </div>

      {viewMode === 'upload' && (
        <div className="rounded-[24px] border border-white/85 bg-white/[0.86] p-5 shadow-[0_14px_35px_rgba(15,23,42,0.06)] ring-1 ring-emerald-100/55 backdrop-blur-xl">
          <h3 className="mb-2 text-sm font-black text-slate-900">장부 데이터 업로드</h3>
          <p className="mb-4 text-xs font-semibold text-slate-500">입출금 표를 그대로 붙여넣고 장부 반영을 누르면 됩니다.</p>
          <textarea
            value={rawData}
            onChange={(event) => setRawData(event.target.value)}
            rows={12}
            className="w-full rounded-[18px] border border-emerald-100 bg-white/[0.78] p-4 text-sm font-semibold text-slate-700 outline-none transition-all focus:border-emerald-400 focus:bg-white"
          />
          <div className="mt-4 flex gap-2">
            <button onClick={handlePasteClipboard} className="flex-1 rounded-[16px] bg-emerald-600 py-3 text-sm font-black text-white shadow-lg shadow-emerald-200/60">클립보드 붙여넣기</button>
            <button onClick={() => setRawData('')} className="rounded-[16px] border border-emerald-100 bg-white px-4 py-3 text-sm font-black text-slate-500">초기화</button>
            <button onClick={handleSaveUpload} className="flex-1 rounded-[16px] bg-slate-950 py-3 text-sm font-black text-yellow-300 shadow-lg shadow-emerald-200/60">장부 반영</button>
          </div>
        </div>
      )}

      {viewMode === 'logs' && (
        <div className="flex h-[75vh] min-h-[500px] w-full overflow-hidden rounded-[28px] border border-white/80 bg-white/[0.85] shadow-lg ring-1 ring-emerald-100/60 backdrop-blur-md">
          {/* User List Sidebar */}
          <aside className="w-64 shrink-0 border-r border-gray-100 bg-gray-50/50 flex flex-col">
            <div className="border-b border-gray-100 px-4 py-4 flex items-center justify-between">
              <p className="text-xs font-black uppercase tracking-wider text-gray-500">사용자 목록</p>
              <button
                onClick={handleClearAllLogs}
                className="flex items-center gap-1 rounded-lg bg-red-50 hover:bg-red-100 px-2 py-1 text-[10px] font-black text-red-600 transition-colors border border-red-100"
              >
                <span className="material-icons-round text-xs">delete_sweep</span>
                전체 삭제
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-1.5 no-scrollbar">
              {users.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-gray-200 bg-white px-4 py-6 text-center text-xs font-medium text-gray-400">
                  사용자 기록이 없습니다.
                </div>
              ) : (
                users.map((user) => (
                  <button
                    key={user}
                    onClick={() => setSelectedUser(user)}
                    className={`w-full rounded-2xl border px-4 py-3 text-left transition-all ${selectedUser === user ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-transparent bg-white/70 text-gray-700 hover:border-gray-200'}`}
                  >
                    <p className="text-sm font-black">{user}</p>
                    <p className="mt-1 text-[10px] font-semibold text-gray-400">
                      활동 {activityLogs.filter((r) => r.user === user).length}건 · 채팅 {chatLogs.filter((r) => r.user === user).length}건
                    </p>
                  </button>
                ))
              )}
            </div>
          </aside>

          {/* Log Details Panel */}
          <main className="flex flex-1 flex-col overflow-hidden bg-white/90">
            <div className="border-b border-gray-100 px-5 py-4 flex items-center justify-between gap-3 shrink-0">
              <div>
                <h3 className="text-base font-black text-gray-900">{selectedUser || '사용자 선택'}</h3>
                <p className="mt-1 text-[11px] text-gray-400">온라인 상태, 기능 클릭, AI 챗 기록을 모니터링합니다.</p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => void fetchLogs()}
                  className="rounded-xl border border-emerald-100 bg-white px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-50"
                >
                  새로고침
                </button>
                <div className="flex rounded-xl bg-gray-100 p-0.5">
                  <button
                    onClick={() => setLogsActiveTab('activity')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${logsActiveTab === 'activity' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'}`}
                  >
                    활동 기록
                  </button>
                  <button
                    onClick={() => setLogsActiveTab('chat')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${logsActiveTab === 'chat' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'}`}
                  >
                    채팅 기록
                  </button>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto bg-gray-50/40 p-5 no-scrollbar">
              {logsLoading && (
                <div className="rounded-2xl border border-gray-100 bg-white px-4 py-10 text-center text-xs font-bold text-gray-400">
                  기록을 로딩하는 중...
                </div>
              )}

              {!logsLoading && logsError && (
                <div className="rounded-2xl border border-red-100 bg-red-50 px-4 py-4 text-xs font-semibold text-red-600">
                  {logsError}
                </div>
              )}

              {!logsLoading && !logsError && logsActiveTab === 'activity' && (
                <div className="space-y-2.5">
                  {filteredActivity.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-gray-200 bg-white px-4 py-8 text-center text-xs font-medium text-gray-400">
                      표시할 활동 기록이 없습니다.
                    </div>
                  ) : (
                    filteredActivity.map((record) => {
                      const metadata = parseMetadata(record.metadata);
                      return (
                        <div key={record.id} className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <span className={`rounded-full px-2.5 py-0.5 text-[9px] font-black border ${getActionColor(record.action)}`}>
                                {getActionLabel(record.action)}
                              </span>
                              <span className="text-xs font-black text-gray-800">{record.user}</span>
                            </div>
                            <span className="text-[10px] font-semibold text-gray-400">{formatTimestamp(record.timestamp)}</span>
                          </div>
                          {metadata && (
                            <div className="mt-2.5 rounded-xl border border-dashed border-gray-150 bg-slate-50 px-3 py-2 text-xs font-bold leading-relaxed text-slate-600">
                              {getActionDescription(record.action, metadata)}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {!logsLoading && !logsError && logsActiveTab === 'chat' && (
                <div className="space-y-2.5">
                  {filteredChat.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-gray-200 bg-white px-4 py-8 text-center text-xs font-medium text-gray-400">
                      표시할 채팅 기록이 없습니다.
                    </div>
                  ) : (
                    filteredChat.map((record) => (
                      <div
                        key={record.id}
                        className={`rounded-2xl px-4 py-3.5 shadow-sm border ${record.role === 'user' ? 'border-blue-100 bg-blue-50/50' : 'border-gray-100 bg-white'}`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <span className={`rounded-full px-2.5 py-0.5 text-[9px] font-black ${record.role === 'user' ? 'bg-blue-600 text-white' : 'bg-gray-900 text-white'}`}>
                              {record.role === 'user' ? '사용자' : 'AI'}
                            </span>
                            <span className="text-xs font-black text-gray-800">{record.user}</span>
                            {record.provider && (
                              <span className="text-[9px] font-bold uppercase tracking-wider text-gray-400">{record.provider}</span>
                            )}
                          </div>
                          <span className="text-[10px] font-semibold text-gray-400">{formatTimestamp(record.timestamp)}</span>
                        </div>
                        <p className="mt-2.5 whitespace-pre-wrap text-xs font-bold leading-relaxed text-gray-700">{record.content}</p>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </main>
        </div>
      )}

      {viewMode === 'architecture' && (
        <div className="min-w-0">
          <AdminArchitectureMap />
        </div>
      )}

      {viewMode === 'manage' && (
        <div className="flex flex-1 flex-col gap-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {([
              ['notices', `공지사항 (${notices.length})`],
              ['events', `일정 (${events.length})`],
              ['votes', `투표 (${votes.length})`],
              ['members', `회원 (${members.length})`],
            ] as const).map(([tab, label]) => (
              <button key={tab} onClick={() => setManageTab(tab)} className={`rounded-[14px] py-2 text-xs font-black transition-all ${manageTab === tab ? 'bg-slate-950 text-yellow-300 shadow-lg shadow-emerald-200/60' : 'border border-emerald-100/70 bg-white/[0.84] text-emerald-700'}`}>
                {label}
              </button>
            ))}
          </div>

          <div className="rounded-[24px] border border-white/85 bg-white/[0.86] p-5 shadow-[0_14px_35px_rgba(15,23,42,0.06)] ring-1 ring-emerald-100/55 backdrop-blur-xl">
            {manageTab === 'notices' && (
              <div className="space-y-4">
                {/* 1. New Notice Composer */}
                <div className="rounded-2xl border border-dashed border-emerald-200 bg-emerald-50/30 p-5">
                  <h3 className="text-xs font-black uppercase tracking-wider text-emerald-700 mb-3">새 공지사항 등록</h3>
                  <div className="flex gap-2 mb-4">
                    {(['general', 'meeting', 'meeting_popup'] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setNewNoticeType(type)}
                        className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${newNoticeType === type ? 'bg-slate-950 text-yellow-300' : 'bg-white border border-gray-200 text-gray-500'}`}
                      >
                        {type === 'general' ? '일반 공지' : type === 'meeting' ? '모임 공지' : '정산 팝업 공지'}
                      </button>
                    ))}
                  </div>

                  {/* Meeting Details (for meeting or meeting_popup) */}
                  {(newNoticeType === 'meeting' || newNoticeType === 'meeting_popup') && (
                    <div className="grid grid-cols-2 gap-3 mb-4 animate-fade-in">
                      <div className="col-span-2 sm:col-span-1 space-y-1">
                        <label className="text-[10px] font-black text-gray-500 ml-1">모임 날짜</label>
                        <input
                          type="date"
                          value={newMeetingDate}
                          onChange={(e) => setNewMeetingDate(e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold outline-none"
                        />
                      </div>
                      <div className="col-span-2 sm:col-span-1 space-y-1">
                        <label className="text-[10px] font-black text-gray-500 ml-1">모임 시간</label>
                        <input
                          type="time"
                          value={newMeetingTime}
                          onChange={(e) => setNewMeetingTime(e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold outline-none"
                        />
                      </div>
                      <div className="col-span-2 space-y-1">
                        <label className="text-[10px] font-black text-gray-500 ml-1">모임 장소</label>
                        <input
                          type="text"
                          value={newMeetingLocation}
                          onChange={(e) => setNewMeetingLocation(e.target.value)}
                          placeholder="예: 해운대 횟집"
                          className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2 text-xs font-bold outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {/* Settlement Popup Configuration */}
                  {newNoticeType === 'meeting_popup' && (
                    <div className="space-y-4 border-t border-emerald-100 pt-4 mb-4 animate-fade-in">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="col-span-2 sm:col-span-1 space-y-1">
                          <label className="text-[10px] font-black text-emerald-700 ml-1">마감 종료 날짜/시간</label>
                          <input
                            type="datetime-local"
                            value={newExpiredAt}
                            onChange={(e) => setNewExpiredAt(e.target.value)}
                            className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold outline-none"
                          />
                        </div>
                        <div className="col-span-2 sm:col-span-1 space-y-1">
                          <label className="text-[10px] font-black text-emerald-700 ml-1">총 청구 금액 (₩)</label>
                          <input
                            type="number"
                            value={newTargetAmount}
                            onChange={(e) => setNewTargetAmount(Number(e.target.value))}
                            placeholder="예: 300000"
                            className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold outline-none"
                          />
                        </div>
                        <div className="col-span-1 space-y-1">
                          <label className="text-[10px] font-black text-emerald-700 ml-1">참석 인원수 (명)</label>
                          <input
                            type="number"
                            value={newMemberCount}
                            onChange={(e) => setNewMemberCount(Number(e.target.value))}
                            placeholder="예: 6"
                            className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold outline-none"
                          />
                        </div>
                        <div className="col-span-1 space-y-1">
                          <label className="text-[10px] font-black text-emerald-700 ml-1">1인당 회비 금액 (₩ - 자동계산)</label>
                          <input
                            type="number"
                            value={newPerMemberAmount}
                            onChange={(e) => setNewPerMemberAmount(Number(e.target.value))}
                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold outline-none text-emerald-800"
                          />
                        </div>
                      </div>

                      {/* Settlement Table Editor */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="text-[10px] font-black text-emerald-700 ml-1">[정산 내역 표 구성]</label>
                          <button
                            type="button"
                            onClick={() => handleAddSettlementItem(false)}
                            className="flex items-center gap-0.5 rounded-lg bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white shadow-sm"
                          >
                            <span className="material-icons-round text-xs">add</span> 항목 추가
                          </button>
                        </div>
                        <div className="space-y-1.5">
                          {newSettlementItems.map((item, idx) => (
                            <div key={idx} className="flex gap-2 items-center">
                              <input
                                type="text"
                                value={item.item}
                                onChange={(e) => handleSettlementItemChange(idx, 'item', e.target.value, false)}
                                placeholder="항목 (예: 1차 밥값)"
                                className="flex-2 bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs font-bold outline-none min-w-0"
                              />
                              <input
                                type="number"
                                value={item.amount}
                                onChange={(e) => handleSettlementItemChange(idx, 'amount', Number(e.target.value), false)}
                                placeholder="금액"
                                className="flex-1 bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs font-bold outline-none min-w-0"
                              />
                              <input
                                type="text"
                                value={item.note}
                                onChange={(e) => handleSettlementItemChange(idx, 'note', e.target.value, false)}
                                placeholder="비고"
                                className="flex-2 bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs font-bold outline-none min-w-0"
                              />
                              <button
                                type="button"
                                onClick={() => handleRemoveSettlementItem(idx, false)}
                                className="text-red-500 hover:text-red-700 shrink-0 p-1"
                              >
                                <span className="material-icons-round text-sm">remove_circle</span>
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Multiple Receipt Upload */}
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-emerald-700 ml-1">[실물 영수증 다중 업로드 (최대 5장)]</label>
                        <div className="flex items-center gap-3">
                          <label className="flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 px-4 py-2.5 text-xs font-bold text-gray-700 cursor-pointer shadow-sm">
                            <span className="material-icons-round text-sm">upload_file</span>
                            영수증 이미지 선택
                            <input
                              type="file"
                              multiple
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => handleReceiptsChange(e.target.files, false)}
                            />
                          </label>
                          <span className="text-[10px] font-semibold text-gray-400">선택된 이미지: {newReceiptUrls.length} / 5장</span>
                        </div>
                        {newReceiptUrls.length > 0 && (
                          <div className="grid grid-cols-5 gap-2 mt-2">
                            {newReceiptUrls.map((url, idx) => (
                              <div key={idx} className="relative aspect-square rounded-xl border border-gray-200 overflow-hidden bg-gray-100 group shadow-sm">
                                <img src={url} alt={`영수증 미리보기 ${idx + 1}`} className="w-full h-full object-cover" />
                                <button
                                  type="button"
                                  onClick={() => removeReceiptUrl(idx, false)}
                                  className="absolute top-1 right-1 bg-black/70 hover:bg-black text-white rounded-full p-1 leading-none shadow"
                                >
                                  <span className="material-icons-round text-[10px]">close</span>
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <textarea
                    value={newNoticeContent}
                    onChange={(e) => setNewNoticeContent(e.target.value)}
                    placeholder="공지 사항으로 전달할 내용을 입력하세요..."
                    rows={4}
                    className="w-full rounded-2xl border border-gray-200 bg-white p-4 text-sm font-semibold text-slate-700 outline-none focus:border-emerald-400"
                  />
                  <div className="mt-3 flex justify-end">
                    <button
                      onClick={handleCreateNotice}
                      className="rounded-xl bg-slate-950 py-2.5 px-6 text-xs font-black text-yellow-300 shadow-md"
                    >
                      공지 등록하기
                    </button>
                  </div>
                </div>

                {/* 2. Notice List & Editors */}
                <div className="space-y-3">
                  <h3 className="text-xs font-black uppercase tracking-wider text-gray-400">등록된 공지 목록</h3>
                  {notices.map((notice) => (
                    <div key={notice.id} className="rounded-2xl bg-white/80 p-4 ring-1 ring-emerald-100/60">
                      {editingNotice?.id === notice.id ? (
                        <div className="space-y-3">
                          <div className="grid grid-cols-2 gap-3">
                            <input
                              type="text"
                              value={editingNotice.user}
                              onChange={(e) => setEditingNotice({ ...editingNotice, user: e.target.value })}
                              placeholder="등록자"
                              className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-bold outline-none"
                            />
                            <input
                              type="text"
                              value={editingNotice.date}
                              onChange={(e) => setEditingNotice({ ...editingNotice, date: e.target.value })}
                              placeholder="날짜"
                              className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-bold outline-none"
                            />
                          </div>

                          <div className="flex gap-2">
                            {(['general', 'meeting', 'meeting_popup'] as const).map((type) => (
                              <button
                                key={type}
                                type="button"
                                onClick={() => setEditingNotice({ ...editingNotice, type })}
                                className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold border transition-all ${editingNotice.type === type ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-gray-500 border-gray-200'}`}
                              >
                                {type === 'general' ? '일반' : type === 'meeting' ? '모임' : '정산 팝업'}
                              </button>
                            ))}
                          </div>

                          {/* Meeting field editor */}
                          {(editingNotice.type === 'meeting' || editingNotice.type === 'meeting_popup') && (
                            <div className="grid grid-cols-2 gap-3 bg-gray-50 p-3 rounded-xl">
                              <div className="col-span-1 space-y-0.5">
                                <label className="text-[9px] font-bold text-gray-400">날짜</label>
                                <input
                                  type="date"
                                  value={editingNotice.meetingDate || ''}
                                  onChange={(e) => setEditingNotice({ ...editingNotice, meetingDate: e.target.value })}
                                  className="w-full bg-white border border-gray-200 rounded-lg px-2 py-1 text-xs font-bold"
                                />
                              </div>
                              <div className="col-span-1 space-y-0.5">
                                <label className="text-[9px] font-bold text-gray-400">시간</label>
                                <input
                                  type="time"
                                  value={editingNotice.meetingTime || ''}
                                  onChange={(e) => setEditingNotice({ ...editingNotice, meetingTime: e.target.value })}
                                  className="w-full bg-white border border-gray-200 rounded-lg px-2 py-1 text-xs font-bold"
                                />
                              </div>
                              <div className="col-span-2 space-y-0.5">
                                <label className="text-[9px] font-bold text-gray-400">장소</label>
                                <input
                                  type="text"
                                  value={editingNotice.meetingLocation || ''}
                                  onChange={(e) => setEditingNotice({ ...editingNotice, meetingLocation: e.target.value })}
                                  className="w-full bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-xs font-bold"
                                />
                              </div>
                            </div>
                          )}

                          {/* Popup Settlement editor */}
                          {editingNotice.type === 'meeting_popup' && (
                            <div className="space-y-3 bg-emerald-50/20 p-3 rounded-xl border border-emerald-100">
                              <div className="grid grid-cols-2 gap-3">
                                <div className="col-span-2 sm:col-span-1 space-y-0.5">
                                  <label className="text-[9px] font-bold text-emerald-800">마감 날짜/시간</label>
                                  <input
                                    type="datetime-local"
                                    value={timestampToDatetimeLocal(editingNotice.expiredAt)}
                                    onChange={(e) => setEditingNotice({ ...editingNotice, expiredAt: datetimeLocalToTimestamp(e.target.value) })}
                                    className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1 text-xs font-bold"
                                  />
                                </div>
                                <div className="col-span-2 sm:col-span-1 space-y-0.5">
                                  <label className="text-[9px] font-bold text-emerald-800">총 청구 금액 (₩)</label>
                                  <input
                                    type="number"
                                    value={editingNotice.targetAmount || 0}
                                    onChange={(e) => setEditingNotice({ ...editingNotice, targetAmount: Number(e.target.value) })}
                                    className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1 text-xs font-bold"
                                  />
                                </div>
                                <div className="col-span-1 space-y-0.5">
                                  <label className="text-[9px] font-bold text-emerald-800">인원수 (명)</label>
                                  <input
                                    type="number"
                                    value={editingNotice.memberCount || 0}
                                    onChange={(e) => setEditingNotice({ ...editingNotice, memberCount: Number(e.target.value) })}
                                    className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1 text-xs font-bold"
                                  />
                                </div>
                                <div className="col-span-1 space-y-0.5">
                                  <label className="text-[9px] font-bold text-emerald-800">1인 요금 (₩)</label>
                                  <input
                                    type="number"
                                    value={editingNotice.perMemberAmount || 0}
                                    onChange={(e) => setEditingNotice({ ...editingNotice, perMemberAmount: Number(e.target.value) })}
                                    className="w-full bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1 text-xs font-bold"
                                  />
                                </div>
                              </div>

                              {/* Settlement Table */}
                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between">
                                  <span className="text-[9px] font-bold text-emerald-800">정산 세부 테이블</span>
                                  <button
                                    type="button"
                                    onClick={() => handleAddSettlementItem(true)}
                                    className="text-[9px] bg-emerald-600 text-white font-bold px-2 py-0.5 rounded"
                                  >
                                    + 추가
                                  </button>
                                </div>
                                {editSettlementItems.map((item, idx) => (
                                  <div key={idx} className="flex gap-1.5 items-center">
                                    <input
                                      type="text"
                                      value={item.item}
                                      onChange={(e) => handleSettlementItemChange(idx, 'item', e.target.value, true)}
                                      placeholder="항목"
                                      className="flex-2 bg-white border border-gray-200 rounded-lg px-2 py-1 text-xs font-bold"
                                    />
                                    <input
                                      type="number"
                                      value={item.amount}
                                      onChange={(e) => handleSettlementItemChange(idx, 'amount', Number(e.target.value), true)}
                                      placeholder="금액"
                                      className="flex-1 bg-white border border-gray-200 rounded-lg px-2 py-1 text-xs font-bold"
                                    />
                                    <input
                                      type="text"
                                      value={item.note}
                                      onChange={(e) => handleSettlementItemChange(idx, 'note', e.target.value, true)}
                                      placeholder="비고"
                                      className="flex-2 bg-white border border-gray-200 rounded-lg px-2 py-1 text-xs font-bold"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveSettlementItem(idx, true)}
                                      className="text-red-500 p-0.5"
                                    >
                                      <span className="material-icons-round text-sm">remove_circle</span>
                                    </button>
                                  </div>
                                ))}
                              </div>

                              {/* Receipts */}
                              <div className="space-y-1.5">
                                <span className="text-[9px] font-bold text-emerald-800">실물 영수증 (최대 5장)</span>
                                <input
                                  type="file"
                                  multiple
                                  accept="image/*"
                                  onChange={(e) => handleReceiptsChange(e.target.files, true)}
                                  className="w-full text-[10px] text-gray-500 file:mr-2 file:py-1 file:px-2 file:rounded file:border-0 file:text-[10px] file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100"
                                />
                                {editReceiptUrls.length > 0 && (
                                  <div className="grid grid-cols-5 gap-2 mt-1">
                                    {editReceiptUrls.map((url, idx) => (
                                      <div key={idx} className="relative aspect-square rounded-lg border border-gray-200 overflow-hidden bg-gray-100 group">
                                        <img src={url} alt={`영수증 ${idx}`} className="w-full h-full object-cover" />
                                        <button
                                          type="button"
                                          onClick={() => removeReceiptUrl(idx, true)}
                                          className="absolute top-0.5 right-0.5 bg-black/80 text-white rounded-full p-0.5 leading-none"
                                        >
                                          <span className="material-icons-round text-[8px]">close</span>
                                        </button>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          )}

                          <textarea
                            value={editingNotice.content}
                            onChange={(event) => setEditingNotice({ ...editingNotice, content: event.target.value })}
                            rows={4}
                            className="w-full rounded-2xl border border-gray-200 bg-white p-4 text-xs font-semibold outline-none"
                          />
                          <div className="flex gap-2">
                            <button onClick={() => void handleSaveNotice()} className="flex-1 rounded-xl bg-slate-950 py-2.5 text-xs font-black text-yellow-300">수정 저장</button>
                            <button onClick={() => { setEditingNotice(null); setEditSettlementItems([]); setEditReceiptUrls([]); }} className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs font-black text-slate-500">취소</button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 mb-1.5">
                              {notice.type === 'meeting_popup' ? (
                                <span className="rounded-full bg-amber-100 border border-amber-200 text-amber-800 px-2 py-0.5 text-[8px] font-black">정산 팝업 공지</span>
                              ) : notice.type === 'meeting' ? (
                                <span className="rounded-full bg-pink-100 border border-pink-200 text-pink-800 px-2 py-0.5 text-[8px] font-black">모임 공지</span>
                              ) : (
                                <span className="rounded-full bg-slate-100 border border-slate-200 text-slate-700 px-2 py-0.5 text-[8px] font-black">일반 공지</span>
                              )}
                              <span className="text-[10px] font-semibold text-slate-400">{notice.user} · {notice.date}</span>
                            </div>
                            <p className="whitespace-pre-wrap text-xs font-bold leading-relaxed text-slate-800">{notice.content}</p>
                            {notice.type === 'meeting_popup' && (
                              <div className="mt-2 text-[10px] font-semibold text-slate-400 space-x-2">
                                <span>총: ₩{notice.targetAmount?.toLocaleString()}</span>
                                <span>· 인원: {notice.memberCount}명</span>
                                <span>· 1인당: ₩{notice.perMemberAmount?.toLocaleString()}</span>
                                {notice.expiredAt && (
                                  <span className="text-red-500">· 만료: {new Date(notice.expiredAt).toLocaleString()}</span>
                                )}
                              </div>
                            )}
                          </div>
                          <div className="flex gap-2 shrink-0">
                            <button onClick={() => startEditNotice(notice)} className="rounded-lg bg-emerald-50 p-2 text-emerald-700"><span className="material-icons-round text-sm">edit</span></button>
                            <button onClick={() => void handleDeleteNotice(notice.id)} className="rounded-lg bg-red-50 p-2 text-red-500"><span className="material-icons-round text-sm">delete</span></button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                  {notices.length === 0 && <div className="py-10 text-center text-sm font-semibold text-slate-400">등록된 공지사항이 없습니다.</div>}
                </div>
              </div>
            )}

            {manageTab === 'members' && (
              <div className="space-y-3">
                <div className="flex gap-2">
                  <input type="text" value={newMemberName} onChange={(event) => setNewMemberName(event.target.value)} placeholder="새 회원 이름" className="flex-1 rounded-xl border border-emerald-100 bg-white px-4 py-3 text-xs font-bold outline-none" />
                  <button onClick={() => void handleAddMember()} className="rounded-xl bg-emerald-600 px-4 py-3 text-xs font-black text-white">추가</button>
                </div>
                {members.map((member) => (
                  <div key={member.id} className="rounded-2xl bg-white/80 p-4 ring-1 ring-emerald-100/60">
                    {editingMemberId === member.id ? (
                      <div className="flex gap-2">
                        <input type="text" value={editingMemberName} onChange={(event) => setEditingMemberName(event.target.value)} className="flex-1 rounded-xl border border-emerald-100 bg-white px-4 py-2.5 text-xs font-bold outline-none" />
                        <button onClick={() => void handleSaveMember()} className="rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-black text-yellow-300">저장</button>
                        <button onClick={() => { setEditingMemberId(null); setEditingMemberName(''); }} className="rounded-xl border border-emerald-100 bg-white px-4 py-2.5 text-xs font-black text-slate-500">취소</button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-3">
                        <div className="text-xs font-black text-slate-800">{member.name}</div>
                        <div className="flex gap-2">
                          <button onClick={() => { setEditingMemberId(member.id); setEditingMemberName(member.name); }} className="rounded-lg bg-emerald-50 p-2 text-emerald-700"><span className="material-icons-round text-sm">edit</span></button>
                          <button onClick={() => void handleDeleteMember(member.id)} className="rounded-lg bg-red-50 p-2 text-red-500"><span className="material-icons-round text-sm">delete</span></button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
                {members.length === 0 && <div className="py-10 text-center text-sm font-semibold text-slate-400">등록된 회원이 없습니다.</div>}
              </div>
            )}

            {manageTab === 'events' && (
              <div className="space-y-2">
                {events.map((item) => (
                  <div key={item.id} className="rounded-2xl bg-white/80 p-4 ring-1 ring-emerald-100/60">
                    <div className="text-xs font-black text-slate-800">{item.title}</div>
                    <div className="mt-1 text-[10px] font-semibold text-slate-400">{item.user} · {item.date}</div>
                  </div>
                ))}
                {events.length === 0 && <div className="py-10 text-center text-sm font-semibold text-slate-400">등록된 일정이 없습니다.</div>}
              </div>
            )}

            {manageTab === 'votes' && (
              <div className="space-y-2">
                {votes.map((vote) => (
                  <div key={vote.id} className="rounded-2xl bg-white/80 p-4 ring-1 ring-emerald-100/60">
                    <div className="text-xs font-black text-slate-800">{vote.title}</div>
                    <div className="mt-1 text-[10px] font-semibold text-slate-400">{vote.createdBy} · 항목 {vote.options.length}개</div>
                  </div>
                ))}
                {votes.length === 0 && <div className="py-10 text-center text-sm font-semibold text-slate-400">등록된 투표가 없습니다.</div>}
              </div>
            )}
          </div>

          <button onClick={() => void fetchManageData()} className="rounded-[16px] border border-emerald-100 bg-white/[0.84] py-3 text-xs font-black text-emerald-700 shadow-sm">새로고침</button>
        </div>
      )}
    </div>
  );
}
