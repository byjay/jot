import React, { useState, useMemo } from 'react';
import { Transaction } from '../types';
import { calculateUnpaidStatus, MEMBERS_LIST } from '../services/analysisService';

interface Props {
  transactions: Transaction[];
}

export default function MemberStatus({ transactions }: Props) {
  const [selectedMember, setSelectedMember] = useState<string | null>(null);
  // Default to showing status, but we will show unpaid summary at the top
  const [viewMode, setViewMode] = useState<'status' | 'unpaid'>('status');

  const unpaidData = useMemo(() => calculateUnpaidStatus(transactions), [transactions]);
  const hasUnpaidMembers = unpaidData.length > 0;

  // 통계 계산
  const memberStats = MEMBERS_LIST.map(name => {
    const memberTx = transactions.filter(t => t.content === name && t.deposit > 0);
    const total = memberTx.reduce((acc, t) => acc + t.deposit, 0);
    const count = memberTx.length;
    const latestTx = memberTx.length > 0 ? memberTx[0] : null; 

    return { name, total, count, latestTx, history: memberTx };
  }).sort((a, b) => b.total - a.total);

  const totalPool = memberStats.reduce((acc, curr) => acc + curr.total, 0);
  const formatMoney = (n: number) => new Intl.NumberFormat('ko-KR').format(n);

  return (
    <div className="flex flex-col h-full bg-bg-dark animate-fade-in p-0 pb-24">
       <header className="px-6 pt-8 pb-4">
         <div className="flex justify-between items-center mb-4">
            <h1 className="text-2xl font-bold">멤버 현황</h1>
            {/* View Toggle */}
            <div className="flex bg-surface-dark rounded-lg p-1 border border-white/10">
               <button 
                 onClick={() => setViewMode('status')}
                 className={`px-4 py-1.5 text-xs font-bold rounded transition-all flex items-center gap-1 ${viewMode === 'status' ? 'bg-primary text-white shadow-md' : 'text-white/40'}`}
               >
                 <span className="material-icons-round text-[14px]">savings</span>
                 납부현황
               </button>
               <button 
                 onClick={() => setViewMode('unpaid')}
                 className={`px-4 py-1.5 text-xs font-bold rounded transition-all flex items-center gap-1 ${viewMode === 'unpaid' ? 'bg-red-500 text-white shadow-md' : 'text-white/40'}`}
               >
                 <span className="material-icons-round text-[14px]">warning</span>
                 미납금
                 {hasUnpaidMembers && <span className="w-1.5 h-1.5 bg-white rounded-full ml-0.5 animate-pulse"></span>}
               </button>
            </div>
         </div>
         
         {viewMode === 'status' && (
           <div className="flex items-center justify-between p-5 bg-gradient-to-br from-primary/20 to-surface-dark border border-primary/20 rounded-2xl shadow-lg relative overflow-hidden">
              <div className="absolute right-0 top-0 w-24 h-24 bg-primary/10 blur-2xl rounded-full -mr-10 -mt-10 pointer-events-none"></div>
              <div className="relative z-10">
                <p className="text-xs text-primary-300 font-medium mb-1">총 납입금</p>
                <p className="text-3xl font-extrabold text-white tracking-tight">₩{formatMoney(totalPool)}</p>
              </div>
              <div className="w-12 h-12 bg-black/20 rounded-full flex items-center justify-center text-white/80 backdrop-blur-sm z-10">
                <span className="material-icons-round">groups</span>
              </div>
           </div>
         )}
         
         {/* Unpaid Warning Banner (Visible in Status Mode if there are unpaid members) */}
         {viewMode === 'status' && hasUnpaidMembers && (
           <button 
             onClick={() => setViewMode('unpaid')}
             className="w-full mt-4 bg-red-500/10 border border-red-500/20 rounded-xl p-3 flex items-center justify-between group active:bg-red-500/20 transition-colors"
           >
             <div className="flex items-center gap-2">
               <span className="material-icons-round text-red-400">priority_high</span>
               <span className="text-sm text-red-200 font-bold">미납 내역이 있습니다 ({unpaidData.length}명)</span>
             </div>
             <span className="material-icons-round text-white/20 group-hover:text-white/60">arrow_forward_ios</span>
           </button>
         )}
       </header>

       {/* 미납 현황 뷰 */}
       {viewMode === 'unpaid' && (
         <div className="px-4 space-y-3 animate-fade-in-right">
            <h2 className="text-sm text-white/40 font-bold mb-2 ml-1 uppercase tracking-wider">미납 상세 내역</h2>
            {unpaidData.length === 0 ? (
              <div className="text-center py-12 bg-surface-dark rounded-2xl border border-white/5">
                <span className="material-icons-round text-5xl text-green-400 mb-2 opacity-80">check_circle</span>
                <p className="text-white font-bold text-lg">완벽합니다!</p>
                <p className="text-white/40 text-xs mt-1">모든 회원이 회비를 완납했습니다.</p>
              </div>
            ) : (
              unpaidData.map(item => (
                <div key={item.name} className="bg-gradient-to-r from-red-900/40 to-surface-dark border border-red-500/30 rounded-xl p-4 flex items-center justify-between shadow-lg">
                   <div className="flex-1">
                      <h3 className="font-bold text-white text-lg flex items-center gap-2">
                        {item.name}
                      </h3>
                      <p className="text-xs text-red-300 mt-1 font-bold bg-red-500/20 inline-block px-2 py-0.5 rounded">
                        {item.labels}
                      </p>
                      <p className="text-[10px] text-white/40 mt-1">미납되었습니다.</p>
                   </div>
                   <div className="text-right pl-4 border-l border-white/5">
                      <p className="text-red-400 font-extrabold text-xl">₩{formatMoney(item.shortage)}</p>
                      <p className="text-[10px] text-white/30">부족 금액</p>
                   </div>
                </div>
              ))
            )}
            <div className="text-[10px] text-white/20 text-center mt-6 px-4 leading-relaxed">
               * 미납금은 2023년 1월부터 현재까지의 총 납부액을 기준으로 계산됩니다.<br/>
               (곽상태 2만원, 그 외 3만원 / 월)
            </div>
         </div>
       )}

       {/* 납부 현황 뷰 */}
       {viewMode === 'status' && (
         <div className="px-4 space-y-3">
           {memberStats.map((stat) => {
             const isExpanded = selectedMember === stat.name;
             const hasHistory = stat.count > 0;

             return (
               <div key={stat.name} className={`rounded-xl overflow-hidden transition-all duration-300 border ${isExpanded ? 'bg-surface-dark border-primary/50 ring-1 ring-primary/20' : 'bg-surface-dark border-white/5 hover:border-white/10'}`}>
                  {/* 요약 행 */}
                  <div 
                    onClick={() => setSelectedMember(isExpanded ? null : stat.name)}
                    className="flex items-center justify-between p-4 cursor-pointer active:bg-white/5"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm shadow-inner
                        ${stat.total > 0 ? 'bg-gradient-to-br from-white/10 to-transparent text-white' : 'bg-white/5 text-white/20'}`}>
                        {stat.name[0]}
                      </div>
                      <div>
                        <h3 className={`font-bold text-sm ${stat.total > 0 ? 'text-white' : 'text-white/40'}`}>{stat.name}</h3>
                        <p className="text-[10px] text-white/40 mt-0.5 flex items-center gap-1">
                          {hasHistory ? (
                            <>
                              <span className="material-icons-round text-[10px] text-green-400">check_circle</span>
                              최근: {stat.latestTx?.date}
                            </>
                          ) : (
                            <>
                               <span className="material-icons-round text-[10px] text-white/20">history</span>
                               납부 내역 없음
                            </>
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`font-bold text-base ${stat.total > 0 ? 'text-primary-300' : 'text-white/20'}`}>
                        ₩{formatMoney(stat.total)}
                      </p>
                      {hasHistory && (
                        <span className="text-[10px] bg-white/10 px-1.5 py-0.5 rounded text-white/60">
                          {stat.count}회
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 상세 내역 (Expandable) */}
                  {isExpanded && (
                    <div className="bg-black/20 border-t border-white/5 p-2">
                      {hasHistory ? (
                        <div className="space-y-1 max-h-48 overflow-y-auto no-scrollbar">
                           <div className="grid grid-cols-3 text-[10px] text-white/30 px-3 py-1 font-medium border-b border-white/5 mb-1">
                              <span>날짜</span>
                              <span>내용</span>
                              <span className="text-right">금액</span>
                           </div>
                          {stat.history.map(tx => (
                            <div key={tx.id} className="grid grid-cols-3 text-xs py-2 px-3 hover:bg-white/5 rounded items-center">
                               <span className="text-white/60 font-mono text-[11px]">{tx.date}</span>
                               <span className="text-white/40 truncate pr-2 text-[10px]">({tx.rawContent})</span>
                               <span className="text-white font-bold text-right">+{formatMoney(tx.deposit)}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="py-4 text-center">
                          <p className="text-xs text-white/30">납부 내역이 존재하지 않습니다.</p>
                        </div>
                      )}
                    </div>
                  )}
               </div>
             );
           })}
         </div>
       )}
    </div>
  );
}