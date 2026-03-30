import React, { useEffect, useMemo, useState } from 'react';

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
  role: 'user' | 'assistant';
  content: string;
  provider?: string | null;
  timestamp: number;
}

interface AdminChatLogsProps {
  show: boolean;
  onClose: () => void;
  isAdmin: boolean;
  adminPassword?: string | null;
}

const formatTimestamp = (value: number) =>
  new Date(value).toLocaleString('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });

const parseMetadata = (value?: string | null) => {
  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
};

export default function AdminChatLogs({ show, onClose, isAdmin, adminPassword }: AdminChatLogsProps) {
  const [activityLogs, setActivityLogs] = useState<ActivityLogRecord[]>([]);
  const [chatLogs, setChatLogs] = useState<ChatLogRecord[]>([]);
  const [selectedUser, setSelectedUser] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'activity' | 'chat'>('activity');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!show || !isAdmin) {
      return;
    }

    const fetchLogs = async () => {
      setLoading(true);
      setError('');

      try {
        const response = await fetch('/api/logs', {
          headers: {
            Authorization: adminPassword || ''
          }
        });

        if (!response.ok) {
          const payload = await response.json().catch(() => ({}));
          throw new Error(payload?.error || '관리자 기록을 불러오지 못했습니다.');
        }

        const payload = await response.json() as { activity?: ActivityLogRecord[]; chat?: ChatLogRecord[] };
        const nextActivity = Array.isArray(payload.activity) ? payload.activity : [];
        const nextChat = Array.isArray(payload.chat) ? payload.chat : [];

        setActivityLogs(nextActivity);
        setChatLogs(nextChat);

        const nextUsers = Array.from(new Set([...nextActivity, ...nextChat].map((record) => record.user).filter(Boolean)));
        setSelectedUser((current) => current || nextUsers[0] || '');
      } catch (fetchError: any) {
        console.error(fetchError);
        setError(fetchError?.message || '관리자 기록을 불러오는 중 오류가 발생했습니다.');
      } finally {
        setLoading(false);
      }
    };

    void fetchLogs();
  }, [show, isAdmin, adminPassword]);

  const users = useMemo(
    () => Array.from(new Set([...activityLogs, ...chatLogs].map((record) => record.user).filter(Boolean))),
    [activityLogs, chatLogs]
  );

  const filteredActivity = useMemo(
    () => activityLogs.filter((record) => !selectedUser || record.user === selectedUser),
    [activityLogs, selectedUser]
  );

  const filteredChat = useMemo(
    () => chatLogs.filter((record) => !selectedUser || record.user === selectedUser),
    [chatLogs, selectedUser]
  );

  if (!show || !isAdmin) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="flex h-[84vh] w-full max-w-6xl flex-col overflow-hidden rounded-[32px] bg-white shadow-2xl">
        <div className="flex items-center justify-between bg-gray-900 px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <span className="material-icons-round">manage_search</span>
            <div>
              <h2 className="text-lg font-black">전체 사용자 기록</h2>
              <p className="text-xs text-white/60">관리자 김봉정만 볼 수 있습니다.</p>
            </div>
          </div>
          <button onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20">
            <span className="material-icons-round">close</span>
          </button>
        </div>

        <div className="flex flex-1 overflow-hidden">
          <aside className="w-64 shrink-0 border-r border-gray-100 bg-gray-50">
            <div className="border-b border-gray-100 px-4 py-4">
              <p className="text-xs font-black uppercase tracking-wider text-gray-400">사용자 목록</p>
            </div>
            <div className="max-h-full overflow-y-auto no-scrollbar p-3 space-y-2">
              {users.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-gray-200 bg-white px-4 py-6 text-center text-xs font-medium text-gray-400">
                  사용자 기록이 없습니다.
                </div>
              ) : (
                users.map((user) => (
                  <button
                    key={user}
                    onClick={() => setSelectedUser(user)}
                    className={`w-full rounded-2xl border px-4 py-3 text-left transition-all ${selectedUser === user ? 'border-blue-200 bg-blue-50 text-blue-700' : 'border-transparent bg-white text-gray-700 hover:border-gray-200'}`}
                  >
                    <p className="text-sm font-black">{user}</p>
                    <p className="mt-1 text-[11px] font-medium text-gray-400">
                      활동 {activityLogs.filter((record) => record.user === user).length}건 · 채팅 {chatLogs.filter((record) => record.user === user).length}건
                    </p>
                  </button>
                ))
              )}
            </div>
          </aside>

          <main className="flex flex-1 flex-col overflow-hidden bg-white">
            <div className="border-b border-gray-100 px-6 py-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-black text-gray-900">{selectedUser || '전체 사용자'}</h3>
                  <p className="mt-1 text-xs text-gray-400">로그인, 탭 이동, AI 대화 기록을 한곳에서 확인합니다.</p>
                </div>
                <div className="flex rounded-xl bg-gray-100 p-1">
                  <button
                    onClick={() => setActiveTab('activity')}
                    className={`rounded-lg px-3 py-2 text-xs font-bold transition-all ${activeTab === 'activity' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'}`}
                  >
                    활동 기록
                  </button>
                  <button
                    onClick={() => setActiveTab('chat')}
                    className={`rounded-lg px-3 py-2 text-xs font-bold transition-all ${activeTab === 'chat' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'}`}
                  >
                    채팅 기록
                  </button>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto bg-gray-50 p-6 no-scrollbar">
              {loading && (
                <div className="rounded-2xl border border-gray-100 bg-white px-4 py-10 text-center text-sm font-medium text-gray-400">
                  기록을 불러오는 중입니다...
                </div>
              )}

              {!loading && error && (
                <div className="rounded-2xl border border-red-100 bg-red-50 px-4 py-4 text-sm font-medium text-red-600">
                  {error}
                </div>
              )}

              {!loading && !error && activeTab === 'activity' && (
                <div className="space-y-3">
                  {filteredActivity.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-gray-200 bg-white px-4 py-10 text-center text-sm font-medium text-gray-400">
                      활동 기록이 없습니다.
                    </div>
                  ) : (
                    filteredActivity.map((record) => {
                      const metadata = parseMetadata(record.metadata);
                      return (
                        <div key={record.id} className="rounded-2xl border border-gray-100 bg-white px-4 py-4 shadow-sm">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-black text-blue-700">
                                {record.action}
                              </span>
                              <span className="text-sm font-bold text-gray-800">{record.user}</span>
                            </div>
                            <span className="text-[11px] font-medium text-gray-400">{formatTimestamp(record.timestamp)}</span>
                          </div>
                          {metadata && (
                            <pre className="mt-3 overflow-x-auto rounded-2xl bg-gray-50 px-3 py-3 text-[11px] leading-relaxed text-gray-600">
                              {typeof metadata === 'string' ? metadata : JSON.stringify(metadata, null, 2)}
                            </pre>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {!loading && !error && activeTab === 'chat' && (
                <div className="space-y-3">
                  {filteredChat.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-gray-200 bg-white px-4 py-10 text-center text-sm font-medium text-gray-400">
                      채팅 기록이 없습니다.
                    </div>
                  ) : (
                    filteredChat.map((record) => (
                      <div
                        key={record.id}
                        className={`rounded-2xl px-4 py-4 shadow-sm ${record.role === 'user' ? 'border border-blue-100 bg-blue-50' : 'border border-gray-100 bg-white'}`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <span className={`rounded-full px-2.5 py-1 text-[10px] font-black ${record.role === 'user' ? 'bg-blue-600 text-white' : 'bg-gray-900 text-white'}`}>
                              {record.role === 'user' ? '사용자' : 'AI'}
                            </span>
                            <span className="text-sm font-bold text-gray-800">{record.user}</span>
                            {record.provider && (
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">{record.provider}</span>
                            )}
                          </div>
                          <span className="text-[11px] font-medium text-gray-400">{formatTimestamp(record.timestamp)}</span>
                        </div>
                        <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-gray-700">{record.content}</p>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
