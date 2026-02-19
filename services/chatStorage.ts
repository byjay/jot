import { ChatMessage } from '../types';

// 채팅 저장소 키 생성 (사용자별)
export function getChatStorageKey(userName: string): string {
  return `chatHistory_${userName}`;
}

// 채팅 내용 로드 (사용자별)
export function loadChatHistory(userName: string): ChatMessage[] {
  const key = getChatStorageKey(userName);
  const saved = localStorage.getItem(key);
  return saved ? JSON.parse(saved) : [];
}

// 채팅 내용 저장 (사용자별)
export function saveChatHistory(userName: string, messages: ChatMessage[]): void {
  const key = getChatStorageKey(userName);
  localStorage.setItem(key, JSON.stringify(messages));
}

// 채팅 내용 삭제 (사용자별)
export function clearChatHistory(userName: string): void {
  const key = getChatStorageKey(userName);
  localStorage.removeItem(key);
}

// 관리자만 볼 수 있는 전체 채팅 목록 조회
export function getAllChatHistories(): Record<string, ChatMessage[]> {
  const histories: Record<string, ChatMessage[]> = {};

  // localStorage에서 모든 채팅 저장소 스캔
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith('chatHistory_')) {
      const userName = key.replace('chatHistory_', '');
      const saved = localStorage.getItem(key);
      if (saved) {
        histories[userName] = JSON.parse(saved);
      }
    }
  }

  return histories;
}

// 채팅 삭제 권한 확인 (관리자 여부)
export function canViewAllChats(isAdmin: boolean): boolean {
  return isAdmin;
}
