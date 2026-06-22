import React from 'react';

interface UsageGuideProps {
    onClose: () => void;
}

export default function UsageGuide({ onClose }: UsageGuideProps) {
    const [activeTab, setActiveTab] = React.useState('ledger');

    const tabs = [
        { id: 'ledger', label: '장부 확인', icon: 'account_balance_wallet' },
        { id: 'ai', label: '봉구 비서', icon: 'psychology' },
        { id: 'claim', label: '청구하기', icon: 'receipt_long' },
        { id: 'vote', label: '투표참여', icon: 'how_to_vote' },
    ];

    const renderContent = () => {
        switch (activeTab) {
            case 'ledger':
                return (
                    <div className="space-y-4 animate-fade-in">
                        <div className="relative mb-4 h-32 rounded-3xl bg-gradient-to-br from-orange-400 to-amber-500 overflow-hidden shadow-lg sm:h-48">
                            <div className="absolute inset-0 opacity-20 flex items-center justify-center pointer-events-none">
                                <span className="material-icons-round text-[140px]">savings</span>
                            </div>
                            <div className="absolute inset-0 flex flex-col justify-end p-3 sm:p-6">
                                <h4 className="text-white text-lg font-black leading-tight sm:text-2xl">투명한 회계 장부<br />실시간 확인</h4>
                            </div>
                        </div>
                        <div className="space-y-4">
                            <div className="flex gap-4 items-start">
                                <div className="w-8 h-8 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center shrink-0 font-bold">1</div>
                                <p className="text-gray-700 font-semibold leading-relaxed">하단 <span className="text-orange-600">장부 보기</span> 탭을 누르면 전체 입출금 내역을 볼 수 있습니다.</p>
                            </div>
                            <div className="flex gap-4 items-start">
                                <div className="w-8 h-8 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center shrink-0 font-bold">2</div>
                                <p className="text-gray-700 font-semibold leading-relaxed">상단 필터에서 <span className="text-orange-600 font-bold">내 이름</span>만 골라보거나, 기간별 검색이 가능합니다.</p>
                            </div>
                            <div className="flex gap-4 items-start">
                                <div className="w-8 h-8 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center shrink-0 font-bold">3</div>
                                <p className="text-gray-700 font-semibold leading-relaxed">잔액 현황은 매일 자정 자동으로 업데이트됩니다.</p>
                            </div>
                        </div>
                    </div>
                );
            case 'ai':
                return (
                    <div className="space-y-6 animate-fade-in">
                        <div className="relative mb-4 h-32 rounded-3xl bg-gradient-to-br from-indigo-500 to-blue-600 overflow-hidden shadow-lg sm:h-48">
                            <div className="absolute inset-0 opacity-20 flex items-center justify-center pointer-events-none">
                                <span className="material-icons-round text-[140px]">auto_awesome</span>
                            </div>
                            <div className="absolute inset-0 flex flex-col justify-end p-3 sm:p-6">
                                <h4 className="text-white text-lg font-black leading-tight sm:text-2xl">똑똑한 비서<br />봉구 활용법</h4>
                            </div>
                        </div>
                        <div className="bg-indigo-50 p-5 rounded-2xl border border-indigo-100">
                            <p className="text-xs font-black text-indigo-400 uppercase mb-3 tracking-widest">이렇게 물어보세요!</p>
                            <div className="space-y-3">
                                <div className="jot-card p-3 text-sm font-bold text-gray-700">"봉구야, 내 미납금 얼마야?"</div>
                                <div className="jot-card p-3 text-sm font-bold text-gray-700">"3월 정기 모임 언제야?"</div>
                                <div className="jot-card p-3 text-sm font-bold text-gray-700">"지난달 소고기에 얼마 썼어?"</div>
                            </div>
                        </div>
                        <p className="text-sm text-gray-500 font-semibold leading-relaxed text-center px-4">
                            홈 화면 하단의 <b>'봉구야'</b> 버튼을 눌러 채팅창에서 바로 대화할 수 있습니다.
                        </p>
                    </div>
                );
            case 'claim':
                return (
                    <div className="space-y-6 animate-fade-in">
                        <div className="relative mb-4 h-32 rounded-3xl bg-gradient-to-br from-blue-400 to-cyan-500 overflow-hidden shadow-lg sm:h-48">
                            <div className="absolute inset-0 opacity-20 flex items-center justify-center pointer-events-none">
                                <span className="material-icons-round text-[140px]">camera_alt</span>
                            </div>
                            <div className="absolute inset-0 flex flex-col justify-end p-3 sm:p-6">
                                <h4 className="text-white text-lg font-black leading-tight sm:text-2xl">영수증 촬영하고<br />편하게 정산받기</h4>
                            </div>
                        </div>
                        <div className="space-y-5">
                            <div className="flex items-center gap-4 bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
                                <span className="material-icons-round text-3xl text-blue-500">upload_file</span>
                                <p className="text-sm font-bold text-gray-700">커뮤니티 내 '영수증' 탭 클릭</p>
                            </div>
                            <div className="flex items-center gap-4 bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
                                <span className="material-icons-round text-3xl text-blue-500">add_a_photo</span>
                                <p className="text-sm font-bold text-gray-700">영수증 사진을 찍어 업로드</p>
                            </div>
                            <div className="flex items-center gap-4 bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
                                <span className="material-icons-round text-3xl text-blue-500">task_alt</span>
                                <p className="text-sm font-bold text-gray-700">자동 분석 시스템으로 금액 확인</p>
                            </div>
                        </div>
                    </div>
                );
            case 'vote':
                return (
                    <div className="space-y-6 animate-fade-in">
                        <div className="relative mb-4 h-32 rounded-3xl bg-gradient-to-br from-pink-400 to-rose-500 overflow-hidden shadow-lg sm:h-48">
                            <div className="absolute inset-0 opacity-20 flex items-center justify-center pointer-events-none">
                                <span className="material-icons-round text-[140px]">how_to_vote</span>
                            </div>
                            <div className="absolute inset-0 flex flex-col justify-end p-3 sm:p-6">
                                <h4 className="text-white text-lg font-black leading-tight sm:text-2xl">다중 선택으로<br />진행되는 모임 투표</h4>
                            </div>
                        </div>
                        <div className="bg-pink-50 p-6 rounded-3xl border border-pink-100 space-y-4">
                            <h5 className="font-black text-pink-600">📅 모임 일정 잡기</h5>
                            <p className="text-sm text-gray-700 leading-relaxed font-semibold">
                                투표하기 버튼을 눌러 달력에서 <b>원하는 모든 날짜</b>를 선택하세요.
                            </p>
                            <ul className="text-xs text-pink-700 font-bold space-y-2 opacity-80">
                                <li>• 한 번에 여러 날짜 중복 투표 가능</li>
                                <li>• 투표 종료 시 확정 일정은 자동 공지 등록</li>
                                <li>• 내가 투표한 내용 취소 및 수정 가능</li>
                            </ul>
                        </div>
                    </div>
                );
            default:
                return null;
        }
    };

    return (
        <div className="jot-page fixed inset-0 z-[150] flex flex-col animate-fade-in-up">
            <header className="jot-panel mx-2 mt-2 flex h-14 shrink-0 items-center justify-between px-3 sm:h-20 sm:mx-3 sm:mt-3 sm:px-6">
                <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-slate-950 text-[#FEE500] shadow-xl sm:h-12 sm:w-12">
                        <span className="material-icons-round text-lg sm:text-2xl">menu_book</span>
                    </div>
                    <div>
                        <h2 className="font-black text-gray-900 text-base sm:text-xl">사용 가이드</h2>
                        <p className="text-[9px] text-gray-400 font-black uppercase tracking-widest sm:text-[10px]">Jot Official manual</p>
                    </div>
                </div>
                <button
                    onClick={onClose}
                    className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gray-100 transition-all hover:bg-gray-200 active:scale-90 sm:h-12 sm:w-12"
                >
                    <span className="material-icons-round text-lg text-gray-600 sm:text-2xl">close</span>
                </button>
            </header>

            <div className="flex-1 overflow-y-auto no-scrollbar">
                {/* Tabs */}
                <div className="sticky top-0 z-20 mx-2 mt-2 flex gap-1.5 overflow-x-auto rounded-[18px] border-2 border-[#FEE500] bg-[#FFF8B5] px-2 py-2 backdrop-blur-md no-scrollbar sm:mx-3 sm:mt-3 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-4 sm:py-3">
                    {tabs.map((tab) => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`flex min-w-[75px] flex-1 flex-col items-center justify-center rounded-lg p-1.5 transition-all sm:min-w-0 sm:rounded-xl sm:p-2 ${activeTab === tab.id
                                ? 'bg-slate-950 text-[#FEE500] shadow-lg'
                                : 'bg-white text-slate-500 hover:bg-[#F7FBF8]'
                                }`}
                        >
                            <span className="material-icons-round text-base sm:text-lg mb-0.5 sm:mb-1">{tab.icon}</span>
                            <span className="text-[9px] font-black leading-tight text-center sm:text-[10px]">{tab.label}</span>
                        </button>
                    ))}
                </div>

                <div className="p-3 sm:p-6">
                    {renderContent()}
                </div>

                <div className="px-3 py-6 text-center sm:px-6 sm:py-10">
                    <p className="text-[10px] text-gray-300 font-black tracking-tighter uppercase italic sm:text-[11px]">
                        © 2026 Jot Service Team. All Rights Reserved.
                    </p>
                </div>
            </div>

            <div className="border-t border-gray-100 bg-white p-3 sm:p-6">
                <button
                    onClick={onClose}
                    className="flex w-full items-center justify-center gap-3 rounded-[24px] bg-gray-900 py-3 text-sm font-black text-white shadow-2xl shadow-gray-200 transition-all active:scale-95 sm:py-5 sm:text-lg"
                >
                    이해했습니다
                    <span className="material-icons-round">arrow_forward</span>
                </button>
            </div>
        </div>
    );
}
