import React, { useEffect, useState } from 'react';
import AdminArchitectureMap from './AdminArchitectureMap';

interface Props {
  onUpdateData: (rawData: string) => Promise<void>;
  onShowChatLogs?: () => void;
  initialView?: AdminPanelView;
}

export type AdminPanelView = 'upload' | 'logs' | 'manage' | 'architecture';

interface NoticeItem {
  id: number;
  user: string;
  content: string;
  date: string;
  type?: 'general' | 'meeting';
  meetingDate?: string;
  meetingTime?: string;
  meetingLocation?: string;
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

const readList = async <T,>(response: Response): Promise<T[]> => {
  const payload = await response.json() as T[] | { data?: T[] };
  return Array.isArray(payload) ? payload : (payload.data || []);
};

const formatLogTime = (value?: number) => {
  if (!value) {
    return '';
  }

  return new Date(value).toLocaleString('ko-KR', {
    year: '2-digit',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
};

export default function AdminPanel({ onUpdateData, onShowChatLogs, initialView = 'upload' }: Props) {
  const [password, setPassword] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [viewMode, setViewMode] = useState<AdminPanelView>(initialView);
  const [manageTab, setManageTab] = useState<'notices' | 'events' | 'votes' | 'members'>('notices');
  const [rawData, setRawData] = useState('');
  const [logs, setLogs] = useState<{ activity: any[]; chat: any[] }>({ activity: [], chat: [] });
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [votes, setVotes] = useState<VoteItem[]>([]);
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [editingNotice, setEditingNotice] = useState<NoticeItem | null>(null);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [editingVote, setEditingVote] = useState<VoteItem | null>(null);
  const [newMemberName, setNewMemberName] = useState('');
  const [editingMemberId, setEditingMemberId] = useState<number | null>(null);
  const [editingMemberName, setEditingMemberName] = useState('');
  const [expandedSessions, setExpandedSessions] = useState<string[]>([]);

  const sessions = React.useMemo(() => {
    if (!logs.activity || logs.activity.length === 0) return [];

    const sorted = [...logs.activity]
      .filter(log => log && log.action && log.action !== 'presence')
      .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

    const list: any[] = [];
    const active: Record<string, any> = {};
    const timeLimit = 30 * 60 * 1000;

    sorted.forEach(log => {
      const user = log.user || '익명';
      let meta: any = null;
      try {
        meta = log.metadata ? (typeof log.metadata === 'string' ? JSON.parse(log.metadata) : log.metadata) : null;
      } catch (e) {}

      const timestamp = log.timestamp || Date.now();
      const isExpired = active[user] && (timestamp - active[user].lastTimestamp > timeLimit);

      if (log.action === 'LOGIN' || !active[user] || isExpired) {
        const sess = {
          id: `session-${log.id || Math.random()}-${timestamp}`,
          user: user,
          loginTime: timestamp,
          logoutTime: log.action === 'LOGOUT' ? timestamp : null,
          lastTimestamp: timestamp,
          actions: [] as any[]
        };
        if (log.action !== 'LOGIN') {
          sess.actions.push(log);
        }
        list.push(sess);
        active[user] = sess;
      } else {
        const sess = active[user];
        sess.lastTimestamp = timestamp;
        if (log.action === 'LOGOUT') {
          sess.logoutTime = timestamp;
        }
        sess.actions.push(log);
      }
    });

    return list.reverse();
  }, [logs.activity]);

  const toggleSession = (sessionId: string) => {
    setExpandedSessions(prev =>
      prev.includes(sessionId)
        ? prev.filter(id => id !== sessionId)
        : [...prev, sessionId]
    );
  };

  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: password,
  };

  useEffect(() => {
    setViewMode(initialView);
  }, [initialView]);

  const fetchLogs = async () => {
    const response = await fetch('/api/logs', { headers: { Authorization: password } });
    const payload = await response.json() as { activity?: any[]; chat?: any[] };
    setLogs({ activity: payload.activity || [], chat: payload.chat || [] });
  };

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
    if (!isAuthenticated) {
      return;
    }

    if (viewMode === 'logs') {
      void fetchLogs();
    }

    if (viewMode === 'manage') {
      void fetchManageData();
    }
  }, [isAuthenticated, viewMode]);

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

  const handleSaveNotice = async () => {
    if (!editingNotice || !editingNotice.content.trim()) {
      alert('공지 내용을 입력해주세요.');
      return;
    }

    const response = await fetch(`/api/notices?id=${editingNotice.id}`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify(editingNotice),
    });

    if (!response.ok) {
      alert('공지 수정에 실패했습니다.');
      return;
    }

    setEditingNotice(null);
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

  if (!isAuthenticated) {
    return (
      <div className="flex h-full items-center justify-center bg-app-surface p-6">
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
    <div className="flex h-full min-w-0 flex-col overflow-y-auto bg-app-surface px-3 py-4 pb-24 sm:p-6">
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
        <div className="grid flex-1 gap-4 md:grid-cols-2">
          {/* 활동 로그 세션 타임라인 */}
          <div className="rounded-[24px] border border-white/85 bg-white/[0.86] p-4 shadow-[0_14px_35px_rgba(15,23,42,0.06)] ring-1 ring-emerald-100/55 backdrop-blur-xl flex flex-col h-[70vh]">
            <div className="mb-4 flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-xs font-black uppercase tracking-widest text-emerald-700">로그인 세션별 활동 기록</h3>
                <p className="text-[10px] text-slate-500 font-semibold mt-0.5">사용자 접속 시간대별 상세 타임라인</p>
              </div>
              <button onClick={() => void fetchLogs()} className="rounded-lg bg-emerald-50 px-3 py-1 text-[11px] font-black text-emerald-700 hover:bg-emerald-100 transition">새로고침</button>
            </div>
            
            <div className="flex-1 overflow-y-auto pr-1 space-y-3 custom-scrollbar text-[11px]">
              {sessions.map((session: any) => {
                const isExpanded = expandedSessions.includes(session.id);
                const formattedDate = new Date(session.loginTime).toLocaleDateString('ko-KR', {
                  month: 'short',
                  day: 'numeric',
                  weekday: 'short'
                });
                const loginTimeString = new Date(session.loginTime).toLocaleTimeString('ko-KR', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                  hour12: false
                });

                return (
                  <div key={session.id} className="rounded-2xl border border-slate-100 bg-white shadow-sm overflow-hidden transition-all duration-300 hover:shadow-md">
                    {/* 세션 요약 헤더 */}
                    <button 
                      onClick={() => toggleSession(session.id)}
                      className="w-full text-left p-3.5 flex items-center justify-between gap-3 bg-slate-50/50 hover:bg-slate-50 transition-colors"
                    >
                      <div className="min-w-0 flex-1 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-slate-900 flex items-center justify-center shrink-0 text-white font-black text-xs shadow-sm">
                          {(session.user || '익명').substring(0, 2)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="font-extrabold text-slate-800 text-xs">{session.user}</span>
                            <span className="text-[9px] bg-slate-200/60 text-slate-600 px-1 rounded font-bold">
                              {session.actions.length + 1}개 행동
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-500 font-semibold mt-0.5">
                            {formattedDate} {loginTimeString} 로그인
                          </p>
                        </div>
                      </div>
                      <span className="material-icons-round text-slate-400 text-lg transition-transform duration-300" style={{ transform: isExpanded ? 'rotate(180deg)' : 'none' }}>
                        expand_more
                      </span>
                    </button>

                    {/* 세션 상세 타임라인 */}
                    {isExpanded && (
                      <div className="p-3.5 border-t border-slate-50 bg-white/70 space-y-4 relative">
                        {/* 수직 타임라인 라인 */}
                        <div className="absolute left-[25px] top-[24px] bottom-[24px] w-0.5 bg-slate-100"></div>

                        {/* 1. 로그인 이벤트 표시 */}
                        <div className="relative flex gap-3 items-start z-10">
                          <div className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center text-[10px] shadow-sm ml-1 ring-4 ring-white">
                            <span className="material-icons-round text-xs font-bold">login</span>
                          </div>
                          <div className="flex-1 min-w-0 pt-0.5">
                            <div className="flex justify-between items-center gap-2">
                              <span className="font-bold text-slate-700">서비스 접속 (로그인)</span>
                              <span className="text-[9px] font-bold text-slate-400 font-mono">
                                {new Date(session.loginTime).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* 2. 세부 액션들 */}
                        {session.actions.map((log: any) => {
                          let meta: any = null;
                          try {
                            meta = log.metadata ? (typeof log.metadata === 'string' ? JSON.parse(log.metadata) : log.metadata) : null;
                          } catch (e) {}

                          let badgeColor = 'bg-slate-100 text-slate-700 ring-slate-100';
                          let iconName = 'touch_app';
                          let actionText = log.action;
                          let detailsText = '';

                          switch (log.action) {
                            case 'LOGOUT':
                              badgeColor = 'bg-slate-100 text-slate-500 ring-slate-100';
                              iconName = 'logout';
                              actionText = '로그아웃';
                              detailsText = '접속 종료';
                              break;
                            case 'TAB_CHANGE':
                              badgeColor = 'bg-indigo-50 text-indigo-700 ring-indigo-50';
                              iconName = 'tab';
                              actionText = '화면 전환';
                              const tabNames: Record<string, string> = {
                                home: '🏠 홈',
                                ledger: '📒 장부내역',
                                stats: '📊 자산분석',
                                community: '💬 공지/영수증',
                                admin: '⚙ 관리자'
                              };
                              detailsText = `[${tabNames[meta?.to] || meta?.to || '홈'}] 탭으로 이동`;
                              break;
                            case 'BUTTON_CLICK':
                              badgeColor = 'bg-sky-50 text-sky-700 ring-sky-50';
                              iconName = 'touch_app';
                              actionText = '버튼 클릭';
                              detailsText = `"${meta?.button || '특정'}" 기능 버튼 클릭`;
                              break;
                            case 'TRANSACTION_EDIT':
                              badgeColor = 'bg-amber-50 text-amber-700 ring-amber-50';
                              iconName = 'edit_note';
                              actionText = '장부 수정';
                              detailsText = meta ? `적요: "${meta.content || ''}" (${meta.amount ? `${meta.amount.toLocaleString()}원` : ''})` : '';
                              break;
                            case 'TRANSACTION_BATCH_UPDATE':
                              badgeColor = 'bg-purple-50 text-purple-700 ring-purple-50';
                              iconName = 'save_as';
                              actionText = '장부 일괄 변경';
                              detailsText = `장부 내역 ${meta?.count || 0}건 일괄 변경`;
                              break;
                            case 'EVENT_CREATE':
                              badgeColor = 'bg-pink-50 text-pink-700 ring-pink-50';
                              iconName = 'event';
                              actionText = '일정 등록';
                              detailsText = meta ? `"${meta.title || ''}" (${meta.date || ''})` : '';
                              break;
                            case 'NOTICE_DELETE':
                              badgeColor = 'bg-rose-50 text-rose-700 ring-rose-50';
                              iconName = 'delete_forever';
                              actionText = '공지 삭제';
                              detailsText = `공지 ID: ${meta?.id || log.metadata || ''}`;
                              break;
                            case 'VOTE_DELETE':
                              badgeColor = 'bg-rose-50 text-rose-700 ring-rose-50';
                              iconName = 'delete_sweep';
                              actionText = '투표 삭제';
                              detailsText = `투표 ID: ${meta?.id || log.metadata || ''}`;
                              break;
                            case 'NOTICE_DELETE_ALL':
                              badgeColor = 'bg-red-50 text-red-700 ring-red-50';
                              iconName = 'delete_sweep';
                              actionText = '공지 전체 삭제';
                              detailsText = '모든 공지사항을 일괄 삭제함';
                              break;
                            case 'EXCEL_UPLOAD':
                              badgeColor = 'bg-emerald-50 text-emerald-700 ring-emerald-50';
                              iconName = 'file_upload';
                              actionText = '엑셀 업로드';
                              detailsText = `장부 엑셀 데이터 반영 (${meta?.rawLength || 0}자)`;
                              break;
                          }

                          return (
                            <div key={log.id} className="relative flex gap-3 items-start z-10">
                              <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 border border-white ring-4 ring-white ${badgeColor}`}>
                                <span className="material-icons-round text-[13px]">{iconName}</span>
                              </div>
                              <div className="flex-1 min-w-0 pt-0.5">
                                <div className="flex justify-between items-center gap-2">
                                  <span className="font-bold text-slate-700">{actionText}</span>
                                  <span className="text-[9px] font-bold text-slate-400 font-mono">
                                    {new Date(log.timestamp).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}
                                  </span>
                                </div>
                                {detailsText && (
                                  <p className="text-slate-500 font-medium mt-0.5 break-all break-keep">
                                    {detailsText}
                                  </p>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
              {sessions.length === 0 && (
                <div className="py-12 text-center text-sm font-semibold text-slate-400">활동 로그가 없습니다.</div>
              )}
            </div>
          </div>
          
          {/* 채팅 로그 */}
          <div className="rounded-[24px] border border-white/85 bg-white/[0.86] p-4 shadow-[0_14px_35px_rgba(15,23,42,0.06)] ring-1 ring-emerald-100/55 backdrop-blur-xl flex flex-col h-[70vh]">
            <div className="mb-4 flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-xs font-black uppercase tracking-widest text-yellow-700">채팅 로그</h3>
                <p className="text-[10px] text-slate-500 font-semibold mt-0.5">AI 비서 봉구와 나눈 대화 기록</p>
              </div>
              <button onClick={onShowChatLogs} className="rounded-lg bg-yellow-50 px-3 py-1 text-[11px] font-black text-yellow-700 hover:bg-yellow-100 transition">상세 보기</button>
            </div>
            
            <div className="flex-1 overflow-y-auto pr-1 space-y-2 custom-scrollbar text-[11px]">
              {logs.chat.filter((log) => log.role !== 'assistant_chunk').map((log) => (
                <div key={log.id} className="rounded-xl bg-white/80 p-3 ring-1 ring-emerald-100/60 shadow-sm transition hover:shadow">
                  <div className="flex justify-between items-center gap-2 mb-1">
                    <span className="font-extrabold text-slate-700">{log.user} ({log.role === 'user' ? '사용자' : '봉구'})</span>
                    <span className="text-[9px] font-bold text-slate-400 font-mono">{formatLogTime(log.timestamp)}</span>
                  </div>
                  <div className="text-slate-600 font-semibold whitespace-pre-wrap leading-relaxed">{log.content}</div>
                </div>
              ))}
              {logs.chat.length === 0 && <div className="py-8 text-center text-sm font-semibold text-slate-400">채팅 로그가 없습니다.</div>}
            </div>
          </div>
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

          <div className="rounded-[24px] border border-white/85 bg-white/[0.86] p-4 shadow-[0_14px_35px_rgba(15,23,42,0.06)] ring-1 ring-emerald-100/55 backdrop-blur-xl">
            {manageTab === 'notices' && (
              <div className="space-y-3">
                {notices.map((notice) => (
                  <div key={notice.id} className="rounded-2xl bg-white/80 p-4 ring-1 ring-emerald-100/60">
                    {editingNotice?.id === notice.id ? (
                      <div className="space-y-2">
                        <input type="text" value={editingNotice.user} onChange={(event) => setEditingNotice({ ...editingNotice, user: event.target.value })} placeholder="등록자" className="w-full rounded-xl border border-emerald-100 bg-white px-3 py-2 text-sm outline-none" />
                        <input type="text" value={editingNotice.date} onChange={(event) => setEditingNotice({ ...editingNotice, date: event.target.value })} placeholder="날짜" className="w-full rounded-xl border border-emerald-100 bg-white px-3 py-2 text-sm outline-none" />
                        <textarea value={editingNotice.content} onChange={(event) => setEditingNotice({ ...editingNotice, content: event.target.value })} rows={4} className="w-full rounded-2xl border border-emerald-100 bg-white px-4 py-3 text-sm outline-none" />
                        <div className="flex gap-2">
                          <button onClick={() => void handleSaveNotice()} className="flex-1 rounded-xl bg-slate-950 py-2.5 text-sm font-black text-yellow-300">수정 저장</button>
                          <button onClick={() => setEditingNotice(null)} className="rounded-xl border border-emerald-100 bg-white px-4 py-2.5 text-sm font-black text-slate-500">취소</button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="whitespace-pre-wrap text-sm font-bold leading-relaxed text-slate-800">{notice.content}</p>
                          <p className="mt-2 text-[11px] font-semibold text-slate-400">{notice.user} · {notice.date}</p>
                        </div>
                        <div className="flex gap-2">
                          <button onClick={() => setEditingNotice({ ...notice })} className="rounded-lg bg-emerald-50 p-2 text-emerald-700"><span className="material-icons-round text-sm">edit</span></button>
                          <button onClick={() => void handleDeleteNotice(notice.id)} className="rounded-lg bg-red-50 p-2 text-red-500"><span className="material-icons-round text-sm">delete</span></button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
                {notices.length === 0 && <div className="py-10 text-center text-sm font-semibold text-slate-400">등록된 공지사항이 없습니다.</div>}
              </div>
            )}

            {manageTab === 'members' && (
              <div className="space-y-3">
                <div className="flex gap-2">
                  <input type="text" value={newMemberName} onChange={(event) => setNewMemberName(event.target.value)} placeholder="새 회원 이름" className="flex-1 rounded-xl border border-emerald-100 bg-white px-4 py-3 text-sm outline-none" />
                  <button onClick={() => void handleAddMember()} className="rounded-xl bg-emerald-600 px-4 py-3 text-sm font-black text-white">추가</button>
                </div>
                {members.map((member) => (
                  <div key={member.id} className="rounded-2xl bg-white/80 p-4 ring-1 ring-emerald-100/60">
                    {editingMemberId === member.id ? (
                      <div className="flex gap-2">
                        <input type="text" value={editingMemberName} onChange={(event) => setEditingMemberName(event.target.value)} className="flex-1 rounded-xl border border-emerald-100 bg-white px-4 py-2.5 text-sm outline-none" />
                        <button onClick={() => void handleSaveMember()} className="rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-black text-yellow-300">저장</button>
                        <button onClick={() => { setEditingMemberId(null); setEditingMemberName(''); }} className="rounded-xl border border-emerald-100 bg-white px-4 py-2.5 text-sm font-black text-slate-500">취소</button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-3">
                        <div className="text-sm font-black text-slate-800">{member.name}</div>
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
                    <div className="text-sm font-black text-slate-800">{item.title}</div>
                    <div className="mt-1 text-[11px] font-semibold text-slate-400">{item.user} · {item.date}</div>
                  </div>
                ))}
                {events.length === 0 && <div className="py-10 text-center text-sm font-semibold text-slate-400">등록된 일정이 없습니다.</div>}
              </div>
            )}

            {manageTab === 'votes' && (
              <div className="space-y-2">
                {votes.map((vote) => (
                  <div key={vote.id} className="rounded-2xl bg-white/80 p-4 ring-1 ring-emerald-100/60">
                    <div className="text-sm font-black text-slate-800">{vote.title}</div>
                    <div className="mt-1 text-[11px] font-semibold text-slate-400">{vote.createdBy} · 항목 {vote.options.length}개</div>
                  </div>
                ))}
                {votes.length === 0 && <div className="py-10 text-center text-sm font-semibold text-slate-400">등록된 투표가 없습니다.</div>}
              </div>
            )}
          </div>

          <button onClick={() => void fetchManageData()} className="rounded-[16px] border border-emerald-100 bg-white/[0.84] py-3 text-sm font-black text-emerald-700 shadow-sm">새로고침</button>
        </div>
      )}
    </div>
  );
}
