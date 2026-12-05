import React, { useMemo, useState } from 'react';
import type { BootstrapData, MeetingSplit, SplitStatus } from '../lib/types';
import { post } from '../lib/api';
import { formatDotDate, monthKey, todayKey, won } from '../lib/format';
import { monthTransactions } from '../lib/ledger';
import { Badge, EmptyState, Field, Icon, Modal, Money, Progress } from './ui';

const STATUS_LABEL: Record<SplitStatus, string> = { paid: '납부완료', unpaid: '미납', absent: '불참' };
const STATUS_TONE: Record<SplitStatus, 'green' | 'red' | 'gray'> = { paid: 'green', unpaid: 'red', absent: 'gray' };

export default function Settlement({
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
  const months = useMemo(() => {
    const set = new Set<string>(Object.keys(data.meetingSplits || {}));
    for (const tx of data.ledger) {
      const key = monthKey(tx.date);
      if (key) set.add(key);
    }
    set.add(monthKey(todayKey()));
    return Array.from(set).sort().reverse();
  }, [data.ledger, data.meetingSplits]);

  const [month, setMonth] = useState(() => months.find((key) => data.meetingSplits?.[key]) || months[0]);
  const [editing, setEditing] = useState(false);
  const split = data.meetingSplits?.[month];
  const expenses = monthTransactions(data.ledger, month).filter((tx) => Number(tx.withdrawal || 0) > 0);
  const members = data.members.length ? data.members.map((m) => m.name) : Object.keys(split?.members || {});
  const rows = split
    ? Object.values(split.members)
    : members.map((name) => ({ member: name, status: 'unpaid' as SplitStatus, amount: 0, targetAmount: 50_000, note: '' }));

  const target = rows.reduce((sum, row) => sum + Number(row.targetAmount || 0), 0);
  const collected = rows.reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const paid = rows.filter((row) => row.status === 'paid').length;
  const counted = rows.filter((row) => row.status !== 'absent').length;
  const rate = counted ? Math.round((paid / counted) * 100) : 0;

  const share = async () => {
    const lines = [
      `[사이좋계 ${Number(month.slice(0, 4))}년 ${Number(month.slice(5, 7))}월 모임 정산]`,
      split ? `${split.meetingTitle} · ${formatDotDate(split.meetingDate)}` : '',
      `1인 분담금 ${won(split?.baseAmount || 50_000)}`,
      '',
      ...rows.map((row) => `${row.member}: ${STATUS_LABEL[row.status]}${row.amount ? ` (${row.amount.toLocaleString('ko-KR')}원)` : ''}`),
      '',
      `모임 지출 ${expenses.reduce((s, t) => s + Number(t.withdrawal), 0).toLocaleString('ko-KR')}원`,
    ].filter(Boolean);
    try {
      if (navigator.share) await navigator.share({ title: '사이좋계 정산', text: lines.join('\n') });
      else {
        await navigator.clipboard.writeText(lines.join('\n'));
        toast('정산 요약을 복사했습니다.');
      }
    } catch {
      /* cancelled */
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[20px] font-extrabold tracking-tight">모임 정산</h2>
          <p className="mt-0.5 text-[12px] font-medium text-muted">모임별 갹출·지출·납부 상태를 한 번에 관리합니다.</p>
        </div>
        <div className="flex items-center gap-2">
          <select value={month} onChange={(e) => setMonth(e.target.value)} className="input w-auto py-2 text-[13px]" aria-label="정산 월">
            {months.map((key) => (
              <option key={key} value={key}>{Number(key.slice(0, 4))}년 {Number(key.slice(5, 7))}월</option>
            ))}
          </select>
          <button type="button" onClick={() => void share()} className="btn-soft px-3 py-2 text-[12px]"><Icon name="share" size={16} /> 공유</button>
          {isAdmin && (
            <button type="button" onClick={() => setEditing(true)} className="btn-primary px-3.5 py-2 text-[12px]"><Icon name="edit" size={16} /> 정산 편집</button>
          )}
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <section className="card p-4 sm:p-5 xl:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold text-muted">{Number(month.slice(0, 4))}년 {Number(month.slice(5, 7))}월 정산</p>
              <h3 className="mt-1 text-[19px] font-extrabold tracking-tight">{split?.meetingTitle || '아직 정산이 등록되지 않았습니다'}</h3>
              <p className="mt-1 text-[12px] font-semibold text-muted">
                {split ? `${formatDotDate(split.meetingDate)} · 1인 ${won(split.baseAmount)}` : '관리자에게 정산 등록을 요청하세요.'}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-bold text-muted">수금 / 목표</p>
              <p className="mt-1 text-[20px] font-extrabold">
                {collected.toLocaleString('ko-KR')}
                <span className="text-[13px] font-bold text-muted"> / {target.toLocaleString('ko-KR')}원</span>
              </p>
            </div>
          </div>

          <div className="mt-4">
            <Progress value={rate} tone={rate === 100 ? 'green' : 'blue'} />
            <div className="mt-2 flex items-center justify-between text-[11px] font-bold text-sub">
              <span>{paid}/{counted}명 완납 · {rate}%</span>
              <span>{rows.filter((row) => row.status === 'absent').length}명 불참</span>
            </div>
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {rows.map((row) => (
              <div key={row.member} className="rounded-2xl border border-[#EEF0F2] px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-extrabold">{row.member}</p>
                  <Badge tone={STATUS_TONE[row.status]}>{STATUS_LABEL[row.status]}</Badge>
                </div>
                <div className="mt-1.5 flex items-baseline justify-between text-[11px] font-semibold text-muted">
                  <span>{row.note || (row.status === 'absent' ? '이번 모임 불참' : row.status === 'paid' ? '납부 확인' : '납부 대기')}</span>
                  <span className={row.status === 'paid' ? 'font-extrabold text-ink' : 'font-extrabold text-negative'}>
                    {Number(row.amount || 0).toLocaleString('ko-KR')}원
                  </span>
                </div>
              </div>
            ))}
            {rows.length === 0 && <div className="sm:col-span-2"><EmptyState icon="groups" title="회원 정보가 없습니다" description="관리자 콘솔에서 회원을 먼저 등록해 주세요." /></div>}
          </div>
        </section>

        <div className="space-y-4">
          <section className="card p-4 sm:p-5">
            <h3 className="section-title">이번 모임 지출</h3>
            <p className="mt-0.5 text-[11px] font-medium text-muted">{Number(month.slice(5, 7))}월 장부 출금 내역</p>
            <div className="mt-3 space-y-2">
              {expenses.slice(0, 6).map((tx) => (
                <div key={`${tx.id}-${tx.date}`} className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="min-w-0 flex-1 truncate font-semibold text-sub">{tx.content || tx.memo}</span>
                  <span className="shrink-0 font-extrabold text-negative">-{Number(tx.withdrawal).toLocaleString('ko-KR')}</span>
                </div>
              ))}
              {expenses.length === 0 && <p className="rounded-xl bg-[#F7F8FA] px-3 py-4 text-center text-[12px] font-semibold text-muted">출금 내역이 없습니다.</p>}
            </div>
            {expenses.length > 0 && (
              <div className="mt-3 flex items-center justify-between border-t border-[#F0F2F4] pt-3 text-[12px] font-extrabold">
                <span>합계</span>
                <span className="text-negative">-{expenses.reduce((sum, tx) => sum + Number(tx.withdrawal), 0).toLocaleString('ko-KR')}원</span>
              </div>
            )}
          </section>

          <section className="card p-4 sm:p-5">
            <h3 className="section-title">정산 안내 문구</h3>
            <p className="mt-2 break-keep rounded-2xl bg-[#F7FAFF] px-4 py-3 text-[12px] font-medium leading-relaxed text-sub">
              {Number(month.slice(5, 7))}월 모임 갹출 {won((split?.baseAmount || 50_000) * counted)} ({counted}명 × {won(split?.baseAmount || 50_000)}) 입금 부탁드립니다. 지출 영수증과 정산 내역은 모임 정산 메뉴에서 확인해 주세요.
            </p>
          </section>
        </div>
      </div>

      <SplitEditor
        open={editing}
        month={month}
        split={split}
        members={members}
        onClose={() => setEditing(false)}
        onSaved={async () => {
          setEditing(false);
          await refresh();
          toast('정산을 저장했습니다.');
        }}
        toast={toast}
      />
    </div>
  );
}

function SplitEditor({
  open,
  month,
  split,
  members,
  onClose,
  onSaved,
  toast,
}: {
  open: boolean;
  month: string;
  split?: MeetingSplit;
  members: string[];
  onClose: () => void;
  onSaved: () => Promise<void>;
  toast: (message: string, tone?: 'default' | 'error') => void;
}) {
  const [title, setTitle] = useState('');
  const [baseAmount, setBaseAmount] = useState('50000');
  const [meetingDate, setMeetingDate] = useState('');
  const [rows, setRows] = useState<Record<string, { status: SplitStatus; amount: string; note: string }>>({});
  const [busy, setBusy] = useState(false);

  React.useEffect(() => {
    if (!open) return;
    setTitle(split?.meetingTitle || `${Number(month.slice(0, 4))}년 ${Number(month.slice(5, 7))}월 정규모임 갹출`);
    setBaseAmount(String(split?.baseAmount || 50000));
    setMeetingDate(split?.meetingDate ? String(split.meetingDate).replace(/[^0-9]/g, '-').slice(0, 10) : `${month}-01`);
    const next: Record<string, { status: SplitStatus; amount: string; note: string }> = {};
    for (const name of members) {
      const existing = split?.members?.[name];
      next[name] = {
        status: (existing?.status as SplitStatus) || 'unpaid',
        amount: String(existing?.amount ?? ''),
        note: existing?.note || '',
      };
    }
    setRows(next);
  }, [open, split, month, members.join('|')]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const base = Number(String(baseAmount).replace(/[^0-9]/g, '')) || 0;
      const payload = {
        meetingKey: month,
        meetingTitle: title.trim(),
        baseAmount: base,
        meetingDate: meetingDate || `${month}-01`,
        members: Object.fromEntries(
          Object.entries(rows).map(([name, row]) => {
            const amount = Number(String(row.amount).replace(/[^0-9]/g, '')) || (row.status === 'paid' ? base : 0);
            return [
              name,
              {
                member: name,
                status: row.status,
                amount: row.status === 'absent' ? 0 : amount,
                targetAmount: row.status === 'absent' ? 0 : base,
                note: row.note || STATUS_LABEL[row.status],
              },
            ];
          }),
        ),
      };
      await post('/api/meeting-splits', payload);
      await onSaved();
    } catch (error) {
      toast((error as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="정산 편집" subtitle={`${Number(month.slice(0, 4))}년 ${Number(month.slice(5, 7))}월`} width="max-w-2xl">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="정산 제목"><input value={title} onChange={(e) => setTitle(e.target.value)} className="input" /></Field>
          <Field label="1인 분담금"><input value={baseAmount} onChange={(e) => setBaseAmount(e.target.value)} inputMode="numeric" className="input text-right" /></Field>
          <Field label="모임 날짜"><input type="date" value={meetingDate} onChange={(e) => setMeetingDate(e.target.value)} className="input" /></Field>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#EEF0F2]">
          <div className="grid grid-cols-[1fr_auto_auto] gap-2 bg-[#F7F8FA] px-3 py-2 text-[11px] font-bold text-muted sm:grid-cols-[1fr_130px_100px_1fr]">
            <span>회원</span><span>상태</span><span className="hidden sm:block">금액</span><span className="hidden sm:block">메모</span>
          </div>
          <div className="divide-y divide-[#F2F4F6]">
            {members.map((name) => {
              const row = rows[name] || { status: 'unpaid' as SplitStatus, amount: '', note: '' };
              return (
                <div key={name} className="grid grid-cols-[1fr_auto_auto] items-center gap-2 px-3 py-2 sm:grid-cols-[1fr_130px_100px_1fr]">
                  <span className="text-[12px] font-bold">{name}</span>
                  <select
                    value={row.status}
                    onChange={(e) => setRows({ ...rows, [name]: { ...row, status: e.target.value as SplitStatus } })}
                    className="rounded-lg border border-line bg-white px-2 py-1.5 text-[11px] font-bold"
                    aria-label={`${name} 상태`}
                  >
                    <option value="paid">납부완료</option>
                    <option value="unpaid">미납</option>
                    <option value="absent">불참</option>
                  </select>
                  <input
                    value={row.amount}
                    onChange={(e) => setRows({ ...rows, [name]: { ...row, amount: e.target.value } })}
                    placeholder={row.status === 'paid' ? baseAmount : '0'}
                    inputMode="numeric"
                    className="hidden w-full rounded-lg border border-line px-2 py-1.5 text-right text-[11px] sm:block"
                    aria-label={`${name} 금액`}
                  />
                  <input
                    value={row.note}
                    onChange={(e) => setRows({ ...rows, [name]: { ...row, note: e.target.value } })}
                    placeholder="메모"
                    className="hidden w-full rounded-lg border border-line px-2 py-1.5 text-[11px] sm:block"
                    aria-label={`${name} 메모`}
                  />
                </div>
              );
            })}
          </div>
        </div>

        <button type="submit" disabled={busy} className="btn-primary w-full py-3">{busy ? '저장 중…' : '정산 저장'}</button>
      </form>
    </Modal>
  );
}
