import React, { useMemo, useState } from 'react';
import type { BootstrapData } from '../lib/types';
import { post, del } from '../lib/api';
import { formatDateWithWeekday, parseTxDate, todayKey } from '../lib/format';
import { Badge, Field, Icon, Modal } from './ui';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

type CalendarEvent = {
  id?: number;
  date: string;
  title: string;
  time?: string | null;
  location?: string | null;
  source: 'event' | 'notice';
};

export default function CalendarView({
  data,
  isAdmin,
  refresh,
  toast,
}: {
  data: BootstrapData;
  isAdmin: boolean;
  refresh: () => Promise<void>;
  toast: (message: string, tone?: 'default' | 'error') => void;
}) {
  const today = todayKey();
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [selected, setSelected] = useState(today);
  const [addOpen, setAddOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(today);
  const [busy, setBusy] = useState(false);

  const meetings = useMemo(
    () =>
      data.notices
        .filter((n) => n.type === 'meeting' && n.meetingDate)
        . map((n) => ({
          date: String(n.meetingDate).replace(/[^0-9]/g, '-').replace(/^-|-$/g, '').slice(0, 10),
          title: n.content,
          time: n.meetingTime,
          location: n.meetingLocation,
          source: 'notice' as const,
        })),
    [data.notices],
  );

  const cells = useMemo(() => {
    const first = new Date(cursor.year, cursor.month, 1);
    const startDay = first.getDay();
    const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
    const out: { key: string; day: number; inMonth: boolean }[] = [];
    for (let i = 0; i < startDay; i += 1) out.push({ key: '', day: 0, inMonth: false });
    for (let d = 1; d <= daysInMonth; d += 1) {
      out.push({ key: `${cursor.year}-${String(cursor.month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`, day: d, inMonth: true });
    }
    while (out.length % 7 !== 0) out.push({ key: '', day: 0, inMonth: false });
    return out;
  }, [cursor]);

  const eventsOn = (key: string): CalendarEvent[] => [
    ...data.events
      .filter((event) => String(event.date).replace(/[^0-9]/g, '-').replace(/^-|-$/g, '').slice(0, 10) === key || event.date === key)
      .map((event) => ({ id: event.id, date: event.date, title: event.title, source: 'event' as const })),
    ...meetings.filter((meeting) => meeting.date === key),
  ];

  const selectedEvents = eventsOn(selected);
  const monthLabel = `${cursor.year}년 ${cursor.month + 1}월`;

  const move = (delta: number) => {
    const next = new Date(cursor.year, cursor.month + delta, 1);
    setCursor({ year: next.getFullYear(), month: next.getMonth() });
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    try {
      await post('/api/events', { date, title: title.trim() });
      setTitle('');
      setAddOpen(false);
      await refresh();
      toast('일정을 등록했습니다.');
    } catch (error) {
      toast((error as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const removeEvent = async (id: number) => {
    if (!window.confirm('이 일정을 삭제할까요?')) return;
    try {
      await del(`/api/events/${id}`);
      await refresh();
      toast('일정을 삭제했습니다.');
    } catch (error) {
      toast((error as Error).message, 'error');
    }
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[1.7fr_1fr]">
      <section className="card p-4 sm:p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-[19px] font-extrabold tracking-tight">{monthLabel}</h2>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => move(-1)} className="btn-ghost h-9 w-9 rounded-xl p-0" aria-label="이전 달"><Icon name="chevron_left" size={20} /></button>
            <button type="button" onClick={() => { const now = new Date(); setCursor({ year: now.getFullYear(), month: now.getMonth() }); setSelected(today); }} className="btn-ghost px-2 py-1 text-[12px]">오늘</button>
            <button type="button" onClick={() => move(1)} className="btn-ghost h-9 w-9 rounded-xl p-0" aria-label="다음 달"><Icon name="chevron_right" size={20} /></button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[11px] font-bold">
          {WEEKDAYS.map((day, index) => (
            <span key={day} className={index === 0 ? 'text-negative' : index === 6 ? 'text-[#1B64DA]' : 'text-muted'}>{day}</span>
          ))}
        </div>

        <div className="mt-1.5 grid grid-cols-7 gap-1">
          {cells.map((cell, index) => {
            if (!cell.inMonth) return <div key={`empty-${index}`} className="min-h-[64px] sm:min-h-[82px]" />;
            const dayEvents = eventsOn(cell.key);
            const isToday = cell.key === today;
            const isSelected = cell.key === selected;
            return (
              <button
                key={cell.key}
                type="button"
                onClick={() => setSelected(cell.key)}
                className={`relative flex min-h-[64px] flex-col items-start gap-1 rounded-xl border p-1.5 text-left transition sm:min-h-[82px] sm:p-2 ${
                  isSelected ? 'border-[#3182F6] bg-[#F5FAFF]' : 'border-transparent hover:border-[#E5E8EB] hover:bg-[#F8FAFC]'
                }`}
              >
                <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-extrabold ${isToday ? 'bg-[#3182F6] text-white' : 'text-sub'}`}>{cell.day}</span>
                <div className="flex w-full flex-col gap-0.5">
                  {dayEvents.slice(0, 2).map((event, i) => (
                    <span key={i} className="truncate rounded bg-[#E8F3FF] px-1 py-0.5 text-[9px] font-bold text-[#1B64DA] sm:text-[10px]">{event.title}</span>
                  ))}
                  {dayEvents.length > 2 && <span className="text-[9px] font-bold text-muted">+{dayEvents.length - 2}</span>}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <div className="space-y-4">
        <section className="card p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="section-title">{formatDateWithWeekday(selected)}</h3>
              <p className="mt-0.5 text-[11px] font-medium text-muted">{selectedEvents.length}개의 일정</p>
            </div>
            {isAdmin && (
              <button type="button" onClick={() => { setDate(selected); setAddOpen(true); }} className="btn-primary px-3 py-2 text-[12px]"><Icon name="add" size={16} /> 일정</button>
            )}
          </div>
          <div className="mt-3 space-y-2">
            {selectedEvents.length === 0 && <p className="rounded-xl bg-[#F7F8FA] px-3 py-5 text-center text-[12px] font-semibold text-muted">등록된 일정이 없습니다.</p>}
            {selectedEvents.map((event, index) => (
              <div key={index} className="rounded-2xl border border-[#EEF0F2] px-3.5 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-[13px] font-extrabold">
                      {event.source === 'notice' && <Icon name="event" size={15} className="text-[#1B64DA]" />}
                      <span className="truncate">{event.title}</span>
                    </p>
                    <p className="mt-0.5 text-[11px] font-semibold text-muted">
                      {event.source === 'notice'
                        ? `모임 공지 · ${event.time || '시간 미정'} · ${event.location || '장소 미정'}`
                        : '등록 일정'}
                    </p>
                  </div>
                  {isAdmin && event.source !== 'notice' && event.id && (
                    <button type="button" onClick={() => void removeEvent(event.id!)} className="text-negative" aria-label="일정 삭제">
                      <Icon name="delete" size={16} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="card p-4 sm:p-5">
          <h3 className="section-title">이번 달 모임</h3>
          <div className="mt-2 space-y-1.5">
            {meetings
              .filter((meeting) => meeting.date.startsWith(`${cursor.year}-${String(cursor.month + 1).padStart(2, '0')}`))
              .map((meeting, index) => (
                <div key={index} className="flex items-center gap-2 text-[12px]">
                  <Badge tone="blue">{meeting.date.slice(5).replace('-', '/')}</Badge>
                  <span className="min-w-0 flex-1 truncate font-bold">{meeting.title}</span>
                </div>
              ))}
            {meetings.filter((meeting) => meeting.date.startsWith(`${cursor.year}-${String(cursor.month + 1).padStart(2, '0')}`)).length === 0 && (
              <p className="rounded-xl bg-[#F7F8FA] px-3 py-4 text-center text-[12px] font-semibold text-muted">이번 달 모임 일정이 없습니다.</p>
            )}
          </div>
        </section>
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="일정 등록" width="max-w-md">
        <form onSubmit={submit} className="space-y-3">
          <Field label="날짜"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" /></Field>
          <Field label="일정"><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="예: 정규모임(부산)" className="input" /></Field>
          <button type="submit" disabled={busy || !title.trim()} className="btn-primary w-full py-3">{busy ? '등록 중…' : '등록'}</button>
        </form>
      </Modal>
    </div>
  );
}
