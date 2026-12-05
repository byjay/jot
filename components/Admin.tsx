import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { ActivityLog, BootstrapData } from '../lib/types';
import { del, get, post, api } from '../lib/api';
import { parseBankTable } from '../lib/parse';
import { formatDotDate } from '../lib/format';
import { Badge, EmptyState, Field, Icon, Modal, Segmented } from './ui';

type Tab = 'upload' | 'members' | 'logs' | 'data';

export default function Admin({
  data,
  refresh,
  toast,
}: {
  data: BootstrapData;
  refresh: () => Promise<void>;
  toast: (message: string, tone?: 'default' | 'error') => void;
}) {
  const [tab, setTab] = useState<Tab>('upload');
  return (
    <div className="space-y-4">
      <section className="rounded-panel bg-gradient-to-br from-[#111827] via-[#1F2937] to-[#111827] px-5 py-6 text-white sm:px-7">
        <Badge tone="gray" className="bg-white/10 text-white/80">ADMIN</Badge>
        <h2 className="mt-3 text-[24px] font-extrabold tracking-tight">관리자 콘솔</h2>
        <p className="mt-1 text-[13px] font-medium text-white/60">장부 업로드, 회원, 로그, 데이터 내보내기를 관리합니다. 모든 변경은 서버 세션으로 검증됩니다.</p>
      </section>

      <Segmented
        value={tab}
        onChange={(next) => setTab(next)}
        options={[
          { value: 'upload', label: '장부 업로드', icon: 'upload_file' },
          { value: 'members', label: '회원', icon: 'groups' },
          { value: 'logs', label: '로그', icon: 'history' },
          { value: 'data', label: '데이터', icon: 'database' },
        ]}
        className="bg-white shadow-sm ring-1 ring-black/[0.04]"
      />

      {tab === 'upload' && <UploadTab data={data} refresh={refresh} toast={toast} />}
      {tab === 'members' && <MembersTab data={data} refresh={refresh} toast={toast} />}
      {tab === 'logs' && <LogsTab toast={toast} />}
      {tab === 'data' && <DataTab data={data} refresh={refresh} toast={toast} />}
    </div>
  );
}

function UploadTab({
  data,
  refresh,
  toast,
}: {
  data: BootstrapData;
  refresh: () => Promise<void>;
  toast: (message: string, tone?: 'default' | 'error') => void;
}) {
  const [text, setText] = useState('');
  const [mode, setMode] = useState<'append' | 'replace'>('append');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const parsed = useMemo(() => parseBankTable(text), [text]);

  const onFile = async (file?: File) => {
    if (!file) return;
    try {
      if (/\.xlsx?$/i.test(file.name)) {
        const XLSX = await import('xlsx');
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: 'array' });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1, raw: false, defval: '' });
        setText(rows.map((row) => row.map((cell) => String(cell ?? '')).join('\t')).join('\n'));
      } else {
        setText(await file.text());
      }
      toast('파일을 읽었습니다. 미리보기로 확인해 주세요.');
    } catch (error) {
      toast(`파일을 읽지 못했습니다: ${(error as Error).message}`, 'error');
    }
  };

  const importRows = async () => {
    if (!parsed.transactions.length || busy) return;
    setBusy(true);
    try {
      const result = await post<{ inserted: number; total: number; mode: string }>('/api/ledger/import', {
        transactions: parsed.transactions,
        mode,
      });
      await refresh();
      setPreviewOpen(false);
      setText('');
      toast(`${result.inserted}건을 반영했습니다. (${result.mode === 'replace' ? '전체 교체' : '추가 병합'})`);
    } catch (error) {
      toast((error as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
      <section className="card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="section-title">은행 입출금 표 붙여넣기</h3>
            <p className="mt-0.5 text-[11px] font-medium text-muted">우리은행 표를 그대로 붙여넣거나 엑셀(.xlsx)·CSV를 올리세요.</p>
          </div>
          <button type="button" onClick={() => fileRef.current?.click()} className="btn-soft px-3.5 py-2 text-[12px]">
            <Icon name="attach_file" size={16} /> 파일 선택
          </button>
          <input ref={fileRef} type="file" accept=".txt,.csv,.tsv,.xlsx,.xls" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
        </div>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={12}
          placeholder={'거래일시\t기재내용\t출금\t입금\t잔액\n2026.10.27 08:56\t김봉정계비\t\t30,000\t2,439,022'}
          className="input mt-3 resize-y font-mono text-[12px] leading-relaxed"
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[11px] font-bold text-muted">
            <Badge tone={parsed.transactions.length ? 'green' : 'gray'}>인식 {parsed.transactions.length}건</Badge>
            {parsed.skipped > 0 && <Badge tone="amber">건너뜀 {parsed.skipped}건</Badge>}
            {parsed.columns.length > 0 && <span className="hidden sm:inline">열: {parsed.columns.join(' · ')}</span>}
          </div>
          <button type="button" onClick={() => setPreviewOpen(true)} disabled={!parsed.transactions.length} className="btn-primary px-4 py-2 text-[12px]">
            <Icon name="preview" size={16} /> 미리보기
          </button>
        </div>
      </section>

      <section className="card p-4 sm:p-5">
        <h3 className="section-title">반영 방식</h3>
        <div className="mt-3 space-y-2">
          {[
            { value: 'append' as const, title: '추가 병합', desc: '기존 장부는 두고 새 거래만 더합니다. 중복은 자동 제외됩니다.', icon: 'merge' },
            { value: 'replace' as const, title: '전체 교체', desc: '업로드한 표로 장부를 모두 교체합니다. 신중히 사용하세요.', icon: 'swap_horiz' },
          ].map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setMode(option.value)}
              className={`flex w-full items-start gap-3 rounded-2xl border px-4 py-3 text-left transition ${
                mode === option.value ? 'border-[#3182F6] bg-[#F5FAFF]' : 'border-[#EEF0F2] hover:border-[#D8E4F2]'
              }`}
            >
              <Icon name={option.icon} size={19} className={mode === option.value ? 'mt-0.5 text-primary' : 'mt-0.5 text-muted'} />
              <span>
                <span className="block text-[13px] font-extrabold">{option.title}</span>
                <span className="mt-0.5 block break-keep text-[11px] font-medium leading-relaxed text-muted">{option.desc}</span>
              </span>
            </button>
          ))}
        </div>
        <div className="mt-4 rounded-2xl bg-[#F7F8FA] px-4 py-3 text-[11px] font-medium leading-relaxed text-sub">
          현재 장부 <b>{data.ledger.length}건</b> · 최근 거래 <b>{data.ledger[0]?.date || '-'}</b>
          <br />
          업로드·교체는 서버에서 관리자 세션을 확인한 뒤에만 실행됩니다.
        </div>
      </section>

      <Modal open={previewOpen} onClose={() => setPreviewOpen(false)} title="업로드 미리보기" subtitle={`${parsed.transactions.length}건 · ${mode === 'replace' ? '전체 교체' : '추가 병합'}`} width="max-w-3xl" footer={
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => setPreviewOpen(false)} className="btn-ghost px-4 py-2.5 text-[13px]">취소</button>
          <button type="button" onClick={() => void importRows()} disabled={busy} className="btn-primary px-4 py-2.5 text-[13px]">{busy ? '반영 중…' : '장부에 반영'}</button>
        </div>
      }>
        <div className="max-h-[52vh] overflow-auto rounded-2xl border border-[#EEF0F2]">
          <table className="w-full min-w-[640px] text-left text-[12px]">
            <thead className="sticky top-0 bg-[#F7F8FA] text-[11px] font-bold text-muted">
              <tr><th className="px-3 py-2">날짜</th><th className="px-3 py-2">내용</th><th className="px-3 py-2 text-right">출금</th><th className="px-3 py-2 text-right">입금</th><th className="px-3 py-2 text-right">잔액</th></tr>
            </thead>
            <tbody className="divide-y divide-[#F2F4F6]">
              {parsed.transactions.map((tx) => (
                <tr key={tx.id}>
                  <td className="whitespace-nowrap px-3 py-2 text-sub">{tx.date} {tx.transactionTime}</td>
                  <td className="px-3 py-2 font-bold">{tx.content}</td>
                  <td className="px-3 py-2 text-right text-negative">{Number(tx.withdrawal) ? Number(tx.withdrawal).toLocaleString('ko-KR') : ''}</td>
                  <td className="px-3 py-2 text-right text-[#1B64DA]">{Number(tx.deposit) ? Number(tx.deposit).toLocaleString('ko-KR') : ''}</td>
                  <td className="px-3 py-2 text-right">{Number(tx.balance).toLocaleString('ko-KR')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Modal>
    </div>
  );
}

function MembersTab({
  data,
  refresh,
  toast,
}: {
  data: BootstrapData;
  refresh: () => Promise<void>;
  toast: (message: string, tone?: 'default' | 'error') => void;
}) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  const add = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    try {
      await post('/api/members', { name: name.trim() });
      setName('');
      await refresh();
      toast('회원을 추가했습니다.');
    } catch (error) {
      toast((error as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (target: string) => {
    if (!window.confirm(`${target} 님을 명부에서 제외할까요?`)) return;
    try {
      await del(`/api/members/${encodeURIComponent(target)}`);
      await refresh();
      toast('회원을 제외했습니다.');
    } catch (error) {
      toast((error as Error).message, 'error');
    }
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
      <section className="card p-4 sm:p-5">
        <h3 className="section-title">정회원 명부</h3>
        <p className="mt-0.5 text-[11px] font-medium text-muted">카카오 실명 인증 시 이 명부와 대조해 입장을 허용합니다.</p>
        <div className="mt-3 divide-y divide-[#F2F4F6]">
          {data.members.map((member) => (
            <div key={member.name} className="flex items-center justify-between py-2.5">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E8F3FF] text-[12px] font-extrabold text-[#1B64DA]">{member.name.slice(0, 1)}</span>
                <span className="text-[13px] font-bold">{member.name}</span>
                {member.name === data.session.memberName && <Badge tone="blue">마스터</Badge>}
              </div>
              {member.name !== data.session.memberName && (
                <button type="button" onClick={() => void remove(member.name)} className="text-[11px] font-bold text-negative">제외</button>
              )}
            </div>
          ))}
          {data.members.length === 0 && <EmptyState icon="groups" title="등록된 회원이 없습니다" />}
        </div>
      </section>

      <section className="card p-4 sm:p-5">
        <h3 className="section-title">회원 추가</h3>
        <form onSubmit={add} className="mt-3 space-y-3">
          <Field label="실명"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="예: 홍길동" className="input" /></Field>
          <button type="submit" disabled={busy || !name.trim()} className="btn-primary w-full py-3">{busy ? '추가 중…' : '명부에 추가'}</button>
        </form>
        <p className="mt-3 text-[11px] font-medium leading-relaxed text-muted">회원은 카카오 실명 인증으로만 로그인할 수 있습니다. 명부에 없는 이름은 입장이 거부됩니다.</p>
      </section>
    </div>
  );
}

function LogsTab({ toast }: { toast: (message: string, tone?: 'default' | 'error') => void }) {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const rows = await get<ActivityLog[]>('/api/logs?limit=80');
        setLogs(rows);
      } catch (error) {
        toast((error as Error).message, 'error');
      } finally {
        setLoading(false);
      }
    })();
  }, [toast]);

  return (
    <section className="card p-4 sm:p-5">
      <h3 className="section-title">활동 로그</h3>
      <p className="mt-0.5 text-[11px] font-medium text-muted">로그인·장부 변경·공지·정산 등 주요 활동 기록</p>
      <div className="mt-3 divide-y divide-[#F2F4F6]">
        {loading && <p className="py-6 text-center text-[12px] font-semibold text-muted">불러오는 중…</p>}
        {!loading && logs.length === 0 && <p className="py-6 text-center text-[12px] font-semibold text-muted">기록이 없습니다.</p>}
        {logs.map((log) => (
          <div key={log.id} className="flex items-start justify-between gap-3 py-2.5">
            <div className="min-w-0">
              <p className="text-[12px] font-bold">{log.action}</p>
              <p className="mt-0.5 truncate text-[11px] font-medium text-muted">{log.user} · {log.metadata || '-'}</p>
            </div>
            <span className="shrink-0 text-[11px] font-semibold text-muted">{new Date(log.timestamp).toLocaleString('ko-KR', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function DataTab({
  data,
  refresh,
  toast,
}: {
  data: BootstrapData;
  refresh: () => Promise<void>;
  toast: (message: string, tone?: 'default' | 'error') => void;
}) {
  const [busy, setBusy] = useState(false);

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `사이좋계_백업_${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast('전체 데이터를 내려받았습니다.');
  };

  const reanalyze = async () => {
    if (!window.confirm('영수증 요약 상태를 서버에서 다시 계산할까요?')) return;
    setBusy(true);
    try {
      const result = await api<{ updated: number }>('/api/receipts/reindex', { method: 'POST', body: {} });
      await refresh();
      toast(`${result.updated}건을 정리했습니다.`);
    } catch (error) {
      toast((error as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-4 xl:grid-cols-3">
      <section className="card p-4 sm:p-5 xl:col-span-2">
        <h3 className="section-title">데이터 현황</h3>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {[
            ['거래', `${data.ledger.length}건`],
            ['공지', `${data.notices.length}건`],
            ['영수증', `${data.receipts.length}건`],
            ['청구', `${data.claims.length}건`],
            ['일정', `${data.events.length}건`],
            ['정산월', `${Object.keys(data.meetingSplits || {}).length}개`],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl bg-[#F7F8FA] px-4 py-3">
              <p className="text-[11px] font-bold text-muted">{label}</p>
              <p className="mt-0.5 text-[18px] font-extrabold">{value}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={exportJson} className="btn-soft px-3.5 py-2.5 text-[12px]"><Icon name="download" size={16} /> 전체 JSON 백업</button>
          <button type="button" onClick={() => void reanalyze()} disabled={busy} className="btn-soft px-3.5 py-2.5 text-[12px]"><Icon name="auto_fix_high" size={16} /> 영수증 요약 재계산</button>
        </div>
      </section>

      <section className="card p-4 sm:p-5">
        <h3 className="section-title">운영 메모</h3>
        <ul className="mt-3 space-y-2 text-[12px] font-medium leading-relaxed text-sub">
          <li className="flex gap-2"><Icon name="check_circle" size={16} className="mt-0.5 shrink-0 text-positive" /> 서명 세션 쿠키 · HttpOnly · SameSite=Lax</li>
          <li className="flex gap-2"><Icon name="check_circle" size={16} className="mt-0.5 shrink-0 text-positive" /> 모든 쓰기 API 관리자 세션 검증 + Origin 검사</li>
          <li className="flex gap-2"><Icon name="check_circle" size={16} className="mt-0.5 shrink-0 text-positive" /> 우리은행 웹훅 HMAC 서명·타임스탬프 검증</li>
          <li className="flex gap-2"><Icon name="check_circle" size={16} className="mt-0.5 shrink-0 text-positive" /> 공개 번들에 비밀번호·우회 파라미터 없음</li>
        </ul>
        <p className="mt-3 rounded-xl bg-[#F7FAFF] px-3 py-2.5 text-[11px] font-medium leading-relaxed text-[#1B64DA]">
          마지막 확인 {formatDotDate(new Date().toISOString().slice(0, 10))} · 스테이징
        </p>
      </section>
    </div>
  );
}
