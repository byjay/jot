import { ChatMessage, ReceiptMemory } from '../types';

export function getChatStorageKey(userName: string): string {
  return `chatHistory_${userName}`;
}

export function getReceiptMemoryStorageKey(userName: string): string {
  return `receiptMemory_${userName}`;
}

export async function loadChatHistory(userName: string): Promise<ChatMessage[]> {
  const saved = localStorage.getItem(getChatStorageKey(userName));
  return saved ? JSON.parse(saved) as ChatMessage[] : [];
}

export function saveChatHistory(userName: string, messages: ChatMessage[]): void {
  localStorage.setItem(getChatStorageKey(userName), JSON.stringify(messages));
}

export async function clearChatHistory(userName: string): Promise<void> {
  localStorage.removeItem(getChatStorageKey(userName));
}

export function loadReceiptMemories(userName: string): ReceiptMemory[] {
  try {
    const saved = localStorage.getItem(getReceiptMemoryStorageKey(userName));
    return saved ? JSON.parse(saved) as ReceiptMemory[] : [];
  } catch (error) {
    console.error('Receipt memory load error:', error);
    return [];
  }
}

export function saveReceiptMemories(userName: string, memories: ReceiptMemory[]): void {
  localStorage.setItem(getReceiptMemoryStorageKey(userName), JSON.stringify(memories));
}

export async function getAllChatHistoriesFromServer(adminPassword?: string | null): Promise<Record<string, ChatMessage[]>> {
  try {
    const res = await fetch('/api/logs', {
      headers: {
        Authorization: adminPassword || ''
      }
    });

    if (!res.ok) {
      throw new Error('Failed to fetch all chat histories');
    }

    const results = await res.json() as any;
    const data = Array.isArray(results?.chat) ? results.chat : [];
    const histories: Record<string, ChatMessage[]> = {};

    (data as any[]).forEach((message: any) => {
      if (!histories[message.user]) {
        histories[message.user] = [];
      }

      histories[message.user].push({
        id: message.id,
        role: message.role as 'user' | 'assistant',
        content: message.content,
        timestamp: new Date(message.timestamp).toLocaleString()
      });
    });

    return histories;
  } catch (error) {
    console.error('Admin chat fetch error:', error);
    return {};
  }
}
