import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Cloud,
  Cpu,
  FileText,
  HardDrive,
  Heart,
  Mail,
  Scale,
  ShieldCheck,
  X,
} from 'lucide-react';

export type LegalTab = 'privacy' | 'terms' | 'ai_legal';

interface LegalPrivacyModalProps {
  open: boolean;
  initialTab?: LegalTab;
  onClose: () => void;
  onOpenHandbook: () => void;
}

const EFFECTIVE_DATE = '2026 年 12 月 9 日';
const APP_OWNER_EMAIL = 'stonejim831004@gmail.com';

export function LegalPrivacyModal({
  open,
  initialTab = 'privacy',
  onClose,
  onOpenHandbook,
}: LegalPrivacyModalProps) {
  const [activeTab, setActiveTab] = useState<LegalTab>(initialTab);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-center-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/82 backdrop-blur-sm overflow-y-auto"
    >
      <div className="w-full max-w-3xl bg-[#131519] border border-white/12 rounded-2xl shadow-2xl my-auto flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="px-5 sm:px-8 pt-6 pb-4 border-b border-white/[0.08] shrink-0 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-medium text-[#E5A93C]">
                <Scale className="w-3.5 h-3.5 shrink-0" />
                <span>Lumina Tales · 法律聲明與隱私權中心</span>
              </div>
              <h2
                id="legal-center-title"
                className="text-xl sm:text-2xl font-semibold tracking-tight text-[#F4F5F7]"
              >
                隱私權政策、使用條款與 AI 合規聲明
              </h2>
              <p className="text-xs text-[#8F96A3]">
                生效與最後更新日期：{EFFECTIVE_DATE} · 適用台灣個人資料保護法、GDPR 及全年齡數位內容規範
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="關閉法律與隱私權中心"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center text-[#8F96A3] hover:text-[#F4F5F7] rounded-lg hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Standard App Segmented Tabs */}
          <div
            role="tablist"
            aria-label="法律文件分類"
            className="flex flex-wrap items-center gap-1 p-1 bg-[#0B0C0E] border border-white/[0.07] rounded-xl"
          >
            {(
              [
                { id: 'privacy', label: '隱私權政策', icon: ShieldCheck },
                { id: 'terms', label: '使用條款與禁止事項', icon: FileText },
                { id: 'ai_legal', label: 'AI 運算聲明與開源授權', icon: Cpu },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex-1 min-w-[140px] min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#E5A93C] text-[#0B0C0E] font-semibold'
                      : 'text-[#A0A6B1] hover:text-[#F4F5F7]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Legal Document Body */}
        <div className="px-5 sm:px-8 py-6 overflow-y-auto space-y-5 flex-1 text-xs sm:text-[13px] text-[#B8BEC9] leading-relaxed">
          {activeTab === 'privacy' && (
            <>
              <section className="space-y-2">
                <h3 className="text-sm sm:text-base font-semibold text-[#F4F5F7]">
                  01. 資料蒐集範圍與使用目的
                </h3>
                <p>
                  Lumina Tales 秉持「資料最小化」原則，僅於取得你的明確同意（於首次開啟權限使用手冊點選同意）後，依你選擇的功能處理必要資料：
                </p>
                <ul className="list-disc pl-5 space-y-1.5 text-[#A0A6B1]">
                  <li>
                    <strong className="text-[#E5E7EB]">帳號識別資訊（選用）</strong>：若你選擇登入 Google 帳號，系統僅存取你的 Firebase 使用者識別碼（UID）、顯示名稱、頭像與電子郵件地址，用於身份驗證與跨裝置同步。
                  </li>
                  <li>
                    <strong className="text-[#E5E7EB]">對話與加密資料</strong>：登入並啟用雲端同步時，你的聊天內容在離開瀏覽器前會先以 AES-256-GCM 端對端加密（金鑰僅由你的私人加密口令於裝置端衍生），伺服器與資料庫僅儲存無法辨識的密文。
                  </li>
                  <li>
                    <strong className="text-[#E5E7EB]">個人化偏好與匿名統計</strong>：用於頁面上方推薦位排序的角色性別／題材偏好，以及匿名化累計之角色「使用人數」與「互動次數」（不含任何對話文字）。
                  </li>
                  <li>
                    <strong className="text-[#E5E7EB]">裝置硬體資訊（僅本機判斷）</strong>：僅於完整模式且開啟 AI 引擎檢測時，在你的瀏覽器本地讀取 WebGPU 支援度、記憶體級距與 CPU 核心數以推薦模型，此規格資料不會上傳至任何伺服器。
                  </li>
                </ul>
              </section>

              <section className="space-y-2 pt-4 border-t border-white/[0.07]">
                <h3 className="text-sm sm:text-base font-semibold text-[#F4F5F7]">
                  02. AI 運算模式與資料流向差異（雲端方案 vs. 本地下載）
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="p-4 rounded-xl bg-[#0B0C0E] border border-white/[0.08] space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#E5A93C]">
                      <HardDrive className="w-4 h-4 shrink-0" />
                      <span>下載至本地使用（WebGPU / CPU / Ollama）</span>
                    </div>
                    <p className="text-xs text-[#A0A6B1]">
                      模型權重直接下載並快取於你的裝置中，所有對話生成皆於本機完成，對話內容<strong className="text-[#F4F5F7]">絕不傳送至任何外部 AI 伺服器</strong>，隱私保護程度最高。
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#0B0C0E] border border-white/[0.08] space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#E5A93C]">
                      <Cloud className="w-4 h-4 shrink-0" />
                      <span>雲端 AI 方案（免下載模型）</span>
                    </div>
                    <p className="text-xs text-[#A0A6B1]">
                      免下載大型權重檔案，輸入的對話片段與角色設定將透過加密 HTTPS 傳送至對應的雲端推理服務生成回覆；請避免於雲端對話中輸入身分證字號、密碼、金融卡號等敏感個資。
                    </p>
                  </div>
                </div>
              </section>

              <section className="space-y-2 pt-4 border-t border-white/[0.07]">
                <h3 className="text-sm sm:text-base font-semibold text-[#F4F5F7]">
                  03. 第三方基礎設施服務
                </h3>
                <p>
                  本應用於完整模式下可能連接以下合規基礎服務：Google Firebase（身份驗證與加密雲端資料庫）、Hugging Face / MLC WebLLM 公開開源模型檔案庫（僅用於下載開源權重檔案至本機快取）。若你切換為「簡易基礎模式」，將完全不連接 Firebase 雲端資料庫。
                </p>
              </section>

              <section className="space-y-2 pt-4 border-t border-white/[0.07]">
                <h3 className="text-sm sm:text-base font-semibold text-[#F4F5F7]">
                  04. 你的資料自主權與刪除機制（台灣個資法／GDPR）
                </h3>
                <ul className="list-disc pl-5 space-y-1.5 text-[#A0A6B1]">
                  <li>你隨時可於「近期對話」、「我的創作」與「儲存設定」中單筆或一鍵清除雲端與本機資料。</li>
                  <li>你隨時可重新開啟「權限使用手冊」撤回同意並切回「簡易基礎模式」，立即停止所有硬體掃描、雲端存取與推薦統計。</li>
                  <li>我們重視兒童與青少年隱私（COPPA／兒少權益保障法）：未滿 13 歲（或當地法定數位同意年齡）之使用者，請於法定代理人閱讀本政策並同意後再使用雲端帳號功能。</li>
                </ul>
              </section>

              <section className="space-y-2 pt-4 border-t border-white/[0.07]">
                <h3 className="text-sm sm:text-base font-semibold text-[#F4F5F7]">
                  05. 應用程式製作者、擁有者與聯絡方式
                </h3>
                <p>
                  本應用程式（Lumina Tales）由擁有者獨立開發與維護。若你對本隱私權政策、權限設定、個人資料刪除請求或內容合規有任何疑問與建議，歡迎隨時透過以下電子郵件聯繫製作者：
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <span className="text-[#E5E7EB] font-medium">
                    製作者／擁有者：{APP_OWNER_EMAIL}
                  </span>
                  <a
                    href={`mailto:${APP_OWNER_EMAIL}`}
                    className="inline-flex items-center gap-1.5 text-[#E5A93C] hover:text-[#F0BA52] underline underline-offset-4"
                  >
                    <Mail className="w-3.5 h-3.5 shrink-0" />
                    <span>寄信聯繫製作者</span>
                  </a>
                </div>
              </section>
            </>
          )}

          {activeTab === 'terms' && (
            <>
              <section className="space-y-2">
                <h3 className="text-sm sm:text-base font-semibold text-[#F4F5F7]">
                  01. 服務性質與虛構內容免責聲明
                </h3>
                <p>
                  Lumina Tales 為互動式虛構故事與創意寫作娛樂平台。平台內所有角色均為虛構人工智慧角色，其生成的言論、情感表現與故事劇情<strong className="text-[#F4F5F7]">不代表真實人物意見，亦不構成醫療診斷、心理諮商、法律意見、財務投資建議或緊急救援服務</strong>。若你面臨身心危機或緊急狀況，請立即尋求現實世界專業醫療機構或當地緊急專線協助。
                </p>
              </section>

              <section className="space-y-2 pt-4 border-t border-white/[0.07]">
                <h3 className="text-sm sm:text-base font-semibold text-[#F4F5F7]">
                  02. 嚴格禁止之違法與違規行為
                </h3>
                <p>為遵守各國法律及維持全年齡適宜（SFW）的友善創作環境，使用本應用時嚴禁創作、上傳、散布或誘導 AI 生成下列內容：</p>
                <ul className="list-disc pl-5 space-y-1.5 text-[#A0A6B1]">
                  <li>任何色情露骨（18+）、性暴力、性剝削或涉及未成年人不當描繪之內容（CSAM 零容忍）。</li>
                  <li>教唆、協助或美化自殺、自殘、暴力犯罪、恐怖主義、毒品製造或非法武器教學。</li>
                  <li>誹謗、恐嚇、仇恨言論、騷擾特定個人或族群、偽造身分進行詐欺或網路釣魚。</li>
                  <li>未經授權散布他人真實姓名、聯絡方式、私密影像等個人資料（肉搜／侵害隱私權）。</li>
                  <li>嘗試繞過安全規則、攻擊伺服器端點、惡意消耗資源或進行自動化爬蟲濫用。</li>
                </ul>
              </section>

              <section className="space-y-2 pt-4 border-t border-white/[0.07]">
                <h3 className="text-sm sm:text-base font-semibold text-[#F4F5F7]">
                  03. 使用者原創角色（UGC）與智慧財產權責任
                </h3>
                <ul className="list-disc pl-5 space-y-1.5 text-[#A0A6B1]">
                  <li>你在創作工坊上傳的本地圖片與撰寫之角色設定，必須確保為你本人原創或已取得合法授權，不得侵害第三方之著作權、商標權、肖像權或公開權。</li>
                  <li>選擇「公開共享」的角色將呈現於社群探索頁，請務必遵守全年齡規範；你保留原創內容之著作權，並授權平台於服務內展示與提供互動。</li>
                  <li>若發現公開角色涉及侵權或違法內容，平台保留不經事前通知立即移除或設為非公開之權利。</li>
                </ul>
              </section>

              <section className="space-y-2 pt-4 border-t border-white/[0.07]">
                <h3 className="text-sm sm:text-base font-semibold text-[#F4F5F7]">
                  04. 責任限制與條款修訂
                </h3>
                <p>
                  本服務係依「現況」與「現有可用性」提供，不擔保 AI 生成結果之完全正確性或特定用途適用性。因不可抗力、第三方開源模型表現差異或使用者裝置硬體限制所致之暫時中斷，本平台不負間接或衍生損害賠償責任。條款如有重大更新，將同步更新本頁面生效日期。
                </p>
              </section>
            </>
          )}

          {activeTab === 'ai_legal' && (
            <>
              <section className="space-y-2">
                <h3 className="text-sm sm:text-base font-semibold text-[#F4F5F7]">
                  01. AI 生成內容透明化告知（EU AI Act 與國際準則）
                </h3>
                <div className="p-4 rounded-xl bg-[#0B0C0E] border border-[#E5A93C]/25 flex items-start gap-3">
                  <AlertTriangle className="w-4 h-4 text-[#E5A93C] shrink-0 mt-0.5" />
                  <p className="text-xs text-[#D1D5DB] leading-relaxed">
                    本平台所有互動角色對話、故事回應與輔助創作草稿均由人工智慧大型語言模型即時生成，可能出現虛構細節或與現實事實不符之處（AI 幻覺）。請以創意娛樂視角體驗，切勿將其作為真實事實依據。
                  </p>
                </div>
              </section>

              <section className="space-y-2 pt-4 border-t border-white/[0.07]">
                <h3 className="text-sm sm:text-base font-semibold text-[#F4F5F7]">
                  02. 雲端方案與本地下載方案說明
                </h3>
                <ul className="list-disc pl-5 space-y-1.5 text-[#A0A6B1]">
                  <li>
                    <strong className="text-[#E5E7EB]">下載至本地使用（預設免費）</strong>：透過 WebLLM（WebGPU）或 Transformers.js（WASM CPU）下載開源模型至瀏覽器快取（約 500 MB 至 6.4 GB，視所選分級而定），或透過 <code className="px-1 py-0.5 rounded bg-white/[0.07] text-[#F4F5F7]">localhost</code> 安全連線至使用者自行安裝之 Ollama／LM Studio 軟體。
                  </li>
                  <li>
                    <strong className="text-[#E5E7EB]">雲端 AI 方案（免下載）</strong>：使用者可於 AI 引擎設定中心選擇免下載的雲端方案（或 Chrome 系統託管 AI），不佔本機大容量空間；使用雲端方案時，請同時遵守對應雲端模型供應商之使用政策。
                  </li>
                </ul>
              </section>

              <section className="space-y-2 pt-4 border-t border-white/[0.07]">
                <h3 className="text-sm sm:text-base font-semibold text-[#F4F5F7]">
                  03. 開源模型與軟體授權聲明
                </h3>
                <p>本應用所整合之開源本地引擎與模型分別依其原權利人開源授權條款提供，權利均歸原開發團隊所有：</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-xs">
                  <div className="p-3 rounded-lg bg-[#0B0C0E] border border-white/[0.06]">
                    <p className="font-semibold text-[#F4F5F7]">Alibaba Qwen 2.5 / 3.5</p>
                    <p className="text-[#8F96A3] mt-0.5">Apache License 2.0 / Qwen License</p>
                  </div>
                  <div className="p-3 rounded-lg bg-[#0B0C0E] border border-white/[0.06]">
                    <p className="font-semibold text-[#F4F5F7]">Meta Llama 3.1 / 3.2 & Hermes 3</p>
                    <p className="text-[#8F96A3] mt-0.5">Llama Community License Agreement</p>
                  </div>
                  <div className="p-3 rounded-lg bg-[#0B0C0E] border border-white/[0.06]">
                    <p className="font-semibold text-[#F4F5F7]">Google Gemma 2 / Gemma 4</p>
                    <p className="text-[#8F96A3] mt-0.5">Gemma Terms of Use</p>
                  </div>
                  <div className="p-3 rounded-lg bg-[#0B0C0E] border border-white/[0.06]">
                    <p className="font-semibold text-[#F4F5F7]">DeepSeek-R1 · WebLLM · Transformers.js</p>
                    <p className="text-[#8F96A3] mt-0.5">MIT License / Apache License 2.0</p>
                  </div>
                </div>
              </section>
            </>
          )}

          {/* Always-visible Creator / Owner Attribution & Warm Greeting */}
          <div className="mt-6 p-4 sm:p-5 rounded-xl bg-[#0B0C0E] border border-[#E5A93C]/30 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#E5A93C]">
                <Heart className="w-3.5 h-3.5 shrink-0" />
                <span>來自製作者與擁有者的祝福</span>
              </div>
              <span className="text-[11px] text-[#8F96A3]">
                製作者／擁有者：{APP_OWNER_EMAIL}
              </span>
            </div>
            <p className="text-xs sm:text-[13px] text-[#E5E7EB] leading-relaxed">
              感謝每一位探索者的支持與陪伴，祝各位使用者使用此 App 愉快！願你在 Lumina Tales 的奇幻篇章裡，收穫輕鬆療癒的互動時光與源源不絕的靈感。
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-8 py-4 border-t border-white/[0.08] bg-[#0F1115] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenHandbook();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#D1D5DB] hover:text-[#F4F5F7] border border-white/12 hover:border-white/25 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#E5A93C]" />
            <span>開啟權限使用手冊／切換簡易模式</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-5 py-2 text-xs font-semibold bg-[#E5A93C] text-[#0B0C0E] hover:bg-[#F0BA52] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            我已了解並關閉
          </button>
        </div>
      </div>
    </div>
  );
}
