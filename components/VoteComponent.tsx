import React, { useState, useEffect } from 'react';
import { VoteOption, VoteResult, VoteComment } from '../types';

interface VoteComponentProps {
    voteId: number;
    title: string;
    options: VoteOption[];
    createdBy: string;
    isMeetingVote: boolean;
    meetingLocation?: string;
    anonymous?: boolean;
    expiresAt?: number;
    active?: boolean;
    comments?: VoteComment[];
    loginName: string;
    isAdmin?: boolean;
    adminPassword?: string;
    onClose: () => void;
    onVoteComplete?: (selectedOption: string) => void;
}

export default function VoteComponent({
    voteId, title, options: initialOptions, createdBy,
    isMeetingVote, meetingLocation, anonymous, expiresAt,
    active = true, comments: initialComments = [],
    loginName, isAdmin, adminPassword, onClose, onVoteComplete
}: VoteComponentProps) {
    const [options, setOptions] = useState<VoteOption[]>(initialOptions);
    const [hasVoted, setHasVoted] = useState(false);
    const [selectedOptionIds, setSelectedOptionIds] = useState<string[]>([]);
    const [showResults, setShowResults] = useState(!active);
    const [comments, setComments] = useState<VoteComment[]>(initialComments);
    const [newComment, setNewComment] = useState('');
    const [remainingTime, setRemainingTime] = useState('');

    useEffect(() => {
        const voted = options.some(opt => opt.voters.includes(loginName));
        setHasVoted(voted);
        if (voted) {
            setSelectedOptionIds(options.filter(opt => opt.voters.includes(loginName)).map(opt => opt.id));
        }
    }, [options, loginName]);

    // 남은 시간 계산
    useEffect(() => {
        if (!expiresAt || !active) return;
        const update = () => {
            const diff = expiresAt - Date.now();
            if (diff <= 0) { setRemainingTime('종료됨'); return; }
            const days = Math.floor(diff / 86400000);
            const hours = Math.floor((diff % 86400000) / 3600000);
            setRemainingTime(days > 0 ? `${days}일 ${hours}시간 남음` : `${hours}시간 남음`);
        };
        update();
        const timer = setInterval(update, 60000);
        return () => clearInterval(timer);
    }, [expiresAt, active]);

    const calculateResults = (): VoteResult[] => {
        const totalVoters = new Set(options.flatMap(opt => opt.voters)).size;
        return options.map(opt => ({
            optionId: opt.id, label: opt.label, count: opt.voters.length,
            percentage: totalVoters > 0 ? Math.round((opt.voters.length / totalVoters) * 100) : 0,
            voters: opt.voters
        })).sort((a, b) => b.count - a.count);
    };
    const results = calculateResults();
    const totalVoters = new Set(options.flatMap(opt => opt.voters)).size;
    const winner = results[0];

    const handleToggleSelect = (optionId: string) => {
        if (hasVoted || !active) return;
        setSelectedOptionIds(prev =>
            prev.includes(optionId) ? prev.filter(id => id !== optionId) : [...prev, optionId]
        );
    };

    const handleVoteSubmit = async () => {
        if (hasVoted || selectedOptionIds.length === 0) return;
        try {
            await Promise.all(selectedOptionIds.map(optionId =>
                fetch('/api/votes', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ voteId, optionId, voter: loginName })
                })
            ));
            setOptions(prev => prev.map(opt =>
                selectedOptionIds.includes(opt.id)
                    ? { ...opt, voters: [...opt.voters, anonymous ? '익명' : loginName] }
                    : opt
            ));
            setHasVoted(true);
            if (onVoteComplete) {
                onVoteComplete(options.filter(o => selectedOptionIds.includes(o.id)).map(o => o.label).join(', '));
            }
        } catch (e) { console.error('Vote error:', e); }
    };

    const handleCancelVote = async () => {
        if (!hasVoted) return;
        try {
            await fetch('/api/votes', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ voteId, voter: loginName })
            });
            setOptions(prev => prev.map(opt => ({
                ...opt, voters: opt.voters.filter(v => v !== loginName && v !== '익명')
            })));
            setHasVoted(false);
            setSelectedOptionIds([]);
        } catch (e) { console.error('Cancel vote error:', e); }
    };

    // 관리자 완료
    const handleAdminClose = async () => {
        if (!confirm('투표를 종료하고 결과를 공지에 등록하시겠습니까?')) return;
        try {
            await fetch(`/api/votes?id=${voteId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', Authorization: adminPassword || '' },
                body: JSON.stringify({ active: false })
            });
            alert('투표가 종료되고 공지에 등록되었습니다.');
            onClose();
        } catch (e) { alert('종료 처리 중 오류 발생'); }
    };

    // 댓글 추가
    const handleAddComment = async () => {
        const text = newComment.trim();
        if (!text) return;
        try {
            await fetch('/api/votes', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'comment', voteId, user: loginName, content: text })
            });
            setComments(prev => [...prev, { id: Date.now(), voteId, user: loginName, content: text, createdAt: Date.now() }]);
            setNewComment('');
        } catch (e) { console.error('Comment error:', e); }
    };

    const handleDeleteVote = async () => {
        if (!confirm('투표를 삭제하시겠습니까?')) return;
        try {
            await fetch(`/api/votes?id=${voteId}&admin=true`, {
                method: 'DELETE',
                headers: { Authorization: adminPassword || '' }
            });
            onClose();
        } catch (e) { alert('삭제 실패'); }
    };

    return (
        <div className="fixed inset-0 z-[160] bg-slate-950/45 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
            <div className="jot-page w-full max-w-sm rounded-[28px] overflow-hidden shadow-2xl animate-scale-in max-h-[90vh] flex flex-col border border-white/70">
                {/* Header */}
                <header className="px-5 pt-5 pb-4 border-b border-[#03C75A]/15 shrink-0 bg-white">
                    <div className="flex justify-between items-start">
                        <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2 flex-wrap">
                                <span className="text-[10px] font-black text-white bg-gradient-to-r from-[#03C75A] to-[#00B050] px-2 py-0.5 rounded-full">
                                    {isMeetingVote ? '모임 투표' : '일반 투표'}
                                </span>
                                {anonymous && <span className="text-[10px] font-bold text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">무기명</span>}
                                {!active && <span className="text-[10px] font-bold text-red-500 bg-red-50 px-2 py-0.5 rounded-full">종료</span>}
                                <span className="text-[10px] text-gray-400 font-bold">{totalVoters}명 참여</span>
                            </div>
                            <h3 className="text-lg font-black text-gray-900 leading-tight">{title}</h3>
                            <div className="flex items-center gap-3 mt-1">
                                {meetingLocation && (
                                    <p className="text-xs text-gray-500 flex items-center gap-1">
                                        <span className="material-icons-round text-sm">place</span>{meetingLocation}
                                    </p>
                                )}
                                {remainingTime && active && (
                                    <p className="text-[10px] text-[#03C75A] font-bold flex items-center gap-1">
                                        <span className="material-icons-round text-sm">schedule</span>{remainingTime}
                                    </p>
                                )}
                            </div>
                        </div>
                        <button onClick={onClose} className="w-9 h-9 flex items-center justify-center rounded-xl bg-gray-100 text-gray-400 shrink-0">
                            <span className="material-icons-round text-xl">close</span>
                        </button>
                    </div>
                </header>

                {/* Vote Options / Results */}
                <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2">
                    {showResults ? (
                        /* 결과 보기 */
                        <div className="space-y-3">
                            {winner && winner.count > 0 && (
                                <div className="text-center py-3 bg-gradient-to-r from-[#F7FBF8] to-[#FFF8B5] rounded-2xl mb-3">
                                    <p className="text-[10px] text-[#03C75A] font-bold mb-1">최다 득표</p>
                                    <p className="text-base font-black text-gray-900">{winner.label}</p>
                                    <p className="text-xs text-gray-500 mt-1">{winner.count}표 ({winner.percentage}%)</p>
                                </div>
                            )}
                            {results.map((r, idx) => (
                                <div key={r.optionId} className="relative">
                                    <div className="flex justify-between items-center mb-1">
                                        <span className={`text-sm font-bold ${idx === 0 && r.count > 0 ? 'text-[#03C75A]' : 'text-gray-700'}`}>
                                            {idx === 0 && r.count > 0 ? '🏆 ' : ''}{r.label}
                                        </span>
                                        <span className="text-xs text-gray-500 font-bold">{r.count}표 ({r.percentage}%)</span>
                                    </div>
                                    <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden">
                                        <div className={`h-full rounded-full transition-all duration-700 ${idx === 0 ? 'bg-gradient-to-r from-[#03C75A] to-[#00B050]' : 'bg-gray-300'}`}
                                            style={{ width: `${r.percentage}%` }} />
                                    </div>
                                    {!anonymous && r.voters.length > 0 && (
                                        <p className="text-[10px] text-gray-400 mt-1 truncate">
                                            {r.voters.join(', ')}
                                        </p>
                                    )}
                                </div>
                            ))}
                        </div>
                    ) : (
                        /* 투표 선택 */
                        <div className="space-y-2">
                            {options.map(opt => {
                                const isSelected = selectedOptionIds.includes(opt.id);
                                const voterCount = opt.voters.length;
                                return (
                                    <button key={opt.id}
                                        onClick={() => handleToggleSelect(opt.id)}
                                        disabled={hasVoted || !active}
                                        className={`w-full text-left px-4 py-3 rounded-2xl border-2 transition-all duration-200 ${
                                            isSelected
                                                ? 'border-purple-500 bg-purple-50 shadow-md'
                                                : hasVoted && opt.voters.includes(loginName)
                                                    ? 'border-purple-300 bg-purple-50/50'
                                                    : 'border-gray-100 bg-white hover:border-gray-200'
                                        } ${(hasVoted || !active) ? 'opacity-70 cursor-default' : 'cursor-pointer active:scale-[0.98]'}`}
                                    >
                                        <div className="flex justify-between items-center">
                                            <span className={`text-sm font-bold ${isSelected ? 'text-[#03C75A]' : 'text-gray-700'}`}>{opt.label}</span>
                                            <div className="flex items-center gap-2">
                                                {voterCount > 0 && (
                                                    <span className="text-[10px] text-gray-400 font-bold">{voterCount}명</span>
                                                )}
                                                {isSelected && (
                                                    <span className="material-icons-round text-[#03C75A] text-lg">check_circle</span>
                                                )}
                                            </div>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {/* 댓글 섹션 */}
                    <div className="mt-4 pt-4 border-t border-gray-100">
                        <p className="text-xs font-bold text-gray-500 mb-2 flex items-center gap-1">
                            <span className="material-icons-round text-sm">chat_bubble_outline</span>
                            댓글 {comments.length > 0 && `(${comments.length})`}
                        </p>
                        {comments.length > 0 ? (
                            <div className="space-y-2 max-h-40 overflow-y-auto">
                                {comments.map(c => (
                                    <div key={c.id} className="flex gap-2 items-start">
                                        <div className="w-6 h-6 rounded-full bg-gradient-to-br from-purple-400 to-pink-400 flex items-center justify-center shrink-0">
                                            <span className="text-[10px] text-white font-bold">{c.user[0]}</span>
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className="text-xs font-bold text-gray-700">{c.user}</span>
                                                <span className="text-[10px] text-gray-300">{new Date(c.createdAt).toLocaleDateString('ko-KR')}</span>
                                            </div>
                                            <p className="text-xs text-gray-600 break-words">{c.content}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-xs text-gray-300 text-center py-2">아직 댓글이 없습니다</p>
                        )}
                        <div className="flex gap-2 mt-3">
                            <input
                                type="text"
                                value={newComment}
                                onChange={e => setNewComment(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && handleAddComment()}
                                placeholder="댓글을 입력하세요"
                                className="flex-1 text-xs px-3 py-2 rounded-xl border border-gray-200 focus:border-purple-400 focus:ring-1 focus:ring-purple-200 outline-none"
                            />
                            <button onClick={handleAddComment}
                                className="px-3 py-2 bg-[#03C75A] text-white text-xs font-bold rounded-xl hover:bg-purple-600 transition-colors shrink-0">
                                등록
                            </button>
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <footer className="px-5 py-4 border-t border-gray-100 space-y-2 shrink-0">
                    <div className="flex gap-2">
                        {active && !hasVoted && (
                            <button onClick={handleVoteSubmit} disabled={selectedOptionIds.length === 0}
                                className={`flex-1 py-3 rounded-2xl text-sm font-black transition-all ${
                                    selectedOptionIds.length > 0
                                        ? 'bg-gradient-to-r from-[#03C75A] to-[#00B050] text-white shadow-lg shadow-purple-200 active:scale-[0.98]'
                                        : 'bg-gray-100 text-gray-300 cursor-not-allowed'
                                }`}>
                                투표하기
                            </button>
                        )}
                        {active && hasVoted && (
                            <button onClick={handleCancelVote}
                                className="flex-1 py-3 rounded-2xl text-sm font-bold bg-gray-100 text-gray-500 hover:bg-gray-200 transition-colors">
                                투표 취소
                            </button>
                        )}
                        <button onClick={() => setShowResults(!showResults)}
                            className="flex-1 py-3 rounded-2xl text-sm font-bold bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors">
                            {showResults ? '옵션 보기' : '결과 보기'}
                        </button>
                    </div>
                    {isAdmin && active && (
                        <button onClick={handleAdminClose}
                            className="w-full py-2.5 rounded-2xl text-xs font-bold bg-red-50 text-red-500 hover:bg-red-100 transition-colors">
                            관리자: 투표 종료
                        </button>
                    )}
                    {isAdmin && (
                        <button onClick={handleDeleteVote}
                            className="w-full py-2 rounded-2xl text-[10px] font-bold text-gray-300 hover:text-red-400 transition-colors">
                            투표 삭제
                        </button>
                    )}
                </footer>
            </div>
        </div>
    );
}
