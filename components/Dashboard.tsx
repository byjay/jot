import React, { useState, useMemo, useEffect } from 'react';
import { Transaction } from '../types';
import { calculateUnpaidStatus, getMemberMonthlyHistory, MEMBERS_LIST } from '../services/analysisService';

interface DashboardProps {
  transactions: Transaction[];
  totalBalance: number;
  currentUser?: string | null;
  onEditTransaction?: (tx: Transaction) => void;
}

export default function Dashboard({ transactions, totalBalance, currentUser, onEditTransaction }: DashboardProps) {
  const [mainView, setMainView] = useState<'ledger' | 'members'>('ledger');
  
  // ================== LEDGER LOGIC ==================
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [filterType, setFilterType] = useState<'all' | 'deposit' | 'withdrawal'>('all');
  const [filterYear, setFilterYear] = useState<string>('all');
  const [filterMonth, setFilterMonth] = useState<string>('all');
  const [filterContent, setFilterContent] = useState<string>('all');

  // Edit State
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  useEffect(() => {
    if (currentUser && filterContent === 'all') {
      setFilterContent(currentUser);
    }
  }, [currentUser]);

  const handleShowAll = () => {
    setFilterContent('all');
    setFilterYear('all');
    setFilterMonth('all');
    setFilterType('all');
  };

  const formatMoney = (amount: number) => new Intl.NumberFormat('ko-KR').format(amount);

  const years = useMemo(() => {
    const s = new Set(transactions.map(t => '20' + t.date.split('.')[0]));
    return Array.from(s).sort().reverse();
  }, [transactions]);

  const contents = useMemo(() => {
    const s = new Set(transactions.map(t => t.content));
    return Array.from(s).sort();
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter(t => {
      const year = '20' + t.date.split('.')[0];
      const month = t.date.split('.')[1];
      const typeMatch = filterType === 'all' ? true : filterType === 'deposit' ? t.deposit > 0 : t.withdrawal > 0;
      const yearMatch = filterYear === 'all' || year === filterYear;
      const monthMatch = filterMonth === 'all' || month === filterMonth;
      const contentMatch = filterContent === 'all' || t.content === filterContent;
      return typeMatch && yearMatch && monthMatch && contentMatch;
    });
  }, [transactions, filterType, filterYear, filterMonth, filterContent]);

  const groupedTransactions = useMemo(() => {
    const groups: { [key: string]: Transaction[] } = {};
    filteredTransactions.forEach(t => {
      const dateParts = t.date.split('.');
      const monthKey = `20${dateParts[0]}.${dateParts[1]}`; 
      if (!groups[monthKey]) groups[monthKey] = [];
      groups[monthKey].push(t);
    });
    return Object.entries(groups).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredTransactions]);

  const filteredSummary = useMemo(() => {
    return filteredTransactions.reduce((acc, t) => ({
      deposit: acc.deposit + t.deposit,
      withdrawal: acc.withdrawal + t.withdrawal
    }), { deposit: 0, withdrawal: 0 });
  }, [filteredTransactions]);

  const isFiltered = filterType !== 'all' || filterYear !== 'all' || filterMonth !== 'all' || filterContent !== 'all';

  // ================== MEMBER STATUS LOGIC ==================
  const [memberViewMode, setMemberViewMode] = useState<'status' | 'unpaid'>('status');
  const [selectedMember, setSelectedMember] = useState<string | null>(null);

  // Filter unpaid data: Admin sees all, User sees only their own
  const unpaidData = useMemo(() => {
    const allUnpaid = calculateUnpaidStatus(transactions);
    if (currentUser === '김봉정') {
      return allUnpaid;
    }
    return allUnpaid.filter(u => u.name === currentUser);
  }, [transactions, currentUser]);

  const hasUnpaidMembers = unpaidData.length > 0;

  const memberStats = useMemo(() => {
    return MEMBERS_LIST.map(name => {
      const memberTx = transactions.filter(t => t.content === name && t.deposit > 0);
      const total = memberTx.reduce((acc, t) => acc + t.deposit, 0);
      return { name, total };
    }).sort((a, b) => b.total - a.total);
  }, [transactions]);

  const totalPool = useMemo(() => memberStats.reduce((acc, curr) => acc + curr.total, 0), [memberStats]);

  const handleSaveEdit = () => {
    if (editingTx && onEditTransaction) {
      onEditTransaction(editingTx);
      setEditingTx(null);
    }
  };

  return (
    <div className="flex flex-col h-full bg-bg-dark animate-fade-in">
      
      {/* Top Navigation Switch - Compact */}
      <div className="pt-2 px-4 pb-1">
          <div className="flex bg-surface-dark p-0.5 rounded-lg border border-white/10 relative">
              <button 
                 onClick={() => setMainView('ledger')}
                 className={`flex-1 py-2 text-xs font-bold rounded-md transition-all z-10 ${mainView === 'ledger' ? 'text-white' : 'text-white/40'}`}
              >
                 거래 내역
              </button>
              <button 
                 onClick={() => setMainView('members')}
                 className={`flex-1 py-2 text-xs font-bold rounded-md transition-all z-10 ${mainView === 'members' ? 'text-white' : 'text-white/40'}`}
              >
                 멤버 현황
              </button>
              <div className={`absolute top-0.5 bottom-0.5 w-[calc(50%-2px)] bg-primary rounded-md shadow-lg transition-all duration-300 ease-in-out ${mainView === 'ledger' ? 'left-0.5' : 'left-[calc(50%+2px)]'}`}></div>
          </div>
      </div>

      {/* ======================= LEDGER VIEW ======================= */}
      {mainView === 'ledger' && (
        <>
          <div className="bg-surface-dark/95 backdrop-blur sticky top-0 z-20 px-4 py-2 border-b border-white/10 shadow-lg transition-all">
            <div className="flex justify-between items-center mb-0.5">
              <span className="text-white/60 text-[10px] font-medium tracking-wider uppercase">Current Balance</span>
              {isFiltered && (
                 <button onClick={handleShowAll} className="text-[10px] bg-primary text-white px-2 py-0.5 rounded-full font-bold shadow-lg shadow-primary/30 animate-pulse">
                   전체 보기
                 </button>
              )}
            </div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-2xl font-extrabold text-white tracking-tight">₩{formatMoney(totalBalance)}</span>
            </div>

            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
               <button 
                 onClick={() => setIsFilterOpen(!isFilterOpen)}
                 className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold border transition-all whitespace-nowrap
                   ${isFilterOpen ? 'bg-white text-bg-dark border-white' : 'bg-white/5 text-white/70 border-white/10'}`}
               >
                 <span className="material-icons-round text-sm">filter_list</span>
                 필터 {isFiltered && 'ON'}
               </button>
               {filterContent !== 'all' && (
                 <span className="px-2.5 py-1 rounded-md bg-primary/20 text-primary-300 border border-primary/30 text-[11px] font-bold whitespace-nowrap flex items-center gap-1">
                   <span className="material-icons-round text-[10px]">person</span> {filterContent}
                 </span>
               )}
               {filterYear !== 'all' && (
                 <span className="px-2.5 py-1 rounded-md bg-white/10 text-white border border-white/20 text-[11px] font-bold whitespace-nowrap">
                   {filterYear}년
                 </span>
               )}
            </div>

            {isFilterOpen && (
              <div className="mt-2 pt-2 border-t border-white/10 space-y-3 animate-fade-in-down">
                <div>
                  <p className="text-[10px] text-white/40 mb-1 font-bold uppercase tracking-wider">구분</p>
                  <div className="flex gap-2">
                    {['all', 'deposit', 'withdrawal'].map(type => (
                      <button
                        key={type}
                        onClick={() => setFilterType(type as any)}
                        className={`flex-1 py-1.5 rounded-md text-[11px] font-bold border transition-all
                          ${filterType === type 
                            ? (type === 'deposit' ? 'bg-green-500/20 text-green-400 border-green-500/50' : type === 'withdrawal' ? 'bg-red-500/20 text-red-400 border-red-500/50' : 'bg-white text-bg-dark border-white')
                            : 'bg-white/5 text-white/40 border-white/10 hover:bg-white/10'}`}
                      >
                        {type === 'all' ? '전체' : type === 'deposit' ? '지입' : '지출'}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-[10px] text-white/40 mb-1 font-bold uppercase tracking-wider">연도</p>
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => setFilterYear('all')} className={`px-2.5 py-1.5 rounded-md text-[11px] font-bold border transition-all ${filterYear === 'all' ? 'bg-primary text-white border-primary' : 'bg-white/5 text-white/60 border-white/10'}`}>전체</button>
                    {years.map(year => (
                      <button key={year} onClick={() => setFilterYear(year)} className={`px-2.5 py-1.5 rounded-md text-[11px] font-bold border transition-all ${filterYear === year ? 'bg-primary text-white border-primary' : 'bg-white/5 text-white/60 border-white/10'}`}>{year}</button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-[10px] text-white/40 mb-1 font-bold uppercase tracking-wider">월</p>
                  <div className="grid grid-cols-6 gap-1">
                    <button onClick={() => setFilterMonth('all')} className={`col-span-6 py-1.5 rounded text-[11px] font-bold border transition-all mb-1 ${filterMonth === 'all' ? 'bg-primary text-white border-primary' : 'bg-white/5 text-white/60 border-white/10'}`}>전체 월</button>
                    {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map(month => (
                      <button key={month} onClick={() => setFilterMonth(month)} className={`py-1.5 rounded text-[11px] font-bold border transition-all text-center ${filterMonth === month ? 'bg-primary text-white border-primary' : 'bg-white/5 text-white/60 border-white/10'}`}>{month}</button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-[10px] text-white/40 mb-1 font-bold uppercase tracking-wider">내용 / 멤버</p>
                  <div className="grid grid-cols-3 gap-1.5 max-h-32 overflow-y-auto pr-1 custom-scrollbar">
                     <button onClick={() => setFilterContent('all')} className={`py-1.5 rounded-md text-[11px] font-bold border transition-all ${filterContent === 'all' ? 'bg-primary text-white border-primary' : 'bg-white/5 text-white/60 border-white/10'}`}>전체</button>
                    {contents.map(content => (
                      <button key={content} onClick={() => setFilterContent(content)} className={`py-1.5 px-1 rounded-md text-[10px] font-bold border transition-all truncate ${filterContent === content ? 'bg-primary text-white border-primary' : 'bg-white/5 text-white/60 border-white/10'}`}>{content}</button>
                    ))}
                  </div>
                </div>
                <button onClick={() => setIsFilterOpen(false)} className="w-full py-2 bg-white/10 hover:bg-white/20 rounded-lg text-xs font-bold text-white/70 transition-colors">필터 닫기</button>
              </div>
            )}
          </div>

          <div className="flex-1 overflow-visible p-0 pb-24">
            {groupedTransactions.map(([month, txs]) => (
              <div key={month} className="mb-2">
                <div className="bg-bg-dark/95 sticky top-[108px] z-10 px-4 py-1.5 flex items-center gap-3 border-b border-white/5">
                  <span className="text-xs font-bold text-primary-300">{month}</span>
                  <div className="h-px flex-1 bg-white/10"></div>
                </div>
                <div className="divide-y divide-white/5">
                  {txs.map((t) => {
                    const isDeposit = t.deposit > 0;
                    const isSystem = t.content.startsWith('@') || t.content.startsWith('!');
                    const day = t.date.split('.')[2];
                    return (
                      <div key={t.id} className="flex items-center justify-between px-4 py-1.5 hover:bg-white/5 transition-colors relative group">
                        <div className="flex items-start gap-3 flex-1 min-w-0">
                          <div className="flex flex-col items-center justify-center pt-0.5 w-7">
                            <span className="text-base font-bold text-white/90 leading-none">{day}</span>
                            <span className="text-[9px] text-white/40 leading-none mt-0.5">일</span>
                          </div>
                          <div className="flex flex-col min-w-0 mr-1">
                            <div className="flex items-center gap-2">
                              <span className={`text-[13px] font-bold truncate ${isSystem ? 'text-yellow-400' : 'text-white'}`}>{t.content}</span>
                              {/* Admin Edit Trigger */}
                              {currentUser === '김봉정' && (
                                <button 
                                  onClick={() => setEditingTx({...t})} 
                                  className="text-white/20 hover:text-white transition-colors"
                                >
                                  <span className="material-icons-round text-[12px]">edit</span>
                                </button>
                              )}
                            </div>
                            {(t.content !== t.rawContent || t.memo) && (
                              <span className="text-[10px] text-white/40 truncate font-mono">{t.rawContent}</span>
                            )}
                          </div>
                        </div>
                        <div className="text-right flex flex-col justify-center min-w-[80px]">
                          {isDeposit ? <span className="text-[13px] font-bold text-green-400 tracking-tight">+{formatMoney(t.deposit)}</span> : <span className="text-[13px] font-bold text-red-400 tracking-tight">-{formatMoney(t.withdrawal)}</span>}
                          <div className="flex items-center justify-end gap-1 mt-0.5">
                            <span className="text-[9px] text-white/30">잔액</span>
                            <span className="text-[10px] text-white/60 font-medium font-mono tracking-tighter">{formatMoney(t.balance)}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
            {groupedTransactions.length === 0 && (
               <div className="flex flex-col items-center justify-center py-16 text-white/20">
                 <span className="material-icons-round text-4xl mb-3">filter_list_off</span>
                 <p className="text-xs">내역이 없습니다.</p>
               </div>
            )}
          </div>
        </>
      )}

      {/* ======================= MEMBERS VIEW ======================= */}
      {mainView === 'members' && (
        <div className="flex-1 flex flex-col">
          <div className="px-4 pt-3 pb-3">
             <div className="flex justify-end mb-3">
                <div className="flex bg-surface-dark rounded-md p-1 border border-white/10">
                   <button onClick={() => setMemberViewMode('status')} className={`px-3 py-1 text-[11px] font-bold rounded transition-all flex items-center gap-1 ${memberViewMode === 'status' ? 'bg-primary text-white shadow-md' : 'text-white/40'}`}>
                     <span className="material-icons-round text-[12px]">savings</span> 납부현황
                   </button>
                   <button onClick={() => setMemberViewMode('unpaid')} className={`px-3 py-1 text-[11px] font-bold rounded transition-all flex items-center gap-1 ${memberViewMode === 'unpaid' ? 'bg-red-500 text-white shadow-md' : 'text-white/40'}`}>
                     <span className="material-icons-round text-[12px]">warning</span> 미납금
                     {hasUnpaidMembers && <span className="w-1.5 h-1.5 bg-white rounded-full ml-0.5 animate-pulse"></span>}
                   </button>
                </div>
             </div>
             {memberViewMode === 'status' && (
               <div className="flex items-center justify-between p-4 bg-gradient-to-br from-primary/20 to-surface-dark border border-primary/20 rounded-xl shadow-lg relative overflow-hidden">
                  <div className="absolute right-0 top-0 w-20 h-20 bg-primary/10 blur-xl rounded-full -mr-8 -mt-8 pointer-events-none"></div>
                  <div className="relative z-10">
                    <p className="text-[10px] text-primary-300 font-medium mb-0.5">총 납입금</p>
                    <p className="text-2xl font-extrabold text-white tracking-tight">₩{formatMoney(totalPool)}</p>
                  </div>
                  <div className="w-10 h-10 bg-black/20 rounded-full flex items-center justify-center text-white/80 backdrop-blur-sm z-10">
                    <span className="material-icons-round text-xl">groups</span>
                  </div>
               </div>
             )}
             {memberViewMode === 'status' && hasUnpaidMembers && (
               <button onClick={() => setMemberViewMode('unpaid')} className="w-full mt-3 bg-red-500/10 border border-red-500/20 rounded-lg p-2.5 flex items-center justify-between group active:bg-red-500/20 transition-colors">
                 <div className="flex items-center gap-2">
                   <span className="material-icons-round text-red-400 text-sm">priority_high</span>
                   <span className="text-xs text-red-200 font-bold">미납 내역이 있습니다 ({unpaidData.length}명)</span>
                 </div>
                 <span className="material-icons-round text-white/20 text-sm group-hover:text-white/60">arrow_forward_ios</span>
               </button>
             )}
          </div>

          <div className="flex-1 overflow-y-auto no-scrollbar pb-24">
             {memberViewMode === 'unpaid' && (
               <div className="px-4 space-y-2 animate-fade-in-right">
                  <h2 className="text-xs text-white/40 font-bold mb-2 ml-1 uppercase tracking-wider">미납 상세 내역</h2>
                  {unpaidData.length === 0 ? (
                    <div className="text-center py-10 bg-surface-dark rounded-xl border border-white/5">
                      <span className="material-icons-round text-4xl text-green-400 mb-2 opacity-80">check_circle</span>
                      <p className="text-white font-bold text-base">완벽합니다!</p>
                      <p className="text-white/40 text-[10px] mt-1">
                        {currentUser === '김봉정' ? "모든 회원이 회비를 완납했습니다." : "회비를 완납했습니다."}
                      </p>
                    </div>
                  ) : (
                    unpaidData.map(item => (
                      <div key={item.name} className="bg-gradient-to-r from-red-900/40 to-surface-dark border border-red-500/30 rounded-lg p-3 flex items-center justify-between shadow-lg">
                         <div className="flex-1">
                            <h3 className="font-bold text-white text-base flex items-center gap-2">{item.name}</h3>
                            <p className="text-[10px] text-red-300 mt-0.5 font-bold bg-red-500/20 inline-block px-1.5 py-0.5 rounded">{item.labels}</p>
                         </div>
                         <div className="text-right pl-4 border-l border-white/5">
                            <p className="text-red-400 font-extrabold text-lg">₩{formatMoney(item.shortage)}</p>
                            <p className="text-[9px] text-white/30">부족 금액</p>
                         </div>
                      </div>
                    ))
                  )}
                  <div className="text-[9px] text-white/20 text-center mt-4 px-4 leading-relaxed">
                     * 미납금은 각 회원별 기준일로부터 현재까지의 총 납부액을 기준으로 계산됩니다.
                  </div>
               </div>
             )}

             {memberViewMode === 'status' && (
               <div className="px-4 space-y-2">
                 {memberStats.map((stat) => {
                   const isExpanded = selectedMember === stat.name;
                   // Lock logic removed: Everyone can see details.
                   const history = isExpanded ? getMemberMonthlyHistory(transactions, stat.name) : [];
                   const historyByYear = history.reduce((acc, curr) => {
                     if (!acc[curr.year]) acc[curr.year] = [];
                     acc[curr.year].push(curr);
                     return acc;
                   }, {} as Record<number, typeof history>);
                   
                   const years = Object.keys(historyByYear).map(Number).sort((a,b) => b-a);

                   return (
                     <div key={stat.name} className={`rounded-xl overflow-hidden transition-all duration-300 border ${isExpanded ? 'bg-surface-dark border-primary/50 ring-1 ring-primary/20' : 'bg-surface-dark border-white/5 hover:border-white/10'}`}>
                        <div 
                          onClick={() => setSelectedMember(isExpanded ? null : stat.name)}
                          className="flex items-center justify-between p-2.5 cursor-pointer active:bg-white/5"
                        >
                          <div className="flex items-center gap-3">
                            <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shadow-inner
                              ${stat.total > 0 ? 'bg-gradient-to-br from-white/10 to-transparent text-white' : 'bg-white/5 text-white/20'}`}>
                              {stat.name[0]}
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <h3 className={`font-bold text-sm ${stat.total > 0 ? 'text-white' : 'text-white/40'}`}>{stat.name}</h3>
                              </div>
                              <p className="text-[9px] text-white/40 mt-0.5">상세 보기</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className={`font-bold text-sm ${stat.total > 0 ? 'text-primary-300' : 'text-white/20'}`}>
                              ₩{formatMoney(stat.total)}
                            </p>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="bg-black/20 border-t border-white/5 p-3 animate-fade-in-down">
                            <div className="flex justify-between items-center mb-3 text-[9px] text-white/40">
                              <span className="flex items-center gap-1"><div className="w-1.5 h-1.5 rounded-full bg-green-500"></div>완납</span>
                              <span className="flex items-center gap-1"><div className="w-1.5 h-1.5 rounded-full bg-blue-500"></div>초과</span>
                              <span className="flex items-center gap-1"><div className="w-1.5 h-1.5 rounded-full bg-orange-500"></div>부분</span>
                              <span className="flex items-center gap-1"><div className="w-1.5 h-1.5 rounded-full bg-red-500"></div>미납</span>
                            </div>
                            
                            {years.map(year => (
                              <div key={year} className="mb-3 last:mb-0">
                                <h4 className="text-[10px] font-bold text-white/60 mb-1.5">{year}년</h4>
                                <div className="grid grid-cols-6 gap-1.5">
                                  {historyByYear[year].map((h) => (
                                    <div key={`${h.year}-${h.month}`} className="flex flex-col items-center group relative">
                                       <div className={`w-full aspect-square rounded-md flex items-center justify-center text-[9px] font-bold border cursor-help transition-all
                                         ${h.status === 'paid' ? 'bg-green-500/20 text-green-400 border-green-500/30' : 
                                           h.status === 'over' ? 'bg-blue-500/20 text-blue-400 border-blue-500/30' :
                                           h.status === 'partial' ? 'bg-orange-500/20 text-orange-400 border-orange-500/30' : 
                                           'bg-red-500/10 text-red-500/50 border-red-500/20'}
                                       `}>
                                         {h.month}
                                       </div>
                                       <div className="absolute bottom-full mb-1 bg-black/80 text-white text-[9px] px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-10">
                                          {formatMoney(h.amount)}
                                       </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                     </div>
                   );
                 })}
               </div>
             )}
          </div>
        </div>
      )}

      {/* EDIT MODAL */}
      {editingTx && (
        <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
           <div className="w-full bg-surface-dark border border-white/10 rounded-2xl shadow-2xl p-5 space-y-4">
              <h3 className="text-white font-bold text-lg mb-2">거래 내역 수정</h3>
              
              <div className="space-y-3">
                 <div>
                   <label className="text-[10px] text-white/40 font-bold block mb-1">날짜 (YY.MM.DD)</label>
                   <input 
                     type="text" 
                     value={editingTx.date} 
                     onChange={(e) => setEditingTx({...editingTx, date: e.target.value})}
                     className="w-full bg-black/20 border border-white/10 rounded-lg p-2 text-white text-sm focus:border-primary outline-none"
                   />
                 </div>
                 <div>
                   <label className="text-[10px] text-white/40 font-bold block mb-1">내용 / 적요</label>
                   <input 
                     type="text" 
                     value={editingTx.content} 
                     onChange={(e) => setEditingTx({...editingTx, content: e.target.value})}
                     className="w-full bg-black/20 border border-white/10 rounded-lg p-2 text-white text-sm focus:border-primary outline-none"
                   />
                 </div>
                 <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] text-green-400/70 font-bold block mb-1">입금액</label>
                      <input 
                        type="number" 
                        value={editingTx.deposit} 
                        onChange={(e) => setEditingTx({...editingTx, deposit: Number(e.target.value)})}
                        className="w-full bg-black/20 border border-white/10 rounded-lg p-2 text-white text-sm focus:border-green-500 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-red-400/70 font-bold block mb-1">출금액</label>
                      <input 
                        type="number" 
                        value={editingTx.withdrawal} 
                        onChange={(e) => setEditingTx({...editingTx, withdrawal: Number(e.target.value)})}
                        className="w-full bg-black/20 border border-white/10 rounded-lg p-2 text-white text-sm focus:border-red-500 outline-none"
                      />
                    </div>
                 </div>
                 <div>
                   <label className="text-[10px] text-white/40 font-bold block mb-1">메모</label>
                   <input 
                     type="text" 
                     value={editingTx.memo || ''} 
                     onChange={(e) => setEditingTx({...editingTx, memo: e.target.value})}
                     className="w-full bg-black/20 border border-white/10 rounded-lg p-2 text-white text-sm focus:border-primary outline-none"
                   />
                 </div>
              </div>

              <div className="flex gap-2 pt-2">
                 <button 
                   onClick={() => setEditingTx(null)}
                   className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-white/60 font-bold rounded-xl"
                 >
                   취소
                 </button>
                 <button 
                   onClick={handleSaveEdit}
                   className="flex-1 py-3 bg-primary hover:bg-primary-dark text-white font-bold rounded-xl shadow-lg shadow-primary/20"
                 >
                   저장
                 </button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
}