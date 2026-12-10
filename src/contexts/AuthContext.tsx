import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  createEncryptionVault,
  rotateVaultPassphrase,
  unlockEncryptionVault,
} from '../lib/chatCrypto';
import {
  BLUEPRINT_LIMITS,
  CHARACTER_CATEGORIES,
  DEFAULT_USER_PREFERENCES,
  PERSONALITY_TRAITS,
  PREFERRED_CHAR_GENDERS,
  ROMANCE_ORIENTATIONS,
  USER_GENDERS,
  type CharacterCategory,
  type EncryptionVaultMeta,
  type PersonalityTrait,
  type PreferredCharGender,
  type RomanceOrientation,
  type UserGender,
  type UserPreferences,
} from '../types/character';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  authBusy: boolean;
  authError: string | null;
  userPreferences: UserPreferences | null;
  preferencesReady: boolean;
  encryptionVault: EncryptionVaultMeta | null;
  chatCryptoKey: CryptoKey | null;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  saveUserPreferences: (prefs: UserPreferences) => Promise<void>;
  skipOnboarding: () => Promise<void>;
  setupEncryptionVault: (passphrase: string) => Promise<void>;
  unlockChatVault: (passphrase: string) => Promise<void>;
  changeEncryptionPassphrase: (
    currentPassphrase: string,
    newPassphrase: string
  ) => Promise<void>;
  resetEncryptionVault: (newPassphrase: string) => Promise<void>;
  lockChatVault: () => void;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function parseUserPreferences(
  data: Record<string, unknown>,
  fallbackName: string
): UserPreferences {
  const rawUserGender = data.userGender as UserGender;
  const rawPrefGender = data.preferredCharGender as PreferredCharGender;
  const rawOrientation = data.romanceOrientation as RomanceOrientation;

  const rawCategories = Array.isArray(data.favoriteCategories)
    ? data.favoriteCategories.filter(
        (c): c is CharacterCategory =>
          typeof c === 'string' &&
          (CHARACTER_CATEGORIES as readonly string[]).includes(c)
      )
    : [];

  const rawTraits = Array.isArray(data.favoriteTraits)
    ? data.favoriteTraits.filter(
        (t): t is PersonalityTrait =>
          typeof t === 'string' &&
          (PERSONALITY_TRAITS as readonly string[]).includes(t)
      )
    : [];

  return {
    preferencesCompleted: data.preferencesCompleted === true,
    personaNickname:
      typeof data.personaNickname === 'string'
        ? data.personaNickname.slice(0, BLUEPRINT_LIMITS.PERSONA_NICKNAME_MAX)
        : fallbackName.slice(0, BLUEPRINT_LIMITS.PERSONA_NICKNAME_MAX),
    userGender: USER_GENDERS.includes(rawUserGender) ? rawUserGender : 'unspecified',
    preferredCharGender: PREFERRED_CHAR_GENDERS.includes(rawPrefGender)
      ? rawPrefGender
      : 'all',
    romanceOrientation: ROMANCE_ORIENTATIONS.includes(rawOrientation)
      ? rawOrientation
      : 'open',
    favoriteCategories: rawCategories.slice(0, BLUEPRINT_LIMITS.MAX_FAVORITE_CATEGORIES),
    favoriteTraits: rawTraits.slice(0, BLUEPRINT_LIMITS.MAX_FAVORITE_TRAITS),
  };
}

function parseEncryptionVaultMeta(
  data: Record<string, unknown>
): EncryptionVaultMeta | null {
  if (
    typeof data.encryptionSalt === 'string' &&
    typeof data.encryptionWrappedKey === 'string' &&
    typeof data.encryptionWrapIv === 'string' &&
    typeof data.encryptionIterations === 'number' &&
    typeof data.encryptionVersion === 'number'
  ) {
    return {
      salt: data.encryptionSalt,
      wrappedKey: data.encryptionWrappedKey,
      wrapIv: data.encryptionWrapIv,
      iterations: data.encryptionIterations,
      version: data.encryptionVersion,
    };
  }
  return null;
}

async function syncUserProfile(
  user: User
): Promise<{ preferences: UserPreferences; vault: EncryptionVaultMeta | null }> {
  const fallbackName = (user.displayName || '星語旅人')
    .trim()
    .slice(0, BLUEPRINT_LIMITS.PERSONA_NICKNAME_MAX);

  if (!user.emailVerified || !BLUEPRINT_LIMITS.ID_PATTERN.test(user.uid)) {
    return {
      preferences: { ...DEFAULT_USER_PREFERENCES, personaNickname: fallbackName },
      vault: null,
    };
  }
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const displayName = (user.displayName || '星語旅人')
    .trim()
    .slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
  const photoURL = (user.photoURL || '')
    .trim()
    .slice(0, BLUEPRINT_LIMITS.PHOTO_URL_MAX);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName: displayName || '星語旅人',
        photoURL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {
        preferences: {
          ...DEFAULT_USER_PREFERENCES,
          personaNickname: fallbackName,
        },
        vault: null,
      };
    } else {
      const data = snap.data();
      if (data.displayName !== displayName || data.photoURL !== photoURL) {
        await updateDoc(ref, {
          displayName: displayName || '星語旅人',
          photoURL,
          updatedAt: serverTimestamp(),
        });
      }
      return {
        preferences: parseUserPreferences(data, fallbackName),
        vault: parseEncryptionVaultMeta(data),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [userPreferences, setUserPreferences] = useState<UserPreferences | null>(null);
  const [preferencesReady, setPreferencesReady] = useState(false);
  const [encryptionVault, setEncryptionVault] = useState<EncryptionVaultMeta | null>(null);
  // Strictly held in memory only; cleared on sign-out or manual lock
  const [chatCryptoKey, setChatCryptoKey] = useState<CryptoKey | null>(null);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setChatCryptoKey(null);
      if (!nextUser) {
        setUserPreferences(null);
        setEncryptionVault(null);
        setPreferencesReady(true);
        return;
      }

      setPreferencesReady(false);
      void syncUserProfile(nextUser)
        .then(({ preferences, vault }) => {
          if (active) {
            setUserPreferences(preferences);
            setEncryptionVault(vault);
            setPreferencesReady(true);
          }
        })
        .catch((err) => {
          console.error('Failed to sync user profile:', err);
          if (active) {
            setUserPreferences({
              ...DEFAULT_USER_PREFERENCES,
              personaNickname: (nextUser.displayName || '').slice(
                0,
                BLUEPRINT_LIMITS.PERSONA_NICKNAME_MAX
              ),
            });
            setEncryptionVault(null);
            setPreferencesReady(true);
          }
        });
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
      ) {
        setAuthError(null);
      } else {
        setAuthError('Google 登入失敗，請確認瀏覽器未封鎖彈出視窗並再試一次。');
      }
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      setChatCryptoKey(null);
      await signOut(auth);
      setUserPreferences(null);
      setEncryptionVault(null);
    } catch {
      setAuthError('登出時發生錯誤，請稍後再試。');
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const saveUserPreferences = useCallback(async (input: UserPreferences) => {
    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.emailVerified) {
      throw new Error('請先完成帳號登入後再儲存偏好設定。');
    }

    const sanitized: UserPreferences = {
      preferencesCompleted: true,
      personaNickname: input.personaNickname
        .trim()
        .slice(0, BLUEPRINT_LIMITS.PERSONA_NICKNAME_MAX),
      userGender: USER_GENDERS.includes(input.userGender)
        ? input.userGender
        : 'unspecified',
      preferredCharGender: PREFERRED_CHAR_GENDERS.includes(input.preferredCharGender)
        ? input.preferredCharGender
        : 'all',
      romanceOrientation: ROMANCE_ORIENTATIONS.includes(input.romanceOrientation)
        ? input.romanceOrientation
        : 'open',
      favoriteCategories: Array.from(
        new Set(
          input.favoriteCategories.filter((c) =>
            (CHARACTER_CATEGORIES as readonly string[]).includes(c)
          )
        )
      ).slice(0, BLUEPRINT_LIMITS.MAX_FAVORITE_CATEGORIES),
      favoriteTraits: Array.from(
        new Set(
          input.favoriteTraits.filter((t) =>
            (PERSONALITY_TRAITS as readonly string[]).includes(t)
          )
        )
      ).slice(0, BLUEPRINT_LIMITS.MAX_FAVORITE_TRAITS),
    };

    const path = `users/${currentUser.uid}`;
    const ref = doc(db, 'users', currentUser.uid);

    try {
      await updateDoc(ref, {
        preferencesCompleted: sanitized.preferencesCompleted,
        personaNickname: sanitized.personaNickname,
        userGender: sanitized.userGender,
        preferredCharGender: sanitized.preferredCharGender,
        romanceOrientation: sanitized.romanceOrientation,
        favoriteCategories: sanitized.favoriteCategories,
        favoriteTraits: sanitized.favoriteTraits,
        updatedAt: serverTimestamp(),
      });
      setUserPreferences(sanitized);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }, []);

  const skipOnboarding = useCallback(async () => {
    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.emailVerified) return;

    const path = `users/${currentUser.uid}`;
    const ref = doc(db, 'users', currentUser.uid);
    try {
      await updateDoc(ref, {
        preferencesCompleted: true,
        updatedAt: serverTimestamp(),
      });
      setUserPreferences((prev) => ({
        ...(prev ?? DEFAULT_USER_PREFERENCES),
        preferencesCompleted: true,
      }));
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }, []);

  const persistVaultMeta = useCallback(
    async (uid: string, vaultMeta: EncryptionVaultMeta) => {
      const path = `users/${uid}`;
      const ref = doc(db, 'users', uid);
      try {
        await updateDoc(ref, {
          encryptionSalt: vaultMeta.salt,
          encryptionWrappedKey: vaultMeta.wrappedKey,
          encryptionWrapIv: vaultMeta.wrapIv,
          encryptionIterations: vaultMeta.iterations,
          encryptionVersion: vaultMeta.version,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    []
  );

  const setupEncryptionVault = useCallback(
    async (passphrase: string) => {
      const currentUser = auth.currentUser;
      if (!currentUser || !currentUser.emailVerified) {
        throw new Error('請先登入已驗證的帳號後再設定加密金鑰。');
      }
      const { dek, vaultMeta } = await createEncryptionVault(
        currentUser.uid,
        passphrase
      );
      await persistVaultMeta(currentUser.uid, vaultMeta);
      setEncryptionVault(vaultMeta);
      setChatCryptoKey(dek);
    },
    [persistVaultMeta]
  );

  const unlockChatVault = useCallback(
    async (passphrase: string) => {
      const currentUser = auth.currentUser;
      if (!currentUser || !encryptionVault) {
        throw new Error('尚未找到此帳號的加密金鑰資訊。');
      }
      const dek = await unlockEncryptionVault(
        currentUser.uid,
        passphrase,
        encryptionVault
      );
      setChatCryptoKey(dek);
    },
    [encryptionVault]
  );

  const changeEncryptionPassphrase = useCallback(
    async (currentPassphrase: string, newPassphrase: string) => {
      const currentUser = auth.currentUser;
      if (!currentUser || !currentUser.emailVerified || !encryptionVault) {
        throw new Error('目前無法變更加密口令，請確認登入狀態。');
      }
      const { dek, vaultMeta } = await rotateVaultPassphrase(
        currentUser.uid,
        currentPassphrase,
        newPassphrase,
        encryptionVault
      );
      await persistVaultMeta(currentUser.uid, vaultMeta);
      setEncryptionVault(vaultMeta);
      setChatCryptoKey(dek);
    },
    [encryptionVault, persistVaultMeta]
  );

  const resetEncryptionVault = useCallback(
    async (newPassphrase: string) => {
      const currentUser = auth.currentUser;
      if (!currentUser || !currentUser.emailVerified) {
        throw new Error('請先登入已驗證的帳號。');
      }
      const { dek, vaultMeta } = await createEncryptionVault(
        currentUser.uid,
        newPassphrase
      );
      await persistVaultMeta(currentUser.uid, vaultMeta);
      setEncryptionVault(vaultMeta);
      setChatCryptoKey(dek);
    },
    [persistVaultMeta]
  );

  const lockChatVault = useCallback(() => {
    setChatCryptoKey(null);
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        authBusy,
        authError,
        userPreferences,
        preferencesReady,
        encryptionVault,
        chatCryptoKey,
        signInWithGoogle,
        signOutUser,
        saveUserPreferences,
        skipOnboarding,
        setupEncryptionVault,
        unlockChatVault,
        changeEncryptionPassphrase,
        resetEncryptionVault,
        lockChatVault,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
