import React, { useState, useEffect } from 'react';
import { ChatMessage } from '../types';
import { getAllChatHistoriesFromServer } from '../services/chatStorage';

interface AdminChatLogsProps {
  show: boolean;
  onClose: () => void;
  isAdmin: boolean;
  adminPassword?: string | null;
}

export default function AdminChatLogs({ show, onClose, isAdmin, adminPassword }: AdminChatLogsProps) {
  const [allChats, setAllChats] = useState<Record<string, ChatMessage[]>>({});
  const [selectedUser, setSelectedUser] = useState<string>('');
  const [error, setError] = useState<string>('');

  useEffect(() => {
    const fetchAllChats = async () => {
      if (show && isAdmin) {
        try {
          const histories = await getAllChatHistoriesFromServer(adminPassword);
          setAllChats(histories);
          setError('');
        } catch (e) {
          setError('채팅 내역을 불러오는 중 오류가 발생했습니다.');
          console.error(e);
        }
      }
    };
    fetchAllChats();
  }, [show, isAdmin]);

  if (!show || !isAdmin) return null;

  const users = Object.keys(allChats);

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-4xl h-[80vh] bg-white rounded-3xl shadow-2xl flex flex-col animate-scale-in overflow-hidden">
        {/* Header */}
        <div className="h-14 bg-gray-900 text-white flex items-center justify-between px-6 shrink-0">
          <div className="flex items-center gap-2">
            <span className="material-icons-round">visibility</span>
            <h2 className="font-bold">전체 회원 채팅 내역</h2>
          </div>
          <button onClick={onClose} className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 transition-all">
            <span className="material-icons-round">close</span>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-hidden">
          {error && (
            <div className="p-6 bg-red-50 text-red-700 text-center">
              <span className="material-icons-round align-middle">error</span>
              {error}
            </div>
          )}

          {!error && users.length === 0 && (
            <div className="p-12 text-center text-gray-500">
              <span className="material-icons-round text-5xl mb-4">chat_bubble_outline</span>
              <p>채팅 내역이 없습니다.</p>
            </div>
          )}

          {!error && users.length > 0 && (
            <div className="flex h-full">
              {/* User List Sidebar */}
              <div className="w-64 bg-gray-50 border-r border-gray-200 overflow-y-auto shrink-0">
                <div className="p-4 border-b border-gray-200">
                  <h3 className="font-bold text-gray-700 text-sm">회원 목록</h3>
                </div>
                {users.map(user => (
                  <button
                    key={user}
                    onClick={() => setSelectedUser(user)}
                    className={`w-full text-left px-4 py-3 hover:bg-gray-100 transition-all border-b border-gray-100 ${selectedUser === user ? 'bg-blue-100 text-blue-900 font-bold' : 'text-gray-700'
                      }`}
                  >
                    <div className="flex items-center justify-between">
                      <span>{user}</span>
                      <span className="text-xs bg-gray-200 px-2 py-1 rounded-full">
                        {allChats[user]?.length || 0}건
                      </span>
                    </div>
                  </button>
                ))}
              </div>

              {/* Chat History Display */}
              <div className="flex-1 overflow-y-auto p-6 bg-gray-50/50">
                {selectedUser && allChats[selectedUser] ? (
                  <div className="space-y-4">
                    <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 mb-6">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="material-icons-round text-blue-600">person</span>
                        <h3 className="font-bold text-blue-900">{selectedUser}의 채팅</h3>
                      </div>
                      <p className="text-sm text-gray-600">
                        총 {allChats[selectedUser].length}건의 대화 내용
                      </p>
                    </div>

                    {allChats[selectedUser].map(msg => (
                      <div
                        key={msg.id}
                        className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div className={`max-w-[80%] rounded-2xl px-4 py-3 shadow-sm ${msg.role === 'user'
                          ? 'bg-blue-600 text-white rounded-tr-none'
                          : 'bg-white text-gray-800 rounded-tl-none border border-gray-100'
                          }`}
                        >
                          <div className="text-xs text-gray-400 mb-2">{msg.timestamp}</div>
                          <div className="text-sm whitespace-pre-wrap">{msg.content}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="h-full flex items-center justify-center text-gray-500">
                    <div className="text-center">
                      <span className="material-icons-round text-5xl mb-4">touch_app</span>
                      <p className="text-lg font-bold mb-2">회원을 선택해주세요</p>
                      <p className="text-sm">왼쪽 목록에서 회원을 클릭하면 채팅 내용을 볼 수 있습니다.</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="h-16 bg-white border-t border-gray-200 flex items-center justify-between px-6 shrink-0">
          <div className="text-sm text-gray-500">
            총 {users.length}명 회원의 채팅 내역
          </div>
          <button onClick={onClose} className="px-6 py-3 bg-gray-900 text-white rounded-xl hover:bg-gray-800 transition-all font-bold">
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}
