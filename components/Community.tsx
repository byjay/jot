import React, { useMemo, useRef, useState } from 'react';
import type { BootstrapData, Receipt } from '../lib/types';
import { post, patch, del } from '../lib/api';
import { formatDotDate, todayKey, won } from '../lib/format';
import { Badge, EmptyState, Field, Icon, Modal, Segmented } from './ui';

type Tab = 'notices' | 'receipts';

export default function Community({
  data,
  isAdmin,
  displayName,
  refresh,
  toast,
}: {
  data: BootstrapData;
  isAdmin: boolean;
  displayName: string;
  refresh: () => Promise<void>;
  toast: (message: string, tone?: 'default' | 'error') => void;
}) {
  const [tab, setTab] = useState<Tab>('notices');
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={tab}
          onChange={(next) => setTab(next)}
          options={[
            { value: 'notices', label: '공지 · 투표', icon: 'campaign' },
            { value: 'receipts', label: '영수증 · 청구', icon: 'receipt_long' },
          ]}
          className="bg-white shadow-sm ring-1 ring-black/[0.04]"
        />
        <p className="text-[11px] font-semibold text-muted">
          {tab === 'notices' ? `활성 공지 ${data.notices.filter((n) => !n.expiredAt).length}건` : `영수증 ${data.receipts.length}건 · 청구 ${data.claims.filter((c) => c.status === 'PENDING').length}건 대기`}
        </p>
      </div>

      {tab === 'notices' ? (
        <Notices data={data} isAdmin={isAdmin} displayName={displayName} refresh={refresh} toast={toast} />
      ) : (
        <Receipts data={data} isAdmin={isAdmin} displayName={displayName} refresh={refresh} toast={toast} />
      )}
    </div>
  );
}

function Notices({
  data,
  isAdmin,
  displayName,
  refresh,
  toast,
}: {
  data: BootstrapData;
  isAdmin: boolean;
  displayName: string;
  refresh: () => Promise<void>;
  toast: (message: string, tone?: 'default' | 'error') => void;
}) {
  const [showExpired, setShowExpired] = useState(false);
  const [type, setType] = useState<'general' | 'meeting'>('general');
  const [content, setContent] = useState('');
  const [meetingDate, setMeetingDate] = useState(todayKey());
  const [meetingTime, setMeetingTime] = useState('18:00');
  const [meetingLocation, setMeetingLocation] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<BootstrapData['notices'][number] | null>(null);
  const [voteOpen, setVoteOpen] = useState(false);

  const visible = useMemo(
    () =>
      data.notices
        .filter((notice) => (showExpired ? true : !notice.expiredAt))
        .sort((a, b) => {
          if (Boolean(a.expiredAt) !== Boolean(b.expiredAt)) return a.expiredAt ? 1 : -1;
          return b.timestamp - a.timestamp;
        }),
    [data.notices, showExpired],
  );

  const submitNotice = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!content.trim() || busy) return;
    setBusy(true);
    try {
      await post('/api/notices', {
        type,
        content: content.trim(),
        meetingDate: type === 'meeting' ? meetingDate : null,
        meetingTime: type === 'meeting' ? meetingTime : null,
        meetingLocation: type === 'meeting' ? meetingLocation.trim() : null,
      });
      setContent('');
      setMeetingLocation('');
      await refresh();
      toast('공지를 등록했습니다.');
    } catch (error) {
      toast((error as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const share = async (notice: BootstrapData['notices'][number]) => {
    const text = `[사이좋계 ${notice.type === 'meeting' ? '모임 공지' : '공지'}]\n작성: ${notice.user}\n${notice.type === 'meeting' && notice.meetingDate ? `${formatDotDate(notice.meetingDate)} ${notice.meetingTime || ''} · ${notice.meetingLocation || ''}\n` : ''}\n${notice.content}\n\n앱에서 확인: https://jot.codeb.app?tab=community`;
    try {
      if (navigator.share) {
        await navigator.share({ title: '사이좋계 공지', text });
      } else {
        await navigator.clipboard.writeText(text);
        toast('공지 내용을 복사했습니다. 카톡방에 붙여넣어 주세요.');
      }
    } catch {
      /* user cancelled */
    }
  };

  const togglePublish = async (notice: BootstrapData['notices'][number]) => {
    try {
      await patch(`/api/notices/${notice.id}`, { expired: !notice.expiredAt });
      await refresh();
      toast(notice.expiredAt ? '공지를 다시 게시했습니다.' : '공지를 내렸습니다.');
    } catch (error) {
      toast((error as Error).message, 'error');
    }
  };

  const remove = async (notice: BootstrapData['notices'][number]) => {
    if (!window.confirm('이 공지를 삭제할까요? 되돌릴 수 없습니다.')) return;
    try {
      await del(`/api/notices/${notice.id}`);
      await refresh();
      toast('공지를 삭제했습니다.');
    } catch (error) {
      toast((error as Error).message, 'error');
    }
  };

  const vote = async (voteId: number, optionId: number) => {
    try {
      await post(`/api/votes/${voteId}`, { action: 'vote', optionId });
      await refresh();
      toast('투표했습니다.');
    } catch (error) {
      toast((error as Error).message, 'error');
    }
  };

  const closeVote = async (voteId: number) => {
    if (!window.confirm('투표를 마감하고 결과를 공지로 등록할까요?')) return;
    try {
      await post(`/api/votes/${voteId}`, { action: 'close' });
      await refresh();
      toast('투표를 마감하고 결과를 공지로 등록했습니다.');
    } catch (error) {
      toast((error as Error).message, 'error');
    }
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
      <div className="space-y-4">
        {isAdmin && (
          <form onSubmit={submitNotice} className="card p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="section-title">새 공지 작성</h3>
              <Segmented
                value={type}
                onChange={(next) => setType(next)}
                size="sm"
                options={[
                  { value: 'general', label: '일반 공지' },
                  { value: 'meeting', label: '모임 일정 공지' },
                ]}
              />
            </div>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="회원들에게 전달할 소식을 적어주세요"
              rows={4}
              className="input mt-3 resize-none"
            />
            {type === 'meeting' && (
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                <Field label="모임 날짜"><input type="date" value={meetingDate} onChange={(e) => setMeetingDate(e.target.value)} className="input py-2.5" /></Field>
                <Field label="시간"><input type="time" value={meetingTime} onChange={(e) => setMeetingTime(e.target.value)} className="input py-2.5" /></Field>
                <Field label="장소"><input value={meetingLocation} onChange={(e) => setMeetingLocation(e.target.value)} placeholder="예: 창원" className="input py-2.5" /></Field>
              </div>
            )}
            <div className="mt-3 flex items-center justify-between gap-2">
              <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-muted">
                <span className="hidden sm:inline">{displayName} 작성 중 · 등록 시 카톡 공유 문구가 만들어집니다</span>
                <span className="sm:hidden">{displayName} 작성 중</span>
              </span>
              <button type="submit" disabled={busy || !content.trim()} className="btn-primary shrink-0 whitespace-nowrap px-4 py-2.5 text-[13px]">
                <Icon name="send" size={16} /> {busy ? '등록 중…' : '공지 등록'}
              </button>
            </div>
          </form>
        )}

        <div className="flex items-center justify-between px-1">
          <p className="text-[12px] font-bold text-sub">
            {showExpired ? '전체' : '활성'} 공지 {visible.length}건
          </p>
          <button type="button" onClick={() => setShowExpired((prev) => !prev)} className="btn-ghost px-2 py-1 text-[11px]">
            <Icon name={showExpired ? 'visibility' : 'visibility_off'} size={15} />
            {showExpired ? '활성만 보기' : '내려간 공지 보기'}
          </button>
        </div>

        {visible.length === 0 ? (
          <EmptyState icon="campaign" title="등록된 공지가 없습니다" description="첫 공지를 작성해 모임 소식을 전해 보세요." />
        ) : (
          <div className="space-y-3">
            {visible.map((notice) => (
              <article key={notice.id} className={`card p-4 sm:p-5 ${notice.expiredAt ? 'opacity-60' : ''}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${notice.type === 'meeting' ? 'bg-[#E8F3FF] text-[#1B64DA]' : 'bg-[#F2F4F6] text-sub'}`}>
                      <Icon name={notice.type === 'meeting' ? 'event' : 'campaign'} size={19} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-[13px] font-extrabold">{notice.user}</p>
                        <Badge tone={notice.type === 'meeting' ? 'blue' : 'gray'}>{notice.type === 'meeting' ? '모임 공지' : '일반 공지'}</Badge>
                        {notice.expiredAt && <Badge tone="gray">내려감</Badge>}
                      </div>
                      <p className="mt-0.5 text-[11px] font-semibold text-muted">{notice.date}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button type="button" onClick={() => void share(notice)} className="flex h-8 items-center gap-1 rounded-lg bg-[#FEE500]/20 px-2 text-[11px] font-bold text-[#8A6D00] hover:bg-[#FEE500]/40" title="카톡 공유">
                      <Icon name="share" size={14} /> 카톡
                    </button>
                    {isAdmin && (
                      <>
                        <button type="button" onClick={() => setEditing(notice)} className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-[#F2F4F6]" title="수정"><Icon name="edit" size={16} /></button>
                        <button type="button" onClick={() => void togglePublish(notice)} className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-[#F2F4F6]" title={notice.expiredAt ? '다시 올리기' : '내리기'}>
                          <Icon name={notice.expiredAt ? 'visibility' : 'visibility_off'} size={16} />
                        </button>
                        <button type="button" onClick={() => void remove(notice)} className="flex h-8 w-8 items-center justify-center rounded-lg text-negative hover:bg-[#FFF0F2]" title="삭제"><Icon name="delete" size={16} /></button>
                      </>
                    )}
                  </div>
                </div>
                <p className="mt-3 whitespace-pre-wrap break-keep text-[14px] font-medium leading-relaxed text-ink">{notice.content}</p>
                {notice.type === 'meeting' && notice.meetingDate && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <span className="chip bg-[#F7FAFF] text-[#1B64DA]"><Icon name="schedule" size={13} /> {formatDotDate(notice.meetingDate)} {notice.meetingTime || ''}</span>
                    {notice.meetingLocation && <span className="chip bg-[#F7F8FA] text-sub"><Icon name="place" size={13} /> {notice.meetingLocation}</span>}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-4">
        {isAdmin && (
          <button type="button" onClick={() => setVoteOpen(true)} className="flex w-full items-center justify-center gap-2 rounded-card border-2 border-dashed border-[#C9B8F5] bg-[#F7F3FF] py-4 text-[13px] font-extrabold text-[#7A3DE0] transition hover:bg-[#F1EBFF]">
            <Icon name="add_circle" size={19} /> 새 투표 만들기
          </button>
        )}
        <section className="card p-4 sm:p-5">
          <h3 className="section-title">진행 중인 투표</h3>
          <div className="mt-3 space-y-3">
            {data.votes.filter((v) => v.active).length === 0 && <p className="rounded-xl bg-[#F7F8FA] px-3 py-4 text-center text-[12px] font-semibold text-muted">진행 중인 투표가 없습니다.</p>}
            {data.votes
              .filter((v) => v.active)
              .map((voteItem) => {
                const total = voteItem.options.reduce((sum, option) => sum + Number(option.votes || 0), 0);
                return (
                  <div key={voteItem.id} className="rounded-2xl border border-[#EEF0F2] p-3.5">
                    <p className="text-[13px] font-extrabold">{voteItem.title}</p>
                    <p className="mt-0.5 text-[11px] font-semibold text-muted">{voteItem.createdBy} · {total}명 참여</p>
                    <div className="mt-2 space-y-1.5">
                      {voteItem.options.map((option) => {
                        const votes = Number(option.votes || 0);
                        const percent = total ? Math.round((votes / total) * 100) : 0;
                        const mine = voteItem.myVoteOptionId === option.id;
                        return (
                          <button
                            key={option.id}
                            type="button"
                            onClick={() => void vote(voteItem.id, option.id)}
                            className={`relative w-full overflow-hidden rounded-xl border px-3 py-2 text-left text-[12px] font-bold transition ${
                              mine ? 'border-[#3182F6] bg-[#F5FAFF]' : 'border-[#EEF0F2] hover:border-[#D8E4F2]'
                            }`}
                          >
                            <span className="absolute inset-y-0 left-0 bg-[#E8F3FF]/80" style={{ width: `${percent}%` }} />
                            <span className="relative flex items-center justify-between">
                              <span className="flex items-center gap-1.5">
                                {mine && <Icon name="check_circle" size={14} className="text-primary" />}
                                {option.label}
                              </span>
                              <span className="text-muted">{votes}표 · {percent}%</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    {isAdmin && (
                      <button type="button" onClick={() => void closeVote(voteItem.id)} className="btn-ghost mt-2 w-full py-1.5 text-[11px]">
                        투표 마감하고 결과 공지로 등록
                      </button>
                    )}
                  </div>
                );
              })}
          </div>
        </section>
      </div>

      <EditNoticeModal
        notice={editing}
        onClose={() => setEditing(null)}
        onSaved={async () => {
          setEditing(null);
          await refresh();
          toast('공지를 수정했습니다.');
        }}
        toast={toast}
      />

      <VoteModal
        open={voteOpen}
        onClose={() => setVoteOpen(false)}
        onSaved={async () => {
          setVoteOpen(false);
          await refresh();
          toast('투표를 만들었습니다.');
        }}
        toast={toast}
      />
    </div>
  );
}

function EditNoticeModal({
  notice,
  onClose,
  onSaved,
  toast,
}: {
  notice: BootstrapData['notices'][number] | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
  toast: (message: string, tone?: 'default' | 'error') => void;
}) {
  const [content, setContent] = useState('');
  const [location, setLocation] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [busy, setBusy] = useState(false);

  React.useEffect(() => {
    if (notice) {
      setContent(notice.content);
      setLocation(notice.meetingLocation || '');
      setDate(notice.meetingDate ? String(notice.meetingDate).replace(/[^0-9]/g, '-').slice(0, 10) : '');
      setTime(notice.meetingTime || '');
    }
  }, [notice]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!notice || busy || !content.trim()) return;
    setBusy(true);
    try {
      await patch(`/api/notices/${notice.id}`, {
        content: content.trim(),
        meetingLocation: notice.type === 'meeting' ? location.trim() : undefined,
        meetingDate: notice.type === 'meeting' && date ? date : undefined,
        meetingTime: notice.type === 'meeting' && time ? time : undefined,
      });
      await onSaved();
    } catch (error) {
      toast((error as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={Boolean(notice)} onClose={onClose} title="공지 수정" width="max-w-lg">
      <form onSubmit={submit} className="space-y-3">
        <Field label="내용">
          <textarea value={content} onChange={(e) => setContent(e.target.value)} rows={5} className="input resize-none" />
        </Field>
        {notice?.type === 'meeting' && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="모임 날짜"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" /></Field>
            <Field label="시간"><input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="input" /></Field>
            <Field label="장소"><input value={location} onChange={(e) => setLocation(e.target.value)} className="input" /></Field>
          </div>
        )}
        <button type="submit" disabled={busy || !content.trim()} className="btn-primary w-full py-3">{busy ? '저장 중…' : '저장'}</button>
      </form>
    </Modal>
  );
}

function VoteModal({
  open,
  onClose,
  onSaved,
  toast,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => Promise<void>;
  toast: (message: string, tone?: 'default' | 'error') => void;
}) {
  const [title, setTitle] = useState('');
  const [options, setOptions] = useState<string[]>(['', '']);
  const [isMeetingVote, setIsMeetingVote] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = options.map((o) => o.trim()).filter(Boolean);
    if (!title.trim() || cleaned.length < 2 || busy) {
      toast('투표 제목과 2개 이상의 항목을 입력해 주세요.', 'error');
      return;
    }
    setBusy(true);
    try {
      await post('/api/votes', { title: title.trim(), options: cleaned, isMeetingVote });
      setTitle('');
      setOptions(['', '']);
      await onSaved();
    } catch (error) {
      toast((error as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="새 투표 만들기" subtitle="모임 장소·일정을 민주적으로 정해 보세요" width="max-w-lg">
      <form onSubmit={submit} className="space-y-3">
        <Field label="투표 제목"><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="예: 8월 모임 장소" className="input" /></Field>
        <div>
          <span className="label">항목</span>
          <div className="space-y-2">
            {options.map((option, index) => (
              <div key={index} className="flex gap-2">
                <input
                  value={option}
                  onChange={(e) => setOptions(options.map((o, i) => (i === index ? e.target.value : o)))}
                  placeholder={`항목 ${index + 1}`}
                  className="input py-2.5"
                />
                {options.length > 2 && (
                  <button type="button" onClick={() => setOptions(options.filter((_, i) => i !== index))} className="btn-ghost h-auto w-10 rounded-xl p-0 text-negative">
                    <Icon name="close" size={18} />
                  </button>
                )}
              </div>
            ))}
          </div>
          <button type="button" onClick={() => setOptions([...options, ''])} className="btn-ghost mt-2 px-2 py-1 text-[12px] text-primary">
            <Icon name="add" size={16} /> 항목 추가
          </button>
        </div>
        <label className="flex items-center gap-2 text-[12px] font-semibold text-sub">
          <input type="checkbox" checked={isMeetingVote} onChange={(e) => setIsMeetingVote(e.target.checked)} className="h-4 w-4 accent-[#3182F6]" />
          모임 일정 투표로 표시
        </label>
        <button type="submit" disabled={busy} className="btn-primary w-full py-3">{busy ? '만드는 중…' : '투표 만들기'}</button>
      </form>
    </Modal>
  );
}

function Receipts({
  data,
  isAdmin,
  displayName,
  refresh,
  toast,
}: {
  data: BootstrapData;
  isAdmin: boolean;
  displayName: string;
  refresh: () => Promise<void>;
  toast: (message: string, tone?: 'default' | 'error') => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [previews, setPreviews] = useState<{ file: File; dataUrl: string; name: string; amount: string; items: string; purchaseDate: string; category: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<Receipt | null>(null);
  const [claiming, setClaiming] = useState<Receipt | null>(null);

  const pickFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const next: typeof previews = [];
    for (const file of Array.from(files).slice(0, 5 - previews.length)) {
      if (!file.type.startsWith('image/')) continue;
      const dataUrl = await downscale(file);
      next.push({ file, dataUrl, name: file.name.replace(/\.[^.]+$/, ''), amount: '', items: '', purchaseDate: todayKey(), category: '식비' });
    }
    setPreviews((prev) => [...prev, ...next].slice(0, 5));
  };

  const save = async () => {
    if (!previews.length || busy) return;
    setBusy(true);
    try {
      for (const preview of previews) {
        await post('/api/receipts', {
          name: preview.name || '영수증',
          user: displayName,
          date: preview.purchaseDate?.replace(/-/g, '.').slice(2) || todayKey().replace(/-/g, '.').slice(2),
          dataUrl: preview.dataUrl,
          amount: Number(String(preview.amount).replace(/[^0-9]/g, '')) || 0,
          items: preview.items,
          purchaseDate: preview.purchaseDate,
          category: preview.category,
          merchant: preview.name,
        });
      }
      setPreviews([]);
      await refresh();
      toast('영수증을 저장했습니다.');
    } catch (error) {
      toast((error as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const removeReceipt = async (receipt: Receipt) => {
    if (!window.confirm('이 영수증을 삭제할까요?')) return;
    try {
      await del(`/api/receipts/${receipt.id}`);
      setSelected(null);
      await refresh();
      toast('영수증을 삭제했습니다.');
    } catch (error) {
      toast((error as Error).message, 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="section-title">영수증 등록</h3>
            <p className="mt-0.5 text-[11px] font-medium text-muted">사진을 올리고 금액·항목을 적으면 정산 근거로 남습니다. (한 번에 최대 5장)</p>
          </div>
          <button type="button" onClick={() => fileRef.current?.click()} className="btn-soft px-3.5 py-2 text-[12px]">
            <Icon name="add_photo_alternate" size={17} /> 사진 선택
          </button>
          <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => void pickFiles(e.target.files)} />
        </div>

        {previews.length > 0 && (
          <div className="mt-4 space-y-3">
            {previews.map((preview, index) => (
              <div key={`${preview.file.name}-${index}`} className="flex flex-col gap-3 rounded-2xl border border-[#EEF0F2] p-3 sm:flex-row">
                <img src={preview.dataUrl} alt="영수증 미리보기" className="h-32 w-full rounded-xl object-cover sm:h-24 sm:w-24" />
                <div className="grid flex-1 gap-2 sm:grid-cols-2">
                  <input value={preview.name} onChange={(e) => setPreviews((rows) => rows.map((r, i) => (i === index ? { ...r, name: e.target.value } : r)))} placeholder="상호명" className="input py-2 text-[12px]" />
                  <input value={preview.amount} onChange={(e) => setPreviews((rows) => rows.map((r, i) => (i === index ? { ...r, amount: e.target.value } : r)))} placeholder="금액" inputMode="numeric" className="input py-2 text-[12px]" />
                  <input type="date" value={preview.purchaseDate} onChange={(e) => setPreviews((rows) => rows.map((r, i) => (i === index ? { ...r, purchaseDate: e.target.value } : r)))} className="input py-2 text-[12px]" />
                  <input value={preview.items} onChange={(e) => setPreviews((rows) => rows.map((r, i) => (i === index ? { ...r, items: e.target.value } : r)))} placeholder="품목 (예: 등뼈감자탕 4인)" className="input py-2 text-[12px]" />
                </div>
                <button type="button" onClick={() => setPreviews((rows) => rows.filter((_, i) => i !== index))} className="btn-ghost h-9 w-9 shrink-0 rounded-xl p-0 text-negative">
                  <Icon name="close" size={18} />
                </button>
              </div>
            ))}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPreviews([])} className="btn-ghost px-3 py-2 text-[12px]">취소</button>
              <button type="button" onClick={() => void save()} disabled={busy} className="btn-primary px-4 py-2 text-[12px]">{busy ? '저장 중…' : '영수증 저장'}</button>
            </div>
          </div>
        )}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <section className="card p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <h3 className="section-title">영수증 모음</h3>
            <span className="text-[11px] font-semibold text-muted">{data.receipts.length}건</span>
          </div>
          {data.receipts.length === 0 ? (
            <div className="mt-3"><EmptyState icon="receipt_long" title="등록된 영수증이 없습니다" description="모임 지출 영수증을 사진으로 남겨 두세요." /></div>
          ) : (
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {data.receipts.map((receipt) => (
                <button key={receipt.id} type="button" onClick={() => setSelected(receipt)} className="group overflow-hidden rounded-2xl border border-[#EEF0F2] text-left transition hover:border-[#D8E4F2] hover:shadow-sm">
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#F2F4F6]">
                    {receipt.dataUrl ? (
                      <img src={receipt.dataUrl} alt={receipt.name} loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-muted"><Icon name="receipt_long" size={30} /></div>
                    )}
                  </div>
                  <div className="px-3 py-2">
                    <p className="truncate text-[12px] font-extrabold">{receipt.name || receipt.merchant || '영수증'}</p>
                    <p className="mt-0.5 flex items-center justify-between text-[11px] font-semibold text-muted">
                      <span>{receipt.user}</span>
                      <span className="text-ink">{Number(receipt.amount || 0).toLocaleString('ko-KR')}원</span>
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="card p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <h3 className="section-title">영수증 청구</h3>
            <Badge tone="amber">{data.claims.filter((c) => c.status === 'PENDING').length} 대기</Badge>
          </div>
          <div className="mt-3 space-y-2">
            {data.claims.length === 0 && <p className="rounded-xl bg-[#F7F8FA] px-3 py-4 text-center text-[12px] font-semibold text-muted">청구 내역이 없습니다.</p>}
            {data.claims.map((claim) => (
              <div key={claim.id} className="rounded-2xl border border-[#EEF0F2] px-3.5 py-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-[13px] font-bold">{claim.content}</p>
                  <Badge tone={claim.status === 'COMPLETED' ? 'green' : 'amber'}>{claim.status === 'COMPLETED' ? '지급완료' : '청구중'}</Badge>
                </div>
                <p className="mt-1 flex items-center justify-between text-[11px] font-semibold text-muted">
                  <span>{claim.user}</span>
                  <span className="text-ink">{Number(claim.amount || 0).toLocaleString('ko-KR')}원</span>
                </p>
                {isAdmin && claim.status === 'PENDING' && (
                  <button type="button" onClick={async () => { await patch(`/api/claims/${claim.id}`, { status: 'COMPLETED' }); await refresh(); toast('지급완료로 표시했습니다.'); }} className="btn-soft mt-2 w-full py-1.5 text-[11px]">
                    지급완료 처리
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.name || '영수증'} subtitle={selected ? `${selected.user} · ${formatDotDate(selected.purchaseDate || selected.date)}` : ''} width="max-w-lg">
        {selected && (
          <div className="space-y-3">
            {selected.dataUrl && <img src={selected.dataUrl} alt={selected.name} className="max-h-[46vh] w-full rounded-2xl object-contain bg-[#F7F8FA]" />}
            <dl className="divide-y divide-[#F2F4F6] text-[13px]">
              {[
                ['금액', won(selected.amount)],
                ['품목', selected.items || '-'],
                ['분류', selected.category || '-'],
                ['구매일', selected.purchaseDate || '-'],
                ['등록자', selected.user],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 py-2.5">
                  <dt className="font-semibold text-muted">{label}</dt>
                  <dd className="text-right font-bold">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="flex gap-2">
              <button type="button" onClick={() => setClaiming(selected)} className="btn-primary flex-1 py-2.5 text-[12px]"><Icon name="request_quote" size={16} /> 청구하기</button>
              {(isAdmin || selected.user === displayName) && (
                <button type="button" onClick={() => void removeReceipt(selected)} className="btn-danger px-3 py-2.5 text-[12px]"><Icon name="delete" size={16} /></button>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ClaimModal
        receipt={claiming}
        displayName={displayName}
        onClose={() => setClaiming(null)}
        onSaved={async () => {
          setClaiming(null);
          setSelected(null);
          await refresh();
          toast('청구를 등록했습니다.');
        }}
        toast={toast}
      />
    </div>
  );
}

function ClaimModal({
  receipt,
  displayName,
  onClose,
  onSaved,
  toast,
}: {
  receipt: Receipt | null;
  displayName: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
  toast: (message: string, tone?: 'default' | 'error') => void;
}) {
  const [content, setContent] = useState('');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);

  React.useEffect(() => {
    if (receipt) {
      setContent(receipt.items || receipt.name);
      setAmount(String(receipt.amount || ''));
    }
  }, [receipt]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!receipt || busy) return;
    setBusy(true);
    try {
      await post('/api/claims', {
        user: displayName,
        content: content.trim() || receipt.name,
        amount: Number(String(amount).replace(/[^0-9]/g, '')) || 0,
        receiptUrl: receipt.dataUrl,
        receiptId: receipt.id,
      });
      await onSaved();
    } catch (error) {
      toast((error as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={Boolean(receipt)} onClose={onClose} title="영수증 청구" subtitle="총무에게 지출을 청구합니다" width="max-w-md">
      <form onSubmit={submit} className="space-y-3">
        <Field label="청구 내용"><input value={content} onChange={(e) => setContent(e.target.value)} className="input" /></Field>
        <Field label="금액"><input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="numeric" className="input text-right" /></Field>
        <button type="submit" disabled={busy} className="btn-primary w-full py-3">{busy ? '등록 중…' : '청구 등록'}</button>
      </form>
    </Modal>
  );
}

async function downscale(file: File): Promise<string> {
  const original = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = original;
    });
    const max = 1280;
    const scale = Math.min(1, max / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return original;
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.72);
  } catch {
    return original;
  }
}
