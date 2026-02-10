import React, { useState, useMemo } from 'react';
import { Transaction } from '../types';
import { getYearlyData, getExpenseData, getExpenseDetails } from '../services/analysisService';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement);

interface Props {
  transactions: Transaction[];
}

export default function Statistics({ transactions }: Props) {
  const [activeTab, setActiveTab] = useState<'yearly' | 'expense'>('yearly');
  const [selectedYear, setSelectedYear] = useState('all');
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);

  const yearlyData = useMemo(() => getYearlyData(transactions, selectedYear), [transactions, selectedYear]);
  const expenseData = useMemo(() => getExpenseData(transactions, selectedYear), [transactions, selectedYear]);

  const barData = {
    labels: Array.from({ length: 12 }, (_, i) => `${i + 1}월`),
    datasets: [
      {
        label: '입금',
        data: yearlyData.map(d => d.deposit),
        backgroundColor: 'rgba(74, 222, 128, 0.7)', // green-400
        borderRadius: 3,
      },
      {
        label: '지출',
        data: yearlyData.map(d => d.withdrawal),
        backgroundColor: 'rgba(248, 113, 113, 0.7)', // red-400
        borderRadius: 3,
      },
    ],
  };

  const totalExpense = Object.values(expenseData).reduce((a, b) => a + b, 0);

  const doughnutData = {
    labels: Object.keys(expenseData),
    datasets: [
      {
        data: Object.values(expenseData),
        backgroundColor: [
          'rgba(248, 113, 113, 0.8)', // red (Meeting)
          'rgba(250, 204, 21, 0.8)',  // yellow (Event)
          'rgba(56, 189, 248, 0.8)',  // blue (Lodging)
          'rgba(52, 211, 153, 0.8)',  // green (Other)
        ],
        borderWidth: 0,
        hoverOffset: 4
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom' as const, labels: { color: 'white', font: { size: 10 }, boxWidth: 10 } },
      title: { display: false },
    },
    scales: {
      x: { ticks: { color: 'rgba(255,255,255,0.7)', font: { size: 9 } }, grid: { color: 'rgba(255,255,255,0.05)' } },
      y: { ticks: { color: 'rgba(255,255,255,0.7)', font: { size: 9 } }, grid: { color: 'rgba(255,255,255,0.05)' } },
    },
  };

  // Helper to render Year Buttons
  const renderYearSelector = () => (
    <div className="flex gap-1.5 justify-center mb-3">
      {['2023', '2024', '2025', '2026', 'all'].map(year => (
        <button
          key={year}
          onClick={() => { setSelectedYear(year); setExpandedCategory(null); }}
          className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-colors ${
            selectedYear === year 
              ? 'bg-white text-bg-dark border-white' 
              : 'bg-transparent text-white/40 border-white/10'
          }`}
        >
          {year === 'all' ? '전체' : year}
        </button>
      ))}
    </div>
  );

  return (
    <div className="flex flex-col min-h-full bg-bg-dark animate-fade-in p-4 pb-24">
      {/* Sub-header Tabs */}
      <div className="flex bg-surface-dark p-0.5 rounded-lg mt-1 mb-4 border border-white/5">
          <button 
            onClick={() => setActiveTab('yearly')}
            className={`flex-1 py-1.5 text-[11px] font-bold rounded-md transition-all ${activeTab === 'yearly' ? 'bg-primary text-white shadow-lg' : 'text-white/40'}`}
          >
            년별 흐름
          </button>
          <button 
            onClick={() => setActiveTab('expense')}
            className={`flex-1 py-1.5 text-[11px] font-bold rounded-md transition-all ${activeTab === 'expense' ? 'bg-primary text-white shadow-lg' : 'text-white/40'}`}
          >
            지출 분석
          </button>
      </div>

      {activeTab === 'yearly' && (
        <div className="space-y-3">
          {renderYearSelector()}
          
          <div className="bg-surface-dark border border-white/5 rounded-2xl p-3 h-56 shadow-xl">
            <Bar data={barData} options={chartOptions} />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
             <div className="bg-surface-dark border border-white/5 rounded-xl p-3 text-center">
                <p className="text-[10px] text-white/40 mb-0.5">총 입금</p>
                <p className="text-base font-bold text-green-400">
                  +{new Intl.NumberFormat('ko-KR').format(yearlyData.reduce((acc, curr) => acc + curr.deposit, 0))}
                </p>
             </div>
             <div className="bg-surface-dark border border-white/5 rounded-xl p-3 text-center">
                <p className="text-[10px] text-white/40 mb-0.5">총 지출</p>
                <p className="text-base font-bold text-red-400">
                  -{new Intl.NumberFormat('ko-KR').format(yearlyData.reduce((acc, curr) => acc + curr.withdrawal, 0))}
                </p>
             </div>
          </div>
        </div>
      )}

      {activeTab === 'expense' && (
        <div className="space-y-4">
          {renderYearSelector()}

          <div className="bg-surface-dark border border-white/5 rounded-2xl p-4 h-60 shadow-xl relative flex items-center justify-center">
             <Doughnut 
               data={doughnutData} 
               options={{
                 responsive: true,
                 maintainAspectRatio: false,
                 cutout: '70%',
                 plugins: {
                   legend: { display: false }
                 }
               }} 
             />
             <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none pb-1">
                <span className="text-white/30 text-[9px] mb-0.5">
                  {selectedYear === 'all' ? '전체 지출' : `${selectedYear}년 지출`}
                </span>
                <span className="text-lg font-bold text-white">
                  {new Intl.NumberFormat('ko-KR').format(totalExpense)}
                </span>
             </div>
          </div>

          {/* Custom Legend & Detail List */}
          <div className="space-y-2">
            <p className="text-[10px] text-white/40 text-center mb-1">항목을 터치하여 상세 내역을 확인하세요.</p>
            {Object.entries(expenseData).sort((a,b) => b[1] - a[1]).map(([cat, amount], idx) => {
              const percentage = totalExpense > 0 ? ((amount / totalExpense) * 100).toFixed(1) : '0';
              const colors = ['bg-red-400', 'bg-yellow-400', 'bg-sky-400', 'bg-emerald-400'];
              const isExpanded = expandedCategory === cat;
              
              const details = isExpanded ? getExpenseDetails(transactions, selectedYear, cat) : [];
              const groupedDetails = details.reduce((acc, tx) => {
                const month = tx.date.substring(0, 5); 
                if (!acc[month]) acc[month] = [];
                acc[month].push(tx);
                return acc;
              }, {} as Record<string, Transaction[]>);

              return (
                <div key={cat} className={`rounded-xl border transition-all overflow-hidden ${isExpanded ? 'bg-surface-dark border-white/20' : 'bg-surface-dark border-white/5 hover:bg-white/5'}`}>
                   <div 
                      className="flex items-center justify-between p-2.5 cursor-pointer"
                      onClick={() => setExpandedCategory(isExpanded ? null : cat)}
                   >
                      <div className="flex items-center gap-2.5">
                          <div className={`w-2.5 h-2.5 rounded-full ${colors[idx % colors.length]} shadow-[0_0_8px_rgba(0,0,0,0.5)]`}></div>
                          <span className="text-[13px] font-bold text-white">{cat}</span>
                      </div>
                      <div className="text-right flex items-center gap-2">
                          <div>
                            <p className="text-[13px] font-bold text-white">
                              {new Intl.NumberFormat('ko-KR').format(amount)}원
                            </p>
                            <p className="text-[9px] text-white/40">{percentage}%</p>
                          </div>
                          <span className={`material-icons-round text-white/20 transition-transform duration-300 text-sm ${isExpanded ? 'rotate-180' : ''}`}>expand_more</span>
                      </div>
                   </div>

                   <div className={`transition-all duration-300 ease-in-out overflow-hidden ${isExpanded ? 'max-h-[500px] opacity-100' : 'max-h-0 opacity-0'}`}>
                     <div className="bg-black/20 border-t border-white/5 p-2.5">
                       {details.length === 0 ? (
                         <p className="text-center text-[10px] text-white/30 py-3">상세 내역이 없습니다.</p>
                       ) : (
                         <div className="space-y-3 max-h-56 overflow-y-auto custom-scrollbar pr-1">
                           {Object.keys(groupedDetails).sort().reverse().map(month => (
                             <div key={month}>
                               <h4 className="text-[9px] font-bold text-primary-300 mb-1 ml-0.5">{month}</h4>
                               <div className="space-y-1">
                                 {groupedDetails[month].map(tx => (
                                   <div key={tx.id} className="flex justify-between items-center p-2 bg-white/5 rounded-md border border-white/5">
                                      <div className="min-w-0 flex-1 mr-2">
                                         <div className="flex items-center gap-2">
                                           <span className="text-white/80 font-bold text-[11px] truncate">{tx.rawContent || tx.content}</span>
                                           <span className="text-[9px] text-white/30">{tx.date.split('.')[2]}일</span>
                                         </div>
                                         {tx.memo && <p className="text-[9px] text-white/50 truncate mt-0.5">{tx.memo}</p>}
                                      </div>
                                      <span className="text-red-400 font-bold text-[11px] whitespace-nowrap">
                                        -{new Intl.NumberFormat('ko-KR').format(tx.withdrawal)}
                                      </span>
                                   </div>
                                 ))}
                               </div>
                             </div>
                           ))}
                         </div>
                       )}
                     </div>
                   </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}