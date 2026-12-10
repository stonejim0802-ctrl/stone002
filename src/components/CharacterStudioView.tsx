import { useState } from 'react';
import { Globe, HardDrive, Lock, Pencil, Plus, Trash2 } from 'lucide-react';
import type { CharacterProfile, CharacterVisibility } from '../types/character';
import type { StorageMode } from '../lib/localStorageService';
import { CharacterPortrait } from './CharacterPortrait';
import { useAuth } from '../contexts/AuthContext';

interface CharacterStudioViewProps {
  customCharacters: CharacterProfile[];
  storageMode: StorageMode;
  loading: boolean;
  onCreateNew: () => void;
  onEditCharacter: (character: CharacterProfile) => void;
  onDeleteCharacter: (characterId: string) => Promise<void>;
  onToggleVisibility: (
    characterId: string,
    nextVisibility: CharacterVisibility
  ) => Promise<void>;
  onStartChat: (character: CharacterProfile) => void;
  onOpenIntro: () => void;
}

export function CharacterStudioView({
  customCharacters,
  storageMode,
  loading,
  onCreateNew,
  onEditCharacter,
  onDeleteCharacter,
  onToggleVisibility,
  onStartChat,
  onOpenIntro,
}: CharacterStudioViewProps) {
  const { user, signInWithGoogle } = useAuth();
  const isLocalOnly = storageMode === 'local';
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  async function handleConfirmDelete(id: string) {
    setDeletingId(id);
    try {
      await onDeleteCharacter(id);
    } finally {
      setDeletingId(null);
      setConfirmDeleteId(null);
    }
  }

  async function handleToggle(char: CharacterProfile) {
    const nextVis: CharacterVisibility =
      char.visibility === 'private' ? 'public' : 'private';
    setTogglingId(char.id);
    try {
      await onToggleVisibility(char.id, nextVis);
    } finally {
      setTogglingId(null);
    }
  }

  return (
    <main className="max-w-[1280px] mx-auto px-5 sm:px-8 py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-8 border-b border-white/[0.07]">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#F4F5F7]">
            我的創作
          </h1>
          <p className="text-sm text-[#8F96A3] mt-1.5">
            {isLocalOnly
              ? '目前已啟用「本機儲存模式」，你建立的原創角色僅保留在此裝置中，絕不上傳 Google 帳號。'
              : '管理你親手設計的原創 AI 角色，可隨時切換「公開共享」或「私人擁有」。'}
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#E5A93C] text-[#0B0C0E] rounded-lg hover:bg-[#F0BA52] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>新增角色</span>
        </button>
      </div>

      {!isLocalOnly && !user ? (
        <div className="bg-[#131519] border border-white/[0.08] rounded-2xl p-10 text-center">
          <h2 className="text-lg font-semibold text-[#F4F5F7] mb-2">
            登入或開啟本機儲存以建立專屬角色庫
          </h2>
          <p className="text-sm text-[#8F96A3] max-w-md mx-auto mb-6 leading-relaxed">
            可登入 Google 帳號雲端同步並公開分享角色，或直接開啟「本機儲存」把所有原創角色與本地立繪僅保存在目前裝置中。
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
          正在載入你的原創角色...
        </div>
      ) : customCharacters.length === 0 ? (
        <div className="bg-[#131519] border border-white/[0.08] rounded-2xl p-12 text-center">
          <h2 className="text-lg font-semibold text-[#F4F5F7] mb-2">
            {isLocalOnly ? '本機尚未建立任何原創角色' : '你尚未建立任何原創角色'}
          </h2>
          <p className="text-sm text-[#8F96A3] mb-6">
            上傳本地圖片或輸入一段風格簡介，交由 AI 幫你一鍵創作出專屬角色。
          </p>
          <button
            type="button"
            onClick={onCreateNew}
            className="px-5 py-2.5 text-sm font-semibold bg-[#E5A93C] text-[#0B0C0E] rounded-lg hover:bg-[#F0BA52] transition-colors cursor-pointer"
          >
            立即創作角色
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {customCharacters.map((char) => {
            const isConfirming = confirmDeleteId === char.id;
            const isDeleting = deletingId === char.id;
            const isToggling = togglingId === char.id;
            const isPublic = !isLocalOnly && char.visibility !== 'private';

            return (
              <article
                key={char.id}
                className="bg-[#131519] border border-white/[0.08] rounded-2xl overflow-hidden flex flex-col"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden">
                  <CharacterPortrait
                    presetId={char.portraitPreset}
                    name={char.name}
                    customImageUrl={char.customPortraitUrl}
                    className="w-full h-full"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#131519] via-[#131519]/35 to-transparent pointer-events-none" />
                  <div className="absolute inset-x-0 bottom-0 p-5">
                    <div className="flex items-center gap-1.5 text-xs text-[#C6CBD4] mb-1">
                      <span>{char.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{char.title}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          isPublic
                            ? 'text-[#E5A93C] shrink-0'
                            : 'text-[#A0A6B1] shrink-0'
                        }
                      >
                        {isLocalOnly
                          ? '本機收藏'
                          : isPublic
                            ? '公開共享'
                            : '私人擁有'}
                      </span>
                    </div>
                    <h2 className="text-xl font-semibold text-[#F4F5F7]">
                      {char.name}
                    </h2>
                  </div>
                </div>

                <div className="p-5 pt-3 flex-1 flex flex-col justify-between gap-5">
                  <p className="text-sm text-[#A0A6B1] leading-relaxed line-clamp-3">
                    {char.tagline}
                  </p>

                  {isConfirming ? (
                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/[0.07]">
                      <span className="text-xs text-[#A0A6B1]">確定刪除此角色？</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => void handleConfirmDelete(char.id)}
                          className="px-3 py-1.5 text-xs font-semibold bg-rose-600 text-white rounded-lg hover:bg-rose-500 cursor-pointer"
                        >
                          {isDeleting ? '刪除中...' : '確認刪除'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-3 py-1.5 text-xs text-[#A0A6B1] border border-white/10 rounded-lg cursor-pointer"
                        >
                          取消
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/[0.07]">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onStartChat(char)}
                          className="px-4 py-2 text-xs font-semibold bg-[#E5A93C] text-[#0B0C0E] rounded-lg hover:bg-[#F0BA52] transition-colors whitespace-nowrap cursor-pointer"
                        >
                          開始對話
                        </button>
                        {!isLocalOnly && (
                          <button
                            type="button"
                            disabled={isToggling}
                            onClick={() => void handleToggle(char)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#D1D5DB] hover:text-[#F4F5F7] border border-white/10 hover:border-white/25 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                          >
                            {isPublic ? (
                              <>
                                <Lock className="w-3.5 h-3.5" />
                                <span>{isToggling ? '切換中...' : '轉為私人'}</span>
                              </>
                            ) : (
                              <>
                                <Globe className="w-3.5 h-3.5 text-[#E5A93C]" />
                                <span>{isToggling ? '切換中...' : '設為公開'}</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEditCharacter(char)}
                          aria-label={`編輯 ${char.name}`}
                          className="p-2 text-[#A0A6B1] hover:text-[#F4F5F7] border border-white/10 rounded-lg transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(char.id)}
                          aria-label={`刪除 ${char.name}`}
                          className="p-2 text-[#A0A6B1] hover:text-rose-400 border border-white/10 hover:border-rose-400/30 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
