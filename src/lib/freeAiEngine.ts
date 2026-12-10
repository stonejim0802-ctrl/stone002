/**
 * 100% Free Local & Open-Source AI Engine (ZERO owner API usage).
 *
 * Includes a benchmark-backed S / A / B / C tiered catalog of genuinely runnable
 * free engines (WebLLM WebGPU, Transformers.js WASM CPU, Ollama / LM Studio local
 * software, and Chrome Built-in AI) so every user can pick the exact tier & model
 * that matches their hardware and storytelling preference.
 */
import type { AppLanguage } from '../contexts/LanguageContext';
import {
  CHARACTER_CATEGORIES,
  CHARACTER_GENDERS,
  type CharacterCategory,
  type CharacterGender,
  type CharacterProfile,
  type SceneMood,
  type UserPreferences,
} from '../types/character';

export type FreeAiProvider =
  | 'webllm'
  | 'wasm'
  | 'ollama'
  | 'chrome'
  | 'cloud_proxy'
  | 'owner_gemini';
export type AiEngineTier = 'S' | 'A' | 'B' | 'C';

export interface OwnerGeminiStatus {
  authorized: boolean;
  configured: boolean;
}

export interface PublicCloudAiStatus {
  configured: boolean;
  model: string;
  isDefaultPublic?: boolean;
}

export async function checkPublicCloudAiStatus(): Promise<PublicCloudAiStatus> {
  try {
    const res = await fetch('/api/cloud-ai/status', { method: 'GET' });
    if (!res.ok) return { configured: false, model: '', isDefaultPublic: false };
    const data = (await res.json()) as Partial<PublicCloudAiStatus>;
    return {
      configured: data.configured === true,
      model: typeof data.model === 'string' ? data.model : '',
      isDefaultPublic: data.isDefaultPublic === true,
    };
  } catch {
    return { configured: false, model: '', isDefaultPublic: false };
  }
}

export async function checkOwnerGeminiStatus(idToken: string): Promise<OwnerGeminiStatus> {
  if (!idToken) return { authorized: false, configured: false };
  try {
    const res = await fetch('/api/owner-ai/status', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    });
    if (!res.ok) return { authorized: false, configured: false };
    const data = (await res.json()) as Partial<OwnerGeminiStatus>;
    return {
      authorized: data.authorized === true,
      configured: data.configured === true,
    };
  } catch {
    return { authorized: false, configured: false };
  }
}

export interface FreeAiConfig {
  provider: FreeAiProvider;
  webllmModel: string;
  ollamaBaseUrl: string;
  ollamaModel: string;
}

export interface FreeAiProgress {
  state: 'idle' | 'loading' | 'ready' | 'error';
  progress: number; // 0 to 100
  text: string;
  modelLabel?: string;
}

export interface TieredAiEngineEntry {
  id: string;
  tier: AiEngineTier;
  provider: FreeAiProvider;
  modelId?: string; // Exact verified @mlc-ai/web-llm model_id when provider === 'webllm'
  name: string;
  family: string;
  badge: string;
  vramLabel: string;
  hardwareHint: string;
  scores: {
    roleplay: number; // 1–5
    depth: number; // 1–5
    speed: number; // 1–5
  };
  summary: string;
  strengths: string;
  caveats: string;
  recommended?: boolean;
}

export const AI_TIER_META: Record<
  AiEngineTier,
  {
    label: string;
    subtitle: string;
    accentText: string;
    accentBg: string;
    accentBorder: string;
  }
> = {
  S: {
    label: 'S 級｜旗艦沉浸',
    subtitle: '文筆細膩、人設還原度與劇情深度最高（需獨顯 6–8GB+ 或本機軟體）',
    accentText: 'text-[#F6C85F]',
    accentBg: 'bg-[#E5A93C]/18',
    accentBorder: 'border-[#E5A93C]/60',
  },
  A: {
    label: 'A 級｜均衡推薦',
    subtitle: '中文角色扮演與反應速度最平衡，主流筆電／桌機首選',
    accentText: 'text-emerald-300',
    accentBg: 'bg-emerald-500/15',
    accentBorder: 'border-emerald-400/45',
  },
  B: {
    label: 'B 級｜輕快流暢',
    subtitle: '載入迅速、40–80 字／秒高流暢度，一般輕薄筆電即可暢聊',
    accentText: 'text-sky-300',
    accentBg: 'bg-sky-500/15',
    accentBorder: 'border-sky-400/45',
  },
  C: {
    label: 'C 級｜極簡相容',
    subtitle: '超低硬體門檻或免顯示卡純 CPU 運行，手機與舊電腦也能用',
    accentText: 'text-[#C6CBD4]',
    accentBg: 'bg-white/10',
    accentBorder: 'border-white/25',
  },
};

/**
 * Tiered catalog grounded in open-source SLM roleplay benchmarks (SocialBench,
 * InCharacter) and WebLLM 4-bit VRAM/speed profiles. Every WebLLM model_id below
 * is verified directly against the installed @mlc-ai/web-llm prebuilt registry.
 */
export const TIERED_AI_ENGINES: readonly TieredAiEngineEntry[] = [
  // --- S TIER ---
  {
    id: 'ollama_local',
    tier: 'S',
    provider: 'ollama',
    name: '本機免費 AI 軟體（Ollama / LM Studio）',
    family: 'Local Server',
    badge: '滿血大模型',
    vramLabel: '依本機模型（7B–32B+）',
    hardwareHint: '電腦安裝 Ollama 或 LM Studio',
    scores: { roleplay: 5, depth: 5, speed: 5 },
    summary: '直接連接你電腦執行的免費開源 AI 軟體，突破瀏覽器記憶體上限，支援 Qwen2.5 7B/14B、DeepSeek 等大型模型。',
    strengths: '長篇多輪記憶最穩、回應極快、可自由切換數十款開源模型',
    caveats: '需先於電腦安裝並開啟 Ollama（加設 OLLAMA_ORIGINS=*）或 LM Studio',
  },
  {
    id: 'webllm_qwen35_9b',
    tier: 'S',
    provider: 'webllm',
    modelId: 'Qwen3.5-9B-q4f16_1-MLC',
    name: 'Qwen3.5 9B（瀏覽器旗艦）',
    family: 'Alibaba Qwen',
    badge: '新世代旗艦',
    vramLabel: '約 6.4 GB VRAM',
    hardwareHint: '8GB+ 獨立顯卡／Apple Silicon Mac',
    scores: { roleplay: 5, depth: 5, speed: 3 },
    summary: '瀏覽器 WebGPU 可直跑的頂尖新世代開源模型，在多語文采、人物心理描寫與長線設定掌握上表現極為出色。',
    strengths: '繁中與多語創作細膩、情感層次豐富、極少跳脫人設',
    caveats: '首次下載體積較大，需較充裕顯卡記憶體',
  },
  {
    id: 'webllm_qwen25_7b',
    tier: 'S',
    provider: 'webllm',
    modelId: 'Qwen2.5-7B-Instruct-q4f16_1-MLC',
    name: 'Qwen2.5 7B Instruct',
    family: 'Alibaba Qwen',
    badge: '中文評測王者',
    vramLabel: '約 5.1 GB VRAM',
    hardwareHint: '6–8GB 顯卡／Apple Silicon Mac',
    scores: { roleplay: 5, depth: 5, speed: 3.5 },
    summary: '在 SocialBench 與中文角色扮演評測中公認 7B 級標竿，18T 語料原生精通華語文化、古風仙俠與細膩動作描寫。',
    strengths: '系統提示詞遵從度極高、中文語感最道地、不輕易說教拒答',
    caveats: '需具備 WebGPU 且 6GB 以上顯存／統一記憶體',
  },
  {
    id: 'webllm_deepseek_r1_7b',
    tier: 'S',
    provider: 'webllm',
    modelId: 'DeepSeek-R1-Distill-Qwen-7B-q4f16_1-MLC',
    name: 'DeepSeek-R1 Distill Qwen 7B',
    family: 'DeepSeek',
    badge: '懸疑推理專精',
    vramLabel: '約 5.1 GB VRAM',
    hardwareHint: '6–8GB 顯卡／Apple Silicon Mac',
    scores: { roleplay: 4.5, depth: 5, speed: 3 },
    summary: '結合 DeepSeek-R1 推理蒸餾與 Qwen 中文底層，適合懸疑推理、燒腦劇情與複雜世界觀互動（系統自動隱藏內部思考標籤）。',
    strengths: '邏輯嚴密、伏筆前後呼應能力強、善於深度對談',
    caveats: '因內部先推理再作答，首字等待時間略長於一般模型',
  },
  {
    id: 'webllm_hermes3_8b',
    tier: 'S',
    provider: 'webllm',
    modelId: 'Hermes-3-Llama-3.1-8B-q4f16_1-MLC',
    name: 'Hermes 3 Llama 3.1 8B',
    family: 'Nous / Meta',
    badge: '歐美敘事旗艦',
    vramLabel: '約 4.9 GB VRAM',
    hardwareHint: '6–8GB 顯卡／Apple Silicon Mac',
    scores: { roleplay: 4.5, depth: 5, speed: 3.5 },
    summary: '社群知名專為角色扮演與沉浸式敘事微調的 8B 開源模型，大幅減少傳統歐美模型的機械說教感。',
    strengths: '英文與西幻奇幻戲劇張力一流、角色口吻鮮明',
    caveats: '繁體中文地道程度略遜於同級 Qwen 系列',
  },

  // --- A TIER ---
  {
    id: 'webllm_qwen35_4b',
    tier: 'A',
    provider: 'webllm',
    modelId: 'Qwen3.5-4B-q4f16_1-MLC',
    name: 'Qwen3.5 4B',
    family: 'Alibaba Qwen',
    badge: '全能均衡',
    vramLabel: '約 3.9 GB VRAM',
    hardwareHint: '4–6GB 顯卡／主流筆電',
    scores: { roleplay: 4.5, depth: 4.5, speed: 4 },
    summary: '新世代 4B 級全能主力，在文筆質感、多語言表現與顯存需求間取得優秀平衡，適合長時間沉浸劇本。',
    strengths: '中英日韓切換順暢、對白自然有層次',
    caveats: '首次載入需下載約 2GB+ 快取權重',
  },
  {
    id: 'webllm_qwen25_3b',
    tier: 'A',
    provider: 'webllm',
    modelId: 'Qwen2.5-3B-Instruct-q4f16_1-MLC',
    name: 'Qwen2.5 3B Instruct',
    family: 'Alibaba Qwen',
    badge: '黃金標準',
    vramLabel: '約 2.5 GB VRAM',
    hardwareHint: '一般筆電／4GB VRAM',
    scores: { roleplay: 4.5, depth: 4, speed: 4.5 },
    summary: '評測公認 4B 以下中文角色扮演黃金標準，在浪漫戀愛、校園日常與動作描寫上勝過多款舊世代 7B 模型。',
    strengths: '性價比最高、中文語氣自然流暢、速度快且穩定',
    caveats: '極長對話記憶力略低於 7B/9B 旗艦模型',
  },
  {
    id: 'webllm_gemma4_e2b',
    tier: 'A',
    provider: 'webllm',
    modelId: 'gemma-4-E2B-it-q4f16_1-MLC',
    name: 'Gemma 4 E2B',
    family: 'Google Gemma',
    badge: '高密度新架構',
    vramLabel: '約 3.4 GB VRAM',
    hardwareHint: '一般筆電／4GB VRAM',
    scores: { roleplay: 4, depth: 4, speed: 4 },
    summary: 'Google 新世代開源輕量模型，單位參數推理效率優異，敘事條理清晰、多語理解表現穩健。',
    strengths: '邏輯清晰、知識面廣、日常與科幻題材表現自然',
    caveats: '中文古風與 ACG 語感略偏書面，不如 Qwen 系列地道',
  },
  {
    id: 'webllm_hermes3_3b',
    tier: 'A',
    provider: 'webllm',
    modelId: 'Hermes-3-Llama-3.2-3B-q4f16_1-MLC',
    name: 'Hermes 3 Llama 3.2 3B',
    family: 'Nous / Meta',
    badge: '英文劇情推薦',
    vramLabel: '約 2.3 GB VRAM',
    hardwareHint: '一般筆電／內顯 GPU',
    scores: { roleplay: 4, depth: 4, speed: 4.5 },
    summary: '針對角色扮演微調的輕量 3B 版本，英文對話生動自然，大幅減少官方 Llama 3.2 的生硬感。',
    strengths: '英文互動與西式奇幻／科幻風格極佳、生成速度快',
    caveats: '中文回覆偶爾帶有翻譯腔',
  },

  // --- B TIER ---
  {
    id: 'webllm_qwen25_15b',
    tier: 'B',
    provider: 'webllm',
    modelId: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC',
    name: 'Qwen2.5 1.5B Instruct',
    family: 'Alibaba Qwen',
    badge: '預設快速推薦',
    vramLabel: '約 1.6 GB VRAM',
    hardwareHint: '輕薄筆電／多數現代瀏覽器',
    scores: { roleplay: 4, depth: 3.5, speed: 5 },
    summary: '體積輕巧卻保有驚人的中文語氣與對話節奏，在一般筆電上即可達 40–80 字／秒極速串流，首次下載負擔低。',
    strengths: '載入快、回應幾乎零延遲、中文與日常戀愛表現佳',
    caveats: '超長篇多線推理時偶爾可能重複句型',
    recommended: true,
  },
  {
    id: 'webllm_qwen35_2b',
    tier: 'B',
    provider: 'webllm',
    modelId: 'Qwen3.5-2B-q4f16_1-MLC',
    name: 'Qwen3.5 2B',
    family: 'Alibaba Qwen',
    badge: '輕快多語',
    vramLabel: '約 2.2 GB VRAM',
    hardwareHint: '輕薄筆電／內顯 GPU',
    scores: { roleplay: 4, depth: 3.5, speed: 4.5 },
    summary: '新世代 2B 輕量模型，在五國語言間切換穩定，適合兼顧速度與較佳指令理解的日常遊玩。',
    strengths: '多語言平衡、體積適中、速度快',
    caveats: '比 1.5B 稍佔記憶體，長文細節略遜於 4B 以上',
  },
  {
    id: 'webllm_gemma2_jpn',
    tier: 'B',
    provider: 'webllm',
    modelId: 'gemma-2-2b-jpn-it-q4f16_1-MLC',
    name: 'Gemma 2 2B 日語專精版',
    family: 'Google Gemma',
    badge: '日文角色專精',
    vramLabel: '約 1.9 GB VRAM',
    hardwareHint: '輕薄筆電／內顯 GPU',
    scores: { roleplay: 4, depth: 3.5, speed: 4.5 },
    summary: 'Google 特別針對日語敬語、日常口語與二次元語境優化的 2B 模型，切換日語介面遊玩時特別道地。',
    strengths: '日語對話語氣自然流暢、生成速度快',
    caveats: '專攻日語與英語，中文對話請優先選擇 Qwen 系列',
  },
  {
    id: 'chrome_builtin',
    tier: 'B',
    provider: 'chrome',
    name: 'Chrome 內建裝置端 AI（Gemini Nano）',
    family: 'Google Chrome',
    badge: '免下載權重',
    vramLabel: '由 Chrome 系統託管',
    hardwareHint: '已啟用 Built-in AI 之新版 Chrome',
    scores: { roleplay: 3.5, depth: 3.5, speed: 5 },
    summary: '直接呼叫瀏覽器內建的裝置端 LanguageModel，免下載任何模型檔案，開啟即可免費離線互動。',
    strengths: '0 MB 額外下載、即時啟動、省電省空間',
    caveats: '僅支援已開啟裝置端 AI 功能之新版桌面 Chrome',
  },

  // --- C TIER ---
  {
    id: 'webllm_qwen25_05b',
    tier: 'C',
    provider: 'webllm',
    modelId: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC',
    name: 'Qwen2.5 0.5B Instruct（極速迷你）',
    family: 'Alibaba Qwen',
    badge: '極速秒下載',
    vramLabel: '約 0.9 GB VRAM',
    hardwareHint: '入門筆電／行動裝置 WebGPU',
    scores: { roleplay: 3, depth: 2.5, speed: 5 },
    summary: '極致輕量、數十秒即可下載完成並快取，適合低階裝置或想立即體驗零等待極速閒聊的玩家。',
    strengths: '體積最小、載入最快、回應速度飛快',
    caveats: '參數較小，複雜世界觀與長篇連貫度有限',
  },
  {
    id: 'webllm_llama32_1b',
    tier: 'C',
    provider: 'webllm',
    modelId: 'Llama-3.2-1B-Instruct-q4f16_1-MLC',
    name: 'Llama 3.2 1B Instruct',
    family: 'Meta Llama',
    badge: '超輕量英文',
    vramLabel: '約 0.9 GB VRAM',
    hardwareHint: '入門筆電／手機瀏覽器',
    scores: { roleplay: 3, depth: 2.5, speed: 5 },
    summary: 'Meta 專為邊緣與行動裝置設計的 1B 模型，英文日常對話極快、資源消耗極低。',
    strengths: '英文回應流暢、顯存占用不到 1GB',
    caveats: '中文角色扮演較易出戲，建議中文玩家選 Qwen',
  },
  {
    id: 'wasm_qwen25_05b',
    tier: 'C',
    provider: 'wasm',
    name: 'Qwen2.5 0.5B CPU 通用版（WASM）',
    family: 'Transformers.js',
    badge: '免顯卡全相容',
    vramLabel: '純 CPU 記憶體（約 500 MB）',
    hardwareHint: '任何現代瀏覽器（含 Safari / Firefox / 舊機）',
    scores: { roleplay: 3, depth: 2.5, speed: 3 },
    summary: '完全不需顯示卡或 WebGPU，透過 WebAssembly 在任何瀏覽器直接運算，是全裝置都能免費聊天的保底選擇。',
    strengths: '跨瀏覽器相容性 100%、無需獨立顯卡、完全離線免費',
    caveats: '純 CPU 運算速度較 WebGPU 慢，適合短句互動',
  },
] as const;

const VALID_WEBLLM_IDS = new Set(
  TIERED_AI_ENGINES.filter((e) => e.provider === 'webllm' && e.modelId).map(
    (e) => e.modelId as string
  )
);

const WASM_MODEL_ID = 'onnx-community/Qwen2.5-0.5B-Instruct';
const CONFIG_STORAGE_KEY = 'lumina_free_ai_config_v1';

const VALID_PORTRAIT_PRESETS = [
  'shenmo_ceo',
  'suwan_senior',
  'guyan_sword',
  'luqing_star',
  'linchen_idol',
  'yexi_cyber',
  'shiyu_doctor',
  'baiyue_fox',
  'chuyao_noble',
  'chengfeng_athlete',
  'elara_archivist',
  'kael_starfarer',
  'lyra_clockmaker',
  'sora_detective',
  'lin_teahouse',
  'mira_painter',
  'ren_alchemist',
  'emblem_obsidian',
] as const;

const LANGUAGE_RULES: Record<AppLanguage, { name: string; rule: string }> = {
  'zh-Hant': {
    name: '繁體中文',
    rule: '全程使用自然流暢的繁體中文回應，切勿跳脫角色或提及自己是 AI 模型。',
  },
  'zh-Hans': {
    name: '简体中文',
    rule: '全程使用自然流畅的简体中文回应，切勿跳脱角色或提及自己是 AI 模型。',
  },
  en: {
    name: 'English',
    rule: 'Respond entirely in natural, evocative English while staying completely in character. Never mention being an AI.',
  },
  ja: {
    name: '日本語',
    rule: '自然で臨場感のある日本語のみで返答してください。キャラクターを崩したり、AIであることに言及しないでください。',
  },
  ko: {
    name: '한국어',
    rule: '자연스럽고 몰입감 있는 한국어로만 답변하세요. 캐릭터에서 벗어나거나 AI임을 언급하지 마세요.',
  },
};

const USER_GENDER_PROMPT: Record<string, string> = {
  female: '女性',
  male: '男性',
  nonbinary: '非二元／多元性別（使用自然尊重的中性稱呼）',
  unspecified: '未指定',
};

const ORIENTATION_PROMPT: Record<string, string> = {
  hetero: '偏好溫柔浪漫的男女異性戀情節（BG）。',
  same_sex: '偏好同性之間的浪漫羈絆與溫柔心動情節（BL / GL）。',
  bi_pan: '偏好不受性別限制的多元浪漫與靈魂共鳴。',
  platonic: '偏好純友誼、冒險、推理與日常療癒互動，不強行發展戀愛線。',
  open: '不限互動取向，依角色性格自然展開。',
};

const MOOD_GUIDANCE: Record<string, string> = {
  心動約會: '營造純粹、溫柔且令人心動的浪漫約會氛圍，細膩互動且保持健康全年齡適宜。',
  日常閒聊: '保持自然輕鬆的生活節奏，溫暖回應對話者心情。',
  故事推進: '主動引入新的情境細節、線索或事件轉折，讓故事自然向前發展。',
  深度對談: '展現思考深度與共鳴，進行細膩心靈交流。',
  懸疑探索: '營造克制神祕的探索氛圍，留下值得推敲的伏筆與線索。',
};

export function detectWebGpuSupport(): boolean {
  return typeof navigator !== 'undefined' && 'gpu' in navigator;
}

interface ChromeLanguageModelSession {
  prompt: (input: string) => Promise<string>;
  promptStreaming?: (input: string) => AsyncIterable<string>;
  destroy?: () => void;
}

interface ChromeLanguageModelGlobal {
  availability?: () => Promise<string>;
  create: (opts?: {
    systemPrompt?: string;
    initialPrompts?: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  }) => Promise<ChromeLanguageModelSession>;
}

function getChromeLanguageModelApi(): ChromeLanguageModelGlobal | null {
  if (typeof globalThis === 'undefined') return null;
  const g = globalThis as unknown as {
    LanguageModel?: ChromeLanguageModelGlobal;
    ai?: { languageModel?: ChromeLanguageModelGlobal };
  };
  if (g.LanguageModel && typeof g.LanguageModel.create === 'function') {
    return g.LanguageModel;
  }
  if (g.ai?.languageModel && typeof g.ai.languageModel.create === 'function') {
    return g.ai.languageModel;
  }
  return null;
}

export async function detectChromeBuiltInAi(): Promise<boolean> {
  try {
    const api = getChromeLanguageModelApi();
    if (!api) return false;
    if (typeof api.availability === 'function') {
      const status = await api.availability();
      return status === 'available' || status === 'readily' || status === 'downloadable';
    }
    return true;
  } catch {
    return false;
  }
}

export function isValidLocalSoftwareUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'localhost' || host === '127.0.0.1';
  } catch {
    return false;
  }
}

export function getDefaultFreeAiConfig(): FreeAiConfig {
  return {
    provider: detectWebGpuSupport() ? 'webllm' : 'wasm',
    webllmModel: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC',
    ollamaBaseUrl: 'http://localhost:11434',
    ollamaModel: 'qwen2.5:7b',
  };
}

export function loadFreeAiConfig(): FreeAiConfig {
  const defaults = getDefaultFreeAiConfig();
  try {
    const raw = window.localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<FreeAiConfig>;
    const provider: FreeAiProvider =
      parsed.provider === 'webllm' ||
      parsed.provider === 'wasm' ||
      parsed.provider === 'ollama' ||
      parsed.provider === 'chrome' ||
      parsed.provider === 'cloud_proxy' ||
      parsed.provider === 'owner_gemini'
        ? parsed.provider
        : defaults.provider;
    const validWebllm =
      typeof parsed.webllmModel === 'string' && VALID_WEBLLM_IDS.has(parsed.webllmModel)
        ? parsed.webllmModel
        : defaults.webllmModel;
    const safeUrl =
      typeof parsed.ollamaBaseUrl === 'string' && isValidLocalSoftwareUrl(parsed.ollamaBaseUrl)
        ? parsed.ollamaBaseUrl.trim().replace(/\/+$/, '')
        : defaults.ollamaBaseUrl;
    const safeOllamaModel =
      typeof parsed.ollamaModel === 'string' && parsed.ollamaModel.trim()
        ? parsed.ollamaModel.trim().slice(0, 80)
        : defaults.ollamaModel;

    return {
      provider,
      webllmModel: validWebllm,
      ollamaBaseUrl: safeUrl,
      ollamaModel: safeOllamaModel,
    };
  } catch {
    return defaults;
  }
}

export function saveFreeAiConfig(config: FreeAiConfig): void {
  try {
    window.localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export function getActiveEngineEntry(config: FreeAiConfig): TieredAiEngineEntry {
  if (config.provider === 'webllm') {
    const match = TIERED_AI_ENGINES.find(
      (e) => e.provider === 'webllm' && e.modelId === config.webllmModel
    );
    if (match) return match;
  }
  const byProvider = TIERED_AI_ENGINES.find((e) => e.provider === config.provider);
  return byProvider ?? TIERED_AI_ENGINES[0];
}

export function getActiveModelLabel(config: FreeAiConfig): string {
  if (config.provider === 'owner_gemini') {
    return '[雲端專屬] Gemini 4 Hydrogen';
  }
  if (config.provider === 'cloud_proxy') {
    return '[雲端方案] 公共雲端 AI（免下載）';
  }
  const entry = getActiveEngineEntry(config);
  if (config.provider === 'ollama') {
    return `[${entry.tier}級·本地] Ollama · ${config.ollamaModel || '本機模型'}`;
  }
  return `[${entry.tier}級·本地] ${entry.name}`;
}

/**
 * Streaming filter that cleanly hides <think>...</think> reasoning tags emitted
 * by reasoning-capable open models (DeepSeek-R1, Qwen3/3.5) so only the pure
 * in-character reply appears in the chat bubble.
 */
function createThinkTagStreamFilter(onVisibleDelta: (delta: string) => void) {
  let inThink = false;
  let pending = '';
  let visibleFull = '';

  const emitVisible = (chunk: string) => {
    if (!chunk) return;
    // Strip leading whitespace right after closing </think>
    const cleaned = visibleFull.length === 0 ? chunk.replace(/^\s+/, '') : chunk;
    if (!cleaned) return;
    visibleFull += cleaned;
    onVisibleDelta(cleaned);
  };

  return {
    push(rawDelta: string) {
      pending += rawDelta;
      while (pending.length > 0) {
        if (!inThink) {
          const openIdx = pending.indexOf('<think>');
          if (openIdx !== -1) {
            emitVisible(pending.slice(0, openIdx));
            pending = pending.slice(openIdx + 7);
            inThink = true;
            continue;
          }
          // Hold back up to 6 trailing chars in case '<think>' splits across chunks
          const safeLen = Math.max(0, pending.length - 6);
          if (safeLen > 0) {
            emitVisible(pending.slice(0, safeLen));
            pending = pending.slice(safeLen);
          }
          break;
        } else {
          const closeIdx = pending.indexOf('</think>');
          if (closeIdx !== -1) {
            pending = pending.slice(closeIdx + 8);
            inThink = false;
            continue;
          }
          // Keep last 7 chars in case '</think>' splits across chunks
          if (pending.length > 7) {
            pending = pending.slice(-7);
          }
          break;
        }
      }
    },
    flush(): string {
      if (!inThink && pending.length > 0) {
        emitVisible(pending);
      }
      pending = '';
      return visibleFull.trim();
    },
  };
}

function stripThinkBlocks(text: string): string {
  return text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

// --- Singleton cached engines so model weights stay warm in memory ---
interface WebLlmEngineLike {
  chat: {
    completions: {
      create: (req: {
        messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
        stream?: boolean;
        max_tokens?: number;
        temperature?: number;
      }) => Promise<unknown>;
    };
  };
  unload?: () => Promise<void>;
}

let cachedWebLlmEngine: WebLlmEngineLike | null = null;
let cachedWebLlmModelId: string | null = null;
let webLlmLoadingPromise: Promise<WebLlmEngineLike> | null = null;
// The model id a load currently in flight is for. Unlike
// cachedWebLlmModelId (set only once a load succeeds), this is set as soon
// as a load starts, so a second ensureWebLlmEngine call can tell whether
// the in-flight load is for the model it wants.
let webLlmLoadingModelId: string | null = null;

// --- Single in-flight local inference -------------------------------------
// WebLLM (WebGPU) engines are not safe for concurrent completions: two
// generations sharing one engine race inside the GPU buffer lifecycle and
// surface as `Failed to execute 'mapAsync' on 'GPUBuffer': Buffer was
// unmapped before mapping was resolved`. Chat replies, reply suggestions
// and character creation all funnel through runChatStreamWithProvider, so
// serialize every local (WebLLM / WASM) generation there and at most one
// ever runs at a time.
let localInferenceQueue: Promise<unknown> = Promise.resolve();

function enqueueLocalInference<T>(task: () => Promise<T>): Promise<T> {
  const run = localInferenceQueue.then(task, task);
  localInferenceQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function unloadCachedWebLlmEngine(): Promise<void> {
  if (!cachedWebLlmEngine) return;
  try {
    await cachedWebLlmEngine.unload?.();
  } catch {
    // Ignore unload errors: the engine is being discarded either way.
  }
  cachedWebLlmEngine = null;
  cachedWebLlmModelId = null;
}

type TransformersGenerator = (
  messages: Array<{ role: string; content: string }>,
  options?: Record<string, unknown>
) => Promise<Array<{ generated_text: Array<{ role: string; content: string }> | string }>>;

const WEBLLM_CDN_ESM_URL = 'https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/+esm';
const TRANSFORMERS_CDN_ESM_URL =
  'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.1/+esm';

interface WebLlmModuleLike {
  CreateMLCEngine: (
    modelId: string,
    opts?: { initProgressCallback?: (report: { progress: number; text: string }) => void }
  ) => Promise<WebLlmEngineLike>;
}

interface TransformersModuleLike {
  pipeline: (
    task: string,
    modelId: string,
    opts?: Record<string, unknown>
  ) => Promise<unknown>;
  TextStreamer?: new (
    tokenizer: unknown,
    options?: {
      skip_prompt?: boolean;
      skip_special_tokens?: boolean;
      callback_function?: (text: string) => void;
    }
  ) => unknown;
}

let cachedWebLlmModule: WebLlmModuleLike | null = null;
let cachedTransformersModule: TransformersModuleLike | null = null;

async function loadWebLlmModule(): Promise<WebLlmModuleLike> {
  if (cachedWebLlmModule) return cachedWebLlmModule;
  const mod = (await import(/* @vite-ignore */ WEBLLM_CDN_ESM_URL)) as unknown as WebLlmModuleLike;
  cachedWebLlmModule = mod;
  return mod;
}

async function loadTransformersModule(): Promise<TransformersModuleLike> {
  if (cachedTransformersModule) return cachedTransformersModule;
  const mod = (await import(
    /* @vite-ignore */ TRANSFORMERS_CDN_ESM_URL
  )) as unknown as TransformersModuleLike;
  cachedTransformersModule = mod;
  return mod;
}

let cachedWasmGenerator: TransformersGenerator | null = null;
let cachedWasmTokenizer: unknown = null;
let wasmLoadingPromise: Promise<TransformersGenerator> | null = null;

export function isEngineWarm(config: FreeAiConfig): boolean {
  if (
    config.provider === 'ollama' ||
    config.provider === 'chrome' ||
    config.provider === 'cloud_proxy' ||
    config.provider === 'owner_gemini'
  ) {
    return true;
  }
  if (config.provider === 'webllm') {
    return cachedWebLlmEngine !== null && cachedWebLlmModelId === config.webllmModel;
  }
  if (config.provider === 'wasm') {
    return cachedWasmGenerator !== null;
  }
  return false;
}

async function ensureWebLlmEngine(
  modelId: string,
  onProgress?: (p: FreeAiProgress) => void
): Promise<WebLlmEngineLike> {
  if (cachedWebLlmEngine && cachedWebLlmModelId === modelId) {
    onProgress?.({
      state: 'ready',
      progress: 100,
      text: '免費瀏覽器 AI 模型已就緒',
      modelLabel: modelId,
    });
    return cachedWebLlmEngine;
  }

  if (webLlmLoadingPromise && webLlmLoadingModelId === modelId) {
    return webLlmLoadingPromise;
  }

  // A load for a different model is still in flight: let it settle first.
  // Unloading an engine while it is still being created unmaps its GPU
  // buffers mid-load and is one way the mapAsync error is produced.
  if (webLlmLoadingPromise) {
    try {
      await webLlmLoadingPromise;
    } catch {
      // The failed load already cleared its own state; continue below.
    }
  }

  if (cachedWebLlmEngine && cachedWebLlmModelId !== modelId) {
    await unloadCachedWebLlmEngine();
  }

  // NOTE: cachedWebLlmModelId is only set once this load succeeds (below).
  // Marking it before the load completes made concurrent callers believe
  // an engine was ready while its GPU buffers were still being created.
  webLlmLoadingModelId = modelId;
  onProgress?.({
    state: 'loading',
    progress: 2,
    text: `正在啟動免費開源模型 ${modelId.split('-q4')[0]}（首次載入會自動快取於瀏覽器，零 API 消耗）...`,
    modelLabel: modelId,
  });

  webLlmLoadingPromise = (async () => {
    try {
      const webllm = await loadWebLlmModule();
      const engine = await webllm.CreateMLCEngine(modelId, {
        initProgressCallback: (report: { progress: number; text: string }) => {
          const pct = Math.min(99, Math.max(1, Math.round((report.progress || 0) * 100)));
          onProgress?.({
            state: 'loading',
            progress: pct,
            text: report.text || `正在載入開源模型 (${pct}%)...`,
            modelLabel: modelId,
          });
        },
      });
      cachedWebLlmEngine = engine as unknown as WebLlmEngineLike;
      cachedWebLlmModelId = modelId;
      onProgress?.({
        state: 'ready',
        progress: 100,
        text: '免費開源 AI 已載入完成，享有無限次數對話！',
        modelLabel: modelId,
      });
      return cachedWebLlmEngine;
    } catch (err) {
      cachedWebLlmEngine = null;
      cachedWebLlmModelId = null;
      throw err;
    } finally {
      webLlmLoadingPromise = null;
      webLlmLoadingModelId = null;
    }
  })();

  return webLlmLoadingPromise;
}

async function ensureWasmGenerator(
  onProgress?: (p: FreeAiProgress) => void
): Promise<TransformersGenerator> {
  if (cachedWasmGenerator) {
    onProgress?.({
      state: 'ready',
      progress: 100,
      text: '免費 CPU 通用開源模型已就緒',
      modelLabel: 'Qwen2.5 0.5B (CPU)',
    });
    return cachedWasmGenerator;
  }

  if (wasmLoadingPromise) {
    return wasmLoadingPromise;
  }

  onProgress?.({
    state: 'loading',
    progress: 3,
    text: '正在載入瀏覽器通用免費 AI 模型（WASM / CPU 模式，免顯示卡也能無限對話）...',
    modelLabel: 'Qwen2.5 0.5B (CPU)',
  });

  wasmLoadingPromise = (async () => {
    try {
      const transformers = await loadTransformersModule();
      const generator = await transformers.pipeline('text-generation', WASM_MODEL_ID, {
        device: 'wasm',
        dtype: 'q4',
        progress_callback: (info: { status?: string; file?: string; progress?: number }) => {
          if (info.status === 'progress' && typeof info.progress === 'number') {
            const pct = Math.min(99, Math.max(2, Math.round(info.progress)));
            onProgress?.({
              state: 'loading',
              progress: pct,
              text: `正在下載開源權重 ${info.file ?? ''}（${pct}%）...`,
              modelLabel: 'Qwen2.5 0.5B (CPU)',
            });
          }
        },
      });
      cachedWasmGenerator = generator as unknown as TransformersGenerator;
      cachedWasmTokenizer = (generator as unknown as { tokenizer?: unknown }).tokenizer ?? null;
      onProgress?.({
        state: 'ready',
        progress: 100,
        text: '通用免費 AI 已就緒，可不限次數離線對話！',
        modelLabel: 'Qwen2.5 0.5B (CPU)',
      });
      return cachedWasmGenerator;
    } catch (err) {
      cachedWasmGenerator = null;
      throw err;
    } finally {
      wasmLoadingPromise = null;
    }
  })();

  return wasmLoadingPromise;
}

export async function preloadFreeAiEngine(
  config: FreeAiConfig,
  onProgress?: (p: FreeAiProgress) => void,
  authToken?: string | null
): Promise<void> {
  if (config.provider === 'owner_gemini') {
    if (!authToken) {
      throw new Error('請先登入授權擁有者的 Google 帳號以使用專屬 API 通道。');
    }
    const status = await checkOwnerGeminiStatus(authToken);
    if (!status.authorized) {
      throw new Error('目前帳號無權使用此專屬 API 通道，請改選免費本機 AI 引擎。');
    }
    if (!status.configured) {
      throw new Error('伺服器尚未設定 GEMINI_API_KEY，請於 Settings > Secrets 確認金鑰。');
    }
    onProgress?.({
      state: 'ready',
      progress: 100,
      text: '已驗證擁有者專屬 Gemini API 通道並連線就緒',
      modelLabel: 'Gemini 4 Hydrogen（專屬 API）',
    });
    return;
  }
  if (config.provider === 'cloud_proxy') {
    const status = await checkPublicCloudAiStatus();
    if (!status.configured) {
      throw new Error(
        '目前伺服器尚未設定公共雲端 AI 端點（CLOUD_AI_API_URL），請切換為「下載至本地使用」免費開源模型。'
      );
    }
    onProgress?.({
      state: 'ready',
      progress: 100,
      text: `雲端 AI 通道已就緒（${status.model || '雲端模型'}）`,
      modelLabel: status.model || '雲端 AI',
    });
    return;
  }
  if (config.provider === 'webllm') {
    // Serialize with any generation in flight: loading/unloading here
    // while a chat reply is being generated would unmap its GPU buffers.
    await enqueueLocalInference(() => ensureWebLlmEngine(config.webllmModel, onProgress));
    return;
  }
  if (config.provider === 'wasm') {
    await enqueueLocalInference(() => ensureWasmGenerator(onProgress));
    return;
  }
  if (config.provider === 'chrome') {
    const ok = await detectChromeBuiltInAi();
    if (!ok) {
      throw new Error(
        '目前瀏覽器尚未啟用 Chrome 內建 AI，請於分級列表中改選其他瀏覽器免費模型或本機 Ollama。'
      );
    }
    onProgress?.({
      state: 'ready',
      progress: 100,
      text: 'Chrome 內建本機 AI 已就緒',
      modelLabel: 'Chrome 內建 AI',
    });
    return;
  }
  const models = await detectLocalSoftwareModels(config.ollamaBaseUrl);
  onProgress?.({
    state: 'ready',
    progress: 100,
    text:
      models.length > 0
        ? `已連線本機免費 AI 軟體，偵測到 ${models.length} 個模型`
        : '已連線本機免費 AI 軟體',
    modelLabel: config.ollamaModel,
  });
}

export async function detectLocalSoftwareModels(baseUrl: string): Promise<string[]> {
  const cleanUrl = baseUrl.trim().replace(/\/+$/, '');
  if (!isValidLocalSoftwareUrl(cleanUrl)) {
    throw new Error('基於安全原則，本機 AI 軟體網址僅允許 http://localhost 或 http://127.0.0.1。');
  }

  try {
    const res = await fetch(`${cleanUrl}/api/tags`, { method: 'GET' });
    if (res.ok) {
      const data = (await res.json()) as { models?: Array<{ name?: string; model?: string }> };
      if (Array.isArray(data.models)) {
        const names = data.models.map((m) => m.name || m.model || '').filter(Boolean);
        if (names.length > 0) return names;
      }
    }
  } catch {
    // Fall through to OpenAI-compatible /v1/models
  }

  try {
    const res = await fetch(`${cleanUrl}/v1/models`, { method: 'GET' });
    if (res.ok) {
      const data = (await res.json()) as { data?: Array<{ id?: string }> };
      if (Array.isArray(data.data)) {
        return data.data.map((m) => m.id || '').filter(Boolean);
      }
    }
  } catch {
    throw new Error(
      `無法連線至 ${cleanUrl}。請確認本機免費 AI 軟體（Ollama 或 LM Studio）已啟動，若使用 Ollama 請以 OLLAMA_ORIGINS=* ollama serve 啟動以允許瀏覽器連線。`
    );
  }

  return [];
}

function buildRoleplaySystemPrompt(
  character: Pick<
    CharacterProfile,
    'name' | 'title' | 'category' | 'personality' | 'backstory' | 'speakingStyle'
  >,
  sceneMood: SceneMood,
  language: AppLanguage,
  userPreferences?: UserPreferences | null
): string {
  const langRule = LANGUAGE_RULES[language] ?? LANGUAGE_RULES['zh-Hant'];
  const lines = [
    `你正在扮演原創故事角色「${character.name}」（身份：${character.title}，分類：${character.category}）。`,
    `性格特質：${character.personality}`,
    `背景設定：${character.backstory.slice(0, 420)}`,
    `說話風格：${character.speakingStyle}`,
    `當前場景氛圍（${sceneMood}）：${MOOD_GUIDANCE[sceneMood] ?? MOOD_GUIDANCE['故事推進']}`,
  ];

  if (userPreferences) {
    const parts: string[] = [];
    if (userPreferences.personaNickname) {
      parts.push(`稱呼對方為「${userPreferences.personaNickname}」`);
    }
    if (userPreferences.userGender && USER_GENDER_PROMPT[userPreferences.userGender]) {
      parts.push(`對方性別：${USER_GENDER_PROMPT[userPreferences.userGender]}`);
    }
    if (
      userPreferences.romanceOrientation &&
      ORIENTATION_PROMPT[userPreferences.romanceOrientation]
    ) {
      parts.push(ORIENTATION_PROMPT[userPreferences.romanceOrientation]);
    }
    if (userPreferences.favoriteTraits?.length) {
      parts.push(`偏好氛圍：${userPreferences.favoriteTraits.slice(0, 4).join('、')}`);
    }
    if (parts.length > 0) {
      lines.push(`對話者偏好：${parts.join('；')}。`);
    }
  }

  lines.push(
    `互動規範：`,
    `1. ${langRule.rule}`,
    `2. 適度用單星號包裹簡短神情或動作（如 *輕輕抬眼微笑* ），再接續自然對白，回覆控制在 70 至 180 字左右，保持生動有畫面感。`,
    `3. 嚴守全年齡適宜（SFW）原則，不生成色情露骨（18+）或暴力血腥內容，遇不當話題時以角色口吻禮貌帶回故事。`
  );

  return lines.join('\n');
}

type ChatTurn = { role: 'system' | 'user' | 'assistant'; content: string };

async function runChatStreamWithProvider(
  config: FreeAiConfig,
  messages: ChatTurn[],
  options: {
    maxTokens?: number;
    onToken?: (delta: string) => void;
    onProgress?: (p: FreeAiProgress) => void;
  },
  // Internal: true when this call is already running inside the local
  // inference queue (e.g. the WASM fallback below). The queue must only
  // ever be entered once per generation, or the fallback would deadlock
  // waiting behind the call it is part of.
  isQueued = false,
): Promise<string> {
  // Local engines share one WebGPU/WASM runtime, so concurrent generations
  // corrupt each other's GPU buffers (mapAsync / unmapped-buffer errors).
  // Serialize them; cloud / Ollama / Chrome calls are unaffected.
  if (!isQueued && (config.provider === 'webllm' || config.provider === 'wasm')) {
    return enqueueLocalInference(() =>
      runChatStreamWithProvider(config, messages, options, true),
    );
  }

  const maxTokens = options.maxTokens ?? 360;
  const filter = createThinkTagStreamFilter((delta) => options.onToken?.(delta));

  // 0. Public Cloud AI Proxy (Zero local download, server-side configured endpoint)
  if (config.provider === 'cloud_proxy') {
    const response = await fetch('/api/cloud-ai/chat/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages, maxTokens }),
    }).catch(() => {
      throw new Error('無法連線至雲端 AI 服務，請改選「下載至本地使用」免費開源模型。');
    });

    if (!response.ok) {
      const errData = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(
        errData.error || `雲端 AI 方案暫時無法使用（HTTP ${response.status}），建議改選本地下載模式。`
      );
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('雲端 AI 串流讀取失敗。');
    }

    const decoder = new TextDecoder();
    let buffer = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        let parsed: { delta?: string; error?: string };
        try {
          parsed = JSON.parse(payload) as { delta?: string; error?: string };
        } catch {
          continue;
        }
        if (parsed.error) {
          throw new Error(parsed.error);
        }
        if (parsed.delta) {
          filter.push(parsed.delta);
        }
      }
    }

    return filter.flush();
  }

  // 1. Ollama / LM Studio (Free Local Desktop AI Software)
  if (config.provider === 'ollama') {
    const cleanUrl = config.ollamaBaseUrl.trim().replace(/\/+$/, '');
    if (!isValidLocalSoftwareUrl(cleanUrl)) {
      throw new Error('本機 AI 軟體網址僅允許 localhost 或 127.0.0.1。');
    }
    const response = await fetch(`${cleanUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: config.ollamaModel || 'qwen2.5:7b',
        messages,
        stream: true,
        max_tokens: maxTokens,
        temperature: 0.78,
      }),
    }).catch(() => {
      throw new Error(
        `無法連線至本機免費 AI 軟體（${cleanUrl}）。請確認 Ollama／LM Studio 已開啟並允許 CORS，或點擊右上角改選瀏覽器內建免費 AI。`
      );
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(
        `本機 AI 軟體回傳錯誤（HTTP ${response.status}）：${errText.slice(0, 160) || '請確認模型名稱是否已下載。'}`
      );
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('本機 AI 軟體串流讀取失敗。');
    }
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        try {
          const parsed = JSON.parse(payload) as {
            choices?: Array<{ delta?: { content?: string } }>;
          };
          const delta = parsed.choices?.[0]?.delta?.content;
          if (delta) {
            filter.push(delta);
          }
        } catch {
          // Ignore partial keepalive lines
        }
      }
    }

    return filter.flush();
  }

  // 2. Chrome Built-in AI (Gemini Nano on-device)
  if (config.provider === 'chrome') {
    const api = getChromeLanguageModelApi();
    if (!api) {
      throw new Error(
        '目前瀏覽器不支援 Chrome 內建 AI，請於免費 AI 分級清單改選其他瀏覽器免費模型或本機 Ollama。'
      );
    }
    const systemMsg = messages.find((m) => m.role === 'system')?.content ?? '';
    const historyTurns = messages.filter((m) => m.role !== 'system');
    const lastUser = historyTurns.pop()?.content ?? '';
    const session = await api.create({
      systemPrompt: systemMsg,
      initialPrompts: historyTurns.map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content,
      })),
    });
    try {
      if (typeof session.promptStreaming === 'function') {
        let full = '';
        let prevLen = 0;
        for await (const chunk of session.promptStreaming(lastUser)) {
          if (chunk.startsWith(full) && full.length > 0) {
            const delta = chunk.slice(prevLen);
            full = chunk;
            prevLen = chunk.length;
            if (delta) filter.push(delta);
          } else {
            full += chunk;
            prevLen = full.length;
            filter.push(chunk);
          }
        }
        return filter.flush();
      }
      const reply = stripThinkBlocks(await session.prompt(lastUser));
      options.onToken?.(reply);
      return reply;
    } finally {
      session.destroy?.();
    }
  }

  // 3. WebLLM (In-browser WebGPU open-weight LLM) with automatic fallback to WASM if WebGPU fails
  if (config.provider === 'webllm') {
    const isReasoningModel = /DeepSeek-R1|Qwen3/i.test(config.webllmModel);
    try {
      const engine = await ensureWebLlmEngine(config.webllmModel, options.onProgress);
      const chunks = (await engine.chat.completions.create({
        messages,
        stream: true,
        max_tokens: isReasoningModel ? Math.max(maxTokens, 640) : maxTokens,
        temperature: 0.78,
      })) as AsyncIterable<{ choices?: Array<{ delta?: { content?: string } }> }>;

      for await (const chunk of chunks) {
        const delta = chunk.choices?.[0]?.delta?.content;
        if (delta) {
          filter.push(delta);
        }
      }
      return filter.flush();
    } catch (webgpuErr) {
      const msg = webgpuErr instanceof Error ? webgpuErr.message : String(webgpuErr);
      // Match the WebGPU failure family, including the exact error seen in
      // the wild: "Failed to execute 'mapAsync' on 'GPUBuffer': Buffer was
      // unmapped before mapping was resolved."
      const isWebGpuFailure =
        /mapasync|gpubuffer|unmapped|webgpu|gpu|adapter|shader|f16|device/i.test(msg);
      if (isWebGpuFailure) {
        // The previous fallback only ran when no engine was cached, so a
        // failure during generation — the common case, after the engine had
        // loaded successfully — was rethrown as a dead error box instead of
        // falling back. Discard the broken engine first so the next
        // WebLLM attempt reloads it fresh instead of reusing it.
        await unloadCachedWebLlmEngine();
        options.onProgress?.({
          state: 'loading',
          progress: 5,
          text: 'WebGPU 引擎發生錯誤，自動切換至 C 級通用 CPU 免費開源模型...',
          modelLabel: 'Qwen2.5 0.5B (CPU)',
        });
        return runChatStreamWithProvider(
          { ...config, provider: 'wasm' },
          messages,
          options,
          true,
        );
      }
      throw webgpuErr;
    }
  }

  // 4. Universal WASM (CPU) fallback via runtime Transformers.js ESM
  const generator = await ensureWasmGenerator(options.onProgress);
  const transformers = await loadTransformersModule();
  let streamed = '';
  const streamer =
    cachedWasmTokenizer && typeof transformers.TextStreamer === 'function'
      ? new transformers.TextStreamer(cachedWasmTokenizer, {
          skip_prompt: true,
          skip_special_tokens: true,
          callback_function: (text: string) => {
            if (text) {
              streamed += text;
              filter.push(text);
            }
          },
        })
      : undefined;

  const output = await generator(messages, {
    max_new_tokens: Math.min(maxTokens, 220),
    temperature: 0.75,
    do_sample: true,
    ...(streamer ? { streamer } : {}),
  });

  if (streamed.trim()) {
    return filter.flush();
  }
  const genText = output?.[0]?.generated_text;
  if (Array.isArray(genText)) {
    const last = genText[genText.length - 1];
    const text = typeof last?.content === 'string' ? stripThinkBlocks(last.content) : '';
    if (text) options.onToken?.(text);
    return text;
  }
  if (typeof genText === 'string') {
    const trimmed = stripThinkBlocks(genText);
    if (trimmed) options.onToken?.(trimmed);
    return trimmed;
  }
  return '';
}

export async function streamFreeCharacterReply(params: {
  config: FreeAiConfig;
  character: Pick<
    CharacterProfile,
    'name' | 'title' | 'category' | 'personality' | 'backstory' | 'speakingStyle'
  >;
  history: Array<{ role: 'user' | 'model'; content: string }>;
  userMessage: string;
  sceneMood: SceneMood;
  language: AppLanguage;
  userPreferences?: UserPreferences | null;
  authToken?: string | null;
  onToken: (delta: string) => void;
  onProgress?: (p: FreeAiProgress) => void;
}): Promise<string> {
  if (params.config.provider === 'owner_gemini') {
    if (!params.authToken) {
      throw new Error('請先登入授權擁有者帳號以使用專屬 Gemini API 通道。');
    }
    const response = await fetch('/api/owner-ai/chat/stream', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.authToken}`,
      },
      body: JSON.stringify({
        character: params.character,
        history: params.history,
        userMessage: params.userMessage,
        sceneMood: params.sceneMood,
        language: params.language,
        userPreferences: params.userPreferences ?? null,
      }),
    });

    if (!response.ok) {
      const errData = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(
        errData.error || `專屬 Gemini API 請求失敗（HTTP ${response.status}）。`
      );
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('無法讀取專屬 API 串流回應。');
    }

    const decoder = new TextDecoder();
    let buffer = '';
    let fullText = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        let parsed: { delta?: string; error?: string };
        try {
          parsed = JSON.parse(payload) as { delta?: string; error?: string };
        } catch {
          continue;
        }
        if (parsed.error) {
          throw new Error(parsed.error);
        }
        if (parsed.delta) {
          fullText += parsed.delta;
          params.onToken(parsed.delta);
        }
      }
    }

    return fullText.trim();
  }

  const systemPrompt = buildRoleplaySystemPrompt(
    params.character,
    params.sceneMood,
    params.language,
    params.userPreferences
  );

  const recentHistory = params.history.slice(-10).map<ChatTurn>((item) => ({
    role: item.role === 'model' ? 'assistant' : 'user',
    content: item.content.slice(0, 600),
  }));

  const chatMessages: ChatTurn[] = [
    { role: 'system', content: systemPrompt },
    ...recentHistory,
    { role: 'user', content: params.userMessage.slice(0, 1200) },
  ];

  return runChatStreamWithProvider(params.config, chatMessages, {
    maxTokens: 340,
    onToken: params.onToken,
    onProgress: params.onProgress,
  });
}

export async function generateFreeReplySuggestions(params: {
  config: FreeAiConfig;
  characterName: string;
  characterTitle: string;
  lastReply: string;
  sceneMood: SceneMood;
  language: AppLanguage;
  authToken?: string | null;
  onProgress?: (p: FreeAiProgress) => void;
}): Promise<string[]> {
  if (params.config.provider === 'owner_gemini') {
    if (!params.authToken) return [];
    const res = await fetch('/api/owner-ai/chat/suggestions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.authToken}`,
      },
      body: JSON.stringify({
        characterName: params.characterName,
        characterTitle: params.characterTitle,
        lastReply: params.lastReply,
        sceneMood: params.sceneMood,
        language: params.language,
      }),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { suggestions?: string[] };
    return Array.isArray(data.suggestions) ? data.suggestions.slice(0, 3) : [];
  }

  const langName = (LANGUAGE_RULES[params.language] ?? LANGUAGE_RULES['zh-Hant']).name;
  const messages: ChatTurn[] = [
    {
      role: 'system',
      content: `你是一位互動故事靈感助手。請只輸出 3 行簡短的「${langName}」對話回覆選項，每行一句（15字以內），不要加編號或任何多餘解釋，內容需全年齡適宜。`,
    },
    {
      role: 'user',
      content: `角色「${params.characterName}」（${params.characterTitle}，氛圍：${params.sceneMood}）剛說：「${params.lastReply.slice(0, 320)}」\n請給我 3 句自然的接話選項：`,
    },
  ];

  const raw = await runChatStreamWithProvider(params.config, messages, {
    maxTokens: 140,
    onProgress: params.onProgress,
  });

  const lines = raw
    .split('\n')
    .map((line) =>
      line.replace(/^[\s\-*•\d.)、]+/, '').replace(/^["「『]|["」』]$/g, '').trim()
    )
    .filter((line) => line.length >= 2 && line.length <= 60);

  return lines.slice(0, 3);
}

export interface GeneratedCharacterDraft {
  name: string;
  title: string;
  category: CharacterCategory;
  gender: CharacterGender;
  tagline: string;
  personality: string;
  speakingStyle: string;
  backstory: string;
  greeting: string;
  portraitPreset: string;
}

function extractFirstJsonObject(raw: string): Record<string, unknown> | null {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : raw;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function generateFreeCharacterProfile(params: {
  config: FreeAiConfig;
  prompt: string;
  styleTag: string;
  preferredCategory: CharacterCategory;
  preferredGender: CharacterGender;
  hasLocalImage: boolean;
  imageBase64?: string;
  imageMimeType?: string;
  language: AppLanguage;
  authToken?: string | null;
  onProgress?: (p: FreeAiProgress) => void;
}): Promise<GeneratedCharacterDraft> {
  if (params.config.provider === 'owner_gemini') {
    if (!params.authToken) {
      throw new Error('請先登入授權擁有者帳號以使用專屬 Gemini API 創作角色。');
    }
    const res = await fetch('/api/owner-ai/character/generate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.authToken}`,
      },
      body: JSON.stringify({
        prompt: params.prompt,
        styleTag: params.styleTag,
        preferredCategory: params.preferredCategory,
        preferredGender: params.preferredGender,
        imageBase64: params.imageBase64 || '',
        imageMimeType: params.imageMimeType || '',
        language: params.language,
      }),
    });
    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(
        errData.error || `專屬 Gemini API 生成角色失敗（HTTP ${res.status}）。`
      );
    }
    return (await res.json()) as GeneratedCharacterDraft;
  }

  const langName = (LANGUAGE_RULES[params.language] ?? LANGUAGE_RULES['zh-Hant']).name;
  const systemPrompt = [
    '你是原創故事角色企劃師，請嚴格只回傳一個合法 JSON 物件，不要加任何前言或後語。',
    '所有內容必須全年齡適宜（SFW）。',
    `文字欄位請使用「${langName}」，JSON 鍵名必須完全為：`,
    '{"name":"角色名","title":"身份頭銜","category":"固定分類","gender":"female|male|neutral","tagline":"一句話簡介","personality":"性格特質","speakingStyle":"說話風格","backstory":"背景故事","greeting":"包含*動作描寫*的開場白","portraitPreset":"預設風格ID"}',
    `category 只能從 [${CHARACTER_CATEGORIES.join(', ')}] 擇一。`,
    `portraitPreset 只能從 [${VALID_PORTRAIT_PRESETS.join(', ')}] 擇一。`,
  ].join('\n');

  const userLines: string[] = [];
  if (params.styleTag) userLines.push(`風格關鍵詞：${params.styleTag}`);
  if (params.prompt) userLines.push(`自我介紹／構想說明：${params.prompt}`);
  if (params.hasLocalImage) {
    userLines.push('使用者已上傳專屬本地立繪照片，請打造與上述風格與氣質相襯的電影感人設。');
  }
  userLines.push(`偏好分類：${params.preferredCategory}，偏好性別：${params.preferredGender}`);

  const raw = await runChatStreamWithProvider(
    params.config,
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userLines.join('\n') },
    ],
    {
      maxTokens: 520,
      onProgress: params.onProgress,
    }
  );

  const parsed = extractFirstJsonObject(raw) ?? {};
  const str = (key: string, max: number, fallback: string) => {
    const val = parsed[key];
    return typeof val === 'string' && val.trim() ? val.trim().slice(0, max) : fallback;
  };

  const rawCat = typeof parsed.category === 'string' ? parsed.category.trim() : '';
  const safeCategory: CharacterCategory = CHARACTER_CATEGORIES.includes(
    rawCat as CharacterCategory
  )
    ? (rawCat as CharacterCategory)
    : params.preferredCategory;

  const rawGender = typeof parsed.gender === 'string' ? parsed.gender.trim() : '';
  const safeGender: CharacterGender = CHARACTER_GENDERS.includes(rawGender as CharacterGender)
    ? (rawGender as CharacterGender)
    : params.preferredGender;

  const rawPreset = typeof parsed.portraitPreset === 'string' ? parsed.portraitPreset.trim() : '';
  const safePreset = VALID_PORTRAIT_PRESETS.includes(
    rawPreset as (typeof VALID_PORTRAIT_PRESETS)[number]
  )
    ? rawPreset
    : 'shenmo_ceo';

  const fallbackTheme = params.styleTag || params.prompt.slice(0, 24) || '星光物語';

  return {
    name: str('name', 40, '星語旅者'),
    title: str('title', 60, `${fallbackTheme}守護者`),
    category: safeCategory,
    gender: safeGender,
    tagline: str('tagline', 120, '在光影交錯的世界裡，等待與你展開全新篇章。'),
    personality: str('personality', 300, '細膩溫柔、觀察力敏銳，待人真誠且富有想像力。'),
    speakingStyle: str('speakingStyle', 200, '語氣自然流暢，帶著溫柔節奏與細膩共鳴。'),
    backstory: str(
      'backstory',
      1200,
      params.prompt || '來自靜謐而充滿故事的城市角落，總是收藏著旅人遺落的記憶與夢想。'
    ),
    greeting: str(
      'greeting',
      500,
      '*輕輕抬眼望向你，唇角揚起柔和的弧度*「歡迎來到我的世界，今天想從哪一段故事開始聊呢？」'
    ),
    portraitPreset: safePreset,
  };
}
