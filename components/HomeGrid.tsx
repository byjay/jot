import React, { useMemo } from 'react';
import { Transaction, Notice, Event } from '../types';
import AdComponent from './AdComponent';
import { NICKNAME_MAP } from '../services/memberLedgerService';

interface HomeGridProps {
  onNavigate: (tab: 'ledger' | 'stats' | 'community' | 'admin') => void;
  onShowAdminArchitecture: () => void;
  onShowClaims: () => void;
  onShowInstall: () => void;
  onShowBetting: () => void;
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
  onShowBetting,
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

  const logButtonClick = async (buttonName) => {
    try {
      await fetch('/api/logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user: loginName || '익명',
          action: 'BUTTON_CLICK',
          metadata: { button: buttonName }
        })
      });
    } catch (e) {}
  };

  const monthSummary = useMemo(() => {
    const latestMonth = latestDate && latestDate.length >= 5 ? latestDate.slice(0, 5) : '';
    const currentRows = latestMonth
      ? transactions.filter((tx) => tx && tx.date && tx.date.startsWith(latestMonth))
      : transactions.slice(0, 20);

    return currentRows.reduce(
      (acc, tx) => ({
        deposit: acc.deposit + Number(tx?.deposit || 0),
        withdrawal: acc.withdrawal + Number(tx?.withdrawal || 0),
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
      iconClass: 'bg-[#03C75A] text-white',
      cardClass: 'border-[#03C75A]/35 bg-white',
    },
    {
      id: 'stats',
      label: '분석',
      title: '자산 리포트',
      icon: 'monitoring',
      description: '월별 흐름 보기',
      iconClass: 'bg-[#FEE500] text-slate-950',
      cardClass: 'border-[#FEE500]/70 bg-white',
    },
    {
      id: 'community',
      label: '모임',
      title: '공지와 영수증',
      icon: 'forum',
      description: `${notices.length}개 공지`,
      iconClass: 'bg-[#00B050] text-white',
      cardClass: 'border-[#00B050]/30 bg-white',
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
        iconClass: 'bg-slate-950 text-[#FEE500]',
        cardClass: 'border-slate-200 bg-white',
      },
      {
        id: 'adminArchitecture',
        label: '문서',
        title: '구조 문서',
        icon: 'account_tree',
        description: '트리와 마인드맵',
        iconClass: 'bg-[#FEE500] text-[#03C75A]',
        cardClass: 'border-[#FEE500]/70 bg-white',
      }
    );
  }

  const quickActions = [
    { id: 'betting', label: '⚽배팅', icon: 'sports_soccer', iconClass: 'bg-amber-600 text-white', action: () => window.location.href = 'https://bat.blogreet.com/' },
    { id: 'event', label: '일정', icon: 'event_available', iconClass: 'bg-[#03C75A] text-white', action: () => setShowCalendar(true) },
    { id: 'settle', label: '정산', icon: 'calculate', iconClass: 'bg-[#00B050] text-white', action: () => setShowSettlement(true) },
    { id: 'claim', label: '청구', icon: 'receipt_long', iconClass: 'bg-[#FEE500] text-slate-950', action: onShowClaims },
    { id: 'install', label: '설치', icon: 'install_mobile', iconClass: 'bg-slate-950 text-[#FEE500]', action: onShowInstall },
    { id: 'guide', label: '가이드', icon: 'menu_book', iconClass: 'bg-white text-[#03C75A] border border-[#03C75A]/30', action: () => setShowUsage(true) },
  ];

  return (
    <div className="min-h-full bg-[#f2f4f6] px-4 pb-[110px] pt-4 animate-fade-in break-keep text-[#191f28]">
      {/* 1. 상단 웰컴 및 알림 영역 */}
      <div className="mb-4 flex items-center justify-between px-1">
        <h2 className="text-xl font-bold tracking-tight text-[#191f28]">
          {loginName ? `${displayName}님` : '사이좋계'}
        </h2>
        <button
          type="button"
          onClick={() => { logButtonClick('최근공지 상단 알림'); onNavigate('community'); }}
          className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-slate-700 shadow-[0_2px_8px_rgba(0,0,0,0.04)] hover:bg-slate-50 transition active:scale-95"
          aria-label="공지 보기"
        >
          <span className="material-icons-round text-[20px]">notifications</span>
          {notices.length > 0 && (
            <span className="absolute top-2.5 right-2.5 w-2 h-2 bg-[#f04452] rounded-full"></span>
          )}
        </button>
      </div>

      {/* 2. 토스뱅크 계좌 카드 모방 (Toss Bank Account Card) */}
      <section className="rounded-[28px] bg-white p-6 shadow-[0_8px_24px_rgba(0,0,0,0.02)] border border-slate-100/30">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-xs font-semibold text-[#8b95a1] tracking-wide">사이좋계 모임통장</span>
            <p className="mt-1.5 text-[26px] font-extrabold tracking-tight text-[#191f28] tabular-nums">
              ₩{formatMoney(balance)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => { logButtonClick('정산하기 (토스카드)'); setShowSettlement(true); }}
            className="shrink-0 bg-[#3182f6] text-white px-4 py-2.5 rounded-[14px] text-xs font-black shadow-[0_4px_12px_rgba(49,130,246,0.15)] hover:bg-[#1b75f2] transition active:scale-[0.96]"
          >
            정산하기
          </button>
        </div>

        <div className="mt-5 pt-4 border-t border-[#f2f4f6] grid grid-cols-2 gap-4 text-center">
          <div className="min-w-0">
            <p className="text-[10px] font-bold text-[#8b95a1]">이번 달 입금</p>
            <p className="mt-1 text-sm font-extrabold text-[#3182f6] tabular-nums">+₩{formatMoney(monthSummary.deposit)}</p>
          </div>
          <div className="min-w-0 border-l border-[#f2f4f6]">
            <p className="text-[10px] font-bold text-[#8b95a1]">이번 달 지출</p>
            <p className="mt-1 text-sm font-extrabold text-[#f04452] tabular-nums">-₩{formatMoney(monthSummary.withdrawal)}</p>
          </div>
        </div>
      </section>

      {/* 3. 토스 스타일 메뉴 목록 (Toss Bank Menu List) */}
      <section className="mt-4.5 rounded-[28px] bg-white p-5 shadow-[0_8px_24px_rgba(0,0,0,0.02)] border border-slate-100/30 space-y-4">
        {mainItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              logButtonClick(item.title);
              if (item.id === 'adminArchitecture') {
                onShowAdminArchitecture();
                return;
              }
              onNavigate(item.id as any);
            }}
            className="group flex w-full items-center justify-between py-2 transition-all active:scale-[0.985]"
          >
            <div className="flex items-center gap-4 min-w-0">
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full shadow-sm text-white bg-slate-100`}>
                <span className="material-icons-round text-[20px] text-slate-700">{item.icon}</span>
              </span>
              <div className="min-w-0 text-left">
                <span className="block text-[14px] font-extrabold text-[#191f28] leading-tight">{item.title}</span>
                <span className="mt-1 block text-[11px] font-semibold text-[#8b95a1]">{item.description}</span>
              </div>
            </div>
            <span className="material-icons-round text-[#cbd5e1] text-lg group-hover:text-slate-500 transition-colors">
              chevron_right
            </span>
          </button>
        ))}
      </section>

      {/* 4. 빠른 가이드 및 정밀 퀵 액션 */}
      <section className="mt-4.5 rounded-[28px] bg-white p-5 shadow-[0_8px_24px_rgba(0,0,0,0.02)] border border-slate-100/30">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#8b95a1] mb-3.5 px-0.5">빠른 업무 처리</h3>
        <div className="grid grid-cols-5 gap-2">
          {quickActions.map((action) => (
            <button
              key={action.id}
              type="button"
              onClick={() => { logButtonClick(action.label + ' (빠른실행)'); action.action(); }}
              className="flex min-w-0 flex-col items-center gap-2 transition active:scale-90"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-[#f2f4f6] hover:bg-[#e5e8eb] transition shadow-sm">
                <span className="material-icons-round text-[18px] text-slate-700">{action.icon}</span>
              </span>
              <span className="w-full truncate text-center text-[10px] font-bold text-[#4e5968]">{action.label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* 5. 최근 공지사항 피드 */}
      <section className="mt-4.5 rounded-[28px] bg-white p-5 shadow-[0_8px_24px_rgba(0,0,0,0.02)] border border-slate-100/30">
        <div className="mb-4 flex items-center justify-between px-0.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#8b95a1]">최근 공지</h3>
          <button
            type="button"
            onClick={() => { logButtonClick('최근공지 전체보기'); onNavigate('community'); }}
            className="text-[11px] font-bold text-[#3182f6] hover:underline transition"
          >
            전체보기
          </button>
        </div>
        {notices.slice(0, 2).length > 0 ? (
          <div className="space-y-3">
            {notices.slice(0, 2).map((notice) => (
              <button
                key={notice.id}
                type="button"
                onClick={() => { logButtonClick('최근공지 개별항목 클릭'); onNavigate('community'); }}
                className="w-full rounded-[18px] bg-[#f2f4f6]/50 hover:bg-[#f2f4f6] px-4 py-3.5 text-left border border-transparent transition active:scale-[0.99]"
              >
                <p className="line-clamp-2 text-xs font-semibold leading-relaxed text-[#4e5968]">{notice.content}</p>
                <p className="mt-2 text-[10px] font-bold text-[#8b95a1]">{notice.user} · {notice.date}</p>
              </button>
            ))}
          </div>
        ) : (
          <div className="rounded-[18px] bg-[#f2f4f6]/40 py-5 text-[11px] font-semibold text-[#8b95a1] text-center border border-dashed border-[#e5e8eb]">
            아직 올라온 공지사항이 없습니다.
          </div>
        )}
      </section>

      <div className="mt-5 flex justify-center">
        <div className="h-[50px] w-full max-w-[320px] overflow-hidden rounded-2xl opacity-60">
          <AdComponent slot="4436501938" format="horizontal" />
        </div>
      </div>
    </div>
  );
}
