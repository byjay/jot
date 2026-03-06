import React, { useState, useEffect } from 'react';

interface Claim {
    id: number;
    user: string;
    content: string;
    amount: number;
    receipt_url?: string;
    status: 'PENDING' | 'COMPLETED';
    created_at: number;
}

export default function ClaimModal({ onClose }: { onClose: () => void }) {
    const [content, setContent] = useState('');
    const [amount, setAmount] = useState('');
    const [receipt, setReceipt] = useState<string>('');
    const [claims, setClaims] = useState<Claim[]>([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        fetchClaims();
    }, []);

    const fetchClaims = async () => {
        try {
            const res = await fetch('/api/claims');
            if (res.ok) {
                const data = await res.json() as Claim[];
                setClaims(data);
            }
        } catch (err) {
            console.error(err);
        }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setReceipt(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleSubmit = async () => {
        if (!content || !amount) {
            alert("내역과 금액을 입력해주세요.");
            return;
        }

        setLoading(true);
        try {
            const res = await fetch('/api/claims', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    user: '김봉정',
                    content,
                    amount: parseInt(amount),
                    receipt_url: receipt
                })
            });

            if (res.ok) {
                setContent('');
                setAmount('');
                setReceipt('');
                fetchClaims();
            } else {
                const err = await res.json() as any;
                alert(`제출 실패: ${err.error}`);
            }
        } catch (err) {
            alert("제출 중 오류가 발생했습니다.");
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateStatus = async (id: number) => {
        try {
            const res = await fetch('/api/claims', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id, status: 'COMPLETED' })
            });

            if (res.ok) {
                fetchClaims();
            }
        } catch (err) {
            alert("상태 업데이트 실패");
        }
    };

    return (
        <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center animate-fade-in p-4">
            <div className="bg-white w-full max-w-md rounded-t-[32px] sm:rounded-[32px] overflow-hidden flex flex-col max-h-[90vh] shadow-2xl animate-fade-in-up">
                {/* Header */}
                <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gradient-to-r from-blue-500 to-indigo-600 text-white">
                    <div className="flex items-center gap-2">
                        <span className="material-icons-round">receipt_long</span>
                        <h2 className="text-xl font-bold">영수증 청구</h2>
                    </div>
                    <button onClick={onClose} className="w-10 h-10 flex items-center justify-center rounded-xl bg-white/20 hover:bg-white/30 transition-colors">
                        <span className="material-icons-round">close</span>
                    </button>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                    {/* Form */}
                    <div className="space-y-4">
                        <div>
                            <label className="text-xs font-bold text-gray-400 mb-1 block">청구 내역</label>
                            <input
                                type="text"
                                value={content}
                                onChange={e => setContent(e.target.value)}
                                placeholder="어떤 지출인가요?"
                                className="w-full h-12 px-4 rounded-xl bg-gray-50 border border-gray-100 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition-all text-sm font-medium"
                            />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-gray-400 mb-1 block">청구 금액</label>
                            <input
                                type="number"
                                value={amount}
                                onChange={e => setAmount(e.target.value)}
                                placeholder="지출된 금액을 입력하세요"
                                className="w-full h-12 px-4 rounded-xl bg-gray-50 border border-gray-100 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition-all text-sm font-bold text-blue-600"
                            />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-gray-400 mb-1 block">영수증 첨부</label>
                            <div className="relative">
                                <input
                                    type="file"
                                    accept="image/*"
                                    onChange={handleFileChange}
                                    className="hidden"
                                    id="receipt-upload"
                                />
                                <label htmlFor="receipt-upload" className="flex flex-col items-center justify-center w-full h-24 rounded-xl border-2 border-dashed border-gray-200 bg-gray-50 hover:bg-gray-100 cursor-pointer transition-colors overflow-hidden">
                                    {receipt ? (
                                        <img src={receipt} alt="Preview" className="w-full h-full object-cover" />
                                    ) : (
                                        <>
                                            <span className="material-icons-round text-3xl text-gray-300">add_a_photo</span>
                                            <span className="text-[10px] font-bold text-gray-400 mt-1">이미지 업로드</span>
                                        </>
                                    )}
                                </label>
                            </div>
                        </div>
                        <button
                            onClick={handleSubmit}
                            disabled={loading}
                            className="w-full h-14 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-bold text-lg shadow-lg shadow-blue-200 transition-all active:scale-[0.98] disabled:opacity-50"
                        >
                            {loading ? "등록 중..." : "청구하기"}
                        </button>
                    </div>

                    <div className="h-px bg-gray-100 my-2" />

                    {/* History List */}
                    <div>
                        <h3 className="text-sm font-bold text-gray-800 mb-4 flex items-center gap-2">
                            <span className="material-icons-round text-blue-500 text-lg">history</span>
                            최근 청구 내역
                        </h3>
                        <div className="space-y-3">
                            {claims.length > 0 ? (
                                claims.map(c => (
                                    <div key={c.id} className="p-4 rounded-2xl bg-gray-50 border border-gray-100">
                                        <div className="flex justify-between items-start mb-2">
                                            <div>
                                                <p className="text-sm font-bold text-gray-800">{c.content}</p>
                                                <p className="text-[10px] text-gray-400 font-medium">
                                                    {new Date(c.created_at).toLocaleDateString()} · Charged to {c.user}
                                                </p>
                                            </div>
                                            <span className={`text-[10px] px-2 py-1 rounded-lg font-bold ${c.status === 'COMPLETED' ? 'bg-green-100 text-green-600' : 'bg-orange-100 text-orange-600'
                                                }`}>
                                                {c.status === 'COMPLETED' ? '입금완료' : '청구함'}
                                            </span>
                                        </div>
                                        <div className="flex justify-between items-center">
                                            <p className="text-md font-extrabold text-blue-600">
                                                ₩{new Intl.NumberFormat('ko-KR').format(c.amount)}
                                            </p>
                                            {c.status === 'PENDING' && (
                                                <button
                                                    onClick={() => handleUpdateStatus(c.id)}
                                                    className="text-[10px] font-bold text-blue-500 hover:underline"
                                                >
                                                    입금완료 처리
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <p className="text-xs text-center text-gray-300 py-4 font-bold">청구 내역이 없습니다.</p>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
