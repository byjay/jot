import React, { useState, useEffect, useRef } from 'react';
import { getReceipts, saveReceipt, updateReceipt } from '../services/storage';
import { Notice, Receipt, Vote, VoteOption } from '../types';
import { analyzeReceiptWithAI } from '../services/aiService';
import { canWriteNotices, isAdditionalNoticeWriterName } from '../services/memberAccess';
import { initKakaoSDK } from '../services/kakaoService';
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
  const [newVoteAnonymous, setNewVoteAnonymous] = useState(false);
  const [cachedAdminPw, setCachedAdminPw] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [currentCalendarDate, setCurrentCalendarDate] = useState(new Date());

  // Load Active Votes from API
  const fetchVotes = async () => {
    try {
      const res = await fetch('/api/votes');
      if (res.ok) {
        const data = await res.json() as any[];
        setActiveVotes(data);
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
  const [receiptTitle, setReceiptTitle] = useState('');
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

  const buildNoticeShareText = (notice: Notice) => {
    const title = notice.type === 'meeting' ? '[사이좋계 모임 공지]' : '[사이좋계 공지]';
    const meetingInfo = notice.type === 'meeting'
      ? [
        notice.meetingDate ? `일시: ${notice.meetingDate}${notice.meetingTime ? ` ${notice.meetingTime}` : ''}` : '',
        notice.meetingLocation ? `장소: ${notice.meetingLocation}` : '',
      ].filter(Boolean).join('\n')
      : '';

    return [
      title,
      `작성: ${notice.user}`,
      meetingInfo,
      notice.content.trim(),
      '',
      '앱에서 공지와 장부를 확인하세요.',
    ].filter(Boolean).join('\n');
  };

  const shareNoticeToKakao = async (notice: Notice) => {
    const text = buildNoticeShareText(notice);
    const shareUrl = window.location.origin || 'https://jot.blogreet.com';
    const Kakao = window.Kakao;

    try {
      if (initKakaoSDK() && typeof Kakao?.Share?.sendDefault === 'function') {
        Kakao.Share.sendDefault({
          objectType: 'text',
          text,
          link: {
            mobileWebUrl: shareUrl,
            webUrl: shareUrl,
          },
          buttonTitle: '사이좋계 열기',
        });
        return;
      }

      if (navigator.share) {
        await navigator.share({
          title: notice.type === 'meeting' ? '사이좋계 모임 공지' : '사이좋계 공지',
          text,
          url: shareUrl,
        });
        return;
      }

      await navigator.clipboard.writeText(`${text}\n${shareUrl}`);
      alert('카카오 공유 준비가 안 되어 공지 내용을 클립보드에 복사했습니다.');
    } catch (error) {
      console.error('Kakao share failed:', error);
      alert('카카오톡 공유 창을 열지 못했습니다. 잠시 후 다시 시도해주세요.');
    }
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

      const savedNotice = notice as Notice;
      if (window.confirm('공지 저장 완료. 기존 카카오 단체방에 공유할까요?')) {
        await shareNoticeToKakao(savedNotice);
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

const [pendingImages, setPendingImages] = useState<{file: File; dataUrl: string}[]>([]);

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const imageFiles = Array.from(files).filter(f => f.type.startsWith('image/'));
    if (imageFiles.length === 0) { alert('이미지 파일만 업로드 가능합니다.'); return; }
    const remaining = 5 - pendingImages.length;
    const toAdd = imageFiles.slice(0, remaining);
    if (toAdd.length < imageFiles.length) alert('영수증은 한 번에 최대 5장까지 등록할 수 있습니다.');
    const newPending: {file: File; dataUrl: string}[] = [];
    for (const file of toAdd) {
      const dataUrl = await new Promise<string>((res, rej) => {
        const r = new FileReader(); r.onload = (ev) => res(ev.target?.result as string); r.onerror = rej; r.readAsDataURL(file);
      });
      newPending.push({ file, dataUrl });
    }
    setPendingImages(prev => [...prev, ...newPending].slice(0, 5));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removePendingImage = (idx: number) => setPendingImages(prev => prev.filter((_, i) => i !== idx));

  const compressImage = (dataUrl: string, maxSize = 800, quality = 0.5): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let w = img.width, h = img.height;
        if (w > maxSize || h > maxSize) {
          const ratio = Math.min(maxSize / w, maxSize / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  };

  const formatDateKR = () => {
    const d = new Date();
    const y = String(d.getFullYear()).slice(2);
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return y + '.' + m + '.' + dd;
  };

  const getReceiptImages = (receipt: Receipt): string[] => {
    try {
      if (receipt.dataUrl.startsWith('[')) {
        const arr = JSON.parse(receipt.dataUrl);
        if (Array.isArray(arr)) return arr;
      }
    } catch {}
    return [receipt.dataUrl];
  };

  const submitPendingReceipts = async () => {
    if (pendingImages.length === 0) return;
    setIsAnalyzing(true);
    try {
      // 모든 이미지 압축
      const compressedImages: string[] = [];
      for (const { file, dataUrl } of pendingImages) {
        try {
          compressedImages.push(await compressImage(dataUrl));
        } catch (e) {
          console.warn('Compress failed for ' + file.name);
        }
      }
      if (compressedImages.length === 0) {
        alert('이미지 압축에 실패했습니다.');
        return;
      }

      // 첫 번째 이미지로 AI 분석
      const analysis = await analyzeReceiptWithAI(compressedImages[0]);
      const today = formatDateKR();
      const title = receiptTitle.trim() || analysis?.merchant || pendingImages[0].file.name.replace(/\.[^.]+$/, '');

      // 여러 이미지를 JSON 배열로 저장 (1개면 그냥 문자열)
      const dataUrlValue = compressedImages.length > 1
        ? JSON.stringify(compressedImages)
        : compressedImages[0];

      const nr: Receipt = {
        id: Date.now(), name: title, user: currentUser,
        date: today, dataUrl: dataUrlValue,
        amount: analysis?.amount || 0,
        items: analysis?.items || '항목 점검 필요',
        purchaseDate: analysis?.purchaseDate || today,
        category: analysis?.category || '기타',
        analyzed: !!analysis,
        merchant: analysis?.merchant || ''
      };
      await saveReceipt(nr);
      await refreshReceipts();
      setPendingImages([]);
      setReceiptTitle('');
      alert(compressedImages.length + '장의 이미지가 1건의 영수증으로 저장되었습니다.');
    } catch (err) {
      console.error('Receipt upload failed:', err);
      alert('영수증 저장 실패: ' + (err instanceof Error ? err.message : '알 수 없는 오류'));
    } finally {
      setIsAnalyzing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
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

  const groupedReceipts = useMemo(() => {
    const grouped: Record<string, Receipt[]> = {};
    receipts.forEach(receipt => {
      const cat = receipt.category?.trim() || '기타';
      const date = getReceiptDate(receipt);
      const key = cat + ' | ' + date;
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(receipt);
    });
    return Object.entries(grouped)
      .sort((a, b) => {
        const dateA = a[1][0] ? getReceiptDate(a[1][0]) : '';
        const dateB = b[1][0] ? getReceiptDate(b[1][0]) : '';
        return dateB.localeCompare(dateA);
      })
      .map(([key, items]) => [key, [...items].sort((a, b) => b.id - a.id)] as const);
  }, [receipts]);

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
    if (!selectedReceipt || !editingReceipt || (!isAdmin && selectedReceipt.user !== currentUser)) {
      return;
    }

    let verifiedPassword = '';
    if (isAdmin) {
      const pw = await getVerifiedAdminPassword({
        forcePrompt: true,
        promptMessage: '영수증 내용을 수정하려면 관리자 비밀번호를 입력해주세요.'
      });
      if (!pw) return;
      verifiedPassword = pw;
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

  const canEditReceipt = (receipt: Receipt) => isAdmin || receipt.user === currentUser;

  const handleDeleteReceipt = async () => {
    if (!selectedReceipt) return;
    if (!confirm(getReceiptTitle(selectedReceipt) + ' 영수증을 삭제하시겠습니까?')) return;
    try {
      let headers: Record<string, string> = {};
      if (isAdmin) {
        const pw = await getVerifiedAdminPassword({ forcePrompt: true, promptMessage: '삭제하려면 관리자 비밀번호를 입력하세요.' });
        if (!pw) return;
        headers['Authorization'] = pw;
      }
      const res = await fetch('/api/receipts?id=' + selectedReceipt.id + '&user=' + encodeURIComponent(currentUser), {
        method: 'DELETE', headers
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || '삭제 실패');
      }
      await refreshReceipts();
      setSelectedReceipt(null);
      alert('영수증이 삭제되었습니다.');
    } catch (e: any) {
      alert(e.message || '삭제 실패');
    }
  };

  return (
    <div className="jot-page flex flex-col h-full max-w-7xl mx-auto p-3 sm:p-4 md:p-6 animate-fade-in relative">

      {isAnalyzing && (
        <div className="absolute inset-0 z-[100] bg-white/80 backdrop-blur-sm flex flex-col items-center justify-center space-y-4">
          <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          <div className="text-center">
            <p className="font-extrabold text-[#3182f6]">Smart Analysis</p>
            <p className="text-xs text-gray-500 font-bold">영수증 내용을 분석하고 있습니다...</p>
          </div>
        </div>
      )}

      {/* Top Tabs */}
      <div className="jot-panel px-5 pt-4 pb-2 sticky top-0 z-20 flex justify-between items-end flex-wrap gap-2 sm:flex-nowrap">
        <div className="flex gap-6">
          <button
            onClick={() => setActiveTab('notice')}
            className={`pb-3 text-sm font-bold transition-all relative ${activeTab === 'notice' ? 'text-slate-950 border-b-2 border-[#3182f6]' : 'text-slate-400'}`}
          >
            공지사항
          </button>
          <button
            onClick={() => setActiveTab('receipt')}
            className={`pb-3 text-sm font-bold transition-all relative ${activeTab === 'receipt' ? 'text-slate-950 border-b-2 border-[#3182f6]' : 'text-slate-400'}`}
          >
            영수증
          </button>
        </div>
        {activeTab === 'receipt' && (
          <div className="jot-tab-shell flex p-1 mb-2">
            <button
              onClick={() => setReceiptView('grid')}
              className={`p-1.5 rounded-md transition-all ${receiptView === 'grid' ? 'bg-white text-[#3182f6] shadow-sm' : 'text-gray-400'}`}
            >
              <span className="material-icons-round text-[18px]">grid_view</span>
            </button>
            <button
              onClick={() => setReceiptView('list')}
              className={`p-1.5 rounded-md transition-all ${receiptView === 'list' ? 'bg-white text-[#3182f6] shadow-sm' : 'text-gray-400'}`}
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
            <div className="jot-panel p-5 mb-6 group transition-all">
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
                        className={`${noticeType === 'meeting' ? 'bg-pink-500 hover:bg-pink-600 shadow-pink-200' : 'bg-[#3182f6] hover:bg-blue-700 shadow-blue-200'} text-white px-6 py-2.5 rounded-xl text-xs font-bold transition-all disabled:opacity-30 flex items-center gap-1 shadow-lg active:scale-95`}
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
                      {isAdmin && (
                        <button
                          onClick={async (e) => {
                            e.stopPropagation();
                            if (!confirm(vote.title + ' 투표를 삭제하시겠습니까?')) return;
                            const pw = await getVerifiedAdminPassword({ forcePrompt: true, promptMessage: '삭제하려면 관리자 비밀번호를 입력하세요.' });
                            if (!pw) return;
                            try {
                              await fetch('/api/votes?id=' + vote.id + '&admin=true', {
                                method: 'DELETE', headers: { Authorization: pw }
                              });
                              fetchVotes();
                            } catch { alert('삭제 실패'); }
                          }}
                          className="absolute top-3 right-3 z-20 w-8 h-8 flex items-center justify-center rounded-full bg-white/20 hover:bg-red-500/80 text-white/60 hover:text-white transition-all"
                        >
                          <span className="material-icons-round text-base">delete</span>
                        </button>
                      )}
                      <div className="relative z-10">
                        <div className="flex items-center gap-2 mb-3">
                          <span className="text-[9px] font-black bg-white/20 px-2 py-0.5 rounded-full uppercase tracking-widest">
                            {vote.isMeetingVote ? '모임 투표' : '일반 투표'}
                          </span>
                          {vote.active ? <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse"></span> : <span className="text-[9px] font-black bg-red-400/30 px-2 py-0.5 rounded-full">종료</span>}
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
                          onClick={async () => {
                            if (isAdmin) {
                              const pw = await getVerifiedAdminPassword({ promptMessage: '관리자 비밀번호를 입력하세요.' });
                              if (pw) setCachedAdminPw(pw);
                            }
                            setSelectedVote(vote);
                            setShowVote(true);
                          }}
                          className="w-full bg-white text-indigo-600 py-3 rounded-2xl font-black shadow-lg active:scale-95 transition-all text-sm flex items-center justify-center gap-2"
                        >
                          <span className="material-icons-round text-lg">{vote.active ? 'touch_app' : 'bar_chart'}</span>
                          {vote.active ? '투표 참여하기' : '결과 보기'}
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

                <div className="px-4 py-3 flex items-center justify-between border-t border-gray-100">
                  <div className="flex items-center gap-2">
                    <span className="material-icons-round text-gray-400 text-lg">visibility_off</span>
                    <span className="text-xs font-bold text-gray-600">무기명 투표</span>
                    <span className="text-[10px] text-gray-400">(1주일 후 자동종료)</span>
                  </div>
                  <button
                    onClick={() => setNewVoteAnonymous(!newVoteAnonymous)}
                    className={`w-11 h-6 rounded-full transition-all ${newVoteAnonymous ? 'bg-purple-500' : 'bg-gray-300'}`}
                  >
                    <div className={`w-5 h-5 bg-white rounded-full shadow transform transition-transform ${newVoteAnonymous ? 'translate-x-5' : 'translate-x-0.5'}`} />
                  </button>
                </div>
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

            <div className="jot-panel overflow-hidden animate-fade-in-up">
              <div className="overflow-x-auto no-scrollbar">
                <table className="w-full text-left border-collapse min-w-[600px]">
                  <thead>
                    <tr className="bg-gray-50/50 border-b border-gray-100/50">
                      <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest whitespace-nowrap">Status</th>
                      <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest whitespace-nowrap">작성자</th>
                      <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">공지 내용</th>
                      <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest whitespace-nowrap">게시일</th>
                      <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right whitespace-nowrap">관리</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {notices.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-6 py-20 text-center text-gray-300">
                          <span className="material-icons-round text-5xl mb-3 block">campaign</span>
                          <p className="text-sm font-bold tracking-tight">아무 소식도 없어요</p>
                        </td>
                      </tr>
                    ) : (
                      notices.map(notice => (
                        <tr key={notice.id} className="group hover:bg-[#F7FBF8]/30 transition-all duration-300">
                          <td className="px-6 py-5 whitespace-nowrap">
                            {notice.type === 'meeting_popup' ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 text-amber-600 text-[10px] font-black rounded-lg border border-amber-100/50 shadow-sm">
                                <span className="material-icons-round text-[14px]">monetization_on</span>
                                정산 공지
                              </span>
                            ) : notice.type === 'meeting' ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-pink-50 text-pink-600 text-[10px] font-black rounded-lg border border-pink-100/50 shadow-sm">
                                <span className="material-icons-round text-[14px]">event</span>
                                모임 공지
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#e8f3ff] text-[#3182f6] text-[10px] font-black rounded-lg border border-[#3182f6]/20 shadow-sm">
                                <span className="material-icons-round text-[14px]">campaign</span>
                                일반 공지
                              </span>
                            )}
                          </td>
                          <td className="px-6 py-5 whitespace-nowrap">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-50 to-indigo-50 border border-[#3182f6]/20 flex items-center justify-center text-[#3182f6] font-black text-xs shadow-sm">
                                {notice.user[0]}
                              </div>
                              <span className="text-[12px] font-black text-gray-800 tracking-tight">{notice.user}</span>
                            </div>
                          </td>
                          <td className="px-6 py-5">
                            <div className="flex flex-col gap-1.5 font-pretendard break-keep-all">
                              <p className="text-gray-700 text-[12px] leading-relaxed font-bold tracking-tight whitespace-pre-wrap max-w-sm">
                                {notice.content}
                              </p>
                              {(notice.type === 'meeting' || notice.type === 'meeting_popup') && (
                                <div className="flex flex-wrap gap-3 mt-1.5">
                                  {(notice.meetingDate || notice.meetingTime) && (
                                    <span className="inline-flex items-center gap-1 text-[10px] text-pink-500 font-extrabold bg-pink-50/50 px-2 py-0.5 rounded-full">
                                      <span className="material-icons-round text-[12px]">schedule</span>
                                      {notice.meetingDate || ''} {notice.meetingTime || ''}
                                    </span>
                                  )}
                                  {notice.meetingLocation && (
                                    <span className="inline-flex items-center gap-1 text-[10px] text-pink-500 font-extrabold bg-pink-50/50 px-2 py-0.5 rounded-full">
                                      <span className="material-icons-round text-[12px]">place</span>
                                      {notice.meetingLocation}
                                    </span>
                                  )}
                                </div>
                              )}
                              {notice.type === 'meeting_popup' && (
                                <div className="flex flex-col gap-1.5 mt-1.5">
                                  <div className="flex flex-wrap gap-2">
                                    <span className="inline-flex items-center gap-1 text-[10px] text-amber-600 font-extrabold bg-amber-50/50 px-2 py-0.5 rounded-full">
                                      <span className="material-icons-round text-[12px]">lock_clock</span>
                                      마감: {notice.expiredAt ? new Date(notice.expiredAt).toLocaleString('ko-KR', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '미정'}
                                    </span>
                                    <span className="inline-flex items-center gap-1 text-[10px] text-amber-600 font-extrabold bg-amber-50/50 px-2 py-0.5 rounded-full">
                                      <span className="material-icons-round text-[12px]">payments</span>
                                      1인당 ₩{notice.perMemberAmount?.toLocaleString()} (총 ₩{notice.targetAmount?.toLocaleString()})
                                    </span>
                                  </div>
                                  {notice.settlementData && (() => {
                                    try {
                                      const items = JSON.parse(notice.settlementData) as any[];
                                      if (items && items.length > 0) {
                                        return (
                                          <div className="text-[10px] text-gray-500 font-semibold bg-gray-50 p-2.5 rounded-xl border border-gray-100/60 max-w-sm">
                                            <span className="font-extrabold text-gray-700 block mb-1">정산 내역 요약:</span>
                                            <ul className="list-disc list-inside space-y-0.5 text-gray-600">
                                              {items.slice(0, 3).map((item: any, i: number) => (
                                                <li key={i}>{item.item}: ₩{item.amount?.toLocaleString()} {item.note && `(${item.note})`}</li>
                                              ))}
                                              {items.length > 3 && <li>외 {items.length - 3}건...</li>}
                                            </ul>
                                          </div>
                                        );
                                      }
                                    } catch { return null; }
                                    return null;
                                  })()}
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-5 whitespace-nowrap">
                            <span className="text-[10px] font-black text-gray-400 tracking-widest">{notice.date}</span>
                          </td>
                          <td className="px-6 py-5 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-all transform sm:translate-x-2 sm:group-hover:translate-x-0">
                              {canWriteNotice && (
                                <button
                                  onClick={() => void shareNoticeToKakao(notice)}
                                  className="inline-flex h-8 items-center justify-center gap-1 rounded-full border border-[#FEE500] bg-[#FEE500] px-3 text-[10px] font-black text-slate-950 shadow-sm hover:bg-[#F7D900] transition-all"
                                  title="카카오톡 공유"
                                >
                                  <span className="material-icons-round text-sm">ios_share</span>
                                  카톡
                                </button>
                              )}
                              {(isAdmin || (canWriteNotice && notice.user === currentUser)) && (
                                <>
                                <button
                                  onClick={() => startEditNotice(notice)}
                                  className="w-8 h-8 flex items-center justify-center bg-white text-gray-400 rounded-full border border-gray-100 shadow-sm hover:text-[#3182f6] hover:border-[#3182f6]/20 hover:shadow-md transition-all"
                                  title="수정"
                                >
                                  <span className="material-icons-round text-sm">edit</span>
                                </button>
                                <button
                                  onClick={() => handleDeleteNotice(notice.id)}
                                  className="w-8 h-8 flex items-center justify-center bg-white text-gray-400 rounded-full border border-gray-100 shadow-sm hover:text-red-500 hover:border-red-100 hover:shadow-md transition-all"
                                  title="삭제"
                                >
                                  <span className="material-icons-round text-sm">delete</span>
                                </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {/* RECEIPT TAB */}
        {activeTab === 'receipt' && (
          <>
            <div className="jot-panel p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="material-icons-round text-[#3182f6] text-lg">receipt_long</span>
                  <span className="text-sm font-extrabold text-gray-800">영수증 등록</span>
                  <span className="text-[10px] bg-[#e8f3ff] text-[#3182f6] px-2 py-0.5 rounded-full font-bold">{pendingImages.length}/5</span>
                </div>
                {pendingImages.length > 0 && (
                  <button onClick={submitPendingReceipts} className="flex items-center gap-1 bg-[#3182f6] text-white px-3 py-1.5 rounded-xl text-xs font-bold shadow-lg shadow-blue-200 active:scale-95 transition-all" disabled={isAnalyzing}>
                    <span className="material-icons-round text-sm">{isAnalyzing ? 'hourglass_top' : 'cloud_upload'}</span>
                    {isAnalyzing ? '분석중...' : '분석/저장'}
                  </button>
                )}
              </div>
              {pendingImages.length > 0 && (
                <input
                  type="text"
                  placeholder="제목 입력 (예: 3월 정규모임 식비)"
                  value={receiptTitle}
                  onChange={(e) => setReceiptTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent"
                />
              )}
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                {pendingImages.map((img, idx) => (
                  <div key={idx} className="relative shrink-0 w-20 h-20 rounded-xl overflow-hidden border-2 border-gray-100 shadow-sm group/thumb">
                    <img src={img.dataUrl} alt="" className="w-full h-full object-cover" />
                    <button onClick={() => removePendingImage(idx)} className="absolute top-0.5 right-0.5 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center opacity-80 group-hover/thumb:opacity-100 transition-opacity shadow">
                      <span className="material-icons-round text-xs">close</span>
                    </button>
                    <div className="absolute bottom-0 left-0 right-0 bg-black/40 text-white text-[8px] text-center py-0.5 font-bold">{idx + 1}</div>
                  </div>
                ))}
                {pendingImages.length < 5 && (
                  <button onClick={() => fileInputRef.current?.click()} className="shrink-0 w-20 h-20 rounded-xl border-2 border-dashed border-gray-200 flex flex-col items-center justify-center text-gray-400 hover:border-blue-400 hover:text-blue-500 hover:bg-[#e8f3ff]/50 transition-all active:scale-95">
                    <span className="material-icons-round text-2xl">add</span>
                    <span className="text-[8px] font-bold mt-0.5">추가</span>
                  </button>
                )}
              </div>
              <input type="file" hidden ref={fileInputRef} accept="image/*" multiple onChange={(e) => handleFileUpload(e.target.files)} />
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
                              <img src={getReceiptImages(receipt)[0]} alt={getReceiptTitle(receipt)} className="w-full h-full object-cover" />
                              {getReceiptImages(receipt).length > 1 && (
                                <span className="absolute top-1 right-1 bg-black/60 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full">{getReceiptImages(receipt).length}장</span>
                              )}
                              {receipt.analyzed && (
                                <div className="absolute top-2 right-2 px-1.5 py-0.5 bg-[#3182f6]/90 text-[8px] text-white font-extrabold rounded-full backdrop-blur-sm flex items-center gap-1">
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
                            <span className="text-xs font-black text-[#3182f6] whitespace-nowrap">\{formatMoney(receipt.amount)}</span>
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
                              className="flex-1 rounded-xl bg-[#3182f6] px-3 py-2 text-[11px] font-bold text-white shadow-sm"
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
                              <img src={getReceiptImages(receipt)[0]} alt={getReceiptTitle(receipt)} className="h-full w-full object-cover" />
                              {receipt.analyzed && (
                                <span className="absolute right-1.5 top-1.5 rounded-full bg-[#3182f6]/90 px-1.5 py-0.5 text-[8px] font-extrabold text-white">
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
                                <span className="whitespace-nowrap text-sm font-black text-[#03C75A]">
                                  \{formatMoney(receipt.amount)}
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
                                  className="rounded-xl bg-[#03C75A] px-3 py-2 text-[11px] font-bold text-white shadow-sm"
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
                <div className="flex flex-col items-center gap-2 max-h-full overflow-y-auto">
                  {getReceiptImages(selectedReceipt).map((img, idx) => (
                    <img key={idx} src={img} alt={`영수증 ${idx + 1}`} className="max-w-full max-h-[70vh] rounded-xl shadow-2xl ring-1 ring-white/20" />
                  ))}
                </div>
              ) : (
                <div className="w-full h-full bg-white rounded-2xl p-6 overflow-y-auto">
                  <div className="mb-6 flex items-end justify-between gap-3 border-b border-gray-100 pb-4">
                    <div>
                      <p className="text-xs text-gray-400 font-bold mb-1">총 합계금액</p>
                      <p className="text-3xl font-black text-[#3182f6] tracking-tighter">
                        \{formatMoney(isEditingReceipt && editingReceipt ? Number(editingReceipt.amountInput || 0) : selectedReceipt.amount)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {isAdmin && !isEditingReceipt && (
                        <button
                          type="button"
                          onClick={handleStartEditReceipt}
                          className="rounded-xl border border-blue-200 bg-[#F7FBF8] px-3 py-2 text-xs font-bold text-blue-700"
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
                            onChange={(CalendarEvent) => setEditingReceipt((prev) => prev ? { ...prev, merchant: CalendarEvent.target.value } : prev)}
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
                              onChange={(CalendarEvent) => setEditingReceipt((prev) => prev ? { ...prev, purchaseDate: CalendarEvent.target.value } : prev)}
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
                              onChange={(CalendarEvent) => setEditingReceipt((prev) => prev ? { ...prev, amountInput: CalendarEvent.target.value } : prev)}
                              placeholder="653100"
                              className="h-11 w-full rounded-xl border border-gray-200 bg-white px-4 text-sm font-bold text-[#3182f6] outline-none focus:border-blue-400"
                            />
                          </div>
                        </div>

                        <div className="rounded-xl bg-gray-50 p-4">
                          <label className="mb-2 block text-xs font-bold text-gray-400">카테고리</label>
                          <input
                            type="text"
                            value={editingReceipt.category || ''}
                            onChange={(CalendarEvent) => setEditingReceipt((prev) => prev ? { ...prev, category: CalendarEvent.target.value } : prev)}
                            placeholder="정규모임"
                            className="h-11 w-full rounded-xl border border-gray-200 bg-white px-4 text-sm font-semibold text-gray-700 outline-none focus:border-blue-400"
                          />
                        </div>

                        <div className="rounded-xl bg-gray-50 p-4">
                          <label className="mb-2 block text-xs font-bold text-gray-400">상세 요약</label>
                          <textarea
                            value={editingReceipt.items || ''}
                            onChange={(CalendarEvent) => setEditingReceipt((prev) => prev ? { ...prev, items: CalendarEvent.target.value } : prev)}
                            placeholder={'예:\n3/28 (토) 21:04 강씨목삼 부산동래점 424,000원\n3/28 (토) 23:49 눈꽃(명륜동) 154,100원\n3/29 (일) 01:40 골든노래연습장 75,000원\n이한욱 찬조 100,000원\n총합 653,100원'}
                            className="min-h-[180px] w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-medium leading-relaxed text-gray-800 outline-none focus:border-blue-400"
                          />
                        </div>

                        <div className="rounded-xl border border-[#3182f6]/20 bg-[#e8f3ff]/40 p-4">
                          <div className="mb-1 flex justify-between gap-3">
                            <span className="text-xs font-bold text-[#3182f6]">파일명</span>
                            <span className="truncate pl-4 text-xs font-bold text-gray-700">{selectedReceipt.name}</span>
                          </div>
                          <div className="flex justify-between gap-3">
                            <span className="text-xs font-bold text-[#3182f6]">등록자</span>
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
                            className="flex-1 rounded-xl bg-[#3182f6] px-4 py-3 text-sm font-bold text-white shadow-sm"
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

                        <div className="bg-[#e8f3ff]/40 p-4 rounded-xl border border-[#3182f6]/20">
                          <div className="flex justify-between mb-1">
                            <span className="text-xs text-[#3182f6] font-bold">파일명</span>
                            <span className="text-xs font-bold text-gray-700 truncate pl-4">{selectedReceipt.name}</span>
                          </div>
                          <div className="flex justify-between mb-1">
                            <span className="text-xs text-[#3182f6] font-bold">카테고리</span>
                            <span className="text-xs font-bold text-gray-700">{selectedReceipt.category || "미분류"}</span>
                          </div>
                          {selectedReceipt.merchant && (
                            <div className="flex justify-between mb-1">
                              <span className="text-xs text-[#3182f6] font-bold">제목/장소</span>
                              <span className="text-xs font-bold text-gray-700">{selectedReceipt.merchant}</span>
                            </div>
                          )}
                          <div className="flex justify-between">
                            <span className="text-xs text-[#3182f6] font-bold">등록자</span>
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
