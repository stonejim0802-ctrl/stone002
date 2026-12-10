import {
  BookOpen,
  CheckCircle2,
  Cpu,
  Globe,
  HardDrive,
  Shield,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { LANGUAGE_OPTIONS, useLanguage } from '../contexts/LanguageContext';
import type { PermissionConsentStatus } from '../lib/permissionConsent';

interface PermissionHandbookModalProps {
  open: boolean;
  consentStatus: PermissionConsentStatus;
  totalCharacters: number;
  onAcceptFullMode: () => void;
  onDeclineLiteMode: () => void;
  onOpenLegal?: () => void;
  onClose: () => void;
}

const HANDBOOK_CHAPTERS = [
  {
    index: '01',
    icon: Cpu,
    title: 'AI 運算方案（雲端方案／本地下載）與硬體檢測權限',
    scope: '雲端免下載方案 · 本地開源下載快取 · 裝置 WebGPU／記憶體偵測',
    details: [
      '你可自由選擇「下載開源 AI 至本地使用（S / A / B / C 四級免費模型，100% 離線隱私、無限次數且零 API 消耗）」或「雲端 AI 方案（免下載模型檔案、不佔硬體空間）」。',
      '選擇本地下載方案時，同意後將讀取裝置 GPU（WebGPU）、CPU 核心數、記憶體級距與本機 Ollama 狀態，於下載 App 或開啟選單時自動推薦最適合你的模型，所有對話運算皆於本機完成。',
      '選擇雲端方案時，輸入的對話將透過 HTTPS 傳送至對應雲端推理服務生成回覆，請避免輸入敏感個資。',
    ],
  },
  {
    index: '02',
    icon: HardDrive,
    title: '帳號登入、端對端加密與儲存空間權限',
    scope: 'Google 帳號驗證 · 零知識端對端加密 · 本機儲存與離線 App 安裝',
    details: [
      '你可選擇使用 Google 帳號雲端同步，所有登入後的對話內容都會先在裝置端以 AES-256-GCM 私人加密口令加密後再上傳，任何第三方均無法讀取明文。',
      '若不想上傳帳號，亦可隨時切換為「純本機裝置儲存」，將對話紀錄、偏好設定與自訂角色僅留存於目前裝置瀏覽器中。',
      '支援安裝為 PWA 離線應用程式，將介面資源快取於裝置以提升開啟速度。',
    ],
  },
  {
    index: '03',
    icon: Sparkles,
    title: '個性化推薦與角色使用數據權限',
    scope: '角色偏好設定 · 互動題材權重分析 · 匿名角色人數與互動次數統計',
    details: [
      '探索頁面上方的「精選主打推薦」與「你可能最想聊的角色」推薦位，會依據你設定的角色性別、互動取向、喜愛題材與近期對話紀錄即時計算排序並提供推薦理由。',
      '每位角色下方皆會顯示真實的「使用人數」與「互動次數」；當你於完整模式發起對話時，系統僅會以匿名計數方式累加該角色的社群統計，絕不包含你的對話內容。',
    ],
  },
  {
    index: '04',
    icon: Globe,
    title: '多語系介面、自訂角色與全年齡安全原則',
    scope: '五國語言切換 · 本地圖片讀取 · 全年齡向（SFW）互動規範',
    details: [
      '支援繁體中文、簡體中文、English、日本語、한국어 五語即時切換，角色回應與介面文字將自動配合所選語言。',
      '在角色創作工坊上傳本地圖片時，圖片僅於你的裝置進行壓縮與讀取，並由你決定公開社群共享或僅限私人／本機保存。',
      '全站嚴守全年齡適宜（SFW）創作與互動原則。',
    ],
  },
] as const;

export function PermissionHandbookModal({
  open,
  consentStatus,
  totalCharacters,
  onAcceptFullMode,
  onDeclineLiteMode,
  onOpenLegal,
  onClose,
}: PermissionHandbookModalProps) {
  const { language, setLanguage } = useLanguage();

  if (!open) return null;

  const isFirstDecision = consentStatus === 'pending';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="permission-handbook-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-sm overflow-y-auto"
    >
      <div className="w-full max-w-3xl bg-[#131519] border border-white/12 rounded-2xl overflow-hidden shadow-2xl my-auto flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 sm:px-8 pt-6 pb-5 border-b border-white/[0.08] shrink-0 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#E5A93C] font-medium">
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span>Lumina Tales · 權限使用手冊</span>
                {!isFirstDecision && (
                  <>
                    <span className="text-white/25" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-[#C6CBD4]">
                      {consentStatus === 'accepted' ? '目前：完整模式' : '目前：簡易基礎模式'}
                    </span>
                  </>
                )}
              </div>
              <h2
                id="permission-handbook-title"
                className="text-xl sm:text-2xl font-semibold tracking-tight text-[#F4F5F7] text-balance"
              >
                開始前，請先了解本應用的各項權限與使用方式
              </h2>
              <p className="text-xs sm:text-sm text-[#A0A6B1] leading-relaxed max-w-2xl">
                為了透明保障你的隱私與裝置資源，下方完整說明 Lumina Tales（含 {totalCharacters}+ 原創角色）所需的權限與功能。若未取得同意，系統將自動為你切換至「簡易基礎模式」，免除所有非必要權限並以最輕量方式運行。
              </p>
            </div>

            <button
              type="button"
              onClick={isFirstDecision ? onDeclineLiteMode : onClose}
              aria-label={isFirstDecision ? '不同意並進入簡易模式' : '關閉權限使用手冊'}
              title={isFirstDecision ? '關閉並以簡易模式開啟' : '關閉'}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center text-[#8F96A3] hover:text-[#F4F5F7] rounded-lg hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Inline 5-Language Switcher */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="inline-flex items-center gap-1.5 text-xs text-[#8F96A3] mr-1.5">
              <Globe className="w-3.5 h-3.5 text-[#E5A93C]" />
              <span>介面語言</span>
            </span>
            {LANGUAGE_OPTIONS.map((opt) => {
              const active = opt.code === language;
              return (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLanguage(opt.code)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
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

        {/* Scrollable Handbook Chapters */}
        <div className="px-5 sm:px-8 py-6 overflow-y-auto space-y-5 flex-1">
          <div className="space-y-4">
            {HANDBOOK_CHAPTERS.map((chapter) => {
              const Icon = chapter.icon;
              return (
                <section
                  key={chapter.index}
                  className="p-4 sm:p-5 rounded-xl bg-[#0B0C0E] border border-white/[0.07] space-y-2.5"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[#E5A93C]/12 border border-[#E5A93C]/25 flex items-center justify-center shrink-0 mt-0.5">
                      <Icon className="w-4 h-4 text-[#E5A93C]" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-base font-semibold text-[#F4F5F7]">
                        {chapter.index}. {chapter.title}
                      </h3>
                      <p className="text-xs text-[#E5A93C]/90 mt-0.5">{chapter.scope}</p>
                    </div>
                  </div>
                  <ul className="space-y-1.5 pl-11 text-xs sm:text-[13px] text-[#B4BAC5] leading-relaxed list-disc marker:text-[#6E7582]">
                    {chapter.details.map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>

          {/* Chapter 05: Clear Lite Mode Explanation */}
          <section className="p-4 sm:p-5 rounded-xl bg-[#101319] border border-white/12 space-y-2.5">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-white/[0.07] border border-white/12 flex items-center justify-center shrink-0 mt-0.5">
                <ShieldAlert className="w-4 h-4 text-[#D1D5DB]" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-semibold text-[#F4F5F7]">
                  05. 若選擇「不同意」將自動開啟簡易基礎模式
                </h3>
                <p className="text-xs text-[#8F96A3] mt-0.5">
                  免追蹤 · 免硬體檢測 · 最輕最基礎配置 · 可隨時重新開啟此手冊變更
                </p>
              </div>
            </div>
            <div className="pl-11 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs text-[#A0A6B1] leading-relaxed pt-1">
              <p>· 不進行 WebGPU 硬體掃描，直接鎖定最輕量 C 級 CPU 基礎模型（Qwen2.5 0.5B）。</p>
              <p>· 移除探索頁面上方兩大推薦區塊（精選主打與個性化推薦位），直接瀏覽角色列表。</p>
              <p>· 不讀取或寫入雲端資料庫、不記錄個人偏好與行為權重、不上傳使用次數統計。</p>
              <p>· 僅使用基礎內建角色與即時短暫對話，關閉分頁即自動清除，不佔額外帳號空間。</p>
            </div>
          </section>

          {/* Creator / Owner Attribution & Warm Greeting */}
          <section className="p-4 sm:p-5 rounded-xl bg-[#0B0C0E] border border-[#E5A93C]/25 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#F4F5F7]">
                製作者與擁有者：Lumina Tales 擁有者（stonejim831004@gmail.com）
              </span>
              <a
                href="mailto:stonejim831004@gmail.com"
                className="text-[#E5A93C] hover:text-[#F0BA52] underline underline-offset-4"
              >
                聯絡製作者
              </a>
            </div>
            <p className="text-xs sm:text-[13px] text-[#D1D5DB] leading-relaxed">
              感謝你的信任與體驗，祝各位使用者使用此 App 愉快，在 Lumina Tales 找到屬於你的精彩故事與溫暖陪伴！
            </p>
          </section>
        </div>

        {/* Sticky Decision Footer */}
        <div className="px-5 sm:px-8 py-4 sm:py-5 border-t border-white/[0.08] bg-[#0F1115] shrink-0 space-y-3">
          {onOpenLegal && (
            <div className="flex items-center justify-between gap-2 text-xs text-[#8F96A3]">
              <span>想先查閱完整法律聲明、使用條款與隱私權政策？</span>
              <button
                type="button"
                onClick={onOpenLegal}
                className="text-[#E5A93C] hover:text-[#F0BA52] underline underline-offset-4 whitespace-nowrap cursor-pointer"
              >
                開啟法律與隱私中心
              </button>
            </div>
          )}
          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
            <button
              type="button"
              onClick={onDeclineLiteMode}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-medium text-[#D1D5DB] hover:text-[#F4F5F7] bg-[#171A21] hover:bg-[#1F242E] border border-white/12 hover:border-white/25 rounded-xl transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C]"
            >
              <Shield className="w-4 h-4 text-[#8F96A3]" />
              <span>不同意，開啟簡易模式</span>
            </button>

            <button
              type="button"
              onClick={onAcceptFullMode}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-2.5 text-xs sm:text-sm font-semibold bg-[#E5A93C] text-[#0B0C0E] hover:bg-[#F0BA52] rounded-xl transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C]"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>我已詳閱並同意（啟用完整模式）</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
