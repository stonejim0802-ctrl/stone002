/**
 * Zero-Knowledge Client-Side End-to-End Chat Encryption (Web Crypto API)
 *
 * Primitives:
 * - Key Derivation: PBKDF2-HMAC-SHA-256 (310,000 iterations, random 128-bit salt)
 * - Key Wrapping:   AES-256-GCM (random 96-bit IV, AAD bound to user UID)
 * - Data Encryption: Random 256-bit DEK with AES-256-GCM (fresh 96-bit IV per message,
 *                    AAD bound to uid + conversationId + scope)
 *
 * Security Invariants:
 * - Passphrase and unwrapped DEK never leave client memory and are never persisted to
 *   Firestore, localStorage, or sessionStorage.
 * - Unwrapped DEK is marked extractable: false after unlock.
 */
import type { EncryptionVaultMeta } from '../types/character';

export const ENCRYPTION_VERSION = 1;
export const PBKDF2_ITERATIONS = 310_000;
export const ENCRYPTED_PREFIX = 'enc:v1:';
export const MIN_PASSPHRASE_LENGTH = 8;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function getSubtle(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('此瀏覽器環境不支援 Web Crypto 加密功能，請使用現代瀏覽器並透過 HTTPS 開啟。');
  }
  return subtle;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveKek(
  passphrase: string,
  salt: Uint8Array,
  iterations: number
): Promise<CryptoKey> {
  const subtle = getSubtle();
  const baseKey = await subtle.importKey(
    'raw',
    textEncoder.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    {
      name: 'AES-GCM',
      length: 256,
    },
    false,
    ['wrapKey', 'unwrapKey']
  );
}

export function isEncryptedPayload(value: string): boolean {
  return value.startsWith(ENCRYPTED_PREFIX);
}

export function buildMessageAad(
  uid: string,
  conversationId: string,
  role: 'user' | 'model'
): Uint8Array {
  return textEncoder.encode(`lumina-msg-v1:${uid}:${conversationId}:${role}`);
}

export function buildPreviewAad(uid: string, conversationId: string): Uint8Array {
  return textEncoder.encode(`lumina-prev-v1:${uid}:${conversationId}`);
}

function buildVaultAad(uid: string): Uint8Array {
  return textEncoder.encode(`lumina-vault-v1:${uid}`);
}

/**
 * Generates a brand-new random 256-bit DEK, wraps it using the user's passphrase,
 * and returns a non-extractable runtime CryptoKey plus the storable vault metadata.
 */
export async function createEncryptionVault(
  uid: string,
  passphrase: string
): Promise<{ dek: CryptoKey; vaultMeta: EncryptionVaultMeta }> {
  if (passphrase.length < MIN_PASSPHRASE_LENGTH) {
    throw new Error(`加密口令至少需要 ${MIN_PASSPHRASE_LENGTH} 個字元。`);
  }

  const subtle = getSubtle();
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const wrapIv = globalThis.crypto.getRandomValues(new Uint8Array(12));

  // Generate extractable DEK strictly to wrap it once, then re-unwrap as non-extractable
  const rawDek = await subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );

  const kek = await deriveKek(passphrase, salt, PBKDF2_ITERATIONS);
  const wrappedBuffer = await subtle.wrapKey('raw', rawDek, kek, {
    name: 'AES-GCM',
    iv: wrapIv,
    additionalData: buildVaultAad(uid) as BufferSource,
  });

  const vaultMeta: EncryptionVaultMeta = {
    salt: bytesToBase64Url(salt),
    wrappedKey: bytesToBase64Url(new Uint8Array(wrappedBuffer)),
    wrapIv: bytesToBase64Url(wrapIv),
    iterations: PBKDF2_ITERATIONS,
    version: ENCRYPTION_VERSION,
  };

  // Unwrap back as a non-extractable CryptoKey so raw key bytes cannot be exported at runtime
  const runtimeDek = await subtle.unwrapKey(
    'raw',
    wrappedBuffer,
    kek,
    {
      name: 'AES-GCM',
      iv: wrapIv,
      additionalData: buildVaultAad(uid) as BufferSource,
    },
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );

  return { dek: runtimeDek, vaultMeta };
}

/**
 * Unlocks the user's stored vault using their passphrase and returns a non-extractable 256-bit DEK.
 * Throws a clear error if the passphrase is incorrect or vault metadata was tampered with.
 */
export async function unlockEncryptionVault(
  uid: string,
  passphrase: string,
  vaultMeta: EncryptionVaultMeta
): Promise<CryptoKey> {
  const subtle = getSubtle();
  const salt = base64UrlToBytes(vaultMeta.salt);
  const wrapIv = base64UrlToBytes(vaultMeta.wrapIv);
  const wrappedBytes = base64UrlToBytes(vaultMeta.wrappedKey);

  const kek = await deriveKek(passphrase, salt, vaultMeta.iterations);

  try {
    return await subtle.unwrapKey(
      'raw',
      wrappedBytes as BufferSource,
      kek,
      {
        name: 'AES-GCM',
        iv: wrapIv as BufferSource,
        additionalData: buildVaultAad(uid) as BufferSource,
      },
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  } catch {
    throw new Error('加密口令不正確，無法解鎖您的私人聊天金鑰，請重新確認。');
  }
}

/**
 * Re-wraps the user's existing DEK with a new passphrase + fresh salt/IV so all historical
 * encrypted conversations remain seamlessly readable under the new passphrase.
 */
export async function rotateVaultPassphrase(
  uid: string,
  currentPassphrase: string,
  newPassphrase: string,
  currentVault: EncryptionVaultMeta
): Promise<{ dek: CryptoKey; vaultMeta: EncryptionVaultMeta }> {
  if (newPassphrase.length < MIN_PASSPHRASE_LENGTH) {
    throw new Error(`新加密口令至少需要 ${MIN_PASSPHRASE_LENGTH} 個字元。`);
  }

  const subtle = getSubtle();
  const oldSalt = base64UrlToBytes(currentVault.salt);
  const oldIv = base64UrlToBytes(currentVault.wrapIv);
  const oldWrapped = base64UrlToBytes(currentVault.wrappedKey);
  const oldKek = await deriveKek(currentPassphrase, oldSalt, currentVault.iterations);

  let extractableDek: CryptoKey;
  try {
    extractableDek = await subtle.unwrapKey(
      'raw',
      oldWrapped as BufferSource,
      oldKek,
      {
        name: 'AES-GCM',
        iv: oldIv as BufferSource,
        additionalData: buildVaultAad(uid) as BufferSource,
      },
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    );
  } catch {
    throw new Error('目前的加密口令不正確，無法變更口令。');
  }

  const newSalt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const newIv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const newKek = await deriveKek(newPassphrase, newSalt, PBKDF2_ITERATIONS);

  const newWrappedBuffer = await subtle.wrapKey('raw', extractableDek, newKek, {
    name: 'AES-GCM',
    iv: newIv,
    additionalData: buildVaultAad(uid) as BufferSource,
  });

  const vaultMeta: EncryptionVaultMeta = {
    salt: bytesToBase64Url(newSalt),
    wrappedKey: bytesToBase64Url(new Uint8Array(newWrappedBuffer)),
    wrapIv: bytesToBase64Url(newIv),
    iterations: PBKDF2_ITERATIONS,
    version: ENCRYPTION_VERSION,
  };

  const nonExtractableDek = await subtle.unwrapKey(
    'raw',
    newWrappedBuffer,
    newKek,
    {
      name: 'AES-GCM',
      iv: newIv,
      additionalData: buildVaultAad(uid) as BufferSource,
    },
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );

  return { dek: nonExtractableDek, vaultMeta };
}

/**
 * Encrypts plaintext with AES-256-GCM using a fresh 96-bit random IV and context-bound AAD.
 */
export async function encryptText(
  dek: CryptoKey,
  plaintext: string,
  aad: Uint8Array
): Promise<string> {
  const subtle = getSubtle();
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const cipherBuffer = await subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
      additionalData: aad as BufferSource,
    },
    dek,
    textEncoder.encode(plaintext)
  );

  return `${ENCRYPTED_PREFIX}${bytesToBase64Url(iv)}.${bytesToBase64Url(
    new Uint8Array(cipherBuffer)
  )}`;
}

/**
 * Decrypts an `enc:v1:...` AES-256-GCM payload with AAD verification.
 * Gracefully returns legacy non-encrypted strings untouched.
 */
export async function decryptText(
  dek: CryptoKey | null,
  storedValue: string,
  aad: Uint8Array
): Promise<{ text: string; encrypted: boolean; locked: boolean }> {
  if (!isEncryptedPayload(storedValue)) {
    return { text: storedValue, encrypted: false, locked: false };
  }

  if (!dek) {
    return {
      text: '此對話已端對端加密，請解鎖私人加密口令後檢視',
      encrypted: true,
      locked: true,
    };
  }

  const body = storedValue.slice(ENCRYPTED_PREFIX.length);
  const dotIdx = body.indexOf('.');
  if (dotIdx <= 0) {
    return {
      text: '無法解析此加密內容（格式異常）',
      encrypted: true,
      locked: true,
    };
  }

  try {
    const subtle = getSubtle();
    const iv = base64UrlToBytes(body.slice(0, dotIdx));
    const cipherBytes = base64UrlToBytes(body.slice(dotIdx + 1));
    const plainBuffer = await subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: iv as BufferSource,
        additionalData: aad as BufferSource,
      },
      dek,
      cipherBytes as BufferSource
    );
    return {
      text: textDecoder.decode(plainBuffer),
      encrypted: true,
      locked: false,
    };
  } catch {
    return {
      text: '無法使用目前金鑰解密此訊息（可能為先前重設前的加密紀錄）',
      encrypted: true,
      locked: true,
    };
  }
}
