import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Transaction } from '../types';
import { calculateUnpaidStatus, getMemberMonthlyHistory, MEMBERS_LIST, parseTransactionDate } from '../services/memberLedgerService';
import { getLedgerTransactionSubtitle, getLedgerTransactionTitle } from '../services/ledgerDisplay';

interface DashboardProps {
  transactions: Transaction[];
  totalBalance: number;
  currentUser?: string | null;
  onEditTransaction?: (tx: Transaction) => void;
  onUpdateTransactions?: (updatedList: Transaction[]) => Promise<boolean>;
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
  onUpdateTransactions,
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
  // View mode: 'feed' (banking style) vs 'excel' (spreadsheet style)
  const [viewMode, setViewMode] = useState<'feed' | 'excel'>(currentUser === '김봉정' ? 'excel' : 'feed');

  // Progressive Disclosure: Expanded item ID for feed view
  const [expandedTxId, setExpandedTxId] = useState<number | null>(null);

  // Excel Spreadsheet Editable List State
  const [localTxList, setLocalTxList] = useState<Transaction[]>([]);
  const [editingCell, setEditingCell] = useState<{ txId: number; field: keyof Transaction } | null>(null);
  const [hasChanges, setHasChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Sync original transactions to local state for excel
  useEffect(() => {
    setLocalTxList(transactions);
    setHasChanges(false);
  }, [transactions]);

  // Track page change to reset state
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

  // Apply filters on localTxList for live editing view, with deduplication
  const filteredTransactions = useMemo(() => {
    const listToFilter = viewMode === 'excel' ? localTxList : transactions;
    const filtered = listToFilter.filter(t => {
      // 🔴 명시적으로 제거해야 할 항목들 (D1에만 있는 중복/오류 항목)
      const blacklist = [
        { id: 307, date: '26.05.26' },  // 3대서가밀면
        { id: 292, date: '26.04.17' },  // 씨유(CU)정관이지
      ];
      if (blacklist.some(bl => t.id === bl.id && t.date === bl.date)) {
        return false;
      }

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
    // Remove duplicates: keep first entry for each date+content combination
    const seen = new Map<string, boolean>();
    return filtered.filter(t => {
      const key = `${t.date}|${t.content}`;
      if (seen.has(key)) return false;
      seen.set(key, true);
      return true;
    });
  }, [transactions, localTxList, viewMode, filterType, filterYear, filterMonth, filterContent]);

  // Grouping transactions by month (Descending), sorted by date+time
  const groupedTransactions = useMemo(() => {
    const groups: { [key: string]: Transaction[] } = {};
    filteredTransactions.forEach(t => {
      const parsed = parseTransactionDate(t.date);
      if (!parsed) return;
      const monthKey = `${parsed.year}.${String(parsed.month).padStart(2, '0')}`;
      if (!groups[monthKey]) groups[monthKey] = [];
      groups[monthKey].push(t);
    });
    // Sort transactions within each month (Descending by date+time)
    Object.values(groups).forEach(arr => arr.sort((a, b) => {
      const pa = parseTransactionDate(a.date);
      const pb = parseTransactionDate(b.date);
      if (!pa || !pb) return a.id - b.id;
      // Compare date first
      const dd = (pb.year - pa.year) || (pb.month - pa.month) || (pb.day - pa.day);
      if (dd !== 0) return dd;
      // Same date: compare time
      const timeA = a.transactionTime || '';
      const timeB = b.transactionTime || '';
      return timeB.localeCompare(timeA) || (b.id - a.id);
    }));
    return Object.entries(groups).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredTransactions]);

  const isFiltered = filterType !== 'all' || filterYear !== 'all' || filterMonth !== 'all' || filterContent !== 'all';

  // ================== MEMBER STATUS LOGIC ==================
  const [memberViewMode, setMemberViewMode] = useState<'status' | 'unpaid'>('status');
  const [selectedMember, setSelectedMember] = useState<string | null>(null);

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

  // ================== EXCEL EDITABLE GRID ACTIONS ==================
  const handleCellClick = (txId: number, field: keyof Transaction) => {
    if (currentUser !== '김봉정') return; // Admin only
    setEditingCell({ txId, field });
  };

  const handleCellChange = (txId: number, field: keyof Transaction, val: any) => {
    // 김봉정만 수정 가능
    if (currentUser !== '김봉정') {
      console.warn('❌ 수정 권한 없음');
      return;
    }

    const updated = localTxList.map(t => {
      if (t.id === txId) {
        let parsedVal = val;
        if (field === 'deposit' || field === 'withdrawal') {
          parsedVal = Number(val) || 0;
        }
        return { ...t, [field]: parsedVal };
      }
      return t;
    });

    // Recalculate balances dynamically on change (from oldest to newest)
    const sortedForBalance = [...updated].sort((a, b) => {
      const dateA = a.date.replace(/\./g, '-');
      const dateB = b.date.replace(/\./g, '-');
      if (dateA !== dateB) return dateA.localeCompare(dateB);
      return (a.transactionTime || '').localeCompare(b.transactionTime || '') || (a.id - b.id);
    });

    let balanceAccumulator = 0;
    const balanceMap = new Map<number, number>();
    sortedForBalance.forEach(item => {
      balanceAccumulator = balanceAccumulator + item.deposit - item.withdrawal;
      balanceMap.set(item.id, balanceAccumulator);
    });

    const finalUpdated = updated.map(item => ({
      ...item,
      balance: balanceMap.has(item.id) ? balanceMap.get(item.id)! : item.balance
    }));

    setLocalTxList(finalUpdated);
    setHasChanges(true);
  };

  const handleExcelSaveAll = async () => {
    // 김봉정만 저장 가능
    if (currentUser !== '김봉정') {
      alert('❌ 저장 권한이 없습니다. 관리자(김봉정)만 저장할 수 있습니다.');
      return;
    }

    if (!onUpdateTransactions) {
      alert('❌ 저장 기능을 사용할 수 없습니다.');
      return;
    }

    const itemsDeleted = transactions.length - localTxList.length;
    const itemsAdded = localTxList.filter(t => t.id > 999).length;
    const summary = [];
    if (itemsDeleted > 0) summary.push(`삭제: ${itemsDeleted}건`);
    if (itemsAdded > 0) summary.push(`추가: ${itemsAdded}건`);

    const confirmMsg = summary.length > 0
      ? `다음 변경사항을 저장하시겠습니까?\n\n${summary.join('\n')}`
      : '변경사항을 저장하시겠습니까?';

    if (!window.confirm(confirmMsg)) {
      return;
    }

    setIsSaving(true);
    try {
      const success = await onUpdateTransactions(localTxList);
      if (success) {
        alert(`✅ 거래 내역이 저장되었습니다!\n${summary.join(', ')}`);
        setHasChanges(false);
        setEditingCell(null);
      } else {
        alert('❌ 저장에 실패했습니다.\n비밀번호 입력이 취소되었거나 관리자 확인이 필요합니다.');
      }
    } catch (err) {
      console.error('Save error:', err);
      alert(`❌ 저장 중 오류가 발생했습니다.\n\n${err instanceof Error ? err.message : '다시 시도해주세요.'}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleExcelReset = () => {
    // 김봉정만 리셋 가능
    if (currentUser !== '김봉정') {
      alert('❌ 리셋 권한이 없습니다. 관리자(김봉정)만 리셋할 수 있습니다.');
      return;
    }

    if (window.confirm('변경사항을 모두 버리고 원래대로 복구할까요?')) {
      setLocalTxList(transactions);
      setHasChanges(false);
      setEditingCell(null);
    }
  };

  const handleExcelAddRow = () => {
    const nextId = localTxList.length > 0 ? Math.max(...localTxList.map(t => t.id)) + 1 : 1;
    const today = new Date();
    const formattedDate = `${String(today.getFullYear()).substring(2)}.${String(today.getMonth() + 1).padStart(2, '0')}.${String(today.getDate()).padStart(2, '0')}`;
    const formattedTime = today.toTimeString().substring(0, 8);

    const newRow: Transaction = {
      id: nextId,
      date: formattedDate,
      rawContent: '수동 추가 항목',
      content: '기타',
      withdrawal: 0,
      deposit: 0,
      balance: 0,
      memo: '',
      transactionTime: formattedTime
    };

    setLocalTxList([newRow, ...localTxList]);
    setHasChanges(true);
  };

  const handleExcelDeleteRow = (txId: number) => {
    // 김봉정만 삭제 가능
    if (currentUser !== '김봉정') {
      alert('❌ 삭제 권한이 없습니다. 관리자(김봉정)만 삭제할 수 있습니다.');
      return;
    }

    if (!window.confirm('선택한 행을 정말 삭제할까요?\n(일괄 저장 버튼을 눌러야 데이터베이스에 영구 반영됩니다.)')) {
      return;
    }

    // 해당 거래 정보 출력 (삭제 추적용)
    const toDelete = localTxList.find(t => t.id === txId);
    if (toDelete) {
      console.log(`[삭제 대기] ID: ${txId}, 날짜: ${toDelete.date}, 항목: ${toDelete.content}`);
    }

    const updated = localTxList.filter(t => t.id !== txId);
    setLocalTxList(updated);
    setHasChanges(true);
  };

  // Export Table Data to CSV
  const handleExportCSV = () => {
    const headers = ['날짜', '시간', '구분', '적요', '내용', '입금액', '출금액', '잔액', '메모'];
    const rows = filteredTransactions.map(t => [
      t.date,
      t.transactionTime || '',
      t.deposit > 0 ? '입금' : '출금',
      t.rawContent,
      t.content,
      t.deposit,
      t.withdrawal,
      t.balance,
      t.memo || ''
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(e => e.map(val => `"${String(val).replace(/"/g, '""')}"`).join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `사이좋계_장부_${new Date().toISOString().slice(0, 10)}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Icon Matcher based on content (Korean keywords)
  const getIconForContent = (content: string, isDeposit: boolean) => {
    if (isDeposit) {
      if (content.includes('회비') || content.includes('입금')) return { name: 'savings', color: 'bg-emerald-50 text-emerald-600' };
      if (content.includes('이자') || content.includes('배당')) return { name: 'trending_up', color: 'bg-teal-50 text-teal-600' };
      return { name: 'add_circle', color: 'bg-blue-50 text-blue-600' };
    } else {
      if (content.includes('식사') || content.includes('고기') || content.includes('회') || content.includes('밥') || content.includes('식당')) 
        return { name: 'restaurant', color: 'bg-amber-50 text-amber-600' };
      if (content.includes('카페') || content.includes('커피') || content.includes('다방') || content.includes('디저트')) 
        return { name: 'local_cafe', color: 'bg-orange-50 text-orange-600' };
      if (content.includes('송금') || content.includes('이체') || content.includes('보냄')) 
        return { name: 'send', color: 'bg-sky-50 text-sky-600' };
      if (content.includes('환불') || content.includes('취소')) 
        return { name: 'replay', color: 'bg-indigo-50 text-indigo-600' };
      return { name: 'remove_circle', color: 'bg-rose-50 text-rose-600' };
    }
  };

  return (
    <div className="jot-page flex flex-col h-full animate-fade-in pb-safe">

      {/* Top Navigation Switch - Compact (Dark/Light Neutral Theme) */}
      <div className="pt-2 px-4 pb-1">
        <div className="jot-tab-shell flex p-1 relative h-12 items-center">
          <button
            onClick={() => setMainView('ledger')}
            className={`flex-1 h-full text-xs font-black rounded-xl transition-all z-10 flex items-center justify-center gap-1.5 ${mainView === 'ledger' ? 'text-yellow-300' : 'text-slate-500'}`}
          >
            <span className="material-icons-round text-sm">history_edu</span>
            거래 내역
          </button>
          <button
            onClick={() => setMainView('members')}
            className={`flex-1 h-full text-xs font-black rounded-xl transition-all z-10 flex items-center justify-center gap-1.5 ${mainView === 'members' ? 'text-yellow-300' : 'text-slate-500'}`}
          >
            <span className="material-icons-round text-sm">groups</span>
            멤버 현황
          </button>
          <div className={`absolute top-1 bottom-1 w-[calc(50%-4px)] bg-slate-950 rounded-xl shadow-md transition-all duration-300 ease-in-out ${mainView === 'ledger' ? 'left-1' : 'left-[calc(50%)]'}`}></div>
        </div>
      </div>

      {/* ======================= LEDGER VIEW ======================= */}
      {mainView === 'ledger' && (
        <>
          {/* Dashboard Balance Overview (Premium Glass Panel) */}
          <div className="jot-panel mx-4 mt-2 px-5 py-4 backdrop-blur relative overflow-hidden">
            <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-[#03C75A]/10 to-transparent blur-2xl pointer-events-none"></div>
            <div className="flex justify-between items-center mb-1">
              <span className="text-gray-400 text-[10px] font-black tracking-wider uppercase">현재 잔액</span>
              
              {/* View Toggle (Timeline Feed vs Excel Sheet Grid) */}
              <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                <button
                  onClick={() => setViewMode('feed')}
                  className={`p-1 rounded-md transition-cubic flex items-center justify-center ${viewMode === 'feed' ? 'bg-white text-blue-600 shadow-sm border border-slate-200' : 'text-slate-400'}`}
                  title="타임라인 피드 보기"
                >
                  <span className="material-icons-round text-[14px]">view_agenda</span>
                </button>
                <button
                  onClick={() => setViewMode('excel')}
                  className={`p-1 rounded-md transition-cubic flex items-center justify-center ${viewMode === 'excel' ? 'bg-white text-blue-600 shadow-sm border border-slate-200' : 'text-slate-400'}`}
                  title="엑셀 스프레드시트 보기"
                >
                  <span className="material-icons-round text-[14px]">table_rows</span>
                </button>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <span className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-700 to-indigo-600 tracking-tight">₩{formatMoney(totalBalance)}</span>
              {viewMode === 'excel' && (
                <span className="text-[9px] bg-emerald-100 text-emerald-700 border border-emerald-200 font-extrabold px-1.5 py-0.5 rounded-md uppercase tracking-wider">
                  Excel Mode
                </span>
              )}
            </div>

            {/* Quick Summary Badges */}
            <div className="mt-3 flex items-center justify-between text-[10px] border-t border-gray-100/70 pt-2 text-gray-500">
              <span className="flex items-center gap-1"><div className="w-1.5 h-1.5 rounded-full bg-[#03C75A]"></div>필터 결과: {filteredTransactions.length}건</span>
              <button 
                onClick={handleExportCSV} 
                className="flex items-center gap-1 text-slate-700 font-extrabold hover:text-blue-600 transition-colors bg-slate-50 border border-slate-200 rounded px-2 py-0.5"
              >
                <span className="material-icons-round text-[12px]">download</span> Excel 내보내기
              </button>
            </div>
          </div>

          {/* ======================= 1. TIMELINE FEED VIEW (Banking Style) ======================= */}
          {viewMode === 'feed' && (
            <div className="flex-1 overflow-y-auto px-4 pt-3 pb-24 space-y-4">
              {groupedTransactions.map(([month, txs]) => (
                <div key={month} className="space-y-2">
                  {/* Sticky Header with divider */}
                  <div className="sticky top-0 z-10 py-1.5 flex items-center gap-3 backdrop-blur-sm">
                    <span className="text-xs font-black text-slate-700 bg-slate-100 px-3 py-1 rounded-full shadow-sm">{month}</span>
                    <div className="h-[1px] flex-1 bg-gradient-to-r from-slate-200 to-transparent"></div>
                  </div>

                  <div className="jot-panel overflow-hidden divide-y divide-slate-100">
                    {txs.map((t) => {
                      const isDeposit = t.deposit > 0;
                      const isSystem = t.content.startsWith('@') || t.content.startsWith('!');
                      const parsedDate = parseTransactionDate(t.date);
                      const day = parsedDate ? String(parsedDate.day).padStart(2, '0') : '';
                      const dayLabel = t.transactionTime ? `${day}일 ${t.transactionTime.slice(0, 5)}` : `${day}일`;
                      const displayTitle = getLedgerTransactionTitle(t);
                      const displaySubtitle = getLedgerTransactionSubtitle(t);
                      
                      const iconInfo = getIconForContent(t.content, isDeposit);
                      const isExpanded = expandedTxId === t.id;

                      return (
                        <div key={t.id} className="feed-item-container transition-cubic relative border-b border-slate-50 last:border-none">
                          <div 
                            onClick={() => setExpandedTxId(isExpanded ? null : t.id)}
                            className="flex items-center justify-between p-4 cursor-pointer select-none"
                          >
                            <div className="flex items-center gap-3 flex-1 min-w-0">
                              {/* Category Icon Badge */}
                              <div className={`icon-badge w-10 h-10 shrink-0 ${iconInfo.color}`}>
                                <span className="material-icons-round text-[18px]">{iconInfo.name}</span>
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 mb-0.5">
                                  <span className={`text-[13px] font-black leading-tight truncate ${isSystem ? 'text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded-md' : 'text-slate-800'}`}>
                                    {displayTitle}
                                  </span>
                                  {t.memo && (
                                    <span className="material-icons-round text-slate-300 text-xs" title="메모 있음">description</span>
                                  )}
                                </div>
                                <span className="text-[10px] text-slate-400 font-bold font-mono">
                                  {dayLabel} · {t.content}
                                </span>
                              </div>
                            </div>

                            {/* Amount & Balance block */}
                            <div className="text-right pl-3 shrink-0">
                              <span className={`text-[15px] font-black tracking-tight block leading-tight ${isDeposit ? 'text-[#03C75A]' : 'text-rose-500'}`}>
                                {isDeposit ? '+' : '-'}{formatMoney(isDeposit ? t.deposit : t.withdrawal)}원
                              </span>
                              <span className="text-[9px] text-slate-400 font-semibold font-mono tracking-tighter block mt-0.5">
                                잔액 {formatMoney(t.balance)}원
                              </span>
                            </div>
                          </div>

                          {/* Expanded Card Details (Progressive Disclosure) */}
                          {isExpanded && (
                            <div className="px-4 pb-4 pt-1 border-t border-slate-50 bg-slate-50/50 animate-fade-in-down">
                              <div className="bg-white rounded-xl p-3 border border-slate-100 shadow-sm text-[11px] space-y-2">
                                <div className="flex justify-between items-center text-slate-500">
                                  <span>상세 거래 적요</span>
                                  <span className="font-mono text-slate-600 font-bold">{t.rawContent}</span>
                                </div>
                                <div className="flex justify-between items-center text-slate-500">
                                  <span>거래 날짜 및 시각</span>
                                  <span className="font-mono text-slate-600 font-bold">{t.date} {t.transactionTime || ''}</span>
                                </div>
                                <div className="h-px bg-slate-50 my-1"></div>
                                <div className="text-slate-500 space-y-1">
                                  <span className="block font-black text-slate-400">메모</span>
                                  <p className="text-slate-800 font-semibold break-keep bg-slate-50 p-2 rounded border border-slate-100">
                                    {t.memo || '기록된 메모가 없습니다.'}
                                  </p>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Quick Admin Edit Trigger */}
                          {currentUser === '김봉정' && !isExpanded && (
                            <div className="opacity-0 group-hover:opacity-100 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none flex items-center">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onEditTransaction?.({ ...t });
                                }}
                                className="pointer-events-auto h-6 w-6 rounded-full bg-blue-600 text-white shadow-lg flex items-center justify-center z-10 scale-90"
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
          )}

          {/* ======================= 2. EXCEL SPREADSHEET GRID VIEW (SEcMS Style) ======================= */}
          {viewMode === 'excel' && (
            <div className="flex-1 overflow-hidden flex flex-col p-4 pb-24">
              {/* Spreadsheet Excel Toolbar */}
              <div className="excel-toolbar shrink-0 bg-slate-50 border border-slate-200 rounded-xl p-2.5 flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="excel-badge">Editable Sheet</span>
                  {hasChanges && (
                    <span className="text-[10px] text-amber-600 font-black animate-pulse flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span> 저장 대기 중
                    </span>
                  )}
                </div>
                
                {/* Admin controls */}
                <div className="flex items-center gap-2">
                  {currentUser === '김봉정' ? (
                    <>
                      <button
                        onClick={handleExcelAddRow}
                        className="px-3 py-1 bg-emerald-600 text-white text-xs font-black rounded-lg hover:bg-emerald-700 shadow-sm flex items-center gap-1"
                        title="맨 위에 새로운 거래 내역 행을 추가합니다"
                      >
                        <span className="material-icons-round text-sm">add</span> 행 추가
                      </button>
                      
                      {hasChanges && (
                        <>
                          <button
                            onClick={handleExcelReset}
                            className="px-3 py-1 bg-white text-rose-600 border border-rose-200 text-xs font-black rounded-lg hover:bg-rose-50"
                          >
                            되돌리기
                          </button>
                          <button
                            onClick={handleExcelSaveAll}
                            disabled={isSaving}
                            className={`px-3.5 py-1 text-white text-xs font-black rounded-lg shadow-md transition ${
                              isSaving
                                ? 'bg-gray-400 cursor-not-allowed'
                                : 'bg-blue-600 hover:bg-blue-700 animate-bounce'
                            }`}
                            title="변경된 모든 사항을 비밀번호 확인 후 서버에 최종 저장합니다"
                          >
                            {isSaving ? '💾 저장 중...' : '✅ 일괄 저장'}
                          </button>
                        </>
                      )}
                    </>
                  ) : (
                    <span className="text-[10px] text-slate-400 font-bold">
                      * 수정은 김봉정 관리자만 가능합니다
                    </span>
                  )}
                </div>
              </div>

              {/* Excel Spreadsheet Container — SEcMS Professional Style */}
              <div className="excel-spreadsheet-container flex-1 overflow-auto custom-scrollbar">
                <table className="excel-table scms-table">
                  <thead>
                    <tr>
                      <th className="excel-th excel-th-sticky w-24">날짜 (YY.MM.DD)</th>
                      <th className="excel-th excel-th-sticky w-20">시간</th>
                      <th className="excel-th excel-th-sticky w-32">분류 / 매핑</th>
                      <th className="excel-th excel-th-sticky w-28 text-right">입금액(₩)</th>
                      <th className="excel-th excel-th-sticky w-28 text-right">출금액(₩)</th>
                      <th className="excel-th excel-th-sticky w-32 text-right">잔액(₩)</th>
                      <th className="excel-th excel-th-sticky min-w-[150px]">메모</th>
                      {currentUser === '김봉정' && (
                        <th className="excel-th excel-th-sticky w-20 text-center">작업</th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTransactions.map((t) => {
                      const isEditing = (field: keyof Transaction) => 
                        editingCell?.txId === t.id && editingCell?.field === field;

                      return (
                        <tr key={t.id} className="excel-tr">
                          {/* Date */}
                          <td 
                            onClick={() => handleCellClick(t.id, 'date')}
                            className={`excel-td ${currentUser === '김봉정' ? 'excel-cell-editable' : ''} ${isEditing('date') ? 'excel-cell-editing' : ''}`}
                          >
                            {isEditing('date') ? (
                              <input
                                type="text"
                                defaultValue={t.date}
                                autoFocus
                                onBlur={(e) => {
                                  handleCellChange(t.id, 'date', e.target.value);
                                  setEditingCell(null);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    handleCellChange(t.id, 'date', e.currentTarget.value);
                                    setEditingCell(null);
                                  }
                                }}
                                className="excel-input"
                              />
                            ) : (
                              <span className="font-mono">{t.date}</span>
                            )}
                          </td>

                          {/* Time */}
                          <td 
                            onClick={() => handleCellClick(t.id, 'transactionTime')}
                            className={`excel-td ${currentUser === '김봉정' ? 'excel-cell-editable' : ''} ${isEditing('transactionTime') ? 'excel-cell-editing' : ''}`}
                          >
                            {isEditing('transactionTime') ? (
                              <input
                                type="text"
                                defaultValue={t.transactionTime || ''}
                                autoFocus
                                onBlur={(e) => {
                                  handleCellChange(t.id, 'transactionTime', e.target.value);
                                  setEditingCell(null);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    handleCellChange(t.id, 'transactionTime', e.currentTarget.value);
                                    setEditingCell(null);
                                  }
                                }}
                                className="excel-input"
                              />
                            ) : (
                              <span className="font-mono text-[11px]">{t.transactionTime || '—'}</span>
                            )}
                          </td>

                          {/* Content (분류/회원매핑) */}
                          <td 
                            onClick={() => handleCellClick(t.id, 'content')}
                            className={`excel-td ${currentUser === '김봉정' ? 'excel-cell-editable' : ''} ${isEditing('content') ? 'excel-cell-editing' : ''}`}
                          >
                            {isEditing('content') ? (
                              <select
                                defaultValue={t.content}
                                autoFocus
                                onBlur={(e) => {
                                  handleCellChange(t.id, 'content', e.target.value);
                                  setEditingCell(null);
                                }}
                                onChange={(e) => {
                                  handleCellChange(t.id, 'content', e.target.value);
                                  setEditingCell(null);
                                }}
                                className="excel-select"
                              >
                                <option value="기타">기타</option>
                                {MEMBERS_LIST.map(m => (
                                  <option key={m} value={m}>{m}</option>
                                ))}
                              </select>
                            ) : (
                              <span className={`px-2 py-0.5 rounded text-[10px] font-black border ${MEMBERS_LIST.includes(t.content) ? 'bg-indigo-50 text-indigo-700 border-indigo-100' : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                                {t.content}
                              </span>
                            )}
                          </td>

                          {/* Deposit */}
                          <td 
                            onClick={() => handleCellClick(t.id, 'deposit')}
                            className={`excel-td excel-num ${currentUser === '김봉정' ? 'excel-cell-editable' : ''} ${isEditing('deposit') ? 'excel-cell-editing' : ''}`}
                          >
                            {isEditing('deposit') ? (
                              <input
                                type="number"
                                defaultValue={t.deposit}
                                autoFocus
                                onBlur={(e) => {
                                  handleCellChange(t.id, 'deposit', e.target.value);
                                  setEditingCell(null);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    handleCellChange(t.id, 'deposit', e.currentTarget.value);
                                    setEditingCell(null);
                                  }
                                }}
                                className="excel-input text-right"
                              />
                            ) : (
                              <span className={t.deposit > 0 ? 'excel-deposit-text font-black' : 'text-slate-300 font-normal'}>
                                {t.deposit > 0 ? `+${formatMoney(t.deposit)}` : '0'}
                              </span>
                            )}
                          </td>

                          {/* Withdrawal */}
                          <td 
                            onClick={() => handleCellClick(t.id, 'withdrawal')}
                            className={`excel-td excel-num ${currentUser === '김봉정' ? 'excel-cell-editable' : ''} ${isEditing('withdrawal') ? 'excel-cell-editing' : ''}`}
                          >
                            {isEditing('withdrawal') ? (
                              <input
                                type="number"
                                defaultValue={t.withdrawal}
                                autoFocus
                                onBlur={(e) => {
                                  handleCellChange(t.id, 'withdrawal', e.target.value);
                                  setEditingCell(null);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    handleCellChange(t.id, 'withdrawal', e.currentTarget.value);
                                    setEditingCell(null);
                                  }
                                }}
                                className="excel-input text-right"
                              />
                            ) : (
                              <span className={t.withdrawal > 0 ? 'excel-withdrawal-text font-black' : 'text-slate-300 font-normal'}>
                                {t.withdrawal > 0 ? `-${formatMoney(t.withdrawal)}` : '0'}
                              </span>
                            )}
                          </td>

                          {/* Balance */}
                          <td className="excel-td excel-num bg-slate-50/50">
                            <span className="text-slate-700 font-black">{formatMoney(t.balance)}</span>
                          </td>

                          {/* Memo */}
                          <td 
                            onClick={() => handleCellClick(t.id, 'memo')}
                            className={`excel-td ${currentUser === '김봉정' ? 'excel-cell-editable' : ''} ${isEditing('memo') ? 'excel-cell-editing' : ''}`}
                          >
                            {isEditing('memo') ? (
                              <input
                                type="text"
                                defaultValue={t.memo || ''}
                                autoFocus
                                onBlur={(e) => {
                                  handleCellChange(t.id, 'memo', e.target.value);
                                  setEditingCell(null);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    handleCellChange(t.id, 'memo', e.currentTarget.value);
                                    setEditingCell(null);
                                  }
                                }}
                                className="excel-input"
                              />
                            ) : (
                              <span className="text-slate-500 italic text-[11px] truncate block max-w-[200px]" title={t.memo}>
                                {t.memo || '—'}
                              </span>
                            )}
                          </td>

                          {/* Row Actions */}
                          {currentUser === '김봉정' && (
                            <td className="excel-td text-center">
                              <button
                                onClick={() => handleExcelDeleteRow(t.id)}
                                className="excel-action-btn excel-action-btn-delete flex items-center justify-center mx-auto"
                                title="행 삭제"
                              >
                                <span className="material-icons-round text-xs">delete</span>
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* ======================= MEMBERS VIEW ======================= */}
      {mainView === 'members' && (
        <div className="flex-1 flex flex-col">
          <div className="jot-page px-5 pt-4 pb-4">
            <div className="flex justify-end mb-4">
              <div className="jot-tab-shell flex p-1">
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
                  <div className="jot-panel text-center py-12">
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
                    <div key={item.name} className="jot-card p-4 flex items-center justify-between">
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
                    <div key={stat.name} className={`jot-card overflow-hidden transition-all duration-300 ${isExpanded ? 'ring-2 ring-[#03C75A]/15' : ''}`}>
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

                      {/* Expanded Monthly Grid */}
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
      )}
    </div>
  );
}
