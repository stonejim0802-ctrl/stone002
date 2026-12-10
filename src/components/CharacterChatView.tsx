import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  ArrowLeft,
  Cpu,
  HardDrive,
  Info,
  Lock,
  RefreshCw,
  RotateCcw,
  SendHorizontal,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  SCENE_MOODS,
  type CharacterProfile,
  type ChatMessageItem,
  type SceneMood,
} from '../types/character';
import type { StorageMode } from '../lib/localStorageService';
import type { FreeAiProgress } from '../lib/freeAiEngine';
import { CharacterPortrait } from './CharacterPortrait';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';

interface CharacterChatViewProps {
  character: CharacterProfile;
  conversationId: string | null;
  messages: ChatMessageItem[];
  sceneMood: SceneMood;
  storageMode: StorageMode;
  isLiteMode?: boolean;
  freeAiLabel: string;
  freeAiProgress: FreeAiProgress;
  onOpenAiEngine: () => void;
  onOpenHandbook?: () => void;
  loadingHistory: boolean;
  onBack: () => void;
  onSendMessage: (content: string) => Promise<boolean>;
  onChangeMood: (mood: SceneMood) => Promise<void>;
  onResetConversation: () => Promise<void>;
  onOpenEncryption: () => void;
  onOpenIntro: () => void;
  isStreaming: boolean;
  chatError: string | null;
  canRetryLast: boolean;
  onRetryLastMessage: () => void;
  suggestions: string[];
  loadingSuggestions: boolean;
  onRequestSuggestions: () => void;
}

/**
 * Safely renders character narration wrapped in single asterisks (*action*)
 * without using raw HTML injection.
 */
function FormattedMessageContent({ text }: { text: string }) {
  const segments = text.split(/(\*[^*\n]+\*)/g);
  return (
    <div className="space-y-1.5 leading-[1.75] whitespace-pre-wrap break-words">
      {segments.map((segment, idx) => {
        if (segment.startsWith('*') && segment.endsWith('*') && segment.length > 2) {
          return (
            <em
              key={idx}
              className="font-editorial italic text-[#D9B97A] not-italic-override mr-1"
            >
              {segment.slice(1, -1)}
            </em>
          );
        }
        return <span key={idx}>{segment}</span>;
      })}
    </div>
  );
}

export function CharacterChatView({
  character,
  conversationId,
  messages,
  sceneMood,
  storageMode,
  isLiteMode = false,
  freeAiLabel,
  freeAiProgress,
  onOpenAiEngine,
  onOpenHandbook,
  loadingHistory,
  onBack,
  onSendMessage,
  onChangeMood,
  onResetConversation,
  onOpenEncryption,
  onOpenIntro,
  isStreaming,
  chatError,
  canRetryLast,
  onRetryLastMessage,
  suggestions,
  loadingSuggestions,
  onRequestSuggestions,
}: CharacterChatViewProps) {
  const { user, encryptionVault, chatCryptoKey } = useAuth();
  const { t } = useLanguage();
  const isLocalOnly = !isLiteMode && storageMode === 'local';
  const [draft, setDraft] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [mobileInfoOpen, setMobileInfoOpen] = useState(false);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isStreaming, messages[messages.length - 1]?.content]);

  async function submitText(text: string) {
    const clean = text.trim();
    if (!clean || isStreaming) return;
    setConfirmReset(false);
    const accepted = await onSendMessage(clean);
    if (accepted) {
      setDraft('');
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    void submitText(draft);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void submitText(draft);
    }
  }

  const activeSuggestions =
    messages.length <= 1 && character.starterPrompts?.length
      ? character.starterPrompts
      : suggestions;

  return (
    <main className="max-w-[1360px] mx-auto px-4 sm:px-8 py-6">
      {/* Compact top action row */}
      <div className="flex items-center justify-between gap-4 mb-5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm text-[#A0A6B1] hover:text-[#F4F5F7] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C] rounded"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t.backToDiscover}</span>
        </button>

        <div className="flex items-center gap-2.5">
          {isLiteMode ? (
            <span className="text-xs text-[#8F96A3] whitespace-nowrap hidden sm:inline">
              簡易基礎模式 · C 級最輕量 CPU 模型
            </span>
          ) : (
            <>
              <button
                type="button"
                onClick={onOpenAiEngine}
                title="切換免費本機 AI 模型或 Ollama 軟體"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#E5A93C] bg-[#131519] border border-[#E5A93C]/35 hover:bg-[#E5A93C]/10 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Cpu className="w-3.5 h-3.5" />
                <span className="max-w-[140px] sm:max-w-[200px] truncate">{freeAiLabel}</span>
              </button>

              <button
                type="button"
                onClick={() => setMobileInfoOpen(true)}
                className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#D1D5DB] bg-[#131519] border border-white/10 rounded-lg cursor-pointer"
              >
                <Info className="w-3.5 h-3.5" />
                <span>角色設定</span>
              </button>
            </>
          )}

          {confirmReset ? (
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#A0A6B1] hidden sm:inline">
                確定清空目前對話？
              </span>
              <button
                type="button"
                disabled={isStreaming}
                onClick={() => {
                  setConfirmReset(false);
                  void onResetConversation();
                }}
                className="px-3 py-1.5 text-xs font-semibold bg-[#E5A93C] text-[#0B0C0E] rounded-lg hover:bg-[#F0BA52] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                確認重開
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-1.5 text-xs text-[#A0A6B1] hover:text-[#F4F5F7] border border-white/10 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                取消
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={isStreaming}
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#A0A6B1] hover:text-[#F4F5F7] border border-white/10 hover:border-white/20 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t.restartChat}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main studio (ultra-light single-column in Lite Mode, 2-column dossier in Full Mode) */}
      <div
        className={
          isLiteMode
            ? 'max-w-3xl mx-auto flex flex-col h-[calc(100vh-170px)] min-h-[540px]'
            : 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch h-[calc(100vh-170px)] min-h-[580px]'
        }
      >
        {/* Left Portrait & Character Dossier (Desktop Full Mode only) */}
        {!isLiteMode && (
          <aside className="hidden lg:flex lg:col-span-4 flex-col bg-[#131519] border border-white/[0.08] rounded-2xl overflow-hidden">
          <div className="relative h-[56%] min-h-[280px] w-full overflow-hidden shrink-0">
            <CharacterPortrait
              presetId={character.portraitPreset}
              name={character.name}
              customImageUrl={character.customPortraitUrl}
              priority
              className="w-full h-full"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#131519] via-[#131519]/35 to-transparent pointer-events-none" />
            <div className="absolute inset-x-0 bottom-0 p-5">
              <div className="flex items-center gap-1.5 text-xs text-[#C6CBD4] mb-1">
                <span>{character.category}</span>
                <span aria-hidden="true">·</span>
                <span>{character.title}</span>
              </div>
              <h1 className="text-2xl font-semibold text-[#F4F5F7] tracking-tight">
                {character.name}
              </h1>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            <div>
              <h2 className="text-xs font-medium text-[#8F96A3] mb-2">
                場景氛圍
              </h2>
              <div className="flex flex-wrap gap-1.5 p-1.5 bg-[#0B0C0E] rounded-xl border border-white/[0.06]">
                {SCENE_MOODS.map((mood) => {
                  const active = sceneMood === mood;
                  return (
                    <button
                      key={mood}
                      type="button"
                      disabled={isStreaming}
                      onClick={() => void onChangeMood(mood)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#E5A93C] text-[#0B0C0E] font-semibold'
                          : 'text-[#A0A6B1] hover:text-[#F4F5F7]'
                      }`}
                    >
                      {mood}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <h2 className="text-xs font-medium text-[#8F96A3] mb-1.5">
                角色性格
              </h2>
              <p className="text-xs text-[#D1D5DB] leading-relaxed">
                {character.personality}
              </p>
            </div>

            <div>
              <h2 className="text-xs font-medium text-[#8F96A3] mb-1.5">
                故事背景
              </h2>
              <p className="text-xs text-[#A0A6B1] leading-relaxed">
                {character.backstory}
              </p>
            </div>
          </div>
          </aside>
        )}

        {/* Right Dialogue Stream Pane */}
        <section
          className={`${
            isLiteMode ? 'flex-1' : 'lg:col-span-8'
          } flex flex-col bg-[#131519] border border-white/[0.08] rounded-2xl overflow-hidden`}
        >
          {/* Compact header inside chat pane */}
          <div className="px-5 py-3.5 border-b border-white/[0.07] flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-9 h-9 rounded-full overflow-hidden border border-white/10 shrink-0 ${
                  isLiteMode ? '' : 'lg:hidden'
                }`}
              >
                <CharacterPortrait
                  presetId={character.portraitPreset}
                  name={character.name}
                  customImageUrl={character.customPortraitUrl}
                  className="w-full h-full"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-[#F4F5F7] truncate">
                    {character.name}
                  </h2>
                  <span className="text-xs text-[#8F96A3]" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-xs text-[#A0A6B1] truncate">
                    {isLiteMode ? character.category : sceneMood}
                  </span>
                </div>
                <p className="text-xs text-[#7D8492] truncate">
                  {isLiteMode
                    ? '簡易基礎模式 · 對話不保存、不上傳雲端，採用最輕量本機 CPU 模型'
                    : isLocalOnly
                      ? '本機儲存模式 · 對話僅保留於此裝置，絕不上傳 Google 帳號'
                      : user && chatCryptoKey
                        ? conversationId
                          ? '已啟用 AES-256-GCM 端對端加密 · 雲端同步中'
                          : '已啟用 AES-256-GCM 端對端加密 · 傳送訊息後自動加密保存'
                        : user
                          ? encryptionVault
                            ? '對話內容已端對端加密 · 請解鎖私人金鑰以解密或保存新對話'
                            : '請先設定私人加密口令，確保登入後所有對話全程加密儲存'
                          : '不儲存試用模式 · 關閉網頁後對話不會保留'}
                </p>
              </div>
            </div>

            {isLiteMode ? (
              onOpenHandbook ? (
                <button
                  type="button"
                  onClick={onOpenHandbook}
                  className="px-3 py-1.5 text-xs font-medium text-[#E5A93C] hover:text-[#F0BA52] border border-[#E5A93C]/35 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  權限手冊／完整模式
                </button>
              ) : null
            ) : isLocalOnly ? (
              <button
                type="button"
                onClick={onOpenIntro}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#E5A93C] border border-[#E5A93C]/35 hover:bg-[#E5A93C]/10 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <HardDrive className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">僅存本機</span>
              </button>
            ) : !user ? (
              <button
                type="button"
                onClick={onOpenIntro}
                className="px-3 py-1.5 text-xs font-medium text-[#E5A93C] hover:text-[#F0BA52] border border-[#E5A93C]/35 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                開啟本機儲存／登入
              </button>
            ) : !chatCryptoKey ? (
              <button
                type="button"
                onClick={onOpenEncryption}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#E5A93C] text-[#0B0C0E] hover:bg-[#F0BA52] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{encryptionVault ? '解鎖加密對話' : '設定加密金鑰'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenEncryption}
                title="管理私人端對端加密金鑰"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#A0A6B1] hover:text-[#F4F5F7] border border-white/10 hover:border-white/20 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#E5A93C]" />
                <span className="hidden sm:inline">已加密</span>
              </button>
            )}
          </div>

          {/* Message List */}
          <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-6 space-y-6">
            {loadingHistory ? (
              <div className="py-12 text-center text-sm text-[#8F96A3]">
                正在載入對話紀錄...
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] sm:max-w-[78%] rounded-2xl px-5 py-3.5 text-[15px] ${
                        isUser
                          ? 'bg-[#E5A93C] text-[#0B0C0E] font-medium rounded-br-sm'
                          : 'bg-[#1A1D24] text-[#F4F5F7] border border-white/[0.06] rounded-bl-sm'
                      }`}
                    >
                      {!isUser && (
                        <div className="text-xs text-[#8F96A3] mb-1.5">
                          {character.name}
                        </div>
                      )}
                      {isUser ? (
                        <p className="whitespace-pre-wrap break-words leading-relaxed">
                          {msg.content}
                        </p>
                      ) : msg.content ? (
                        <FormattedMessageContent text={msg.content} />
                      ) : (
                        <span className="text-sm text-[#8F96A3]">
                          正在思索回應...
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {freeAiProgress.state === 'loading' && (
              <div className="p-4 rounded-xl bg-[#0B0C0E] border border-[#E5A93C]/35 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#F4D38B] font-medium truncate">
                    {freeAiProgress.text || '正在載入免費本機 AI 模型...'}
                  </span>
                  <span className="text-[#E5A93C] font-semibold tabular-nums shrink-0">
                    {freeAiProgress.progress}%
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full bg-[#E5A93C] transition-all duration-300"
                    style={{ width: `${Math.max(4, freeAiProgress.progress)}%` }}
                  />
                </div>
                <p className="text-[11px] text-[#7D8492]">
                  首次下載完成後會自動快取於瀏覽器，往後對話完全免費、不限次數且零 API 消耗。
                </p>
              </div>
            )}

            {chatError && (
              <div
                role="alert"
                className="p-4 rounded-xl bg-rose-950/50 border border-rose-500/30 text-sm text-rose-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <span className="leading-relaxed">{chatError}</span>
                <div className="flex items-center gap-2 shrink-0">
                  {!isLiteMode && (
                    <button
                      type="button"
                      onClick={onOpenAiEngine}
                      className="px-3 py-1.5 text-xs font-medium text-[#F4F5F7] bg-white/10 hover:bg-white/20 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      切換免費 AI 引擎
                    </button>
                  )}
                  {canRetryLast && !isStreaming && (
                    <button
                      type="button"
                      onClick={onRetryLastMessage}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[#E5A93C] text-[#0B0C0E] hover:bg-[#F0BA52] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{t.retryLastMessage}</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            <div ref={scrollEndRef} />
          </div>

          {/* Contextual Quick Reply Suggestions (AI follow-up generation disabled in Lite Mode to keep compute minimal) */}
          {!isStreaming && (!isLiteMode || (messages.length <= 1 && activeSuggestions.length > 0)) && (
            <div className="px-5 sm:px-7 pb-3 flex items-center gap-2 overflow-x-auto">
              {loadingSuggestions ? (
                <span className="text-xs text-[#6E7582]">{t.storyIdeasLoading}</span>
              ) : activeSuggestions.length > 0 ? (
                activeSuggestions.map((prompt, idx) => (
                  <button
                    key={`${idx}-${prompt}`}
                    type="button"
                    onClick={() => void submitText(prompt)}
                    className="px-3.5 py-1.5 text-xs text-[#C6CBD4] hover:text-[#F4F5F7] bg-[#0B0C0E]/80 hover:bg-[#1E222B] border border-white/[0.09] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))
              ) : !isLiteMode && messages.length > 1 ? (
                <button
                  type="button"
                  onClick={onRequestSuggestions}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#A0A6B1] hover:text-[#E5A93C] bg-[#0B0C0E]/70 hover:bg-[#1A1D24] border border-white/[0.08] hover:border-[#E5A93C]/35 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{t.storyIdeasBtn}</span>
                </button>
              ) : null}
            </div>
          )}

          {/* Input Composer */}
          <form
            onSubmit={handleFormSubmit}
            className="p-4 sm:px-6 border-t border-white/[0.07] bg-[#101216] shrink-0"
          >
            <div className="flex items-end gap-3">
              <textarea
                value={draft}
                onChange={(e) =>
                  setDraft(e.target.value.slice(0, BLUEPRINT_LIMITS.MESSAGE_PLAINTEXT_MAX))
                }
                onKeyDown={handleKeyDown}
                rows={1}
                disabled={isStreaming}
                placeholder={`對${character.name}說些什麼…（Enter 傳送，Shift + Enter 換行）`}
                aria-label="輸入對話內容"
                className="flex-1 resize-none min-h-[44px] max-h-32 px-4 py-2.5 text-sm bg-[#171A21] border border-white/10 rounded-xl text-[#F4F5F7] placeholder:text-[#6E7582] focus:outline-none focus:border-[#E5A93C]/70 transition-colors"
              />
              <button
                type="submit"
                disabled={isStreaming || !draft.trim()}
                aria-label="傳送訊息"
                className="h-[44px] px-5 inline-flex items-center justify-center gap-2 bg-[#E5A93C] text-[#0B0C0E] text-sm font-semibold rounded-xl hover:bg-[#F0BA52] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C]"
              >
                <SendHorizontal className="w-4 h-4" />
                <span className="hidden sm:inline">{t.sendMessage}</span>
              </button>
            </div>
            <p className="mt-2 text-[11px] text-[#6E7582] text-center">
              所有角色回應皆由 AI 虛擬生成，僅供全年齡故事娛樂，不構成醫療、心理諮商、法律或財務建議。
            </p>
          </form>
        </section>
      </div>

      {/* Mobile Character Info Drawer */}
      {mobileInfoOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-black/75 flex items-end sm:items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="角色設定"
        >
          <div className="w-full max-w-md bg-[#131519] border border-white/10 rounded-2xl p-6 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-semibold text-[#F4F5F7]">
                  {character.name}
                </h2>
                <p className="text-xs text-[#8F96A3]">
                  {character.category} · {character.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileInfoOpen(false)}
                aria-label="關閉角色設定"
                className="p-2 text-[#A0A6B1] hover:text-[#F4F5F7] rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mb-5">
              <p className="text-xs text-[#8F96A3] mb-2">場景氛圍</p>
              <div className="flex flex-wrap gap-1.5">
                {SCENE_MOODS.map((mood) => (
                  <button
                    key={mood}
                    type="button"
                    onClick={() => {
                      void onChangeMood(mood);
                      setMobileInfoOpen(false);
                    }}
                    className={`px-3 py-2 text-xs font-medium rounded-lg whitespace-nowrap ${
                      sceneMood === mood
                        ? 'bg-[#E5A93C] text-[#0B0C0E] font-semibold'
                        : 'bg-[#0B0C0E] text-[#A0A6B1]'
                    }`}
                  >
                    {mood}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4 text-xs leading-relaxed">
              <div>
                <p className="text-[#8F96A3] mb-1">性格特質</p>
                <p className="text-[#D1D5DB]">{character.personality}</p>
              </div>
              <div>
                <p className="text-[#8F96A3] mb-1">背景故事</p>
                <p className="text-[#A0A6B1]">{character.backstory}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
