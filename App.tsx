import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { BootstrapData, SessionInfo, TabId } from './lib/types';
import { parseTxDate } from './lib/format';
import { api } from './lib/api';
import { Icon, Logo, Avatar, useToast, Badge } from './components/ui';
import Login from './components/Login';
import Home from './components/Home';
import Ledger from './components/Ledger';
import Stats from './components/Stats';
import Community from './components/Community';
import Settlement from './components/Settlement';
import CalendarView from './components/CalendarView';
import AllMenu from './components/AllMenu';
import Admin from './components/Admin';
import Chat from './components/Chat';

const NAV: { id: TabId; label: string; icon: string; title: string }[] = [
  { id: 'home', label: '홈', icon: 'space_dashboard', title: '사이좋계' },
  { id: 'ledger', label: '입출금 장부', icon: 'account_balance_wallet', title: '입출금 장부' },
  { id: 'stats', label: '자산 분석', icon: 'insights', title: '자산 분석' },
  { id: 'community', label: '공지 · 영수증', icon: 'campaign', title: '공지 · 영수증' },
  { id: 'settlement', label: '모임 정산', icon: 'calculate', title: '모임 정산' },
  { id: 'calendar', label: '일정 달력', icon: 'calendar_month', title: '일정 달력' },
  { id: 'menu', label: '전체 메뉴', icon: 'apps', title: '전체 메뉴' },
];

const TAB_IDS: TabId[] = ['home', 'ledger', 'stats', 'community', 'settlement', 'calendar', 'menu', 'admin'];

const readTab = (): TabId => {
  const value = new URLSearchParams(window.location.search).get('tab') as TabId | null;
  return value && TAB_IDS.includes(value) ? value : 'home';
};

export default function App() {
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [data, setData] = useState<BootstrapData | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [tab, setTab] = useState<TabId>(readTab);
  const [viewAs, setViewAs] = useState<string | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const { show: showToast, node: toastNode } = useToast();

  const refresh = useCallback(async () => {
    setDataLoading(true);
    try {
      const next = await api<BootstrapData>('/api/bootstrap');
      setData(next);
      setSession(next.session);
    } catch (error) {
      const err = error as { status?: number; message?: string };
      if (err.status === 401) setSession(null);
      else showToast(err.message || '데이터를 불러오지 못했습니다.', 'error');
    } finally {
      setDataLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    (async () => {
      try {
        const me = await api<SessionInfo>('/api/auth/me');
        setSession(me);
      } catch {
        setSession(null);
      } finally {
        setAuthLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (session?.authenticated) void refresh();
  }, [session?.authenticated, refresh]);

  useEffect(() => {
    const title = tab === 'admin' ? '관리자 콘솔' : NAV.find((item) => item.id === tab)?.title || '사이좋계';
    document.title = `${title} — 사이좋계`;
    const url = new URL(window.location.href);
    if (tab === 'home') url.searchParams.delete('tab');
    else url.searchParams.set('tab', tab);
    window.history.replaceState(null, '', url.toString());
  }, [tab]);

  const navigate = (next: TabId) => {
    setTab(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const logout = async () => {
    try {
      await api('/api/auth/me', { method: 'DELETE' });
    } catch {
      /* noop */
    }
    setSession(null);
    setData(null);
    setViewAs(null);
  };

  const displayName = viewAs || session?.memberName || '';
  const isAdmin = session?.role === 'admin';
  const activeMeta = NAV.find((item) => item.id === tab);
  const unreadCount = useMemo(() => {
    if (!data) return 0;
    return data.notices.filter((n) => !n.expiredAt && Date.now() - n.timestamp < 1000 * 60 * 60 * 24 * 30).length;
  }, [data]);

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas">
        <div className="flex flex-col items-center gap-3">
          <Logo size={48} />
          <p className="text-[13px] font-bold text-muted">사이좋계를 불러오는 중…</p>
        </div>
      </div>
    );
  }

  if (!session?.authenticated) {
    return <Login onSuccess={(me) => setSession(me)} />;
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[260px] flex-col border-r border-[#E5E8EB] bg-white/85 backdrop-blur-xl lg:flex">
        <div className="flex items-center gap-3 px-6 pb-5 pt-7">
          <Logo size={40} />
          <div className="min-w-0">
            <p className="text-[18px] font-extrabold leading-tight tracking-tight">사이좋계</p>
            <p className="text-[11px] font-bold text-muted">우리은행 모임통장 장부</p>
          </div>
        </div>

        <div className="mx-4 mb-4 rounded-2xl border border-[#E8F3FF] bg-[#F5FAFF] px-3.5 py-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#1B64DA]">접속 중</span>
            <Badge tone="blue">{isAdmin ? '마스터' : '회원'}</Badge>
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <Avatar name={displayName} size={30} />
            <div className="min-w-0">
              <p className="truncate text-[13px] font-extrabold">{displayName || '회원'}</p>
              <p className="truncate text-[11px] font-semibold text-muted">
                {viewAs ? `${session.memberName} → ${viewAs} 시점` : isAdmin ? '총무 관리자' : '정회원'}
              </p>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">
          {NAV.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left text-[14px] font-bold transition ${
                  active ? 'bg-[#E8F3FF] text-[#1B64DA]' : 'text-sub hover:bg-[#F5F6F8] hover:text-ink'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                <Icon name={item.icon} size={21} className={active ? 'text-[#1B64DA]' : 'text-[#8B95A1]'} />
                {item.label}
              </button>
            );
          })}
          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate('admin')}
              className={`flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left text-[14px] font-bold transition ${
                tab === 'admin' ? 'bg-[#E8F3FF] text-[#1B64DA]' : 'text-sub hover:bg-[#F5F6F8] hover:text-ink'
              }`}
            >
              <Icon name="admin_panel_settings" size={21} className={tab === 'admin' ? 'text-[#1B64DA]' : 'text-[#8B95A1]'} />
              관리자 콘솔
            </button>
          )}
        </nav>

        <div className="border-t border-[#EEF0F2] px-4 py-4">
          <div className="flex items-center justify-between rounded-xl bg-[#F7F8FA] px-3 py-2">
            <span className="text-[10px] font-black tracking-widest text-muted">STAGING</span>
            <span className="text-[10px] font-bold text-muted">검증용 배포</span>
          </div>
          <button type="button" onClick={logout} className="mt-2 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-[12px] font-bold text-sub hover:bg-[#F5F6F8]">
            <Icon name="logout" size={17} />
            로그아웃
          </button>
        </div>
      </aside>

      <div className="lg:pl-[260px]">
        {/* Header */}
        <header className="sticky top-0 z-30 border-b border-[#E5E8EB] bg-canvas/85 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="lg:hidden">
                <Logo size={32} />
              </span>
              <div className="min-w-0">
                <h1 className="truncate text-[17px] font-extrabold tracking-tight sm:text-[19px]">
                  {tab === 'admin' ? '관리자 콘솔' : activeMeta?.title || '사이좋계'}
                </h1>
                <p className="hidden text-[11px] font-semibold text-muted sm:block">
                  {isAdmin ? '마스터 총무 모드 · 읽기/쓰기' : '정회원 모드 · 열람'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {isAdmin && data && (
                <div className="hidden items-center gap-1.5 rounded-full bg-white px-2 py-1 shadow-sm ring-1 ring-black/[0.04] md:flex">
                  <Icon name="visibility" size={16} className="text-[#8B95A1]" />
                  <select
                    aria-label="회원 시점 확인"
                    value={viewAs || ''}
                    onChange={(e) => setViewAs(e.target.value || null)}
                    className="max-w-[132px] cursor-pointer bg-transparent text-[12px] font-bold text-sub outline-none"
                  >
                    <option value="">마스터 본인 뷰</option>
                    {data.members
                      .filter((m) => m.name !== session.memberName)
                      .map((m) => (
                        <option key={m.name} value={m.name}>
                          {m.name} 시점
                        </option>
                      ))}
                  </select>
                </div>
              )}
              <button
                type="button"
                onClick={() => setNotifOpen(true)}
                className="relative flex h-10 w-10 items-center justify-center rounded-full bg-white text-sub shadow-sm ring-1 ring-black/[0.04] transition hover:text-ink"
                aria-label="알림센터 열기"
              >
                <Icon name="notifications" size={21} />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-negative px-1 text-[9px] font-black text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setChatOpen(true)}
                className="hidden h-10 items-center gap-1.5 rounded-full bg-ink px-3.5 text-[12px] font-bold text-white shadow-sm transition hover:bg-[#2A323D] sm:flex"
              >
                <Icon name="smart_toy" size={17} />
                봉구에게
              </button>
            </div>
          </div>
        </header>

        {/* Main */}
        <main className="mx-auto w-full max-w-[1240px] px-4 pb-28 pt-4 sm:px-6 sm:pt-6 lg:pb-12">
          {dataLoading && !data ? (
            <div className="grid gap-4 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-40 animate-pulse rounded-card bg-white/70" />
              ))}
            </div>
          ) : data ? (
            <>
              {tab === 'home' && <Home data={data} displayName={displayName} isAdmin={isAdmin} navigate={navigate} onOpenChat={() => setChatOpen(true)} refresh={refresh} toast={showToast} />}
              {tab === 'ledger' && <Ledger data={data} isAdmin={isAdmin} refresh={refresh} toast={showToast} />}
              {tab === 'stats' && <Stats data={data} />}
              {tab === 'community' && <Community data={data} isAdmin={isAdmin} displayName={displayName} refresh={refresh} toast={showToast} />}
              {tab === 'settlement' && <Settlement data={data} isAdmin={isAdmin} refresh={refresh} toast={showToast} />}
              {tab === 'calendar' && <CalendarView data={data} isAdmin={isAdmin} refresh={refresh} toast={showToast} />}
              {tab === 'menu' && <AllMenu data={data} isAdmin={isAdmin} navigate={navigate} onOpenChat={() => setChatOpen(true)} onLogout={logout} />}
              {tab === 'admin' && isAdmin && <Admin data={data} refresh={refresh} toast={showToast} />}
            </>
          ) : (
            <div className="card p-10 text-center">
              <p className="text-[14px] font-bold">데이터를 불러오지 못했습니다.</p>
              <button type="button" onClick={() => void refresh()} className="btn-primary mt-4">
                다시 시도
              </button>
            </div>
          )}
        </main>
      </div>

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E5E8EB] bg-white/92 backdrop-blur-xl lg:hidden safe-bottom">
        <div className="mx-auto flex h-[62px] max-w-md items-stretch justify-between px-2">
          {([
            { id: 'home' as string, label: '홈', icon: 'space_dashboard' },
            { id: 'ledger' as string, label: '장부', icon: 'account_balance_wallet' },
            { id: 'chat' as string, label: '봉구', icon: 'smart_toy' },
            { id: 'community' as string, label: '공지', icon: 'campaign' },
            { id: 'menu' as string, label: '전체', icon: 'apps' },
          ]).map((item) =>
            item.id === 'chat' ? (
              <button key="chat" type="button" onClick={() => setChatOpen(true)} className="flex flex-1 flex-col items-center justify-center gap-0.5 text-[#8B95A1]">
                <span className="flex h-8 w-8 items-center justify-center rounded-[12px] bg-ink text-[#FFE500]">
                  <Icon name="smart_toy" size={20} />
                </span>
                <span className="text-[10px] font-black">봉구</span>
              </button>
            ) : (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id as TabId)}
                className={`flex flex-1 flex-col items-center justify-center gap-0.5 ${tab === item.id ? 'text-ink' : 'text-[#8B95A1]'}`}
                aria-current={tab === item.id ? 'page' : undefined}
              >
                <span className={`flex h-8 w-8 items-center justify-center rounded-[12px] ${tab === item.id ? 'bg-[#E8F3FF] text-[#1B64DA]' : ''}`}>
                  <Icon name={item.icon} size={21} />
                </span>
                <span className="text-[10px] font-black">{item.label}</span>
              </button>
            ),
          )}
        </div>
      </nav>

      {/* Notification center: user-triggered, never auto-opens */}
      <NotificationCenter open={notifOpen} onClose={() => setNotifOpen(false)} data={data} isAdmin={isAdmin} onGo={(next) => { setNotifOpen(false); navigate(next); }} />

      <Chat open={chatOpen} onClose={() => setChatOpen(false)} member={displayName} toast={showToast} />

      {toastNode}
    </div>
  );
}

function NotificationCenter({
  open,
  onClose,
  data,
  isAdmin,
  onGo,
}: {
  open: boolean;
  onClose: () => void;
  data: BootstrapData | null;
  isAdmin: boolean;
  onGo: (tab: TabId) => void;
}) {
  if (!open) return null;
  const notices = (data?.notices || []).filter((n) => !n.expiredAt).slice(0, 5);
  const isoToday = new Date().toISOString().slice(0, 10);
  const upcoming = [
    ...(data?.events || []).map((e) => ({ id: `e-${e.id}`, title: e.title, iso: parseTxDate(e.date)?.key || e.date })),
    ...(data?.notices || [])
      .filter((n) => n.type === 'meeting' && n.meetingDate)
      .map((n) => ({ id: `n-${n.id}`, title: n.content, iso: parseTxDate(n.meetingDate)?.key || String(n.meetingDate) })),
  ]
    .filter((e) => e.iso >= isoToday)
    .sort((a, b) => a.iso.localeCompare(b.iso))
    .slice(0, 3);
  const unpaid = data && data.meetingSplits
    ? Object.values(data.meetingSplits)
        .flatMap((split) => Object.values(split.members))
        .filter((m) => m.status === 'unpaid')
    : [];

  return (
    <div className="fixed inset-0 z-[70]" role="dialog" aria-label="알림센터">
      <button type="button" aria-label="알림센터 닫기" className="absolute inset-0 bg-slate-950/20 lg:bg-transparent" onClick={onClose} />
      <div className="absolute right-3 top-[68px] flex max-h-[70svh] w-[min(92vw,392px)] flex-col overflow-hidden rounded-panel bg-white shadow-float ring-1 ring-black/[0.04] animate-pop lg:right-8">
        <div className="flex items-center justify-between border-b border-[#F0F2F4] px-4 py-3">
          <div className="flex items-center gap-2">
            <Icon name="notifications_active" size={20} className="text-primary" />
            <p className="text-[15px] font-extrabold">알림센터</p>
          </div>
          <button type="button" onClick={onClose} className="btn-ghost h-8 w-8 rounded-lg p-0" aria-label="닫기">
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {unpaid.length > 0 && (
            <button type="button" onClick={() => onGo('settlement')} className="mb-2 flex w-full items-start gap-3 rounded-2xl bg-[#FFF6E5] px-3.5 py-3 text-left">
              <Icon name="error" size={18} className="mt-0.5 text-[#B26B00]" />
              <span className="min-w-0">
                <span className="block text-[12px] font-extrabold text-[#8A5300]">미납 {unpaid.length}명</span>
                <span className="mt-0.5 block truncate text-[11px] font-semibold text-[#8A5300]/80">
                  {unpaid.map((m) => m.member).join(', ')} — 정산에서 확인하세요
                </span>
              </span>
            </button>
          )}
          <p className="mb-1.5 mt-1 text-[10px] font-black tracking-widest text-muted">최근 공지</p>
          {notices.length === 0 && <p className="rounded-xl bg-[#F7F8FA] px-3 py-4 text-center text-[12px] font-semibold text-muted">새 공지가 없습니다.</p>}
          {notices.map((notice) => (
            <button
              key={notice.id}
              type="button"
              onClick={() => onGo('community')}
              className="mb-1.5 w-full rounded-2xl border border-[#F0F2F4] px-3.5 py-3 text-left transition hover:border-[#DCE7F5] hover:bg-[#F7FAFF]"
            >
              <p className="flex items-center gap-1.5 text-[11px] font-bold text-primary">
                {notice.type === 'meeting' ? '모임 공지' : '일반 공지'}
                <span className="text-muted">· {new Date(notice.timestamp).toLocaleDateString('ko-KR')}</span>
              </p>
              <p className="mt-1 line-clamp-2 text-[13px] font-semibold leading-snug">{notice.content}</p>
            </button>
          ))}
          <p className="mb-1.5 mt-3 text-[10px] font-black tracking-widest text-muted">다가오는 일정</p>
          {upcoming.length === 0 && <p className="rounded-xl bg-[#F7F8FA] px-3 py-4 text-center text-[12px] font-semibold text-muted">예정된 일정이 없습니다.</p>}
          {upcoming.map((event) => (
            <button key={event.id} type="button" onClick={() => onGo('calendar')} className="mb-1.5 flex w-full items-center gap-3 rounded-2xl bg-[#F7F8FA] px-3.5 py-2.5 text-left">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[11px] font-black text-primary shadow-sm">{event.iso.slice(5).replace('-', '/')}</span>
              <span className="min-w-0 flex-1 truncate text-[13px] font-bold">{event.title}</span>
            </button>
          ))}
        </div>
        <div className="border-t border-[#F0F2F4] px-4 py-3">
          <button type="button" onClick={() => onGo('community')} className="btn-soft w-full py-2.5 text-[13px]">
            공지·투표 전체보기
          </button>
          {isAdmin && <p className="mt-2 text-center text-[10px] font-semibold text-muted">관리자는 공지 작성·수정이 가능합니다.</p>}
        </div>
      </div>
    </div>
  );
}
