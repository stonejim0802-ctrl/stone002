import { useState } from 'react';
import { HardDrive, Lock, MessageSquare, ShieldCheck, Trash2 } from 'lucide-react';
import type { ConversationSummary } from '../types/character';
import type { StorageMode } from '../lib/localStorageService';
import { CharacterPortrait } from './CharacterPortrait';
import { useAuth } from '../contexts/AuthContext';

interface RecentChatsViewProps {
  conversations: ConversationSummary[];
  portraitUrlMap: Record<string, string>;
  storageMode: StorageMode;
  loading: boolean;
  onResumeConversation: (conversation: ConversationSummary) => void;
  onDeleteConversation: (conversationId: string) => Promise<void>;
  onExplore: () => void;
  onOpenEncryption: () => void;
  onOpenIntro: () => void;
}

function formatRelativeTime(ms: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return '剛剛';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} 分鐘前`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} 小時前`;
  const date = new Date(ms);
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

export function RecentChatsView({
  conversations,
  portraitUrlMap,
  storageMode,
  loading,
  onResumeConversation,
  onDeleteConversation,
  onExplore,
  onOpenEncryption,
  onOpenIntro,
}: RecentChatsViewProps) {
  const { user, encryptionVault, chatCryptoKey, signInWithGoogle } = useAuth();
  const isLocalOnly = storageMode === 'local';
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function handleConfirmDelete(id: string) {
    setDeletingId(id);
    try {
      await onDeleteConversation(id);
    } finally {
      setDeletingId(null);
      setConfirmDeleteId(null);
    }
  }

  return (
    <main className="max-w-[1040px] mx-auto px-5 sm:px-8 py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-8 border-b border-white/[0.07]">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#F4F5F7]">
            近期對話
          </h1>
          <p className="text-sm text-[#8F96A3] mt-1.5">
            {isLocalOnly
              ? '目前已開啟「僅儲存於本機裝置」，以下對話紀錄只保留在此裝置瀏覽器中，絕不上傳 Google 帳號。'
              : '延續你與各位角色的未完章節，所有登入後的雲端對話皆經 AES-256-GCM 端對端加密保護。'}
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          {isLocalOnly ? (
            <button
              type="button"
              onClick={onOpenIntro}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#E5A93C] border border-[#E5A93C]/35 hover:bg-[#E5A93C]/10 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <HardDrive className="w-3.5 h-3.5" />
              <span>管理本機儲存</span>
            </button>
          ) : (
            user && (
              <button
                type="button"
                onClick={onOpenEncryption}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#D1D5DB] hover:text-[#F4F5F7] border border-white/12 hover:border-[#E5A93C]/60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {chatCryptoKey ? (
                  <ShieldCheck className="w-3.5 h-3.5 text-[#E5A93C]" />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-[#E5A93C]" />
                )}
                <span>
                  {!encryptionVault
                    ? '設定加密金鑰'
                    : chatCryptoKey
                      ? '管理加密金鑰'
                      : '解鎖加密紀錄'}
                </span>
              </button>
            )
          )}
          <button
            type="button"
            onClick={onExplore}
            className="px-4 py-2 text-xs font-medium text-[#D1D5DB] hover:text-[#F4F5F7] border border-white/12 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            探索更多角色
          </button>
        </div>
      </div>

      {!isLocalOnly && user && !chatCryptoKey && (
        <div className="mb-6 px-5 py-4 rounded-xl bg-[#131519] border border-[#E5A93C]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="text-xs text-[#A0A6B1] leading-relaxed">
            <span className="text-[#E5A93C] font-semibold">
              {encryptionVault ? '加密金鑰目前處於鎖定狀態' : '尚未設定私人聊天加密金鑰'}
            </span>
            <span aria-hidden="true" className="mx-2">·</span>
            <span>
              {encryptionVault
                ? '輸入您的私人加密口令即可立即在裝置端解密所有對話內容與預覽。'
                : '設定您的私人加密口令後，之後的每則聊天紀錄都會以無法破解的 AES-256-GCM 加密儲存。'}
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenEncryption}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#E5A93C] text-[#0B0C0E] hover:bg-[#F0BA52] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>{encryptionVault ? '立即解鎖' : '立即設定'}</span>
          </button>
        </div>
      )}

      {!isLocalOnly && !user ? (
        <div className="bg-[#131519] border border-white/[0.08] rounded-2xl p-10 text-center">
          <MessageSquare className="w-8 h-8 text-[#E5A93C] mx-auto mb-4" />
          <h2 className="text-lg font-semibold text-[#F4F5F7] mb-2">
            選擇儲存方式以保存對話紀錄
          </h2>
          <p className="text-sm text-[#8F96A3] max-w-md mx-auto mb-6 leading-relaxed">
            你可以登入 Google 帳號啟用 AES-256-GCM 雲端加密同步，或者開啟「僅儲存於本機裝置」直接在目前裝置保存紀錄、不上傳任何帳號。
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="px-5 py-2.5 text-sm font-semibold bg-[#E5A93C] text-[#0B0C0E] rounded-lg hover:bg-[#F0BA52] transition-colors cursor-pointer"
            >
              使用 Google 登入
            </button>
            <button
              type="button"
              onClick={onOpenIntro}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium text-[#F4F5F7] border border-white/15 hover:border-[#E5A93C]/60 rounded-lg transition-colors cursor-pointer"
            >
              <HardDrive className="w-4 h-4 text-[#E5A93C]" />
              <span>開啟本機儲存</span>
            </button>
          </div>
        </div>
      ) : loading ? (
        <div className="py-16 text-center text-sm text-[#8F96A3]">
          正在讀取對話紀錄...
        </div>
      ) : conversations.length === 0 ? (
        <div className="bg-[#131519] border border-white/[0.08] rounded-2xl p-12 text-center">
          <h2 className="text-lg font-semibold text-[#F4F5F7] mb-2">
            {isLocalOnly ? '本機尚未保存任何對話' : '目前還沒有儲存的對話'}
          </h2>
          <p className="text-sm text-[#8F96A3] mb-6">
            挑選一位感興趣的角色說聲你好，開啟你的第一段故事吧。
          </p>
          <button
            type="button"
            onClick={onExplore}
            className="px-5 py-2.5 text-sm font-semibold bg-[#E5A93C] text-[#0B0C0E] rounded-lg hover:bg-[#F0BA52] transition-colors cursor-pointer"
          >
            前往探索角色
          </button>
        </div>
      ) : (
        <div className="divide-y divide-white/[0.07] border border-white/[0.08] rounded-2xl bg-[#131519] overflow-hidden">
          {conversations.map((conv) => {
            const isConfirming = confirmDeleteId === conv.id;
            const isDeleting = deletingId === conv.id;
            return (
              <div
                key={conv.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 hover:bg-white/[0.02] transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onResumeConversation(conv)}
                  className="flex items-center gap-4 text-left flex-1 min-w-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C] rounded-lg"
                >
                  <div className="w-14 h-16 rounded-xl overflow-hidden border border-white/10 shrink-0">
                    <CharacterPortrait
                      presetId={conv.portraitPreset}
                      name={conv.characterName}
                      customImageUrl={portraitUrlMap[conv.characterId]}
                      className="w-full h-full"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs text-[#8F96A3] mb-1">
                      <span className="text-base font-semibold text-[#F4F5F7]">
                        {conv.characterName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{conv.characterTitle}</span>
                    </div>
                    <p className="text-sm text-[#A0A6B1] truncate mb-1.5">
                      {conv.lastMessagePreview || '尚未開始對話'}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-[#6E7582] tabular-nums">
                      <span>{conv.sceneMood}</span>
                      <span aria-hidden="true">·</span>
                      <span>{conv.messageCount} 則訊息</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatRelativeTime(conv.updatedAtMs)}</span>
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {isConfirming ? (
                    <>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => void handleConfirmDelete(conv.id)}
                        className="px-3 py-1.5 text-xs font-semibold bg-rose-600 text-white rounded-lg hover:bg-rose-500 disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        {isDeleting ? '刪除中...' : '確認刪除'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-3 py-1.5 text-xs text-[#A0A6B1] hover:text-[#F4F5F7] border border-white/10 rounded-lg cursor-pointer"
                      >
                        取消
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onResumeConversation(conv)}
                        className="px-4 py-2 text-xs font-semibold bg-[#E5A93C] text-[#0B0C0E] rounded-lg hover:bg-[#F0BA52] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        繼續對話
                      </button>
                      <button
                        type="button"
                        aria-label={`刪除與${conv.characterName}的對話`}
                        onClick={() => setConfirmDeleteId(conv.id)}
                        className="p-2 text-[#8F96A3] hover:text-rose-400 border border-white/10 hover:border-rose-400/30 rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
