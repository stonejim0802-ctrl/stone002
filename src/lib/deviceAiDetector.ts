/**
 * Device Hardware Capability Probe & Automatic Free AI Recommender.
 *
 * Automatically runs when the user downloads/installs the PWA App (or opens
 * the installed standalone App) and inspects real WebGPU adapter limits,
 * shader-f16 support, system RAM, CPU cores, browser storage quota, Chrome
 * Built-in AI, and local Ollama availability to match the optimal S/A/B/C AI.
 */
import {
  TIERED_AI_ENGINES,
  detectChromeBuiltInAi,
  detectLocalSoftwareModels,
  type FreeAiConfig,
  type TieredAiEngineEntry,
} from './freeAiEngine';

export type EngineCompatibility = 'best' | 'compatible' | 'heavy' | 'unavailable';

export interface DeviceHardwareProfile {
  isInstalledApp: boolean;
  isMobile: boolean;
  hasWebGpu: boolean;
  hasShaderF16: boolean;
  gpuName: string | null;
  maxBufferSizeMb: number | null;
  deviceMemoryGb: number | null;
  cpuCores: number | null;
  storageAvailableGb: number | null;
  hasChromeBuiltInAi: boolean;
  ollamaModels: string[];
}

export interface DeviceAiRecommendation {
  profile: DeviceHardwareProfile;
  recommendedEntry: TieredAiEngineEntry;
  recommendedConfig: FreeAiConfig;
  compatibilityMap: Record<string, EngineCompatibility>;
  hardwareSummary: string;
  reason: string;
  detectedAtMs: number;
}

const MANUAL_CHOICE_KEY = 'lumina_ai_manual_choice_v1';
const AUTO_DETECT_DONE_KEY = 'lumina_pwa_auto_detect_done_v1';

export function isRunningAsInstalledApp(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: window-controls-overlay)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true
    );
  } catch {
    return false;
  }
}

export function hasUserManuallyChosenAi(): boolean {
  try {
    return window.localStorage.getItem(MANUAL_CHOICE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markUserManuallyChosenAi(): void {
  try {
    window.localStorage.setItem(MANUAL_CHOICE_KEY, '1');
  } catch {
    // Ignore
  }
}

export function hasCompletedAppAutoDetect(): boolean {
  try {
    return window.localStorage.getItem(AUTO_DETECT_DONE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markCompletedAppAutoDetect(): void {
  try {
    window.localStorage.setItem(AUTO_DETECT_DONE_KEY, '1');
  } catch {
    // Ignore
  }
}

async function probeLocalOllamaFast(): Promise<string[]> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 650);
    try {
      const res = await fetch('http://localhost:11434/api/tags', {
        method: 'GET',
        signal: controller.signal,
      });
      if (!res.ok) return [];
      const data = (await res.json()) as { models?: Array<{ name?: string; model?: string }> };
      if (!Array.isArray(data.models)) return [];
      return data.models.map((m) => m.name || m.model || '').filter(Boolean);
    } finally {
      window.clearTimeout(timer);
    }
  } catch {
    return [];
  }
}

interface GpuAdapterLike {
  features?: { has: (name: string) => boolean };
  limits?: { maxBufferSize?: number };
  info?: { description?: string; device?: string; vendor?: string };
}

interface NavigatorGpuLike {
  requestAdapter: (opts?: { powerPreference?: string }) => Promise<GpuAdapterLike | null>;
}

export async function detectDeviceHardwareProfile(): Promise<DeviceHardwareProfile> {
  const isInstalledApp = isRunningAsInstalledApp();
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent.toLowerCase() : '';
  const isMobile =
    /android|iphone|ipad|ipod|mobile/i.test(ua) ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(pointer: coarse)').matches &&
      window.innerWidth < 1024);

  const navAny = navigator as unknown as {
    gpu?: NavigatorGpuLike;
    deviceMemory?: number;
    hardwareConcurrency?: number;
    storage?: { estimate?: () => Promise<{ quota?: number; usage?: number }> };
  };

  const deviceMemoryGb =
    typeof navAny.deviceMemory === 'number' && navAny.deviceMemory > 0
      ? navAny.deviceMemory
      : null;
  const cpuCores =
    typeof navAny.hardwareConcurrency === 'number' && navAny.hardwareConcurrency > 0
      ? navAny.hardwareConcurrency
      : null;

  let hasWebGpu = false;
  let hasShaderF16 = false;
  let gpuName: string | null = null;
  let maxBufferSizeMb: number | null = null;

  if (navAny.gpu && typeof navAny.gpu.requestAdapter === 'function') {
    try {
      const adapter = await navAny.gpu.requestAdapter({ powerPreference: 'high-performance' });
      if (adapter) {
        hasWebGpu = true;
        hasShaderF16 = Boolean(adapter.features?.has('shader-f16'));
        if (typeof adapter.limits?.maxBufferSize === 'number') {
          maxBufferSizeMb = Math.round(adapter.limits.maxBufferSize / (1024 * 1024));
        }
        const info = adapter.info;
        const candidateName = info?.description || info?.device || info?.vendor || '';
        if (candidateName.trim()) {
          gpuName = candidateName.trim().slice(0, 48);
        }
      }
    } catch {
      hasWebGpu = false;
    }
  }

  let storageAvailableGb: number | null = null;
  if (navAny.storage && typeof navAny.storage.estimate === 'function') {
    try {
      const est = await navAny.storage.estimate();
      if (typeof est.quota === 'number') {
        const freeBytes = Math.max(0, est.quota - (est.usage ?? 0));
        storageAvailableGb = Math.round((freeBytes / (1024 ** 3)) * 10) / 10;
      }
    } catch {
      storageAvailableGb = null;
    }
  }

  const [hasChromeBuiltInAi, ollamaModels] = await Promise.all([
    detectChromeBuiltInAi(),
    !isMobile ? probeLocalOllamaFast() : Promise.resolve([]),
  ]);

  return {
    isInstalledApp,
    isMobile,
    hasWebGpu,
    hasShaderF16,
    gpuName,
    maxBufferSizeMb,
    deviceMemoryGb,
    cpuCores,
    storageAvailableGb,
    hasChromeBuiltInAi,
    ollamaModels,
  };
}

function findEntryById(id: string): TieredAiEngineEntry {
  return TIERED_AI_ENGINES.find((e) => e.id === id) ?? TIERED_AI_ENGINES[0];
}

function parseApproxVramGb(vramLabel: string): number {
  const match = vramLabel.match(/(\d+(?:\.\d+)?)\s*GB/i);
  return match ? Number(match[1]) : 1.5;
}

export function evaluateDeviceAiRecommendation(
  profile: DeviceHardwareProfile,
  currentOllamaBaseUrl = 'http://localhost:11434'
): DeviceAiRecommendation {
  const effectiveRamGb = profile.deviceMemoryGb ?? (profile.isMobile ? 4 : 8);
  const freeStorageGb = profile.storageAvailableGb ?? (profile.isMobile ? 3 : 10);
  const webgpuF16Ready = profile.hasWebGpu && profile.hasShaderF16;

  // Decide optimal entry ID based on real hardware signals
  let bestEntryId: string;
  let reason: string;
  let ollamaModelChoice = 'qwen2.5:7b';

  if (profile.ollamaModels.length > 0) {
    bestEntryId = 'ollama_local';
    const preferred =
      profile.ollamaModels.find((m) => /qwen2\.5|qwen3|deepseek/i.test(m)) ??
      profile.ollamaModels[0];
    ollamaModelChoice = preferred;
    reason = `偵測到你的電腦正在執行本機免費軟體 Ollama（已安裝 ${preferred}），直接啟用 S 級滿血大模型，效能最強且零 API 消耗。`;
  } else if (webgpuF16Ready) {
    const highEndDesktop =
      !profile.isMobile &&
      effectiveRamGb >= 8 &&
      freeStorageGb >= 9 &&
      (profile.maxBufferSizeMb === null || profile.maxBufferSizeMb >= 2048);

    const midDesktop =
      !profile.isMobile &&
      effectiveRamGb >= 6 &&
      freeStorageGb >= 4.5 &&
      (profile.maxBufferSizeMb === null || profile.maxBufferSizeMb >= 1024);

    const mobileStrong =
      profile.isMobile &&
      effectiveRamGb >= 6 &&
      freeStorageGb >= 3;

    if (highEndDesktop) {
      bestEntryId = 'webllm_qwen25_7b';
      reason =
        '偵測到高規格桌面裝置（支援 WebGPU FP16、充裕記憶體與快取空間），已自動為你匹配 S 級「Qwen2.5 7B Instruct」，中文角色扮演與長線劇情表現最頂尖。';
    } else if (midDesktop) {
      bestEntryId = 'webllm_qwen25_3b';
      reason =
        '偵測到標準電腦裝置且支援 WebGPU 硬體加速，已自動匹配 A 級「Qwen2.5 3B Instruct」，兼具優秀中文文筆與流暢回應速度。';
    } else if (!profile.isMobile || mobileStrong) {
      bestEntryId = 'webllm_qwen25_15b';
      reason =
        '偵測到支援 WebGPU 加速的行動／輕薄裝置，已自動匹配 B 級「Qwen2.5 1.5B Instruct」，載入迅速、回應流暢且不易佔滿記憶體。';
    } else {
      bestEntryId = 'webllm_qwen25_05b';
      reason =
        '偵測到精簡記憶體行動裝置（支援 WebGPU），已自動匹配 C 級「Qwen2.5 0.5B 極速迷你版」，確保快速載入並穩定不閃退。';
    }
  } else if (profile.hasChromeBuiltInAi) {
    bestEntryId = 'chrome_builtin';
    reason =
      '偵測到瀏覽器已啟用 Chrome 內建裝置端 AI（Gemini Nano），已自動選用零下載即時啟動模式。';
  } else {
    bestEntryId = 'wasm_qwen25_05b';
    reason = profile.hasWebGpu
      ? '此裝置的 WebGPU 未支援 FP16 著色器，已自動切換至 C 級「Qwen2.5 0.5B CPU 通用版（WASM）」，確保穩定相容。'
      : '此裝置／瀏覽器未開啟 WebGPU 硬體加速，已自動匹配 C 級「Qwen2.5 0.5B CPU 通用版（WASM）」，無需顯示卡也能免費暢聊。';
  }

  const recommendedEntry = findEntryById(bestEntryId);
  const recommendedConfig: FreeAiConfig = {
    provider: recommendedEntry.provider,
    webllmModel:
      recommendedEntry.provider === 'webllm' && recommendedEntry.modelId
        ? recommendedEntry.modelId
        : 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC',
    ollamaBaseUrl: currentOllamaBaseUrl,
    ollamaModel: ollamaModelChoice,
  };

  // Build per-engine compatibility map for all 16 tiered engines
  const compatibilityMap: Record<string, EngineCompatibility> = {};
  for (const entry of TIERED_AI_ENGINES) {
    if (entry.id === recommendedEntry.id) {
      compatibilityMap[entry.id] = 'best';
      continue;
    }

    if (entry.provider === 'ollama') {
      compatibilityMap[entry.id] = profile.isMobile
        ? 'unavailable'
        : profile.ollamaModels.length > 0
          ? 'compatible'
          : 'compatible';
      continue;
    }

    if (entry.provider === 'chrome') {
      compatibilityMap[entry.id] = profile.hasChromeBuiltInAi ? 'compatible' : 'unavailable';
      continue;
    }

    if (entry.provider === 'wasm') {
      compatibilityMap[entry.id] = 'compatible';
      continue;
    }

    // WebLLM WebGPU models
    if (!webgpuF16Ready) {
      compatibilityMap[entry.id] = 'unavailable';
      continue;
    }

    const needGb = parseApproxVramGb(entry.vramLabel);
    if (profile.isMobile) {
      if (needGb <= 1.8 && effectiveRamGb >= 4) {
        compatibilityMap[entry.id] = 'compatible';
      } else if (needGb <= 2.6 && effectiveRamGb >= 6) {
        compatibilityMap[entry.id] = 'heavy';
      } else {
        compatibilityMap[entry.id] = 'heavy';
      }
    } else {
      if (needGb <= 2.6) {
        compatibilityMap[entry.id] = 'compatible';
      } else if (needGb <= 4.0) {
        compatibilityMap[entry.id] =
          effectiveRamGb >= 6 && freeStorageGb >= 4 ? 'compatible' : 'heavy';
      } else {
        compatibilityMap[entry.id] =
          effectiveRamGb >= 8 &&
          freeStorageGb >= 8 &&
          (profile.maxBufferSizeMb === null || profile.maxBufferSizeMb >= 2048)
            ? 'compatible'
            : 'heavy';
      }
    }
  }

  // Human-readable hardware summary
  const summaryParts: string[] = [];
  summaryParts.push(profile.isMobile ? '行動裝置' : '電腦裝置');
  if (webgpuF16Ready) {
    summaryParts.push(profile.gpuName ? `WebGPU (${profile.gpuName})` : 'WebGPU FP16 加速');
  } else if (profile.hasWebGpu) {
    summaryParts.push('WebGPU（無 FP16）');
  } else {
    summaryParts.push('純 CPU 模式');
  }
  if (profile.deviceMemoryGb) {
    summaryParts.push(`記憶體約 ${profile.deviceMemoryGb} GB`);
  }
  if (profile.cpuCores) {
    summaryParts.push(`${profile.cpuCores} 核心`);
  }
  if (profile.storageAvailableGb !== null) {
    summaryParts.push(`可用快取 ${profile.storageAvailableGb} GB`);
  }
  if (profile.ollamaModels.length > 0) {
    summaryParts.push(`本機 Ollama 已連線`);
  }

  return {
    profile,
    recommendedEntry,
    recommendedConfig,
    compatibilityMap,
    hardwareSummary: summaryParts.join(' · '),
    reason,
    detectedAtMs: Date.now(),
  };
}

export async function runFullDeviceAiDetection(
  currentOllamaBaseUrl = 'http://localhost:11434'
): Promise<DeviceAiRecommendation> {
  const profile = await detectDeviceHardwareProfile();
  // If user configured a custom localhost port and standard 11434 wasn't found, test theirs too
  if (
    !profile.isMobile &&
    profile.ollamaModels.length === 0 &&
    currentOllamaBaseUrl !== 'http://localhost:11434'
  ) {
    try {
      const customModels = await detectLocalSoftwareModels(currentOllamaBaseUrl);
      profile.ollamaModels = customModels;
    } catch {
      // Ignore unreachable custom local server
    }
  }
  return evaluateDeviceAiRecommendation(profile, currentOllamaBaseUrl);
}
