import React, { useState, useMemo } from 'react';
import { Transaction } from '../types';
import { Doughnut, Bar } from 'react-chartjs-2';
import { getExpenseData, getExpenseDetails, getYearlyData } from '../services/analysisService';
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  PointElement,
  LineElement,
  LineController
} from 'chart.js';

// Chart.js 등록
ChartJS.register(
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  LineController
);

interface Props {
  transactions: Transaction[];
}

export default function Statistics({ transactions }: Props) {
  const currentYear = new Date().getFullYear().toString();
  const [filterYear, setFilterYear] = useState<string>(currentYear);
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);

  // 0. Data Guard
  if (!transactions || transactions.length === 0) {
    return (
      <div className="flex flex-col h-full bg-[#f5f7fa] items-center justify-center p-10 text-center animate-fade-in">
        <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mb-4 text-gray-300">
          <span className="material-icons-round text-5xl">analytics</span>
        </div>
        <h2 className="text-xl font-extrabold text-gray-800 mb-2">데이터가 없습니다</h2>
        <p className="text-sm text-gray-400">아직 등록된 거래 내역이 없어<br />통계를 분석할 수 없습니다.</p>
      </div>
    );
  }

  const years = useMemo(() => {
    const s = new Set(transactions.map(t => '20' + t.date.split('.')[0]));
    const list = Array.from(s).sort().reverse();
    return list.length > 0 ? list : [currentYear];
  }, [transactions, currentYear]);

  // Ensure filterYear is valid
  useMemo(() => {
    if (filterYear !== 'all' && !years.includes(filterYear)) {
      setFilterYear(years[0] || 'all');
    }
  }, [years, filterYear]);

  // 1. Expense Breakdown (Doughnut)
  const expenseData = getExpenseData(transactions, filterYear);
  const totalExpense = Object.values(expenseData).reduce((a, b) => a + b, 0);

  const doughnutData = {
    labels: Object.keys(expenseData),
    datasets: [
      {
        data: Object.values(expenseData),
        backgroundColor: ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#6366f1'],
        borderWidth: 0,
        hoverOffset: 4,
      },
    ],
  };

  const doughnutOptions = {
    cutout: '70%',
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (item: any) => ` ${item.label}: ₩${new Intl.NumberFormat('ko-KR').format(item.raw)}`
        }
      }
    },
    onClick: (_: any, elements: any[]) => {
      if (elements.length > 0) {
        const index = elements[0].index;
        const category = doughnutData.labels[index];
        setExpandedCategory(expandedCategory === category ? null : category);
      }
    }
  };

  // 2. Yearly Trend (Bar/Line)
  const yearlyTrend = getYearlyData(transactions, filterYear);
  const barData = {
    labels: Array.from({ length: 12 }, (_, i) => `${i + 1}월`),
    datasets: [
      {
        label: '입금(회비)',
        data: yearlyTrend.map(d => d.deposit),
        backgroundColor: '#3b82f6',
        borderRadius: 4,
        barThickness: 10,
        order: 2
      },
      {
        type: 'line' as const,
        label: '지출',
        data: yearlyTrend.map(d => d.withdrawal),
        borderColor: '#ef4444',
        borderWidth: 2,
        pointBackgroundColor: '#ef4444',
        tension: 0.3,
        order: 1
      }
    ],
  };

  const barOptions: any = {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      x: {
        grid: { display: false },
        ticks: { font: { size: 10 }, color: '#9ca3af' }
      },
      y: {
        display: false,
        grid: { display: false }
      }
    },
    plugins: {
      legend: {
        position: 'bottom' as const,
        labels: { font: { size: 10, family: 'sans-serif', weight: 'bold' }, usePointStyle: true, boxWidth: 6, color: '#4b5563' }
      }
    }
  };

  const detailedExpenses = expandedCategory ? getExpenseDetails(transactions, filterYear, expandedCategory) : [];
  const topCategoryEntry = Object.entries(expenseData).sort((a, b) => b[1] - a[1])[0];
  const topCategoryName = topCategoryEntry && topCategoryEntry[1] > 0 ? topCategoryEntry[0] : '-';

  return (
    <div className="flex flex-col h-full bg-[#f5f7fa] animate-fade-in p-5 overflow-y-auto no-scrollbar pb-24">

      {/* Header */}
      <div className="mb-4">
        <h2 className="text-xl font-extrabold text-gray-800 tracking-tight">자산 분석</h2>
      </div>

      {/* Year Filter - Prominent Button Group */}
      <div className="mb-6">
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {years.map(y => (
            <button
              key={y}
              onClick={() => setFilterYear(y)}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-all whitespace-nowrap flex-shrink-0 ${
                filterYear === y
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/30'
                  : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              {y}년
            </button>
          ))}
          <button
            onClick={() => setFilterYear('all')}
            className={`px-4 py-2 rounded-xl text-sm font-bold transition-all whitespace-nowrap flex-shrink-0 ${
              filterYear === 'all'
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/30'
                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            전체
          </button>
        </div>
      </div>

      {/* 1. Total Expense Summary Card */}
      <div className="bg-white rounded-3xl p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)] mb-4 relative overflow-hidden">
        <div className="flex justify-between items-start relative z-10 mb-4">
          <div>
            <p className="text-[10px] text-gray-400 font-bold mb-1 uppercase tracking-wider">총 지출액</p>
            <p className="text-2xl font-extrabold text-gray-800 tracking-tight">
              ₩{new Intl.NumberFormat('ko-KR').format(totalExpense)}
            </p>
          </div>
          <div className="w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center text-red-500 shadow-inner">
            <span className="material-icons-round text-xl">trending_down</span>
          </div>
        </div>

        {/* Doughnut Chart */}
        <div className="flex items-center justify-center relative mb-4 h-48 w-full">
          {totalExpense > 0 ? (
            <div className="w-40 h-40 relative z-10">
              <Doughnut data={doughnutData} options={doughnutOptions} />
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-[10px] text-gray-400 font-bold">최다 지출</span>
                <span className="text-sm font-extrabold text-gray-800">{topCategoryName}</span>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center text-gray-300">
              <span className="material-icons-round text-5xl mb-2">donut_large</span>
              <p className="text-xs font-bold">지출 내역 없음</p>
            </div>
          )}
        </div>

        {/* Legend Grid */}
        <div className="grid grid-cols-2 gap-2">
          {Object.entries(expenseData).map(([key, value], idx) => (
            <div
              key={key}
              onClick={() => value > 0 && setExpandedCategory(expandedCategory === key ? null : key)}
              className={`flex items-center justify-between p-2.5 rounded-xl cursor-pointer transition-all border ${expandedCategory === key ? 'bg-blue-50 border-blue-100 shadow-sm' : 'bg-gray-50 border-transparent hover:bg-gray-100'}`}
            >
              <div className="flex items-center gap-2 overflow-hidden">
                <div className={`w-2 h-2 rounded-full shrink-0`} style={{ backgroundColor: doughnutData.datasets[0].backgroundColor[idx] || '#ccc' }}></div>
                <span className="text-[10px] text-gray-600 font-bold truncate">{key}</span>
              </div>
              <span className="text-[10px] text-gray-500 font-mono font-medium">
                {totalExpense > 0 ? ((value / totalExpense) * 100).toFixed(0) : 0}%
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Detailed Breakdown (Expandable) */}
      {expandedCategory && (
        <div className="bg-white rounded-3xl p-5 shadow-[0_4px_20px_rgba(0,0,0,0.03)] mb-4 animate-fade-in-down border border-blue-100 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full bg-blue-500/50"></div>
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-gray-50 pl-2">
            <h3 className="font-bold text-gray-800 text-sm flex items-center gap-2">
              {expandedCategory} 상세
            </h3>
            <button onClick={() => setExpandedCategory(null)} className="text-gray-300 hover:text-gray-600 transition-colors">
              <span className="material-icons-round text-lg">close</span>
            </button>
          </div>

          <div className="space-y-2 max-h-52 overflow-y-auto custom-scrollbar pr-1 pl-2">
            {detailedExpenses.length > 0 ? detailedExpenses.map(tx => (
              <div key={tx.id} className="flex justify-between items-center py-2 border-b border-gray-50 last:border-0 hover:bg-gray-50 px-2 rounded-lg transition-colors">
                <div className="min-w-0 mr-2">
                  <p className="text-xs font-bold text-gray-700 truncate">{tx.content}</p>
                  <p className="text-[10px] text-gray-400 font-mono mt-0.5">{tx.date}</p>
                </div>
                <p className="text-xs font-bold text-red-500 whitespace-nowrap">-₩{new Intl.NumberFormat('ko-KR').format(tx.withdrawal)}</p>
              </div>
            )) : (
              <p className="text-center text-xs text-gray-400 py-4">해당 카테고리의 지출 내역이 없습니다.</p>
            )}
          </div>
        </div>
      )}

      {/* 3. Yearly Trend Chart */}
      <div className="bg-white rounded-3xl p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)] pb-2">
        <h3 className="font-bold text-gray-800 mb-6 flex items-center gap-2 text-sm">
          <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-blue-500">
            <span className="material-icons-round text-lg">stacked_bar_chart</span>
          </div>
          월별 자산 흐름
        </h3>
        <div className="h-44 w-full">
          <Bar data={barData as any} options={barOptions} />
        </div>
      </div>

    </div>
  );
}