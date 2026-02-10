import React, { useState, useEffect, useRef } from 'react';
import { Notice, Receipt } from '../types';
import { 
  getNotices, saveNotices, 
  getReceipts, saveReceipts, uploadReceiptImage 
} from '../services/storage';

export default function Community() {
  const [activeTab, setActiveTab] = useState<'notices' | 'receipts'>('notices');
  const [notices, setNotices] = useState<Notice[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  
  const [isUploading, setIsUploading] = useState(false);

  // Notice State
  const [newNoticeContent, setNewNoticeContent] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingText, setEditingText] = useState('');

  // Refs
  const pasteAreaRef = useRef<HTMLDivElement>(null);

  // User Info
  const currentUser = sessionStorage.getItem('memberName') || '익명';
  const isAdmin = currentUser === '김봉정';

  useEffect(() => {
    // Load Data from Storage Service
    setNotices(getNotices());
    setReceipts(getReceipts());

    const handleGlobalPaste = (e: ClipboardEvent) => {
      if (activeTab === 'receipts' && e.clipboardData) {
        const items = e.clipboardData.items;
        let found = false;
        for (let i = 0; i < items.length; i++) {
          if (items[i].type.indexOf('image') !== -1) {
             const blob = items[i].getAsFile();
             if (blob) {
               processFile(blob);
               found = true;
             }
          }
        }
        if (found) e.preventDefault();
      }
    };
    window.addEventListener('paste', handleGlobalPaste);
    return () => {
      window.removeEventListener('paste', handleGlobalPaste);
    };
  }, [activeTab]);

  // ================= NOTICES LOGIC =================
  const syncNotices = async (updated: Notice[]) => {
    setNotices(updated);
    await saveNotices(updated);
  };

  const handleAddNotice = async () => {
    if (!newNoticeContent.trim()) return;
    
    const newNotice: Notice = {
      id: Date.now(),
      user: currentUser,
      content: newNoticeContent,
      date: new Date().toLocaleDateString('ko-KR')
    };
    
    const updated = [newNotice, ...notices];
    await syncNotices(updated);
    setNewNoticeContent('');
  };

  const handleDeleteNotice = async (id: number) => {
    if(!confirm('정말 삭제하시겠습니까?')) return;
    const updated = notices.filter(n => n.id !== id);
    await syncNotices(updated);
  }

  const startEditing = (notice: Notice) => {
    setEditingId(notice.id);
    setEditingText(notice.content);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditingText('');
  };

  const saveEditing = async (id: number) => {
    if (!editingText.trim()) return;
    const updated = notices.map(n => n.id === id ? { ...n, content: editingText } : n);
    await syncNotices(updated);
    setEditingId(null);
    setEditingText('');
  };

  // ================= RECEIPTS LOGIC =================
  const syncReceipts = async (updated: Receipt[]) => {
    setReceipts(updated);
    await saveReceipts(updated);
  };

  const handleReceiptUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processFile(file);
  };

  const processFile = async (file: File) => {
    setIsUploading(true);
    try {
      // 1. Upload (Mock/Local)
      const downloadUrl = await uploadReceiptImage(file);
      
      // 2. Add to List
      const newReceipt: Receipt = {
        id: Date.now(),
        name: file.name || '이미지',
        user: currentUser,
        date: new Date().toLocaleDateString('ko-KR'),
        dataUrl: downloadUrl
      };

      const updated = [newReceipt, ...receipts];
      await syncReceipts(updated);
      
    } catch (e) {
      console.error(e);
      alert("이미지 처리 중 오류가 발생했습니다.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleManualPasteClick = () => {
    if (pasteAreaRef.current) {
      pasteAreaRef.current.focus();
      // Provide visual feedback
      pasteAreaRef.current.style.borderColor = '#8237eb';
      setTimeout(() => {
        if (pasteAreaRef.current) pasteAreaRef.current.style.borderColor = 'rgba(255,255,255,0.1)';
      }, 1000);
      alert("점선 영역이 활성화되었습니다.\n'붙여넣기' 메뉴를 눌러주세요.");
    }
  };

  const handleDeleteReceipt = async (id: number) => {
    if(!confirm('영수증을 삭제하시겠습니까?')) return;
    const updated = receipts.filter(r => r.id !== id);
    await syncReceipts(updated);
  }

  return (
    <div className="flex flex-col h-full bg-bg-dark animate-fade-in p-4 pb-24">
      {/* Sub-header Tabs */}
      <div className="flex bg-surface-dark p-0.5 rounded-lg mt-1 mb-4 border border-white/5">
          <button 
            onClick={() => setActiveTab('notices')}
            className={`flex-1 py-1.5 text-[11px] font-bold rounded-md transition-all ${activeTab === 'notices' ? 'bg-primary text-white shadow-lg' : 'text-white/40'}`}
          >
            공지사항
          </button>
          <button 
            onClick={() => setActiveTab('receipts')}
            className={`flex-1 py-1.5 text-[11px] font-bold rounded-md transition-all ${activeTab === 'receipts' ? 'bg-primary text-white shadow-lg' : 'text-white/40'}`}
          >
            영수증
          </button>
      </div>

      {isUploading && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/60 backdrop-blur-sm">
           <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mb-3"></div>
           <p className="text-white font-bold animate-pulse">이미지 저장 중...</p>
        </div>
      )}

      {activeTab === 'notices' && (
        <div className="space-y-3">
           {/* New Notice Input */}
           <div className="bg-surface-dark p-3 rounded-xl border border-white/10">
              <textarea 
                value={newNoticeContent}
                onChange={(e) => setNewNoticeContent(e.target.value)}
                placeholder="공지사항 입력..."
                className="w-full bg-transparent text-xs text-white placeholder:text-white/20 focus:outline-none resize-none mb-2"
                rows={2}
              />
              <div className="flex justify-end">
                <button 
                  onClick={handleAddNotice}
                  disabled={!newNoticeContent.trim()}
                  className="bg-white/10 hover:bg-white/20 disabled:opacity-30 disabled:hover:bg-white/10 text-white text-[10px] font-bold px-3 py-1.5 rounded-lg transition-colors"
                >
                  등록하기
                </button>
              </div>
           </div>

           {/* Notice List */}
           <div className="space-y-2">
             {notices.map(notice => {
               const isOwner = notice.user === currentUser;
               const canManage = isAdmin || isOwner;
               const isEditing = editingId === notice.id;

               return (
                 <div key={notice.id} className="bg-surface-dark border border-white/5 rounded-xl p-3 relative group">
                    {isEditing ? (
                      <div className="space-y-2">
                        <textarea 
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          className="w-full bg-black/20 text-xs text-white p-2 rounded-lg border border-primary/30 focus:outline-none resize-none"
                          rows={3}
                        />
                        <div className="flex justify-end gap-2">
                          <button onClick={cancelEditing} className="text-[10px] bg-white/5 text-white/60 px-2 py-1 rounded">취소</button>
                          <button onClick={() => saveEditing(notice.id)} className="text-[10px] bg-primary text-white px-2 py-1 rounded font-bold">저장</button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex justify-between items-start mb-1.5">
                           <div className="flex items-center gap-2">
                             <div className="w-5 h-5 rounded-full bg-gradient-to-br from-primary to-primary-dark flex items-center justify-center text-[9px] font-bold text-white">
                               {notice.user[0]}
                             </div>
                             <span className="text-[11px] font-bold text-white">{notice.user}</span>
                             {notice.user === '김봉정' && <span className="bg-yellow-500/20 text-yellow-500 text-[8px] px-1 rounded font-bold">관리자</span>}
                           </div>
                           <span className="text-[9px] text-white/30">{notice.date}</span>
                        </div>
                        <p className="text-xs text-white/80 leading-relaxed whitespace-pre-wrap">{notice.content}</p>
                        
                        {/* Manage Actions */}
                        {canManage && (
                          <div className="flex gap-3 justify-end mt-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                             <button 
                                onClick={() => startEditing(notice)}
                                className="text-[10px] text-white/40 hover:text-white flex items-center gap-1"
                             >
                                <span className="material-icons-round text-[12px]">edit</span> 수정
                             </button>
                             <button 
                                onClick={() => handleDeleteNotice(notice.id)}
                                className="text-[10px] text-white/40 hover:text-red-400 flex items-center gap-1"
                             >
                                <span className="material-icons-round text-[12px]">delete</span> 삭제
                             </button>
                          </div>
                        )}
                      </>
                    )}
                 </div>
               );
             })}
             {notices.length === 0 && (
               <p className="text-center text-white/20 text-xs py-4">등록된 공지사항이 없습니다.</p>
             )}
           </div>
        </div>
      )}

      {activeTab === 'receipts' && (
        <div className="space-y-3">
          {/* Enhanced Paste Area for Mobile */}
          <div 
             ref={pasteAreaRef}
             contentEditable
             className="relative bg-surface-dark border-2 border-dashed border-white/10 rounded-xl p-4 flex flex-col items-center justify-center gap-2 hover:border-primary/50 focus:border-primary/50 focus:bg-white/5 outline-none group transition-all"
             style={{ minHeight: '100px', caretColor: 'transparent' }}
             onFocus={(e) => {
               // Ensure paste is possible
               e.currentTarget.innerHTML = '';
             }}
          >
             <span className="material-icons-round text-3xl text-white/20 group-focus:text-primary transition-colors pointer-events-none">content_paste</span>
             <p className="text-[11px] text-white/40 font-medium text-center pointer-events-none">
               PC: <span className="text-white">Ctrl + V</span><br/>
               모바일: <span className="text-white">여기 터치 후 '붙여넣기'</span>
             </p>
          </div>

          <div className="flex gap-2">
              <label className="flex-1 h-12 bg-surface-dark border border-white/10 rounded-xl flex items-center justify-center cursor-pointer hover:bg-white/5 transition-all">
                 <input type="file" accept="image/*" className="hidden" onChange={handleReceiptUpload} />
                 <div className="flex items-center gap-1.5">
                   <span className="material-icons-round text-base text-white/40">add_photo_alternate</span>
                   <span className="text-[10px] text-white/60 font-bold">파일 선택</span>
                 </div>
              </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
             {receipts.map(receipt => {
               const isOwner = receipt.user === currentUser;
               const canDelete = isAdmin || isOwner;

               return (
                 <div key={receipt.id} className="bg-surface-dark rounded-xl overflow-hidden border border-white/5 group relative">
                    <img src={receipt.dataUrl} alt={receipt.name} className="w-full h-28 object-cover bg-black/20" />
                    <div className="p-2">
                      <p className="text-[11px] font-bold truncate">{receipt.name}</p>
                      <div className="flex justify-between items-center mt-0.5">
                        <span className="text-[9px] text-white/40">{receipt.user}</span>
                        <span className="text-[9px] text-white/30">{receipt.date}</span>
                      </div>
                    </div>
                    
                    {/* Hover Overlay */}
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2">
                      <a href={receipt.dataUrl} download target="_blank" rel="noopener noreferrer" className="bg-white/10 p-2 rounded-full hover:bg-white/20 text-white">
                        <span className="material-icons-round">open_in_new</span>
                      </a>
                      {canDelete && (
                        <button onClick={() => handleDeleteReceipt(receipt.id)} className="bg-red-500/20 p-2 rounded-full hover:bg-red-500/40 text-red-400">
                          <span className="material-icons-round">delete</span>
                        </button>
                      )}
                    </div>
                 </div>
               );
             })}
             {receipts.length === 0 && (
               <div className="col-span-2 text-center py-6">
                 <p className="text-[10px] text-white/20">영수증이 없습니다.</p>
               </div>
             )}
          </div>
        </div>
      )}
    </div>
  );
}