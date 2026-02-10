import React, { useState } from 'react';
import CalendarView from './CalendarView';
import { Transaction, Notice } from '../types';
import { getNotices } from '../services/storage';

interface HomeGridProps {
    onNavigate: (tab: 'ledger' | 'stats' | 'community' | 'admin') => void;
    isAdmin: boolean;
    transactions: Transaction[];
}

export default function HomeGrid({ onNavigate, isAdmin, transactions }: HomeGridProps) {
    const [showCalendar, setShowCalendar] = useState(false);

    const mainItems = [
        { id: 'ledger', label: '장부 보기', icon: 'account_balance_wallet', color: 'bg-gradient-to-br from-orange-400 to-rose-500', sub: '사이좋계' },
        // { id: 'stats', label: '통계 분석', icon: 'pie_chart', color: 'bg-gradient-to-br from-blue-500 to-indigo-600', sub: '자산현황' },  // 일시 제거
        { id: 'community', label: '소통 광장', icon: 'forum', color: 'bg-gradient-to-br from-emerald-400 to-teal-600', sub: '공지/영수증' },
    ];

    if (isAdmin) {
        mainItems.push({ id: 'admin', label: '관리자', icon: 'admin_panel_settings', color: 'bg-gray-700', sub: '설정' });
    }

    const subApps = [
        { id: 'event', label: '이벤트', icon: 'celebration', color: 'text-pink-500', bg: 'bg-pink-50' },
        { id: 'tax', label: '정산', icon: 'calculate', color: 'text-green-500', bg: 'bg-green-50' },
        { id: 'schedule', label: '일정', icon: 'calendar_today', color: 'text-purple-500', bg: 'bg-purple-50', action: () => setShowCalendar(true) },
        { id: 'more', label: '더보기', icon: 'add', color: 'text-gray-400', bg: 'bg-gray-100' },
    ];

    return (
        <div className="p-5 space-y-8 animate-fade-in relative">
            {/* Main Big Cards */}
            <div>
                <h2 className="text-lg font-extrabold text-gray-800 mb-4 px-1">자주 쓰는 메뉴</h2>
                <div className="grid grid-cols-2 gap-4">
                    {mainItems.map((item) => (
                        <button
                            key={item.id}
                            onClick={() => onNavigate(item.id as any)}
                            className={`${item.color} text-white p-5 rounded-3xl shadow-lg shadow-gray-200 hover:shadow-xl transition-all active:scale-95 flex flex-col justify-between h-36 relative overflow-hidden group`}
                        >
                            <div className="absolute top-0 right-0 p-4 opacity-20 group-hover:scale-110 transition-transform">
                                <span className="material-icons-round text-6xl">{item.icon}</span>
                            </div>
                            <div className="relative z-10 flex justify-between items-start w-full">
                                <span className="text-xs font-medium opacity-80 bg-black/10 px-2 py-0.5 rounded-full">{item.sub}</span>
                            </div>
                            <div className="relative z-10 text-left">
                                <span className="material-icons-round text-3xl mb-2 block">{item.icon}</span>
                                <span className="text-lg font-bold">{item.label}</span>
                            </div>
                        </button>
                    ))}
                </div>
            </div>

            {/* Sub Apps Grid */}
            <div>
                <h2 className="text-lg font-extrabold text-gray-800 mb-4 px-1">생활 편의</h2>
                <div className="grid grid-cols-4 gap-3">
                    {subApps.map((app) => (
                        <button key={app.id} onClick={app.action} className="flex flex-col items-center gap-2 group">
                            <div className={`w-14 h-14 ${app.bg} rounded-2xl flex items-center justify-center transition-transform group-active:scale-90 shadow-sm border border-black/5`}>
                                <span className={`material-icons-round text-2xl ${app.color}`}>{app.icon}</span>
                            </div>
                            <span className="text-xs font-medium text-gray-600">{app.label}</span>
                        </button>
                    ))}
                </div>
            </div>

            {/* Banner */}
            <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl p-4 text-white shadow-lg shadow-blue-500/20 flex items-center justify-between">
                <div>
                    <span className="text-[10px] font-bold bg-white/20 px-1.5 py-0.5 rounded mb-1 inline-block">NOTICE</span>
                    <p className="font-bold text-sm">이번 달 모임 공지 확인하기</p>
                </div>
                <span className="material-icons-round">arrow_forward</span>
            </div>

            {/* Calendar View Modal */}
            {showCalendar && (
                <CalendarView
                    transactions={transactions}
                    notices={getNotices()}
                    onClose={() => setShowCalendar(false)}
                />
            )}
        </div>
    );
}
