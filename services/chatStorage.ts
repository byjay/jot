import { ChatMessage } from '../types';

// 채팅 저장소 키 생성 (사용자별 - 로컬 백업용)
export function getChatStorageKey(userName: string): string {
  return `chatHistory_${userName}`;
}

// 채팅 내용 로드 (서버 D1에서 가져오기)
export async function loadChatHistory(userName: string): Promise<ChatMessage[]> {
  try {
    const res = await fetch(`/api/chat_history?user=${encodeURIComponent(userName)}`);
    if (!res.ok) throw new Error("Failed to load chat history");
    const data = await res.json() as ChatMessage[];

    // 로컬에도 백업 저장
    localStorage.setItem(getChatStorageKey(userName), JSON.stringify(data));
    return data;
  } catch (e) {
    console.error("Chat load error:", e);
    const saved = localStorage.getItem(getChatStorageKey(userName));
    return saved ? JSON.parse(saved) : [];
  }
}

// 채팅 내용 저장 (서버는 이미 api/chat에서 저장 중이므로 로컬 백업만 수행하거나 필요시 호출)
export function saveChatHistory(userName: string, messages: ChatMessage[]): void {
  const key = getChatStorageKey(userName);
  localStorage.setItem(key, JSON.stringify(messages));
  // 서버 저장은 api/chat 호출 시 waitUntil(db.run)으로 이미 처리됨
}

// 채팅 내용 삭제 (서버 DB에서도 삭제)
export async function clearChatHistory(userName: string): Promise<void> {
  try {
    const key = getChatStorageKey(userName);
    localStorage.removeItem(key);

    await fetch(`/api/chat_history?user=${encodeURIComponent(userName)}`, {
      method: 'DELETE'
    });
  } catch (e) {
    console.error("Chat clear error:", e);
  }
}

// 관리자용 전체 채팅 목록 조회 (서버 D1에서 가져오기)
export async function getAllChatHistoriesFromServer(adminPassword?: string | null): Promise<Record<string, ChatMessage[]>> {
  try {
    const res = await fetch(`/api/chat_history?admin=true`, {
      headers: {
        'Authorization': adminPassword || ''
      }
    });
    if (!res.ok) throw new Error("Failed to fetch all chat histories");
    const results = await res.json() as any;

    // results가 { success: true, data: [...] } 형태인 경우 대응 (successResponse 사용 시)
    const data = results.data || results;

    // 결과를 { userName: ChatMessage[] } 형식으로 변환
    const histories: Record<string, ChatMessage[]> = {};
    (data as any[]).forEach((msg: any) => {
      if (!histories[msg.user]) {
        histories[msg.user] = [];
      }
      histories[msg.user].push({
        id: msg.id,
        role: msg.role as 'user' | 'assistant',
        content: msg.content,
        timestamp: new Date(msg.timestamp).toLocaleString()
      });
    });

    return histories;
  } catch (e) {
    console.error("Admin chat fetch error:", e);
    return {};
  }
}
