import { Transaction } from '../types';

// 전체 회원 목록 (8명)
export const MEMBERS_LIST = [
  "김봉철", "김봉정", "배정길", "이해경", "황상호",
  "곽상태", "이한욱", "기타(부인)"
];

// 별명 매핑 (이름 → 별명)
export const NICKNAME_MAP: Record<string, string> = {
  '김봉철': '처리',
  '김봉정': '정장',
  '배정길': '배사장',
  '이해경': '루매루매',
  '황상호': '말이네말',
  '곽상태': '상태',
  '이한욱': '하누기'
};

// 별명 목록 (AI 프롬프트용)
export const NICKNAMES = Object.values(NICKNAME_MAP).join(', ');
