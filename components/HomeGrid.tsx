import React, { useMemo } from 'react';
import { Transaction, Notice, Event } from '../types';
import AdComponent from './AdComponent';
import { NICKNAME_MAP } from '../services/memberLedgerService';

interface HomeGridProps {
  onNavigate: (tab: 'ledger' | 'stats' | 'community' | 'admin') => void;
  onShowAdminArchitecture: () => void;
  onShowClaims: () => void;
  onShowInstall: () => void;
  isAdmin: boolean;
  transactions: Transaction[];
  loginName: string;
  events: Event[];
  showCalendar: boolean;
  setShowCalendar: (show: boolean) => void;
  showSettlement: boolean;
  setShowSettlement: (show: boolean) => void;
  showUsage: boolean;
  setShowUsage: (show: boolean) => void;
  notices: Notice[];
}

type HomeItem = {
  id: 'ledger' | 'stats' | 'community' | 'admin' | 'adminArchitecture';
  label: string;
  title: string;
  icon: string;
  description: string;
  iconClass: string;
  cardClass: string;
};

const formatMoney = (value: number) =>
  new Intl.NumberFormat('ko-KR').format(Math.max(0, Number(value || 0)));

export default function HomeGrid({
  onNavigate,
  onShowAdminArchitecture,
  onShowClaims,
  onShowInstall,
  isAdmin,
  transactions,
  loginName,
  events,
  setShowCalendar,
  setShowSettlement,
  setShowUsage,
  notices,
}: HomeGridProps) {
  const latestDate = transactions[0]?.date || '-';
  const balance = transactions[0]?.balance || 0;
  const displayName = NICKNAME_MAP[loginName] || loginName || '사이좋계';

  const monthSummary = useMemo(() => {
    const latestMonth = latestDate.length >= 5 ? latestDate.slice(0, 5) : '';
    const currentRows = latestMonth
      ? transactions.filter((tx) => tx.date.startsWith(latestMonth))
      : transactions.slice(0, 20);

    return currentRows.reduce(
      (acc, tx) => ({
        deposit: acc.deposit + Number(tx.deposit || 0),
        withdrawal: acc.withdrawal + Number(tx.withdrawal || 0),
      }),
      { deposit: 0, withdrawal: 0 }
    );
  }, [latestDate, transactions]);

  const mainItems: HomeItem[] = [
    {
      id: 'ledger',
      label: '장부',
      title: '입출금 내역',
      icon: 'account_balance_wallet',
      description: `${transactions.length}건 기록`,
      iconClass: 'bg-[#e8f3ff] text-[#3182f6]',
      cardClass: 'border-slate-100/80 bg-white',
    },
    {
      id: 'stats',
      label: '분석',
      title: '자산 리포트',
      icon: 'bar_chart',
      description: '월별 흐름 보기',
      iconClass: 'bg-[#eef2ff] text-[#6366f1]',
      cardClass: 'border-slate-100/80 bg-white',
    },
    {
      id: 'community',
      label: '모임',
      title: '공지와 영수증',
      icon: 'forum',
      description: `${notices.length}개 공지`,
      iconClass: 'bg-[#ecfdf5] text-[#059669]',
      cardClass: 'border-slate-100/80 bg-white',
    },
  ];

  if (isAdmin) {
    mainItems.push(
      {
        id: 'admin',
        label: '관리',
        title: '관리자 콘솔',
        icon: 'admin_panel_settings',
        description: '데이터 관리',
        iconClass: 'bg-slate-100 text-slate-800',
        cardClass: 'border-slate-100/80 bg-white',
      },
      {
        id: 'adminArchitecture',
        label: '문서',
        title: '구조 문서',
        icon: 'account_tree',
        description: '트리와 마인드맵',
        iconClass: 'bg-[#fffbeb] text-[#d97706]',
        cardClass: 'border-slate-100/80 bg-white',
      }
    );
  }

  const quickActions = [
    { id: 'event', label: '일정', icon: 'event_available', iconClass: 'bg-[#e8f3ff] text-[#3182f6]', action: () => setShowCalendar(true) },
    { id: 'settle', label: '정산', icon: 'calculate', iconClass: 'bg-[#ecfdf5] text-[#059669]', action: () => setShowSettlement(true) },
    { id: 'claim', label: '청구', icon: 'receipt_long', iconClass: 'bg-[#fffbeb] text-[#d97706]', action: onShowClaims },
    { id: 'install', label: '설치', icon: 'install_mobile', iconClass: 'bg-slate-100 text-slate-700', action: onShowInstall },
    { id: 'guide', label: '가이드', icon: 'menu_book', iconClass: 'bg-slate-100 text-slate-700', action: () => setShowUsage(true) },
  ];

  return (
    <div className="min-h-full bg-[#f2f4f6] px-3.5 pb-[88px] pt-2.5 animate-fade-in">
      <section className="overflow-hidden rounded-[24px] bg-[#3182f6] p-4 shadow-[0_16px_36px_rgba(49,130,246,0.16)] text-white relative">
        {/* Decorative blur ball */}
        <div className="absolute -right-12 -bottom-12 w-36 h-36 rounded-full bg-white/10 blur-xl pointer-events-none" />
        
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/70">Journey of Togetherness</p>
            <h2 className="mt-0.5 truncate text-xl font-bold tracking-tight text-white">
              {loginName ? `${displayName} 왔나!` : '사이좋계'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('community')}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[14px] bg-white/20 text-white backdrop-blur-md transition active:scale-95 hover:bg-white/25"
            aria-label="공지 보기"
          >
            <span className="material-icons-round text-[20px]">notifications</span>
          </button>
        </div>

        <div className="rounded-[20px] bg-white px-4 py-3.5 shadow-[0_8px_24px_rgba(0,0,0,0.04)]">
          <p className="text-[11px] font-bold text-[#3182f6]">현재 잔액</p>
          <p className="mt-1 text-[30px] font-extrabold leading-none tracking-tight text-slate-900 tabular-nums">₩{formatMoney(balance)}</p>
          <p className="mt-1.5 text-[10px] font-medium text-slate-400">최신 기준일 {latestDate}</p>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-[16px] bg-white/10 px-3 py-2">
            <p className="text-[9px] font-semibold text-white/70">최근 입금</p>
            <p className="mt-0.5 text-sm font-bold text-white tabular-nums">+₩{formatMoney(monthSummary.deposit)}</p>
          </div>
          <div className="rounded-[16px] bg-white/10 px-3 py-2">
            <p className="text-[9px] font-semibold text-white/70">최근 지출</p>
            <p className="mt-0.5 text-sm font-bold text-white tabular-nums">-₩{formatMoney(monthSummary.withdrawal)}</p>
          </div>
        </div>
      </section>

      <section className="mt-4 rounded-[24px] border border-slate-100 bg-white p-4 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
        <div className="mb-3 flex items-end justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#3182f6]">Main</p>
            <h3 className="text-[16px] font-bold tracking-tight text-slate-900">오늘 필요한 메뉴</h3>
          </div>
          <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-[#3182f6]">
            {events.length}개 일정
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {mainItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id === 'adminArchitecture') {
                  onShowAdminArchitecture();
                  return;
                }
                onNavigate(item.id as any);
              }}
              className="group rounded-[18px] border border-slate-100 bg-white px-4 py-3.5 text-left shadow-[0_2px_8px_rgba(0,0,0,0.02)] transition hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(0,0,0,0.04)] active:scale-[0.985]"
            >
              <div className="flex items-center gap-3">
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] ${item.iconClass}`}>
                  <span className="material-icons-round text-[20px]">{item.icon}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400">{item.label}</span>
                  <span className="mt-0.5 block truncate text-[15px] font-bold tracking-tight text-slate-900">{item.title}</span>
                  <span className="block truncate text-[10.5px] font-medium text-slate-500">{item.description}</span>
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      <section className="mt-4 rounded-[24px] border border-[var(--ink)] bg-white p-4 shadow-[4px_4px_0px_var(--ink)]">
        <div className="mb-3">
          <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[var(--clay)] font-mono-jb">Quick Actions</p>
          <h3 className="text-[15px] font-bold tracking-tight text-[var(--ink)] font-serif-kr">빠른 업무 처리</h3>
        </div>
        <div className="grid grid-cols-2 gap-2 bg-transparent">
          {quickActions.map((action) => (
            <button
              key={action.id}
              type="button"
              onClick={action.action}
              className="flex items-center gap-3 rounded-xl border border-[var(--ink)] bg-white px-3 py-2.5 shadow-[2px_2px_0px_var(--ink)] transition-all active:translate-x-[1px] active:translate-y-[1px] active:shadow-none"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--ink)] bg-[var(--sand)] text-[var(--ink)]">
                <span className="material-icons-round text-base">{action.icon}</span>
              </span>
              <span className="truncate text-left text-xs font-bold text-[var(--ink)] font-serif-kr">{action.label}</span>
            </button>
          ))}
          {/* 6th Slot - Grid alignment placeholder */}
          <div className="flex items-center justify-center rounded-xl border border-dashed border-[var(--ink)]/35 bg-[var(--cream)] px-3 py-2.5">
            <span className="text-[10px] font-bold text-[var(--muted)] font-serif-kr">JOT · 2026</span>
          </div>
        </div>
      </section>

      <section className="mt-4 overflow-hidden rounded-[24px] border border-slate-100 bg-white p-4 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#3182f6]">Notice</p>
            <h3 className="text-[14px] font-bold text-slate-900">최근 공지</h3>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('community')}
            className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold text-[#3182f6] active:scale-95"
          >
            전체보기
          </button>
        </div>
        {notices.slice(0, 2).length > 0 ? (
          <div className="space-y-2">
            {notices.slice(0, 2).map((notice) => (
              <button
                key={notice.id}
                type="button"
                onClick={() => onNavigate('community')}
                className="w-full rounded-[16px] border border-slate-100 bg-slate-50 px-4 py-3 text-left transition hover:bg-slate-100/50 active:scale-[0.99]"
              >
                <p className="line-clamp-2 text-[12px] font-semibold leading-relaxed text-slate-800">{notice.content}</p>
                <p className="mt-1.5 text-[10px] font-medium text-slate-400">{notice.user} · {notice.date}</p>
              </button>
            ))}
          </div>
        ) : (
          <div className="rounded-[16px] border border-slate-100 bg-slate-50 px-4 py-3 text-[12px] font-medium text-slate-400 text-center">
            아직 새 공지가 없습니다.
          </div>
        )}
      </section>

      <div className="mt-3 flex justify-center">
        <div className="h-[48px] w-[160px] overflow-hidden rounded-2xl opacity-75">
          <AdComponent slot="4436501938" format="horizontal" />
        </div>
      </div>
    </div>
  );
}
