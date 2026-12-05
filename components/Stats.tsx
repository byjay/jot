import React, { useMemo, useState } from 'react';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  DoughnutController,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import type { BootstrapData } from '../lib/types';
import { monthKey, todayKey } from '../lib/format';
import { completionRate, contributions, expenseBreakdown, memberPayments, monthlyBuckets } from '../lib/ledger';
import { Badge, Icon, Progress, Segmented } from './ui';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, BarController, LineController, DoughnutController, Tooltip, Legend, Filler);

const PALETTE = ['#3182F6', '#12B76A', '#F5A623', '#7A3DE0', '#F04452', '#0C7C8A'];

export default function Stats({ data }: { data: BootstrapData }) {
  const [range, setRange] = useState<'month' | 'year'>('month');
  const buckets = useMemo(() => monthlyBuckets(data.ledger), [data.ledger]);
  const yearAgg = useMemo(() => {
    const map = new Map<string, { key: string; deposit: number; withdrawal: number; endBalance: number }>();
    for (const bucket of buckets) {
      const year = bucket.key.slice(0, 4);
      const row = map.get(year) || { key: year, deposit: 0, withdrawal: 0, endBalance: 0 };
      row.deposit += bucket.deposit;
      row.withdrawal += bucket.withdrawal;
      row.endBalance = bucket.endBalance;
      map.set(year, row);
    }
    return Array.from(map.values());
  }, [buckets]);

  const labels = range === 'month' ? buckets.map((b) => b.label) : yearAgg.map((r) => `${r.key}년`);
  const balances = range === 'month' ? buckets.map((b) => b.endBalance) : yearAgg.map((r) => r.endBalance);
  const deposits = range === 'month' ? buckets.map((b) => b.deposit) : yearAgg.map((r) => r.deposit);
  const withdrawals = range === 'month' ? buckets.map((b) => b.withdrawal) : yearAgg.map((r) => r.withdrawal);

  const categories = useMemo(() => expenseBreakdown(data.ledger), [data.ledger]);
  const contributionRows = useMemo(() => contributions(data.ledger), [data.ledger]);
  const currentMonth =
    Object.keys(data.meetingSplits || {}).sort().pop() || buckets[buckets.length - 1]?.key || monthKey(todayKey());
  const payments = useMemo(() => memberPayments(data.members, data.ledger, currentMonth, data.meetingSplits), [data.members, data.ledger, currentMonth, data.meetingSplits]);
  const rate = completionRate(payments);

  const meetingExpenses = useMemo(() => {
    return buckets
      .map((bucket) => {
        const txs = data.ledger.filter((tx) => monthKey(tx.date) === bucket.key && Number(tx.withdrawal || 0) > 0);
        const total = txs.reduce((sum, tx) => sum + Number(tx.withdrawal || 0), 0);
        return { key: bucket.key, label: bucket.label, total, count: txs.length };
      })
      .filter((row) => row.total > 0)
      .sort((a, b) => b.key.localeCompare(a.key))
      .slice(0, 6);
  }, [buckets, data.ledger]);

  const maxExpense = Math.max(1, ...meetingExpenses.map((row) => row.total));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[20px] font-extrabold tracking-tight">자산 · 회비 분석</h2>
          <p className="mt-0.5 text-[12px] font-medium text-muted">잔고 추이와 지출 구조를 한눈에 확인합니다.</p>
        </div>
        <Segmented value={range} onChange={(next) => setRange(next)} options={[{ value: 'month', label: '월별 분석' }, { value: 'year', label: '연별 분석' }]} className="bg-white shadow-sm ring-1 ring-black/[0.04]" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <section className="card p-4 sm:p-5 xl:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="section-title">자산 흐름 리포트</h3>
              <p className="mt-0.5 text-[11px] font-medium text-muted">기말 잔고와 입출금 추이</p>
            </div>
            <Badge tone="blue">자산</Badge>
          </div>
          <div className="mt-4 h-[260px] sm:h-[300px]">
            <Bar
              data={{
                labels,
                datasets: [
                  {
                    type: 'bar' as const,
                    label: '기말 잔고',
                    data: balances,
                    backgroundColor: 'rgba(49,130,246,0.16)',
                    borderRadius: 8,
                    borderSkipped: false,
                    yAxisID: 'y',
                  } as any,
                  {
                    type: 'line' as const,
                    label: '입금',
                    data: deposits,
                    borderColor: '#12B76A',
                    backgroundColor: 'rgba(18,183,106,0.10)',
                    borderWidth: 2,
                    pointRadius: 2,
                    tension: 0.35,
                    fill: true,
                    yAxisID: 'y1',
                  } as any,
                  {
                    type: 'line' as const,
                    label: '출금',
                    data: withdrawals,
                    borderColor: '#F04452',
                    backgroundColor: 'transparent',
                    borderWidth: 2,
                    pointRadius: 2,
                    tension: 0.35,
                    yAxisID: 'y1',
                  } as any,
                ],
              }}
              options={chartOptions('y', 'y1') as any}
            />
          </div>
        </section>

        <section className="card p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="section-title">지출 분석</h3>
              <p className="mt-0.5 text-[11px] font-medium text-muted">정규모임 vs 기타 지출</p>
            </div>
            <Badge tone="red">지출</Badge>
          </div>
          <div className="mx-auto mt-2 h-[210px] w-full max-w-[260px]">
            {categories.length ? (
              <Doughnut
                data={{
                  labels: categories.map((c) => c.label),
                  datasets: [
                    {
                      data: categories.map((c) => c.value),
                      backgroundColor: PALETTE,
                      borderWidth: 0,
                      hoverOffset: 4,
                    },
                  ],
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  cutout: '68%',
                  plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => ` ${ctx.label}: ${Number(ctx.raw).toLocaleString('ko-KR')}원` } } },
                }}
              />
            ) : (
              <div className="flex h-full items-center justify-center text-[12px] font-semibold text-muted">지출 내역이 없습니다.</div>
            )}
          </div>
          <div className="mt-3 space-y-2">
            {categories.map((cat, index) => (
              <div key={cat.label} className="flex items-center justify-between text-[12px]">
                <span className="flex items-center gap-2 font-bold text-sub">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: PALETTE[index % PALETTE.length] }} />
                  {cat.label}
                </span>
                <span className="font-extrabold">{cat.value.toLocaleString('ko-KR')}원</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <section className="card p-4 sm:p-5 xl:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="section-title">모임별 지출 명세</h3>
              <p className="mt-0.5 text-[11px] font-medium text-muted">최근 6개 정산월 기준</p>
            </div>
            <Badge tone="amber">정산</Badge>
          </div>
          <div className="mt-4 space-y-3">
            {meetingExpenses.map((row) => (
              <div key={row.key}>
                <div className="flex items-center justify-between text-[12px] font-bold">
                  <span className="text-sub">{Number(row.key.slice(0, 4))}년 {Number(row.key.slice(5, 7))}월 · {row.count}건</span>
                  <span>{row.total.toLocaleString('ko-KR')}원</span>
                </div>
                <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#F2F4F6]">
                  <div className="h-full rounded-full bg-gradient-to-r from-[#7A3DE0] to-[#3182F6]" style={{ width: `${Math.max(6, (row.total / maxExpense) * 100)}%` }} />
                </div>
              </div>
            ))}
            {meetingExpenses.length === 0 && <p className="py-8 text-center text-[12px] font-semibold text-muted">지출 내역이 없습니다.</p>}
          </div>
        </section>

        <section className="card p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="section-title">회비 완납 현황</h3>
              <p className="mt-0.5 text-[11px] font-medium text-muted">{Number(currentMonth.slice(5, 7))}월 기준 · {rate.done}/{rate.total}명</p>
            </div>
            <span className="text-[18px] font-extrabold text-[#1B64DA]">{rate.rate}%</span>
          </div>
          <div className="mt-3"><Progress value={rate.rate} tone={rate.rate === 100 ? 'green' : 'blue'} /></div>
          <div className="mt-3 space-y-2">
            {payments.map((payment) => (
              <div key={payment.member} className="flex items-center justify-between text-[12px]">
                <span className="font-bold text-sub">{payment.member}</span>
                <Badge tone={payment.status === 'paid' ? 'green' : payment.status === 'absent' ? 'gray' : 'amber'}>
                  {payment.status === 'paid' ? '완납' : payment.status === 'absent' ? '불참' : '미납'}
                </Badge>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="card p-4 sm:p-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="section-title">모임 추가 갹출 분석</h3>
            <p className="mt-0.5 text-[11px] font-medium text-muted">모임 이후 추가로 갹출한 금액과 회원별 현황</p>
          </div>
          <span className="text-[14px] font-extrabold text-[#7A3DE0]">
            총 {contributionRows.reduce((sum, row) => sum + row.total, 0).toLocaleString('ko-KR')}원
          </span>
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {contributionRows.map((row) => (
            <div key={row.member} className="rounded-2xl border border-[#EEF0F2] px-4 py-3">
              <div className="flex items-center justify-between">
                <p className="text-[13px] font-extrabold">{row.member}</p>
                <span className="text-[13px] font-extrabold text-[#7A3DE0]">{row.total.toLocaleString('ko-KR')}원</span>
              </div>
              <p className="mt-0.5 text-[11px] font-semibold text-muted">{row.count}회 갹출</p>
            </div>
          ))}
          {contributionRows.length === 0 && <p className="py-6 text-center text-[12px] font-semibold text-muted sm:col-span-2 xl:col-span-3">추가 갹출 내역이 없습니다.</p>}
        </div>
      </section>

      <section className="card p-4 sm:p-5">
        <h3 className="section-title">월별 정산 요약</h3>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-[12px]">
            <thead className="text-[11px] font-bold text-muted">
              <tr>
                <th className="py-2">월</th>
                <th className="py-2 text-right">입금</th>
                <th className="py-2 text-right">출금</th>
                <th className="py-2 text-right">순증</th>
                <th className="py-2 text-right">기말 잔고</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F4F6]">
              {[...buckets].reverse().slice(0, 12).map((bucket) => (
                <tr key={bucket.key}>
                  <td className="py-2 font-bold text-sub">{Number(bucket.key.slice(0, 4))}.{bucket.key.slice(5, 7)}</td>
                  <td className="py-2 text-right font-semibold text-[#1B64DA]">{bucket.deposit.toLocaleString('ko-KR')}</td>
                  <td className="py-2 text-right font-semibold text-negative">{bucket.withdrawal.toLocaleString('ko-KR')}</td>
                  <td className={`py-2 text-right font-bold ${bucket.net >= 0 ? 'text-[#0E9F5B]' : 'text-negative'}`}>{bucket.net > 0 ? '+' : ''}{bucket.net.toLocaleString('ko-KR')}</td>
                  <td className="py-2 text-right font-extrabold">{bucket.endBalance.toLocaleString('ko-KR')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function chartOptions(y: string, y1: string) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index' as const, intersect: false },
    plugins: {
      legend: { position: 'bottom' as const, labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true, font: { size: 11, weight: 700 as const }, color: '#4E5968' } },
      tooltip: {
        backgroundColor: '#191F28',
        padding: 10,
        cornerRadius: 10,
        titleFont: { size: 12, weight: 700 as const },
        bodyFont: { size: 12 },
        callbacks: {
          label: (ctx: { dataset: { label?: string }; parsed: { y: number } }) => ` ${ctx.dataset.label}: ${Number(ctx.parsed.y || 0).toLocaleString('ko-KR')}원`,
        },
      },
    },
    scales: {
      x: { grid: { display: false }, ticks: { color: '#8B95A1', font: { size: 10 } } },
      [y]: {
        position: 'left' as const,
        grid: { color: 'rgba(15,23,42,0.05)' },
        ticks: { color: '#8B95A1', font: { size: 10 }, callback: (value: string | number) => `${Math.round(Number(value) / 10000)}만` },
        border: { display: false },
      },
      [y1]: {
        position: 'right' as const,
        grid: { display: false },
        ticks: { color: '#8B95A1', font: { size: 10 }, callback: (value: string | number) => `${Math.round(Number(value) / 10000)}만` },
        border: { display: false },
      },
    },
  };
}
