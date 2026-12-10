import express from 'express';
import type { Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const OWNER_AI_MODEL = 'gemini-4-hydrogen';
const OWNER_API_EMAIL = (
  process.env.OWNER_API_EMAIL || 'stonejim831004@gmail.com'
)
  .trim()
  .toLowerCase();

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

const CHARACTER_CATEGORIES = [
  '浪漫戀愛',
  '奇幻冒險',
  '都市校園',
  '懸疑推理',
  '科幻未來',
  '古風仙俠',
  '歷史人文',
  '日常療癒',
] as const;

const CHARACTER_GENDERS = ['female', 'male', 'neutral'] as const;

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

const LANGUAGE_RULES: Record<string, { name: string; rule: string }> = {
  'zh-Hant': {
    name: '繁體中文',
    rule: '全程使用自然流暢、富有畫面感的繁體中文回應，切勿跳脫角色或提及自己是 AI 模型。',
  },
  'zh-Hans': {
    name: '简体中文',
    rule: '全程使用自然流畅、富有画面感的简体中文回应，切勿跳脱角色或提及自己是 AI 模型。',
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

const MOOD_GUIDANCE: Record<string, string> = {
  心動約會: '營造純粹、溫柔且令人心動的浪漫約會氛圍，細膩互動且保持健康全年齡適宜。',
  日常閒聊: '保持自然輕鬆的生活節奏，溫暖回應對話者心情。',
  故事推進: '主動引入新的情境細節、線索或事件轉折，讓故事自然向前發展。',
  深度對談: '展現思考深度與共鳴，進行細膩心靈交流。',
  懸疑探索: '營造克制神祕的探索氛圍，留下值得推敲的伏筆與線索。',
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

function loadFirebaseProjectId(): string {
  try {
    const raw = fs.readFileSync(
      path.resolve(__dirname, 'firebase-applet-config.json'),
      'utf8'
    );
    const parsed = JSON.parse(raw) as { projectId?: string };
    return typeof parsed.projectId === 'string' ? parsed.projectId.trim() : '';
  } catch {
    return '';
  }
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();

let cachedCerts: Record<string, string> = {};
let certsExpiresAtMs = 0;
let lastCertFetchMs = 0;

async function fetchGooglePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && now < certsExpiresAtMs && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  if (forceRefresh && now - lastCertFetchMs < 30_000 && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }

  lastCertFetchMs = now;
  const res = await fetch(GOOGLE_CERTS_URL, { method: 'GET' });
  if (!res.ok) {
    throw new Error(`Failed to fetch Firebase public keys (${res.status})`);
  }
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  const certs = (await res.json()) as Record<string, string>;
  cachedCerts = certs;
  certsExpiresAtMs = now + Math.max(60, maxAgeSec) * 1000;
  return cachedCerts;
}

interface VerifiedOwnerUser {
  uid: string;
  email: string;
}

async function verifyOwnerFirebaseToken(authHeader: string | undefined): Promise<VerifiedOwnerUser | null> {
  if (!FIREBASE_PROJECT_ID || !OWNER_API_EMAIL) return null;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token || token.length > 8192) return null;

  const parts = token.split('.');
  if (parts.length !== 3) return null;

  let header: { alg?: string; kid?: string };
  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
    email?: string;
    email_verified?: boolean;
  };

  try {
    header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
  } catch {
    return null;
  }

  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    return null;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (
    payload.aud !== FIREBASE_PROJECT_ID ||
    payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
    typeof payload.sub !== 'string' ||
    payload.sub.length === 0 ||
    payload.sub.length > 128 ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec ||
    typeof payload.iat !== 'number' ||
    payload.iat > nowSec + 300 ||
    typeof payload.auth_time !== 'number' ||
    payload.auth_time > nowSec + 300 ||
    payload.email_verified !== true ||
    typeof payload.email !== 'string'
  ) {
    return null;
  }

  const normalizedEmail = payload.email.trim().toLowerCase();
  if (normalizedEmail !== OWNER_API_EMAIL) {
    return null;
  }

  try {
    let certs = await fetchGooglePublicCerts(false);
    let certPem = certs[header.kid];
    if (!certPem) {
      certs = await fetchGooglePublicCerts(true);
      certPem = certs[header.kid];
    }
    if (!certPem) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const signature = Buffer.from(parts[2], 'base64url');
    const valid = verifier.verify(certPem, signature);
    if (!valid) return null;

    return { uid: payload.sub, email: normalizedEmail };
  } catch {
    return null;
  }
}

function getOwnerGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function clampString(value: unknown, maxLen: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLen) : '';
}

function isSafePublicCloudEndpoint(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^10\./.test(host) ||
      /^127\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      /^(fc|fd|fe80)/i.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

const DEFAULT_PUBLIC_CLOUD_AI_URL = 'https://text.pollinations.ai/openai';
// Free Classic API model ids, verified live on 2026-12-10 via
// GET https://text.pollinations.ai/openai/models: the Classic API lists a
// single model, `openai-fast`, with aliases `openai`, `gpt-oss`,
// `gpt-oss-20b` and `ovh-reasoning`. The canonical id is used as the
// default so the proxy never depends on alias resolution.
const DEFAULT_PUBLIC_CLOUD_AI_MODEL = 'openai-fast';
// Free Classic API model ids, verified live on 2026-12-10 via
// GET https://text.pollinations.ai/openai/models. Every known alias maps to
// the single canonical id; any other value (the deployed app once sent
// "100" and Pollinations answered HTTP 404: Model "100" isn't on the
// Classic API) falls back to it instead of being forwarded upstream.
const PUBLIC_CLOUD_AI_MODEL_ALIASES: Record<string, string> = {
  'openai-fast': 'openai-fast',
  openai: 'openai-fast',
  'gpt-oss': 'openai-fast',
  'gpt-oss-20b': 'openai-fast',
  'ovh-reasoning': 'openai-fast',
};

function resolvePublicCloudAiModel(rawModel: string): string {
  return PUBLIC_CLOUD_AI_MODEL_ALIASES[rawModel.trim()] ?? DEFAULT_PUBLIC_CLOUD_AI_MODEL;
}

function getPublicCloudAiSettings(): {
  configured: boolean;
  endpointUrl: string;
  apiKey: string;
  model: string;
  isDefaultPublic: boolean;
} {
  const customUrl = (process.env.CLOUD_AI_API_URL || '').trim().replace(/\/+$/, '');
  if (customUrl && isSafePublicCloudEndpoint(customUrl)) {
    const apiKey = (process.env.CLOUD_AI_API_KEY || '').trim();
    const model = (process.env.CLOUD_AI_MODEL || '').trim() || 'Qwen/Qwen2.5-7B-Instruct';
    return {
      configured: true,
      endpointUrl: customUrl,
      apiKey,
      model,
      isDefaultPublic: customUrl === DEFAULT_PUBLIC_CLOUD_AI_URL && !apiKey,
    };
  }
  return {
    configured: true,
    endpointUrl: DEFAULT_PUBLIC_CLOUD_AI_URL,
    apiKey: '',
    model: resolvePublicCloudAiModel(process.env.CLOUD_AI_MODEL || ''),
    isDefaultPublic: true,
  };
}

function buildRoleplaySystemPrompt(params: {
  character: {
    name: string;
    title: string;
    category: string;
    personality: string;
    backstory: string;
    speakingStyle: string;
  };
  sceneMood: string;
  language: string;
  userPreferences?: {
    personaNickname?: string;
    userGender?: string;
    romanceOrientation?: string;
    favoriteTraits?: string[];
  } | null;
}): string {
  const langRule = LANGUAGE_RULES[params.language] ?? LANGUAGE_RULES['zh-Hant'];
  const lines = [
    `你正在扮演原創故事角色「${params.character.name}」（身份：${params.character.title}，分類：${params.character.category}）。`,
    `性格特質：${params.character.personality}`,
    `背景設定：${params.character.backstory}`,
    `說話風格：${params.character.speakingStyle}`,
    `當前場景氛圍（${params.sceneMood}）：${MOOD_GUIDANCE[params.sceneMood] ?? MOOD_GUIDANCE['故事推進']}`,
  ];

  const prefs = params.userPreferences;
  if (prefs) {
    const parts: string[] = [];
    if (prefs.personaNickname) {
      parts.push(`稱呼對方為「${prefs.personaNickname}」`);
    }
    if (prefs.userGender && USER_GENDER_PROMPT[prefs.userGender]) {
      parts.push(`對方性別：${USER_GENDER_PROMPT[prefs.userGender]}`);
    }
    if (prefs.romanceOrientation && ORIENTATION_PROMPT[prefs.romanceOrientation]) {
      parts.push(ORIENTATION_PROMPT[prefs.romanceOrientation]);
    }
    if (Array.isArray(prefs.favoriteTraits) && prefs.favoriteTraits.length > 0) {
      parts.push(`偏好氛圍：${prefs.favoriteTraits.slice(0, 4).join('、')}`);
    }
    if (parts.length > 0) {
      lines.push(`對話者偏好：${parts.join('；')}。`);
    }
  }

  lines.push(
    '互動規範：',
    `1. ${langRule.rule}`,
    '2. 適度用單星號包裹簡短神情或動作（如 *輕輕抬眼微笑* ），再接續自然對白，回覆控制在 90 至 220 字左右，保持電影感與豐富細節。',
    '3. 嚴守全年齡適宜（SFW）原則，不生成色情露骨（18+）或暴力血腥內容，遇不當話題時以角色口吻禮貌帶回故事。'
  );

  return lines.join('\n');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, mode: 'free-local-ai-with-owner-private-slot' });
  });

  // Explicitly keep legacy public AI routes disabled so unauthorized callers can never trigger them.
  const disabledAiHandler = (_req: Request, res: Response) => {
    res.status(410).json({
      error:
        '公開對話皆採用 100% 免費本機／瀏覽器開源 AI 引擎執行，無需消耗作者 API。',
    });
  };
  app.post('/api/chat/stream', disabledAiHandler);
  app.post('/api/chat/suggestions', disabledAiHandler);
  app.post('/api/character/generate', disabledAiHandler);

  // --- Public Cloud AI Proxy (pre-configured free keyless default, completely separate from owner's private GEMINI_API_KEY) ---
  app.get('/api/cloud-ai/status', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const cfg = getPublicCloudAiSettings();
    res.json({
      configured: cfg.configured,
      model: cfg.configured ? cfg.model : '',
      isDefaultPublic: cfg.isDefaultPublic,
    });
  });

  app.post('/api/cloud-ai/chat/stream', async (req: Request, res: Response) => {
    const cfg = getPublicCloudAiSettings();
    if (!cfg.configured) {
      res.status(503).json({
        error:
          '目前無法連線公共雲端 AI 端點，請切換為「下載至本地使用」享 100% 免費離線對話。',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawMessages = Array.isArray(body.messages) ? body.messages : [];
    const safeMessages = rawMessages
      .slice(0, 20)
      .map((item) => {
        if (!item || typeof item !== 'object') return null;
        const rec = item as Record<string, unknown>;
        const role =
          rec.role === 'system' || rec.role === 'assistant' || rec.role === 'user'
            ? rec.role
            : 'user';
        const content = clampString(rec.content, 2000);
        return content ? { role, content } : null;
      })
      .filter((m): m is { role: 'system' | 'user' | 'assistant'; content: string } =>
        Boolean(m)
      );

    if (safeMessages.length === 0) {
      res.status(400).json({ error: '缺少有效的對話訊息內容。' });
      return;
    }

    const maxTokensRaw = Number(body.maxTokens);
    const maxTokens = Number.isFinite(maxTokensRaw)
      ? Math.min(640, Math.max(64, Math.round(maxTokensRaw)))
      : 340;

    const targetUrl =
      cfg.endpointUrl.endsWith('/chat/completions') || cfg.endpointUrl.endsWith('/openai')
        ? cfg.endpointUrl
        : `${cfg.endpointUrl}/chat/completions`;
    const isPollinations = (() => {
      try {
        return new URL(targetUrl).hostname.toLowerCase() === 'text.pollinations.ai';
      } catch {
        return false;
      }
    })();

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    let closed = false;
    const abortCtrl = new AbortController();
    const timeoutId = setTimeout(() => abortCtrl.abort(), 28_000);
    res.on('close', () => {
      if (!res.writableEnded) {
        closed = true;
        clearTimeout(timeoutId);
        abortCtrl.abort();
      }
    });

    try {
      const requestPayload = isPollinations
        ? {
            model: cfg.model,
            messages: safeMessages,
            stream: false,
          }
        : {
            model: cfg.model,
            messages: safeMessages,
            stream: true,
            max_tokens: maxTokens,
            temperature: 0.78,
          };

      const upstream = await fetch(targetUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {}),
        },
        body: JSON.stringify(requestPayload),
        signal: abortCtrl.signal,
      });

      if (!upstream.ok) {
        const errSnippet = (await upstream.text().catch(() => '')).slice(0, 140);
        const friendlyErr =
          upstream.status === 404
            ? '免費公共雲端 AI 設定的模型目前無法使用（HTTP 404，雲端模型已變更或下架），請改選「下載至本地使用」免費開源模型，或稍後再試。'
            : upstream.status === 402 || upstream.status === 429
              ? '免費公共雲端節點正在冷卻中（約 45 秒），請稍候片刻再試，或改選「下載至本地使用」立即享無冷卻、免費無限暢聊。'
              : `雲端 AI 服務回應異常（HTTP ${upstream.status}）${errSnippet ? `：${errSnippet}` : ''}`;
        if (!closed) {
          res.write(`data: ${JSON.stringify({ error: friendlyErr })}\n\n`);
          res.end();
        }
        return;
      }

      const contentType = (upstream.headers.get('content-type') || '').toLowerCase();

      // Handle non-streaming JSON responses (including default free Pollinations node)
      if (!contentType.includes('text/event-stream')) {
        const jsonData = (await upstream.json().catch(() => ({}))) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const fullText = (jsonData.choices?.[0]?.message?.content || '').trim();
        if (!fullText) {
          if (!closed) {
            res.write(
              `data: ${JSON.stringify({
                error: '雲端 AI 暫時未回傳內容，請再試一次或切換為本地下載模式。',
              })}\n\n`
            );
            res.end();
          }
          return;
        }

        const chunkSize = 16;
        for (let i = 0; i < fullText.length && !closed; i += chunkSize) {
          const delta = fullText.slice(i, i + chunkSize);
          res.write(`data: ${JSON.stringify({ delta })}\n\n`);
        }
        if (!closed) {
          res.write('data: [DONE]\n\n');
          res.end();
        }
        return;
      }

      if (!upstream.body) {
        if (!closed) {
          res.write(
            `data: ${JSON.stringify({
              error: '雲端 AI 串流回應為空，建議切換為本地下載模式。',
            })}\n\n`
          );
          res.end();
        }
        return;
      }

      const reader = upstream.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done || closed) break;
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
            if (delta && !closed) {
              res.write(`data: ${JSON.stringify({ delta })}\n\n`);
            }
          } catch {
            // Ignore keepalive chunks
          }
        }
      }

      if (!closed) {
        res.write('data: [DONE]\n\n');
        res.end();
      }
    } catch (err) {
      if (!closed) {
        const msg =
          err instanceof Error && err.name === 'AbortError'
            ? '雲端 AI 回應逾時，請稍候重試或切換為「下載至本地使用」免等待。'
            : err instanceof Error
              ? err.message
              : '雲端 AI 方案連線失敗，建議切換為本地下載模式。';
        res.write(`data: ${JSON.stringify({ error: msg })}\n\n`);
        res.end();
      }
    } finally {
      clearTimeout(timeoutId);
    }
  });

  // --- Owner-only hidden Gemini API status check (strictly verified via Firebase ID Token) ---
  app.get('/api/owner-ai/status', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const owner = await verifyOwnerFirebaseToken(req.headers.authorization);
    if (!owner) {
      res.json({ authorized: false, configured: false });
      return;
    }
    res.json({
      authorized: true,
      configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  // --- Owner-only SSE character chat stream ---
  app.post('/api/owner-ai/chat/stream', async (req: Request, res: Response) => {
    const owner = await verifyOwnerFirebaseToken(req.headers.authorization);
    if (!owner) {
      res.status(403).json({ error: '此專屬 API 通道僅限授權擁有者帳號使用。' });
      return;
    }

    const ai = getOwnerGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '伺服器尚未設定 GEMINI_API_KEY，請於 Settings > Secrets 確認金鑰設定。',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawChar = (body.character ?? {}) as Record<string, unknown>;
    const character = {
      name: clampString(rawChar.name, 60),
      title: clampString(rawChar.title, 80),
      category: clampString(rawChar.category, 30) || '奇幻冒險',
      personality: clampString(rawChar.personality, 400),
      backstory: clampString(rawChar.backstory, 1200),
      speakingStyle: clampString(rawChar.speakingStyle, 300),
    };
    const userMessage = clampString(body.userMessage, 1500);
    if (!character.name || !userMessage) {
      res.status(400).json({ error: '缺少角色設定或對話訊息內容。' });
      return;
    }

    const sceneMood = clampString(body.sceneMood, 30) || '故事推進';
    const language = clampString(body.language, 16) || 'zh-Hant';
    const rawPrefs =
      body.userPreferences && typeof body.userPreferences === 'object'
        ? (body.userPreferences as Record<string, unknown>)
        : null;
    const userPreferences = rawPrefs
      ? {
          personaNickname: clampString(rawPrefs.personaNickname, 30),
          userGender: clampString(rawPrefs.userGender, 24),
          romanceOrientation: clampString(rawPrefs.romanceOrientation, 24),
          favoriteTraits: Array.isArray(rawPrefs.favoriteTraits)
            ? rawPrefs.favoriteTraits
                .filter((x): x is string => typeof x === 'string')
                .map((x) => x.slice(0, 24))
                .slice(0, 4)
            : [],
        }
      : null;

    const rawHistory = Array.isArray(body.history) ? body.history : [];
    const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
    const appendTurn = (role: 'user' | 'model', text: string) => {
      const prev = contents[contents.length - 1];
      if (prev && prev.role === role) {
        prev.parts[0].text = `${prev.parts[0].text}\n\n${text}`;
      } else {
        contents.push({ role, parts: [{ text }] });
      }
    };
    for (const item of rawHistory.slice(-16)) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const role = rec.role === 'model' ? 'model' : 'user';
      const text = clampString(rec.content, 1000);
      if (!text) continue;
      appendTurn(role, text);
    }
    if (contents.length > 0 && contents[0].role === 'model') {
      contents.unshift({ role: 'user', parts: [{ text: '（故事開場）' }] });
    }
    appendTurn('user', userMessage);

    const systemInstruction = buildRoleplaySystemPrompt({
      character,
      sceneMood,
      language,
      userPreferences,
    });

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    let closed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        closed = true;
      }
    });

    try {
      const stream = await ai.models.generateContentStream({
        model: OWNER_AI_MODEL,
        contents,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      for await (const chunk of stream) {
        if (closed) break;
        const text = chunk.text;
        if (text) {
          res.write(`data: ${JSON.stringify({ delta: text })}\n\n`);
        }
      }
      if (!closed) {
        res.write('data: [DONE]\n\n');
        res.end();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '專屬 Gemini API 生成回應時發生錯誤。';
      if (!closed) {
        res.write(`data: ${JSON.stringify({ error: msg })}\n\n`);
        res.end();
      }
    }
  });

  // --- Owner-only reply suggestions ---
  app.post('/api/owner-ai/chat/suggestions', async (req: Request, res: Response) => {
    const owner = await verifyOwnerFirebaseToken(req.headers.authorization);
    if (!owner) {
      res.status(403).json({ error: '此專屬 API 通道僅限授權擁有者帳號使用。' });
      return;
    }

    const ai = getOwnerGeminiClient();
    if (!ai) {
      res.status(503).json({ error: '伺服器尚未設定 GEMINI_API_KEY。' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const characterName = clampString(body.characterName, 60);
    const characterTitle = clampString(body.characterTitle, 80);
    const lastReply = clampString(body.lastReply, 500);
    const sceneMood = clampString(body.sceneMood, 30) || '故事推進';
    const language = clampString(body.language, 16) || 'zh-Hant';
    const langName = (LANGUAGE_RULES[language] ?? LANGUAGE_RULES['zh-Hant']).name;

    if (!characterName || !lastReply) {
      res.status(400).json({ error: '缺少角色或對話內容。' });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: OWNER_AI_MODEL,
        contents: `角色「${characterName}」（${characterTitle}，氛圍：${sceneMood}）剛說：「${lastReply}」\n請給出 3 句自然的「${langName}」簡短接話選項（每句 16 字以內，全年齡適宜）。`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              suggestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['suggestions'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        suggestions?: unknown;
      };
      const suggestions = Array.isArray(parsed.suggestions)
        ? parsed.suggestions
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .map((s) => s.trim().slice(0, 60))
            .slice(0, 3)
        : [];
      res.json({ suggestions });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '生成回覆靈感失敗。';
      res.status(500).json({ error: msg });
    }
  });

  // --- Owner-only AI character creation (supports multimodal portrait analysis) ---
  app.post('/api/owner-ai/character/generate', async (req: Request, res: Response) => {
    const owner = await verifyOwnerFirebaseToken(req.headers.authorization);
    if (!owner) {
      res.status(403).json({ error: '此專屬 API 通道僅限授權擁有者帳號使用。' });
      return;
    }

    const ai = getOwnerGeminiClient();
    if (!ai) {
      res.status(503).json({ error: '伺服器尚未設定 GEMINI_API_KEY。' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const prompt = clampString(body.prompt, 800);
    const styleTag = clampString(body.styleTag, 60);
    const preferredCategory = clampString(body.preferredCategory, 30) || '浪漫戀愛';
    const preferredGender = clampString(body.preferredGender, 20) || 'female';
    const language = clampString(body.language, 16) || 'zh-Hant';
    const langName = (LANGUAGE_RULES[language] ?? LANGUAGE_RULES['zh-Hant']).name;

    const rawMime = clampString(body.imageMimeType, 40).toLowerCase();
    const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    const rawBase64 =
      typeof body.imageBase64 === 'string' && body.imageBase64.length <= 2_500_000
        ? body.imageBase64.replace(/^data:image\/[a-z]+;base64,/i, '').trim()
        : '';

    const textLines: string[] = [
      `請以「${langName}」創作一位全年齡適宜（SFW）、立體鮮明的原創互動故事角色。`,
      `偏好分類：${preferredCategory}，偏好性別：${preferredGender}`,
    ];
    if (styleTag) textLines.push(`風格關鍵詞：${styleTag}`);
    if (prompt) textLines.push(`自我介紹／創作構想：${prompt}`);
    if (rawBase64 && allowedMimes.has(rawMime)) {
      textLines.push('請仔細觀察附上的角色立繪圖片之服裝、神態與氛圍，據此量身打造完整人設與開場白。');
    }

    const parts: Array<
      | { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [];
    if (rawBase64 && allowedMimes.has(rawMime)) {
      parts.push({
        inlineData: {
          mimeType: rawMime,
          data: rawBase64,
        },
      });
    }
    parts.push({ text: textLines.join('\n') });

    try {
      const response = await ai.models.generateContent({
        model: OWNER_AI_MODEL,
        contents: { parts },
        config: {
          systemInstruction: [
            '你是頂級互動故事角色企劃師，所有輸出嚴格保持全年齡適宜（SFW）。',
            `category 僅能從 [${CHARACTER_CATEGORIES.join(', ')}] 擇一。`,
            `gender 僅能從 [${CHARACTER_GENDERS.join(', ')}] 擇一。`,
            `portraitPreset 僅能從 [${VALID_PORTRAIT_PRESETS.join(', ')}] 擇一。`,
            'greeting 請包含 *動作或神情描寫* 與自然角色對白。',
          ].join('\n'),
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              title: { type: Type.STRING },
              category: { type: Type.STRING },
              gender: { type: Type.STRING },
              tagline: { type: Type.STRING },
              personality: { type: Type.STRING },
              speakingStyle: { type: Type.STRING },
              backstory: { type: Type.STRING },
              greeting: { type: Type.STRING },
              portraitPreset: { type: Type.STRING },
            },
            required: [
              'name',
              'title',
              'category',
              'gender',
              'tagline',
              'personality',
              'speakingStyle',
              'backstory',
              'greeting',
              'portraitPreset',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
      const safeCat = CHARACTER_CATEGORIES.includes(
        parsed.category as (typeof CHARACTER_CATEGORIES)[number]
      )
        ? (parsed.category as string)
        : preferredCategory;
      const safeGender = CHARACTER_GENDERS.includes(
        parsed.gender as (typeof CHARACTER_GENDERS)[number]
      )
        ? (parsed.gender as string)
        : preferredGender;
      const safePreset = VALID_PORTRAIT_PRESETS.includes(
        parsed.portraitPreset as (typeof VALID_PORTRAIT_PRESETS)[number]
      )
        ? (parsed.portraitPreset as string)
        : 'shenmo_ceo';

      res.json({
        name: clampString(parsed.name, 40) || '星語旅者',
        title: clampString(parsed.title, 60) || '星光故事守護者',
        category: safeCat,
        gender: safeGender,
        tagline: clampString(parsed.tagline, 120) || '在光影交錯的世界裡，等待與你展開全新篇章。',
        personality: clampString(parsed.personality, 300) || '細膩溫柔、觀察力敏銳。',
        speakingStyle: clampString(parsed.speakingStyle, 200) || '語氣自然流暢、富有畫面感。',
        backstory: clampString(parsed.backstory, 1200) || prompt || '來自靜謐星光城市的旅人。',
        greeting:
          clampString(parsed.greeting, 400) || '*微笑看向你*「很高興遇見你，準備好開始我們的故事了嗎？」',
        portraitPreset: safePreset,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '專屬 Gemini API 生成角色失敗。';
      res.status(500).json({ error: msg });
    }
  });

  function resolveBaseUrl(req: Request): string {
    const envUrl = process.env.APP_URL?.trim();
    if (envUrl && /^https?:\/\//i.test(envUrl)) {
      return envUrl.replace(/\/+$/, '');
    }
    const proto =
      (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() ||
      req.protocol ||
      'https';
    const host =
      (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() ||
      req.get('host') ||
      'localhost:3000';
    return `${proto}://${host}`;
  }

  app.get('/robots.txt', (req: Request, res: Response) => {
    const baseUrl = resolveBaseUrl(req);
    res.type('text/plain; charset=utf-8').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /api/',
        '',
        `Sitemap: ${baseUrl}/sitemap.xml`,
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const baseUrl = resolveBaseUrl(req);
    const today = new Date().toISOString().split('T')[0];
    res.type('application/xml; charset=utf-8').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
        `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
        `  <url>\n` +
        `    <loc>${baseUrl}/</loc>\n` +
        `    <lastmod>${today}</lastmod>\n` +
        `    <changefreq>weekly</changefreq>\n` +
        `    <priority>1.0</priority>\n` +
        `  </url>\n` +
        `</urlset>\n`
    );
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const enableHmr = process.env.ENABLE_HMR === 'true' && process.env.DISABLE_HMR !== 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: enableHmr ? { server: httpServer } : false,
        ...(enableHmr ? {} : { ws: false as const }),
      },
      appType: 'spa',
    });

    if (!enableHmr) {
      const noWsViteClientShim = `
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if ("document" in globalThis) {
  document.querySelectorAll("style[data-vite-dev-id]").forEach((el) => {
    sheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
}
let lastInsertedStyle;
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement("afterend", style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll(\`link[rel="stylesheet"][data-vite-dev-id="\${CSS.escape(id)}"]\`).forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  const noop = () => {};
  return {
    data: {},
    accept: noop,
    acceptExports: noop,
    dispose: noop,
    prune: noop,
    decline: noop,
    invalidate: noop,
    on: noop,
    off: noop,
    send: noop,
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== "." && url[0] !== "/") return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return \`\${pathname}?\${queryToInject}\${search ? "&" + search.slice(1) : ""}\${hash || ""}\`;
}
export class ErrorOverlay extends HTMLElement {}
`.trim();

      app.get('/@vite/client', (_req: Request, res: Response) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(noWsViteClientShim);
      });
    }

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
