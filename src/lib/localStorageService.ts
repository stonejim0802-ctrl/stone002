/**
 * Local-Only Device Storage Service (Zero Cloud / Zero Google Upload)
 *
 * Used whenever the user enables "僅儲存於本機裝置（不上傳 Google 帳號）"
 * either as a guest choosing "之後再登入" or as a signed-in user opting out of cloud sync.
 */
import {
  BLUEPRINT_LIMITS,
  generateSafeDocId,
  type CharacterFormInput,
  type CharacterProfile,
  type ChatMessageItem,
  type ConversationSummary,
  type SceneMood,
  type UserPreferences,
} from '../types/character';

export type StorageMode = 'cloud' | 'local' | 'ephemeral';

const STORAGE_MODE_KEY = 'lumina_storage_mode_v1';
const WELCOME_ACK_KEY = 'lumina_welcome_ack_v1';
const LOCAL_CONVS_KEY = 'lumina_local_conversations_v1';
const LOCAL_MSGS_PREFIX = 'lumina_local_messages_v1_';
const LOCAL_CHARS_KEY = 'lumina_local_characters_v1';
const LOCAL_PREFS_KEY = 'lumina_local_preferences_v1';

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error('Local storage write failed:', err);
  }
}

export function getSavedStorageMode(): StorageMode | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_MODE_KEY);
    if (raw === 'cloud' || raw === 'local' || raw === 'ephemeral') {
      return raw;
    }
    return null;
  } catch {
    return null;
  }
}

export function setSavedStorageMode(mode: StorageMode): void {
  try {
    window.localStorage.setItem(STORAGE_MODE_KEY, mode);
  } catch {
    // Ignore storage quota errors
  }
}

export function hasAcknowledgedWelcome(): boolean {
  try {
    return window.sessionStorage.getItem(WELCOME_ACK_KEY) === '1';
  } catch {
    return false;
  }
}

export function markWelcomeAcknowledged(): void {
  try {
    window.sessionStorage.setItem(WELCOME_ACK_KEY, '1');
  } catch {
    // Ignore
  }
}

// --- Local Preferences ---
export function loadLocalPreferences(): UserPreferences | null {
  return safeReadJson<UserPreferences | null>(LOCAL_PREFS_KEY, null);
}

export function saveLocalPreferences(prefs: UserPreferences): void {
  safeWriteJson(LOCAL_PREFS_KEY, prefs);
}

// --- Local Conversations & Messages ---
export function loadLocalConversations(): ConversationSummary[] {
  const list = safeReadJson<ConversationSummary[]>(LOCAL_CONVS_KEY, []);
  return Array.isArray(list)
    ? list.sort((a, b) => b.updatedAtMs - a.updatedAtMs)
    : [];
}

export function createLocalConversation(
  character: CharacterProfile,
  sceneMood: SceneMood
): ConversationSummary {
  const conversationId = generateSafeDocId('lconv');
  const now = Date.now();
  const greetingPlain = character.greeting.slice(0, BLUEPRINT_LIMITS.MESSAGE_PLAINTEXT_MAX);
  const preview = greetingPlain.slice(0, BLUEPRINT_LIMITS.PREVIEW_PLAINTEXT_MAX);

  const summary: ConversationSummary = {
    id: conversationId,
    ownerId: 'local_device',
    characterId: character.id,
    characterName: character.name,
    characterTitle: character.title,
    portraitPreset: character.portraitPreset,
    sceneMood,
    lastMessagePreview: preview,
    messageCount: 1,
    createdAtMs: now,
    updatedAtMs: now,
  };

  const existing = loadLocalConversations();
  safeWriteJson(LOCAL_CONVS_KEY, [summary, ...existing].slice(0, 200));

  const greetingMsg: ChatMessageItem = {
    id: generateSafeDocId('lmsg'),
    role: 'model',
    content: greetingPlain,
    createdAtMs: now,
  };
  safeWriteJson(`${LOCAL_MSGS_PREFIX}${conversationId}`, [greetingMsg]);

  return summary;
}

export function loadLocalConversationMessages(conversationId: string): ChatMessageItem[] {
  const msgs = safeReadJson<ChatMessageItem[]>(
    `${LOCAL_MSGS_PREFIX}${conversationId}`,
    []
  );
  return Array.isArray(msgs)
    ? msgs.sort((a, b) => a.createdAtMs - b.createdAtMs)
    : [];
}

export function appendLocalConversationMessage(
  conversationId: string,
  role: 'user' | 'model',
  content: string,
  nextMessageCount: number
): void {
  const trimmed = content.trim().slice(0, BLUEPRINT_LIMITS.MESSAGE_PLAINTEXT_MAX);
  const now = Date.now();
  const existingMsgs = loadLocalConversationMessages(conversationId);
  const nextMsg: ChatMessageItem = {
    id: generateSafeDocId('lmsg'),
    role,
    content: trimmed,
    createdAtMs: now,
  };
  const combined = [...existingMsgs, nextMsg].slice(-1000);
  try {
    window.localStorage.setItem(`${LOCAL_MSGS_PREFIX}${conversationId}`, JSON.stringify(combined));
  } catch {
    // Only trim older local messages if browser localStorage actually hits storage quota
    safeWriteJson(`${LOCAL_MSGS_PREFIX}${conversationId}`, combined.slice(-300));
  }

  const convs = loadLocalConversations();
  const updated = convs.map((c) =>
    c.id === conversationId
      ? {
          ...c,
          lastMessagePreview: trimmed.slice(0, BLUEPRINT_LIMITS.PREVIEW_PLAINTEXT_MAX),
          messageCount: nextMessageCount,
          updatedAtMs: now,
        }
      : c
  );
  safeWriteJson(LOCAL_CONVS_KEY, updated);
}

export function updateLocalConversationMood(
  conversationId: string,
  sceneMood: SceneMood
): void {
  const convs = loadLocalConversations();
  const updated = convs.map((c) =>
    c.id === conversationId
      ? { ...c, sceneMood, updatedAtMs: Date.now() }
      : c
  );
  safeWriteJson(LOCAL_CONVS_KEY, updated);
}

export function deleteLocalConversation(conversationId: string): void {
  try {
    window.localStorage.removeItem(`${LOCAL_MSGS_PREFIX}${conversationId}`);
  } catch {
    // Ignore
  }
  const convs = loadLocalConversations().filter((c) => c.id !== conversationId);
  safeWriteJson(LOCAL_CONVS_KEY, convs);
}

// --- Local Custom Characters ---
export function loadLocalCharacters(): CharacterProfile[] {
  const list = safeReadJson<CharacterProfile[]>(LOCAL_CHARS_KEY, []);
  return Array.isArray(list)
    ? list.sort((a, b) => (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0))
    : [];
}

export function createLocalCharacter(input: CharacterFormInput): CharacterProfile {
  const now = Date.now();
  const customPortraitUrl = input.customPortraitUrl?.trim() || '';
  const created: CharacterProfile = {
    id: generateSafeDocId('lchar'),
    ownerId: 'local_device',
    name: input.name.trim().slice(0, BLUEPRINT_LIMITS.CHAR_NAME_MAX),
    title: input.title.trim().slice(0, BLUEPRINT_LIMITS.CHAR_TITLE_MAX),
    category: input.category,
    gender: input.gender,
    tagline: input.tagline.trim().slice(0, BLUEPRINT_LIMITS.CHAR_TAGLINE_MAX),
    personality: input.personality.trim().slice(0, BLUEPRINT_LIMITS.CHAR_PERSONALITY_MAX),
    backstory: input.backstory.trim().slice(0, BLUEPRINT_LIMITS.CHAR_BACKSTORY_MAX),
    greeting: input.greeting.trim().slice(0, BLUEPRINT_LIMITS.CHAR_GREETING_MAX),
    speakingStyle: input.speakingStyle.trim().slice(0, BLUEPRINT_LIMITS.CHAR_STYLE_MAX),
    portraitPreset: input.portraitPreset,
    ...(customPortraitUrl ? { customPortraitUrl } : {}),
    visibility: 'private',
    creatorName: '本機收藏',
    isCustom: true,
    createdAtMs: now,
    updatedAtMs: now,
  };
  const existing = loadLocalCharacters();
  safeWriteJson(LOCAL_CHARS_KEY, [created, ...existing].slice(0, 50));
  return created;
}

export function updateLocalCharacter(
  characterId: string,
  input: CharacterFormInput
): CharacterProfile | null {
  const existing = loadLocalCharacters();
  const now = Date.now();
  const customPortraitUrl = input.customPortraitUrl?.trim() || '';
  let updatedItem: CharacterProfile | null = null;
  const next = existing.map((c) => {
    if (c.id !== characterId) return c;
    updatedItem = {
      ...c,
      name: input.name.trim().slice(0, BLUEPRINT_LIMITS.CHAR_NAME_MAX),
      title: input.title.trim().slice(0, BLUEPRINT_LIMITS.CHAR_TITLE_MAX),
      category: input.category,
      gender: input.gender,
      tagline: input.tagline.trim().slice(0, BLUEPRINT_LIMITS.CHAR_TAGLINE_MAX),
      personality: input.personality.trim().slice(0, BLUEPRINT_LIMITS.CHAR_PERSONALITY_MAX),
      backstory: input.backstory.trim().slice(0, BLUEPRINT_LIMITS.CHAR_BACKSTORY_MAX),
      greeting: input.greeting.trim().slice(0, BLUEPRINT_LIMITS.CHAR_GREETING_MAX),
      speakingStyle: input.speakingStyle.trim().slice(0, BLUEPRINT_LIMITS.CHAR_STYLE_MAX),
      portraitPreset: input.portraitPreset,
      customPortraitUrl: customPortraitUrl || undefined,
      visibility: 'private',
      updatedAtMs: now,
    };
    return updatedItem;
  });
  safeWriteJson(LOCAL_CHARS_KEY, next);
  return updatedItem;
}

export function deleteLocalCharacter(characterId: string): void {
  const next = loadLocalCharacters().filter((c) => c.id !== characterId);
  safeWriteJson(LOCAL_CHARS_KEY, next);
}

export function clearAllLocalDeviceData(): void {
  try {
    const convs = loadLocalConversations();
    for (const c of convs) {
      window.localStorage.removeItem(`${LOCAL_MSGS_PREFIX}${c.id}`);
    }
    window.localStorage.removeItem(LOCAL_CONVS_KEY);
    window.localStorage.removeItem(LOCAL_CHARS_KEY);
    window.localStorage.removeItem(LOCAL_PREFS_KEY);
  } catch {
    // Ignore
  }
}
