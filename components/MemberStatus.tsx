import React, { useState, useMemo } from 'react';
import { Transaction } from '../types';
import { calculateUnpaidStatus, MEMBERS_LIST } from '../services/analysisService';

interface Props {
  transactions: Transaction[];
}

export default function MemberStatus({ transactions }: Props) {
  const [selectedMember, setSelectedMember] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'status' | 'unpaid'>('status');

  const unpaidData = useMemo(() => calculateUnpaidStatus(transactions), [transactions]);
  const hasUnpaidMembers = unpaidData.length > 0;

  // Selected member history
  const historyData = useMemo(() => {
    if (!selectedMember) return null;
    return getMemberMonthlyHistory(transactions, selectedMember);
  }, [transactions, selectedMember]);

  const totalUnpaidForSelected = useMemo(() => {
    return unpaidData.find(u => u.name === selectedMember)?.shortage || 0;
  }, [unpaidData, selectedMember]);

  const memberStats = useMemo(() => {
    return MEMBERS_LIST.filter(n => n !== "기타(부인)").map(name => {
      const memberTx = transactions.filter(t => t.content === name && t.deposit > 0);
      const total = memberTx.reduce((acc, t) => acc + t.deposit, 0);
      const latestTx = memberTx.length > 0 ? memberTx[0] : null;
      const unpaidInfo = unpaidData.find(u => u.name === name);

      return { name, total, latestTx, unpaidInfo };
    }).sort((a, b) => b.total - a.total);
  }, [transactions, unpaidData]);

  const formatMoney = (n: number) => new Intl.NumberFormat('ko-KR').format(n);

  const getStatusColor = (status: MonthlyStatus['status']) => {
    switch (status) {
      case 'paid': return 'bg-blue-100 text-blue-600 border-blue-200';
      case 'over': return 'bg-purple-100 text-purple-600 border-purple-200';
      case 'partial': return 'bg-orange-100 text-orange-600 border-orange-200';
      case 'missed': return 'bg-white text-gray-300 border-gray-100';
      default: return 'bg-gray-50 text-gray-300 border-gray-100';
    }
  };

  const getStatusDotColor = (status: MonthlyStatus['status']) => {
    switch (status) {
      case 'paid': return 'bg-blue-500';
      case 'over': return 'bg-purple-500';
      case 'partial': return 'bg-orange-500';
      case 'missed': return 'bg-gray-300';
      default: return 'bg-gray-200';
    }
  };

  // Group history by year
  const historyByYear = useMemo(() => {
    if (!historyData) return {};
    const groups: Record<number, MonthlyStatus[]> = {};
    historyData.forEach(h => {
      if (!groups[h.year]) groups[h.year] = [];
      groups[h.year].push(h);
    });
    return groups;
  }, [historyData]);

  const years = Object.keys(historyByYear).map(Number).sort((a, b) => b - a);

  if (selectedMember) {
    return (
      <div className="flex flex-col h-full bg-gray-50 animate-fade-in-right pb-24 overflow-y-auto no-scrollbar">
        <header className="bg-white px-6 pt-6 pb-6 shadow-sm mb-4">
          <button onClick={() => setSelectedMember(null)} className="flex items-center gap-1 text-gray-400 mb-4 hover:text-gray-600">
            <span className="material-icons-round text-lg">arrow_back</span>
            <span className="text-sm font-bold">목록으로</span>
          </button>

          <div className="flex justify-between items-start">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-blue-50 rounded-full flex items-center justify-center text-blue-600 font-black text-xl shadow-inner border-2 border-white">
                {selectedMember[0]}
              </div>
              <div>
                <h2 className="text-2xl font-black text-gray-800">{selectedMember}</h2>
                <p className="text-xs text-gray-400 font-bold mt-0.5">터치하여 상세 보기</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-2xl font-black text-blue-600">₩{formatMoney(memberStats.find(s => s.name === selectedMember)?.total || 0)}</p>
            </div>
          </div>
        </header>

        <div className="px-5 space-y-6">
          {/* Summary Tooltips Legend */}
          <div className="flex justify-center gap-4 bg-white/50 backdrop-blur-sm p-3 rounded-2xl border border-white">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-blue-500"></span>
              <span className="text-[10px] font-bold text-gray-500">완납</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-purple-500"></span>
              <span className="text-[10px] font-bold text-gray-500">초과</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-orange-500"></span>
              <span className="text-[10px] font-bold text-gray-500">부분</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-gray-300"></span>
              <span className="text-[10px] font-bold text-gray-500">미납</span>
            </div>
          </div>

          {/* Unpaid Alert Card if any */}
          {totalUnpaidForSelected > 0 && (
            <div className="bg-white rounded-[28px] p-6 shadow-xl border border-red-50 relative overflow-hidden animate-bounce-subtle">
              <div className="absolute -right-4 -top-4 w-24 h-24 bg-red-50 rounded-full blur-2xl"></div>
              <p className="text-xs font-black text-gray-400 mb-4 uppercase tracking-wider">미납 상세 내역</p>
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-2xl font-black text-gray-800 mb-2">{selectedMember}</h3>
                  <span className="bg-red-50 text-red-500 text-[11px] font-black px-3 py-1 rounded-full border border-red-100">
                    {unpaidData.find(u => u.name === selectedMember)?.labels}
                  </span>
                </div>
                <div className="text-right">
                  <p className="text-3xl font-black text-red-500">₩{formatMoney(totalUnpaidForSelected)}</p>
                  <p className="text-[11px] font-bold text-gray-400 mt-1 uppercase">부족 금액</p>
                </div>
              </div>
            </div>
          )}

          {/* Yearly Grids */}
          <div className="space-y-8">
            {years.map(year => (
              <div key={year} className="space-y-3">
                <h3 className="text-base font-black text-gray-400 ml-1">{year}년</h3>
                <div className="grid grid-cols-4 gap-3">
                  {historyByYear[year].slice().reverse().map(item => (
                    <div
                      key={`${year}-${item.month}`}
                      className={`aspect-square rounded-2xl border-2 flex flex-col items-center justify-center transition-all ${getStatusColor(item.status)} shadow-sm active:scale-90`}
                    >
                      <span className="text-sm font-black">{item.month}월</span>
                      {item.amount > 0 && <span className="text-[8px] font-bold mt-0.5 opacity-60">₩{item.amount / 1000}k</span>}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="p-4 bg-gray-100/50 rounded-2xl text-[10px] text-gray-400 text-center leading-relaxed font-medium">
            * 미납금은 각 회원별 기준일로부터 현재까지의 총 납부액을 기준으로 계산됩니다.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-white animate-fade-in p-0 pb-24 overflow-y-auto no-scrollbar">
      <header className="px-6 pt-8 pb-4 sticky top-0 bg-white/80 backdrop-blur-md z-30">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-2">
            <span className="material-icons-round text-blue-600">people</span>
            <h1 className="text-xl font-black text-gray-900">멤버 현황</h1>
          </div>

          {/* Mode Toggle (Pill style like screenshot) */}
          <div className="flex bg-gray-100 rounded-full p-1.5 items-center">
            <button
              onClick={() => setViewMode('status')}
              className={`px-5 py-2 text-xs font-black rounded-full transition-all flex items-center gap-1.5 ${viewMode === 'status' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-400'}`}
            >
              <span className="material-icons-round text-sm">payments</span>
              납부현황
            </button>
            <button
              onClick={() => setViewMode('unpaid')}
              className={`px-5 py-2 text-xs font-black rounded-full transition-all flex items-center gap-1.5 ${viewMode === 'unpaid' ? 'bg-red-500 text-white shadow-md' : 'text-gray-400'}`}
            >
              <span className={`material-icons-round text-sm ${viewMode === 'unpaid' ? 'text-white' : 'text-gray-400'}`}>warning</span>
              미납금
              {hasUnpaidMembers && <span className={`w-2 h-2 rounded-full animate-pulse shadow-sm ${viewMode === 'unpaid' ? 'bg-white px-0' : 'bg-red-500 ml-1'}`}></span>}
            </button>
          </div>
        </div>
      </header>

      <div className="px-6 space-y-4">
        {viewMode === 'status' ? (
          <div className="grid grid-cols-1 gap-4 pb-4">
            {memberStats.map(stat => (
              <button
                key={stat.name}
                onClick={() => setSelectedMember(stat.name)}
                className="bg-white border border-gray-100 p-5 rounded-[24px] flex items-center justify-between shadow-sm hover:shadow-md active:scale-[0.98] transition-all group"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 font-black text-lg shadow-inner group-hover:scale-110 transition-transform">
                    {stat.name[0]}
                  </div>
                  <div className="text-left">
                    <h3 className="font-black text-gray-800">{stat.name}</h3>
                    <p className="text-[10px] text-gray-400 font-bold mt-0.5">최근 납부: {stat.latestTx?.date || '없음'}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-lg font-black text-gray-900">₩{formatMoney(stat.total)}</p>
                  {stat.unpaidInfo && (
                    <span className="text-[9px] bg-red-50 text-red-500 px-1.5 py-0.5 rounded-full font-black border border-red-100">미납중</span>
                  )}
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-4 animate-fade-in">
            <h2 className="text-xs font-black text-gray-400 uppercase tracking-widest ml-1 mb-4">미납 상세 내역</h2>
            {unpaidData.length === 0 ? (
              <div className="py-20 text-center bg-gray-50 rounded-[32px] border-2 border-dashed border-gray-200">
                <span className="material-icons-round text-6xl text-green-300 mb-4">sentiment_very_satisfied</span>
                <p className="text-gray-900 font-black text-xl">미납 내역 없음!</p>
                <p className="text-gray-400 text-sm font-bold mt-2">모든 멤버가 성실히 납부했습니다.</p>
              </div>
            ) : (
              unpaidData.map(item => (
                <button
                  key={item.name}
                  onClick={() => setSelectedMember(item.name)}
                  className="w-full bg-white border border-red-100 p-6 rounded-[28px] flex items-center justify-between shadow-lg shadow-red-500/5 active:scale-95 transition-all relative overflow-hidden group"
                >
                  <div className="absolute top-0 right-0 w-16 h-16 bg-red-500/5 rounded-full -mr-8 -mt-8"></div>
                  <div className="text-left flex-1">
                    <h3 className="text-xl font-black text-gray-800 mb-2 group-hover:text-red-600 transition-colors">{item.name}</h3>
                    <span className="bg-red-50 text-red-500 text-[10px] font-black px-3 py-1 rounded-full border border-red-100">
                      {item.labels}
                    </span>
                  </div>
                  <div className="text-right pl-4">
                    <p className="text-2xl font-black text-red-500 tracking-tight">₩{formatMoney(item.shortage)}</p>
                    <p className="text-[10px] font-bold text-gray-400 mt-1">부족 금액</p>
                  </div>
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}