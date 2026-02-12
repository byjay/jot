import React, { useState, useEffect } from 'react';
import { VoteOption, VoteResult } from '../types';

interface VoteComponentProps {
    voteId: number;
    title: string;
    options: VoteOption[];
    createdBy: string;
    isMeetingVote: boolean;
    meetingLocation?: string;
    loginName: string;
    onClose: () => void;
    onVoteComplete?: (selectedOption: string) => void;
}

export default function VoteComponent({
    voteId,
    title,
    options: initialOptions,
    createdBy,
    isMeetingVote,
    meetingLocation,
    loginName,
    onClose,
    onVoteComplete
}: VoteComponentProps) {
    const [options, setOptions] = useState<VoteOption[]>(initialOptions);
    const [hasVoted, setHasVoted] = useState(false);
    const [selectedOptionIds, setSelectedOptionIds] = useState<string[]>([]);
    const [showResults, setShowResults] = useState(false);

    // 투표 여부 확인
    useEffect(() => {
        const voted = options.some(opt => opt.voters.includes(loginName));
        setHasVoted(voted);
        if (voted) {
            const myVotes = options.filter(opt => opt.voters.includes(loginName)).map(opt => opt.id);
            setSelectedOptionIds(myVotes);
        }
    }, [options, loginName]);

    // 결과 계산
    const calculateResults = (): VoteResult[] => {
        const totalVoters = new Set(options.flatMap(opt => opt.voters)).size;
        return options.map(opt => ({
            optionId: opt.id,
            label: opt.label,
            count: opt.voters.length,
            percentage: totalVoters > 0 ? Math.round((opt.voters.length / totalVoters) * 100) : 0,
            voters: opt.voters
        })).sort((a, b) => b.count - a.count);
    };

    const results = calculateResults();
    const totalVoters = new Set(options.flatMap(opt => opt.voters)).size;
    const winner = results[0];

    // 투표 처리 (중복 선택 가능)
    const handleToggleSelect = (optionId: string) => {
        if (hasVoted) return;
        setSelectedOptionIds(prev =>
            prev.includes(optionId)
                ? prev.filter(id => id !== optionId)
                : [...prev, optionId]
        );
    };

    const handleVoteSubmit = async () => {
        if (hasVoted || selectedOptionIds.length === 0) return;

        try {
            // 중복 투표를 위해 여러 개의 POST 요청 또는 백엔드 수정 필요
            // 현재 백엔드는 단일 optionId만 처리하므로 루프 실행 (또는 백엔드 나중에 통합 고려)
            await Promise.all(selectedOptionIds.map(optionId =>
                fetch('/api/votes', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        voteId,
                        optionId,
                        voter: loginName
                    })
                })
            ));

            setOptions(prev => prev.map(opt => {
                if (selectedOptionIds.includes(opt.id)) {
                    return { ...opt, voters: [...opt.voters, loginName] };
                }
                return opt;
            }));
            setHasVoted(true);

            if (onVoteComplete) {
                const labels = options
                    .filter(o => selectedOptionIds.includes(o.id))
                    .map(o => o.label)
                    .join(', ');
                onVoteComplete(labels);
            }
        } catch (e) {
            console.error('Vote error:', e);
        }
    };

    // 투표 취소
    const handleCancelVote = async () => {
        if (!hasVoted) return;

        try {
            await fetch('/api/votes', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ voteId, voter: loginName })
            });

            setOptions(prev => prev.map(opt => ({
                ...opt,
                voters: opt.voters.filter(v => v !== loginName)
            })));
            setHasVoted(false);
            setSelectedOptionIds([]);
        } catch (e) {
            console.error('Cancel vote error:', e);
        }
    };

    // 투표 삭제
    const handleDeleteVote = async () => {
        if (!confirm('정말 이 투표를 삭제하시겠습니까?')) return;

        try {
            await fetch(`/api/votes?id=${voteId}`, {
                method: 'DELETE'
            });
            alert('투표가 삭제되었습니다.');
            onClose();
        } catch (e) {
            console.error('Delete vote error:', e);
            alert('삭제 중 오류가 발생했습니다.');
        }
    };

    // 투표 종료 및 모임 등록
    const handleFinalizeVote = async () => {
        if (!winner || !isMeetingVote) return;

        try {
            // 1. 투표 종료
            await fetch(`/api/votes?id=${voteId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ active: false })
            });

            // 2. 공지사항 자동 등록
            const noticeContent = `📅 ${title} 결과\n` +
                `✅ 확정 일정: ${winner.label}\n` +
                `${meetingLocation ? `📍 장소: ${meetingLocation}\n` : ''}` +
                `👥 참여: ${totalVoters}명\n\n` +
                `투표 결과 요약:\n` +
                results.map((r, i) => `${i + 1}. ${r.label} - ${r.count}표 (${r.percentage}%)`).join('\n');

            await fetch('/api/notices', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    user: createdBy,
                    content: noticeContent,
                    date: new Date().toLocaleDateString('ko-KR', { year: '2-digit', month: '2-digit', day: '2-digit' }).replace(/\. /g, '.').replace(/\.$/, ''),
                    type: 'meeting',
                    meetingDate: winner.label.match(/\d+월 \d+일/)?.[0] || winner.label
                })
            });

            alert('투표가 종료되고 모임 일정이 공지에 등록되었습니다!');
            onClose();
        } catch (e) {
            console.error('Finalize error:', e);
            alert('처리 중 오류가 발생했습니다.');
        }
    };

    return (
        <div className="fixed inset-0 z-[160] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
            <div className="w-full max-w-sm bg-white rounded-[28px] overflow-hidden shadow-2xl animate-scale-in">
                {/* Header */}
                <header className="px-5 pt-5 pb-4 border-b border-gray-100">
                    <div className="flex justify-between items-start">
                        <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                                <span className="text-[10px] font-black text-white bg-gradient-to-r from-purple-500 to-pink-500 px-2 py-0.5 rounded-full uppercase tracking-wider">
                                    {isMeetingVote ? '모임 투표' : '일반 투표'}
                                </span>
                                <span className="text-[10px] text-gray-400 font-bold">{totalVoters}명 참여</span>
                            </div>
                            <h3 className="text-lg font-black text-gray-900 leading-tight">{title}</h3>
                            {meetingLocation && (
                                <p className="text-xs text-gray-500 mt-1 flex items-center gap-1">
                                    <span className="material-icons-round text-sm">place</span>
                                    {meetingLocation}
                                </p>
                            )}
                        </div>
                        <button onClick={onClose} className="w-9 h-9 flex items-center justify-center rounded-xl bg-gray-100 text-gray-400 hover:text-gray-600 active:scale-90 transition-all">
                            <span className="material-icons-round text-xl">close</span>
                        </button>
                    </div>
                </header>

                {/* Vote Options */}
                <div className="px-5 py-4 space-y-3 max-h-[50vh] overflow-y-auto no-scrollbar">
                    {!showResults ? (
                        <>
                            {options.map((opt) => {
                                const isSelected = selectedOptionIds.includes(opt.id);
                                const percentage = hasVoted && results.find(r => r.optionId === opt.id)?.percentage || 0;

                                return (
                                    <button
                                        key={opt.id}
                                        onClick={() => !hasVoted && handleToggleSelect(opt.id)}
                                        disabled={hasVoted}
                                        className={`w-full text-left p-4 rounded-2xl border-2 transition-all relative overflow-hidden ${hasVoted
                                            ? 'cursor-default'
                                            : 'cursor-pointer active:scale-[0.98]'
                                            } ${isSelected
                                                ? 'border-purple-500 bg-purple-50'
                                                : hasVoted
                                                    ? 'border-gray-100 bg-gray-50'
                                                    : 'border-gray-100 bg-white hover:border-purple-200 hover:bg-purple-50/30'
                                            }`}
                                    >
                                        {/* Progress Bar */}
                                        {hasVoted && (
                                            <div
                                                className={`absolute left-0 top-0 bottom-0 transition-all duration-500 ${isSelected ? 'bg-purple-200/50' : 'bg-gray-200/50'}`}
                                                style={{ width: `${percentage}%` }}
                                            />
                                        )}

                                        <div className="relative z-10 flex justify-between items-center">
                                            <div className="flex items-center gap-3">
                                                <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${isSelected
                                                    ? 'border-purple-500 bg-purple-500'
                                                    : 'border-gray-300 bg-white'
                                                    }`}>
                                                    {isSelected && (
                                                        <span className="material-icons-round text-white text-[14px]">check</span>
                                                    )}
                                                </div>
                                                <span className={`font-bold ${isSelected ? 'text-purple-700' : 'text-gray-700'}`}>
                                                    {opt.label}
                                                </span>
                                            </div>

                                            {hasVoted && (
                                                <div className="text-right">
                                                    <span className="text-xs font-black text-gray-600">{opt.voters.length}명</span>
                                                    <span className="text-[10px] text-gray-400 ml-1">({percentage}%)</span>
                                                </div>
                                            )}
                                        </div>

                                        {/* Voter Avatars */}
                                        {hasVoted && opt.voters.length > 0 && (
                                            <div className="mt-3 flex items-center gap-1 relative z-10">
                                                <div className="flex -space-x-2">
                                                    {opt.voters.slice(0, 6).map((name, i) => (
                                                        <div
                                                            key={i}
                                                            className="w-6 h-6 rounded-full bg-gradient-to-br from-purple-400 to-pink-400 flex items-center justify-center text-[10px] font-bold text-white border-2 border-white shadow-sm"
                                                            title={name}
                                                        >
                                                            {name[0]}
                                                        </div>
                                                    ))}
                                                </div>
                                                {opt.voters.length > 6 && (
                                                    <span className="text-[10px] text-gray-400 font-medium">
                                                        +{opt.voters.length - 6}
                                                    </span>
                                                )}
                                            </div>
                                        )}
                                    </button>
                                );
                            })}
                        </>
                    ) : (
                        /* Results View */
                        <div className="space-y-4">
                            <div className="bg-gradient-to-r from-purple-500 to-pink-500 rounded-2xl p-4 text-white">
                                <p className="text-xs font-bold opacity-80 mb-1">최다 득표 🏆</p>
                                <p className="text-lg font-black">{winner?.label}</p>
                                <p className="text-sm opacity-90">{winner?.count}표 ({winner?.percentage}%)</p>
                            </div>

                            <div className="space-y-2">
                                {results.slice(1).map((r, i) => (
                                    <div key={r.optionId} className="flex justify-between items-center p-3 bg-gray-50 rounded-xl">
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs font-bold text-gray-400">{i + 2}위</span>
                                            <span className="text-sm font-bold text-gray-700">{r.label}</span>
                                        </div>
                                        <span className="text-xs text-gray-500">{r.count}표</span>
                                    </div>
                                ))}
                            </div>

                            <div className="bg-gray-100 rounded-xl p-3">
                                <p className="text-xs font-bold text-gray-500 mb-2">투표 참여자</p>
                                <div className="flex flex-wrap gap-1">
                                    {Array.from(new Set(options.flatMap(o => o.voters))).map((name, i) => (
                                        <span key={i} className="text-[10px] bg-white px-2 py-1 rounded-full font-medium text-gray-600">
                                            {name}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="p-4 bg-gray-50 border-t border-gray-100 space-y-2">
                    {hasVoted && !showResults && (
                        <div className="flex gap-2">
                            <button
                                onClick={handleCancelVote}
                                className="flex-1 py-3 bg-gray-200 text-gray-700 font-bold rounded-xl active:scale-95 transition-all text-sm"
                            >
                                투표 취소
                            </button>
                            <button
                                onClick={() => setShowResults(true)}
                                className="flex-1 py-3 bg-purple-600 text-white font-bold rounded-xl active:scale-95 transition-all text-sm"
                            >
                                결과 보기
                            </button>
                        </div>
                    )}

                    {showResults && (
                        <button
                            onClick={() => setShowResults(false)}
                            className="w-full py-3 bg-gray-200 text-gray-700 font-bold rounded-xl active:scale-95 transition-all text-sm"
                        >
                            돌아가기
                        </button>
                    )}

                    {!hasVoted && (
                        <div className="space-y-2">
                            <button
                                onClick={handleVoteSubmit}
                                disabled={selectedOptionIds.length === 0}
                                className={`w-full py-4 font-black rounded-xl shadow-lg transition-all active:scale-95 ${selectedOptionIds.length > 0
                                    ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white'
                                    : 'bg-gray-200 text-gray-400 cursor-not-allowed'}`}
                            >
                                {selectedOptionIds.length > 0 ? `${selectedOptionIds.length}개 날짜 선택 완료` : '날짜를 선택해 주세요'}
                            </button>
                            <p className="text-center text-[10px] text-gray-400 font-medium">
                                가능한 날짜를 모두 선택해 주세요 (중복 가능)
                            </p>
                        </div>
                    )}

                    {/* 관리자용: 투표 종료 버튼 */}
                    {hasVoted && isMeetingVote && (createdBy === loginName || loginName === '김봉정') && (
                        <>
                            <button
                                onClick={handleFinalizeVote}
                                className="w-full py-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white font-bold rounded-xl active:scale-95 transition-all text-sm shadow-lg"
                            >
                                투표 종료 & 모임 등록
                            </button>
                            <button
                                onClick={handleDeleteVote}
                                className="w-full py-3 bg-red-500 text-white font-bold rounded-xl active:scale-95 transition-all text-sm shadow-lg"
                            >
                                투표 삭제
                            </button>
                        </>
                    )}
                </div>

                <p className="text-center text-[10px] text-gray-300 pb-4">
                    {createdBy}님이 생성
                </p>
            </div>
        </div>
    );
}
