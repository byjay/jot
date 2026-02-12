import React, { useState } from 'react';
import CalendarView from './CalendarView';
import UsageGuide from './UsageGuide';
import { Transaction, Notice, Event } from '../types';
import AdComponent from './AdComponent';

interface HomeGridProps {
    onNavigate: (tab: 'ledger' | 'stats' | 'community' | 'admin') => void;
    onShowClaims: () => void;
    isAdmin: boolean;
    transactions: Transaction[];
    loginName: string;
    onStartAI: (message: string) => void;
    events: Event[];
    showCalendar: boolean;
    setShowCalendar: (show: boolean) => void;
    showSettlement: boolean;
    setShowSettlement: (show: boolean) => void;
    showUsage: boolean;
    setShowUsage: (show: boolean) => void;
    notices: Notice[];
}

export default function HomeGrid({
    onNavigate,
    onShowClaims,
    isAdmin,
    transactions,
    loginName,
    onStartAI,
    events,
    showCalendar,
    setShowCalendar,
    showSettlement,
    setShowSettlement,
    showUsage,
    setShowUsage,
    notices
}: HomeGridProps) {


    const mainItems = [
        { id: 'ledger', label: '장부 보기', icon: 'account_balance_wallet', color: 'bg-gradient-to-br from-orange-400 to-rose-500', sub: '사이좋계' },
        { id: 'stats', label: '통계 분석', icon: 'pie_chart', color: 'bg-gradient-to-br from-blue-500 to-indigo-600', sub: '자산현황' },
        { id: 'community', label: '공지/영수증 등록', icon: 'forum', color: 'bg-gradient-to-br from-emerald-400 to-teal-600', sub: '공지/영수증' },
    ];

    if (isAdmin) {
        mainItems.push({ id: 'admin', label: '관리자', icon: 'admin_panel_settings', color: 'bg-gray-700', sub: '설정' });
    }

    const subApps = [
        { id: 'event', label: '이벤트', icon: 'celebration', color: 'text-pink-500', bg: 'bg-pink-50', action: () => setShowCalendar(true) },
        { id: 'vote', label: '투표하기', icon: 'how_to_vote', color: 'text-orange-500', bg: 'bg-orange-50', action: () => onNavigate('community') },
        { id: 'tax', label: '정산', icon: 'calculate', color: 'text-green-500', bg: 'bg-green-50', action: () => setShowSettlement(true) },
        { id: 'claim', label: '청구', icon: 'receipt_long', color: 'text-blue-500', bg: 'bg-blue-50', action: () => onShowClaims() },
        { id: 'guide', label: '매뉴얼', icon: 'menu_book', color: 'text-indigo-600', bg: 'bg-indigo-50', action: () => setShowUsage(true) },
        { id: 'ai', label: '봉구와 대화', icon: 'smart_toy', color: 'text-indigo-600', bg: 'bg-indigo-50', action: () => onStartAI('안녕 봉구야!') },
        { id: 'apk', label: '앱 설치', icon: 'download', color: 'text-purple-600', bg: 'bg-purple-50', action: () => alert('📱 APK 다운로드\n\n현재 앱 개발 중입니다.\n완료되는 대로 공지하겠습니다!') },
    ];

    return (
        <div className="p-5 space-y-8 animate-fade-in relative">
            {/* Main Big Cards */}
            <div>
                <div className="flex justify-between items-end mb-4 px-1">
                    <h2 className="text-lg font-extrabold text-gray-800">자주 쓰는 메뉴</h2>
                    <span className="text-[10px] text-gray-400 font-medium">최종입금내역업데이트기준일: 26.02.05</span>
                </div>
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
                {/* 2-Column Wide 'Mini Ad' Button */}
                <div className="mt-4 flex justify-center">
                    <div className="w-[180px] h-[64px] transition-transform active:scale-95">
                        <AdComponent slot="4436501938" format="horizontal" />
                    </div>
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

        </div>
    );
}
