import React, { useState, useMemo } from 'react';
import { Transaction, Notice, Event } from '../types';

interface CalendarViewProps {
    transactions: Transaction[];
    notices: Notice[];
    events: Event[];
    onClose: () => void;
    currentUser: string;
    onRefreshEvents: () => void;
}

export default function CalendarView({ transactions, notices, events, onClose, currentUser, onRefreshEvents }: CalendarViewProps) {
    const [currentDate, setCurrentDate] = useState(new Date());
    const [selectedDay, setSelectedDay] = useState<number | null>(new Date().getDate());
    const isAdmin = currentUser === '김봉정';

    const handleDeleteEvent = async (eventId: number) => {
        if (!confirm('이 이벤트를 삭제하시겠습니까?')) return;
        try {
            const res = await fetch(`/api/events?id=${eventId}`, { method: 'DELETE' });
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
        const yearShort = String(year).slice(2);
        const monthStr = String(month + 1).padStart(2, '0');
        const datePrefix = `${yearShort}.${monthStr}`;

        // Transactions
        transactions.forEach(tx => {
            if (tx.date.startsWith(datePrefix)) {
                const day = parseInt(tx.date.split('.')[2], 10);
                if (!map[day]) map[day] = { transactions: [], notices: [], events: [] };
                map[day].transactions.push(tx);
            }
        });

        // Notices
        notices.forEach(notice => {
            if (notice.date.startsWith(datePrefix)) {
                const day = parseInt(notice.date.split('.')[2], 10);
                if (!map[day]) map[day] = { transactions: [], notices: [], events: [] };
                map[day].notices.push(notice);
            }
        });

        // Events
        events.forEach(evt => {
            // Event date format: YYYY.MM.DD
            // Convert to YY.MM.DD check
            const evtYYMM = evt.date.slice(2, 7); // 2026.02.06 -> 26.02
            if (evtYYMM === datePrefix) {
                const day = parseInt(evt.date.split('.')[2], 10);
                if (!map[day]) map[day] = { transactions: [], notices: [], events: [] };
                map[day].events.push(evt);
            }
        });

        return map;
    }, [transactions, notices, events, year, month]);

    const selectedEvents = selectedDay ? eventsByDate[selectedDay] : null;

    return (
        <div className="absolute inset-0 z-[80] bg-white flex flex-col animate-fade-in-up">
            {/* Header */}
            <header className="h-14 bg-gradient-to-r from-indigo-600 to-purple-600 flex items-center justify-between px-4 shrink-0 text-white shadow-md">
                <div className="flex items-center gap-2">
                    <span className="material-icons-round">calendar_month</span>
                    <span className="font-bold">활동 달력</span>
                </div>
                <button onClick={onClose} className="p-2">
                    <span className="material-icons-round">close</span>
                </button>
            </header>

            <div className="flex-1 overflow-y-auto p-4 space-y-6 bg-gray-50 no-scrollbar">
                {/* Calendar Card */}
                <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100">
                    <div className="flex items-center justify-between mb-6">
                        <h2 className="text-lg font-extrabold text-gray-800">{year}년 {month + 1}월</h2>
                        <div className="flex gap-2">
                            <button onClick={prevMonth} className="w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center text-gray-600 hover:bg-gray-100">
                                <span className="material-icons-round text-sm">chevron_left</span>
                            </button>
                            <button onClick={nextMonth} className="w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center text-gray-600 hover:bg-gray-100">
                                <span className="material-icons-round text-sm">chevron_right</span>
                            </button>
                        </div>
                    </div>

                    <div className="grid grid-cols-7 gap-y-4 text-center">
                        {['일', '월', '화', '수', '목', '금', '토'].map((d, i) => (
                            <span key={d} className={`text-[10px] font-bold ${i === 0 ? 'text-red-400' : 'text-gray-400'}`}>{d}</span>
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
                                    className={`relative h-10 flex flex-col items-center justify-center rounded-xl transition-all
                    ${isSelected ? 'bg-indigo-600 text-white shadow-lg ring-4 ring-indigo-50' : 'text-gray-700 hover:bg-gray-50'}
                  `}
                                >
                                    <span className="text-xs font-bold">{day}</span>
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

                {/* Selected Day Details */}
                <div className="space-y-3">
                    <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2 pl-1">
                        <span className="w-1 h-4 bg-indigo-500 rounded-full"></span>
                        {selectedDay}일 활동 내역
                    </h3>

                    {!selectedEvents || (selectedEvents.transactions.length === 0 && selectedEvents.notices.length === 0 && selectedEvents.events.length === 0) ? (
                        <div className="bg-white rounded-2xl p-8 text-center border border-dashed border-gray-200">
                            <p className="text-gray-400 text-xs">일정이 없습니다.</p>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {/* Notices First */}
                            {selectedEvents.notices.map(notice => (
                                <div key={notice.id} className="bg-purple-50 border border-purple-100 rounded-2xl p-4">
                                    <div className="flex items-center gap-2 mb-1 text-purple-600">
                                        <span className="material-icons-round text-sm">campaign</span>
                                        <span className="text-[10px] font-bold uppercase tracking-wider">공지사항</span>
                                    </div>
                                    <p className="text-xs text-gray-700 font-medium leading-relaxed">{notice.content}</p>
                                </div>
                            ))}

                            {/* Events */}
                            {selectedEvents.events.map(evt => (
                                <div key={evt.id} className="bg-pink-50 border border-pink-100 rounded-2xl p-4">
                                    <div className="flex items-center justify-between mb-2">
                                        <div className="flex items-center gap-2 text-pink-600">
                                            <span className="material-icons-round text-sm">celebration</span>
                                            <span className="text-[10px] font-bold uppercase tracking-wider">이벤트</span>
                                        </div>
                                        {isAdmin && (
                                            <button
                                                onClick={() => handleDeleteEvent(evt.id)}
                                                className="p-1.5 rounded-lg hover:bg-red-100 text-red-500 transition-colors"
                                                title="삭제"
                                            >
                                                <span className="material-icons-round text-sm">delete</span>
                                            </button>
                                        )}
                                    </div>
                                    <p className="text-xs text-gray-700 font-medium leading-relaxed">{evt.title}</p>
                                    <p className="text-[10px] text-gray-400 mt-1">등록: {evt.user}</p>
                                </div>
                            ))}

                            {/* Transactions */}
                            {selectedEvents.transactions.map(tx => {
                                const isDeposit = tx.deposit > 0;
                                return (
                                    <div key={tx.id} className="bg-white rounded-2xl p-4 border border-gray-100 flex justify-between items-center shadow-sm">
                                        <div className="flex flex-col gap-0.5 min-w-0 mr-4">
                                            <span className="text-xs font-bold text-gray-800 truncate">{tx.content}</span>
                                            <span className="text-[10px] text-gray-400 font-medium">{tx.withdrawal > 0 ? '지출' : '입금'}</span>
                                        </div>
                                        <div className="text-right">
                                            <p className={`text-sm font-bold ${isDeposit ? 'text-blue-600' : 'text-red-500'}`}>
                                                {isDeposit ? '+' : '-'}₩{new Intl.NumberFormat('ko-KR').format(isDeposit ? tx.deposit : tx.withdrawal)}
                                            </p>
                                            <p className="text-[10px] text-gray-400 font-mono">잔액 ₩{tx.balance.toLocaleString()}</p>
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
