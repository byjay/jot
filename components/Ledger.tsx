import React, { useMemo, useState } from 'react';
import type { BootstrapData, Transaction } from '../lib/types';
import { post } from '../lib/api';
import { formatDotDate, monthKey, numberOnly, parseTxDate, todayKey, won } from '../lib/format';
import { buildYearOptions, completionRate, CONTENT_ALIASES, latestBalance, memberPayments, sortDesc } from '../lib/ledger';
import { Badge, EmptyState, Field, Icon, Modal, Money, Progress, Segmented } from './ui';

type ViewMode = 'feed' | 'table';
type Tab = 'ledger' | 'payments';
type FilterType = 'all' | 'deposit' | 'withdrawal';

export default function Ledger({
  data,
  isAdmin,
  refresh,
  toast,
}: {
  data: BootstrapData;
  isAdmin: boolean;
  refresh: () => Promise<void>;
  toast: (message: string, tone?: 'default' | 'error') => void;
}) {
  const [tab, setTab] = useState<Tab>('ledger');
  const [view, setView] = useState<ViewMode>('feed');
  const [type, setType] = useState<FilterType>('all');
  const [year, setYear] = useState('all');
  const [month, setMonth] = useState('all');
  const [member, setMember] = useState('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Transaction | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  const years = useMemo(() => buildYearOptions(data.ledger), [data.ledger]);
  const members = data.members.length
    ? data.members.map((m) => m.name)
    : Array.from(new Set(Object.values(CONTENT_ALIASES)));

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortDesc(data.ledger).filter((tx) => {
      const parsed = parseTxDate(tx.date);
      if (type === 'deposit' && !(Number(tx.deposit) > 0)) return false;
      if (type === 'withdrawal' && !(Number(tx.withdrawal) > 0)) return false;
      if (year !== 'all' && String(parsed?.year || '') !== year) return false;
      if (month !== 'all' && String(parsed?.month || '').padStart(2, '0') !== month) return false;
      if (member !== 'all') {
        // show only transactions that came from that member (deposits) or mention them
        const haystack = `${tx.content} ${tx.rawContent} ${tx.memo}`;
        if (!haystack.includes(member)) return false;
      }
      if (q) {
        const haystack = `${tx.content} ${tx.rawContent} ${tx.memo} ${tx.date} ${tx.balance}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [data.ledger, type, year, month, member, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const tx of filtered) {
      const key = monthKey(tx.date) || '기타';
      map.set(key, [...(map.get(key) || []), tx]);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const sumDeposit = filtered.reduce((sum, tx) => sum + Number(tx.deposit || 0), 0);
  const sumWithdrawal = filtered.reduce((sum, tx) => sum + Number(tx.withdrawal || 0), 0);
  const balance = latestBalance(data.ledger);
  const activeFilters = type !== 'all' || year !== 'all' || month !== 'all' || member !== 'all' || query.trim() !== '';
  const resetFilters = () => {
    setType('all');
    setYear('all');
    setMonth('all');
    setMember('all');
    setQuery('');
  };

  const exportCsv = () => {
    const header = ['날짜', '시간', '내용', '출금', '입금', '잔액', '메모'];
    const rows = filtered.map((tx) => [
      formatDotDate(tx.date),
      tx.transactionTime || '',
      tx.content || '',
      tx.withdrawal || 0,
      tx.deposit || 0,
      tx.balance || 0,
      (tx.memo || '').replace(/,/g, ' '),
    ]);
    const csv = [header, ...rows].map((row) => row.join(',')).join('\n');
    const blob = new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `사이좋계_장부_${todayKey()}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast(`${filtered.length}건을 CSV로 내려받았습니다.`);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={tab}
          onChange={(next) => setTab(next)}
          options={[
            { value: 'ledger', label: '입출금 내역', icon: 'receipt_long' },
            { value: 'payments', label: '회비 납부현황', icon: 'groups' },
          ]}
          className="bg-white shadow-sm ring-1 ring-black/[0.04]"
        />
        <div className="flex items-center gap-2">
          {isAdmin && (
            <button type="button" onClick={() => setAddOpen(true)} className="btn-primary px-3.5 py-2 text-[12px]">
              <Icon name="add" size={17} /> 거래 추가
            </button>
          )}
          <button type="button" onClick={exportCsv} className="btn-soft px-3.5 py-2 text-[12px]">
            <Icon name="download" size={16} /> CSV
          </button>
        </div>
      </div>

      {tab === 'ledger' ? (
        <>
          <div className="card p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[12px] font-bold text-muted">사이좋계 모임통장 잔액</p>
                <p className="mt-1 text-[30px] font-extrabold tracking-tight sm:text-[34px]">
                  {balance.toLocaleString('ko-KR')}
                  <span className="ml-1 text-[16px] font-bold text-sub">원</span>
                </p>
                <p className="mt-1 text-[11px] font-semibold text-muted">
                  조회된 내역 {filtered.length}건 · 입금 {won(sumDeposit)} / 출금 {won(sumWithdrawal)}
                </p>
              </div>
              <Segmented
                value={view}
                onChange={(next) => setView(next)}
                size="sm"
                options={[
                  { value: 'feed', label: '피드', icon: 'view_agenda' },
                  { value: 'table', label: '표', icon: 'table_rows' },
                ]}
              />
            </div>

            <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto_auto_auto]">
              <div className="relative">
                <Icon name="search" size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="내용·메모·금액 검색"
                  className="input py-2.5 pl-10 text-[13px]"
                />
              </div>
              <select value={year} onChange={(e) => setYear(e.target.value)} className="input py-2.5 text-[13px]" aria-label="연도">
                <option value="all">연도 전체</option>
                {years.map((y) => (
                  <option key={y} value={y}>{y}년</option>
                ))}
              </select>
              <select value={month} onChange={(e) => setMonth(e.target.value)} className="input py-2.5 text-[13px]" aria-label="월">
                <option value="all">월 전체</option>
                {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map((m) => (
                  <option key={m} value={m}>{Number(m)}월</option>
                ))}
              </select>
              <select value={member} onChange={(e) => setMember(e.target.value)} className="input py-2.5 text-[13px]" aria-label="회원">
                <option value="all">회원 전체</option>
                {members.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {(['all', 'deposit', 'withdrawal'] as FilterType[]).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setType(value)}
                  className={`chip px-3 py-1.5 ${
                    type === value
                      ? value === 'deposit'
                        ? 'bg-[#1B64DA] text-white'
                        : value === 'withdrawal'
                          ? 'bg-negative text-white'
                          : 'bg-ink text-white'
                      : 'bg-[#F2F4F6] text-sub hover:bg-[#E8EBEE]'
                  }`}
                >
                  {value === 'all' ? '전체' : value === 'deposit' ? '입금' : '출금'}
                </button>
              ))}
              {activeFilters && (
                <button type="button" onClick={resetFilters} className="chip bg-[#FFF0F2] px-3 py-1.5 text-negative">
                  <Icon name="refresh" size={13} /> 초기화
                </button>
              )}
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState icon="search_off" title="조건에 맞는 내역이 없습니다" description="검색어나 필터를 바꿔 다시 확인해 보세요." action={<button type="button" onClick={resetFilters} className="btn-soft py-2 text-[12px]">필터 초기화</button>} />
          ) : view === 'feed' ? (
            <div className="space-y-4">
              {grouped.map(([key, rows]) => (
                <section key={key}>
                  <div className="mb-1.5 flex items-center gap-2 px-1">
                    <span className="text-[12px] font-extrabold text-sub">{key === '기타' ? '기타' : `${Number(key.slice(0, 4))}.${key.slice(5, 7)}`}</span>
                    <span className="text-[11px] font-medium text-muted">{rows.length}건</span>
                    <span className="ml-auto text-[11px] font-semibold text-muted">
                      입금 {rows.reduce((s, t) => s + Number(t.deposit || 0), 0).toLocaleString('ko-KR')} · 출금 {rows.reduce((s, t) => s + Number(t.withdrawal || 0), 0).toLocaleString('ko-KR')}
                    </span>
                  </div>
                  <div className="card divide-y divide-[#F2F4F6] overflow-hidden">
                    {rows.map((tx) => {
                      const deposit = Number(tx.deposit || 0) > 0;
                      return (
                        <button
                          key={`${tx.id}-${tx.date}`}
                          type="button"
                          onClick={() => setSelected(tx)}
                          className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-[#F8FAFC]"
                        >
                          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${deposit ? 'bg-[#E8F3FF] text-[#1B64DA]' : 'bg-[#FFF0F2] text-negative'}`}>
                            <Icon name={deposit ? 'south_west' : 'north_east'} size={19} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[14px] font-bold">{tx.content || tx.rawContent || '거래'}</p>
                            <p className="mt-0.5 truncate text-[11px] font-medium text-muted">
                              {formatDotDate(tx.date)} {tx.transactionTime || ''}
                              {tx.memo ? ` · ${tx.memo}` : tx.rawContent && tx.rawContent !== tx.content ? ` · ${tx.rawContent}` : ''}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className={`text-[14px] font-extrabold ${deposit ? 'text-[#1B64DA]' : 'text-ink'}`}>
                              {deposit ? '+' : '-'}
                              {Number(deposit ? tx.deposit : tx.withdrawal).toLocaleString('ko-KR')}원
                            </p>
                            <p className="mt-0.5 text-[10px] font-semibold text-muted">{Number(tx.balance || 0).toLocaleString('ko-KR')}원</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-[13px]">
                  <thead className="bg-[#F7F8FA] text-[11px] font-bold text-muted">
                    <tr>
                      <th className="px-4 py-3">날짜</th>
                      <th className="px-4 py-3">내용</th>
                      <th className="px-4 py-3 text-right">출금</th>
                      <th className="px-4 py-3 text-right">입금</th>
                      <th className="px-4 py-3 text-right">잔액</th>
                      <th className="px-4 py-3">메모</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2F4F6]">
                    {filtered.map((tx) => (
                      <tr key={`${tx.id}-${tx.date}`} className="cursor-pointer hover:bg-[#F8FAFC]" onClick={() => setSelected(tx)}>
                        <td className="whitespace-nowrap px-4 py-2.5 font-semibold text-sub">{formatDotDate(tx.date)} {tx.transactionTime || ''}</td>
                        <td className="px-4 py-2.5 font-bold">{tx.content || tx.rawContent}</td>
                        <td className="px-4 py-2.5 text-right font-bold text-negative">{Number(tx.withdrawal || 0) ? Number(tx.withdrawal).toLocaleString('ko-KR') : ''}</td>
                        <td className="px-4 py-2.5 text-right font-bold text-[#1B64DA]">{Number(tx.deposit || 0) ? Number(tx.deposit).toLocaleString('ko-KR') : ''}</td>
                        <td className="px-4 py-2.5 text-right font-semibold text-sub">{Number(tx.balance || 0).toLocaleString('ko-KR')}</td>
                        <td className="max-w-[180px] truncate px-4 py-2.5 text-muted">{tx.memo || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      ) : (
        <PaymentsTab data={data} />
      )}

      <TransactionModal tx={selected} onClose={() => setSelected(null)} />
      <AddTransactionModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onSaved={async () => {
          setAddOpen(false);
          await refresh();
          toast('거래를 저장했습니다.');
        }}
        toast={toast}
      />
    </div>
  );
}

function PaymentsTab({ data }: { data: BootstrapData }) {
  const months = useMemo(() => {
    const set = new Set<string>();
    for (const tx of data.ledger) {
      const key = monthKey(tx.date);
      if (key) set.add(key);
    }
    Object.keys(data.meetingSplits || {}).forEach((key) => set.add(key));
    return Array.from(set).sort().reverse().slice(0, 12);
  }, [data.ledger, data.meetingSplits]);
  const [month, setMonth] = useState(months[0] || monthKey(todayKey()));
  const payments = useMemo(() => memberPayments(data.members, data.ledger, month, data.meetingSplits), [data.members, data.ledger, month, data.meetingSplits]);
  const rate = completionRate(payments);

  return (
    <div className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="section-title">회비 납부 현황</h2>
          <p className="mt-0.5 text-[12px] font-medium text-muted">월별 회원 납부·미납·불참을 확인합니다.</p>
        </div>
        <select value={month} onChange={(e) => setMonth(e.target.value)} className="input w-auto py-2 text-[13px]" aria-label="정산 월">
          {months.map((key) => (
            <option key={key} value={key}>{Number(key.slice(0, 4))}년 {Number(key.slice(5, 7))}월</option>
          ))}
        </select>
      </div>

      <div className="mt-4 rounded-2xl bg-[#F7FAFF] px-4 py-3">
        <div className="flex items-center justify-between text-[12px] font-bold">
          <span className="text-sub">완납률</span>
          <span className="text-[#1B64DA]">{rate.done}/{rate.total}명 · {rate.rate}%</span>
        </div>
        <div className="mt-2"><Progress value={rate.rate} tone={rate.rate === 100 ? 'green' : 'blue'} /></div>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {payments.map((payment) => (
          <div key={payment.member} className="flex items-center justify-between rounded-2xl border border-[#EEF0F2] px-4 py-3">
            <div>
              <p className="text-[13px] font-extrabold">{payment.member}</p>
              <p className="mt-0.5 text-[11px] font-semibold text-muted">
                {payment.paid.toLocaleString('ko-KR')}원 / {payment.target.toLocaleString('ko-KR')}원
              </p>
            </div>
            <Badge tone={payment.status === 'paid' ? 'green' : payment.status === 'absent' ? 'gray' : payment.status === 'partial' ? 'amber' : 'red'}>
              {payment.status === 'paid' ? '완납' : payment.status === 'absent' ? '불참' : payment.status === 'partial' ? '일부' : '미납'}
            </Badge>
          </div>
        ))}
      </div>
    </div>
  );
}

function TransactionModal({ tx, onClose }: { tx: Transaction | null; onClose: () => void }) {
  return (
    <Modal open={Boolean(tx)} onClose={onClose} title="거래 상세" subtitle={tx ? `${formatDotDate(tx.date)} ${tx.transactionTime || ''}` : ''} width="max-w-md">
      {tx && (
        <div className="space-y-3">
          <div className="rounded-2xl bg-[#F7F8FA] px-4 py-4 text-center">
            <p className="text-[12px] font-bold text-muted">거래 금액</p>
            <p className={`mt-1 text-[26px] font-extrabold ${Number(tx.deposit) ? 'text-[#1B64DA]' : 'text-ink'}`}>
              {Number(tx.deposit) ? '+' : '-'}
              {Number(tx.deposit || tx.withdrawal).toLocaleString('ko-KR')}원
            </p>
          </div>
          <dl className="divide-y divide-[#F2F4F6] text-[13px]">
            {[
              ['내용', tx.content || '-'],
              ['기재내용', tx.rawContent || '-'],
              ['메모', tx.memo || '-'],
              ['거래 후 잔액', `${Number(tx.balance || 0).toLocaleString('ko-KR')}원`],
              ['거래 일시', `${formatDotDate(tx.date)} ${tx.transactionTime || ''}`],
              ['거래 ID', String(tx.id)],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 py-2.5">
                <dt className="shrink-0 font-semibold text-muted">{label}</dt>
                <dd className="break-all text-right font-bold">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </Modal>
  );
}

function AddTransactionModal({
  open,
  onClose,
  onSaved,
  toast,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => Promise<void>;
  toast: (message: string, tone?: 'default' | 'error') => void;
}) {
  const [date, setDate] = useState(todayKey());
  const [time, setTime] = useState('');
  const [content, setContent] = useState('');
  const [deposit, setDeposit] = useState('');
  const [withdrawal, setWithdrawal] = useState('');
  const [balance, setBalance] = useState('');
  const [memo, setMemo] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!content.trim() || busy) return;
    setBusy(true);
    try {
      await post('/api/ledger', {
        id: Date.now(),
        date: date.replace(/-/g, '.').slice(2),
        transactionTime: time,
        content: content.trim(),
        rawContent: content.trim(),
        deposit: numberOnly(deposit),
        withdrawal: numberOnly(withdrawal),
        balance: numberOnly(balance),
        memo: memo.trim(),
      });
      await onSaved();
      setContent('');
      setDeposit('');
      setWithdrawal('');
      setBalance('');
      setMemo('');
    } catch (error) {
      toast((error as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="거래 추가" subtitle="관리자만 장부를 직접 수정할 수 있습니다" width="max-w-lg">
      <form onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="거래일"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" required /></Field>
          <Field label="시간"><input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="input" /></Field>
        </div>
        <Field label="내용"><input value={content} onChange={(e) => setContent(e.target.value)} placeholder="예: 김봉정계비" className="input" required /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="입금"><input value={deposit} onChange={(e) => setDeposit(e.target.value)} inputMode="numeric" placeholder="0" className="input text-right" /></Field>
          <Field label="출금"><input value={withdrawal} onChange={(e) => setWithdrawal(e.target.value)} inputMode="numeric" placeholder="0" className="input text-right" /></Field>
        </div>
        <Field label="거래 후 잔액"><input value={balance} onChange={(e) => setBalance(e.target.value)} inputMode="numeric" placeholder="0" className="input text-right" /></Field>
        <Field label="메모"><input value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="선택" className="input" /></Field>
        <button type="submit" disabled={busy || !content.trim()} className="btn-primary w-full py-3">{busy ? '저장 중…' : '저장'}</button>
      </form>
    </Modal>
  );
}
