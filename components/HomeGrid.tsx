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

const formatMoney = (value: number) => new Intl.NumberFormat('ko-KR').format(Math.max(0, Number(value || 0)));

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
  notices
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

  const mainItems = [
    {
      id: 'ledger',
      label: '장부',
      title: '입출금 내역',
      icon: 'account_balance_wallet',
      accent: 'from-sky-500 to-cyan-400',
      description: `${transactions.length}건 기록`,
    },
    {
      id: 'stats',
      label: '분석',
      title: '자산 리포트',
      icon: 'monitoring',
      accent: 'from-violet-500 to-fuchsia-400',
      description: '월별 흐름 보기',
    },
    {
      id: 'community',
      label: '모임',
      title: '공지와 영수증',
      icon: 'forum',
      accent: 'from-emerald-500 to-teal-400',
      description: `${notices.length}개 공지`,
    },
  ];

  if (isAdmin) {
    mainItems.push({
      id: 'admin',
      label: '관리',
      title: '관리자 콘솔',
      icon: 'admin_panel_settings',
      accent: 'from-slate-700 to-slate-500',
      description: '데이터 관리',
    });
    mainItems.push({
      id: 'adminArchitecture',
      label: '문서',
      title: '구조 문서',
      icon: 'account_tree',
      accent: 'from-cyan-600 to-blue-500',
      description: '트리와 마인드맵',
    });
  }

  const quickActions = [
    { id: 'event', label: '일정', icon: 'event_available', color: 'text-rose-600', bg: 'bg-rose-50', action: () => setShowCalendar(true) },
    { id: 'settle', label: '정산', icon: 'calculate', color: 'text-emerald-600', bg: 'bg-emerald-50', action: () => setShowSettlement(true) },
    { id: 'claim', label: '청구', icon: 'receipt_long', color: 'text-sky-600', bg: 'bg-sky-50', action: onShowClaims },
    { id: 'install', label: '설치', icon: 'install_mobile', color: 'text-violet-600', bg: 'bg-violet-50', action: onShowInstall },
    { id: 'guide', label: '가이드', icon: 'menu_book', color: 'text-amber-600', bg: 'bg-amber-50', action: () => setShowUsage(true) },
  ];

  return (
    <div className="min-h-full bg-app-surface px-4 pb-28 pt-4 animate-fade-in">
      <section className="app-hero overflow-hidden rounded-[32px] border border-white/50 p-5 text-white shadow-[0_24px_60px_rgba(15,23,42,0.18)]">
        <div className="relative z-10">
          <div className="mb-8 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-white/65">JOURNEY OF TOGETHERNESS</p>
              <h2 className="mt-1 text-2xl font-black tracking-tight">
                {loginName ? `${loginName}님, 반갑습니다` : '사이좋계'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('community')}
              className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 text-white backdrop-blur-md transition active:scale-95"
              aria-label="공지 보기"
            >
              <span className="material-icons-round text-xl">notifications</span>
            </button>
          </div>

          <div className="space-y-1">
            <p className="text-xs font-bold uppercase text-white/60">현재 잔액</p>
            <p className="text-[34px] font-black leading-none tracking-tight">₩{formatMoney(balance)}</p>
            <p className="text-xs font-semibold text-white/60">최신 기준일 {latestDate}</p>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/12 p-3 backdrop-blur-md">
              <p className="text-[11px] font-bold text-white/60">최근 입금</p>
              <p className="mt-1 text-lg font-black">+₩{formatMoney(monthSummary.deposit)}</p>
            </div>
            <div className="rounded-2xl bg-white/12 p-3 backdrop-blur-md">
              <p className="text-[11px] font-bold text-white/60">최근 지출</p>
              <p className="mt-1 text-lg font-black">-₩{formatMoney(monthSummary.withdrawal)}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-6">
        <div className="mb-3 flex items-end justify-between px-1">
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Main</p>
            <h3 className="text-lg font-black tracking-tight text-slate-950">오늘 필요한 메뉴</h3>
          </div>
          <span className="text-xs font-bold text-slate-400">{events.length}개 일정</span>
        </div>
        <div className="grid grid-cols-2 gap-3">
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
              className="group min-h-[138px] overflow-hidden rounded-[26px] border border-slate-200/70 bg-white p-4 text-left shadow-[0_14px_32px_rgba(15,23,42,0.07)] transition active:scale-[0.98]"
            >
              <div className={`mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${item.accent} text-white shadow-lg`}>
                <span className="material-icons-round text-2xl">{item.icon}</span>
              </div>
              <p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">{item.label}</p>
              <p className="mt-1 text-lg font-black tracking-tight text-slate-950">{item.title}</p>
              <p className="mt-1 text-xs font-semibold text-slate-500">{item.description}</p>
            </button>
          ))}
        </div>
      </section>

      <section className="mt-6">
        <div className="mb-3 px-1">
          <p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Quick</p>
          <h3 className="text-lg font-black tracking-tight text-slate-950">빠른 실행</h3>
        </div>
        <div className="grid grid-cols-5 gap-2">
          {quickActions.map((action) => (
            <button
              key={action.id}
              type="button"
              onClick={action.action}
              className="flex min-w-0 flex-col items-center gap-2 rounded-2xl bg-white px-2 py-3 shadow-[0_10px_24px_rgba(15,23,42,0.05)] transition active:scale-95"
            >
              <span className={`flex h-11 w-11 items-center justify-center rounded-2xl ${action.bg}`}>
                <span className={`material-icons-round text-[22px] ${action.color}`}>{action.icon}</span>
              </span>
              <span className="w-full truncate text-center text-[11px] font-black text-slate-600">{action.label}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="mt-6 overflow-hidden rounded-[24px] border border-slate-200/70 bg-white p-4 shadow-[0_12px_30px_rgba(15,23,42,0.06)]">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Notice</p>
            <h3 className="text-base font-black text-slate-950">최근 공지</h3>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('community')}
            className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-black text-slate-600 active:scale-95"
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
                className="w-full rounded-2xl bg-slate-50 p-3 text-left transition active:scale-[0.99]"
              >
                <p className="line-clamp-2 text-sm font-bold leading-relaxed text-slate-800">{notice.content}</p>
                <p className="mt-2 text-[11px] font-semibold text-slate-400">{notice.user} · {notice.date}</p>
              </button>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl bg-slate-50 p-4 text-sm font-bold text-slate-400">
            아직 새 공지가 없습니다.
          </div>
        )}
      </section>

      <div className="mt-5 flex justify-center">
        <div className="h-[64px] w-[180px] overflow-hidden rounded-2xl">
          <AdComponent slot="4436501938" format="horizontal" />
        </div>
      </div>
    </div>
  );
}
