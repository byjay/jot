import React from 'react';

interface UsageGuideProps {
    onClose: () => void;
}

export default function UsageGuide({ onClose }: UsageGuideProps) {
    const sections = [
        {
            title: "1. 가계부 확인하기",
            icon: "account_balance_wallet",
            color: "text-orange-500",
            bg: "bg-orange-50",
            content: "장부 보기 메뉴에서 우리 모임의 모든 입출금 내역을 실시간으로 확인할 수 있습니다. 필터 기능을 이용해 내 이름만 골라보거나 월별로 검색할 수도 있어요."
        },
        {
            title: "2. AI 봉구와 대화하기",
            icon: "psychology",
            color: "text-indigo-500",
            bg: "bg-indigo-50",
            content: "'봉구야' 버튼을 눌러보세요. '내 미납금 얼마야?', '이번 달 고기값 얼마 썼어?' 라고 물어보면 봉구가 똑똑하게 알려준답니다."
        },
        {
            title: "3. 영수증 청구하기",
            icon: "receipt_long",
            color: "text-blue-500",
            bg: "bg-blue-50",
            content: "공용 지출이 있었다면 영수증 사진을 찍어 바로 청구하세요. 총무님이 승인하면 자동으로 정산 리스트에 반영됩니다."
        },
        {
            title: "4. 일정 및 투표 참여",
            icon: "celebration",
            color: "text-pink-500",
            bg: "bg-pink-50",
            content: "모임 공지를 확인하고 투표에 참여하세요. 특히 모임 날짜 투표 기능을 통해 모두가 편한 날을 쉽게 정할 수 있습니다."
        }
    ];

    return (
        <div className="fixed inset-0 z-[150] bg-white flex flex-col animate-fade-in-up">
            <header className="h-16 bg-white border-b border-gray-100 flex items-center justify-between px-5 shrink-0 shadow-sm">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-200">
                        <span className="material-icons-round">menu_book</span>
                    </div>
                    <div>
                        <h2 className="font-extrabold text-gray-800">사용 가이드</h2>
                        <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">Jot Usage Guide</p>
                    </div>
                </div>
                <button
                    onClick={onClose}
                    className="w-11 h-11 flex items-center justify-center rounded-2xl bg-gray-100 hover:bg-gray-200 active:bg-gray-300 transition-all"
                >
                    <span className="material-icons-round text-2xl text-gray-600">close</span>
                </button>
            </header>

            <div className="flex-1 overflow-y-auto p-6 space-y-8 no-scrollbar bg-gray-50/50">
                <div className="text-center mb-4">
                    <h3 className="text-xl font-black text-gray-800 mb-2">사이좋계 장부, 이렇게 쓰세요!</h3>
                    <p className="text-sm text-gray-500">우리 모임의 투명하고 즐거운 자산 관리를 도와드립니다.</p>
                </div>

                <div className="space-y-4">
                    {sections.map((section, idx) => (
                        <div key={idx} className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 flex gap-4 items-start hover:shadow-md transition-shadow">
                            <div className={`w-14 h-14 ${section.bg} ${section.color} rounded-2xl flex items-center justify-center shrink-0 shadow-inner`}>
                                <span className="material-icons-round text-3xl">{section.icon}</span>
                            </div>
                            <div>
                                <h4 className="font-bold text-gray-800 text-lg mb-1">{section.title}</h4>
                                <p className="text-sm text-gray-600 leading-relaxed font-semibold opacity-80">{section.content}</p>
                            </div>
                        </div>
                    ))}
                </div>

                <div className="bg-blue-600 rounded-3xl p-8 text-white shadow-xl shadow-blue-200 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 blur-3xl rounded-full -mr-16 -mt-16"></div>
                    <div className="relative z-10 text-center">
                        <span className="material-icons-round text-5xl mb-3">volunteer_activism</span>
                        <h4 className="text-lg font-black mb-2">총무님을 도와주세요!</h4>
                        <p className="text-sm text-blue-50 font-medium leading-relaxed">
                            정확한 장부 관리를 위해 입금 시 본인 이름으로 입금해 주시고,<br />
                            궁금한 점은 언제든 AI 봉구에게 물어봐 주세요.
                        </p>
                    </div>
                </div>

                <div className="py-6 text-center">
                    <p className="text-[11px] text-gray-400 font-bold">© 2026 사이좋계 장부 Service. All Rights Reserved.</p>
                </div>
            </div>

            <div className="p-5 bg-white border-t border-gray-100">
                <button
                    onClick={onClose}
                    className="w-full py-4 bg-gray-900 text-white font-black rounded-2xl shadow-xl active:scale-95 transition-all text-lg"
                >
                    알겠습니다!
                </button>
            </div>
        </div>
    );
}
