import React, { useMemo } from 'react';
import { Transaction, Notice, Event } from '../types';
import AdComponent from './AdComponent';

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
  tone: string;
  iconBg: string;
  description: string;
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
      tone: 'text-emerald-700',
      iconBg: 'bg-emerald-50',
      description: `${transactions.length}건 기록`,
    },
    {
      id: 'stats',
      label: '분석',
      title: '자산 리포트',
      icon: 'monitoring',
      tone: 'text-yellow-700',
      iconBg: 'bg-yellow-50',
      description: '월별 흐름 보기',
    },
    {
      id: 'community',
      label: '모임',
      title: '공지와 영수증',
      icon: 'forum',
      tone: 'text-green-700',
      iconBg: 'bg-green-50',
      description: `${notices.length}개 공지`,
    },
  ];

  if (isAdmin) {
    mainItems.push(
      {
        id: 'admin',
        label: '관리',
        title: '관리자 콘솔',
        icon: 'admin_panel_settings',
        tone: 'text-slate-700',
        iconBg: 'bg-slate-100',
        description: '데이터 관리',
      },
      {
        id: 'adminArchitecture',
        label: '문서',
        title: '구조 문서',
        icon: 'account_tree',
        tone: 'text-lime-700',
        iconBg: 'bg-lime-50',
        description: '트리와 마인드맵',
      }
    );
  }

  const quickActions = [
    { id: 'event', label: '일정', icon: 'event_available', color: 'text-green-700', bg: 'bg-green-50', action: () => setShowCalendar(true) },
    { id: 'settle', label: '정산', icon: 'calculate', color: 'text-emerald-700', bg: 'bg-emerald-50', action: () => setShowSettlement(true) },
    { id: 'claim', label: '청구', icon: 'receipt_long', color: 'text-yellow-700', bg: 'bg-yellow-50', action: onShowClaims },
    { id: 'install', label: '설치', icon: 'install_mobile', color: 'text-slate-700', bg: 'bg-slate-100', action: onShowInstall },
    { id: 'guide', label: '가이드', icon: 'menu_book', color: 'text-lime-700', bg: 'bg-lime-50', action: () => setShowUsage(true) },
  ];

  return (
    <div className="min-h-full bg-app-surface px-3.5 pb-[88px] pt-2.5 animate-fade-in">
      <section className="app-hero overflow-hidden rounded-[22px] border border-white/70 p-3.5 text-slate-950 shadow-[0_16px_34px_rgba(15,23,42,0.12)]">
        <div className="relative z-10">
          <div className="mb-3.5 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[9px] font-black uppercase tracking-[0.16em] text-slate-600/70">Journey of Togetherness</p>
              <h2 className="mt-0.5 truncate text-lg font-black tracking-tight text-slate-950">
                {loginName ? `${loginName}님, 반갑습니다` : '사이좋계'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('community')}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[15px] bg-slate-950 text-yellow-300 shadow-[0_8px_18px_rgba(15,23,42,0.16)] transition active:scale-95"
              aria-label="공지 보기"
            >
              <span className="material-icons-round text-[18px]">notifications</span>
            </button>
          </div>

          <div className="rounded-[19px] bg-white/[0.72] px-3.5 py-3 ring-1 ring-white/80 backdrop-blur-sm">
            <p className="text-[10px] font-bold text-slate-500">현재 잔액</p>
            <p className="mt-0.5 text-[29px] font-black leading-none tracking-tight text-slate-950 tabular-nums">₩{formatMoney(balance)}</p>
            <p className="mt-1 text-[10px] font-semibold text-slate-500">최신 기준일 {latestDate}</p>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-2">
            <div className="rounded-[17px] bg-white/[0.62] px-3 py-2 ring-1 ring-white/70 backdrop-blur-sm">
              <p className="text-[9px] font-bold text-emerald-700/70">최근 입금</p>
              <p className="mt-0.5 text-sm font-black text-emerald-800 tabular-nums">+₩{formatMoney(monthSummary.deposit)}</p>
            </div>
            <div className="rounded-[17px] bg-white/[0.62] px-3 py-2 ring-1 ring-white/70 backdrop-blur-sm">
              <p className="text-[9px] font-bold text-slate-500">최근 지출</p>
              <p className="mt-0.5 text-sm font-black text-slate-800 tabular-nums">-₩{formatMoney(monthSummary.withdrawal)}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-4">
        <div className="mb-2 flex items-end justify-between px-0.5">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.18em] text-emerald-600/70">Main</p>
            <h3 className="text-[15px] font-black tracking-tight text-slate-950">오늘 필요한 메뉴</h3>
          </div>
          <span className="rounded-full bg-yellow-100/80 px-2 py-0.5 text-[10px] font-black text-slate-700 ring-1 ring-yellow-200/70">
            {events.length}개 일정
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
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
              className="group min-h-[86px] rounded-[18px] border border-white/85 bg-white/[0.84] px-3 py-2.5 text-left shadow-[0_8px_20px_rgba(15,23,42,0.045)] ring-1 ring-emerald-100/60 backdrop-blur-sm transition active:scale-[0.985]"
            >
              <div className="flex items-start gap-2.5">
                <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[14px] ${item.iconBg} ${item.tone} ring-1 ring-white/80`}>
                  <span className="material-icons-round text-[18px]">{item.icon}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[9px] font-black uppercase tracking-[0.14em] text-slate-400">{item.label}</span>
                  <span className="mt-0.5 block truncate text-[15px] font-black tracking-tight text-slate-950">{item.title}</span>
                  <span className="mt-0.5 block truncate text-[10px] font-bold text-slate-500">{item.description}</span>
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      <section className="mt-4">
        <div className="mb-2 px-0.5">
          <p className="text-[9px] font-black uppercase tracking-[0.18em] text-emerald-600/70">Quick</p>
          <h3 className="text-[15px] font-black tracking-tight text-slate-950">빠른 실행</h3>
        </div>
        <div className="grid grid-cols-5 gap-1 rounded-[20px] border border-white/85 bg-white/[0.78] p-1.5 shadow-[0_7px_18px_rgba(15,23,42,0.04)] ring-1 ring-emerald-100/60 backdrop-blur-sm">
          {quickActions.map((action) => (
            <button
              key={action.id}
              type="button"
              onClick={action.action}
              className="flex min-w-0 flex-col items-center gap-1 rounded-[16px] px-1 py-1.5 transition active:scale-95"
            >
              <span className={`flex h-8 w-8 items-center justify-center rounded-[14px] ${action.bg}`}>
                <span className={`material-icons-round text-[18px] ${action.color}`}>{action.icon}</span>
              </span>
              <span className="w-full truncate text-center text-[9px] font-black text-slate-600">{action.label}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="mt-4 overflow-hidden rounded-[18px] border border-white/85 bg-white/[0.82] p-3 shadow-[0_7px_18px_rgba(15,23,42,0.04)] ring-1 ring-emerald-100/60 backdrop-blur-sm">
        <div className="mb-2 flex items-center justify-between">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.18em] text-emerald-600/70">Notice</p>
            <h3 className="text-[13px] font-black text-slate-950">최근 공지</h3>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('community')}
            className="rounded-full bg-yellow-100 px-2 py-0.5 text-[10px] font-black text-slate-700 active:scale-95"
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
                className="w-full rounded-[15px] bg-slate-50 px-3 py-2 text-left transition active:scale-[0.99]"
              >
                <p className="line-clamp-2 text-[11px] font-bold leading-4 text-slate-800">{notice.content}</p>
                <p className="mt-1 text-[9px] font-semibold text-slate-400">{notice.user} · {notice.date}</p>
              </button>
            ))}
          </div>
        ) : (
          <div className="rounded-[15px] bg-slate-50 px-3 py-2.5 text-[11px] font-bold text-slate-400">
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
