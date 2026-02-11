import React, { useState, useEffect, useRef } from 'react';
import { getNotices, saveNotices, getReceipts, saveReceipts } from '../services/storage';
import { Notice, Receipt } from '../types';
import { analyzeReceiptWithGemini } from '../services/aiService';

export default function Community() {
  const [activeTab, setActiveTab] = useState<'notice' | 'receipt'>('notice');
  const [isAdmin, setIsAdmin] = useState(false);
  const [currentUser, setCurrentUser] = useState('익명');

  useEffect(() => {
    const savedUser = sessionStorage.getItem('memberName') || '익명';
    setCurrentUser(savedUser);
    setIsAdmin(savedUser === '김봉정');
  }, []);

  // Notice State
  const [notices, setNotices] = useState<Notice[]>([]);
  const [newNotice, setNewNotice] = useState('');

  // Receipt State
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [receiptView, setReceiptView] = useState<'grid' | 'list'>('grid');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Image Modal
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  // Load Data
  useEffect(() => {
    fetchNotices();
    const loadedReceipts = getReceipts();
    setReceipts(loadedReceipts);
  }, []);

  const fetchNotices = async () => {
    try {
      const res = await fetch('/api/notices');
      if (res.ok) {
        const data = await res.json();
        setNotices(data);
      }
    } catch (err) {
      console.error("Failed to fetch notices", err);
    }
  };

  const handlePostNotice = async () => {
    if (!newNotice.trim()) return;

    // Optimistic UI Update
    const tempId = Date.now();
    const notice: Notice = {
      id: tempId,
      user: currentUser,
      content: newNotice,
      date: new Date().toLocaleDateString('ko-KR', { year: '2-digit', month: '2-digit', day: '2-digit' }),
    };

    setNotices([notice, ...notices]);
    setNewNotice('');

    try {
      await fetch('/api/notices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(notice)
      });
      fetchNotices(); // Refresh to get real ID
    } catch (err) {
      alert("전송 실패");
    }
  };

  const handleDeleteNotice = async (id: number) => {
    if (window.confirm('공지사항을 삭제하시겠습니까?')) {
      // Optimistic
      setNotices(notices.filter(n => n.id !== id));

      try {
        await fetch(`/api/notices?id=${id}`, { method: 'DELETE' });
      } catch (err) {
        alert("삭제 실패");
        fetchNotices();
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
        const analysis = await analyzeReceiptWithGemini(dataUrl);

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
          analyzed: !!analysis
        };

        const updated = [newReceipt, ...receipts];
        setReceipts(updated);
        await saveReceipts(updated);

        if (analysis) {
          alert(`AI 분석 완료!\n${analysis.purchaseDate} / ₩${analysis.amount.toLocaleString()}\n항목: ${analysis.items}`);
        } else {
          alert('영수증이 저장되었습니다. (AI 분석 실패)');
        }
      } catch (err) {
        console.error(err);
        alert('업로드 중 오류가 발생했습니다.');
      } finally {
        setIsAnalyzing(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const formatMoney = (amount?: number) => amount ? new Intl.NumberFormat('ko-KR').format(amount) : '0';

  return (
    <div className="flex flex-col h-full bg-[#f5f7fa] animate-fade-in relative">

      {isAnalyzing && (
        <div className="absolute inset-0 z-[100] bg-white/80 backdrop-blur-sm flex flex-col items-center justify-center space-y-4">
          <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          <div className="text-center">
            <p className="font-extrabold text-blue-600">Gemini AI</p>
            <p className="text-xs text-gray-500 font-bold">영수증 내용을 분석하고 있습니다...</p>
          </div>
        </div>
      )}

      {/* Top Tabs */}
      <div className="bg-white px-5 pt-4 pb-2 sticky top-0 z-20 shadow-sm border-b border-gray-100 flex justify-between items-end">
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

        {/* NOTICE TAB: All users can post */}
        {activeTab === 'notice' && (
          <>
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 mb-4 focus-within:ring-2 focus-within:ring-blue-100 transition-all">
              <textarea
                value={newNotice}
                onChange={(e) => setNewNotice(e.target.value)}
                placeholder="모두에게 알릴 소식을 적어주세요!"
                className="w-full bg-gray-50 rounded-xl p-3 text-sm outline-none resize-none min-h-[60px] font-medium"
              />
              <div className="flex justify-end mt-2">
                <button
                  onClick={handlePostNotice}
                  disabled={!newNotice.trim()}
                  className="bg-blue-600 text-white px-5 py-2 rounded-xl text-xs font-bold hover:bg-blue-700 transition-all disabled:opacity-30 flex items-center gap-1 shadow-md shadow-blue-500/20"
                >
                  <span className="material-icons-round text-sm">send</span>
                  등록
                </button>
              </div>
            </div>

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
                      {(isAdmin || notice.user === currentUser) && (
                        <button onClick={() => handleDeleteNotice(notice.id)} className="text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity p-1">
                          <span className="material-icons-round text-sm">delete</span>
                        </button>
                      )}
                    </div>
                    <p className="text-gray-800 text-sm leading-relaxed whitespace-pre-wrap font-medium pl-1 mt-1">
                      {notice.content}
                    </p>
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
                  <p className="text-sm font-extrabold text-gray-800 tracking-tight">영수증 업로드 & AI 분석</p>
                  <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Touch to Scan Receipt</p>
                </div>
              </div>
              <div className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center">
                <span className="material-icons-round text-gray-300 text-sm">add</span>
              </div>
              <input type="file" hidden ref={fileInputRef} accept="image/*" onChange={(e) => handleFileUpload(e.target.files)} />
            </div>

            {receiptView === 'grid' ? (
              <div className="grid grid-cols-2 gap-3 mt-4">
                {receipts.map(receipt => (
                  <div key={receipt.id} className="bg-white p-2 rounded-2xl shadow-sm border border-gray-100 group relative animate-scale-in">
                    <div className="aspect-[3/4] rounded-xl overflow-hidden bg-gray-100 mb-2 relative cursor-pointer" onClick={() => setPreviewImage(receipt.dataUrl)}>
                      <img src={receipt.dataUrl} alt="receipt" className="w-full h-full object-cover transition-transform group-hover:scale-105" />
                      {receipt.analyzed && (
                        <div className="absolute top-2 right-2 px-2 py-0.5 bg-blue-600/90 text-[8px] text-white font-extrabold rounded-full backdrop-blur-sm flex items-center gap-1">
                          <span className="material-icons-round text-[10px]">auto_awesome</span> AI
                        </div>
                      )}
                    </div>
                    <div className="px-1">
                      <p className="text-xs font-extrabold text-gray-800 truncate">{receipt.name}</p>
                      <p className="text-[10px] text-red-500 font-bold mt-1">₩{formatMoney(receipt.amount)}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3 mt-4">
                {receipts.map(receipt => (
                  <div key={receipt.id} className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-4 hover:shadow-md transition-shadow cursor-pointer" onClick={() => setPreviewImage(receipt.dataUrl)}>
                    <div className="w-14 h-14 rounded-xl overflow-hidden bg-gray-50 flex-shrink-0 border border-gray-100">
                      <img src={receipt.dataUrl} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-start mb-1">
                        <span className="text-[10px] font-extrabold text-blue-600 bg-blue-50 px-2 py-0.5 rounded uppercase tracking-wider">{receipt.category || '기타'}</span>
                        <span className="text-[10px] text-gray-400 font-mono italic">{receipt.purchaseDate || receipt.date}</span>
                      </div>
                      <h4 className="text-xs font-extrabold text-gray-800 truncate mb-1">{receipt.items || receipt.name}</h4>
                      <p className="text-sm font-black text-gray-900 tracking-tight">₩{formatMoney(receipt.amount)}</p>
                    </div>
                    <div className="bg-gray-50 p-2 rounded-full">
                      <span className="material-icons-round text-gray-300 text-sm">visibility</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {receipts.length === 0 && (
              <div className="text-center py-20 text-gray-300">
                <p className="text-sm font-bold">등록된 영수증이 없습니다.</p>
              </div>
            )}
          </>
        )}
      </div>

      {/* Image Modal */}
      {previewImage && (
        <div className="fixed inset-0 z-[110] bg-black/95 flex items-center justify-center p-4 animate-fade-in" onClick={() => setPreviewImage(null)}>
          <div className="relative max-w-full max-h-full" onClick={e => e.stopPropagation()}>
            <img src={previewImage} alt="preview" className="max-w-full max-h-full rounded-2xl shadow-2xl ring-4 ring-white/10" />
            <button
              onClick={() => setPreviewImage(null)}
              className="absolute -top-16 right-0 w-14 h-14 flex items-center justify-center rounded-2xl bg-white/20 hover:bg-white/30 active:bg-white/40 transition-all"
            >
              <span className="material-icons-round text-3xl">close</span>
            </button>
          </div>
        </div>
      )}

    </div>
  );
}