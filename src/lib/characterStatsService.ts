/**
 * Local character interaction ledger & real-time usage counter merger.
 *
 * Tracks authentic per-character user & interaction counts (combining Firestore
 * community stats with unsynced local-only device activity) and extracts real
 * behavioral taste signals (most-chatted categories, character styles, genders)
 * to power personalized recommendations in DiscoverGallery.
 */
import type {
  CharacterCategory,
  CharacterGender,
  CharacterProfile,
  ConversationSummary,
} from '../types/character';
import type { CharacterUsageStat } from './firestoreService';

export interface LocalCharacterInteractionEntry {
  usageCount: number;
  cloudSyncedUsageCount: number;
  cloudSyncedUser: boolean;
  lastInteractedAtMs: number;
  category?: CharacterCategory;
  gender?: CharacterGender;
}

export type LocalInteractionLedger = Record<string, LocalCharacterInteractionEntry>;

const LEDGER_STORAGE_KEY = 'lumina_char_interaction_ledger_v1';

export function loadLocalInteractionLedger(): LocalInteractionLedger {
  try {
    const raw = window.localStorage.getItem(LEDGER_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<LocalCharacterInteractionEntry>>;
    if (!parsed || typeof parsed !== 'object') return {};
    const clean: LocalInteractionLedger = {};
    for (const [id, entry] of Object.entries(parsed)) {
      if (!entry || typeof entry !== 'object') continue;
      clean[id] = {
        usageCount:
          typeof entry.usageCount === 'number' && entry.usageCount > 0
            ? Math.floor(entry.usageCount)
            : 0,
        cloudSyncedUsageCount:
          typeof entry.cloudSyncedUsageCount === 'number' && entry.cloudSyncedUsageCount > 0
            ? Math.floor(entry.cloudSyncedUsageCount)
            : 0,
        cloudSyncedUser: entry.cloudSyncedUser === true,
        lastInteractedAtMs:
          typeof entry.lastInteractedAtMs === 'number' ? entry.lastInteractedAtMs : 0,
        ...(entry.category ? { category: entry.category } : {}),
        ...(entry.gender ? { gender: entry.gender } : {}),
      };
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveLocalInteractionLedger(ledger: LocalInteractionLedger): void {
  try {
    window.localStorage.setItem(LEDGER_STORAGE_KEY, JSON.stringify(ledger));
  } catch {
    // Ignore storage quota errors
  }
}

export function recordLocalCharacterInteraction(
  prevLedger: LocalInteractionLedger,
  character: Pick<CharacterProfile, 'id' | 'category' | 'gender'>,
  options: { isCloudSynced: boolean; isChatMessage: boolean }
): LocalInteractionLedger {
  const existing = prevLedger[character.id];
  const nextUsageDelta = options.isChatMessage ? 1 : existing?.usageCount ? 0 : 1;
  const nextEntry: LocalCharacterInteractionEntry = {
    usageCount: (existing?.usageCount ?? 0) + nextUsageDelta,
    cloudSyncedUsageCount:
      (existing?.cloudSyncedUsageCount ?? 0) +
      (options.isCloudSynced ? nextUsageDelta : 0),
    cloudSyncedUser: Boolean(existing?.cloudSyncedUser || options.isCloudSynced),
    lastInteractedAtMs: Date.now(),
    category: character.category,
    gender: character.gender,
  };
  const next = { ...prevLedger, [character.id]: nextEntry };
  saveLocalInteractionLedger(next);
  return next;
}

/**
 * Merges Firestore community stats with local-only (unsynced) device counts
 * without double-counting interactions that were already committed to Firestore.
 */
export function mergeCharacterStats(
  cloudStats: Record<string, CharacterUsageStat>,
  localLedger: LocalInteractionLedger
): Record<string, CharacterUsageStat> {
  const merged: Record<string, CharacterUsageStat> = {};

  for (const [id, stat] of Object.entries(cloudStats)) {
    merged[id] = {
      userCount: Math.max(0, stat.userCount),
      usageCount: Math.max(0, stat.usageCount),
    };
  }

  for (const [id, local] of Object.entries(localLedger)) {
    if (local.usageCount <= 0) continue;
    const base = merged[id] ?? { userCount: 0, usageCount: 0 };
    const unsyncedUsage = Math.max(0, local.usageCount - local.cloudSyncedUsageCount);
    const unsyncedUser = local.cloudSyncedUser ? 0 : 1;
    merged[id] = {
      userCount: base.userCount + unsyncedUser,
      usageCount: base.usageCount + unsyncedUsage,
    };
  }

  return merged;
}

export function formatCompactCount(count: number): string {
  const safe = Math.max(0, Math.floor(count));
  if (safe >= 10000) {
    const val = (safe / 10000).toFixed(safe >= 100000 ? 0 : 1);
    return `${val.replace(/\.0$/, '')}萬`;
  }
  if (safe >= 1000) {
    const val = (safe / 1000).toFixed(1);
    return `${val.replace(/\.0$/, '')}k`;
  }
  return safe.toLocaleString('zh-Hant');
}

export interface BehavioralAffinityProfile {
  hasHistory: boolean;
  categoryWeights: Partial<Record<CharacterCategory, number>>;
  genderWeights: Partial<Record<CharacterGender, number>>;
  topCategory: CharacterCategory | null;
  topGender: CharacterGender | null;
  chattedCharacterIds: Set<string>;
  engagedCharactersText: string;
}

export function buildBehavioralAffinityProfile(
  conversations: ConversationSummary[],
  localLedger: LocalInteractionLedger,
  allCharacters: CharacterProfile[]
): BehavioralAffinityProfile {
  const charById = new Map<string, CharacterProfile>();
  for (const c of allCharacters) {
    charById.set(c.id, c);
  }

  const catRaw: Record<string, number> = {};
  const genderRaw: Record<string, number> = {};
  const chattedIds = new Set<string>();
  const textSnippets: string[] = [];

  const addSignal = (
    charId: string,
    weight: number,
    fallbackCategory?: CharacterCategory,
    fallbackGender?: CharacterGender
  ) => {
    if (weight <= 0) return;
    chattedIds.add(charId);
    const char = charById.get(charId);
    const cat = char?.category ?? fallbackCategory;
    const gen = char?.gender ?? fallbackGender;
    if (cat) catRaw[cat] = (catRaw[cat] ?? 0) + weight;
    if (gen) genderRaw[gen] = (genderRaw[gen] ?? 0) + weight;
    if (char && textSnippets.length < 18) {
      textSnippets.push(`${char.personality} ${char.tagline} ${char.speakingStyle}`);
    }
  };

  for (const conv of conversations) {
    addSignal(conv.characterId, Math.max(1, conv.messageCount));
  }

  for (const [charId, entry] of Object.entries(localLedger)) {
    if (entry.usageCount > 0) {
      addSignal(charId, entry.usageCount, entry.category, entry.gender);
    }
  }

  const maxCat = Math.max(0, ...Object.values(catRaw));
  const categoryWeights: Partial<Record<CharacterCategory, number>> = {};
  let topCategory: CharacterCategory | null = null;
  let topCategoryWeight = 0;

  if (maxCat > 0) {
    for (const [cat, val] of Object.entries(catRaw)) {
      categoryWeights[cat as CharacterCategory] = val / maxCat;
      if (val > topCategoryWeight) {
        topCategoryWeight = val;
        topCategory = cat as CharacterCategory;
      }
    }
  }

  const maxGen = Math.max(0, ...Object.values(genderRaw));
  const genderWeights: Partial<Record<CharacterGender, number>> = {};
  let topGender: CharacterGender | null = null;
  let topGenderWeight = 0;

  if (maxGen > 0) {
    for (const [gen, val] of Object.entries(genderRaw)) {
      genderWeights[gen as CharacterGender] = val / maxGen;
      if (val > topGenderWeight) {
        topGenderWeight = val;
        topGender = gen as CharacterGender;
      }
    }
  }

  return {
    hasHistory: chattedIds.size > 0,
    categoryWeights,
    genderWeights,
    topCategory,
    topGender,
    chattedCharacterIds: chattedIds,
    engagedCharactersText: textSnippets.join(' '),
  };
}
