import React, { useMemo, useState } from 'react';
import type { BootstrapData, TabId } from '../lib/types';
import { formatDotDate, formatShortDate, monthKey, todayKey, won } from '../lib/format';
import { completionRate, latestBalance, ledgerRange, memberPayments, monthlyBuckets, sortDesc } from '../lib/ledger';
import { Badge, Icon, Money, Progress, SectionHeader } from './ui';

export default function Home({
  data,
  displayName,
  isAdmin,
  navigate,
  onOpenChat,
  refresh,
  toast,
}: {
  data: BootstrapData;
  displayName: string;
  isAdmin: boolean;
  navigate: (tab: TabId) => void;
  onOpenChat: () => void;
  refresh: () => Promise<void>;
  toast: (message: string, tone?: 'default' | 'error') => void;
}) {
  const [copied, setCopied] = useState(false);
  const ledger = data.ledger;
  const balance = latestBalance(ledger);
  const buckets = useMemo(() => monthlyBuckets(ledger), [ledger]);
  const nowMonth = monthKey(todayKey());
  const current = buckets.find((b) => b.key === nowMonth) || buckets[buckets.length - 1];
  const latestTx = sortDesc(ledger).slice(0, 5);
  const interest = useMemo(
    () =>
      ledger
        .filter((tx) => /이자|결산|예금결산/.test(`${tx.content} ${tx.memo} ${tx.rawContent}`))
        .reduce((sum, tx) => sum + Number(tx.deposit || 0), 0),
    [ledger],
  );
  const payments = useMemo(
    () => memberPayments(data.members, ledger, current?.key || nowMonth, data.meetingSplits),
    [data.members, ledger, data.meetingSplits, current?.key, nowMonth],
  );
  const rate = completionRate(payments);
  const meetingNotice = useMemo(() => {
    const meetings = data.notices
      .filter((n) => n.type === 'meeting' && n.meetingDate && !n.expiredAt)
      .sort((a, b) => String(a.meetingDate).localeCompare(String(b.meetingDate)));
    return meetings.find((n) => String(n.meetingDate).replace(/[^0-9]/g, '').slice(0, 8) >= todayKey().replace(/-/g, '')) || meetings[meetings.length - 1];
  }, [data.notices]);
  const openNotices = data.notices.filter((n) => !n.expiredAt);

  const copyAccount = async () => {
    try {
      await navigator.clipboard.writeText(data.settings?.accountNumber || '1002-047-157925');
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast('계좌번호 복사에 실패했습니다.', 'error');
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Greeting */}
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-[12px] font-bold text-muted">{new Date().getFullYear()}년 {new Date().getMonth() + 1}월 · 우리 모임 금융</p>
          <h2 className="mt-1 text-[24px] font-extrabold tracking-tight sm:text-[28px]">
            {displayName}님, 안녕하세요
          </h2>
        </div>
        <span className={`chip ${rate.rate === 100 ? 'bg-[#E7F8EF] text-[#0E9F5B]' : 'bg-[#FFF6E5] text-[#B26B00]'}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${rate.rate === 100 ? 'bg-[#0E9F5B]' : 'bg-[#B26B00]'}`} />
          {rate.rate === 100 ? '회비 완납' : `회비 ${rate.done}/${rate.total}`}
        </span>
      </div>

      {/* Hero + summary */}
      <div className="grid gap-4 xl:grid-cols-3">
        <section className="relative overflow-hidden rounded-panel bg-[#0B2A4A] p-5 text-white shadow-float sm:p-7 xl:col-span-2">
          <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-[#3182F6]/25 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-10 h-64 w-64 rounded-full bg-[#0067AC]/40 blur-3xl" />
          <div className="relative">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 text-[#9CC8FF] ring-1 ring-white/15">
                  <Icon name="account_balance" size={24} />
                </span>
                <div>
                  <p className="text-[14px] font-extrabold">우리은행 모임통장</p>
                  <p className="text-[11px] font-semibold text-white/55">
                    {data.settings?.accountHolder || '김봉정'} · 회비 계좌
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={copyAccount}
                className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white/80 transition hover:bg-white/20"
                title="계좌번호 복사"
              >
                <Icon name={copied ? 'check' : 'content_copy'} size={14} />
                {data.settings?.accountNumber || '1002-047-157925'}
              </button>
            </div>

            <p className="mt-7 text-[12px] font-bold text-white/55">현재 모임 잔액</p>
            <div className="mt-1 flex items-end gap-2">
              <span className="tabular text-[36px] font-extrabold leading-none tracking-tight sm:text-[46px]">{balance.toLocaleString('ko-KR')}</span>
              <span className="mb-1 text-[18px] font-bold text-white/80">원</span>
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-white/50">
              <Icon name="history" size={14} />
              장부 기록 {ledgerRange(ledger)} · {ledger.length}건
            </p>

            <div className="mt-6 grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap">
              <button type="button" onClick={() => navigate('settlement')} className="flex items-center justify-center gap-2 rounded-2xl bg-white px-4 py-3 text-[13px] font-extrabold text-[#0B2A4A] transition hover:bg-[#EAF2FF] active:scale-[0.99]">
                <Icon name="calculate" size={19} className="text-[#0067AC]" />
                1/N 정산하기
              </button>
              <button
                type="button"
                onClick={() => navigate(isAdmin ? 'admin' : 'ledger')}
                className="flex items-center justify-center gap-2 rounded-2xl bg-white/10 px-4 py-3 text-[13px] font-extrabold text-white ring-1 ring-white/15 transition hover:bg-white/15 active:scale-[0.99]"
              >
                <Icon name={isAdmin ? 'upload_file' : 'receipt_long'} size={19} />
                {isAdmin ? '엑셀 내역 연동' : '내역 조회'}
              </button>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-3 gap-2 sm:gap-3 xl:grid-cols-1">
          <div className="card flex flex-col items-start gap-2 p-3 sm:p-4 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <p className="text-[10px] font-bold text-muted sm:text-[11px]">{current ? `${Number(current.key.slice(5))}월` : '이번 달'} 입금</p>
              <p className="mt-1 text-[15px] font-extrabold text-[#1B64DA] sm:text-[20px]">
                <Money value={current?.deposit || 0} signed />
              </p>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8F3FF] text-[#1B64DA]">
              <Icon name="south_west" size={19} />
            </span>
          </div>
          <div className="card flex flex-col items-start gap-2 p-3 sm:p-4 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <p className="text-[10px] font-bold text-muted sm:text-[11px]">{current ? `${Number(current.key.slice(5))}월` : '이번 달'} 지출</p>
              <p className="mt-1 text-[15px] font-extrabold text-negative sm:text-[20px]">
                <Money value={-(current?.withdrawal || 0)} />
              </p>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF0F2] text-negative">
              <Icon name="north_east" size={19} />
            </span>
          </div>
          <div className="card flex flex-col items-start gap-2 p-3 sm:p-4 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <p className="text-[10px] font-bold text-muted sm:text-[11px]">누적 이자·수익</p>
              <p className="mt-1 text-[15px] font-extrabold text-positive sm:text-[20px]">
                <Money value={interest} signed />
              </p>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E7F8EF] text-positive">
              <Icon name="savings" size={19} />
            </span>
          </div>
        </div>
      </div>

      {/* Meeting banner */}
      {meetingNotice && (
        <button
          type="button"
          onClick={() => navigate('community')}
          className="flex w-full items-center gap-4 rounded-card bg-gradient-to-r from-[#102A43] via-[#123E63] to-[#0B2A4A] px-5 py-4 text-left text-white shadow-card transition hover:brightness-110"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-[#FFD37A] ring-1 ring-white/15">
            <Icon name="event_available" size={23} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5 text-[10px] font-black tracking-widest text-[#FFD37A]">
              다음 모임
              {meetingNotice.meetingDate && <span className="text-white/60">{formatDotDate(meetingNotice.meetingDate)}{meetingNotice.meetingTime ? ` ${meetingNotice.meetingTime}` : ''}</span>}
            </span>
            <span className="mt-1 block truncate text-[14px] font-extrabold">{meetingNotice.content}</span>
            <span className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-white/55">
              <Icon name="place" size={13} />
              {meetingNotice.meetingLocation || '장소 미정'}
            </span>
          </span>
          <Icon name="chevron_right" size={20} className="text-white/50" />
        </button>
      )}

      <div className="grid gap-4 xl:grid-cols-3">
        {/* Recent transactions */}
        <div className="card p-4 sm:p-5 xl:col-span-2">
          <SectionHeader
            title="최근 거래내역"
            subtitle={`총 ${ledger.length}건 · 최신순`}
            icon="receipt_long"
            action={
              <button type="button" onClick={() => navigate('ledger')} className="btn-ghost px-2.5 py-1.5 text-[12px]">
                전체 장부 <Icon name="chevron_right" size={16} />
              </button>
            }
          />
          <div className="mt-3 divide-y divide-[#F0F2F4]">
            {latestTx.map((tx) => {
              const deposit = Number(tx.deposit || 0) > 0;
              return (
                <div key={`${tx.id}-${tx.date}`} className="flex items-center gap-3 py-3">
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${deposit ? 'bg-[#E8F3FF] text-[#1B64DA]' : 'bg-[#FFF0F2] text-negative'}`}>
                    <Icon name={deposit ? 'south_west' : 'north_east'} size={19} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-bold">{tx.content || tx.rawContent || '거래'}</p>
                    <p className="mt-0.5 truncate text-[11px] font-medium text-muted">
                      {formatDotDate(tx.date)} {tx.transactionTime || ''} {tx.memo ? `· ${tx.memo}` : ''}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`text-[14px] font-extrabold ${deposit ? 'text-[#1B64DA]' : 'text-ink'}`}>
                      {deposit ? '+' : '-'}
                      {Number(deposit ? tx.deposit : tx.withdrawal).toLocaleString('ko-KR')}원
                    </p>
                    <p className="mt-0.5 text-[10px] font-semibold text-muted">잔액 {Number(tx.balance || 0).toLocaleString('ko-KR')}원</p>
                  </div>
                </div>
              );
            })}
            {latestTx.length === 0 && <p className="py-8 text-center text-[12px] font-semibold text-muted">거래 내역이 없습니다.</p>}
          </div>
          <button type="button" onClick={() => navigate('ledger')} className="btn-soft mt-2 w-full py-2.5 text-[13px]">
            장부 전체 {ledger.length}건 보기
          </button>
        </div>

        {/* Completion + quick */}
        <div className="space-y-4">
          <div className="card p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="section-title">정회원 회비 완납률</p>
                <p className="mt-0.5 text-[11px] font-medium text-muted">{current ? `${Number(current.key.slice(5))}월` : '이번 달'} 납부 기준</p>
              </div>
              <span className="text-[18px] font-extrabold text-[#1B64DA]">{rate.rate}%</span>
            </div>
            <div className="mt-3">
              <Progress value={rate.rate} tone={rate.rate === 100 ? 'green' : 'blue'} />
              <p className="mt-2 text-[11px] font-bold text-sub">
                {rate.done}/{rate.total}명 완납
              </p>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {payments.map((payment) => (
                <span
                  key={payment.member}
                  className={`chip ${
                    payment.status === 'paid'
                      ? 'bg-[#E7F8EF] text-[#0E9F5B]'
                      : payment.status === 'absent'
                        ? 'bg-[#F2F4F6] text-muted line-through'
                        : 'bg-[#FFF6E5] text-[#B26B00]'
                  }`}
                >
                  {payment.member}
                </span>
              ))}
            </div>
            <button type="button" onClick={() => navigate('settlement')} className="btn-ghost mt-3 w-full py-2 text-[12px]">
              정산 상세 보기 <Icon name="chevron_right" size={15} />
            </button>
          </div>

          <div className="card p-4 sm:p-5">
            <p className="section-title">빠른 메뉴</p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {[
                { label: '일정', icon: 'calendar_month', tab: 'calendar' as TabId, tone: 'bg-[#F1EBFF] text-[#7A3DE0]' },
                { label: '월별정산', icon: 'calculate', tab: 'settlement' as TabId, tone: 'bg-[#E8F3FF] text-[#1B64DA]' },
                { label: '영수증', icon: 'receipt_long', tab: 'community' as TabId, tone: 'bg-[#FFF6E5] text-[#B26B00]' },
                { label: '통계', icon: 'insights', tab: 'stats' as TabId, tone: 'bg-[#E8F7F9] text-[#0C7C8A]' },
                { label: '이용안내', icon: 'menu_book', tab: 'menu' as TabId, tone: 'bg-[#F2F4F6] text-[#4E5968]' },
                { label: '봉구', icon: 'smart_toy', tab: 'home' as TabId, tone: 'bg-[#191F28] text-[#FFE500]' },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => (item.label === '봉구' ? onOpenChat() : navigate(item.tab))}
                  className="flex flex-col items-center gap-2 rounded-2xl px-1 py-3 transition hover:bg-[#F7F8FA]"
                >
                  <span className={`flex h-11 w-11 items-center justify-center rounded-2xl ${item.tone}`}>
                    <Icon name={item.icon} size={22} />
                  </span>
                  <span className="text-[11px] font-bold text-sub">{item.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Notices */}
      <div className="card p-4 sm:p-5">
        <SectionHeader
          title="모임 소식 · 공지"
          subtitle={`활성 공지 ${openNotices.length}건`}
          icon="campaign"
          action={
            <button type="button" onClick={() => navigate('community')} className="btn-ghost px-2.5 py-1.5 text-[12px]">
              전체보기 <Icon name="chevron_right" size={16} />
            </button>
          }
        />
        <div className="mt-3 grid gap-2.5 lg:grid-cols-2">
          {openNotices.slice(0, 4).map((notice) => (
            <button
              key={notice.id}
              type="button"
              onClick={() => navigate('community')}
              className="rounded-2xl border border-[#F0F2F4] px-4 py-3.5 text-left transition hover:border-[#DCE7F5] hover:bg-[#F8FBFF]"
            >
              <div className="flex items-center justify-between gap-2">
                <Badge tone={notice.type === 'meeting' ? 'blue' : 'gray'}>{notice.type === 'meeting' ? '모임 공지' : '일반 공지'}</Badge>
                <span className="text-[11px] font-semibold text-muted">{notice.date}</span>
              </div>
              <p className="mt-2 line-clamp-2 break-keep text-[13px] font-semibold leading-relaxed text-ink">{notice.content}</p>
              <p className="mt-1.5 text-[11px] font-medium text-muted">{notice.user}</p>
            </button>
          ))}
          {openNotices.length === 0 && (
            <p className="rounded-2xl bg-[#F7F8FA] px-4 py-6 text-center text-[12px] font-semibold text-muted lg:col-span-2">등록된 공지가 없습니다.</p>
          )}
        </div>
      </div>

      <footer className="flex flex-col items-center justify-between gap-2 pt-2 text-[11px] font-medium text-muted sm:flex-row">
        <span>사이좋계 · 우리 모임 장부 (스테이징 검증본)</span>
        <span className="flex items-center gap-1">
          마지막 갱신 {formatShortDate(todayKey())} · <button type="button" className="font-bold text-sub underline-offset-2 hover:underline" onClick={() => void refresh()}>새로고침</button>
        </span>
      </footer>
    </div>
  );
}
