import React, { useState } from 'react';
import type { BootstrapData, TabId } from '../lib/types';
import { Badge, Icon, Modal } from './ui';

export default function AllMenu({
  data,
  isAdmin,
  navigate,
  onOpenChat,
  onLogout,
}: {
  data: BootstrapData;
  isAdmin: boolean;
  navigate: (tab: TabId) => void;
  onOpenChat: () => void;
  onLogout: () => void;
}) {
  const [guide, setGuide] = useState(false);
  const [install, setInstall] = useState(false);

  const items: { group: string; rows: { title: string; desc: string; icon: string; tone: string; onClick: () => void }[] }[] = [
    {
      group: '모임 · 커뮤니티',
      rows: [
        { title: '공지 · 영수증 허브', desc: '모임 공지와 영수증 청구', icon: 'campaign', tone: 'bg-[#FFF6E5] text-[#B26B00]', onClick: () => navigate('community') },
        { title: '일정 · 이벤트 달력', desc: '정규모임 일정과 기념일', icon: 'calendar_month', tone: 'bg-[#F1EBFF] text-[#7A3DE0]', onClick: () => navigate('calendar') },
        { title: 'AI 비서 봉구', desc: '장부·일정에 대해 물어보기', icon: 'smart_toy', tone: 'bg-[#191F28] text-[#FFE500]', onClick: onOpenChat },
      ],
    },
    {
      group: '정산 · 금융',
      rows: [
        { title: '모임 정산', desc: '갹출 내역 · 납부 현황', icon: 'calculate', tone: 'bg-[#E8F3FF] text-[#1B64DA]', onClick: () => navigate('settlement') },
        { title: '월별 지출 정산', desc: '월별 모임 지출 리포트', icon: 'insights', tone: 'bg-[#E8F7F9] text-[#0C7C8A]', onClick: () => navigate('stats') },
        { title: '입출금 장부', desc: '전체 거래내역 검색·CSV', icon: 'account_balance_wallet', tone: 'bg-[#EBF7EF] text-[#0E9F5B]', onClick: () => navigate('ledger') },
      ],
    },
    {
      group: '이용 안내',
      rows: [
        { title: '사이좋계 사용 가이드', desc: '장부 · AI 비서 사용법', icon: 'menu_book', tone: 'bg-[#F2F4F6] text-sub', onClick: () => setGuide(true) },
        { title: '앱으로 설치하기', desc: '홈 화면에 추가해 앱처럼 사용', icon: 'install_mobile', tone: 'bg-[#E8F3FF] text-[#1B64DA]', onClick: () => setInstall(true) },
      ],
    },
  ];

  if (isAdmin) {
    items.push({
      group: '관리자 전용',
      rows: [
        { title: '관리자 콘솔', desc: '엑셀 장부 업로드 · 데이터 관리', icon: 'admin_panel_settings', tone: 'bg-[#F2F4F6] text-sub', onClick: () => navigate('admin') },
      ],
    });
  }

  return (
    <div className="space-y-4">
      <section className="rounded-panel bg-gradient-to-br from-[#0B2A4A] via-[#10406A] to-[#0B2A4A] px-5 py-6 text-white sm:px-7">
        <Badge tone="blue" className="bg-white/10 text-[#9CC8FF]">전체 서비스</Badge>
        <h2 className="mt-3 text-[24px] font-extrabold tracking-tight">사이좋계 전체 메뉴</h2>
        <p className="mt-1 text-[13px] font-medium text-white/60">모임 금융 · 정산 · 공지 기능을 한눈에 확인하세요.</p>
      </section>

      {items.map((group) => (
        <section key={group.group} className="card overflow-hidden">
          <p className="border-b border-[#F2F4F6] px-5 py-2.5 text-[11px] font-black tracking-widest text-muted">{group.group}</p>
          <div className="divide-y divide-[#F5F6F8]">
            {group.rows.map((row) => (
              <button key={row.title} type="button" onClick={row.onClick} className="flex w-full items-center gap-3.5 px-5 py-3.5 text-left transition hover:bg-[#F8FAFC]">
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${row.tone}`}>
                  <Icon name={row.icon} size={21} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-extrabold">{row.title}</span>
                  <span className="mt-0.5 block truncate text-[11px] font-medium text-muted">{row.desc}</span>
                </span>
                <Icon name="chevron_right" size={19} className="text-[#C9CFD6]" />
              </button>
            ))}
          </div>
        </section>
      ))}

      <section className="card p-5">
        <p className="text-[11px] font-black tracking-widest text-muted">계정 · 인증</p>
        <div className="mt-3 flex items-center justify-between gap-3">
          <div>
            <p className="text-[14px] font-extrabold">{data.session.memberName} {isAdmin && <span className="text-[11px] font-bold text-[#1B64DA]">(마스터)</span>}</p>
            <p className="mt-0.5 text-[11px] font-semibold text-muted">
              {data.session.kakaoId ? '카카오 계정 연동' : '관리자 비밀번호 세션'} · 서버 서명 세션
            </p>
          </div>
          <button type="button" onClick={onLogout} className="btn-soft px-3.5 py-2 text-[12px]">
            <Icon name="logout" size={16} /> 로그아웃
          </button>
        </div>
      </section>

      <p className="pb-2 text-center text-[11px] font-medium text-muted">사이좋계 · 스테이징 검증본 · © 2026 CODE BEYOND</p>

      <Modal open={guide} onClose={() => setGuide(false)} title="사이좋계 사용 가이드" subtitle="장부 · 정산 · 공지 사용법" width="max-w-xl">
        <div className="space-y-3 text-[13px] leading-relaxed text-sub">
          {[
            { icon: 'upload_file', title: '장부 올리기', body: '관리자 콘솔에서 은행 입출금 표를 붙여넣거나 엑셀 파일을 올리면 거래가 자동 정리됩니다. 중복 거래는 자동으로 걸러집니다.' },
            { icon: 'calculate', title: '모임 정산', body: '모임 정산 메뉴에서 1인 분담금과 회원별 납부·미납·불참을 지정하면 홈과 통계에 바로 반영됩니다.' },
            { icon: 'receipt_long', title: '영수증 · 청구', body: '영수증 사진을 올리면 지출 근거로 남고, 회원은 영수증에서 바로 청구를 만들 수 있습니다.' },
            { icon: 'campaign', title: '공지 · 투표', body: '일반 공지와 모임 일정 공지를 등록하고, 투표로 장소·일정을 정한 뒤 결과를 공지로 남길 수 있습니다.' },
            { icon: 'smart_toy', title: 'AI 비서 봉구', body: '잔액·미납·이번 달 지출 같은 장부 질문에 답합니다. AI 키가 설정되면 자유 대화도 가능합니다.' },
          ].map((row) => (
            <div key={row.title} className="flex gap-3 rounded-2xl bg-[#F7F8FA] px-4 py-3">
              <Icon name={row.icon} size={20} className="mt-0.5 shrink-0 text-[#1B64DA]" />
              <div>
                <p className="text-[13px] font-extrabold text-ink">{row.title}</p>
                <p className="mt-0.5 break-keep text-[12px]">{row.body}</p>
              </div>
            </div>
          ))}
        </div>
      </Modal>

      <Modal open={install} onClose={() => setInstall(false)} title="앱으로 설치하기" subtitle="홈 화면에 추가하면 앱처럼 열립니다" width="max-w-md">
        <ol className="space-y-2.5 text-[13px] leading-relaxed text-sub">
          {['휴대폰 브라우저(크롬·사파리)에서 이 주소를 엽니다.', '브라우저 메뉴에서 “홈 화면에 추가”를 선택합니다.', '홈 화면의 사이좋계 아이콘을 누르면 앱처럼 실행됩니다.'].map((step, index) => (
            <li key={index} className="flex gap-3 rounded-2xl bg-[#F7F8FA] px-4 py-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1B64DA] text-[11px] font-black text-white">{index + 1}</span>
              <span className="font-medium">{step}</span>
            </li>
          ))}
        </ol>
      </Modal>
    </div>
  );
}
