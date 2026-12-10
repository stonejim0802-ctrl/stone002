import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Globe,
  HardDrive,
  Lock,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { LANGUAGE_OPTIONS, useLanguage } from '../contexts/LanguageContext';
import type { StorageMode } from '../lib/localStorageService';

interface WelcomeIntroModalProps {
  open: boolean;
  isSignedIn: boolean;
  authBusy: boolean;
  storageMode: StorageMode;
  totalCharacters: number;
  onSignIn: () => Promise<void>;
  onSelectLocalOnly: () => void;
  onSelectEphemeral: () => void;
  onToggleLocalOnly: (enabled: boolean) => void;
  onClearLocalData: () => void;
  onClose: () => void;
}

const APP_FEATURES = [
  {
    icon: Users,
    title: '超過 210 位跨題材原創角色',
    desc: '涵蓋浪漫戀愛、都市校園、古風仙俠、奇幻冒險、科幻未來、懸疑推理、歷史人文與日常療癒八大世界觀。',
  },
  {
    icon: Sparkles,
    title: '專屬偏好與多元取向配對',
    desc: '自由設定角色性別、異性戀／同性戀／雙性戀／純劇情取向與喜愛氣質，角色會依你的設定自然互動。',
  },
  {
    icon: ShieldCheck,
    title: 'AES-256-GCM 零知識端對端加密',
    desc: '登入後的雲端聊天紀錄全數先於你的裝置加密再儲存，任何第三方與伺服器皆無法讀取原文。',
  },
  {
    icon: BookOpen,
    title: '本地圖片與 AI 風格創作工坊',
    desc: '上傳本地圖片或輸入自我介紹與風格構想，由 AI 一鍵創作原創角色，支援公開共享或僅存本機收藏。',
  },
] as const;

export function WelcomeIntroModal({
  open,
  isSignedIn,
  authBusy,
  storageMode,
  totalCharacters,
  onSignIn,
  onSelectLocalOnly,
  onSelectEphemeral,
  onToggleLocalOnly,
  onClearLocalData,
  onClose,
}: WelcomeIntroModalProps) {
  const { language, setLanguage } = useLanguage();
  const [step, setStep] = useState<'intro' | 'guest_warning'>('intro');
  const [preferLocalOnGuest, setPreferLocalOnGuest] = useState(true);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStep('intro');
    setPreferLocalOnGuest(storageMode !== 'ephemeral');
    setConfirmClear(false);
  }, [open, storageMode]);

  if (!open) return null;

  const isLocalOnly = storageMode === 'local';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-intro-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto"
    >
      <div className="w-full max-w-2xl bg-[#131519] border border-white/12 rounded-2xl overflow-hidden shadow-2xl my-auto">
        {step === 'intro' ? (
          <>
            {/* Header */}
            <div className="px-6 sm:px-8 pt-6 pb-5 border-b border-white/[0.07] space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-[#E5A93C] mb-1">
                    Lumina Tales · 應用程式簡介
                  </p>
                  <h2
                    id="welcome-intro-title"
                    className="text-2xl font-semibold tracking-tight text-[#F4F5F7]"
                  >
                    探索 {totalCharacters}+ 位原創角色的沉浸互動故事空間
                  </h2>
                  <p className="text-xs text-[#A0A6B1] mt-1.5 leading-relaxed">
                    全年齡向（SFW）多語系 AI 角色互動平台。你可以隨時開啟故事對話、用本地圖片或自我介紹請 AI 打造角色，並自主決定要雲端加密同步或僅保留在本機。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (isSignedIn) {
                      onClose();
                    } else {
                      setStep('guest_warning');
                    }
                  }}
                  aria-label="關閉簡介視窗"
                  className="p-2 text-[#8F96A3] hover:text-[#F4F5F7] rounded-lg hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Inline Language Selector */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] text-[#8F96A3] mr-1">
                  <Globe className="w-3.5 h-3.5 text-[#E5A93C]" />
                  <span>語言：</span>
                </span>
                {LANGUAGE_OPTIONS.map((opt) => {
                  const active = opt.code === language;
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => setLanguage(opt.code)}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#E5A93C] text-[#0B0C0E] font-semibold'
                          : 'bg-[#0B0C0E] text-[#A0A6B1] border border-white/10 hover:text-[#F4F5F7]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Body: Normal App Feature Highlights + Storage Mode Switch */}
            <div className="px-6 sm:px-8 py-6 max-h-[62vh] overflow-y-auto space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {APP_FEATURES.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="p-4 rounded-xl bg-[#0B0C0E] border border-white/[0.07]"
                    >
                      <div className="flex items-center gap-2.5 mb-2">
                        <Icon className="w-4 h-4 text-[#E5A93C] shrink-0" />
                        <h3 className="text-sm font-semibold text-[#F4F5F7]">
                          {item.title}
                        </h3>
                      </div>
                      <p className="text-xs text-[#8F96A3] leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Local-Only Storage Toggle Switch */}
              <div className="p-4 rounded-xl bg-[#0B0C0E] border border-white/10 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <HardDrive className="w-4 h-4 text-[#E5A93C] mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-[#F4F5F7]">
                        僅儲存於本機裝置（不上傳 Google 帳號）
                      </p>
                      <p className="text-xs text-[#8F96A3] mt-1 leading-relaxed">
                        開啟後，所有聊天紀錄、角色偏好與自訂角色只會保存在你目前的裝置瀏覽器中，絕不會同步或上傳至 Google 帳號與雲端資料庫。
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isLocalOnly}
                    aria-label="切換僅儲存於本機裝置"
                    onClick={() => onToggleLocalOnly(!isLocalOnly)}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C] ${
                      isLocalOnly ? 'bg-[#E5A93C]' : 'bg-white/15'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-[#0B0C0E] transition-transform ${
                        isLocalOnly ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {isLocalOnly && (
                  <div className="pt-2.5 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-[#E5A93C]">
                      目前已啟用「本機儲存模式」· 內容不會上傳至 Google 帳號
                    </span>
                    {confirmClear ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onClearLocalData();
                            setConfirmClear(false);
                          }}
                          className="px-2.5 py-1 text-xs font-semibold bg-rose-600 text-white rounded-md hover:bg-rose-500 cursor-pointer"
                        >
                          確定清空本機資料
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClear(false)}
                          className="text-[#8F96A3] hover:text-[#F4F5F7] cursor-pointer"
                        >
                          取消
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmClear(true)}
                        className="inline-flex items-center gap-1 text-[#8F96A3] hover:text-rose-300 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>清除本機資料</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Footer Actions */}
            <div className="px-6 sm:px-8 py-5 border-t border-white/[0.07] bg-[#0F1115]">
              {isSignedIn ? (
                <div className="flex items-center justify-between gap-4">
                  <span className="text-xs text-[#8F96A3]">
                    {isLocalOnly
                      ? '目前模式：本機儲存（不上傳 Google 帳號）'
                      : '目前模式：Google 帳號雲端端對端加密同步'}
                  </span>
                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold bg-[#E5A93C] text-[#0B0C0E] rounded-lg hover:bg-[#F0BA52] transition-colors cursor-pointer"
                  >
                    <span>開始探索</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => void onSignIn()}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold bg-[#E5A93C] text-[#0B0C0E] rounded-xl hover:bg-[#F0BA52] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <Lock className="w-4 h-4" />
                    <span>
                      {authBusy
                        ? '正在開啟 Google 登入...'
                        : '使用 Google 帳號登入（雲端加密同步）'}
                    </span>
                  </button>

                  {/* Default "Sign in later" switch/trigger below login */}
                  <div className="flex items-center justify-between gap-3 pt-1">
                    <span className="text-xs text-[#8F96A3]">
                      想先逛逛，暫時不登入 Google 帳號？
                    </span>
                    <button
                      type="button"
                      onClick={() => setStep('guest_warning')}
                      className="px-3.5 py-2 text-xs font-medium text-[#D1D5DB] hover:text-[#F4F5F7] border border-white/12 hover:border-white/25 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      之後再登入（先不登入）
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        ) : (
          /* Step 2: Explicit Warning Popup when user chooses NOT to log in */
          <>
            <div className="px-6 sm:px-8 pt-6 pb-5 border-b border-white/[0.07] flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-amber-500/12 border border-amber-500/30 flex items-center justify-center shrink-0 mt-0.5">
                <AlertTriangle className="w-5 h-5 text-[#E5A93C]" />
              </div>
              <div>
                <p className="text-xs font-medium text-[#E5A93C] mb-1">
                  未登入提醒與資料儲存選擇
                </p>
                <h2
                  id="welcome-intro-title"
                  className="text-xl font-semibold tracking-tight text-[#F4F5F7]"
                >
                  未登入帳號時，應用程式內容將不會上傳保存
                </h2>
              </div>
            </div>

            <div className="px-6 sm:px-8 py-6 space-y-5">
              <p className="text-sm text-[#A0A6B1] leading-relaxed">
                若選擇不登入 Google 帳號，關閉或重新整理頁面後，所有對話與設定預設將不會保存；或者你也可以開啟下方的<strong className="text-[#F4F5F7] font-medium">「直接保存於本機裝置」</strong>開關，內容只會留存在你這台裝置中、絕不上傳至任何 Google 帳號。
              </p>

              {/* Toggle inside the guest warning dialog */}
              <div className="p-4 rounded-xl bg-[#0B0C0E] border border-[#E5A93C]/30 flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <HardDrive className="w-4 h-4 text-[#E5A93C] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-[#F4F5F7]">
                      開啟本機儲存（不上傳 Google 帳號）
                    </p>
                    <p className="text-xs text-[#8F96A3] mt-1 leading-relaxed">
                      將聊天紀錄、偏好設定與自訂角色直接保存在這台裝置的瀏覽器本機空間，無需登入即可延續對話，且不會同步到 Google 雲端。
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={preferLocalOnGuest}
                  aria-label="開啟本機儲存"
                  onClick={() => setPreferLocalOnGuest((v) => !v)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C] ${
                    preferLocalOnGuest ? 'bg-[#E5A93C]' : 'bg-white/15'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-[#0B0C0E] transition-transform ${
                      preferLocalOnGuest ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {!preferLocalOnGuest && (
                <div className="p-3.5 rounded-xl bg-rose-950/35 border border-rose-500/25 text-xs text-rose-200 leading-relaxed">
                  已關閉本機儲存：接下來的所有聊天對話與設定都不會保存在本機或雲端，關閉網頁後即會消失。
                </div>
              )}
            </div>

            <div className="px-6 sm:px-8 py-4 border-t border-white/[0.07] bg-[#0F1115] flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setStep('intro')}
                className="px-3.5 py-2 text-xs font-medium text-[#A0A6B1] hover:text-[#F4F5F7] transition-colors cursor-pointer"
              >
                返回登入畫面
              </button>

              <div className="flex flex-wrap items-center gap-2.5">
                {preferLocalOnGuest ? (
                  <button
                    type="button"
                    onClick={onSelectLocalOnly}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold bg-[#E5A93C] text-[#0B0C0E] rounded-lg hover:bg-[#F0BA52] transition-colors cursor-pointer"
                  >
                    <HardDrive className="w-3.5 h-3.5" />
                    <span>直接保存本機並開始體驗</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onSelectEphemeral}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold bg-[#E5A93C] text-[#0B0C0E] rounded-lg hover:bg-[#F0BA52] transition-colors cursor-pointer"
                  >
                    <span>不儲存內容，直接試用</span>
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
