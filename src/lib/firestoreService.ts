import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  buildMessageAad,
  buildPreviewAad,
  decryptText,
  encryptText,
} from './chatCrypto';
import {
  BLUEPRINT_LIMITS,
  generateSafeDocId,
  type CharacterCategory,
  type CharacterFormInput,
  type CharacterGender,
  type CharacterProfile,
  type CharacterVisibility,
  type ChatMessageItem,
  type ConversationSummary,
  type SceneMood,
} from '../types/character';

function timestampToMs(ts: unknown): number {
  if (ts && typeof ts === 'object' && 'toMillis' in ts) {
    return (ts as Timestamp).toMillis();
  }
  return Date.now();
}

function mapCharacterDoc(
  id: string,
  data: Record<string, unknown>,
  fallbackOwnerId = ''
): CharacterProfile {
  const vis: CharacterVisibility =
    data.visibility === 'private' ? 'private' : 'public';
  const gender: CharacterGender =
    data.gender === 'male' || data.gender === 'neutral' ? data.gender : 'female';
  return {
    id,
    ownerId: String(data.ownerId ?? fallbackOwnerId),
    name: String(data.name ?? ''),
    title: String(data.title ?? ''),
    category: (data.category as CharacterCategory) ?? '浪漫戀愛',
    gender,
    tagline: String(data.tagline ?? ''),
    personality: String(data.personality ?? ''),
    backstory: String(data.backstory ?? ''),
    greeting: String(data.greeting ?? ''),
    speakingStyle: String(data.speakingStyle ?? ''),
    portraitPreset: String(data.portraitPreset ?? 'emblem_obsidian'),
    ...(typeof data.customPortraitUrl === 'string' &&
    data.customPortraitUrl.startsWith('data:image/')
      ? { customPortraitUrl: data.customPortraitUrl }
      : {}),
    visibility: vis,
    creatorName: String(data.creatorName ?? '星語創作者'),
    isCustom: true,
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
}

export async function fetchPublicCharacters(): Promise<CharacterProfile[]> {
  const path = 'characters';
  try {
    const q = query(
      collection(db, path),
      where('visibility', '==', 'public'),
      limit(50)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => mapCharacterDoc(d.id, d.data()));
    return items.sort((a, b) => (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchUserCharacters(uid: string): Promise<CharacterProfile[]> {
  const path = 'characters';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => mapCharacterDoc(d.id, d.data(), uid));
    return items.sort((a, b) => (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCustomCharacter(
  uid: string,
  creatorDisplayName: string,
  input: CharacterFormInput
): Promise<CharacterProfile> {
  const characterId = generateSafeDocId('char');
  const path = `characters/${characterId}`;
  const safeCreatorName =
    (creatorDisplayName || '星語旅人')
      .trim()
      .slice(0, BLUEPRINT_LIMITS.CREATOR_NAME_MAX) || '星語旅人';

  const customPortraitUrl =
    typeof input.customPortraitUrl === 'string' &&
    BLUEPRINT_LIMITS.CUSTOM_PORTRAIT_PATTERN.test(input.customPortraitUrl) &&
    input.customPortraitUrl.length <= BLUEPRINT_LIMITS.CUSTOM_PORTRAIT_MAX
      ? input.customPortraitUrl
      : '';

  const payload = {
    ownerId: uid,
    name: input.name.trim().slice(0, BLUEPRINT_LIMITS.CHAR_NAME_MAX),
    title: input.title.trim().slice(0, BLUEPRINT_LIMITS.CHAR_TITLE_MAX),
    category: input.category,
    gender: input.gender,
    tagline: input.tagline.trim().slice(0, BLUEPRINT_LIMITS.CHAR_TAGLINE_MAX),
    personality: input.personality.trim().slice(0, BLUEPRINT_LIMITS.CHAR_PERSONALITY_MAX),
    backstory: input.backstory.trim().slice(0, BLUEPRINT_LIMITS.CHAR_BACKSTORY_MAX),
    greeting: input.greeting.trim().slice(0, BLUEPRINT_LIMITS.CHAR_GREETING_MAX),
    speakingStyle: input.speakingStyle.trim().slice(0, BLUEPRINT_LIMITS.CHAR_STYLE_MAX),
    portraitPreset: input.portraitPreset.trim().slice(0, BLUEPRINT_LIMITS.PORTRAIT_PRESET_MAX),
    ...(customPortraitUrl ? { customPortraitUrl } : {}),
    visibility: input.visibility,
    creatorName: safeCreatorName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'characters', characterId), payload);
    const now = Date.now();
    return {
      id: characterId,
      ownerId: uid,
      name: payload.name,
      title: payload.title,
      category: payload.category,
      gender: payload.gender,
      tagline: payload.tagline,
      personality: payload.personality,
      backstory: payload.backstory,
      greeting: payload.greeting,
      speakingStyle: payload.speakingStyle,
      portraitPreset: payload.portraitPreset,
      ...(customPortraitUrl ? { customPortraitUrl } : {}),
      visibility: payload.visibility,
      creatorName: payload.creatorName,
      isCustom: true,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCustomCharacter(
  characterId: string,
  creatorDisplayName: string,
  input: CharacterFormInput
): Promise<void> {
  const path = `characters/${characterId}`;
  const safeCreatorName =
    (creatorDisplayName || '星語旅人')
      .trim()
      .slice(0, BLUEPRINT_LIMITS.CREATOR_NAME_MAX) || '星語旅人';
  const customPortraitUrl =
    typeof input.customPortraitUrl === 'string' &&
    BLUEPRINT_LIMITS.CUSTOM_PORTRAIT_PATTERN.test(input.customPortraitUrl) &&
    input.customPortraitUrl.length <= BLUEPRINT_LIMITS.CUSTOM_PORTRAIT_MAX
      ? input.customPortraitUrl
      : '';

  try {
    await updateDoc(doc(db, 'characters', characterId), {
      name: input.name.trim().slice(0, BLUEPRINT_LIMITS.CHAR_NAME_MAX),
      title: input.title.trim().slice(0, BLUEPRINT_LIMITS.CHAR_TITLE_MAX),
      category: input.category,
      gender: input.gender,
      tagline: input.tagline.trim().slice(0, BLUEPRINT_LIMITS.CHAR_TAGLINE_MAX),
      personality: input.personality.trim().slice(0, BLUEPRINT_LIMITS.CHAR_PERSONALITY_MAX),
      backstory: input.backstory.trim().slice(0, BLUEPRINT_LIMITS.CHAR_BACKSTORY_MAX),
      greeting: input.greeting.trim().slice(0, BLUEPRINT_LIMITS.CHAR_GREETING_MAX),
      speakingStyle: input.speakingStyle.trim().slice(0, BLUEPRINT_LIMITS.CHAR_STYLE_MAX),
      portraitPreset: input.portraitPreset.trim().slice(0, BLUEPRINT_LIMITS.PORTRAIT_PRESET_MAX),
      customPortraitUrl,
      visibility: input.visibility,
      creatorName: safeCreatorName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCharacterVisibility(
  characterId: string,
  visibility: CharacterVisibility,
  creatorDisplayName: string
): Promise<void> {
  const path = `characters/${characterId}`;
  const safeCreatorName =
    (creatorDisplayName || '星語旅人')
      .trim()
      .slice(0, BLUEPRINT_LIMITS.CREATOR_NAME_MAX) || '星語旅人';

  try {
    await updateDoc(doc(db, 'characters', characterId), {
      visibility,
      creatorName: safeCreatorName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCustomCharacter(characterId: string): Promise<void> {
  const path = `characters/${characterId}`;
  try {
    await deleteDoc(doc(db, 'characters', characterId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserConversations(
  uid: string,
  dek: CryptoKey | null
): Promise<ConversationSummary[]> {
  const path = 'conversations';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const list: ConversationSummary[] = await Promise.all(
      snap.docs.map(async (d) => {
        const data = d.data();
        const rawPreview = String(data.lastMessagePreview ?? '');
        const decrypted = await decryptText(
          dek,
          rawPreview,
          buildPreviewAad(uid, d.id)
        );
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? uid),
          characterId: String(data.characterId ?? ''),
          characterName: String(data.characterName ?? ''),
          characterTitle: String(data.characterTitle ?? ''),
          portraitPreset: String(data.portraitPreset ?? 'elara_archivist'),
          sceneMood: (data.sceneMood as SceneMood) ?? '故事推進',
          lastMessagePreview: decrypted.text,
          messageCount: typeof data.messageCount === 'number' ? data.messageCount : 0,
          createdAtMs: timestampToMs(data.createdAt),
          updatedAtMs: timestampToMs(data.updatedAt),
        };
      })
    );
    return list.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createConversation(
  uid: string,
  character: CharacterProfile,
  sceneMood: SceneMood,
  dek: CryptoKey
): Promise<ConversationSummary> {
  if (!dek) {
    throw new Error('加密金鑰尚未解鎖，無法寫入雲端對話。');
  }
  const conversationId = generateSafeDocId('conv');
  const path = `conversations/${conversationId}`;
  const greetingPlain = character.greeting.slice(0, BLUEPRINT_LIMITS.MESSAGE_PLAINTEXT_MAX);
  const previewPlain = greetingPlain.slice(0, BLUEPRINT_LIMITS.PREVIEW_PLAINTEXT_MAX);

  const encryptedPreview = await encryptText(
    dek,
    previewPlain,
    buildPreviewAad(uid, conversationId)
  );
  const encryptedGreeting = await encryptText(
    dek,
    greetingPlain,
    buildMessageAad(uid, conversationId, 'model')
  );

  if (
    encryptedPreview.length > BLUEPRINT_LIMITS.PREVIEW_MAX ||
    encryptedGreeting.length > BLUEPRINT_LIMITS.MESSAGE_MAX
  ) {
    throw new Error('加密後的訊息長度超過安全上限。');
  }

  try {
    await setDoc(doc(db, 'conversations', conversationId), {
      ownerId: uid,
      characterId: character.id.slice(0, BLUEPRINT_LIMITS.ID_MAX),
      characterName: character.name.slice(0, BLUEPRINT_LIMITS.CHAR_NAME_MAX),
      characterTitle: character.title.slice(0, BLUEPRINT_LIMITS.CHAR_TITLE_MAX),
      portraitPreset: character.portraitPreset.slice(0, BLUEPRINT_LIMITS.PORTRAIT_PRESET_MAX),
      sceneMood,
      lastMessagePreview: encryptedPreview,
      messageCount: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const greetingMsgId = generateSafeDocId('msg');
    await setDoc(doc(db, 'conversations', conversationId, 'messages', greetingMsgId), {
      ownerId: uid,
      role: 'model',
      content: encryptedGreeting,
      createdAt: serverTimestamp(),
    });

    const now = Date.now();
    return {
      id: conversationId,
      ownerId: uid,
      characterId: character.id,
      characterName: character.name,
      characterTitle: character.title,
      portraitPreset: character.portraitPreset,
      sceneMood,
      lastMessagePreview: previewPlain,
      messageCount: 1,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchConversationMessages(
  uid: string,
  conversationId: string,
  dek: CryptoKey | null
): Promise<ChatMessageItem[]> {
  const path = `conversations/${conversationId}/messages`;
  try {
    const q = query(
      collection(db, 'conversations', conversationId, 'messages'),
      where('ownerId', '==', uid),
      limit(500)
    );
    const snap = await getDocs(q);
    const list: ChatMessageItem[] = await Promise.all(
      snap.docs.map(async (d) => {
        const data = d.data();
        const role: 'user' | 'model' = data.role === 'user' ? 'user' : 'model';
        const rawContent = String(data.content ?? '');
        const decrypted = await decryptText(
          dek,
          rawContent,
          buildMessageAad(uid, conversationId, role)
        );
        return {
          id: d.id,
          role,
          content: decrypted.text,
          createdAtMs: timestampToMs(data.createdAt),
        };
      })
    );
    return list.sort((a, b) => a.createdAtMs - b.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function appendConversationMessage(
  uid: string,
  conversationId: string,
  role: 'user' | 'model',
  content: string,
  nextMessageCount: number,
  dek: CryptoKey
): Promise<string> {
  if (!dek) {
    throw new Error('加密金鑰尚未解鎖，無法儲存加密訊息。');
  }
  const messageId = generateSafeDocId('msg');
  const msgPath = `conversations/${conversationId}/messages/${messageId}`;
  const trimmedPlain = content.trim().slice(0, BLUEPRINT_LIMITS.MESSAGE_PLAINTEXT_MAX);
  const previewPlain = trimmedPlain.slice(0, BLUEPRINT_LIMITS.PREVIEW_PLAINTEXT_MAX);
  const clampedCount = Math.min(
    Math.max(0, Math.floor(nextMessageCount)),
    BLUEPRINT_LIMITS.MAX_MESSAGES_PER_CONVERSATION
  );

  const encryptedContent = await encryptText(
    dek,
    trimmedPlain,
    buildMessageAad(uid, conversationId, role)
  );
  const encryptedPreview = await encryptText(
    dek,
    previewPlain,
    buildPreviewAad(uid, conversationId)
  );

  if (
    encryptedContent.length > BLUEPRINT_LIMITS.MESSAGE_MAX ||
    encryptedPreview.length > BLUEPRINT_LIMITS.PREVIEW_MAX
  ) {
    throw new Error('加密後的訊息長度超過安全上限。');
  }

  try {
    await setDoc(doc(db, 'conversations', conversationId, 'messages', messageId), {
      ownerId: uid,
      role,
      content: encryptedContent,
      createdAt: serverTimestamp(),
    });

    await updateDoc(doc(db, 'conversations', conversationId), {
      lastMessagePreview: encryptedPreview,
      messageCount: clampedCount,
      updatedAt: serverTimestamp(),
    });

    return messageId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, msgPath);
  }
}

export async function updateConversationMood(
  conversationId: string,
  sceneMood: SceneMood
): Promise<void> {
  const path = `conversations/${conversationId}`;
  try {
    await updateDoc(doc(db, 'conversations', conversationId), {
      sceneMood,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteConversationWithMessages(
  uid: string,
  conversationId: string
): Promise<void> {
  const path = `conversations/${conversationId}`;
  try {
    const msgsQuery = query(
      collection(db, 'conversations', conversationId, 'messages'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const msgsSnap = await getDocs(msgsQuery);
    if (!msgsSnap.empty) {
      const batch = writeBatch(db);
      msgsSnap.docs.forEach((docSnap) => {
        batch.delete(docSnap.ref);
      });
      await batch.commit();
    }
    await deleteDoc(doc(db, 'conversations', conversationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface CharacterUsageStat {
  userCount: number;
  usageCount: number;
}

export async function fetchAllCharacterStats(): Promise<Record<string, CharacterUsageStat>> {
  const path = 'characterStats';
  try {
    const q = query(
      collection(db, path),
      where('isPublicStats', '==', true),
      limit(300)
    );
    const snap = await getDocs(q);
    const result: Record<string, CharacterUsageStat> = {};
    for (const d of snap.docs) {
      const data = d.data();
      const userCount =
        typeof data.userCount === 'number' && data.userCount >= 0 ? Math.floor(data.userCount) : 0;
      const usageCount =
        typeof data.usageCount === 'number' && data.usageCount >= 0
          ? Math.floor(data.usageCount)
          : 0;
      result[d.id] = { userCount, usageCount };
    }
    return result;
  } catch (error) {
    console.warn('Failed to fetch characterStats:', error);
    return {};
  }
}

export async function recordCloudCharacterInteraction(
  uid: string,
  characterId: string
): Promise<CharacterUsageStat | null> {
  if (!BLUEPRINT_LIMITS.ID_PATTERN.test(uid) || !BLUEPRINT_LIMITS.ID_PATTERN.test(characterId)) {
    return null;
  }
  const statsRef = doc(db, 'characterStats', characterId);
  const participantRef = doc(db, 'characterStats', characterId, 'participants', uid);

  try {
    return await runTransaction(db, async (tx) => {
      const [statsSnap, participantSnap] = await Promise.all([
        tx.get(statsRef),
        tx.get(participantRef),
      ]);

      if (!statsSnap.exists()) {
        tx.set(statsRef, {
          characterId,
          isPublicStats: true,
          userCount: 1,
          usageCount: 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        tx.set(participantRef, {
          uid,
          characterId,
          createdAt: serverTimestamp(),
        });
        return { userCount: 1, usageCount: 1 };
      }

      const data = statsSnap.data();
      const prevUsers =
        typeof data.userCount === 'number' && data.userCount >= 0 ? Math.floor(data.userCount) : 0;
      const prevUsage =
        typeof data.usageCount === 'number' && data.usageCount >= 0
          ? Math.floor(data.usageCount)
          : 0;

      if (!participantSnap.exists()) {
        const nextUsers = prevUsers + 1;
        const nextUsage = prevUsage + 1;
        tx.update(statsRef, {
          userCount: nextUsers,
          usageCount: nextUsage,
          updatedAt: serverTimestamp(),
        });
        tx.set(participantRef, {
          uid,
          characterId,
          createdAt: serverTimestamp(),
        });
        return { userCount: nextUsers, usageCount: nextUsage };
      }

      const nextUsage = prevUsage + 1;
      tx.update(statsRef, {
        usageCount: nextUsage,
        updatedAt: serverTimestamp(),
      });
      return { userCount: prevUsers, usageCount: nextUsage };
    });
  } catch (error) {
    console.warn('Failed to record cloud character interaction:', error);
    return null;
  }
}
