import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Cloud,
  Cpu,
  Download,
  Gauge,
  HardDrive,
  KeyRound,
  Loader2,
  RefreshCw,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  Terminal,
  X,
  Zap,
} from 'lucide-react';
import {
  AI_TIER_META,
  TIERED_AI_ENGINES,
  checkPublicCloudAiStatus,
  detectChromeBuiltInAi,
  detectLocalSoftwareModels,
  detectWebGpuSupport,
  getActiveEngineEntry,
  isEngineWarm,
  isValidLocalSoftwareUrl,
  preloadFreeAiEngine,
  type AiEngineTier,
  type FreeAiConfig,
  type FreeAiProgress,
  type OwnerGeminiStatus,
  type PublicCloudAiStatus,
  type TieredAiEngineEntry,
} from '../lib/freeAiEngine';
import type {
  DeviceAiRecommendation,
  EngineCompatibility,
} from '../lib/deviceAiDetector';

interface FreeAiEngineModalProps {
  open: boolean;
  config: FreeAiConfig;
  progress: FreeAiProgress;
  deviceRecommendation: DeviceAiRecommendation | null;
  detectingDevice: boolean;
  ownerApiStatus: OwnerGeminiStatus;
  ownerEmail: string | null;
  onGetAuthToken: () => Promise<string | null>;
  onRunDeviceDetect: (autoApply: boolean) => Promise<void>;
  onSaveConfig: (next: FreeAiConfig) => void;
  onProgress: (p: FreeAiProgress) => void;
  onClose: () => void;
}

const TIER_ORDER: readonly AiEngineTier[] = ['S', 'A', 'B', 'C'] as const;

function ScoreBar({ label, value }: { label: string; value: number }) {
  const pct = Math.min(100, Math.max(0, (value / 5) * 100));
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-[#8F96A3]">{label}</span>
        <span className="text-[#D1D5DB] font-medium tabular-nums">{value.toFixed(1)}</span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
        <div
          className="h-full rounded-full bg-[#E5A93C]"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

const COMPAT_BADGE: Record<
  EngineCompatibility,
  { label: string; className: string }
> = {
  best: {
    label: '最適合此裝置',
    className: 'bg-[#E5A93C] text-[#0B0C0E] font-semibold',
  },
  compatible: {
    label: '可流暢運行',
    className: 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/35',
  },
  heavy: {
    label: '硬體較吃緊',
    className: 'bg-amber-500/15 text-amber-300 border border-amber-400/30',
  },
  unavailable: {
    label: '此裝置不支援',
    className: 'bg-white/[0.06] text-[#7D8492] border border-white/10',
  },
};

export function FreeAiEngineModal({
  open,
  config,
  progress,
  deviceRecommendation,
  detectingDevice,
  ownerApiStatus,
  ownerEmail,
  onGetAuthToken,
  onRunDeviceDetect,
  onSaveConfig,
  onProgress,
  onClose,
}: FreeAiEngineModalProps) {
  const [draft, setDraft] = useState<FreeAiConfig>(config);
  const [deploymentMode, setDeploymentMode] = useState<'local' | 'cloud'>(() =>
    config.provider === 'cloud_proxy' || config.provider === 'owner_gemini' ? 'cloud' : 'local'
  );
  const [tierFilter, setTierFilter] = useState<'ALL' | AiEngineTier>('ALL');
  const [hasWebGpu] = useState<boolean>(() => detectWebGpuSupport());
  const [hasChromeAi, setHasChromeAi] = useState<boolean>(false);
  const [publicCloudStatus, setPublicCloudStatus] = useState<PublicCloudAiStatus>({
    configured: false,
    model: '',
  });
  const [detectingOllama, setDetectingOllama] = useState(false);
  const [detectedModels, setDetectedModels] = useState<string[]>([]);
  const [modalError, setModalError] = useState<string | null>(null);
  const [modalNotice, setModalNotice] = useState<string | null>(null);
  const [warming, setWarming] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDraft(config);
    setDeploymentMode(
      config.provider === 'cloud_proxy' || config.provider === 'owner_gemini' ? 'cloud' : 'local'
    );
    setModalError(null);
    setModalNotice(null);
    void detectChromeBuiltInAi().then(setHasChromeAi);
    void checkPublicCloudAiStatus().then(setPublicCloudStatus);
  }, [open, config]);

  const selectedEntry = useMemo(() => getActiveEngineEntry(draft), [draft]);
  const isOwnerApiSelected = draft.provider === 'owner_gemini' && ownerApiStatus.authorized;
  const isPublicCloudSelected = draft.provider === 'cloud_proxy';

  const topRecommendedEntry = useMemo<TieredAiEngineEntry>(() => {
    if (deviceRecommendation?.recommendedEntry) {
      return deviceRecommendation.recommendedEntry;
    }
    return TIERED_AI_ENGINES.find((e) => e.recommended) ?? TIERED_AI_ENGINES[0];
  }, [deviceRecommendation]);

  const visibleTiers = useMemo<AiEngineTier[]>(() => {
    return tierFilter === 'ALL' ? [...TIER_ORDER] : [tierFilter];
  }, [tierFilter]);

  if (!open) return null;

  function isEntrySelected(entry: TieredAiEngineEntry): boolean {
    if (entry.provider !== draft.provider) return false;
    if (entry.provider === 'webllm') {
      return entry.modelId === draft.webllmModel;
    }
    return true;
  }

  function handleSelectEntry(entry: TieredAiEngineEntry) {
    setDraft((prev) => ({
      ...prev,
      provider: entry.provider,
      ...(entry.provider === 'webllm' && entry.modelId
        ? { webllmModel: entry.modelId }
        : {}),
    }));
    setModalError(null);
    setModalNotice(null);
  }

  function handleUseTopRecommendedNow() {
    const nextConfig: FreeAiConfig = deviceRecommendation?.recommendedConfig ?? {
      ...draft,
      provider: topRecommendedEntry.provider,
      ...(topRecommendedEntry.provider === 'webllm' && topRecommendedEntry.modelId
        ? { webllmModel: topRecommendedEntry.modelId }
        : {}),
    };
    setDraft(nextConfig);
    onSaveConfig(nextConfig);
    setModalError(null);
    setModalNotice(
      `已套用最推薦 AI：[${topRecommendedEntry.tier} 級] ${topRecommendedEntry.name}。`
    );
  }

  function handleSelectOwnerApi() {
    if (!ownerApiStatus.authorized) return;
    setDraft((prev) => ({
      ...prev,
      provider: 'owner_gemini',
    }));
    setDeploymentMode('cloud');
    setModalError(null);
    setModalNotice(null);
  }

  function handleSelectPublicCloud() {
    setDraft((prev) => ({
      ...prev,
      provider: 'cloud_proxy',
    }));
    setDeploymentMode('cloud');
    setModalError(null);
    setModalNotice(null);
  }

  async function handleDetectLocalModels() {
    if (!isValidLocalSoftwareUrl(draft.ollamaBaseUrl)) {
      setModalError('本機軟體網址僅限 http://localhost 或 http://127.0.0.1。');
      return;
    }
    setDetectingOllama(true);
    setModalError(null);
    setModalNotice(null);
    try {
      const models = await detectLocalSoftwareModels(draft.ollamaBaseUrl);
      setDetectedModels(models);
      if (models.length > 0) {
        setDraft((prev) => ({
          ...prev,
          ollamaModel: models.includes(prev.ollamaModel) ? prev.ollamaModel : models[0],
        }));
        setModalNotice(`連線成功！已偵測到 ${models.length} 個本機免費模型。`);
      } else {
        setModalNotice('已連上本機 AI 軟體，但尚未偵測到模型，請手動輸入模型名稱。');
      }
    } catch (err) {
      setModalError(err instanceof Error ? err.message : '偵測本機 AI 軟體失敗。');
    } finally {
      setDetectingOllama(false);
    }
  }

  async function handlePreloadAndSave() {
    if (draft.provider === 'ollama' && !isValidLocalSoftwareUrl(draft.ollamaBaseUrl)) {
      setModalError('本機軟體網址僅限 http://localhost 或 http://127.0.0.1。');
      return;
    }
    onSaveConfig(draft);
    setWarming(true);
    setModalError(null);
    setModalNotice(null);
    try {
      const authToken =
        draft.provider === 'owner_gemini' ? await onGetAuthToken() : null;
      await preloadFreeAiEngine(draft, onProgress, authToken);
      setModalNotice(
        draft.provider === 'owner_gemini'
          ? '專屬 Gemini API 通道驗證通過，已立即套用！'
          : draft.provider === 'cloud_proxy'
            ? '公共雲端 AI 通道連線成功，已立即套用！'
            : `已就緒！目前使用 [${selectedEntry.tier}級] ${selectedEntry.name}，無限暢聊零 API 消耗。`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '載入 AI 引擎失敗。';
      setModalError(msg);
      onProgress({ state: 'error', progress: 0, text: msg });
    } finally {
      setWarming(false);
    }
  }

  function handleSaveOnly() {
    if (draft.provider === 'ollama' && !isValidLocalSoftwareUrl(draft.ollamaBaseUrl)) {
      setModalError('本機軟體網址僅限 http://localhost 或 http://127.0.0.1。');
      return;
    }
    onSaveConfig(draft);
    onClose();
  }

  const warmReady = isEngineWarm(draft);
  const topSelected = isEntrySelected(topRecommendedEntry);
  const topTierMeta = AI_TIER_META[topRecommendedEntry.tier];
  const currentSelectedTitle = isOwnerApiSelected
    ? '[雲端專屬] Gemini 4 Hydrogen'
    : isPublicCloudSelected
      ? `[雲端方案] ${publicCloudStatus.model || '公共雲端 AI'}`
      : `[${selectedEntry.tier} 級·本地] ${selectedEntry.name}`;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/82 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="免費 AI 引擎分級挑選中心"
    >
      <div className="w-full max-w-4xl bg-[#131519] border border-white/10 rounded-2xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-white/[0.07] flex items-start justify-between gap-4 shrink-0">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#E5A93C] mb-1">
              <span className="inline-flex items-center gap-1">
                <Zap className="w-3.5 h-3.5" />
                <span>100% 免費開源 · 零 API 消耗</span>
              </span>
              <span className="text-white/25" aria-hidden="true">
                |
              </span>
              <span className="inline-flex items-center gap-1 text-[#A0A6B1]">
                <Gauge className="w-3.5 h-3.5 text-[#E5A93C]" />
                <span>
                  {hasWebGpu
                    ? '此裝置支援 WebGPU 硬體加速（S / A / B / C 級皆可執行）'
                    : '未偵測到 WebGPU（建議選 C 級通用 CPU 模式或 S 級本機 Ollama）'}
                </span>
              </span>
            </div>
            <h2 className="text-xl font-semibold text-[#F4F5F7]">
              AI 運算方案選擇：雲端方案／下載至本地使用
            </h2>
            <p className="text-xs text-[#8F96A3] mt-1 leading-relaxed">
              自由選擇「下載開源 AI 至本地使用（100% 免費離線、對話不離開裝置）」或「雲端 AI 方案（免下載模型檔案、不佔硬體空間）」。
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉視窗"
            className="p-2 text-[#8F96A3] hover:text-[#F4F5F7] rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Deployment Mode Switcher (Local Download vs Cloud AI) + Tier Filter */}
        <div className="px-6 py-3.5 border-b border-white/[0.07] bg-[#0F1115] space-y-3 shrink-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setDeploymentMode('local')}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer flex items-start gap-3 ${
                deploymentMode === 'local'
                  ? 'bg-[#E5A93C]/12 border-[#E5A93C]'
                  : 'bg-[#131519] border-white/[0.08] hover:border-white/20'
              }`}
            >
              <div className="w-8 h-8 rounded-lg bg-[#E5A93C]/15 border border-[#E5A93C]/30 flex items-center justify-center shrink-0 mt-0.5">
                <HardDrive className="w-4 h-4 text-[#E5A93C]" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#F4F5F7]">
                  下載至本地使用（推薦 · 免費無限）
                </p>
                <p className="text-[11px] text-[#8F96A3] mt-0.5 leading-relaxed">
                  下載開源模型至瀏覽器或連接本機 Ollama · 100% 離線隱私、零 API 消耗
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setDeploymentMode('cloud')}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer flex items-start gap-3 ${
                deploymentMode === 'cloud'
                  ? 'bg-[#E5A93C]/12 border-[#E5A93C]'
                  : 'bg-[#131519] border-white/[0.08] hover:border-white/20'
              }`}
            >
              <div className="w-8 h-8 rounded-lg bg-[#E5A93C]/15 border border-[#E5A93C]/30 flex items-center justify-center shrink-0 mt-0.5">
                <Cloud className="w-4 h-4 text-[#E5A93C]" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#F4F5F7]">
                  雲端 AI 方案（免下載模型）
                </p>
                <p className="text-[11px] text-[#8F96A3] mt-0.5 leading-relaxed">
                  免下載數 GB 權重、不吃本機顯卡容量 · 即時雲端或系統託管運算
                </p>
              </div>
            </button>
          </div>

          {deploymentMode === 'local' && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTierFilter('ALL')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                    tierFilter === 'ALL'
                      ? 'bg-[#E5A93C] text-[#0B0C0E] font-semibold'
                      : 'bg-[#171A21] text-[#A0A6B1] hover:text-[#F4F5F7] border border-white/[0.08]'
                  }`}
                >
                  全部分級（{TIERED_AI_ENGINES.length}）
                </button>
                {TIER_ORDER.map((tier) => {
                  const count = TIERED_AI_ENGINES.filter((e) => e.tier === tier).length;
                  const active = tierFilter === tier;
                  const meta = AI_TIER_META[tier];
                  return (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setTierFilter(tier)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#E5A93C] text-[#0B0C0E] font-semibold'
                          : `bg-[#171A21] ${meta.accentText} hover:bg-[#1E222B] border border-white/[0.08]`
                      }`}
                    >
                      {tier} 級（{count}）
                    </button>
                  );
                })}
              </div>

              <span className="text-[11px] text-[#8F96A3] hidden md:inline">
                目前挑選：
                <strong className="text-[#F4F5F7] font-medium ml-1">
                  {currentSelectedTitle}
                </strong>
              </span>
            </div>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-7">
          {deploymentMode === 'cloud' && (
            <section aria-label="雲端 AI 方案" className="space-y-4">
              <div className="p-4 rounded-xl bg-[#0B0C0E] border border-white/[0.07] text-xs text-[#A0A6B1] leading-relaxed">
                <strong className="text-[#F4F5F7]">隱私與資源提醒：</strong>
                選擇雲端方案時無需下載開源權重檔案，不佔本機記憶體與儲存空間；但輸入的對話將透過 HTTPS 傳送至雲端推理服務生成回覆。若希望對話 100% 不離開你的裝置，請改選「下載至本地使用」。
              </div>

              {/* Hidden Owner-Only Private Gemini API Slot (Strictly invisible to all non-owner accounts) */}
              {ownerApiStatus.authorized && (
                <button
                  type="button"
                  onClick={handleSelectOwnerApi}
                  className={`w-full p-5 rounded-2xl border text-left transition-all cursor-pointer space-y-3 ${
                    isOwnerApiSelected
                      ? 'bg-emerald-500/12 border-emerald-400 ring-1 ring-emerald-400/40'
                      : 'bg-[#0E1312] border-emerald-500/35 hover:border-emerald-400/70'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>擁有者專屬雲端通道 · 僅你本人可見</span>
                        </span>
                        <span className="text-white/25" aria-hidden="true">
                          ·
                        </span>
                        <span className="inline-flex items-center gap-1 text-[#A0A6B1]">
                          <KeyRound className="w-3 h-3 text-emerald-300" />
                          <span>{ownerEmail || '已驗證擁有者 Gmail'}</span>
                        </span>
                        <span className="text-white/25" aria-hidden="true">
                          ·
                        </span>
                        <span
                          className={
                            ownerApiStatus.configured ? 'text-emerald-300' : 'text-amber-300'
                          }
                        >
                          {ownerApiStatus.configured ? '雲端 API 已就緒' : '尚未設定伺服器 API 金鑰'}
                        </span>
                      </div>
                      <h3 className="text-base font-semibold text-[#F4F5F7]">
                        我的專屬 Gemini 雲端 API（Gemini 4 Hydrogen）
                      </h3>
                      <p className="text-xs text-[#C6CBD4] leading-relaxed">
                        僅在你以授權 Gmail 登入時顯示，其他任何訪客與帳號皆不可見亦無法呼叫。免下載模型，支援極速串流、完整中文記憶與上傳圖片多模態角色創作。
                      </p>
                    </div>
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-1 border ${
                        isOwnerApiSelected
                          ? 'bg-emerald-400 border-emerald-400 text-[#0B0C0E]'
                          : 'border-white/25 text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </button>
              )}

              {/* Public Cloud Open-Source AI Proxy Card (Pre-configured free public node, zero owner Gemini cost) */}
              <div
                className={`p-5 rounded-2xl border transition-all space-y-3 ${
                  isPublicCloudSelected
                    ? 'bg-[#E5A93C]/12 border-[#E5A93C] ring-1 ring-[#E5A93C]/40'
                    : 'bg-[#0B0C0E] border-white/[0.09]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="text-[#E5A93C] font-semibold">
                        {publicCloudStatus.isDefaultPublic
                          ? '免費公共雲端 AI（已自動就緒 · 免設定）'
                          : '公共雲端 AI 通道'}
                      </span>
                      <span className="text-white/25" aria-hidden="true">
                        ·
                      </span>
                      <span
                        className={
                          publicCloudStatus.configured ? 'text-emerald-300' : 'text-[#8F96A3]'
                        }
                      >
                        {publicCloudStatus.configured
                          ? `線上可用（${publicCloudStatus.model || 'openai-fast'}）`
                          : '檢查連線狀態中...'}
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-[#F4F5F7]">
                      免下載雲端 AI 對話（不佔空間 · 零作者 API 消耗）
                    </h3>
                    <p className="text-xs text-[#A0A6B1] leading-relaxed">
                      已內建免費公共雲端推理節點，免下載數 GB 模型檔案、手機與輕薄電腦點選即可直接聊天；與作者私人金鑰完全隔離。
                      {publicCloudStatus.isDefaultPublic
                        ? '（註：免費公共節點高峰時段可能會有約 45 秒冷卻限制，若想完全無冷卻且 100% 離線隱私，隨時可切換為「下載至本地使用」。）'
                        : ''}
                    </p>
                  </div>
                  {publicCloudStatus.configured && (
                    <button
                      type="button"
                      onClick={handleSelectPublicCloud}
                      className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isPublicCloudSelected
                          ? 'bg-[#E5A93C] text-[#0B0C0E]'
                          : 'bg-[#171A21] text-[#F4F5F7] border border-white/15 hover:border-[#E5A93C]/60'
                      }`}
                    >
                      {isPublicCloudSelected ? '已選用' : '選用雲端方案'}
                    </button>
                  )}
                </div>

                {!publicCloudStatus.configured && (
                  <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-[#8F96A3]">
                      也可立即切換為「下載至本地使用」，享 100% 免費無冷卻離線對話。
                    </span>
                    <button
                      type="button"
                      onClick={() => setDeploymentMode('local')}
                      className="px-3.5 py-2 text-xs font-semibold bg-[#E5A93C] text-[#0B0C0E] hover:bg-[#F0BA52] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      切換至本地下載免費 AI
                    </button>
                  </div>
                )}
              </div>

              {/* Zero-Download Chrome Built-in AI Option */}
              {(() => {
                const chromeEntry = TIERED_AI_ENGINES.find((e) => e.provider === 'chrome');
                if (!chromeEntry) return null;
                const selected = isEntrySelected(chromeEntry);
                return (
                  <button
                    type="button"
                    onClick={() => handleSelectEntry(chromeEntry)}
                    className={`w-full p-5 rounded-2xl border text-left transition-all cursor-pointer space-y-2 ${
                      selected
                        ? 'bg-[#E5A93C]/12 border-[#E5A93C] ring-1 ring-[#E5A93C]/40'
                        : 'bg-[#0B0C0E] border-white/[0.09] hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="text-sky-300 font-semibold">免手動下載 · 系統託管</span>
                          <span className="text-white/25" aria-hidden="true">
                            ·
                          </span>
                          <span className={hasChromeAi ? 'text-emerald-300' : 'text-[#8F96A3]'}>
                            {hasChromeAi ? '此瀏覽器已支援' : '目前瀏覽器未啟用'}
                          </span>
                        </div>
                        <h3 className="text-base font-semibold text-[#F4F5F7]">
                          {chromeEntry.name}
                        </h3>
                        <p className="text-xs text-[#A0A6B1] leading-relaxed">
                          {chromeEntry.summary}
                        </p>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-1 border ${
                          selected
                            ? 'bg-[#E5A93C] border-[#E5A93C] text-[#0B0C0E]'
                            : 'border-white/20 text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </button>
                );
              })()}
            </section>
          )}

          {deploymentMode === 'local' && (
            <>
          {/* Featured Top-Most Recommendation Hero Card (Visible to Everyone) */}
          <section
            aria-label="最推薦 AI"
            className="p-5 rounded-2xl bg-gradient-to-br from-[#1C1810] via-[#131519] to-[#0B0C0E] border border-[#E5A93C]/60 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#E5A93C] text-[#0B0C0E] text-[11px] font-bold">
                    <Sparkles className="w-3 h-3" />
                    <span>最推薦 AI</span>
                  </span>
                  <span
                    className={`px-2 py-0.5 text-[11px] font-bold rounded border ${topTierMeta.accentBg} ${topTierMeta.accentText} ${topTierMeta.accentBorder}`}
                  >
                    {topRecommendedEntry.tier} 級
                  </span>
                  <span className="text-xs text-[#E5A93C] font-medium">
                    {topRecommendedEntry.badge}
                  </span>
                  <span className="text-[11px] text-[#8F96A3]">
                    · {topRecommendedEntry.family}
                  </span>
                </div>

                <h3 className="text-lg font-semibold text-[#F4F5F7] leading-snug">
                  {topRecommendedEntry.name}
                </h3>

                {detectingDevice ? (
                  <p className="text-xs text-[#F4D38B] flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    <span>正在檢測此裝置的 WebGPU 顯存、記憶體與本機 AI 環境...</span>
                  </p>
                ) : deviceRecommendation ? (
                  <div className="space-y-1">
                    <p className="text-xs text-[#E5E7EB] leading-relaxed">
                      {deviceRecommendation.reason}
                    </p>
                    <p className="text-[11px] text-[#8F96A3]">
                      裝置檢測結果：{deviceRecommendation.hardwareSummary}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-[#C6CBD4] leading-relaxed">
                    {topRecommendedEntry.summary}
                  </p>
                )}
              </div>

              <div className="flex flex-row sm:flex-col items-stretch gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleUseTopRecommendedNow}
                  className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer ${
                    topSelected
                      ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/45'
                      : 'bg-[#E5A93C] text-[#0B0C0E] hover:bg-[#F0BA52]'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{topSelected ? '已選用此最推薦 AI' : '立即選用最推薦 AI'}</span>
                </button>
                <button
                  type="button"
                  disabled={detectingDevice}
                  onClick={() => void onRunDeviceDetect(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#D1D5DB] hover:text-[#F4F5F7] bg-[#131519] hover:bg-[#1B1F27] border border-white/12 rounded-xl transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  {detectingDevice ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ScanSearch className="w-3.5 h-3.5 text-[#E5A93C]" />
                  )}
                  <span>重新檢測裝置</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 pt-3 border-t border-white/[0.08] items-center">
              <div className="sm:col-span-7 grid grid-cols-3 gap-3">
                <ScoreBar label="中文扮演" value={topRecommendedEntry.scores.roleplay} />
                <ScoreBar label="劇情深度" value={topRecommendedEntry.scores.depth} />
                <ScoreBar label="回應速度" value={topRecommendedEntry.scores.speed} />
              </div>
              <div className="sm:col-span-5 text-[11px] text-[#A0A6B1] space-y-1 sm:border-l sm:border-white/[0.08] sm:pl-4">
                <p className="inline-flex items-center gap-1.5 text-[#F4F5F7]">
                  <Cpu className="w-3.5 h-3.5 text-[#E5A93C] shrink-0" />
                  <span>{topRecommendedEntry.vramLabel}</span>
                </p>
                <p className="text-[#8F96A3]">{topRecommendedEntry.hardwareHint}</p>
              </div>
            </div>
          </section>

          {/* Hidden Owner-Only Private Gemini API Slot (Strictly invisible to all non-owner accounts) */}
          {ownerApiStatus.authorized && (
            <section aria-label="擁有者專屬隱藏 API 通道">
              <button
                type="button"
                onClick={handleSelectOwnerApi}
                className={`w-full p-5 rounded-2xl border text-left transition-all cursor-pointer space-y-3 ${
                  isOwnerApiSelected
                    ? 'bg-emerald-500/12 border-emerald-400 ring-1 ring-emerald-400/40'
                    : 'bg-[#0E1312] border-emerald-500/35 hover:border-emerald-400/70'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 text-[11px] font-semibold">
                        <ShieldCheck className="w-3 h-3" />
                        <span>專屬隱藏位子 · 僅你本人可見</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#A0A6B1]">
                        <KeyRound className="w-3 h-3 text-emerald-300" />
                        <span>{ownerEmail || '已驗證擁有者 Gmail'}</span>
                      </span>
                      <span
                        className={`text-[11px] font-medium ${
                          ownerApiStatus.configured ? 'text-emerald-300' : 'text-amber-300'
                        }`}
                      >
                        · {ownerApiStatus.configured ? '雲端 API 已就緒' : '尚未設定伺服器 API 金鑰'}
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-[#F4F5F7]">
                      我的專屬 Gemini API（Gemini 4 Hydrogen 雲端極速版）
                    </h3>
                    <p className="text-xs text-[#C6CBD4] leading-relaxed">
                      此選項僅在你使用授權 Gmail 登入時才會顯示，其他任何訪客與帳號都完全看不到也無法呼叫。啟用後由伺服器直接呼叫你的 Gemini API，享有極速串流、完整中文長線記憶與上傳圖片多模態角色分析。
                    </p>
                  </div>

                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-1 border ${
                      isOwnerApiSelected
                        ? 'bg-emerald-400 border-emerald-400 text-[#0B0C0E]'
                        : 'border-white/25 text-transparent'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            </section>
          )}

          {/* Full S / A / B / C Tiered Engine Catalog */}
          {visibleTiers.map((tier) => {
            const meta = AI_TIER_META[tier];
            const items = TIERED_AI_ENGINES.filter((e) => e.tier === tier);
            return (
              <section key={tier} aria-label={meta.label} className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 pb-2 border-b border-white/[0.07]">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`inline-flex items-center justify-center w-7 h-7 rounded-lg text-xs font-bold border ${meta.accentBg} ${meta.accentText} ${meta.accentBorder}`}
                    >
                      {tier}
                    </span>
                    <h3 className="text-sm font-semibold text-[#F4F5F7]">{meta.label}</h3>
                  </div>
                  <p className="text-xs text-[#8F96A3]">{meta.subtitle}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {items.map((entry) => {
                    const selected = isEntrySelected(entry);
                    const chromeUnavailable = entry.provider === 'chrome' && !hasChromeAi;
                    const compat = deviceRecommendation?.compatibilityMap[entry.id];
                    const compatMeta = compat ? COMPAT_BADGE[compat] : null;
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => handleSelectEntry(entry)}
                        className={`p-4 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                          selected
                            ? 'bg-[#E5A93C]/12 border-[#E5A93C] ring-1 ring-[#E5A93C]/40'
                            : 'bg-[#0B0C0E] border-white/[0.09] hover:border-white/25'
                        }`}
                      >
                        <div className="space-y-2.5 w-full">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5 mb-1">
                                <span
                                  className={`px-1.5 py-0.5 text-[10px] font-bold rounded border ${meta.accentBg} ${meta.accentText} ${meta.accentBorder}`}
                                >
                                  {entry.tier} 級
                                </span>
                                {compatMeta && (
                                  <span
                                    className={`px-1.5 py-0.5 text-[10px] rounded ${compatMeta.className}`}
                                  >
                                    {compatMeta.label}
                                  </span>
                                )}
                                <span className="text-[11px] text-[#8F96A3]">
                                  {entry.family}
                                </span>
                                <span className="text-[11px] text-[#E5A93C]">
                                  · {entry.badge}
                                </span>
                              </div>
                              <h4 className="text-sm font-semibold text-[#F4F5F7] leading-snug">
                                {entry.name}
                              </h4>
                            </div>

                            <span
                              className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 border ${
                                selected
                                  ? 'bg-[#E5A93C] border-[#E5A93C] text-[#0B0C0E]'
                                  : 'border-white/20 text-transparent'
                              }`}
                            >
                              <Check className="w-3.5 h-3.5" />
                            </span>
                          </div>

                          <p className="text-xs text-[#C6CBD4] leading-relaxed">
                            {entry.summary}
                          </p>

                          {/* 3-metric benchmark bars */}
                          <div className="grid grid-cols-3 gap-2.5 pt-1">
                            <ScoreBar label="中文扮演" value={entry.scores.roleplay} />
                            <ScoreBar label="劇情深度" value={entry.scores.depth} />
                            <ScoreBar label="回應速度" value={entry.scores.speed} />
                          </div>
                        </div>

                        <div className="pt-2.5 border-t border-white/[0.06] space-y-1 text-[11px] w-full">
                          <div className="flex flex-wrap items-center justify-between gap-1 text-[#A0A6B1]">
                            <span className="inline-flex items-center gap-1">
                              <Cpu className="w-3 h-3 text-[#E5A93C]" />
                              {entry.vramLabel}
                            </span>
                            <span className="text-[#7D8492]">{entry.hardwareHint}</span>
                          </div>
                          <p className="text-emerald-300/90 leading-relaxed">
                            優點：{entry.strengths}
                          </p>
                          <p className="text-[#8F96A3] leading-relaxed">
                            注意：{entry.caveats}
                            {chromeUnavailable ? '（目前瀏覽器尚未偵測到 Chrome 內建 AI）' : ''}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}

          {/* Inline Ollama / LM Studio connection settings when S-tier Local Software is selected */}
          {draft.provider === 'ollama' && (
            <div className="p-5 rounded-xl bg-[#0B0C0E] border border-[#E5A93C]/40 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#F4F5F7]">
                  <Terminal className="w-4 h-4 text-[#E5A93C]" />
                  <span>本機免費 AI 軟體連線設定（Ollama / LM Studio）</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, ollamaBaseUrl: 'http://localhost:11434' }))
                    }
                    className="px-2.5 py-1 text-[11px] text-[#D1D5DB] bg-[#171A21] hover:bg-[#1E222B] border border-white/10 rounded-md cursor-pointer"
                  >
                    Ollama (:11434)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, ollamaBaseUrl: 'http://localhost:1234' }))
                    }
                    className="px-2.5 py-1 text-[11px] text-[#D1D5DB] bg-[#171A21] hover:bg-[#1E222B] border border-white/10 rounded-md cursor-pointer"
                  >
                    LM Studio (:1234)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="local-ai-url"
                    className="block text-[11px] text-[#A0A6B1] mb-1.5"
                  >
                    本機服務位址（僅限 localhost）
                  </label>
                  <input
                    id="local-ai-url"
                    type="text"
                    value={draft.ollamaBaseUrl}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, ollamaBaseUrl: e.target.value }))
                    }
                    placeholder="http://localhost:11434"
                    className="w-full px-3 py-2 text-xs bg-[#131519] border border-white/10 rounded-lg text-[#F4F5F7] focus:outline-none focus:border-[#E5A93C]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="local-ai-model"
                    className="block text-[11px] text-[#A0A6B1] mb-1.5"
                  >
                    本機模型名稱
                  </label>
                  <input
                    id="local-ai-model"
                    type="text"
                    value={draft.ollamaModel}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, ollamaModel: e.target.value }))
                    }
                    placeholder="例如 qwen2.5:7b 或 deepseek-r1:8b"
                    className="w-full px-3 py-2 text-xs bg-[#131519] border border-white/10 rounded-lg text-[#F4F5F7] focus:outline-none focus:border-[#E5A93C]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={detectingOllama}
                  onClick={() => void handleDetectLocalModels()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#E5A93C] border border-[#E5A93C]/40 hover:bg-[#E5A93C]/10 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  {detectingOllama ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )}
                  <span>自動偵測已安裝模型</span>
                </button>
                {detectedModels.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {detectedModels.slice(0, 8).map((name) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, ollamaModel: name }))}
                        className={`px-2.5 py-1 text-[11px] rounded-md border cursor-pointer ${
                          draft.ollamaModel === name
                            ? 'bg-[#E5A93C] text-[#0B0C0E] border-[#E5A93C] font-semibold'
                            : 'bg-[#131519] text-[#D1D5DB] border-white/10 hover:border-white/25'
                        }`}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <p className="text-[11px] text-[#7D8492] leading-relaxed">
                Ollama 啟動指令：
                <code className="px-1.5 py-0.5 rounded bg-white/[0.07] text-[#F4F5F7] mx-1">
                  OLLAMA_ORIGINS=* ollama serve
                </code>
                ，推薦下載中文旗艦模型
                <code className="px-1.5 py-0.5 rounded bg-white/[0.07] text-[#F4F5F7] mx-1">
                  ollama pull qwen2.5:7b
                </code>
                。
              </p>
            </div>
          )}
            </>
          )}

          {/* Live loading progress bar */}
          {(warming || progress.state === 'loading') && (
            <div className="p-4 rounded-xl bg-[#0B0C0E] border border-[#E5A93C]/35 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#F4D38B] font-medium truncate pr-2">
                  {progress.text || '正在載入所選免費開源模型...'}
                </span>
                <span className="text-[#E5A93C] font-semibold tabular-nums shrink-0">
                  {progress.progress}%
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full bg-[#E5A93C] transition-all duration-300"
                  style={{ width: `${Math.max(4, progress.progress)}%` }}
                />
              </div>
            </div>
          )}

          {modalNotice && (
            <div className="p-3.5 rounded-xl bg-[#E5A93C]/12 border border-[#E5A93C]/35 text-xs text-[#F4D38B] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#E5A93C]" />
              <span>{modalNotice}</span>
            </div>
          )}

          {modalError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-950/50 border border-rose-500/30 text-xs text-rose-200 leading-relaxed"
            >
              {modalError}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-white/[0.07] bg-[#101216] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-[#8F96A3] min-w-0">
            <span className="text-[#F4F5F7] font-medium">{currentSelectedTitle}</span>
            <span className="mx-1.5 text-white/20">·</span>
            <span>
              {isOwnerApiSelected || isPublicCloudSelected
                ? '雲端方案 · 免下載即時連線'
                : warmReady
                  ? '已於本機快取就緒'
                  : '點擊預載或開始聊天時自動下載至本機快取'}
            </span>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={warming}
              onClick={() => void handlePreloadAndSave()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#E5A93C] border border-[#E5A93C]/45 hover:bg-[#E5A93C]/10 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            >
              {warming ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>
                {draft.provider === 'ollama' || isOwnerApiSelected || isPublicCloudSelected
                  ? '測試連線並套用'
                  : '立即下載預載至本機'}
              </span>
            </button>
            <button
              type="button"
              disabled={warming}
              onClick={handleSaveOnly}
              className="px-5 py-2 text-xs font-semibold bg-[#E5A93C] text-[#0B0C0E] hover:bg-[#F0BA52] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            >
              套用並關閉
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
