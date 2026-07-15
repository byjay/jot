import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { ClaimDraft } from '../types';

interface Claim {
  id: number;
  user: string;
  content: string;
  amount: number;
  receipt_url?: string;
  status: 'PENDING' | 'COMPLETED';
  created_at: number;
}

interface ClaimModalProps {
  onClose: () => void;
  loginName: string;
  isAdmin: boolean;
  getVerifiedAdminPassword: (options?: { forcePrompt?: boolean; promptMessage?: string }) => Promise<string | null>;
  initialDraft?: ClaimDraft | null;
  onSyncToLedger?: (
    payload: { content: string; amount: number; ledgerDate?: string; ledgerMemo?: string },
    verifiedPassword: string
  ) => Promise<{ added: boolean; duplicate: boolean }>;
}

const formatMoney = (amount: number) => `₩${new Intl.NumberFormat('ko-KR').format(amount)}`;

const formatDateTime = (timestamp: number) =>
  new Date(timestamp).toLocaleString('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });

const parseAmountInput = (value: string) => Number(value.replace(/[^0-9]/g, ''));

export default function ClaimModal({
  onClose,
  loginName,
  isAdmin,
  getVerifiedAdminPassword,
  initialDraft,
  onSyncToLedger
}: ClaimModalProps) {
  const [content, setContent] = useState(initialDraft?.content || '');
  const [amount, setAmount] = useState(initialDraft?.amount ? String(initialDraft.amount) : '');
  const [receipt, setReceipt] = useState(initialDraft?.receiptUrl || '');
  const [claims, setClaims] = useState<Claim[]>([]);
  const [loading, setLoading] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [syncToLedger, setSyncToLedger] = useState(Boolean(initialDraft?.syncToLedger));
  const [editingClaimId, setEditingClaimId] = useState<number | null>(null);
  const [editingClaimStatus, setEditingClaimStatus] = useState<'PENDING' | 'COMPLETED'>('PENDING');
  const [claimUser, setClaimUser] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const applyDraft = (draft?: ClaimDraft | null) => {
    setEditingClaimId(null);
    setEditingClaimStatus('PENDING');
    setClaimUser('');
    setContent(draft?.content || '');
    setAmount(draft?.amount ? String(draft.amount) : '');
    setReceipt(draft?.receiptUrl || '');
    setSyncToLedger(Boolean(draft?.syncToLedger));
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  useEffect(() => {
    void fetchClaims();
  }, []);

  useEffect(() => {
    applyDraft(initialDraft);
  }, [initialDraft]);

  const sortedClaims = useMemo(
    () => [...claims].sort((left, right) => right.created_at - left.created_at),
    [claims]
  );

  const fetchClaims = async () => {
    try {
      const response = await fetch('/api/claims');
      if (!response.ok) {
        throw new Error('청구 목록을 불러오지 못했습니다.');
      }

      const payload = await response.json() as Claim[] | { data?: Claim[] };
      setClaims(Array.isArray(payload) ? payload : (payload.data || []));
    } catch (error) {
      console.error(error);
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setReceipt(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleEditClaim = (claim: Claim) => {
    setEditingClaimId(claim.id);
    setEditingClaimStatus(claim.status);
    setClaimUser(claim.user);
    setContent(claim.content);
    setAmount(String(claim.amount));
    setReceipt(claim.receipt_url || '');
    setSyncToLedger(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const resetForm = () => {
    applyDraft(initialDraft);
  };

  const handleSubmit = async () => {
    if (!isAdmin) {
      alert('영수증 청구 등록과 수정은 관리자만 할 수 있습니다.');
      return;
    }

    const trimmedContent = content.trim();
    const parsedAmount = parseAmountInput(amount);

    if (!trimmedContent || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      alert('청구 내용과 금액을 정확하게 입력해주세요.');
      return;
    }

    const verifiedPassword = await getVerifiedAdminPassword({
      forcePrompt: true,
      promptMessage: editingClaimId
        ? '청구 내용을 수정하려면 관리자 비밀번호를 입력해주세요.'
        : '청구 내용을 등록하려면 관리자 비밀번호를 입력해주세요.'
    });
    if (!verifiedPassword) {
      return;
    }

    setLoading(true);
    try {
      const isEditing = editingClaimId !== null;
      const response = await fetch('/api/claims', {
        method: isEditing ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: verifiedPassword
        },
        body: JSON.stringify({
          id: editingClaimId,
          user: isEditing ? claimUser : (loginName || '익명'),
          content: trimmedContent,
          amount: Math.round(parsedAmount),
          receipt_url: receipt || '',
          status: editingClaimStatus
        })
      });

      if (!response.ok) {
        const errorPayload = await response.json().catch(() => ({}));
        throw new Error(errorPayload?.error || '영수증 청구 저장에 실패했습니다.');
      }

      await fetchClaims();

      let ledgerResult: { added: boolean; duplicate: boolean } | null = null;
      let ledgerSyncError: string | null = null;
      if (!isEditing && syncToLedger && onSyncToLedger) {
        try {
          ledgerResult = await onSyncToLedger({
            content: trimmedContent,
            amount: Math.round(parsedAmount),
            ledgerDate: initialDraft?.ledgerDate,
            ledgerMemo: initialDraft?.ledgerMemo || trimmedContent
          }, verifiedPassword);
        } catch (ledgerError: any) {
          ledgerSyncError = ledgerError?.message || '장부 반영 중 오류가 발생했습니다.';
        }
      }

      resetForm();

      if (ledgerSyncError) {
        alert(`청구는 저장됐지만 장부 반영에는 실패했습니다.\n${ledgerSyncError}`);
      } else if (ledgerResult?.duplicate) {
        alert('청구는 저장됐고, 장부에는 같은 내역이 있어 중복 반영하지 않았습니다.');
      } else if (ledgerResult?.added) {
        alert(isEditing ? '청구를 수정했습니다.' : '청구와 장부 반영을 완료했습니다.');
      } else {
        alert(isEditing ? '청구를 수정했습니다.' : '영수증 청구를 등록했습니다.');
      }
    } catch (error: any) {
      alert(error?.message || '영수증 청구 저장 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (id: number) => {
    if (!isAdmin) {
      alert('청구 상태 변경은 관리자만 할 수 있습니다.');
      return;
    }

    const verifiedPassword = await getVerifiedAdminPassword({
      forcePrompt: true,
      promptMessage: '청구 상태를 변경하려면 관리자 비밀번호를 입력해주세요.'
    });
    if (!verifiedPassword) {
      return;
    }

    try {
      const response = await fetch('/api/claims', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: verifiedPassword
        },
        body: JSON.stringify({ id, status: 'COMPLETED' })
      });

      if (!response.ok) {
        const errorPayload = await response.json().catch(() => ({}));
        throw new Error(errorPayload?.error || '청구 상태 변경에 실패했습니다.');
      }

      await fetchClaims();
    } catch (error: any) {
      alert(error?.message || '청구 상태 변경 중 오류가 발생했습니다.');
    }
  };

  const handleDeleteClaim = async (id: number) => {
    if (!isAdmin) {
      alert('청구 삭제는 관리자만 할 수 있습니다.');
      return;
    }

    if (!window.confirm('이 청구 내역을 삭제하시겠습니까?')) {
      return;
    }

    const verifiedPassword = await getVerifiedAdminPassword({
      forcePrompt: true,
      promptMessage: '청구를 삭제하려면 관리자 비밀번호를 입력해주세요.'
    });
    if (!verifiedPassword) {
      return;
    }

    try {
      const response = await fetch(`/api/claims?id=${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: verifiedPassword
        }
      });

      if (!response.ok) {
        const errorPayload = await response.json().catch(() => ({}));
        throw new Error(errorPayload?.error || '청구 삭제에 실패했습니다.');
      }

      alert('청구 내역이 삭제되었습니다.');
      await fetchClaims();
    } catch (error: any) {
      alert(error?.message || '청구 삭제 중 오류가 발생했습니다.');
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 p-4 backdrop-blur-sm sm:items-center">
      <div className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-t-[32px] bg-white shadow-2xl sm:rounded-[32px]">
        <div className="flex items-center justify-between border-b border-gray-100 bg-gradient-to-r from-blue-500 to-indigo-600 p-6 text-white">
          <div className="flex items-center gap-2">
            <span className="material-icons-round">receipt_long</span>
            <div>
              <h2 className="text-xl font-bold">영수증 청구</h2>
              <p className="text-[11px] font-semibold text-white/70">
                {isAdmin ? `${loginName || '관리자'} 명의로 등록합니다.` : '청구 내역만 조회할 수 있습니다.'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 transition-colors hover:bg-white/30"
          >
            <span className="material-icons-round">close</span>
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          <div className="space-y-4">
            {editingClaimId !== null && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-extrabold text-amber-700">청구 수정 중</p>
                    <p className="mt-1 text-[11px] font-medium text-amber-600">
                      기존 청구 내역을 수정하고 있습니다.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={resetForm}
                    className="rounded-xl border border-amber-200 bg-white px-3 py-2 text-[11px] font-bold text-amber-700"
                  >
                    취소
                  </button>
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-bold text-gray-400">청구 내용 요약</label>
              <textarea
                value={content}
                onChange={(event) => setContent(event.target.value)}
                placeholder={'예:\n3/28 (토) 21:04 강씨목삼 부산동래점 424,000원\n3/28 (토) 23:49 눈꽃(명륜동) 154,100원\n총합 653,100원'}
                disabled={!isAdmin}
                className="min-h-[120px] w-full rounded-2xl border border-gray-100 bg-gray-50 px-4 py-3 text-sm font-medium outline-none transition-all focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-gray-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-gray-400">청구 금액</label>
              <input
                type="text"
                inputMode="numeric"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder="지출 금액을 입력하세요"
                disabled={!isAdmin}
                className="h-12 w-full rounded-xl border border-gray-100 bg-gray-50 px-4 text-sm font-bold text-[#3182f6] outline-none transition-all focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-gray-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-gray-400">영수증 첨부</label>
              <div className="relative">
                <input
                  ref={fileInputRef}
                  id="claim-receipt-upload"
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  disabled={!isAdmin}
                  className="hidden"
                />
                <label
                  htmlFor="claim-receipt-upload"
                  className={`flex h-28 w-full cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-gray-200 bg-gray-50 transition-colors ${isAdmin ? 'hover:bg-gray-100' : 'cursor-not-allowed bg-gray-100'}`}
                >
                  {receipt ? (
                    <img
                      src={receipt}
                      alt="영수증 미리보기"
                      className="h-full w-full object-cover"
                      onClick={(event) => {
                        event.preventDefault();
                        setPreviewImage(receipt);
                      }}
                    />
                  ) : (
                    <>
                      <span className="material-icons-round text-3xl text-gray-300">add_a_photo</span>
                      <span className="mt-1 text-[10px] font-bold text-gray-400">
                        이미지를 올리면 청구 내역에 연결됩니다.
                      </span>
                    </>
                  )}
                </label>
              </div>
            </div>

            {initialDraft?.sourceLabel && editingClaimId === null && (
              <div className="rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 text-xs font-medium leading-relaxed text-amber-800">
                AI 분석 기준: {initialDraft.sourceLabel}
              </div>
            )}

            {isAdmin && editingClaimId === null && (
              <label className="flex items-center gap-3 rounded-2xl border border-[#3182f6]/10 bg-[#e8f3ff]/40 px-4 py-3 text-sm font-medium text-blue-700">
                <input
                  type="checkbox"
                  checked={syncToLedger}
                  onChange={(event) => setSyncToLedger(event.target.checked)}
                  className="h-4 w-4 rounded border-blue-300 text-[#3182f6] focus:ring-blue-500"
                />
                청구 등록과 함께 장부 지출에도 반영
              </label>
            )}

            {!isAdmin && (
              <div className="rounded-2xl border border-dashed border-gray-200 bg-gray-50 px-4 py-4">
                <p className="text-sm font-bold text-gray-700">관리자만 청구를 등록하거나 수정할 수 있습니다.</p>
                <p className="mt-2 text-xs text-gray-400">회원은 영수증 청구 목록과 첨부 이미지를 확인할 수 있습니다.</p>
              </div>
            )}

            <button
              onClick={handleSubmit}
              disabled={loading || !isAdmin}
              className="h-14 w-full rounded-2xl bg-[#3182f6] text-lg font-bold text-white shadow-lg shadow-blue-100 transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 hover:bg-[#1b64f2]"
            >
              {loading ? '저장 중...' : editingClaimId !== null ? '수정 저장' : '청구 등록'}
            </button>
          </div>

          <div className="my-2 h-px bg-gray-100" />

          <div>
            <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-gray-800">
              <span className="material-icons-round text-lg text-blue-500">history</span>
              최근 청구 내역
            </h3>
            <div className="space-y-3">
              {sortedClaims.length > 0 ? (
                sortedClaims.map((claim) => (
                  <div key={claim.id} className="rounded-2xl border border-gray-100 bg-gray-50 p-4">
                    <div className="mb-2 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="whitespace-pre-wrap text-sm font-black leading-relaxed text-gray-800">
                          {claim.content}
                        </p>
                        <p className="mt-1 text-[11px] font-medium text-gray-400">
                          {claim.user} · {formatDateTime(claim.created_at)}
                        </p>
                      </div>
                      <span className={`rounded-full px-2.5 py-1 text-[10px] font-black ${claim.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                        {claim.status === 'COMPLETED' ? '완료' : '대기'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-base font-black text-[#3182f6]">{formatMoney(claim.amount)}</p>
                      <div className="flex flex-wrap items-center gap-2">
                        {claim.receipt_url && (
                          <button
                            onClick={() => setPreviewImage(claim.receipt_url || null)}
                            className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-[11px] font-bold text-gray-600"
                          >
                            영수증 보기
                          </button>
                        )}
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleEditClaim(claim)}
                              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-bold text-slate-700"
                            >
                              수정
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteClaim(claim.id)}
                              className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-bold text-red-600"
                            >
                              삭제
                            </button>
                          </>
                        )}
                        {isAdmin && claim.status !== 'COMPLETED' && (
                          <button
                            onClick={() => void handleUpdateStatus(claim.id)}
                            className="rounded-xl bg-emerald-500 px-3 py-2 text-[11px] font-bold text-white shadow-sm"
                          >
                            완료 처리
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="rounded-2xl border border-dashed border-gray-200 bg-gray-50 px-4 py-8 text-center text-sm font-medium text-gray-400">
                  등록된 청구 내역이 없습니다.
                </div>
              )}
            </div>
          </div>
        </div>

        {previewImage && (
          <div
            className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 p-4"
            onClick={() => setPreviewImage(null)}
          >
            <img src={previewImage} alt="영수증 크게 보기" className="max-h-full max-w-full rounded-2xl shadow-2xl" />
          </div>
        )}
      </div>
    </div>
  );
}
