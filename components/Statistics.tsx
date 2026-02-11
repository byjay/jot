import React, { useState, useMemo, useRef } from 'react';
import { Transaction } from '../types';
import { getTimelineData, getMonthlyExpenseTimeline, getMeetingWiseExpenses, getExpenseDetails } from '../services/analysisService';
import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  LineController,
  BarController,
} from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, Title, Tooltip, Legend, Filler, LineController, BarController);

interface StatisticsProps {
  transactions: Transaction[];
}

export default function Statistics({ transactions }: StatisticsProps) {
  // View mode: 'yearly' = group by year, 'monthly' = individual months
  const [viewMode, setViewMode] = useState<'yearly' | 'monthly'>('monthly');
  // Window offset for scrolling (index into the full timeline)
  const [windowOffset, setWindowOffset] = useState<number>(-1); // -1 = auto (show latest 24 months)
  // Selected expense bar for detail view
  const [selectedExpense, setSelectedExpense] = useState<string | null>(null);
  // Year filter for expense bar chart
  const [expenseYear, setExpenseYear] = useState<string>('all');

  // Get available years from transactions
  const availableYears = useMemo(() => {
    const years = new Set<string>();
    transactions.forEach(t => {
      const match = t.date.match(/^(\d{2})\./);
      if (match) years.add(`20${match[1]}`);
    });
    return ['all', ...Array.from(years).sort()];
  }, [transactions]);

  // Full timeline data
  const fullTimeline = useMemo(() => getTimelineData(transactions, 'all'), [transactions]);

  // Window size: 24 months (2 years)
  const WINDOW_SIZE = 24;

  // Current window calculation
  const totalMonths = fullTimeline.labels.length;
  const maxOffset = Math.max(0, totalMonths - WINDOW_SIZE);
  const currentOffset = windowOffset < 0 ? maxOffset : Math.min(windowOffset, maxOffset);

  // Sliced data for current window
  const windowLabels = fullTimeline.labels.slice(currentOffset, currentOffset + WINDOW_SIZE);
  const windowData = fullTimeline.data.slice(currentOffset, currentOffset + WINDOW_SIZE);

  // Yearly aggregated data (for yearly view)
  const yearlyAggData = useMemo(() => {
    if (viewMode !== 'yearly') return null;

    const yearMap: Record<string, { deposit: number; withdrawal: number; balance: number }> = {};
    fullTimeline.labels.forEach((label, idx) => {
      const yearKey = '20' + label.split('.')[0] + '년';
      if (!yearMap[yearKey]) {
        yearMap[yearKey] = { deposit: 0, withdrawal: 0, balance: 0 };
      }
      yearMap[yearKey].deposit += fullTimeline.data[idx].deposit;
      yearMap[yearKey].withdrawal += fullTimeline.data[idx].withdrawal;
      yearMap[yearKey].balance = fullTimeline.data[idx].balance; // last month's balance
    });

    return {
      labels: Object.keys(yearMap),
      data: Object.values(yearMap)
    };
  }, [viewMode, fullTimeline]);

  // Expense timeline
  const expenseTimeline = useMemo(() => getMonthlyExpenseTimeline(transactions, 'all'), [transactions]);
  const windowExpenseLabels = expenseTimeline.labels.slice(currentOffset, currentOffset + WINDOW_SIZE);
  const windowMeetingExpenses = expenseTimeline.meetingExpenses.slice(currentOffset, currentOffset + WINDOW_SIZE);
  const windowTotalExpenses = expenseTimeline.totalExpenses.slice(currentOffset, currentOffset + WINDOW_SIZE);

  // Meeting-wise expenses with year filter
  const meetingExpenses = useMemo(() => getMeetingWiseExpenses(transactions, expenseYear), [transactions, expenseYear]);

  // Expense details for selected bar
  const expenseDetails = useMemo(() => {
    if (!selectedExpense) return [];
    return getExpenseDetails(transactions, expenseYear, selectedExpense);
  }, [transactions, expenseYear, selectedExpense]);

  const scrollLeft = () => {
    setWindowOffset(Math.max(0, currentOffset - 6));
  };

  const scrollRight = () => {
    setWindowOffset(Math.min(maxOffset, currentOffset + 6));
  };

  const canScrollLeft = currentOffset > 0;
  const canScrollRight = currentOffset < maxOffset;

  // Chart 1: Asset Flow (2-year window or yearly view)
  const assetChartData = viewMode === 'yearly' && yearlyAggData ? {
    labels: yearlyAggData.labels,
    datasets: [
      {
        type: 'bar' as const,
        label: '잔고',
        data: yearlyAggData.data.map(d => d.balance),
        backgroundColor: 'rgba(16, 185, 129, 0.7)',
        borderRadius: 4,
        order: 2,
      },
      {
        type: 'bar' as const,
        label: '입금(회비)',
        data: yearlyAggData.data.map(d => d.deposit),
        backgroundColor: 'rgba(59, 130, 246, 0.7)',
        borderRadius: 4,
        order: 3,
      },
      {
        type: 'line' as const,
        label: '지출',
        data: yearlyAggData.data.map(d => d.withdrawal),
        borderColor: 'rgba(239, 68, 68, 0.9)',
        backgroundColor: 'rgba(239, 68, 68, 0.1)',
        borderWidth: 2,
        pointRadius: 4,
        fill: true,
        tension: 0.3,
        order: 1,
      },
    ],
  } : {
    labels: windowLabels,
    datasets: [
      {
        type: 'bar' as const,
        label: '잔고',
        data: windowData.map(d => d.balance),
        backgroundColor: 'rgba(16, 185, 129, 0.7)',
        borderRadius: 2,
        order: 2,
      },
      {
        type: 'bar' as const,
        label: '입금(회비)',
        data: windowData.map(d => d.deposit),
        backgroundColor: 'rgba(59, 130, 246, 0.7)',
        borderRadius: 2,
        order: 3,
      },
      {
        type: 'line' as const,
        label: '지출',
        data: windowData.map(d => d.withdrawal),
        borderColor: 'rgba(239, 68, 68, 0.9)',
        backgroundColor: 'rgba(239, 68, 68, 0.1)',
        borderWidth: 2,
        pointRadius: 1,
        fill: true,
        tension: 0.3,
        order: 1,
      },
    ],
  };

  const assetChartOptions: any = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: {
        position: 'bottom',
        labels: { font: { size: 10 }, usePointStyle: true, padding: 15 }
      },
      tooltip: {
        callbacks: {
          label: (ctx: any) => `${ctx.dataset.label}: ₩${ctx.parsed.y?.toLocaleString()}`
        }
      }
    },
    scales: {
      x: {
        ticks: {
          font: { size: 9 },
          maxRotation: 45,
          autoSkip: true,
          maxTicksLimit: viewMode === 'yearly' ? 10 : 12,
        },
        grid: { display: false }
      },
      y: {
        ticks: {
          font: { size: 9 },
          callback: (val: number) => val >= 1000000 ? `${(val / 1000000).toFixed(1)}M` : val >= 1000 ? `${(val / 1000).toFixed(0)}K` : val
        },
        grid: { color: 'rgba(0,0,0,0.05)' }
      }
    }
  };

  // Chart 2: Expense Timeline (2-year window)
  const expenseChartData = {
    labels: windowExpenseLabels,
    datasets: [
      {
        type: 'line' as const,
        label: '전체 지출',
        data: windowTotalExpenses,
        borderColor: 'rgba(239, 68, 68, 0.8)',
        backgroundColor: 'rgba(239, 68, 68, 0.1)',
        borderWidth: 2,
        pointRadius: 2,
        fill: true,
        tension: 0.3,
      },
      {
        type: 'bar' as const,
        label: '모임비(식비)',
        data: windowMeetingExpenses,
        backgroundColor: 'rgba(124, 58, 237, 0.6)',
        borderRadius: 2,
      },
    ],
  };

  // Chart 3: Meeting-wise expenses (Horizontal Bar)
  const meetingChartData = {
    labels: meetingExpenses.map(([label]) => label.length > 12 ? label.slice(0, 12) + '…' : label),
    datasets: [{
      label: '지출액',
      data: meetingExpenses.map(([, amount]) => amount),
      backgroundColor: meetingExpenses.map((_, i) =>
        `hsla(${260 - i * 15}, 70%, 60%, 0.8)`
      ),
      borderRadius: 6,
    }],
  };

  const meetingChartOptions: any = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          title: (ctx: any) => meetingExpenses[ctx[0]?.dataIndex]?.[0] || '',
          label: (ctx: any) => `₩${ctx.parsed.x?.toLocaleString()}`
        }
      }
    },
    scales: {
      x: {
        ticks: {
          font: { size: 9 },
          callback: (val: number) => val >= 1000000 ? `${(val / 1000000).toFixed(1)}M` : `${(val / 1000).toFixed(0)}K`
        },
        grid: { color: 'rgba(0,0,0,0.05)' }
      },
      y: {
        ticks: { font: { size: 10, weight: 'bold' as const } },
        grid: { display: false }
      }
    },
    onClick: (_: any, elements: any[]) => {
      if (elements.length > 0) {
        const idx = elements[0].index;
        const label = meetingExpenses[idx]?.[0];
        if (label) {
          setSelectedExpense(selectedExpense === label ? null : label);
        }
      }
    }
  };

  // Period label
  const periodLabel = windowLabels.length > 0
    ? `${windowLabels[0]} ~ ${windowLabels[windowLabels.length - 1]}`
    : '';

  return (
    <div className="p-4 space-y-5 pb-24 overflow-y-auto">

      {/* View Toggle + Navigation */}
      <div className="flex items-center justify-between gap-2">
        {/* View Mode Toggle */}
        <div className="flex bg-gray-100 p-0.5 rounded-lg">
          <button
            onClick={() => setViewMode('monthly')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${viewMode === 'monthly' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500'}`}
          >
            월별
          </button>
          <button
            onClick={() => setViewMode('yearly')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${viewMode === 'yearly' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500'}`}
          >
            연별
          </button>
        </div>

        {/* Scroll Navigation (only for monthly view) */}
        {viewMode === 'monthly' && (
          <div className="flex items-center gap-1">
            <button
              onClick={scrollLeft}
              disabled={!canScrollLeft}
              className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center disabled:opacity-30 transition-all active:scale-90"
            >
              <span className="material-icons-round text-sm text-gray-600">chevron_left</span>
            </button>
            <span className="text-[10px] text-gray-400 font-medium w-24 text-center">{periodLabel}</span>
            <button
              onClick={scrollRight}
              disabled={!canScrollRight}
              className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center disabled:opacity-30 transition-all active:scale-90"
            >
              <span className="material-icons-round text-sm text-gray-600">chevron_right</span>
            </button>
          </div>
        )}
      </div>

      {/* Chart 1: Asset Flow */}
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
        <div className="flex items-center gap-2 mb-3">
          <span className="material-icons-round text-blue-500 text-lg">bar_chart</span>
          <h3 className="text-sm font-bold text-gray-800">
            {viewMode === 'yearly' ? '연별 자산 흐름' : '자산 흐름'}
          </h3>
        </div>
        <div className="h-52">
          <Bar data={assetChartData as any} options={assetChartOptions} />
        </div>
      </div>

      {/* Chart 2: Expense Timeline (only for monthly view) */}
      {viewMode === 'monthly' && (
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
          <div className="flex items-center gap-2 mb-3">
            <span className="material-icons-round text-purple-500 text-lg">trending_down</span>
            <h3 className="text-sm font-bold text-gray-800">지출 추이</h3>
            <span className="text-[10px] text-gray-400">(모임비 vs 전체)</span>
          </div>
          <div className="h-44">
            <Bar data={expenseChartData as any} options={{
              responsive: true,
              maintainAspectRatio: false,
              interaction: { mode: 'index', intersect: false },
              plugins: {
                legend: { position: 'bottom', labels: { font: { size: 10 }, usePointStyle: true, padding: 15 } },
                tooltip: {
                  callbacks: {
                    label: (ctx: any) => `${ctx.dataset.label}: ₩${ctx.parsed.y?.toLocaleString()}`
                  }
                }
              },
              scales: {
                x: { ticks: { font: { size: 8 }, maxRotation: 45, autoSkip: true, maxTicksLimit: 12 }, grid: { display: false } },
                y: {
                  ticks: {
                    font: { size: 9 },
                    callback: (val: number) => val >= 1000000 ? `${(val / 1000000).toFixed(1)}M` : `${(val / 1000).toFixed(0)}K`
                  },
                  grid: { color: 'rgba(0,0,0,0.05)' }
                }
              }
            }} />
          </div>
        </div>
      )}

      {/* Chart 3: Meeting-wise Expenses */}
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="material-icons-round text-indigo-500 text-lg">receipt_long</span>
            <h3 className="text-sm font-bold text-gray-800">모임별 지출 명세</h3>
          </div>
          {/* Year filter */}
          <div className="flex gap-1 overflow-x-auto no-scrollbar">
            {availableYears.map(y => (
              <button
                key={y}
                onClick={() => { setExpenseYear(y); setSelectedExpense(null); }}
                className={`shrink-0 px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${expenseYear === y ? 'bg-indigo-100 text-indigo-700' : 'bg-gray-50 text-gray-400 hover:bg-gray-100'}`}
              >
                {y === 'all' ? '전체' : y.slice(2) + '년'}
              </button>
            ))}
          </div>
        </div>
        <p className="text-[10px] text-gray-400 mb-2">막대를 클릭하면 상세 내역을 확인할 수 있습니다</p>
        <div className="h-64">
          <Bar data={meetingChartData} options={meetingChartOptions} />
        </div>

        {/* Detail view when a bar is clicked */}
        {selectedExpense && (
          <div className="mt-4 border-t border-gray-100 pt-3">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-bold text-gray-700">📋 {selectedExpense} 상세</h4>
              <button
                onClick={() => setSelectedExpense(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                <span className="material-icons-round text-sm">close</span>
              </button>
            </div>
            <div className="space-y-1 max-h-40 overflow-y-auto">
              {expenseDetails.length > 0 ? expenseDetails.map((t, idx) => (
                <div key={idx} className="flex justify-between items-center py-1.5 px-2 bg-gray-50 rounded-lg text-xs">
                  <div>
                    <span className="text-gray-500">{t.date}</span>
                    <span className="ml-2 text-gray-700 font-medium">{t.content}</span>
                  </div>
                  <span className="text-red-500 font-bold">-₩{t.withdrawal.toLocaleString()}</span>
                </div>
              )) : (
                <p className="text-xs text-gray-400 text-center py-4">해당 카테고리의 상세 내역이 없습니다</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}