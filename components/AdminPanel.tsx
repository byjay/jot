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
      <div className="flex h-full items-center justify-center bg-[#f5f7fa] p-6">
        <form onSubmit={handleLogin} className="w-full max-w-sm rounded-3xl border border-gray-100 bg-white p-8 text-center shadow-lg">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-gray-900 text-white">
            <span className="material-icons-round text-3xl">admin_panel_settings</span>
          </div>
          <h2 className="mb-2 text-xl font-extrabold text-gray-900">관리자 모드</h2>
          <p className="mb-6 text-xs text-gray-400">관리자 비밀번호를 입력하면 수정 기능을 사용할 수 있습니다.</p>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="관리자 비밀번호"
            className="w-full rounded-2xl border border-gray-200 bg-gray-50 px-4 py-4 text-center text-lg font-bold outline-none"
          />
          <button type="submit" className="mt-4 w-full rounded-2xl bg-gray-900 py-4 font-bold text-white">
            관리자 접속
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="flex h-full min-w-0 flex-col overflow-y-auto bg-[#f5f7fa] px-3 py-4 pb-24 sm:p-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-gray-900">시스템 관리</h1>
          <div className="mt-2 flex flex-wrap gap-2">
            {(['upload', 'logs', 'manage', 'architecture'] as const).map((mode) => (
              <button key={mode} onClick={() => setViewMode(mode)} className={`rounded-full px-3 py-1 text-[10px] font-bold ${viewMode === mode ? 'bg-gray-900 text-white' : 'bg-white text-gray-500 border border-gray-100'}`}>
                {mode === 'upload' ? '데이터 업로드' : mode === 'logs' ? '기록 확인' : mode === 'manage' ? '데이터 관리' : '구조 문서'}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => void handleForceLogoutAll()}
            className="rounded-full border border-red-100 bg-red-50 px-3 py-2 text-[11px] font-bold text-red-600"
          >
            전체 로그아웃
          </button>
          <button onClick={() => setIsAuthenticated(false)} className="flex h-10 w-10 items-center justify-center rounded-full border border-gray-100 bg-white">
            <span className="material-icons-round text-gray-500">logout</span>
          </button>
        </div>
      </div>

      {viewMode === 'upload' && (
        <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
          <h3 className="mb-2 text-sm font-bold text-gray-800">장부 데이터 업로드</h3>
          <p className="mb-4 text-xs text-gray-500">엑셀 표를 그대로 붙여넣고 장부 반영을 누르면 됩니다.</p>
          <textarea value={rawData} onChange={(event) => setRawData(event.target.value)} rows={12} className="w-full rounded-2xl bg-gray-50 p-4 text-sm outline-none" />
          <div className="mt-4 flex gap-2">
            <button onClick={handlePasteClipboard} className="flex-1 rounded-xl bg-green-600 py-3 text-sm font-bold text-white">클립보드 붙여넣기</button>
            <button onClick={() => setRawData('')} className="rounded-xl bg-gray-100 px-4 py-3 text-sm font-bold text-gray-600">초기화</button>
            <button onClick={handleSaveUpload} className="flex-1 rounded-xl bg-blue-600 py-3 text-sm font-bold text-white">장부 반영</button>
          </div>
        </div>
      )}

      {viewMode === 'logs' && (
        <div className="grid flex-1 gap-4 md:grid-cols-2">
          <div className="rounded-3xl border border-gray-100 bg-white p-4 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-widest text-gray-500">활동 로그</h3>
              <button onClick={() => void fetchLogs()} className="rounded-lg bg-gray-100 px-3 py-1 text-[11px] font-bold text-gray-600">새로고침</button>
            </div>
            <div className="space-y-2 text-[11px]">
              {logs.activity.map((log) => (
                <div key={log.id} className="rounded-xl bg-gray-50 p-3">
                  <div className="font-bold text-blue-600">{log.user}</div>
                  <div className="font-medium text-gray-700">{log.action}</div>
                  <div className="mt-1 text-[10px] font-medium text-gray-400">{formatLogTime(log.timestamp)}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-3xl border border-gray-100 bg-white p-4 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-widest text-purple-600">채팅 로그</h3>
              <button onClick={onShowChatLogs} className="rounded-lg bg-indigo-100 px-3 py-1 text-[11px] font-bold text-indigo-600">상세 보기</button>
            </div>
            <div className="space-y-2 text-[11px]">
              {logs.chat.filter((log) => log.role !== 'assistant_chunk').map((log) => (
                <div key={log.id} className="rounded-xl bg-gray-50 p-3">
                  <div className="font-bold text-gray-700">{log.user} ({log.role})</div>
                  <div className="text-gray-500">{log.content}</div>
                  <div className="mt-1 text-[10px] font-medium text-gray-400">{formatLogTime(log.timestamp)}</div>
                </div>
              ))}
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
              <button key={tab} onClick={() => setManageTab(tab)} className={`rounded-xl py-2 text-xs font-bold ${manageTab === tab ? 'bg-gray-900 text-white' : 'bg-white text-gray-500 border border-gray-200'}`}>
                {label}
              </button>
            ))}
          </div>
          <div className="rounded-3xl border border-gray-100 bg-white p-4 shadow-sm">
            {manageTab === 'notices' && (
              <div className="space-y-3">
                {notices.map((notice) => (
                  <div key={notice.id} className="rounded-2xl bg-gray-50 p-4">
                    {editingNotice?.id === notice.id ? (
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={editingNotice.user}
                          onChange={(event) => setEditingNotice({ ...editingNotice, user: event.target.value })}
                          placeholder="등록자"
                          className="w-full rounded-xl bg-white px-3 py-2 text-sm outline-none"
                        />
                        <input
                          type="text"
                          value={editingNotice.date}
                          onChange={(event) => setEditingNotice({ ...editingNotice, date: event.target.value })}
                          placeholder="날짜"
                          className="w-full rounded-xl bg-white px-3 py-2 text-sm outline-none"
                        />
                        <textarea
                          value={editingNotice.content}
                          onChange={(event) => setEditingNotice({ ...editingNotice, content: event.target.value })}
                          rows={4}
                          className="w-full rounded-2xl bg-white px-4 py-3 text-sm outline-none"
                        />
                        <div className="flex gap-2">
                          <button onClick={() => void handleSaveNotice()} className="flex-1 rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white">수정 저장</button>
                          <button onClick={() => setEditingNotice(null)} className="rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-gray-500">취소</button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold leading-relaxed text-gray-800 whitespace-pre-wrap">{notice.content}</p>
                          <p className="mt-2 text-[11px] text-gray-400">{notice.user} · {notice.date}</p>
                        </div>
                        <div className="flex gap-2">
                          <button onClick={() => setEditingNotice({ ...notice })} className="rounded-lg bg-blue-100 p-2 text-blue-600">
                            <span className="material-icons-round text-sm">edit</span>
                          </button>
                          <button onClick={() => void handleDeleteNotice(notice.id)} className="rounded-lg bg-red-100 p-2 text-red-500">
                            <span className="material-icons-round text-sm">delete</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
                {notices.length === 0 && <div className="py-10 text-center text-sm text-gray-400">등록된 공지사항이 없습니다.</div>}
              </div>
            )}
            {manageTab === 'members' && (
              <div className="space-y-3">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newMemberName}
                    onChange={(event) => setNewMemberName(event.target.value)}
                    placeholder="새 회원 이름"
                    className="flex-1 rounded-xl bg-gray-50 px-4 py-3 text-sm outline-none"
                  />
                  <button onClick={() => void handleAddMember()} className="rounded-xl bg-amber-500 px-4 py-3 text-sm font-bold text-white">추가</button>
                </div>
                {members.map((member) => (
                  <div key={member.id} className="rounded-2xl bg-gray-50 p-4">
                    {editingMemberId === member.id ? (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={editingMemberName}
                          onChange={(event) => setEditingMemberName(event.target.value)}
                          className="flex-1 rounded-xl bg-white px-4 py-2.5 text-sm outline-none"
                        />
                        <button onClick={() => void handleSaveMember()} className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-white">저장</button>
                        <button onClick={() => { setEditingMemberId(null); setEditingMemberName(''); }} className="rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-gray-500">취소</button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-3">
                        <div className="text-sm font-bold text-gray-800">{member.name}</div>
                        <div className="flex gap-2">
                          <button onClick={() => { setEditingMemberId(member.id); setEditingMemberName(member.name); }} className="rounded-lg bg-amber-100 p-2 text-amber-600">
                            <span className="material-icons-round text-sm">edit</span>
                          </button>
                          <button onClick={() => void handleDeleteMember(member.id)} className="rounded-lg bg-red-100 p-2 text-red-500">
                            <span className="material-icons-round text-sm">delete</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
                {members.length === 0 && <div className="py-10 text-center text-sm text-gray-400">등록된 회원이 없습니다.</div>}
              </div>
            )}
            {manageTab === 'events' && (
              <div className="space-y-2">
                {events.map((item) => (
                  <div key={item.id} className="rounded-2xl bg-gray-50 p-4">
                    <div className="text-sm font-bold text-gray-800">{item.title}</div>
                    <div className="mt-1 text-[11px] text-gray-400">{item.user} · {item.date}</div>
                  </div>
                ))}
                {events.length === 0 && <div className="py-10 text-center text-sm text-gray-400">등록된 일정이 없습니다.</div>}
              </div>
            )}
            {manageTab === 'votes' && (
              <div className="space-y-2">
                {votes.map((vote) => (
                  <div key={vote.id} className="rounded-2xl bg-gray-50 p-4">
                    <div className="text-sm font-bold text-gray-800">{vote.title}</div>
                    <div className="mt-1 text-[11px] text-gray-400">{vote.createdBy} · 항목 {vote.options.length}개</div>
                  </div>
                ))}
                {votes.length === 0 && <div className="py-10 text-center text-sm text-gray-400">등록된 투표가 없습니다.</div>}
              </div>
            )}
          </div>
          <button onClick={() => void fetchManageData()} className="rounded-xl bg-gray-100 py-3 text-sm font-bold text-gray-600">새로고침</button>
        </div>
      )}
    </div>
  );
}
