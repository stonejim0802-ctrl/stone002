export type CharacterCategory =
  | '浪漫戀愛'
  | '都市校園'
  | '古風仙俠'
  | '奇幻冒險'
  | '科幻未來'
  | '懸疑推理'
  | '歷史人文'
  | '日常療癒';

export type CharacterGender = 'male' | 'female' | 'neutral';

export type CharacterVisibility = 'public' | 'private';

export type UserGender = 'male' | 'female' | 'nonbinary' | 'unspecified';

export type PreferredCharGender = 'female' | 'male' | 'all' | 'neutral';

export type RomanceOrientation =
  | 'hetero'
  | 'same_sex'
  | 'bi_pan'
  | 'platonic'
  | 'open';

export type PersonalityTrait =
  | '溫柔療癒'
  | '高冷傲嬌'
  | '陽光直球'
  | '沉穩守護'
  | '知性文藝'
  | '幽默俏皮'
  | '神祕推理'
  | '青梅竹馬';

export type SceneMood =
  | '心動約會'
  | '故事推進'
  | '日常閒聊'
  | '深度對談'
  | '懸疑探索';

export const CHARACTER_CATEGORIES: readonly CharacterCategory[] = [
  '浪漫戀愛',
  '都市校園',
  '古風仙俠',
  '奇幻冒險',
  '科幻未來',
  '懸疑推理',
  '歷史人文',
  '日常療癒',
] as const;

export const CHARACTER_GENDERS: readonly CharacterGender[] = [
  'female',
  'male',
  'neutral',
] as const;

export const CHARACTER_GENDER_LABELS: Record<CharacterGender, string> = {
  female: '女性角色',
  male: '男性角色',
  neutral: '中性／多元',
};

export const USER_GENDERS: readonly UserGender[] = [
  'female',
  'male',
  'nonbinary',
  'unspecified',
] as const;

export const USER_GENDER_LABELS: Record<UserGender, string> = {
  female: '女性',
  male: '男性',
  nonbinary: '非二元／多元性別',
  unspecified: '暫不透露',
};

export const PREFERRED_CHAR_GENDERS: readonly PreferredCharGender[] = [
  'female',
  'male',
  'all',
  'neutral',
] as const;

export const PREFERRED_CHAR_GENDER_LABELS: Record<PreferredCharGender, string> = {
  female: '女性角色',
  male: '男性角色',
  all: '男女皆可',
  neutral: '中性／多元角色',
};

export const ROMANCE_ORIENTATIONS: readonly RomanceOrientation[] = [
  'hetero',
  'same_sex',
  'bi_pan',
  'platonic',
  'open',
] as const;

export const ROMANCE_ORIENTATION_LABELS: Record<RomanceOrientation, string> = {
  hetero: '異性戀情節（BG）',
  same_sex: '同性戀情節（BL / GL）',
  bi_pan: '雙性戀／多元心動',
  platonic: '純友誼與劇情冒險',
  open: '不限取向・隨緣探索',
};

export const PERSONALITY_TRAITS: readonly PersonalityTrait[] = [
  '溫柔療癒',
  '高冷傲嬌',
  '陽光直球',
  '沉穩守護',
  '知性文藝',
  '幽默俏皮',
  '神祕推理',
  '青梅竹馬',
] as const;

export const SCENE_MOODS: readonly SceneMood[] = [
  '心動約會',
  '故事推進',
  '日常閒聊',
  '深度對談',
  '懸疑探索',
] as const;

/**
 * Validation limits synchronized verbatim with firebase-blueprint.json & firestore.rules
 */
export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  ID_MAX: 128,
  DISPLAY_NAME_MAX: 80,
  PERSONA_NICKNAME_MAX: 24,
  CREATOR_NAME_MAX: 80,
  PHOTO_URL_MAX: 500,
  CHAR_NAME_MAX: 40,
  CHAR_TITLE_MAX: 60,
  CHAR_TAGLINE_MAX: 120,
  CHAR_PERSONALITY_MAX: 300,
  CHAR_BACKSTORY_MAX: 1200,
  CHAR_GREETING_MAX: 500,
  CHAR_STYLE_MAX: 200,
  PORTRAIT_PRESET_MAX: 64,
  CUSTOM_PORTRAIT_MAX: 160000,
  CUSTOM_PORTRAIT_PATTERN: /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/,
  PREVIEW_MAX: 600,
  PREVIEW_PLAINTEXT_MAX: 80,
  MESSAGE_MAX: 12000,
  MESSAGE_PLAINTEXT_MAX: 2000,
  MAX_MESSAGES_PER_CONVERSATION: 5000,
  MAX_FAVORITE_CATEGORIES: 8,
  MAX_FAVORITE_TRAITS: 6,
  ENCRYPTION_SALT_MAX: 64,
  ENCRYPTION_WRAPPED_KEY_MAX: 256,
  ENCRYPTION_IV_MAX: 64,
} as const;

export interface EncryptionVaultMeta {
  salt: string;
  wrappedKey: string;
  wrapIv: string;
  iterations: number;
  version: number;
}

export interface UserPreferences {
  preferencesCompleted: boolean;
  personaNickname: string;
  userGender: UserGender;
  preferredCharGender: PreferredCharGender;
  romanceOrientation: RomanceOrientation;
  favoriteCategories: CharacterCategory[];
  favoriteTraits: PersonalityTrait[];
}

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  preferencesCompleted: false,
  personaNickname: '',
  userGender: 'unspecified',
  preferredCharGender: 'all',
  romanceOrientation: 'open',
  favoriteCategories: [],
  favoriteTraits: [],
};

export interface CharacterProfile {
  id: string;
  name: string;
  title: string;
  category: CharacterCategory;
  gender?: CharacterGender;
  tagline: string;
  personality: string;
  backstory: string;
  greeting: string;
  speakingStyle: string;
  portraitPreset: string;
  customPortraitUrl?: string;
  starterPrompts?: string[];
  isCustom?: boolean;
  visibility?: CharacterVisibility;
  creatorName?: string;
  ownerId?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface ConversationSummary {
  id: string;
  ownerId: string;
  characterId: string;
  characterName: string;
  characterTitle: string;
  portraitPreset: string;
  sceneMood: SceneMood;
  lastMessagePreview: string;
  messageCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ChatMessageItem {
  id: string;
  role: 'user' | 'model';
  content: string;
  createdAtMs: number;
  isStreaming?: boolean;
}

export interface CharacterFormInput {
  name: string;
  title: string;
  category: CharacterCategory;
  gender: CharacterGender;
  tagline: string;
  personality: string;
  backstory: string;
  greeting: string;
  speakingStyle: string;
  portraitPreset: string;
  customPortraitUrl?: string;
  visibility: CharacterVisibility;
}

export function isValidCustomPortraitUrl(url: string | undefined): boolean {
  if (!url) return true;
  return (
    url.length <= BLUEPRINT_LIMITS.CUSTOM_PORTRAIT_MAX &&
    BLUEPRINT_LIMITS.CUSTOM_PORTRAIT_PATTERN.test(url)
  );
}

export function validateCharacterForm(input: CharacterFormInput): string | null {
  const name = input.name.trim();
  const title = input.title.trim();
  const tagline = input.tagline.trim();
  const personality = input.personality.trim();
  const backstory = input.backstory.trim();
  const greeting = input.greeting.trim();
  const speakingStyle = input.speakingStyle.trim();

  if (!name || name.length > BLUEPRINT_LIMITS.CHAR_NAME_MAX) {
    return `角色名稱需為 1 至 ${BLUEPRINT_LIMITS.CHAR_NAME_MAX} 字。`;
  }
  if (!title || title.length > BLUEPRINT_LIMITS.CHAR_TITLE_MAX) {
    return `角色身份需為 1 至 ${BLUEPRINT_LIMITS.CHAR_TITLE_MAX} 字。`;
  }
  if (!CHARACTER_CATEGORIES.includes(input.category)) {
    return '請選擇有效的世界觀分類。';
  }
  if (!CHARACTER_GENDERS.includes(input.gender)) {
    return '請選擇有效的角色性別設定。';
  }
  if (!tagline || tagline.length > BLUEPRINT_LIMITS.CHAR_TAGLINE_MAX) {
    return `角色簡介需為 1 至 ${BLUEPRINT_LIMITS.CHAR_TAGLINE_MAX} 字。`;
  }
  if (!personality || personality.length > BLUEPRINT_LIMITS.CHAR_PERSONALITY_MAX) {
    return `性格特質需為 1 至 ${BLUEPRINT_LIMITS.CHAR_PERSONALITY_MAX} 字。`;
  }
  if (!backstory || backstory.length > BLUEPRINT_LIMITS.CHAR_BACKSTORY_MAX) {
    return `背景故事需為 1 至 ${BLUEPRINT_LIMITS.CHAR_BACKSTORY_MAX} 字。`;
  }
  if (!greeting || greeting.length > BLUEPRINT_LIMITS.CHAR_GREETING_MAX) {
    return `開場白需為 1 至 ${BLUEPRINT_LIMITS.CHAR_GREETING_MAX} 字。`;
  }
  if (!speakingStyle || speakingStyle.length > BLUEPRINT_LIMITS.CHAR_STYLE_MAX) {
    return `說話風格需為 1 至 ${BLUEPRINT_LIMITS.CHAR_STYLE_MAX} 字。`;
  }
  if (
    !input.portraitPreset ||
    input.portraitPreset.length > BLUEPRINT_LIMITS.PORTRAIT_PRESET_MAX ||
    !BLUEPRINT_LIMITS.ID_PATTERN.test(input.portraitPreset)
  ) {
    return '請選擇有效的角色立繪風格。';
  }
  if (!isValidCustomPortraitUrl(input.customPortraitUrl)) {
    return '本地立繪圖片格式不符或檔案過大，請重新選擇 JPG、PNG 或 WebP 圖片。';
  }
  if (input.visibility !== 'public' && input.visibility !== 'private') {
    return '請選擇有效的公開或私人權限設定。';
  }
  return null;
}

export function generateSafeDocId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}
