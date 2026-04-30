import React, { useState, useMemo, useEffect } from 'react';
import { Transaction } from '../types';
import { calculateUnpaidStatus, getMemberMonthlyHistory, MEMBERS_LIST, parseTransactionDate } from '../services/memberLedgerService';
import { getLedgerTransactionSubtitle, getLedgerTransactionTitle } from '../services/ledgerDisplay';

interface DashboardProps {
  transactions: Transaction[];
  totalBalance: number;
  currentUser?: string | null;
  onEditTransaction?: (tx: Transaction) => void;
  // External filter props
  filterYear: string;
  filterMonth: string;
  filterContent: string;
  filterType: 'all' | 'deposit' | 'withdrawal';
  setFilterYear: (val: string) => void;
  setFilterMonth: (val: string) => void;
  setFilterContent: (val: string) => void;
  setFilterType: (val: 'all' | 'deposit' | 'withdrawal') => void;
}

export default function Dashboard({
  transactions,
  totalBalance,
  currentUser,
  onEditTransaction,
  filterYear,
  filterMonth,
  filterContent,
  filterType,
  setFilterYear,
  setFilterMonth,
  setFilterContent,
  setFilterType
}: DashboardProps) {
  const [mainView, setMainView] = useState<'ledger' | 'members'>('ledger');

  // Edit State
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  // Initialize filter with current user on mount
  useEffect(() => {
    if (currentUser && filterContent === 'all') {
      setFilterContent(currentUser);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser]);

  const handleShowAll = () => {
    setFilterContent('all');
    setFilterYear('all');
    setFilterMonth('all');
    setFilterType('all');
  };

  const formatMoney = (amount: number) => {
    if (!amount || !isFinite(amount)) return '0';
    return new Intl.NumberFormat('ko-KR').format(amount);
  };

  const years = useMemo(() => {
    const s = new Set(transactions.map(t => {
      const parsed = parseTransactionDate(t.date);
      return parsed ? String(parsed.year) : '2026';
    }));
    return Array.from(s).sort().reverse();
  }, [transactions]);

  const contents = useMemo(() => {
    const s = new Set(transactions.map(t => t.content));
    return Array.from(s).sort();
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter(t => {
      const parsed = parseTransactionDate(t.date);
      if (!parsed) return false;
      const year = String(parsed.year);
      const month = String(parsed.month).padStart(2, '0');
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
      const parsed = parseTransactionDate(t.date);
      if (!parsed) return;
      const monthKey = `${parsed.year}.${String(parsed.month).padStart(2, '0')}`;
      if (!groups[monthKey]) groups[monthKey] = [];
      groups[monthKey].push(t);
    });
    // 각 월 그룹 내에서 날짜 내림차순 정렬 (최신 먼저)
    Object.values(groups).forEach(arr => arr.sort((a, b) => {
      const pa = parseTransactionDate(a.date);
      const pb = parseTransactionDate(b.date);
      if (!pa || !pb) return a.id - b.id;
      const dd = (pb.year - pa.year) || (pb.month - pa.month) || (pb.day - pa.day);
      return dd !== 0 ? dd : b.id - a.id;
    }));
    return Object.entries(groups).sort((a, b) => b[0].localeCompare(a[0]));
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
    <div className="flex flex-col h-full bg-[#f5f7fa] animate-fade-in">

      {/* Top Navigation Switch - Compact (Light Theme) */}
      <div className="pt-2 px-4 pb-1">
        <div className="flex bg-gray-100 p-1 rounded-xl relative h-12 items-center">
          <button
            onClick={() => setMainView('ledger')}
            className={`flex-1 h-full text-xs font-bold rounded-lg transition-all z-10 flex items-center justify-center ${mainView === 'ledger' ? 'text-white' : 'text-gray-500'}`}
          >
            거래 내역
          </button>
          <button
            onClick={() => setMainView('members')}
            className={`flex-1 h-full text-xs font-bold rounded-lg transition-all z-10 flex items-center justify-center ${mainView === 'members' ? 'text-white' : 'text-gray-500'}`}
          >
            멤버 현황
          </button>
          <div className={`absolute top-1 bottom-1 w-[calc(50%-4px)] bg-indigo-600 rounded-lg shadow-md transition-all duration-300 ease-in-out ${mainView === 'ledger' ? 'left-1' : 'left-[calc(50%)]'}`}></div>
        </div>
      </div>

      {/* ======================= LEDGER VIEW ======================= */}
      {mainView === 'ledger' && (
        <>
          <div className="bg-white/90 backdrop-blur sticky top-0 z-20 px-5 py-3 border-b border-gray-100 shadow-sm transition-all">
            <div className="flex justify-between items-center mb-0.5">
              <span className="text-gray-500 text-[10px] font-medium tracking-wider uppercase">현재 잔액</span>
            </div>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-700 to-indigo-600 tracking-tight">₩{formatMoney(totalBalance)}</span>
            </div>
          </div>

          <div className="flex-1 overflow-visible p-0 pb-24 bg-[#f5f7fa]">
            {groupedTransactions.map(([month, txs]) => (
              <div key={month} className="mb-2">
                <div className="bg-[#f5f7fa]/95 sticky top-[125px] z-10 px-5 py-2 flex items-center gap-3 border-b border-gray-200/50 backdrop-blur-sm">
                  <span className="text-xs font-bold text-gray-500">{month}</span>
                  <div className="h-px flex-1 bg-gray-200"></div>
                </div>
                <div className="divide-y divide-gray-100 bg-white shadow-sm mx-4 rounded-2xl overflow-hidden mt-1">
                  {txs.map((t) => {
                    const isDeposit = t.deposit > 0;
                    const isSystem = t.content.startsWith('@') || t.content.startsWith('!');
                    const parsedDate = parseTransactionDate(t.date);
                    const day = parsedDate ? String(parsedDate.day).padStart(2, '0') : '';
                    const dayLabel = t.transactionTime ? `${day} ${t.transactionTime.slice(0, 5)}` : day;
                    const displayTitle = getLedgerTransactionTitle(t);
                    const displaySubtitle = getLedgerTransactionSubtitle(t);
                    return (
                      <div key={t.id} className="flex items-center justify-between px-4 py-1.5 hover:bg-gray-50 transition-colors relative group border-b border-gray-50 last:border-0">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          {/* Date text instead of large blob */}
                          <span className="text-[11px] font-bold text-gray-400 w-12 shrink-0">{dayLabel}</span>

                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <span className={`text-[13px] font-bold leading-tight whitespace-normal break-all ${isSystem ? 'text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded-md' : 'text-gray-800'}`}>
                              {displayTitle}
                            </span>

                            {/* Thin vertical line */}
                            <div className="h-2.5 w-[1px] bg-gray-200 shrink-0"></div>

                            {/* Raw content or memo - compact */}
                            {displaySubtitle && (
                              <span className="text-[10px] text-gray-400 truncate max-w-[80px] font-medium">
                                {displaySubtitle}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Amount & Balance in one compact block */}
                        <div className="flex items-center gap-4 shrink-0 pl-2">
                          <div className="text-right min-w-[70px]">
                            <span className={`text-[13px] font-black tracking-tighter ${isDeposit ? 'text-blue-600' : 'text-rose-500'}`}>
                              {isDeposit ? '+' : '-'}{formatMoney(isDeposit ? t.deposit : t.withdrawal)}
                            </span>
                          </div>
                          <div className="text-right min-w-[70px] border-l border-gray-50 pl-2">
                            <span className="text-[10px] text-gray-300 block leading-none mb-0.5">잔액</span>
                            <span className="text-[11px] text-gray-600 font-bold font-mono tracking-tighter block leading-none">
                              {formatMoney(t.balance)}
                            </span>
                          </div>
                        </div>

                        {/* Admin Edit Trigger - Floating style for one-line */}
                        {currentUser === '김봉정' && (
                          <div className="opacity-0 group-hover:opacity-100 absolute left-0 right-0 top-0 bottom-0 pointer-events-none flex items-center justify-start pl-1 transiion-opacity">
                            <button
                              onClick={() => setEditingTx({ ...t })}
                              className="pointer-events-auto h-6 w-6 rounded-full bg-blue-600 text-white shadow-lg flex items-center justify-center -ml-3 z-10 scale-90"
                            >
                              <span className="material-icons-round text-[14px]">edit</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
            {groupedTransactions.length === 0 && (
              <div className="flex flex-col items-center justify-center py-20 text-gray-300">
                <span className="material-icons-round text-5xl mb-3">filter_list_off</span>
                <p className="text-sm">내역이 없습니다.</p>
              </div>
            )}
          </div>
        </>
      )}

      {/* ======================= MEMBERS VIEW ======================= */}
      {mainView === 'members' && (
        <div className="flex-1 flex flex-col">
          <div className="px-5 pt-4 pb-4 bg-white">
            <div className="flex justify-end mb-4">
              <div className="flex bg-gray-100 rounded-lg p-1">
                <button onClick={() => setMemberViewMode('status')} className={`px-3 py-1.5 text-[11px] font-bold rounded-md transition-all flex items-center gap-1 ${memberViewMode === 'status' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-400'}`}>
                  <span className="material-icons-round text-[14px]">savings</span> 납부현황
                </button>
                <button onClick={() => setMemberViewMode('unpaid')} className={`px-3 py-1.5 text-[11px] font-bold rounded-md transition-all flex items-center gap-1 ${memberViewMode === 'unpaid' ? 'bg-red-500 text-white shadow-sm' : 'text-gray-400'}`}>
                  <span className="material-icons-round text-[14px]">warning</span> 미납금
                  {hasUnpaidMembers && <span className="w-1.5 h-1.5 bg-white rounded-full ml-0.5 animate-pulse"></span>}
                </button>
              </div>
            </div>
            {memberViewMode === 'status' && (
              <div className="flex items-center justify-between p-5 bg-gradient-to-br from-indigo-600 via-blue-600 to-teal-500 rounded-2xl shadow-xl shadow-blue-500/30 relative overflow-hidden">
                <div className="absolute right-0 top-0 w-32 h-32 bg-white/10 blur-3xl rounded-full -mr-12 -mt-12 pointer-events-none"></div>
                <div className="relative z-10 text-white">
                  <p className="text-xs text-blue-50 font-bold mb-1 opacity-80 uppercase tracking-widest">모임 총 자산 (현재 잔액)</p>
                  <p className="text-3xl font-black tracking-tighter">₩{formatMoney(totalBalance)}</p>
                </div>
                <div className="w-14 h-14 bg-white/20 rounded-2xl flex items-center justify-center text-white backdrop-blur-md z-10 shadow-lg border border-white/20 transform rotate-3 hover:rotate-0 transition-transform">
                  <span className="material-icons-round text-3xl">account_balance_wallet</span>
                </div>
              </div>
            )}
            {memberViewMode === 'status' && hasUnpaidMembers && (
              <button onClick={() => setMemberViewMode('unpaid')} className="w-full mt-4 bg-red-50 border border-red-100 rounded-xl p-3 flex items-center justify-between group active:bg-red-100 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center">
                    <span className="material-icons-round text-red-500 text-lg">priority_high</span>
                  </div>
                  <span className="text-sm text-red-600 font-bold">미납 내역이 있습니다 ({unpaidData.length}명)</span>
                </div>
                <span className="material-icons-round text-gray-300 text-sm group-hover:text-red-400">arrow_forward_ios</span>
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto no-scrollbar pb-24 p-5 space-y-3">
            {memberViewMode === 'unpaid' && (
              <div className="space-y-3 animate-fade-in-right">
                <h2 className="text-xs text-gray-400 font-bold mb-3 ml-1 uppercase tracking-wider">미납 상세 내역</h2>
                {unpaidData.length === 0 ? (
                  <div className="text-center py-12 bg-white rounded-2xl border border-gray-100 shadow-sm">
                    <div className="w-16 h-16 bg-green-50 text-green-500 rounded-full flex items-center justify-center mx-auto mb-3">
                      <span className="material-icons-round text-3xl">check_circle</span>
                    </div>
                    <p className="text-gray-800 font-bold text-lg">완벽합니다!</p>
                    <p className="text-gray-400 text-xs mt-1">
                      {currentUser === '김봉정' ? "모든 회원이 회비를 완납했습니다." : "회비를 완납했습니다."}
                    </p>
                  </div>
                ) : (
                  unpaidData.map(item => (
                    <div key={item.name} className="bg-white border border-red-100 rounded-2xl p-4 flex items-center justify-between shadow-sm">
                      <div className="flex-1">
                        <h3 className="font-bold text-gray-800 text-lg flex items-center gap-2">{item.name}</h3>
                        <p className="text-[11px] text-red-500 mt-1 font-bold bg-red-50 inline-block px-2 py-0.5 rounded-full">{item.labels}</p>
                      </div>
                      <div className="text-right pl-4 border-l border-gray-100">
                        <p className="text-red-500 font-extrabold text-xl">₩{formatMoney(item.shortage)}</p>
                        <p className="text-[10px] text-gray-400 mt-0.5">부족 금액</p>
                      </div>
                    </div>
                  ))
                )}
                <div className="text-[10px] text-gray-400 text-center mt-6 leading-relaxed bg-gray-50 p-3 rounded-xl">
                  * 미납금은 각 회원별 기준일로부터 현재까지의 총 납부액을 기준으로 계산됩니다.
                </div>
              </div>
            )}

            {memberViewMode === 'status' && (
              <div className="space-y-3">
                {memberStats.map((stat) => {
                  const isExpanded = selectedMember === stat.name;
                  const history = isExpanded ? getMemberMonthlyHistory(transactions, stat.name) : [];
                  const historyByYear = history.reduce((acc, curr) => {
                    if (!acc[curr.year]) acc[curr.year] = [];
                    acc[curr.year].push(curr);
                    return acc;
                  }, {} as Record<number, typeof history>);

                  const years = Object.keys(historyByYear).map(Number).sort((a, b) => b - a);

                  return (
                    <div key={stat.name} className={`rounded-2xl overflow-hidden transition-all duration-300 border ${isExpanded ? 'bg-white border-blue-200 ring-2 ring-blue-50 shadow-md' : 'bg-white border-gray-100 hover:border-blue-100 shadow-sm'}`}>
                      <div
                        onClick={() => setSelectedMember(isExpanded ? null : stat.name)}
                        className="flex items-center justify-between p-4 cursor-pointer active:bg-gray-50"
                      >
                        <div className="flex items-center gap-4">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm shadow-sm
                              ${stat.total > 0 ? 'bg-blue-50 text-blue-600' : 'bg-gray-100 text-gray-400'}`}>
                            {stat.name[0]}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <h3 className={`font-bold text-base ${stat.total > 0 ? 'text-gray-800' : 'text-gray-400'}`}>{stat.name}</h3>
                            </div>
                            <p className="text-[10px] text-gray-400 mt-0.5 font-medium">터치하여 상세 보기</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className={`font-bold text-base ${stat.total > 0 ? 'text-blue-600' : 'text-gray-300'}`}>
                            ₩{formatMoney(stat.total)}
                          </p>
                        </div>
                      </div>

                      {/* REFACTORED: Compact Badge Style Grid */}
                      {isExpanded && (
                        <div className="bg-gray-50 border-t border-gray-100 p-4 animate-fade-in-down">
                          <div className="flex justify-between items-center mb-4 text-[10px] text-gray-500 bg-white p-2 rounded-lg border border-gray-100">
                            <span className="flex items-center gap-1"><div className="w-1.5 h-1.5 rounded-full bg-blue-500"></div>완납</span>
                            <span className="flex items-center gap-1"><div className="w-1.5 h-1.5 rounded-full bg-indigo-500"></div>초과</span>
                            <span className="flex items-center gap-1"><div className="w-1.5 h-1.5 rounded-full bg-orange-400"></div>부분</span>
                            <span className="flex items-center gap-1"><div className="w-1.5 h-1.5 rounded-full bg-gray-300"></div>미납</span>
                          </div>

                          {years.map(year => (
                            <div key={year} className="mb-4 last:mb-0">
                              <h4 className="text-[11px] font-bold text-gray-400 mb-2 pl-1 flex items-center gap-2">
                                {year}년
                                <div className="h-px flex-1 bg-gray-200"></div>
                              </h4>
                              <div className="flex flex-wrap gap-2">
                                {historyByYear[year].map((h) => (
                                  <div key={`${h.year}-${h.month}`} className="group relative">
                                    <div className={`px-2.5 py-1.5 rounded-md text-[10px] font-bold border transition-all shadow-sm
                                         ${h.status === 'paid' ? 'bg-blue-100 text-blue-700 border-blue-200' :
                                        h.status === 'over' ? 'bg-indigo-100 text-indigo-700 border-indigo-200' :
                                          h.status === 'partial' ? 'bg-orange-100 text-orange-700 border-orange-200' :
                                            'bg-white text-gray-400 border-gray-200'}
                                       `}>
                                      {h.month}월
                                    </div>
                                    {h.amount > 0 && (
                                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 bg-gray-900 text-white text-[10px] px-2 py-1 rounded shadow-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-10">
                                        {formatMoney(h.amount)}
                                      </div>
                                    )}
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
      )
      }

      {/* EDIT MODAL (Light Style) */}
      {
        editingTx && (
          <div className="absolute inset-0 z-[70] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fade-in">
            <div className="w-full bg-white rounded-3xl shadow-2xl p-6 space-y-5 animate-scale-in">
              <h3 className="text-gray-800 font-bold text-xl mb-1">내역 수정</h3>

              <div className="space-y-4">
                <div>
                  <label htmlFor="edit-date" className="text-xs text-gray-500 font-bold block mb-1.5">날짜 (YY.MM.DD)</label>
                  <input
                    id="edit-date"
                    type="text"
                    value={editingTx.date}
                    onChange={(e) => setEditingTx({ ...editingTx, date: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3 text-gray-800 text-sm focus:border-blue-500 focus:bg-white outline-none transition-all font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="edit-content" className="text-xs text-gray-500 font-bold block mb-1.5">내용 / 적요</label>
                  <input
                    id="edit-content"
                    type="text"
                    value={editingTx.content}
                    onChange={(e) => setEditingTx({ ...editingTx, content: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3 text-gray-800 text-sm focus:border-blue-500 focus:bg-white outline-none transition-all"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="edit-deposit" className="text-xs text-green-600 font-bold block mb-1.5">입금액</label>
                    <input
                      id="edit-deposit"
                      type="number"
                      value={editingTx.deposit}
                      onChange={(e) => setEditingTx({ ...editingTx, deposit: Number(e.target.value) })}
                      className="w-full bg-green-50/50 border border-green-200 rounded-xl p-3 text-gray-800 text-sm focus:border-green-500 focus:bg-white outline-none transition-all font-bold"
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-withdrawal" className="text-xs text-red-500 font-bold block mb-1.5">출금액</label>
                    <input
                      id="edit-withdrawal"
                      type="number"
                      value={editingTx.withdrawal}
                      onChange={(e) => setEditingTx({ ...editingTx, withdrawal: Number(e.target.value) })}
                      className="w-full bg-red-50/50 border border-red-200 rounded-xl p-3 text-gray-800 text-sm focus:border-red-500 focus:bg-white outline-none transition-all font-bold"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="edit-memo" className="text-xs text-gray-500 font-bold block mb-1.5">메모</label>
                  <input
                    id="edit-memo"
                    type="text"
                    value={editingTx.memo || ''}
                    onChange={(e) => setEditingTx({ ...editingTx, memo: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3 text-gray-800 text-sm focus:border-blue-500 focus:bg-white outline-none transition-all"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setEditingTx(null)}
                  className="flex-1 h-14 bg-gray-200 hover:bg-gray-300 active:bg-gray-400 text-gray-700 font-bold rounded-xl transition-all flex items-center justify-center gap-2"
                >
                  <span className="material-icons-round text-xl">close</span>
                  취소
                </button>
                <button
                  onClick={handleSaveEdit}
                  className="flex-1 h-14 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-lg shadow-blue-500/20 transition-all active:scale-95 flex items-center justify-center gap-2"
                >
                  <span className="material-icons-round text-xl">check</span>
                  저장하기
                </button>
              </div>
            </div>
          </div>
        )
      }
    </div >
  );
}
