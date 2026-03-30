import React, { useState, useEffect, useRef } from 'react';
import { getReceipts, saveReceipt, updateReceipt } from '../services/storage';
import { Notice, Receipt, Vote, VoteOption } from '../types';
import { analyzeReceiptWithAI } from '../services/aiService';
import { canWriteNotices, isAdditionalNoticeWriterName } from '../services/memberAccess';
import VoteComponent from './VoteComponent';
import { useMemo } from 'react';

interface CommunityProps {
  notices: Notice[];
  currentUser: string;
  isAdmin: boolean;
  getVerifiedAdminPassword: (options?: { forcePrompt?: boolean; promptMessage?: string }) => Promise<string | null>;
  onRefreshNotices: () => void;
  onDeleteAllNotices?: () => void;
  onQueueClaimFromReceipt?: (receipt: Receipt) => void;
}

interface EditableReceipt extends Receipt {
  amountInput: string;
}

export default function Community({
  notices,
  currentUser,
  isAdmin,
  getVerifiedAdminPassword,
  onRefreshNotices,
  onDeleteAllNotices,
  onQueueClaimFromReceipt
}: CommunityProps) {
  const [activeTab, setActiveTab] = useState<'notice' | 'receipt'>('notice');
  const canWriteNotice = canWriteNotices(currentUser);

  // Notice State
  const [newNotice, setNewNotice] = useState('');
  const [noticeType, setNoticeType] = useState<'general' | 'meeting'>('general');
  const [meetingDate, setMeetingDate] = useState('');
  const [meetingTime, setMeetingTime] = useState('');
  const [meetingLocation, setMeetingLocation] = useState('');
  const [editingNoticeId, setEditingNoticeId] = useState<number | null>(null);
  const [editingNoticeUser, setEditingNoticeUser] = useState('');
  const [editingNoticeDate, setEditingNoticeDate] = useState('');

  // Vote State
  const [showVote, setShowVote] = useState(false);
  const [activeVotes, setActiveVotes] = useState<Vote[]>([]);
  const [selectedVote, setSelectedVote] = useState<Vote | null>(null);
  const [showCreateVote, setShowCreateVote] = useState(false);

  // New Vote State
  const [newVoteTitle, setNewVoteTitle] = useState('');
  const [newVoteOptions, setNewVoteOptions] = useState(['', '', '', '']);
  const [newVoteIsMeeting, setNewVoteIsMeeting] = useState(false);
  const [newVoteLocation, setNewVoteLocation] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [currentCalendarDate, setCurrentCalendarDate] = useState(new Date());

  // Load Active Votes from API
  const fetchVotes = async () => {
    try {
      const res = await fetch('/api/votes');
      if (res.ok) {
        const data = await res.json() as any[];
        setActiveVotes(data.filter((v: Vote) => v.active));
      }
    } catch (e) {
      console.error("Failed to fetch votes", e);
    }
  };

  useEffect(() => {
    fetchVotes();
  }, []);

  // Receipt State
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [receiptView, setReceiptView] = useState<'grid' | 'list'>('list');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Receipt Detail Modal
  const [selectedReceipt, setSelectedReceipt] = useState<Receipt | null>(null);
  const [detailViewMode, setDetailViewMode] = useState<'image' | 'items'>('image');
  const [editingReceipt, setEditingReceipt] = useState<EditableReceipt | null>(null);
  const [isEditingReceipt, setIsEditingReceipt] = useState(false);

  const refreshReceipts = async (applyToState: boolean = true) => {
    const loadedReceipts = await getReceipts();
    if (applyToState) {
      setReceipts(loadedReceipts);
    }
    return loadedReceipts;
  };

  // Load Receipts
  useEffect(() => {
    let cancelled = false;

    void (async () => {
      const loadedReceipts = await refreshReceipts(false);
      if (!cancelled) {
        setReceipts(loadedReceipts);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (activeTab !== 'receipt') {
      return;
    }

    let cancelled = false;

    void (async () => {
      const loadedReceipts = await refreshReceipts(false);
      if (!cancelled) {
        setReceipts(loadedReceipts);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeTab]);

  useEffect(() => {
    if (!selectedReceipt) {
      setEditingReceipt(null);
      setIsEditingReceipt(false);
      return;
    }

    setEditingReceipt({
      ...selectedReceipt,
      amountInput: String(selectedReceipt.amount || 0),
    });
    setIsEditingReceipt(false);
  }, [selectedReceipt]);

  const resetNoticeComposer = () => {
    setEditingNoticeId(null);
    setEditingNoticeUser('');
    setEditingNoticeDate('');
    setNewNotice('');
    setMeetingDate('');
    setMeetingTime('');
    setMeetingLocation('');
    setNoticeType('general');
  };

  const startEditNotice = (notice: Notice) => {
    setEditingNoticeId(notice.id);
    setEditingNoticeUser(notice.user);
    setEditingNoticeDate(notice.date);
    setNewNotice(notice.content);
    setNoticeType(notice.type || 'general');
    setMeetingDate(notice.meetingDate || '');
    setMeetingTime(notice.meetingTime || '');
    setMeetingLocation(notice.meetingLocation || '');
    setActiveTab('notice');
  };

  const handlePostNotice = async () => {
    if (!newNotice.trim()) return;
    if (!canWriteNotice) {
      alert('공지 등록은 김봉정 관리자와 이한욱만 할 수 있습니다.');
      return;
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };

    if (isAdmin) {
      const verifiedPassword = await getVerifiedAdminPassword({
        forcePrompt: true,
        promptMessage: editingNoticeId
          ? '공지사항을 수정하려면 관리자 비밀번호를 입력해주세요.'
          : '공지사항을 등록하려면 관리자 비밀번호를 입력해주세요.'
      });
      if (!verifiedPassword) {
        return;
      }

      headers.Authorization = verifiedPassword;
    } else if (isAdditionalNoticeWriterName(currentUser)) {
      headers['X-Notice-Writer'] = currentUser;
    }

    const notice = {
      id: editingNoticeId,
      user: editingNoticeUser || currentUser,
      content: newNotice,
      date: editingNoticeDate || new Date().toLocaleDateString('ko-KR', { year: '2-digit', month: '2-digit', day: '2-digit' }),
      timestamp: Date.now(),
      type: noticeType,
      meetingDate: noticeType === 'meeting' ? meetingDate : undefined,
      meetingTime: noticeType === 'meeting' ? meetingTime : undefined,
      meetingLocation: noticeType === 'meeting' ? meetingLocation : undefined,
    };

    try {
      const res = await fetch(editingNoticeId ? `/api/notices?id=${editingNoticeId}` : '/api/notices', {
        method: editingNoticeId ? 'PUT' : 'POST',
        headers,
        body: JSON.stringify(notice)
      });

      if (!res.ok) {
        const errData = await res.json() as any;
        throw new Error(errData.error || "Server Error");
      }

      resetNoticeComposer();
      onRefreshNotices(); // Refresh Parent
    } catch (err: any) {
      alert(`전송 실패: ${err.message}`);
      console.error("Notice Post Error:", err);
    }
  };

  const handleDeleteNotice = async (id: number) => {
    if (window.confirm('공지사항을 삭제하시겠습니까?')) {
      try {
        const headers: Record<string, string> = {};

        if (isAdmin) {
          const verifiedPassword = await getVerifiedAdminPassword({
            forcePrompt: true,
            promptMessage: '공지사항을 삭제하려면 관리자 비밀번호를 입력해주세요.'
          });
          if (!verifiedPassword) {
            return;
          }

          headers.Authorization = verifiedPassword;
        } else if (isAdditionalNoticeWriterName(currentUser)) {
          headers['X-Notice-Writer'] = currentUser;
        } else {
          alert('공지 삭제 권한이 없습니다.');
          return;
        }

        const res = await fetch(`/api/notices?id=${id}`, {
          method: 'DELETE',
          headers
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({})) as any;
          throw new Error(errData.error || '삭제 실패');
        }

        onRefreshNotices();
      } catch (err: any) {
        alert(err.message || "삭제 실패");
        onRefreshNotices();
      }
    }
  };

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    const file = files[0];
    if (!file.type.startsWith('image/')) {
      alert('이미지 파일만 업로드 가능합니다.');
      return;
    }

    setIsAnalyzing(true);
    const reader = new FileReader();
    reader.onload = async (e) => {
      const dataUrl = e.target?.result as string;

      try {
        // 1. Send to Gemini for analysis
        const analysis = await analyzeReceiptWithAI(dataUrl);

        const newReceipt: Receipt = {
          id: Date.now(),
          name: file.name,
          user: currentUser,
          date: new Date().toLocaleDateString('ko-KR'),
          dataUrl: dataUrl,
          amount: analysis?.amount || 0,
          items: analysis?.items || '항목 점검 필요',
          purchaseDate: analysis?.purchaseDate || new Date().toLocaleDateString('ko-KR'),
          category: analysis?.category || '기타',
          analyzed: !!analysis,
          merchant: analysis?.merchant || ''
        };

        const syncedReceipts = await saveReceipt(newReceipt);
        setReceipts(syncedReceipts);

        if (analysis) {
          alert(`분석 완료!\n${analysis.purchaseDate} / ₩${analysis.amount.toLocaleString()}\n항목: ${analysis.items}`);
        } else {
          alert('영수증이 저장되었습니다. (수동 확인 필요)');
        }
      } catch (err) {
        console.error(err);
        alert('업로드 중 오류가 발생했습니다.');
      } finally {
        setIsAnalyzing(false);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const formatMoney = (amount?: number) => amount ? new Intl.NumberFormat('ko-KR').format(amount) : '0';
  const getReceiptTitle = (receipt: Receipt) => {
    const merchant = receipt.merchant?.trim();
    if (merchant) {
      return merchant;
    }

    const name = receipt.name?.trim();
    if (name && !/\.(jpg|jpeg|png|webp|gif)$/i.test(name)) {
      return name;
    }

    const firstLine = receipt.items?.split(/\r?\n/).find((line) => line.trim())?.trim();
    return firstLine || name || '영수증';
  };
  const getReceiptDate = (receipt: Receipt) => receipt.purchaseDate || receipt.date;

  const groupedReceipts = useMemo(() => (
    Object.entries(
      receipts.reduce((groups, receipt) => {
        const date = getReceiptDate(receipt);
        if (!groups[date]) {
          groups[date] = [];
        }
        groups[date].push(receipt);
        return groups;
      }, {} as Record<string, Receipt[]>)
    )
      .sort((left, right) => right[0].localeCompare(left[0]))
      .map(([date, groupReceipts]) => [
        date,
        [...groupReceipts].sort((left, right) => right.id - left.id)
      ] as const)
  ), [receipts]);

  const openReceiptDetail = (receipt: Receipt, mode: 'image' | 'items' = 'image') => {
    setSelectedReceipt(receipt);
    setDetailViewMode(mode);
  };

  const handleStartEditReceipt = () => {
    if (!selectedReceipt) {
      return;
    }

    setEditingReceipt({
      ...selectedReceipt,
      amountInput: String(selectedReceipt.amount || 0),
    });
    setIsEditingReceipt(true);
    setDetailViewMode('items');
  };

  const handleCancelEditReceipt = () => {
    if (!selectedReceipt) {
      setEditingReceipt(null);
      setIsEditingReceipt(false);
      return;
    }

    setEditingReceipt({
      ...selectedReceipt,
      amountInput: String(selectedReceipt.amount || 0),
    });
    setIsEditingReceipt(false);
  };

  const handleSaveReceipt = async () => {
    if (!selectedReceipt || !editingReceipt || !isAdmin) {
      return;
    }

    const verifiedPassword = await getVerifiedAdminPassword({
      forcePrompt: true,
      promptMessage: '영수증 내용을 수정하려면 관리자 비밀번호를 입력해주세요.'
    });
    if (!verifiedPassword) {
      return;
    }

    const nextAmount = Number(editingReceipt.amountInput.replace(/[^0-9]/g, ''));
    if (!Number.isFinite(nextAmount) || nextAmount < 0) {
      alert('금액을 정확하게 입력해주세요.');
      return;
    }

    const updatedReceipt: Receipt = {
      ...selectedReceipt,
      ...editingReceipt,
      amount: nextAmount,
      merchant: String(editingReceipt.merchant || '').trim(),
      items: String(editingReceipt.items || '').trim(),
      purchaseDate: String(editingReceipt.purchaseDate || selectedReceipt.purchaseDate || selectedReceipt.date).trim(),
      category: String(editingReceipt.category || '기타').trim() || '기타'
    };

    try {
      const syncedReceipts = await updateReceipt(updatedReceipt, verifiedPassword);
      setReceipts(syncedReceipts);

      const refreshedReceipt = syncedReceipts.find((receipt) => receipt.id === updatedReceipt.id)
        || syncedReceipts.find((receipt) => receipt.user === updatedReceipt.user && receipt.dataUrl === updatedReceipt.dataUrl)
        || updatedReceipt;

      setSelectedReceipt(refreshedReceipt);
      setEditingReceipt({
        ...refreshedReceipt,
        amountInput: String(refreshedReceipt.amount || 0),
      });
      setIsEditingReceipt(false);
      alert('영수증 내용을 수정했습니다.');
    } catch (error: any) {
      alert(error?.message || '영수증 수정 중 오류가 발생했습니다.');
    }
  };

  return (
    <div className="flex flex-col h-full max-w-7xl mx-auto p-3 sm:p-4 md:p-6 animate-fade-in relative">

      {isAnalyzing && (
        <div className="absolute inset-0 z-[100] bg-white/80 backdrop-blur-sm flex flex-col items-center justify-center space-y-4">
          <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          <div className="text-center">
            <p className="font-extrabold text-blue-600">Smart Analysis</p>
            <p className="text-xs text-gray-500 font-bold">영수증 내용을 분석하고 있습니다...</p>
          </div>
        </div>
      )}

      {/* Top Tabs */}
      <div className="bg-white px-5 pt-4 pb-2 sticky top-0 z-20 shadow-sm border-b border-gray-100 flex justify-between items-end flex-wrap gap-2 sm:flex-nowrap">
        <div className="flex gap-6">
          <button
            onClick={() => setActiveTab('notice')}
            className={`pb-3 text-sm font-bold transition-all relative ${activeTab === 'notice' ? 'text-gray-900 border-b-2 border-gray-900' : 'text-gray-400'}`}
          >
            공지사항
          </button>
          <button
            onClick={() => setActiveTab('receipt')}
            className={`pb-3 text-sm font-bold transition-all relative ${activeTab === 'receipt' ? 'text-gray-900 border-b-2 border-gray-900' : 'text-gray-400'}`}
          >
            영수증
          </button>
        </div>
        {activeTab === 'receipt' && (
          <div className="flex bg-gray-100 rounded-lg p-1 mb-2">
            <button
              onClick={() => setReceiptView('grid')}
              className={`p-1.5 rounded-md transition-all ${receiptView === 'grid' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-400'}`}
            >
              <span className="material-icons-round text-[18px]">grid_view</span>
            </button>
            <button
              onClick={() => setReceiptView('list')}
              className={`p-1.5 rounded-md transition-all ${receiptView === 'list' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-400'}`}
            >
              <span className="material-icons-round text-[18px]">view_list</span>
            </button>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar p-5 pb-24 space-y-4">

        {/* NOTICE TAB: Notice posting is limited to allowed members */}
        {activeTab === 'notice' && (
          <>
            {isAdmin && notices.length > 0 && onDeleteAllNotices && (
              <div className="flex justify-end mb-2">
                <button
                  onClick={onDeleteAllNotices}
                  className="flex items-center gap-1 text-[10px] bg-red-50 text-red-500 px-3 py-1.5 rounded-lg border border-red-100 font-bold hover:bg-red-100 transition-colors"
                >
                  <span className="material-icons-round text-sm">delete_sweep</span>
                  전체 삭제
                </button>
              </div>
            )}
            <div className="bg-white p-5 rounded-3xl shadow-sm border border-gray-100 mb-6 group transition-all">
              <div className="flex gap-2 mb-4">
                <button
                  onClick={() => setNoticeType('general')}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${noticeType === 'general' ? 'bg-gray-100 text-gray-800' : 'bg-transparent text-gray-400 hover:bg-gray-50'}`}
                >
                  일반 공지
                </button>
                <button
                  onClick={() => setNoticeType('meeting')}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${noticeType === 'meeting' ? 'bg-pink-50 text-pink-600' : 'bg-transparent text-gray-400 hover:bg-gray-50'}`}
                >
                  모임 공지 등
                </button>
              </div>

              {editingNoticeId !== null && (
                <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
                  <div>
                    <p className="text-xs font-extrabold text-amber-700">공지 수정 중</p>
                    <p className="mt-1 text-[11px] font-medium text-amber-600">
                      작성자 {editingNoticeUser || currentUser} 공지를 수정하고 있습니다.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={resetNoticeComposer}
                    className="shrink-0 rounded-xl border border-amber-200 bg-white px-3 py-2 text-[11px] font-bold text-amber-700 transition-colors hover:bg-amber-100"
                  >
                    취소
                  </button>
                </div>
              )}

              {noticeType === 'meeting' && (
                <div className="grid grid-cols-2 gap-3 mb-4 animate-fade-in">
                  <div className="col-span-2 space-y-1">
                    <label className="text-[10px] font-black text-pink-600 ml-1 uppercase">Meeting Date & Time</label>
                    <div className="flex gap-2">
                      <input
                        type="date"
                        value={meetingDate}
                        aria-label="모임 날짜"
                        onChange={(e) => setMeetingDate(e.target.value)}
                        className="flex-1 bg-pink-50/50 border-none rounded-xl px-3 py-2 text-xs font-bold outline-none focus:ring-1 focus:ring-pink-200"
                      />
                      <input
                        type="time"
                        value={meetingTime}
                        aria-label="모임 시간"
                        onChange={(e) => setMeetingTime(e.target.value)}
                        className="flex-1 bg-pink-50/50 border-none rounded-xl px-3 py-2 text-xs font-bold outline-none focus:ring-1 focus:ring-pink-200"
                      />
                    </div>
                  </div>
                  <div className="col-span-2 space-y-1">
                    <label className="text-[10px] font-black text-pink-600 ml-1 uppercase">Location</label>
                    <input
                      type="text"
                      value={meetingLocation}
                      onChange={(e) => setMeetingLocation(e.target.value)}
                      placeholder="모임 장소를 입력하세요"
                      className="w-full bg-pink-50/50 border-none rounded-xl px-4 py-2 text-xs font-bold outline-none focus:ring-1 focus:ring-pink-200"
                    />
                  </div>
                </div>
              )}

              {canWriteNotice ? (
                <>
                  <textarea
                    value={newNotice}
                    onChange={(e) => setNewNotice(e.target.value)}
                    placeholder={noticeType === 'meeting' ? "모임 추가 안내 사항을 적어주세요" : "모두에게 알릴 소식을 적어주세요"}
                    className={`w-full ${noticeType === 'meeting' ? 'bg-pink-50/30' : 'bg-gray-50'} rounded-2xl p-4 text-sm outline-none resize-none min-h-[80px] font-medium transition-colors`}
                  />
                  <div className="flex justify-between items-center mt-3">
                    <span className="text-[10px] text-gray-300 font-bold ml-1">
                      {editingNoticeId !== null ? `${editingNoticeUser || currentUser} 공지 수정 중` : `${currentUser} 작성 중`}
                    </span>
                    <div className="flex items-center gap-2">
                      {editingNoticeId !== null && (
                        <button
                          type="button"
                          onClick={resetNoticeComposer}
                          className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs font-bold text-gray-500 transition-colors hover:bg-gray-50"
                        >
                          취소
                        </button>
                      )}
                      <button
                        onClick={handlePostNotice}
                        disabled={!newNotice.trim() || (noticeType === 'meeting' && !meetingDate)}
                        className={`${noticeType === 'meeting' ? 'bg-pink-500 hover:bg-pink-600 shadow-pink-200' : 'bg-blue-600 hover:bg-blue-700 shadow-blue-200'} text-white px-6 py-2.5 rounded-xl text-xs font-bold transition-all disabled:opacity-30 flex items-center gap-1 shadow-lg active:scale-95`}
                      >
                        <span className="material-icons-round text-sm">{editingNoticeId !== null ? 'edit' : 'send'}</span>
                        {editingNoticeId !== null ? '수정 저장' : noticeType === 'meeting' ? '모임 등록' : '등록'}
                      </button>
                    </div>
                  </div>
                </>
              ) : null}
            </div>

            {/* Voting Section */}
            {activeVotes.length > 0 && (
              <div className="space-y-4 mb-6">
                {activeVotes.map((vote) => {
                  const totalVoters = new Set(vote.options.flatMap(o => o.voters)).size;
                  return (
                    <div
                      key={vote.id}
                      className="bg-gradient-to-br from-indigo-500 to-purple-600 p-5 rounded-3xl shadow-xl shadow-indigo-200 text-white relative overflow-hidden group"
                    >
                      <div className="absolute top-0 right-0 p-4 opacity-20 scale-150 group-hover:rotate-12 transition-transform">
                        <span className="material-icons-round text-6xl">how_to_vote</span>
                      </div>
                      <div className="relative z-10">
                        <div className="flex items-center gap-2 mb-3">
                          <span className="text-[9px] font-black bg-white/20 px-2 py-0.5 rounded-full uppercase tracking-widest">
                            {vote.isMeetingVote ? '모임 투표' : '일반 투표'}
                          </span>
                          <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse"></span>
                          <span className="text-[10px] text-white/70">{totalVoters}명 참여</span>
                        </div>
                        <h4 className="text-lg font-black mb-1">{vote.title}</h4>
                        {vote.meetingLocation && (
                          <p className="text-xs text-white/70 mb-3 flex items-center gap-1">
                            <span className="material-icons-round text-sm">place</span>
                            {vote.meetingLocation}
                          </p>
                        )}
                        <button
                          onClick={() => {
                            setSelectedVote(vote);
                            setShowVote(true);
                          }}
                          className="w-full bg-white text-indigo-600 py-3 rounded-2xl font-black shadow-lg active:scale-95 transition-all text-sm flex items-center justify-center gap-2"
                        >
                          <span className="material-icons-round text-lg">touch_app</span>
                          투표 참여하기
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Create Vote Button (Admin) */}
            {isAdmin && (
              <button
                onClick={() => setShowCreateVote(true)}
                className="w-full p-4 bg-gradient-to-r from-purple-50 to-pink-50 border-2 border-dashed border-purple-200 rounded-2xl mb-6 flex items-center justify-center gap-2 text-purple-600 hover:bg-purple-100 transition-all font-bold"
              >
                <span className="material-icons-round">add_circle</span>
                <span>새 투표 만들기</span>
              </button>
            )}

            {/* Create Vote Modal */}
            {showCreateVote && (
              <div className="fixed inset-0 z-[150] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
                <div className="w-full max-w-sm bg-white rounded-[28px] overflow-hidden shadow-2xl animate-scale-in">
                  <header className="px-5 pt-5 pb-4 border-b border-gray-100">
                    <div className="flex justify-between items-center">
                      <h3 className="text-lg font-black text-gray-900">새 투표 만들기</h3>
                      <button onClick={() => setShowCreateVote(false)} className="w-9 h-9 flex items-center justify-center rounded-xl bg-gray-100 text-gray-400">
                        <span className="material-icons-round text-xl">close</span>
                      </button>
                    </div>
                  </header>

                  <div className="p-5 space-y-4 max-h-[60vh] overflow-y-auto">
                    <div>
                      <label className="text-xs font-bold text-gray-500 mb-1 block">투표 제목</label>
                      <input
                        type="text"
                        value={newVoteTitle}
                        onChange={(e) => setNewVoteTitle(e.target.value)}
                        placeholder="예: 3월 모임 날짜 투표"
                        className="w-full bg-gray-50 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-purple-200"
                      />
                    </div>

                    <div className="flex items-center gap-3 p-3 bg-purple-50 rounded-xl">
                      <input
                        type="checkbox"
                        id="isMeetingVote"
                        checked={newVoteIsMeeting}
                        onChange={(e) => setNewVoteIsMeeting(e.target.checked)}
                        className="w-5 h-5 accent-purple-600"
                      />
                      <label htmlFor="isMeetingVote" className="text-sm font-medium text-gray-700">
                        모임 일정 투표 (종료 시 자동 공지 등록)
                      </label>
                    </div>

                    {newVoteIsMeeting && (
                      <div>
                        <label className="text-xs font-bold text-gray-500 mb-1 block">모임 장소</label>
                        <input
                          type="text"
                          value={newVoteLocation}
                          onChange={(e) => setNewVoteLocation(e.target.value)}
                          placeholder="예: 강남역 BBQ"
                          className="w-full bg-gray-50 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-purple-200"
                        />
                      </div>
                    )}

                    <div>
                      <label className="text-xs font-bold text-gray-500 mb-2 block">투표 항목</label>
                      <div className="space-y-2">
                        {newVoteOptions.map((opt, idx) => (
                          <div key={idx} className="flex gap-2">
                            <input
                              type="text"
                              value={opt}
                              onChange={(e) => {
                                const newOpts = [...newVoteOptions];
                                newOpts[idx] = e.target.value;
                                setNewVoteOptions(newOpts);
                              }}
                              placeholder={`항목 ${idx + 1}`}
                              className="flex-1 bg-gray-50 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-purple-200"
                            />
                            {newVoteOptions.length > 2 && (
                              <button
                                onClick={() => {
                                  setNewVoteOptions(newVoteOptions.filter((_, i) => i !== idx));
                                }}
                                className="w-10 h-10 flex items-center justify-center rounded-xl bg-red-50 text-red-500"
                              >
                                <span className="material-icons-round text-lg">remove</span>
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="flex gap-2 mt-2">
                      <button
                        onClick={() => setNewVoteOptions([...newVoteOptions, ''])}
                        className="flex-1 py-3 border-2 border-dashed border-gray-200 rounded-xl text-gray-400 text-sm font-medium hover:border-purple-300 hover:text-purple-500 transition-all flex items-center justify-center gap-1"
                      >
                        <span className="material-icons-round text-lg">add</span>
                        항목 추가
                      </button>
                      <button
                        onClick={() => {
                          setSelectedDates([]);
                          setShowDatePicker(true);
                        }}
                        className="flex-1 py-3 bg-indigo-50 border-2 border-indigo-100 rounded-xl text-indigo-600 text-sm font-bold hover:bg-indigo-100 transition-all flex items-center justify-center gap-1"
                      >
                        <span className="material-icons-round text-lg">calendar_month</span>
                        날짜 선택 (달력)
                      </button>
                    </div>
                  </div>
                </div>

                {/* Inline Date Picker Overlay */}
                {showDatePicker && (
                  <div className="absolute inset-0 z-[160] bg-white flex flex-col p-5 animate-fade-in-up">
                    <header className="flex justify-between items-center mb-6">
                      <h3 className="text-lg font-black text-gray-900">날짜 선택</h3>
                      <button onClick={() => setShowDatePicker(false)} className="w-9 h-9 flex items-center justify-center rounded-xl bg-gray-100 text-gray-400">
                        <span className="material-icons-round text-xl">close</span>
                      </button>
                    </header>

                    <div className="flex-1 overflow-y-auto no-scrollbar">
                      <div className="flex items-center justify-between mb-6">
                        <h4 className="font-extrabold text-gray-800">{currentCalendarDate.getFullYear()}년 {currentCalendarDate.getMonth() + 1}월</h4>
                        <div className="flex gap-2">
                          <button
                            onClick={() => setCurrentCalendarDate(new Date(currentCalendarDate.getFullYear(), currentCalendarDate.getMonth() - 1, 1))}
                            className="w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center text-gray-600"
                          >
                            <span className="material-icons-round text-sm">chevron_left</span>
                          </button>
                          <button
                            onClick={() => setCurrentCalendarDate(new Date(currentCalendarDate.getFullYear(), currentCalendarDate.getMonth() + 1, 1))}
                            className="w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center text-gray-600"
                          >
                            <span className="material-icons-round text-sm">chevron_right</span>
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-7 gap-y-3 gap-x-1 text-center">
                        {['일', '월', '화', '수', '목', '금', '토'].map((d, i) => (
                          <span key={d} className={`text-[10px] font-bold ${i === 0 ? 'text-red-400' : i === 6 ? 'text-blue-400' : 'text-gray-400'}`}>{d}</span>
                        ))}
                        {Array(new Date(currentCalendarDate.getFullYear(), currentCalendarDate.getMonth(), 1).getDay()).fill(null).map((_, i) => <div key={`e-${i}`} />)}
                        {Array.from({ length: new Date(currentCalendarDate.getFullYear(), currentCalendarDate.getMonth() + 1, 0).getDate() }, (_, i) => i + 1).map(day => {
                          const dateObj = new Date(currentCalendarDate.getFullYear(), currentCalendarDate.getMonth(), day);
                          const dayName = ['일', '월', '화', '수', '목', '금', '토'][dateObj.getDay()];
                          const dateStr = `${currentCalendarDate.getMonth() + 1}월 ${day}일 (${dayName})`;
                          const isSelected = selectedDates.includes(dateStr);

                          return (
                            <button
                              key={day}
                              onClick={() => {
                                if (isSelected) {
                                  setSelectedDates(selectedDates.filter(d => d !== dateStr));
                                } else {
                                  setSelectedDates([...selectedDates, dateStr]);
                                }
                              }}
                              className={`h-10 flex items-center justify-center rounded-xl text-xs font-bold transition-all ${isSelected
                                ? 'bg-purple-600 text-white shadow-lg shadow-purple-200'
                                : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-100'
                                }`}
                            >
                              {day}
                            </button>
                          );
                        })}
                      </div>
                      <p className="mt-6 text-[10px] text-gray-400 font-medium leading-relaxed">
                        * 투표 항목으로 사용할 날짜를 모두 선택해 주세요.<br />
                        * 선택한 순서대로 투표 항목이 채워집니다.
                      </p>
                    </div>

                    <div className="pt-4 mt-auto">
                      <button
                        onClick={() => {
                          if (selectedDates.length === 0) {
                            alert('날짜를 선택해 주세요.');
                            return;
                          }
                          const newOptions = [...selectedDates];
                          while (newOptions.length < 4) newOptions.push('');
                          setNewVoteOptions(newOptions);
                          setShowDatePicker(false);
                        }}
                        className="w-full py-4 bg-gray-900 text-white font-black rounded-2xl active:scale-95 transition-all shadow-xl"
                      >
                        {selectedDates.length}개 날짜 선택 완료
                      </button>
                    </div>
                  </div>
                )}

                <div className="p-4 bg-gray-50 border-t border-gray-100">
                  <button
                    onClick={async () => {
                      if (!newVoteTitle.trim()) {
                        alert('투표 제목을 입력하세요.');
                        return;
                      }
                      const validOptions = newVoteOptions.filter(o => o.trim());
                      if (validOptions.length < 2) {
                        alert('최소 2개의 항목이 필요합니다.');
                        return;
                      }

                      const verifiedPassword = await getVerifiedAdminPassword({
                        forcePrompt: true,
                        promptMessage: '투표를 만들려면 관리자 비밀번호를 입력해주세요.'
                      });
                      if (!verifiedPassword) {
                        return;
                      }

                      try {
                        const res = await fetch('/api/votes', {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                            Authorization: verifiedPassword
                          },
                          body: JSON.stringify({
                            title: newVoteTitle,
                            options: validOptions,
                            createdBy: currentUser,
                            isMeetingVote: newVoteIsMeeting,
                            meetingLocation: newVoteLocation
                          })
                        });

                        if (res.ok) {
                          alert('투표가 생성되었습니다.');
                          setShowCreateVote(false);
                          setNewVoteTitle('');
                          setNewVoteOptions(['', '', '', '']);
                          setNewVoteIsMeeting(false);
                          setNewVoteLocation('');
                          fetchVotes();
                        }
                      } catch (e) {
                        alert('투표 생성 실패');
                      }
                    }}
                    className="w-full py-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white font-bold rounded-xl active:scale-95 transition-all"
                  >
                    투표 생성
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-3">
              {notices.length === 0 ? (
                <div className="text-center py-20 text-gray-300">
                  <span className="material-icons-round text-5xl mb-3">campaign</span>
                  <p className="text-sm font-bold">아무 소식도 없어요</p>
                </div>
              ) : (
                notices.map(notice => (
                  <div key={notice.id} className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 relative group animate-fade-in-up">
                    <div className="flex justify-between items-start mb-2">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 font-bold text-xs ring-2 ring-white shadow-sm">
                          {notice.user[0]}
                        </div>
                        <div className="flex flex-col">
                          <span className="text-[11px] font-extrabold text-gray-800">{notice.user}</span>
                          <span className="text-[10px] text-gray-400">{notice.date}</span>
                        </div>
                      </div>
                      {(isAdmin || (canWriteNotice && notice.user === currentUser)) && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEditNotice(notice)}
                            className="rounded-lg bg-gray-100 p-2 text-gray-500 transition-colors hover:bg-blue-50 hover:text-blue-600"
                            aria-label="공지 수정"
                          >
                            <span className="material-icons-round text-sm">edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteNotice(notice.id)}
                            className="rounded-lg bg-gray-100 p-2 text-gray-500 transition-colors hover:bg-red-50 hover:text-red-500"
                            aria-label="공지 삭제"
                          >
                            <span className="material-icons-round text-sm">delete</span>
                          </button>
                        </div>
                      )}
                    </div>
                    <p className="text-gray-800 text-sm leading-relaxed whitespace-pre-wrap font-medium pl-1 mt-1">
                      {notice.content}
                    </p>
                    {notice.type === 'meeting' && (
                      <div className="mt-4 p-3 bg-pink-50 rounded-xl border border-pink-100/50 space-y-2">
                        <div className="flex items-center gap-2 text-pink-600">
                          <span className="material-icons-round text-sm">event</span>
                          <span className="text-xs font-bold">일시: {notice.meetingDate} {notice.meetingTime}</span>
                        </div>
                        {notice.meetingLocation && (
                          <div className="flex items-center gap-2 text-pink-600">
                            <span className="material-icons-round text-sm">place</span>
                            <span className="text-xs font-bold">장소: {notice.meetingLocation}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </>
        )}

        {/* RECEIPT TAB */}
        {activeTab === 'receipt' && (
          <>
            <div
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-between p-4 bg-white border-2 border-dashed border-gray-200 rounded-2xl cursor-pointer hover:border-blue-400 hover:bg-blue-50/30 transition-all shadow-sm group"
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 bg-blue-100 text-blue-600 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform shadow-inner">
                  <span className="material-icons-round text-xl">camera_alt</span>
                </div>
                <div>
                  <p className="text-sm font-extrabold text-gray-800 tracking-tight">영수증 업로드 & 자동 분석</p>
                  <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Touch to Scan Receipt</p>
                </div>
              </div>
              <div className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center">
                <span className="material-icons-round text-gray-300 text-sm">add</span>
              </div>
              <input type="file" hidden ref={fileInputRef} accept="image/*" onChange={(e) => handleFileUpload(e.target.files)} />
            </div>

            {/* Grouped Receipt List */}
            <div className="space-y-6 mt-6">
              {groupedReceipts.map(([date, groupReceipts]) => (
                <div key={date}>
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <h3 className="text-xs font-bold text-gray-400 ml-1 flex items-center gap-2">
                      <span className="material-icons-round text-sm">calendar_today</span>
                      {date}
                    </h3>
                    <span className="rounded-full bg-gray-100 px-2.5 py-1 text-[10px] font-bold text-gray-500">
                      {groupReceipts.length}건
                    </span>
                  </div>
                  {receiptView === 'grid' ? (
                    <div className="grid grid-cols-2 gap-3">
                      {groupReceipts.map(receipt => (
                        <div
                          key={receipt.id}
                          className="bg-white p-3 rounded-2xl shadow-sm border border-gray-100 transition-transform"
                        >
                          <button
                            type="button"
                            onClick={() => openReceiptDetail(receipt, 'image')}
                            className="w-full text-left"
                          >
                            <div className="aspect-[4/3] rounded-xl overflow-hidden bg-gray-50 mb-3 relative">
                              <img src={receipt.dataUrl} alt={getReceiptTitle(receipt)} className="w-full h-full object-cover" />
                              {receipt.analyzed && (
                                <div className="absolute top-2 right-2 px-1.5 py-0.5 bg-blue-600/90 text-[8px] text-white font-extrabold rounded-full backdrop-blur-sm flex items-center gap-1">
                                  <span className="material-icons-round text-[10px]">auto_awesome</span>
                                  <span>자동분석</span>
                                </div>
                              )}
                            </div>
                          </button>
                          <div className="flex justify-between items-start gap-3">
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold text-gray-900 truncate">{getReceiptTitle(receipt)}</p>
                              <p className="text-[10px] text-gray-400 mt-0.5">{receipt.category || '기타'}</p>
                            </div>
                            <span className="text-xs font-black text-blue-600 whitespace-nowrap">₩{formatMoney(receipt.amount)}</span>
                          </div>
                          <div className="mt-3 flex gap-2">
                            <button
                              type="button"
                              onClick={() => openReceiptDetail(receipt, 'image')}
                              className="flex-1 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-[11px] font-bold text-gray-600"
                            >
                              그림 보기
                            </button>
                            <button
                              type="button"
                              onClick={() => openReceiptDetail(receipt, 'items')}
                              className="flex-1 rounded-xl bg-blue-600 px-3 py-2 text-[11px] font-bold text-white shadow-sm"
                            >
                              상세 내역
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {groupReceipts.map(receipt => (
                        <div
                          key={receipt.id}
                          className="bg-white p-3 rounded-2xl shadow-sm border border-gray-100"
                        >
                          <div className="flex gap-3">
                            <button
                              type="button"
                              onClick={() => openReceiptDetail(receipt, 'image')}
                              className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-gray-50"
                            >
                              <img src={receipt.dataUrl} alt={getReceiptTitle(receipt)} className="h-full w-full object-cover" />
                              {receipt.analyzed && (
                                <span className="absolute right-1.5 top-1.5 rounded-full bg-blue-600/90 px-1.5 py-0.5 text-[8px] font-extrabold text-white">
                                  AI
                                </span>
                              )}
                            </button>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-black text-gray-900">{getReceiptTitle(receipt)}</p>
                                  <p className="mt-1 text-[11px] font-semibold text-gray-400">
                                    {receipt.category || '기타'} · {receipt.user || '익명'}
                                  </p>
                                </div>
                                <span className="whitespace-nowrap text-sm font-black text-blue-600">
                                  ₩{formatMoney(receipt.amount)}
                                </span>
                              </div>
                              <p className="mt-2 line-clamp-2 text-xs font-medium leading-relaxed text-gray-500">
                                {receipt.items || '상세 내역 정보가 없습니다.'}
                              </p>
                              <div className="mt-3 flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => openReceiptDetail(receipt, 'image')}
                                  className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-[11px] font-bold text-gray-600"
                                >
                                  그림 보기
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openReceiptDetail(receipt, 'items')}
                                  className="rounded-xl bg-blue-600 px-3 py-2 text-[11px] font-bold text-white shadow-sm"
                                >
                                  상세 내역
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {receipts.length === 0 && (
              <div className="text-center py-20 text-gray-300">
                <span className="material-icons-round text-5xl mb-3">receipt_long</span>
                <p className="text-sm font-bold">등록된 영수증이 없습니다.</p>
              </div>
            )}
          </>
        )}
      </div>

      {/* Receipt Detail Modal */}
      {
        selectedReceipt && (
          <div className="fixed inset-0 z-[120] bg-black/90 flex flex-col animate-fade-in">
            {/* Header */}
            <div className="h-14 flex items-center justify-between px-4 text-white shrink-0">
              <div className="min-w-0">
                <h2 className="truncate font-bold text-lg">{getReceiptTitle(selectedReceipt)}</h2>
                <p className="text-[11px] font-semibold text-white/60">{getReceiptDate(selectedReceipt)}</p>
              </div>
              <button onClick={() => setSelectedReceipt(null)} className="p-2 rounded-full hover:bg-white/10">
                <span className="material-icons-round text-2xl">close</span>
              </button>
            </div>

            {/* Tabs */}
            <div className="px-4 pb-4 shrink-0">
              <div className="flex bg-white/10 p-1 rounded-xl backdrop-blur-md">
                <button
                  onClick={() => setDetailViewMode('image')}
                  className={`flex-1 py-2.5 rounded-lg text-sm font-bold transition-all flex items-center justify-center gap-2 ${detailViewMode === 'image' ? 'bg-white text-black shadow-lg' : 'text-white/60'}`}
                >
                  <span className="material-icons-round text-base">image</span>
                  영수증 원본
                </button>
                <button
                  onClick={() => setDetailViewMode('items')}
                  className={`flex-1 py-2.5 rounded-lg text-sm font-bold transition-all flex items-center justify-center gap-2 ${detailViewMode === 'items' ? 'bg-white text-black shadow-lg' : 'text-white/60'}`}
                >
                  <span className="material-icons-round text-base">list</span>
                  상세 내역
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-auto p-4 flex items-center justify-center">
              {detailViewMode === 'image' ? (
                <img src={selectedReceipt.dataUrl} alt="영수증 원본" className="max-w-full max-h-full rounded-xl shadow-2xl ring-1 ring-white/20" />
              ) : (
                <div className="w-full h-full bg-white rounded-2xl p-6 overflow-y-auto">
                  <div className="mb-6 flex items-end justify-between gap-3 border-b border-gray-100 pb-4">
                    <div>
                      <p className="text-xs text-gray-400 font-bold mb-1">총 합계금액</p>
                      <p className="text-3xl font-black text-blue-600 tracking-tighter">
                        ₩{formatMoney(isEditingReceipt && editingReceipt ? Number(editingReceipt.amountInput || 0) : selectedReceipt.amount)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {isAdmin && !isEditingReceipt && (
                        <button
                          type="button"
                          onClick={handleStartEditReceipt}
                          className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700"
                        >
                          수정
                        </button>
                      )}
                      <span className="rounded bg-gray-100 px-2 py-1 text-xs font-bold text-gray-500">
                        {getReceiptDate(selectedReceipt)}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {isEditingReceipt && editingReceipt ? (
                      <div className="space-y-4">
                        <div className="rounded-xl bg-gray-50 p-4">
                          <label className="mb-2 block text-xs font-bold text-gray-400">제목 또는 장소</label>
                          <input
                            type="text"
                            value={editingReceipt.merchant || ''}
                            onChange={(event) => setEditingReceipt((prev) => prev ? { ...prev, merchant: event.target.value } : prev)}
                            placeholder="예: 3월28일 모임"
                            className="h-11 w-full rounded-xl border border-gray-200 bg-white px-4 text-sm font-bold text-gray-800 outline-none focus:border-blue-400"
                          />
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div className="rounded-xl bg-gray-50 p-4">
                            <label className="mb-2 block text-xs font-bold text-gray-400">결제 일시</label>
                            <input
                              type="text"
                              value={editingReceipt.purchaseDate || ''}
                              onChange={(event) => setEditingReceipt((prev) => prev ? { ...prev, purchaseDate: event.target.value } : prev)}
                              placeholder="예: 3/28 (토) 21:04"
                              className="h-11 w-full rounded-xl border border-gray-200 bg-white px-4 text-sm font-semibold text-gray-700 outline-none focus:border-blue-400"
                            />
                          </div>
                          <div className="rounded-xl bg-gray-50 p-4">
                            <label className="mb-2 block text-xs font-bold text-gray-400">금액</label>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={editingReceipt.amountInput}
                              onChange={(event) => setEditingReceipt((prev) => prev ? { ...prev, amountInput: event.target.value } : prev)}
                              placeholder="653100"
                              className="h-11 w-full rounded-xl border border-gray-200 bg-white px-4 text-sm font-bold text-blue-600 outline-none focus:border-blue-400"
                            />
                          </div>
                        </div>

                        <div className="rounded-xl bg-gray-50 p-4">
                          <label className="mb-2 block text-xs font-bold text-gray-400">카테고리</label>
                          <input
                            type="text"
                            value={editingReceipt.category || ''}
                            onChange={(event) => setEditingReceipt((prev) => prev ? { ...prev, category: event.target.value } : prev)}
                            placeholder="정규모임"
                            className="h-11 w-full rounded-xl border border-gray-200 bg-white px-4 text-sm font-semibold text-gray-700 outline-none focus:border-blue-400"
                          />
                        </div>

                        <div className="rounded-xl bg-gray-50 p-4">
                          <label className="mb-2 block text-xs font-bold text-gray-400">상세 요약</label>
                          <textarea
                            value={editingReceipt.items || ''}
                            onChange={(event) => setEditingReceipt((prev) => prev ? { ...prev, items: event.target.value } : prev)}
                            placeholder={'예:\n3/28 (토) 21:04 강씨목삼 부산동래점 424,000원\n3/28 (토) 23:49 눈꽃(명륜동) 154,100원\n3/29 (일) 01:40 골든노래연습장 75,000원\n이한욱 찬조 100,000원\n총합 653,100원'}
                            className="min-h-[180px] w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-medium leading-relaxed text-gray-800 outline-none focus:border-blue-400"
                          />
                        </div>

                        <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
                          <div className="mb-1 flex justify-between gap-3">
                            <span className="text-xs font-bold text-blue-600">파일명</span>
                            <span className="truncate pl-4 text-xs font-bold text-gray-700">{selectedReceipt.name}</span>
                          </div>
                          <div className="flex justify-between gap-3">
                            <span className="text-xs font-bold text-blue-600">등록자</span>
                            <span className="text-xs font-bold text-gray-700">{selectedReceipt.user || '익명'}</span>
                          </div>
                        </div>

                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={handleCancelEditReceipt}
                            className="flex-1 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-bold text-gray-700"
                          >
                            취소
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleSaveReceipt()}
                            className="flex-1 rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white shadow-sm"
                          >
                            수정 저장
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="rounded-xl bg-gray-50 p-4">
                          <p className="mb-2 text-xs font-bold text-gray-400">구매 내역 요약</p>
                          <p className="whitespace-pre-wrap text-gray-800 font-medium leading-relaxed">
                            {selectedReceipt.items || "상세 내역 정보가 없습니다."}
                          </p>
                        </div>

                        <div className="bg-blue-50 p-4 rounded-xl border border-blue-100">
                          <div className="flex justify-between mb-1">
                            <span className="text-xs text-blue-600 font-bold">파일명</span>
                            <span className="text-xs font-bold text-gray-700 truncate pl-4">{selectedReceipt.name}</span>
                          </div>
                          <div className="flex justify-between mb-1">
                            <span className="text-xs text-blue-600 font-bold">카테고리</span>
                            <span className="text-xs font-bold text-gray-700">{selectedReceipt.category || "미분류"}</span>
                          </div>
                          {selectedReceipt.merchant && (
                            <div className="flex justify-between mb-1">
                              <span className="text-xs text-blue-600 font-bold">제목/장소</span>
                              <span className="text-xs font-bold text-gray-700">{selectedReceipt.merchant}</span>
                            </div>
                          )}
                          <div className="flex justify-between">
                            <span className="text-xs text-blue-600 font-bold">등록자</span>
                            <span className="text-xs font-bold text-gray-700">{selectedReceipt.user || "익명"}</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setDetailViewMode('image')}
                          className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-bold text-gray-700"
                        >
                          영수증 그림 보기
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
            {onQueueClaimFromReceipt && isAdmin && (
              <div className="shrink-0 border-t border-white/10 bg-black/40 px-4 py-4">
                <button
                  onClick={() => {
                    onQueueClaimFromReceipt(selectedReceipt);
                    setSelectedReceipt(null);
                  }}
                  className="w-full rounded-2xl bg-white px-4 py-4 text-sm font-black text-slate-900 shadow-xl active:scale-[0.98] transition-all"
                >
                  청구 리스트에 담기
                </button>
              </div>
            )}
          </div>
        )
      }

      {/* Vote Component */}
      {
        showVote && selectedVote && (
          <VoteComponent
            voteId={selectedVote.id}
            title={selectedVote.title}
            options={selectedVote.options}
            createdBy={selectedVote.createdBy}
            isMeetingVote={selectedVote.isMeetingVote}
            meetingLocation={selectedVote.meetingLocation}
            loginName={currentUser}
            onClose={() => {
              setShowVote(false);
              setSelectedVote(null);
              fetchVotes();
              onRefreshNotices();
            }}
          />
        )
      }

    </div>
  );
}
