import React, { useState, useMemo } from 'react';
import { Transaction, Notice, Event } from '../types';
import { parseTransactionDate } from '../services/analysisService';

interface CalendarViewProps {
    transactions: Transaction[];
    notices: Notice[];
    events: Event[];
    onClose: () => void;
    currentUser: string;
    isAdmin: boolean;
    getVerifiedAdminPassword: (options?: { forcePrompt?: boolean; promptMessage?: string }) => Promise<string | null>;
    onRefreshEvents: () => void;
}

export default function CalendarView({
    transactions,
    notices,
    events,
    onClose,
    currentUser,
    isAdmin,
    getVerifiedAdminPassword,
    onRefreshEvents
}: CalendarViewProps) {
    const [currentDate, setCurrentDate] = useState(new Date());
    const [selectedDay, setSelectedDay] = useState<number | null>(new Date().getDate());

    const handleDeleteEvent = async (eventId: number) => {
        const verifiedPassword = await getVerifiedAdminPassword({
            forcePrompt: true,
            promptMessage: '일정을 삭제하려면 관리자 비밀번호를 입력해주세요.'
        });
        if (!verifiedPassword) return;
        if (!confirm('이 이벤트를 삭제하시겠습니까?')) return;
        try {
            const res = await fetch(`/api/events?id=${eventId}`, {
                method: 'DELETE',
                headers: {
                    Authorization: verifiedPassword
                }
            });
            if (res.ok) {
                alert('삭제되었습니다.');
                onRefreshEvents();
            } else {
                alert('삭제 실패');
            }
        } catch (e) {
            alert('오류 발생');
        }
    };

    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDayOfMonth = new Date(year, month, 1).getDay();

    const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
    const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));

    // Map events to dates
    const eventsByDate = useMemo(() => {
        const map: Record<number, { transactions: Transaction[], notices: Notice[], events: Event[] }> = {};

        // Transactions
        transactions.forEach(tx => {
            const parsed = parseTransactionDate(tx.date);
            if (parsed && parsed.year === year && parsed.month === month + 1) {
                if (!map[parsed.day]) map[parsed.day] = { transactions: [], notices: [], events: [] };
                map[parsed.day].transactions.push(tx);
            }
        });

        // Notices
        notices.forEach(notice => {
            const parsed = parseTransactionDate(notice.date);
            if (parsed && parsed.year === year && parsed.month === month + 1) {
                if (!map[parsed.day]) map[parsed.day] = { transactions: [], notices: [], events: [] };
                map[parsed.day].notices.push(notice);
            }
        });

        // Events
        events.forEach(evt => {
            const parsed = parseTransactionDate(evt.date);
            if (parsed && parsed.year === year && parsed.month === month + 1) {
                if (!map[parsed.day]) map[parsed.day] = { transactions: [], notices: [], events: [] };
                map[parsed.day].events.push(evt);
            }
        });

        return map;
    }, [transactions, notices, events, year, month]);

    const selectedEvents = selectedDay ? eventsByDate[selectedDay] : null;

    const [newEventTitle, setNewEventTitle] = useState('');
    const [isSaving, setIsSaving] = useState(false);

    const handleAddEvent = async () => {
        if (!isAdmin) {
            alert('관리자(김봉정)만 일정을 등록할 수 있습니다.');
            return;
        }
        if (!selectedDay) return;
        if (!newEventTitle.trim()) {
            alert('이벤트 내용을 입력해주세요.');
            return;
        }

        const verifiedPassword = await getVerifiedAdminPassword({
            forcePrompt: true,
            promptMessage: '일정을 등록하려면 관리자 비밀번호를 입력해주세요.'
        });
        if (!verifiedPassword) {
            return;
        }

        setIsSaving(true);
        try {
            const dateStr = `${year}.${String(month + 1).padStart(2, '0')}.${String(selectedDay).padStart(2, '0')}`;
            const res = await fetch('/api/events', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: verifiedPassword
                },
                body: JSON.stringify({
                    date: dateStr,
                    title: newEventTitle,
                    user: currentUser || '비회원'
                })
            });

            if (res.ok) {
                setNewEventTitle('');
                onRefreshEvents();
                alert('일정이 등록되었습니다.');
            } else {
                alert('등록 실패');
            }
        } catch (e) {
            alert('오류 발생');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="absolute inset-0 z-[80] bg-white flex flex-col animate-fade-in-up">
            {/* Header */}
            <header className="h-14 bg-gradient-to-r from-indigo-600 to-purple-600 flex items-center justify-between px-4 shrink-0 text-white shadow-md">
                <div className="flex items-center gap-2">
                    <span className="material-icons-round text-xl">calendar_month</span>
                    <span className="text-sm font-bold">활동 달력</span>
                </div>
                <button onClick={onClose} className="w-10 h-10 flex items-center justify-center rounded-xl bg-white/20 hover:bg-white/30 transition-all">
                    <span className="material-icons-round text-2xl">close</span>
                </button>
            </header>

            <div className="flex-1 overflow-y-auto p-4 pb-10 space-y-6 bg-gray-50 no-scrollbar">
                {/* Calendar Card */}
                <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100">
                    <div className="flex items-center justify-between mb-6">
                        <h2 className="text-lg font-extrabold text-gray-800">{year}년 {month + 1}월</h2>
                        <div className="flex gap-2">
                            <button onClick={prevMonth} className="w-9 h-9 rounded-xl bg-gray-50 flex items-center justify-center text-gray-600 hover:bg-gray-100 transition-colors">
                                <span className="material-icons-round">chevron_left</span>
                            </button>
                            <button onClick={nextMonth} className="w-9 h-9 rounded-xl bg-gray-50 flex items-center justify-center text-gray-600 hover:bg-gray-100 transition-colors">
                                <span className="material-icons-round">chevron_right</span>
                            </button>
                        </div>
                    </div>

                    <div className="grid grid-cols-7 gap-y-3 text-center">
                        {['일', '월', '화', '수', '목', '금', '토'].map((d, i) => (
                            <span key={d} className={`text-[10px] font-black mb-2 ${i === 0 ? 'text-red-400' : 'text-gray-400'}`}>{d}</span>
                        ))}
                        {Array(firstDayOfMonth).fill(null).map((_, i) => <div key={`empty-${i}`} />)}
                        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(day => {
                            const events = eventsByDate[day];
                            const isSelected = selectedDay === day;
                            const hasDeposit = events?.transactions.some(tx => tx.deposit > 0);
                            const hasWithdrawal = events?.transactions.some(tx => tx.withdrawal > 0);
                            const hasNotice = events?.notices.length > 0;
                            const hasEvent = events?.events.length > 0;

                            return (
                                <button
                                    key={day}
                                    onClick={() => setSelectedDay(day)}
                                    className={`relative aspect-square flex flex-col items-center justify-center rounded-2xl transition-all duration-200
                    ${isSelected ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200 scale-110 z-10' : 'text-gray-700 hover:bg-gray-100'}
                  `}
                                >
                                    <span className="text-xs font-bold leading-none">{day}</span>
                                    <div className="flex gap-0.5 mt-1">
                                        {hasDeposit && <div className={`w-1 h-1 rounded-full ${isSelected ? 'bg-white' : 'bg-blue-500'}`} />}
                                        {hasWithdrawal && <div className={`w-1 h-1 rounded-full ${isSelected ? 'bg-white' : 'bg-red-500'}`} />}
                                        {hasNotice && <div className={`w-1 h-1 rounded-full ${isSelected ? 'bg-white' : 'bg-purple-500'}`} />}
                                        {hasEvent && <div className={`w-1 h-1 rounded-full ${isSelected ? 'bg-white' : 'bg-pink-500'}`} />}
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Event Addition Form */}
                {selectedDay && isAdmin && (
                    <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100 animate-fade-in">
                        <label className="text-xs font-bold text-gray-400 mb-3 block">{month + 1}월 {selectedDay}일 일정 추가</label>
                        <div className="flex gap-2">
                            <input
                                type="text"
                                value={newEventTitle}
                                onChange={e => setNewEventTitle(e.target.value)}
                                placeholder="어떤 활동인가요?"
                                className="flex-1 h-12 px-4 rounded-xl bg-gray-50 border border-gray-100 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none transition-all text-sm font-medium"
                                onKeyDown={e => e.key === 'Enter' && handleAddEvent()}
                            />
                            <button
                                onClick={handleAddEvent}
                                disabled={isSaving || !newEventTitle.trim()}
                                className="w-12 h-12 bg-indigo-600 text-white rounded-xl flex items-center justify-center shadow-lg shadow-indigo-100 disabled:opacity-50 active:scale-95 transition-all"
                            >
                                <span className="material-icons-round">add</span>
                            </button>
                        </div>
                    </div>
                )}

                {selectedDay && !isAdmin && (
                    <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100 animate-fade-in">
                        <p className="text-sm font-bold text-gray-700">일정 등록은 관리자 김봉정만 할 수 있습니다.</p>
                        <p className="mt-2 text-xs text-gray-400">회원은 일정과 공지, 장부 기록을 조회만 할 수 있습니다.</p>
                    </div>
                )}

                {/* Selected Day Details */}
                <div className="space-y-3">
                    <h3 className="text-sm font-black text-gray-800 flex items-center gap-2 px-1">
                        <span className="w-1.5 h-4 bg-indigo-500 rounded-full"></span>
                        {selectedDay}일 상세 내역
                    </h3>

                    {!selectedEvents || (selectedEvents.transactions.length === 0 && selectedEvents.notices.length === 0 && selectedEvents.events.length === 0) ? (
                        <div className="bg-white rounded-3xl p-8 text-center border border-dashed border-gray-200">
                            <div className="w-12 h-12 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-3">
                                <span className="material-icons-round text-gray-300">event_busy</span>
                            </div>
                            <p className="text-gray-400 text-xs font-medium">등록된 일정이 없습니다.</p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {/* Notices First */}
                            {selectedEvents.notices.map(notice => (
                                <div key={notice.id} className="bg-purple-50 border border-purple-100 rounded-3xl p-5 shadow-sm">
                                    <div className="flex items-center gap-2 mb-2 text-purple-600">
                                        <span className="material-icons-round text-sm">campaign</span>
                                        <span className="text-[10px] font-black uppercase tracking-widest">공지사항</span>
                                    </div>
                                    <p className="text-[13px] text-gray-700 font-bold leading-relaxed">{notice.content}</p>
                                </div>
                            ))}

                            {/* Events */}
                            {selectedEvents.events.map(evt => (
                                <div key={evt.id} className="bg-pink-50 border border-pink-100 rounded-3xl p-5 shadow-sm">
                                    <div className="flex items-center justify-between mb-2">
                                        <div className="flex items-center gap-2 text-pink-600">
                                            <span className="material-icons-round text-sm">celebration</span>
                                            <span className="text-[10px] font-black uppercase tracking-widest">이벤트</span>
                                        </div>
                                        {isAdmin && (
                                            <button
                                                onClick={() => handleDeleteEvent(evt.id)}
                                                className="w-8 h-8 rounded-lg bg-white/50 hover:bg-red-50 text-red-500 transition-colors flex items-center justify-center"
                                                title="삭제"
                                            >
                                                <span className="material-icons-round text-sm">delete</span>
                                            </button>
                                        )}
                                    </div>
                                    <p className="text-[13px] text-gray-800 font-black leading-relaxed">{evt.title}</p>
                                    <div className="flex items-center gap-1 mt-2">
                                        <div className="w-4 h-4 rounded-full bg-pink-200 flex items-center justify-center overflow-hidden">
                                            <span className="material-icons-round text-[10px] text-pink-600">person</span>
                                        </div>
                                        <span className="text-[10px] text-gray-400 font-bold">{evt.user}</span>
                                    </div>
                                </div>
                            ))}

                            {/* Transactions */}
                            {selectedEvents.transactions.map(tx => {
                                const isDeposit = tx.deposit > 0;
                                return (
                                    <div key={tx.id} className="bg-white rounded-3xl p-5 border border-gray-100 flex justify-between items-center shadow-sm">
                                        <div className="flex flex-col gap-1 min-w-0 mr-4">
                                            <span className="text-sm font-black text-gray-800 leading-tight whitespace-normal break-all">{tx.content}</span>
                                            <div className="flex items-center gap-1.5">
                                                <span className={`text-[9px] font-black px-2 py-0.5 rounded-md ${isDeposit ? 'bg-blue-50 text-blue-600' : 'bg-red-50 text-red-600'}`}>
                                                    {isDeposit ? '입금' : '지출'}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <p className={`text-md font-black ${isDeposit ? 'text-blue-600' : 'text-rose-500'}`}>
                                                {isDeposit ? '+' : '-'}₩{new Intl.NumberFormat('ko-KR').format(isDeposit ? tx.deposit : tx.withdrawal)}
                                            </p>
                                            <p className="text-[10px] text-gray-400 font-bold opacity-70">잔액 ₩{tx.balance.toLocaleString()}</p>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
