import React, { useEffect, useMemo, useState } from 'react';
import { api, ApiError } from '../lib/api';
import type { SessionInfo } from '../lib/types';
import { Icon, Logo } from './ui';

const ERROR_MESSAGES: Record<string, string> = {
  kakao_unconfigured: '카카오 로그인이 아직 설정되지 않았습니다. 관리자에게 문의해 주세요.',
  session_unconfigured: '세션 키가 설정되지 않아 로그인을 완료할 수 없습니다.',
  invalid_state: '로그인 요청이 만료되었습니다. 다시 시도해 주세요.',
  token_exchange_failed: '카카오 인증 토큰 교환에 실패했습니다. 잠시 후 다시 시도해 주세요.',
  user_fetch_failed: '카카오 회원 정보를 확인하지 못했습니다.',
  name_required: '카카오 실명 동의가 필요합니다. 카카오 계정에서 이름 제공에 동의해 주세요.',
  not_member: '사이좋계 정회원 명단에 없는 계정입니다.',
  callback_error: '카카오 로그인 처리 중 오류가 발생했습니다.',
};

export default function Login({ onSuccess }: { onSuccess: (session: SessionInfo) => void }) {
  const [mode, setMode] = useState<'member' | 'admin'>(() => (new URLSearchParams(window.location.search).get('auth') === 'link' ? 'member' : 'member'));
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [linkName, setLinkName] = useState('');
  const isLinking = new URLSearchParams(window.location.search).get('auth') === 'link';

  const queryError = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('auth') === 'error') {
      const code = params.get('code') || 'callback_error';
      return ERROR_MESSAGES[code] || '로그인 중 오류가 발생했습니다.';
    }
    return '';
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!params.has('auth') && !params.has('code')) return;
    if (params.get('auth') === 'link') return; // 연결 화면에서는 상태를 유지
    params.delete('auth');
    params.delete('code');
    params.delete('detail');
    const query = params.toString();
    window.history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
  }, []);

  const submitLink = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!linkName.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      const session = await api<SessionInfo>('/api/auth/link', { method: 'POST', body: { name: linkName.trim() } });
      onSuccess(session);
    } catch (err) {
      setError((err as ApiError).message || '실명 연결에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  };

  const startKakao = () => {
    setBusy(true);
    window.location.href = '/auth/kakao/login';
  };

  const submitAdmin = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!password.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      const session = await api<SessionInfo>('/api/auth/admin', { method: 'POST', body: { password: password.trim() } });
      onSuccess(session);
    } catch (err) {
      const apiError = err as ApiError;
      setError(apiError.status === 429 ? '시도 횟수가 너무 많습니다. 잠시 후 다시 시도해 주세요.' : apiError.message || '로그인에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1B2B] text-white lg:grid lg:min-h-screen lg:grid-cols-[1.05fr_0.95fr]">
      {/* Brand panel */}
      <div className="gradient-hero relative hidden flex-col justify-between overflow-hidden p-12 lg:flex">
        <div className="flex items-center gap-3">
          <Logo size={44} />
          <div>
            <p className="text-[20px] font-extrabold tracking-tight">사이좋계</p>
            <p className="text-[12px] font-semibold text-white/60">우리은행 모임통장 장부</p>
          </div>
        </div>

        <div className="max-w-[480px]">
          <span className="chip bg-white/10 text-[#9CC8FF]">우리은행 · 모임금융 서비스</span>
          <h1 className="mt-5 text-[38px] font-extrabold leading-[1.22] tracking-tight">
            모임의 돈,
            <br />
            한 화면에서 투명하게.
          </h1>
          <p className="mt-4 break-keep text-[15px] font-medium leading-relaxed text-white/65">
            입출금 장부부터 회비 완납 현황, 1/N 정산, 영수증 청구와 공지까지 — 총무의 일을 절반으로 줄여 드립니다.
          </p>

          <div className="mt-9 grid gap-3">
            {[
              { icon: 'account_balance', title: '실시간 모임통장 조회', desc: '우리은행 입출금·잔액·회비 완납 현황' },
              { icon: 'calculate', title: '스마트 1/N 정산 리포트', desc: '모임별 지출과 자동 분담금 계산' },
              { icon: 'receipt_long', title: 'AI 영수증 청구 · 일정 공지', desc: '사진 한 장으로 영수증 정리와 공지까지' },
            ].map((item) => (
              <div key={item.title} className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3.5 backdrop-blur">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-[#9CC8FF]">
                  <Icon name={item.icon} size={24} />
                </span>
                <div>
                  <p className="text-[14px] font-bold">{item.title}</p>
                  <p className="text-[12px] font-medium text-white/55">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="text-[11px] font-medium text-white/35">© 2026 사이좋계 · CODE BEYOND</p>
      </div>

      {/* Login panel */}
      <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10 lg:bg-[#F7F8FA]">
        <div className="w-full max-w-[420px]">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <Logo size={40} />
            <div>
              <p className="text-[19px] font-extrabold tracking-tight text-ink">사이좋계</p>
              <p className="text-[11px] font-bold text-muted">우리은행 모임통장 장부</p>
            </div>
          </div>

          <div className="rounded-panel bg-white p-6 shadow-card ring-1 ring-black/[0.04] sm:p-8">
            <span className="chip bg-[#E8F3FF] text-[#1B64DA]">우리은행 · 모임금융 서비스</span>
            <h2 className="mt-4 text-[26px] font-extrabold leading-tight tracking-tight text-ink">사이좋계 모임통장</h2>
            <p className="mt-1.5 break-keep text-[13px] font-medium leading-relaxed text-sub">
              카카오 공식 계정 인증으로 안전하게 입장합니다. 정회원만 열람할 수 있습니다.
            </p>

            {(queryError || error) && (
              <div role="alert" className="mt-4 rounded-2xl bg-[#FFF0F2] px-4 py-3 text-[12px] font-bold leading-relaxed text-[#D62F3E]">
                {error || queryError}
              </div>
            )}

            {isLinking ? (
              <form onSubmit={submitLink} className="mt-6 space-y-3">
                <div className="rounded-2xl border border-[#3182F6]/30 bg-[#E8F3FF] px-4 py-3 text-center">
                  <p className="text-[12px] font-extrabold text-[#1B64DA]">카카오 인증 완료</p>
                  <p className="mt-0.5 text-[11px] font-semibold text-[#4E5968]">정회원 실명을 한 번만 연결하면 다음부터 자동 입장됩니다.</p>
                </div>
                <label className="block">
                  <span className="label">본인 실명</span>
                  <input value={linkName} onChange={(e) => setLinkName(e.target.value)} placeholder="예: 김봉정" autoFocus className="input text-center text-[16px]" />
                </label>
                <button type="submit" disabled={busy || !linkName.trim()} className="btn-primary w-full py-3.5">
                  {busy ? '확인 중…' : '실명 연결하고 입장하기'}
                </button>
                <p className="rounded-xl bg-[#F7F8FA] px-3 py-2.5 text-[11px] font-medium leading-relaxed text-muted">
                  카카오에서 확인된 실명과 같은 이름만 연결됩니다. 명부에 없으면 총무에게 회원 등록을 요청해 주세요.
                </p>
              </form>
            ) : mode === 'member' ? (
              <>
                <button
                  type="button"
                  onClick={startKakao}
                  disabled={busy}
                  className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-2xl bg-[#FEE500] py-4 text-[15px] font-extrabold text-[#191F28] shadow-[0_8px_24px_rgba(254,229,0,0.35)] transition hover:bg-[#F7DD00] active:scale-[0.99] disabled:opacity-60"
                >
                  <svg width="20" height="20" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                    <path
                      fill="#191F28"
                      d="M9 1.5C4.305 1.5 0.5 4.462 0.5 8.115c0 2.37 1.588 4.45 3.982 5.622l-1.01 3.702c-.09.33.285.595.573.404l4.4-2.927c.182.012.367.019.555.019 4.695 0 8.5-2.962 8.5-6.615S13.695 1.5 9 1.5z"
                    />
                  </svg>
                  {busy ? '카카오 연결 중…' : '카카오로 1초 로그인'}
                </button>
                <p className="mt-3 text-center text-[11px] font-medium leading-relaxed text-muted">
                  모임 정회원 보호를 위해 비인가자의 열람과 실명 노출을 차단합니다.
                </p>
                <div className="my-5 flex items-center gap-3">
                  <span className="h-px flex-1 bg-[#EEF0F2]" />
                  <span className="text-[11px] font-bold text-muted">또는</span>
                  <span className="h-px flex-1 bg-[#EEF0F2]" />
                </div>
                <button type="button" onClick={() => setMode('admin')} className="btn-soft w-full py-3 text-[13px]">
                  <Icon name="admin_panel_settings" size={18} />
                  총무(관리자) 비밀번호로 입장
                </button>
              </>
            ) : (
              <form onSubmit={submitAdmin} className="mt-6 space-y-3">
                <label className="block">
                  <span className="label">관리자 비밀번호</span>
                  <input
                    type="password"
                    inputMode="numeric"
                    autoComplete="current-password"
                    autoFocus
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="비밀번호를 입력해 주세요"
                    className="input text-center text-[18px] tracking-[0.35em]"
                  />
                </label>
                <button type="submit" disabled={busy || !password.trim()} className="btn-primary w-full py-3.5">
                  {busy ? '확인 중…' : '입장하기'}
                </button>
                <button type="button" onClick={() => { setMode('member'); setError(''); setPassword(''); }} className="btn-ghost w-full py-2 text-[12px]">
                  카카오 로그인으로 돌아가기
                </button>
                <p className="rounded-xl bg-[#F7F8FA] px-3 py-2.5 text-[11px] font-medium leading-relaxed text-muted">
                  비밀번호는 서버에서만 검증되며, 앱 화면(공개 스크립트)에는 저장되지 않습니다. 시도가 반복되면 잠시 차단됩니다.
                </p>
              </form>
            )}
          </div>

          <p className="mt-5 text-center text-[11px] font-medium leading-relaxed text-muted">
            스테이징 검증본입니다. 여기서의 변경은 운영 서버(jot.codeb.app)에 반영되지 않습니다.
          </p>
        </div>
      </div>
    </div>
  );
}
