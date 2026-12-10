import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { LanguageProvider, useLanguage } from './contexts/LanguageContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TopNavBar, type AppView } from './components/TopNavBar';
import { DiscoverGallery } from './components/DiscoverGallery';
import { CharacterChatView } from './components/CharacterChatView';
import { RecentChatsView } from './components/RecentChatsView';
import { CharacterStudioView } from './components/CharacterStudioView';
import { CharacterCreatorView } from './components/CharacterCreatorView';
import { OnboardingPreferencesModal } from './components/OnboardingPreferencesModal';
import { EncryptionVaultModal } from './components/EncryptionVaultModal';
import { WelcomeIntroModal } from './components/WelcomeIntroModal';
import { FreeAiEngineModal } from './components/FreeAiEngineModal';
import { PermissionHandbookModal } from './components/PermissionHandbookModal';
import { LegalPrivacyModal, type LegalTab } from './components/LegalPrivacyModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { usePageSEO } from './hooks/usePageSEO';
import {
  getLiteModeAiConfig,
  getPermissionConsentStatus,
  savePermissionConsentStatus,
  type PermissionConsentStatus,
} from './lib/permissionConsent';
import {
  checkOwnerGeminiStatus,
  generateFreeReplySuggestions,
  getActiveEngineEntry,
  getActiveModelLabel,
  getDefaultFreeAiConfig,
  loadFreeAiConfig,
  saveFreeAiConfig,
  streamFreeCharacterReply,
  type FreeAiConfig,
  type FreeAiProgress,
  type OwnerGeminiStatus,
} from './lib/freeAiEngine';
import {
  hasCompletedAppAutoDetect,
  hasUserManuallyChosenAi,
  isRunningAsInstalledApp,
  markCompletedAppAutoDetect,
  markUserManuallyChosenAi,
  runFullDeviceAiDetection,
  type DeviceAiRecommendation,
} from './lib/deviceAiDetector';
import { PRESET_CHARACTERS } from './data/presetCharacters';
import {
  appendConversationMessage,
  createConversation,
  createCustomCharacter,
  deleteConversationWithMessages,
  deleteCustomCharacter,
  fetchAllCharacterStats,
  fetchConversationMessages,
  fetchPublicCharacters,
  fetchUserCharacters,
  fetchUserConversations,
  recordCloudCharacterInteraction,
  updateCharacterVisibility,
  updateConversationMood,
  updateCustomCharacter,
  type CharacterUsageStat,
} from './lib/firestoreService';
import {
  buildBehavioralAffinityProfile,
  loadLocalInteractionLedger,
  mergeCharacterStats,
  recordLocalCharacterInteraction,
  type LocalInteractionLedger,
} from './lib/characterStatsService';
import {
  appendLocalConversationMessage,
  clearAllLocalDeviceData,
  createLocalCharacter,
  createLocalConversation,
  deleteLocalCharacter,
  deleteLocalConversation,
  getSavedStorageMode,
  hasAcknowledgedWelcome,
  loadLocalCharacters,
  loadLocalConversationMessages,
  loadLocalConversations,
  loadLocalPreferences,
  markWelcomeAcknowledged,
  saveLocalPreferences,
  setSavedStorageMode,
  updateLocalCharacter,
  updateLocalConversationMood,
  type StorageMode,
} from './lib/localStorageService';
import {
  DEFAULT_USER_PREFERENCES,
  type CharacterFormInput,
  type CharacterProfile,
  type CharacterVisibility,
  type ChatMessageItem,
  type ConversationSummary,
  type SceneMood,
  type UserPreferences,
} from './types/character';

function AppShell() {
  const {
    user,
    authReady,
    authBusy,
    authError,
    userPreferences,
    preferencesReady,
    encryptionVault,
    chatCryptoKey,
    signInWithGoogle,
    saveUserPreferences,
    skipOnboarding,
    setupEncryptionVault,
    unlockChatVault,
    changeEncryptionPassphrase,
    resetEncryptionVault,
    lockChatVault,
    clearAuthError,
  } = useAuth();
  const { language, t } = useLanguage();

  const [view, setView] = useState<AppView>('discover');

  // First-launch Permission Handbook & Lite Mode consent state
  const [permissionStatus, setPermissionStatus] = useState<PermissionConsentStatus>(() =>
    getPermissionConsentStatus()
  );
  const [handbookModalOpen, setHandbookModalOpen] = useState<boolean>(
    () => getPermissionConsentStatus() === 'pending'
  );
  const [legalModalOpen, setLegalModalOpen] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState<LegalTab>('privacy');
  const isLiteMode = permissionStatus !== 'accepted';

  // Storage mode: 'cloud' (Google E2EE) | 'local' (device-only, zero Google upload) | 'ephemeral' (no persistence)
  const [storageMode, setStorageMode] = useState<StorageMode>(() => {
    const saved = getSavedStorageMode();
    return saved ?? 'ephemeral';
  });
  const [welcomeModalOpen, setWelcomeModalOpen] = useState(false);

  const [preferencesModalOpen, setPreferencesModalOpen] = useState(false);
  const [preferencesFirstTime, setPreferencesFirstTime] = useState(false);
  const [vaultModalOpen, setVaultModalOpen] = useState(false);
  const [vaultModalReason, setVaultModalReason] = useState<string | null>(null);

  // 100% Free Local AI Engine state (zero owner Gemini API consumption)
  const [freeAiConfig, setFreeAiConfig] = useState<FreeAiConfig>(() => loadFreeAiConfig());
  const [freeAiProgress, setFreeAiProgress] = useState<FreeAiProgress>({
    state: 'idle',
    progress: 0,
    text: '',
  });
  const [aiEngineModalOpen, setAiEngineModalOpen] = useState(false);
  const [deviceRecommendation, setDeviceRecommendation] =
    useState<DeviceAiRecommendation | null>(null);
  const [detectingDevice, setDetectingDevice] = useState(false);
  const [autoDetectBanner, setAutoDetectBanner] = useState<DeviceAiRecommendation | null>(null);
  const [ownerApiStatus, setOwnerApiStatus] = useState<OwnerGeminiStatus>({
    authorized: false,
    configured: false,
  });

  // Cloud state
  const [publicCharacters, setPublicCharacters] = useState<CharacterProfile[]>([]);
  const [cloudCustomCharacters, setCloudCustomCharacters] = useState<CharacterProfile[]>([]);
  const [cloudConversations, setCloudConversations] = useState<ConversationSummary[]>([]);
  const [loadingCloudData, setLoadingCloudData] = useState(false);

  // Local-only device state (strictly localStorage, NEVER uploaded to Google/Firestore)
  const [localPreferences, setLocalPreferences] = useState<UserPreferences | null>(() =>
    loadLocalPreferences()
  );
  const [localCharacters, setLocalCharacters] = useState<CharacterProfile[]>(() =>
    loadLocalCharacters()
  );
  const [localConversations, setLocalConversations] = useState<ConversationSummary[]>(() =>
    loadLocalConversations()
  );

  // Real character usage stats (Firestore community stats + local device interaction ledger)
  const [cloudCharacterStats, setCloudCharacterStats] = useState<
    Record<string, CharacterUsageStat>
  >({});
  const [localInteractionLedger, setLocalInteractionLedger] =
    useState<LocalInteractionLedger>(() => loadLocalInteractionLedger());

  // Active chat state
  const [activeCharacter, setActiveCharacter] = useState<CharacterProfile | null>(null);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [sceneMood, setSceneMood] = useState<SceneMood>('故事推進');
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [lastFailedMessage, setLastFailedMessage] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);

  // Creator editing state
  const [editingCharacter, setEditingCharacter] = useState<CharacterProfile | null>(null);

  const isLocalOnly = !isLiteMode && storageMode === 'local';
  const useCloudSync =
    !isLiteMode && !isLocalOnly && Boolean(user?.uid && user.emailVerified);

  // Lightest C-tier CPU engine in Lite Mode; user's selected/detected engine in Full Mode
  const effectiveFreeAiConfig = useMemo<FreeAiConfig>(
    () => (isLiteMode ? getLiteModeAiConfig() : freeAiConfig),
    [isLiteMode, freeAiConfig]
  );

  // When auth finishes loading (Full Mode only — never interrupt Permission Handbook or Lite Mode):
  useEffect(() => {
    if (!authReady || permissionStatus !== 'accepted') return;
    if (user) {
      setStorageMode((prev) => {
        if (prev === 'local') return 'local';
        setSavedStorageMode('cloud');
        return 'cloud';
      });
      setWelcomeModalOpen(false);
      return;
    }

    const saved = getSavedStorageMode();
    if (saved === 'local') {
      setStorageMode('local');
    } else {
      setStorageMode('ephemeral');
    }

    if (!hasAcknowledgedWelcome()) {
      setWelcomeModalOpen(true);
    }
  }, [authReady, user, permissionStatus]);

  // Effective preferences, characters, and conversations based on permission & storageMode
  const effectivePreferences = useMemo<UserPreferences | null>(() => {
    if (isLiteMode) return null;
    if (isLocalOnly) return localPreferences;
    return userPreferences;
  }, [isLiteMode, isLocalOnly, localPreferences, userPreferences]);

  const effectiveCustomCharacters = useMemo<CharacterProfile[]>(() => {
    if (isLiteMode) return [];
    if (isLocalOnly) return localCharacters;
    return cloudCustomCharacters;
  }, [isLiteMode, isLocalOnly, localCharacters, cloudCustomCharacters]);

  const effectiveConversations = useMemo<ConversationSummary[]>(() => {
    if (isLiteMode) return [];
    if (isLocalOnly) return localConversations;
    return cloudConversations;
  }, [isLiteMode, isLocalOnly, localConversations, cloudConversations]);

  // Discover gallery: pure preset catalog in Lite Mode; community + studio characters in Full Mode
  const discoverCharacters = useMemo<CharacterProfile[]>(() => {
    if (isLiteMode) return [...PRESET_CHARACTERS];
    const seen = new Set<string>();
    const combined: CharacterProfile[] = [];
    for (const c of [...publicCharacters, ...PRESET_CHARACTERS]) {
      if (!seen.has(c.id)) {
        seen.add(c.id);
        combined.push(c);
      }
    }
    return combined;
  }, [isLiteMode, publicCharacters]);

  // Lookup table including user's private/local characters for resuming conversations
  const allCharacters = useMemo<CharacterProfile[]>(() => {
    const seen = new Set<string>();
    const combined: CharacterProfile[] = [];
    for (const c of [
      ...localCharacters,
      ...cloudCustomCharacters,
      ...publicCharacters,
      ...PRESET_CHARACTERS,
    ]) {
      if (!seen.has(c.id)) {
        seen.add(c.id);
        combined.push(c);
      }
    }
    return combined;
  }, [localCharacters, cloudCustomCharacters, publicCharacters]);

  const portraitUrlMap = useMemo<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const c of allCharacters) {
      if (c.customPortraitUrl) {
        map[c.id] = c.customPortraitUrl;
      }
    }
    return map;
  }, [allCharacters]);

  const characterStatsMap = useMemo(
    () => mergeCharacterStats(cloudCharacterStats, localInteractionLedger),
    [cloudCharacterStats, localInteractionLedger]
  );

  const behavioralProfile = useMemo(
    () =>
      buildBehavioralAffinityProfile(
        effectiveConversations,
        localInteractionLedger,
        allCharacters
      ),
    [effectiveConversations, localInteractionLedger, allCharacters]
  );

  const trackCharacterInteraction = useCallback(
    (character: CharacterProfile, isChatMessage: boolean) => {
      if (isLiteMode) return;
      const shouldSyncCloud = Boolean(useCloudSync && user?.uid && isChatMessage);
      setLocalInteractionLedger((prev) =>
        recordLocalCharacterInteraction(prev, character, {
          isCloudSynced: shouldSyncCloud,
          isChatMessage,
        })
      );

      if (shouldSyncCloud && user?.uid) {
        void recordCloudCharacterInteraction(user.uid, character.id).then((updated) => {
          if (!updated) return;
          setCloudCharacterStats((prev) => ({
            ...prev,
            [character.id]: updated,
          }));
        });
      }
    },
    [isLiteMode, useCloudSync, user?.uid]
  );

  const seoMeta = useMemo(() => {
    if (view === 'chat' && activeCharacter) {
      return {
        title: `與${activeCharacter.name}對話 – Lumina Tales`,
        description: `${activeCharacter.name}（${activeCharacter.title}）：${activeCharacter.tagline}`,
      };
    }
    if (view === 'chats') {
      return {
        title: '近期對話 – Lumina Tales',
        description: '延續你在 Lumina Tales 與各位 AI 角色的未完故事章節。',
      };
    }
    if (view === 'studio') {
      return {
        title: '我的創作 – Lumina Tales',
        description: '管理你親手設計的原創 AI 角色，隨時調整性格設定或展開新對話。',
      };
    }
    if (view === 'create') {
      return {
        title: '創作全新角色 – Lumina Tales',
        description:
          '上傳本地圖片或寫下自我介紹，由 AI 協助打造專屬原創角色，支援公開共享或本機保存。',
      };
    }
    return {
      title: 'Lumina Tales – AI 角色互動對話與原創故事平台',
      description:
        '立即進入 Lumina Tales，與超過 210 位浪漫戀愛、奇幻冒險、懸疑推理、科幻未來等原創 AI 角色即時串流對話，並透過本地圖片與 AI 風格創作打造專屬角色。',
    };
  }, [view, activeCharacter]);

  usePageSEO(seoMeta);

  // Load public community shared characters and aggregate usage stats (Full Mode with consent only)
  useEffect(() => {
    if (isLiteMode) return;
    let cancelled = false;
    fetchPublicCharacters()
      .then((chars) => {
        if (!cancelled) setPublicCharacters(chars);
      })
      .catch((err) => {
        console.error('Failed to fetch public characters:', err);
      });
    fetchAllCharacterStats()
      .then((stats) => {
        if (!cancelled) setCloudCharacterStats(stats);
      })
      .catch((err) => {
        console.warn('Failed to fetch character stats:', err);
      });
    return () => {
      cancelled = true;
    };
  }, [isLiteMode]);

  // Load user's cloud custom characters and saved conversations once authenticated (skipped in Lite or local-only mode)
  useEffect(() => {
    if (!authReady || isLiteMode) return;
    const uid = user?.uid;
    if (!uid || isLocalOnly) {
      if (!uid) {
        setCloudCustomCharacters([]);
        setCloudConversations([]);
      }
      return;
    }

    let cancelled = false;
    setLoadingCloudData(true);

    Promise.all([fetchUserCharacters(uid), fetchUserConversations(uid, chatCryptoKey)])
      .then(([chars, convs]) => {
        if (cancelled) return;
        setCloudCustomCharacters(chars);
        setCloudConversations(convs);
      })
      .catch((err) => {
        console.error('Failed to fetch cloud data:', err);
      })
      .finally(() => {
        if (!cancelled) setLoadingCloudData(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, isLiteMode, user?.uid, chatCryptoKey, isLocalOnly]);

  // Re-decrypt active cloud chat thread immediately when user unlocks or locks their encryption key
  useEffect(() => {
    if (!useCloudSync || !user?.uid || !activeConversationId || !activeCharacter) return;
    let cancelled = false;
    setLoadingHistory(true);
    fetchConversationMessages(user.uid, activeConversationId, chatCryptoKey)
      .then((loaded) => {
        if (cancelled) return;
        if (loaded.length > 0) {
          setMessages(loaded);
        }
      })
      .catch((err) => {
        console.error('Failed to re-decrypt active messages:', err);
      })
      .finally(() => {
        if (!cancelled) setLoadingHistory(false);
      });
    return () => {
      cancelled = true;
    };
  }, [useCloudSync, user?.uid, activeConversationId, activeCharacter, chatCryptoKey]);

  // Trigger post-login onboarding modal automatically for signed-in users in cloud Full Mode who haven't set preferences yet
  useEffect(() => {
    if (!authReady || !preferencesReady || isLiteMode || isLocalOnly) return;
    if (user && userPreferences && !userPreferences.preferencesCompleted) {
      setPreferencesFirstTime(true);
      setPreferencesModalOpen(true);
    }
  }, [authReady, preferencesReady, isLiteMode, user, userPreferences, isLocalOnly]);

  // --- Storage Mode & Welcome Gate Handlers ---
  const handleSelectLocalOnly = useCallback(() => {
    markWelcomeAcknowledged();
    setSavedStorageMode('local');
    setStorageMode('local');
    setLocalPreferences(loadLocalPreferences());
    setLocalCharacters(loadLocalCharacters());
    setLocalConversations(loadLocalConversations());
    setWelcomeModalOpen(false);
  }, []);

  const handleSelectEphemeral = useCallback(() => {
    markWelcomeAcknowledged();
    setSavedStorageMode('ephemeral');
    setStorageMode('ephemeral');
    setWelcomeModalOpen(false);
  }, []);

  const handleToggleLocalOnly = useCallback(
    (enabled: boolean) => {
      markWelcomeAcknowledged();
      if (enabled) {
        setSavedStorageMode('local');
        setStorageMode('local');
        setLocalPreferences(loadLocalPreferences());
        setLocalCharacters(loadLocalCharacters());
        setLocalConversations(loadLocalConversations());
      } else {
        const nextMode: StorageMode = user ? 'cloud' : 'ephemeral';
        setSavedStorageMode(nextMode);
        setStorageMode(nextMode);
      }
    },
    [user]
  );

  const handleClearLocalData = useCallback(() => {
    clearAllLocalDeviceData();
    setLocalPreferences(null);
    setLocalCharacters([]);
    setLocalConversations([]);
    if (isLocalOnly) {
      setActiveConversationId(null);
    }
  }, [isLocalOnly]);

  const handleSignInFromIntro = useCallback(async () => {
    markWelcomeAcknowledged();
    await signInWithGoogle();
  }, [signInWithGoogle]);

  const handleAcceptFullMode = useCallback(() => {
    savePermissionConsentStatus('accepted');
    setPermissionStatus('accepted');
    setHandbookModalOpen(false);
  }, []);

  const handleDeclineLiteMode = useCallback(() => {
    savePermissionConsentStatus('lite');
    setPermissionStatus('lite');
    setHandbookModalOpen(false);
    setWelcomeModalOpen(false);
    setPreferencesModalOpen(false);
    setVaultModalOpen(false);
    setAiEngineModalOpen(false);
    setAutoDetectBanner(null);
    setView((prev) => (prev === 'chat' ? 'chat' : 'discover'));
  }, []);

  const handleOpenHandbook = useCallback(() => {
    setHandbookModalOpen(true);
  }, []);

  const handleOpenLegal = useCallback((tab: LegalTab = 'privacy') => {
    setLegalModalTab(tab);
    setLegalModalOpen(true);
  }, []);

  const openCharacterChat = useCallback(
    async (character: CharacterProfile, existingConversation?: ConversationSummary) => {
      setActiveCharacter(character);
      setChatError(null);
      setLastFailedMessage(null);
      setSuggestions([]);
      setView('chat');

      // Ultra-light basic chat branch when in Lite Mode (zero persistence, zero tracking)
      if (isLiteMode) {
        setActiveConversationId(null);
        setSceneMood('日常閒聊');
        setLoadingHistory(false);
        setMessages([
          {
            id: `greeting_${character.id}`,
            role: 'model',
            content: character.greeting,
            createdAtMs: Date.now(),
          },
        ]);
        return;
      }

      trackCharacterInteraction(character, false);

      // Local-only device persistence branch (ZERO Firestore reads/writes)
      if (isLocalOnly) {
        const matched =
          existingConversation ??
          localConversations.find((c) => c.characterId === character.id);
        if (matched) {
          setActiveConversationId(matched.id);
          setSceneMood(matched.sceneMood);
          const loaded = loadLocalConversationMessages(matched.id);
          setLoadingHistory(false);
          setMessages(
            loaded.length > 0
              ? loaded
              : [
                  {
                    id: 'greeting_local_fallback',
                    role: 'model',
                    content: character.greeting,
                    createdAtMs: Date.now(),
                  },
                ]
          );
          return;
        }
        setActiveConversationId(null);
        const defaultMood: SceneMood =
          effectivePreferences?.romanceOrientation === 'platonic'
            ? '故事推進'
            : character.category === '浪漫戀愛'
              ? '心動約會'
              : '故事推進';
        setSceneMood(defaultMood);
        setLoadingHistory(false);
        setMessages([
          {
            id: `greeting_${character.id}`,
            role: 'model',
            content: character.greeting,
            createdAtMs: Date.now(),
          },
        ]);
        return;
      }

      // Cloud E2EE branch
      const uid = useCloudSync ? user?.uid : undefined;

      if (uid && existingConversation) {
        setActiveConversationId(existingConversation.id);
        setSceneMood(existingConversation.sceneMood);
        if (!chatCryptoKey) {
          setVaultModalReason(
            encryptionVault
              ? '此對話內容已端對端加密，請輸入您的私人加密口令以解密歷史訊息。'
              : '請先設定您的私人加密口令，以確保所有登入後的對話內容均全程加密保存。'
          );
          setVaultModalOpen(true);
        }
        setLoadingHistory(true);
        try {
          const loaded = await fetchConversationMessages(
            uid,
            existingConversation.id,
            chatCryptoKey
          );
          setMessages(
            loaded.length > 0
              ? loaded
              : [
                  {
                    id: 'greeting_fallback',
                    role: 'model',
                    content: character.greeting,
                    createdAtMs: Date.now(),
                  },
                ]
          );
        } catch (err) {
          setChatError(
            err instanceof Error ? err.message : '無法載入歷史對話，請稍後再試。'
          );
          setMessages([
            {
              id: 'greeting_fallback',
              role: 'model',
              content: character.greeting,
              createdAtMs: Date.now(),
            },
          ]);
        } finally {
          setLoadingHistory(false);
        }
        return;
      }

      if (uid && !existingConversation) {
        const matched = cloudConversations.find((c) => c.characterId === character.id);
        if (matched) {
          setActiveConversationId(matched.id);
          setSceneMood(matched.sceneMood);
          if (!chatCryptoKey) {
            setVaultModalReason(
              encryptionVault
                ? '此對話內容已端對端加密，請輸入您的私人加密口令以解密歷史訊息。'
                : '請先設定您的私人加密口令，以確保所有登入後的對話內容均全程加密保存。'
            );
            setVaultModalOpen(true);
          }
          setLoadingHistory(true);
          try {
            const loaded = await fetchConversationMessages(
              uid,
              matched.id,
              chatCryptoKey
            );
            setMessages(
              loaded.length > 0
                ? loaded
                : [
                    {
                      id: 'greeting_fallback',
                      role: 'model',
                      content: character.greeting,
                      createdAtMs: Date.now(),
                    },
                  ]
            );
          } catch {
            setMessages([
              {
                id: 'greeting_fallback',
                role: 'model',
                content: character.greeting,
                createdAtMs: Date.now(),
              },
            ]);
          } finally {
            setLoadingHistory(false);
          }
          return;
        }
      }

      // Fresh preview / ephemeral thread
      setActiveConversationId(null);
      const defaultMood: SceneMood =
        effectivePreferences?.romanceOrientation === 'platonic'
          ? '故事推進'
          : character.category === '浪漫戀愛'
            ? '心動約會'
            : '故事推進';
      setSceneMood(defaultMood);
      setLoadingHistory(false);
      setMessages([
        {
          id: `greeting_${character.id}`,
          role: 'model',
          content: character.greeting,
          createdAtMs: Date.now(),
        },
      ]);
    },
    [
      isLiteMode,
      isLocalOnly,
      localConversations,
      useCloudSync,
      user?.uid,
      cloudConversations,
      effectivePreferences?.romanceOrientation,
      chatCryptoKey,
      encryptionVault,
      trackCharacterInteraction,
    ]
  );

  const handleResumeConversation = useCallback(
    (conv: ConversationSummary) => {
      const found = allCharacters.find((c) => c.id === conv.characterId);
      const fallbackCharacter: CharacterProfile = found ?? {
        id: conv.characterId,
        name: conv.characterName,
        title: conv.characterTitle,
        category: '奇幻冒險',
        tagline: conv.characterTitle,
        personality: '親切自然、善於傾聽與引導故事發展。',
        backstory: `${conv.characterName}（${conv.characterTitle}）正在與你延續先前的故事對話。`,
        greeting: '歡迎回來，我們接著上次的話題繼續吧。',
        speakingStyle: '自然流暢、符合角色身份。',
        portraitPreset: conv.portraitPreset,
      };
      void openCharacterChat(fallbackCharacter, conv);
    },
    [allCharacters, openCharacterChat]
  );

  const fetchFollowUpSuggestions = useCallback(
    async (character: CharacterProfile, lastReply: string, mood: SceneMood) => {
      if (isLiteMode || !lastReply.trim()) return;
      setLoadingSuggestions(true);
      try {
        const authToken =
          effectiveFreeAiConfig.provider === 'owner_gemini' && user
            ? await user.getIdToken()
            : null;
        const list = await generateFreeReplySuggestions({
          config: effectiveFreeAiConfig,
          characterName: character.name,
          characterTitle: character.title,
          lastReply,
          sceneMood: mood,
          language,
          authToken,
          onProgress: setFreeAiProgress,
        });
        if (list.length > 0) {
          setSuggestions(list);
        }
      } catch {
        // Non-blocking enhancement
      } finally {
        setLoadingSuggestions(false);
      }
    },
    [effectiveFreeAiConfig, isLiteMode, language, user]
  );

  const handleSendMessage = useCallback(
    async (content: string, options?: { isRetry?: boolean }): Promise<boolean> => {
      if (!activeCharacter || isStreaming) return false;
      const isRetry = Boolean(options?.isRetry);

      // Zero-plaintext guarantee: in Cloud mode, signed-in users MUST have an unlocked E2EE key before sending/saving
      if (useCloudSync && !chatCryptoKey) {
        setVaultModalReason(
          encryptionVault
            ? '為確保登入後的聊天內容全程經無法破解的端對端加密，請先輸入私人加密口令解鎖後再傳送訊息。'
            : '為確保登入後的聊天內容全程經無法破解的端對端加密，請先設定您的私人加密口令後再開始對話。'
        );
        setVaultModalOpen(true);
        return false;
      }

      setChatError(null);
      setLastFailedMessage(null);
      setSuggestions([]);

      const assistantPlaceholderId = `local_m_${Date.now() + 1}`;
      const historyBeforeSend = (isRetry ? messages.slice(0, -1) : messages).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      if (isRetry) {
        setMessages((prev) => [
          ...prev,
          {
            id: assistantPlaceholderId,
            role: 'model',
            content: '',
            createdAtMs: Date.now(),
            isStreaming: true,
          },
        ]);
      } else {
        const userMsg: ChatMessageItem = {
          id: `local_u_${Date.now()}`,
          role: 'user',
          content,
          createdAtMs: Date.now(),
        };
        setMessages((prev) => [
          ...prev,
          userMsg,
          {
            id: assistantPlaceholderId,
            role: 'model',
            content: '',
            createdAtMs: Date.now(),
            isStreaming: true,
          },
        ]);
      }
      setIsStreaming(true);

      let convId = activeConversationId;
      let currentCount = messages.length;
      const uid = user?.uid;

      // Persist user message strictly according to storageMode (skip duplicate write on retry)
      if (!isRetry) {
        trackCharacterInteraction(activeCharacter, true);
        if (isLocalOnly) {
          if (!convId) {
            const created = createLocalConversation(activeCharacter, sceneMood);
            convId = created.id;
            currentCount = 1;
            setActiveConversationId(created.id);
            setLocalConversations((prev) => [created, ...prev]);
          }
          currentCount += 1;
          appendLocalConversationMessage(convId, 'user', content, currentCount);
          setLocalConversations(loadLocalConversations());
        } else if (useCloudSync && uid && chatCryptoKey) {
          try {
            if (!convId) {
              const created = await createConversation(
                uid,
                activeCharacter,
                sceneMood,
                chatCryptoKey
              );
              convId = created.id;
              currentCount = 1;
              setActiveConversationId(created.id);
              setCloudConversations((prev) => [created, ...prev]);
            }
            currentCount += 1;
            await appendConversationMessage(
              uid,
              convId,
              'user',
              content,
              currentCount,
              chatCryptoKey
            );
            setCloudConversations((prev) =>
              prev
                .map((c) =>
                  c.id === convId
                    ? {
                        ...c,
                        lastMessagePreview: content.slice(0, 80),
                        messageCount: currentCount,
                        updatedAtMs: Date.now(),
                      }
                    : c
                )
                .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
            );
          } catch (err) {
            console.error('Failed to persist encrypted user message:', err);
          }
        }
      }

      let accumulated = '';
      try {
        const authToken =
          effectiveFreeAiConfig.provider === 'owner_gemini' && user
            ? await user.getIdToken()
            : null;
        const finalText = await streamFreeCharacterReply({
          config: effectiveFreeAiConfig,
          character: activeCharacter,
          history: historyBeforeSend,
          userMessage: content,
          sceneMood,
          language,
          userPreferences: effectivePreferences,
          authToken,
          onProgress: setFreeAiProgress,
          onToken: (delta) => {
            accumulated += delta;
            const snapshot = accumulated;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantPlaceholderId ? { ...m, content: snapshot } : m
              )
            );
          },
        });

        const resolvedText = (finalText || accumulated).trim();
        if (!resolvedText) {
          throw new Error('角色暫時沒有回應，請再試一次或切換免費 AI 引擎。');
        }

        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantPlaceholderId
              ? { ...m, content: resolvedText, isStreaming: false }
              : m
          )
        );

        if (isLocalOnly && convId) {
          currentCount += 1;
          appendLocalConversationMessage(convId, 'model', resolvedText, currentCount);
          setLocalConversations(loadLocalConversations());
        } else if (useCloudSync && uid && convId && chatCryptoKey) {
          currentCount += 1;
          await appendConversationMessage(
            uid,
            convId,
            'model',
            resolvedText,
            currentCount,
            chatCryptoKey
          );
          setCloudConversations((prev) =>
            prev
              .map((c) =>
                c.id === convId
                  ? {
                      ...c,
                      lastMessagePreview: resolvedText.slice(0, 80),
                      messageCount: currentCount,
                      updatedAtMs: Date.now(),
                    }
                  : c
              )
              .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
          );
        }

        // Suggestions remain on-demand to keep every conversation snappy
        return true;
      } catch (err) {
        const errMsg =
          err instanceof Error ? err.message : '免費本機 AI 生成回應失敗，請切換引擎或稍後再試。';
        setChatError(errMsg);
        setLastFailedMessage(content);
        setMessages((prev) =>
          prev.filter((m) => m.id !== assistantPlaceholderId || m.content.length > 0)
        );
        return true;
      } finally {
        setIsStreaming(false);
      }
    },
    [
      activeCharacter,
      activeConversationId,
      chatCryptoKey,
      effectiveFreeAiConfig,
      effectivePreferences,
      encryptionVault,
      isLocalOnly,
      isStreaming,
      language,
      messages,
      sceneMood,
      trackCharacterInteraction,
      useCloudSync,
      user,
    ]
  );

  const handleRetryLastMessage = useCallback(() => {
    if (!lastFailedMessage || isStreaming) return;
    void handleSendMessage(lastFailedMessage, { isRetry: true });
  }, [handleSendMessage, isStreaming, lastFailedMessage]);

  const handleRequestSuggestions = useCallback(() => {
    if (!activeCharacter || isStreaming || loadingSuggestions) return;
    const lastModelMsg = [...messages].reverse().find((m) => m.role === 'model' && m.content.trim());
    if (!lastModelMsg) return;
    void fetchFollowUpSuggestions(activeCharacter, lastModelMsg.content, sceneMood);
  }, [
    activeCharacter,
    fetchFollowUpSuggestions,
    isStreaming,
    loadingSuggestions,
    messages,
    sceneMood,
  ]);

  const handleChangeMood = useCallback(
    async (nextMood: SceneMood) => {
      setSceneMood(nextMood);
      if (isLocalOnly && activeConversationId) {
        updateLocalConversationMood(activeConversationId, nextMood);
        setLocalConversations(loadLocalConversations());
        return;
      }
      if (useCloudSync && activeConversationId) {
        try {
          await updateConversationMood(activeConversationId, nextMood);
          setCloudConversations((prev) =>
            prev.map((c) =>
              c.id === activeConversationId
                ? { ...c, sceneMood: nextMood, updatedAtMs: Date.now() }
                : c
            )
          );
        } catch (err) {
          console.error('Failed to update conversation mood:', err);
        }
      }
    },
    [activeConversationId, isLocalOnly, useCloudSync]
  );

  const handleResetConversation = useCallback(async () => {
    if (!activeCharacter) return;
    if (isLocalOnly && activeConversationId) {
      deleteLocalConversation(activeConversationId);
      setLocalConversations(loadLocalConversations());
    } else if (useCloudSync && user?.uid && activeConversationId) {
      try {
        await deleteConversationWithMessages(user.uid, activeConversationId);
        setCloudConversations((prev) =>
          prev.filter((c) => c.id !== activeConversationId)
        );
      } catch (err) {
        console.error('Failed to reset cloud conversation:', err);
      }
    }
    setActiveConversationId(null);
    setChatError(null);
    setLastFailedMessage(null);
    setSuggestions([]);
    setMessages([
      {
        id: `greeting_${Date.now()}`,
        role: 'model',
        content: activeCharacter.greeting,
        createdAtMs: Date.now(),
      },
    ]);
  }, [activeCharacter, activeConversationId, isLocalOnly, useCloudSync, user?.uid]);

  const handleDeleteConversation = useCallback(
    async (conversationId: string) => {
      if (isLocalOnly) {
        deleteLocalConversation(conversationId);
        setLocalConversations(loadLocalConversations());
        if (activeConversationId === conversationId) {
          setActiveConversationId(null);
        }
        return;
      }
      if (!user?.uid) return;
      await deleteConversationWithMessages(user.uid, conversationId);
      setCloudConversations((prev) => prev.filter((c) => c.id !== conversationId));
      if (activeConversationId === conversationId) {
        setActiveConversationId(null);
      }
    },
    [activeConversationId, isLocalOnly, user?.uid]
  );

  const handleSaveCharacter = useCallback(
    async (input: CharacterFormInput, existingId?: string) => {
      // Strictly local-only save when local mode is ON (ZERO Firestore calls!)
      if (isLocalOnly) {
        if (existingId) {
          updateLocalCharacter(existingId, input);
          setLocalCharacters(loadLocalCharacters());
          setEditingCharacter(null);
          setView('studio');
        } else {
          const created = createLocalCharacter(input);
          setLocalCharacters(loadLocalCharacters());
          setEditingCharacter(null);
          await openCharacterChat(created);
        }
        return;
      }

      if (!user?.uid) return;
      const creatorDisplayName = user.displayName || 'Lumina 創作者';
      if (existingId) {
        await updateCustomCharacter(existingId, creatorDisplayName, input);
        const now = Date.now();
        const existing = cloudCustomCharacters.find((c) => c.id === existingId);
        const updatedChar: CharacterProfile = existing
          ? {
              ...existing,
              ...input,
              creatorName: creatorDisplayName,
              updatedAtMs: now,
            }
          : {
              id: existingId,
              ownerId: user.uid,
              ...input,
              creatorName: creatorDisplayName,
              isCustom: true,
              createdAtMs: now,
              updatedAtMs: now,
            };

        setCloudCustomCharacters((prev) =>
          prev.map((c) => (c.id === existingId ? updatedChar : c))
        );
        setPublicCharacters((prev) => {
          const without = prev.filter((c) => c.id !== existingId);
          return input.visibility === 'public' ? [updatedChar, ...without] : without;
        });
        setEditingCharacter(null);
        setView('studio');
      } else {
        const created = await createCustomCharacter(
          user.uid,
          creatorDisplayName,
          input
        );
        setCloudCustomCharacters((prev) => [created, ...prev]);
        if (created.visibility === 'public') {
          setPublicCharacters((prev) => [created, ...prev]);
        }
        setEditingCharacter(null);
        await openCharacterChat(created);
      }
    },
    [cloudCustomCharacters, isLocalOnly, openCharacterChat, user]
  );

  const handleToggleVisibility = useCallback(
    async (characterId: string, nextVisibility: CharacterVisibility) => {
      if (isLocalOnly || !user?.uid) return;
      const creatorDisplayName = user.displayName || 'Lumina 創作者';
      await updateCharacterVisibility(characterId, nextVisibility, creatorDisplayName);
      const now = Date.now();
      const existing = cloudCustomCharacters.find((c) => c.id === characterId);
      const updatedChar: CharacterProfile | null = existing
        ? {
            ...existing,
            visibility: nextVisibility,
            creatorName: creatorDisplayName,
            updatedAtMs: now,
          }
        : null;

      setCloudCustomCharacters((prev) =>
        prev.map((c) =>
          c.id === characterId
            ? {
                ...c,
                visibility: nextVisibility,
                creatorName: creatorDisplayName,
                updatedAtMs: now,
              }
            : c
        )
      );
      setPublicCharacters((prev) => {
        const without = prev.filter((c) => c.id !== characterId);
        return nextVisibility === 'public' && updatedChar
          ? [updatedChar, ...without]
          : without;
      });
    },
    [cloudCustomCharacters, isLocalOnly, user]
  );

  const handleDeleteCharacter = useCallback(
    async (characterId: string) => {
      if (isLocalOnly) {
        deleteLocalCharacter(characterId);
        setLocalCharacters(loadLocalCharacters());
        return;
      }
      await deleteCustomCharacter(characterId);
      setCloudCustomCharacters((prev) => prev.filter((c) => c.id !== characterId));
      setPublicCharacters((prev) => prev.filter((c) => c.id !== characterId));
    },
    [isLocalOnly]
  );

  const handleNavigate = useCallback((nextView: AppView) => {
    if (nextView === 'create') {
      setEditingCharacter(null);
    }
    setView(nextView);
  }, []);

  const handleOpenPreferences = useCallback(() => {
    setPreferencesFirstTime(false);
    setPreferencesModalOpen(true);
  }, []);

  const handleOpenEncryption = useCallback(() => {
    setVaultModalReason(null);
    setVaultModalOpen(true);
  }, []);

  const handleOpenIntro = useCallback(() => {
    setWelcomeModalOpen(true);
  }, []);

  const handleOpenAiEngine = useCallback(() => {
    setAiEngineModalOpen(true);
  }, []);

  const handleSaveFreeAiConfig = useCallback((next: FreeAiConfig) => {
    setFreeAiConfig(next);
    saveFreeAiConfig(next);
    markUserManuallyChosenAi();
  }, []);

  const handleRunDeviceDetect = useCallback(
    async (autoApply: boolean, showBanner = false) => {
      setDetectingDevice(true);
      try {
        const rec = await runFullDeviceAiDetection(freeAiConfig.ollamaBaseUrl);
        setDeviceRecommendation(rec);
        if (autoApply) {
          setFreeAiConfig(rec.recommendedConfig);
          saveFreeAiConfig(rec.recommendedConfig);
          markCompletedAppAutoDetect();
          if (showBanner) {
            setAutoDetectBanner(rec);
          }
        }
      } catch (err) {
        console.error('Device AI hardware detection failed:', err);
      } finally {
        setDetectingDevice(false);
      }
    },
    [freeAiConfig.ollamaBaseUrl]
  );

  // Automatically detect device hardware ONLY after user grants permission in Full Mode:
  useEffect(() => {
    if (isLiteMode) return;
    let active = true;
    const isInstalled = isRunningAsInstalledApp();
    const shouldAutoApplyOnLaunch =
      isInstalled && !hasCompletedAppAutoDetect() && !hasUserManuallyChosenAi();

    void (async () => {
      setDetectingDevice(true);
      try {
        const rec = await runFullDeviceAiDetection();
        if (!active) return;
        setDeviceRecommendation(rec);
        if (shouldAutoApplyOnLaunch) {
          setFreeAiConfig(rec.recommendedConfig);
          saveFreeAiConfig(rec.recommendedConfig);
          markCompletedAppAutoDetect();
          setAutoDetectBanner(rec);
        }
      } catch {
        // Non-blocking hardware probe
      } finally {
        if (active) setDetectingDevice(false);
      }
    })();

    const handleInstalled = () => {
      void handleRunDeviceDetect(true, true);
    };

    window.addEventListener('appinstalled', handleInstalled);
    window.addEventListener('lumina:app-installed', handleInstalled);
    return () => {
      active = false;
      window.removeEventListener('appinstalled', handleInstalled);
      window.removeEventListener('lumina:app-installed', handleInstalled);
    };
  }, [handleRunDeviceDetect, isLiteMode]);

  // Server-verified owner check for the hidden private Gemini API slot (Full Mode only).
  useEffect(() => {
    if (!authReady || isLiteMode) return;
    let active = true;

    const fallbackToFreeAi = () => {
      setFreeAiConfig((prev) => {
        if (prev.provider !== 'owner_gemini') return prev;
        const fallback = deviceRecommendation?.recommendedConfig ?? getDefaultFreeAiConfig();
        saveFreeAiConfig(fallback);
        return fallback;
      });
    };

    if (!user || !user.emailVerified) {
      setOwnerApiStatus({ authorized: false, configured: false });
      fallbackToFreeAi();
      return;
    }

    void (async () => {
      try {
        const idToken = await user.getIdToken();
        const status = await checkOwnerGeminiStatus(idToken);
        if (!active) return;
        setOwnerApiStatus(status);
        if (!status.authorized) {
          fallbackToFreeAi();
        }
      } catch {
        if (!active) return;
        setOwnerApiStatus({ authorized: false, configured: false });
        fallbackToFreeAi();
      }
    })();

    return () => {
      active = false;
    };
  }, [authReady, isLiteMode, user, deviceRecommendation]);

  const getOwnerAuthToken = useCallback(async () => {
    if (!user) return null;
    try {
      return await user.getIdToken();
    } catch {
      return null;
    }
  }, [user]);

  const activeFreeAiEntry = useMemo(
    () => getActiveEngineEntry(effectiveFreeAiConfig),
    [effectiveFreeAiConfig]
  );
  const activeFreeAiTier = useMemo<'S' | 'A' | 'B' | 'C' | 'API' | 'CLOUD'>(
    () =>
      !isLiteMode &&
      effectiveFreeAiConfig.provider === 'owner_gemini' &&
      ownerApiStatus.authorized
        ? 'API'
        : !isLiteMode && effectiveFreeAiConfig.provider === 'cloud_proxy'
          ? 'CLOUD'
          : activeFreeAiEntry.tier,
    [isLiteMode, effectiveFreeAiConfig.provider, ownerApiStatus.authorized, activeFreeAiEntry.tier]
  );
  const freeAiLabel = useMemo(
    () => getActiveModelLabel(effectiveFreeAiConfig),
    [effectiveFreeAiConfig]
  );
  const canOpenPreferencesModal = !isLiteMode && (isLocalOnly || Boolean(user));

  return (
    <div className="min-h-screen bg-[#0B0C0E] text-[#F4F5F7] flex flex-col">
      <TopNavBar
        activeView={view}
        storageMode={storageMode}
        isLiteMode={isLiteMode}
        freeAiTier={activeFreeAiTier}
        onNavigate={handleNavigate}
        onOpenPreferences={handleOpenPreferences}
        onOpenEncryption={handleOpenEncryption}
        onOpenIntro={handleOpenIntro}
        onOpenAiEngine={handleOpenAiEngine}
        onOpenHandbook={handleOpenHandbook}
      />

      {autoDetectBanner && (
        <div className="max-w-[1360px] w-full mx-auto px-5 sm:px-8 pt-4">
          <div className="p-4 rounded-xl bg-[#131519] border border-[#E5A93C]/45 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-semibold text-[#E5A93C]">
                已偵測到 App 安裝環境，自動為此裝置匹配最佳免費 AI：[{autoDetectBanner.recommendedEntry.tier} 級]{' '}
                {autoDetectBanner.recommendedEntry.name}
              </p>
              <p className="text-xs text-[#C6CBD4] leading-relaxed">
                {autoDetectBanner.reason}（{autoDetectBanner.hardwareSummary}）
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setAutoDetectBanner(null);
                  setAiEngineModalOpen(true);
                }}
                className="px-3.5 py-1.5 text-xs font-semibold bg-[#E5A93C] text-[#0B0C0E] hover:bg-[#F0BA52] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                查看分級／更換
              </button>
              <button
                type="button"
                onClick={() => setAutoDetectBanner(null)}
                className="px-3 py-1.5 text-xs text-[#A0A6B1] hover:text-[#F4F5F7] border border-white/10 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                知道了
              </button>
            </div>
          </div>
        </div>
      )}

      {authError && (
        <div className="max-w-[1360px] w-full mx-auto px-5 sm:px-8 pt-4">
          <div className="flex items-center justify-between gap-4 px-4 py-3 rounded-xl bg-rose-950/50 border border-rose-500/30 text-xs text-rose-200">
            <span>{authError}</span>
            <button
              type="button"
              onClick={clearAuthError}
              className="text-rose-100 underline shrink-0 cursor-pointer"
            >
              關閉
            </button>
          </div>
        </div>
      )}

      <div className="flex-1">
        {view === 'discover' && (
          <DiscoverGallery
            characters={discoverCharacters}
            userPreferences={effectivePreferences}
            characterStatsMap={characterStatsMap}
            behavioralProfile={behavioralProfile}
            isSignedIn={Boolean(user)}
            isLiteMode={isLiteMode}
            storageMode={storageMode}
            freeAiLabel={freeAiLabel}
            onSelectCharacter={(char) => void openCharacterChat(char)}
            onOpenCreator={() => handleNavigate('create')}
            onOpenPreferences={handleOpenPreferences}
            onOpenIntro={handleOpenIntro}
            onOpenAiEngine={handleOpenAiEngine}
            onOpenHandbook={handleOpenHandbook}
            onOpenLegal={handleOpenLegal}
          />
        )}

        {view === 'chat' && activeCharacter && (
          <CharacterChatView
            character={activeCharacter}
            conversationId={activeConversationId}
            messages={messages}
            sceneMood={sceneMood}
            storageMode={storageMode}
            isLiteMode={isLiteMode}
            freeAiLabel={freeAiLabel}
            freeAiProgress={freeAiProgress}
            onOpenAiEngine={handleOpenAiEngine}
            onOpenHandbook={handleOpenHandbook}
            loadingHistory={loadingHistory}
            onBack={() => setView('discover')}
            onSendMessage={handleSendMessage}
            onChangeMood={handleChangeMood}
            onResetConversation={handleResetConversation}
            onOpenEncryption={handleOpenEncryption}
            onOpenIntro={handleOpenIntro}
            isStreaming={isStreaming}
            chatError={chatError}
            canRetryLast={Boolean(lastFailedMessage)}
            onRetryLastMessage={handleRetryLastMessage}
            suggestions={suggestions}
            loadingSuggestions={loadingSuggestions}
            onRequestSuggestions={handleRequestSuggestions}
          />
        )}

        {view === 'chats' && (
          <RecentChatsView
            conversations={effectiveConversations}
            portraitUrlMap={portraitUrlMap}
            storageMode={storageMode}
            loading={!isLocalOnly && loadingCloudData}
            onResumeConversation={handleResumeConversation}
            onDeleteConversation={handleDeleteConversation}
            onExplore={() => setView('discover')}
            onOpenEncryption={handleOpenEncryption}
            onOpenIntro={handleOpenIntro}
          />
        )}

        {view === 'studio' && (
          <CharacterStudioView
            customCharacters={effectiveCustomCharacters}
            storageMode={storageMode}
            loading={!isLocalOnly && loadingCloudData}
            onCreateNew={() => handleNavigate('create')}
            onEditCharacter={(char) => {
              setEditingCharacter(char);
              setView('create');
            }}
            onDeleteCharacter={handleDeleteCharacter}
            onToggleVisibility={handleToggleVisibility}
            onStartChat={(char) => void openCharacterChat(char)}
            onOpenIntro={handleOpenIntro}
          />
        )}

        {view === 'create' && (
          <CharacterCreatorView
            editingCharacter={editingCharacter}
            storageMode={storageMode}
            freeAiConfig={freeAiConfig}
            freeAiProgress={freeAiProgress}
            onFreeAiProgress={setFreeAiProgress}
            onOpenAiEngine={handleOpenAiEngine}
            onSave={handleSaveCharacter}
            onCancel={() => {
              setEditingCharacter(null);
              setView(editingCharacter ? 'studio' : 'discover');
            }}
            onOpenIntro={handleOpenIntro}
          />
        )}
      </div>

      {view !== 'chat' && (
        <footer className="border-t border-white/[0.06] py-6">
          <div className="max-w-[1360px] mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#6E7582]">
            <span>{t.footerTagline}</span>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <span>
                {isLiteMode
                  ? '簡易基礎模式（無雲端存取與追蹤）'
                  : isLocalOnly
                    ? t.footerStorageLocal
                    : t.footerStorageCloud}
              </span>
              <button
                type="button"
                onClick={handleOpenHandbook}
                className="text-[#E5A93C] hover:text-[#F0BA52] underline underline-offset-4 cursor-pointer"
              >
                權限使用手冊
              </button>
              <button
                type="button"
                onClick={() => handleOpenLegal('privacy')}
                className="text-[#A0A6B1] hover:text-[#F4F5F7] underline underline-offset-4 cursor-pointer"
              >
                隱私權與法律聲明
              </button>
              {!isLiteMode && (
                <button
                  type="button"
                  onClick={handleOpenIntro}
                  className="text-[#A0A6B1] hover:text-[#F4F5F7] underline underline-offset-4 cursor-pointer"
                >
                  {t.footerIntroButton}
                </button>
              )}
            </div>
          </div>
        </footer>
      )}

      <PermissionHandbookModal
        open={handbookModalOpen}
        consentStatus={permissionStatus}
        totalCharacters={PRESET_CHARACTERS.length}
        onAcceptFullMode={handleAcceptFullMode}
        onDeclineLiteMode={handleDeclineLiteMode}
        onOpenLegal={() => handleOpenLegal('privacy')}
        onClose={() => setHandbookModalOpen(false)}
      />

      <LegalPrivacyModal
        open={legalModalOpen}
        initialTab={legalModalTab}
        onClose={() => setLegalModalOpen(false)}
        onOpenHandbook={handleOpenHandbook}
      />

      <WelcomeIntroModal
        open={welcomeModalOpen && !isLiteMode && !handbookModalOpen}
        isSignedIn={Boolean(user)}
        authBusy={authBusy}
        storageMode={storageMode}
        totalCharacters={discoverCharacters.length}
        onSignIn={handleSignInFromIntro}
        onSelectLocalOnly={handleSelectLocalOnly}
        onSelectEphemeral={handleSelectEphemeral}
        onToggleLocalOnly={handleToggleLocalOnly}
        onClearLocalData={handleClearLocalData}
        onClose={() => {
          markWelcomeAcknowledged();
          setWelcomeModalOpen(false);
        }}
      />

      <OnboardingPreferencesModal
        open={preferencesModalOpen && canOpenPreferencesModal}
        isFirstTime={preferencesFirstTime}
        initialPreferences={effectivePreferences}
        fallbackName={user?.displayName || 'Lumina Traveler'}
        onSave={async (prefs) => {
          if (isLocalOnly) {
            const nextLocal: UserPreferences = {
              ...DEFAULT_USER_PREFERENCES,
              ...prefs,
              preferencesCompleted: true,
            };
            saveLocalPreferences(nextLocal);
            setLocalPreferences(nextLocal);
            setPreferencesModalOpen(false);
            setPreferencesFirstTime(false);
            setView('discover');
            return;
          }
          await saveUserPreferences(prefs);
          setPreferencesModalOpen(false);
          setPreferencesFirstTime(false);
          setView('discover');
          if (!encryptionVault) {
            setVaultModalReason(
              '最後一步：設定您的私人加密口令，確保之後所有聊天內容皆經 AES-256-GCM 端對端加密保護。'
            );
            setVaultModalOpen(true);
          }
        }}
        onSkip={async () => {
          if (isLocalOnly) {
            const skipped: UserPreferences = {
              ...(localPreferences ?? DEFAULT_USER_PREFERENCES),
              preferencesCompleted: true,
            };
            saveLocalPreferences(skipped);
            setLocalPreferences(skipped);
            setPreferencesModalOpen(false);
            setPreferencesFirstTime(false);
            return;
          }
          await skipOnboarding();
          setPreferencesModalOpen(false);
          setPreferencesFirstTime(false);
        }}
        onClose={() => {
          setPreferencesModalOpen(false);
          setPreferencesFirstTime(false);
        }}
      />

      <EncryptionVaultModal
        open={vaultModalOpen && useCloudSync}
        hasVault={Boolean(encryptionVault)}
        isUnlocked={Boolean(chatCryptoKey)}
        reasonText={vaultModalReason}
        onSetup={setupEncryptionVault}
        onUnlock={unlockChatVault}
        onChangePassphrase={changeEncryptionPassphrase}
        onResetVault={resetEncryptionVault}
        onLock={lockChatVault}
        onClose={() => {
          setVaultModalOpen(false);
          setVaultModalReason(null);
        }}
      />

      <FreeAiEngineModal
        open={aiEngineModalOpen && !isLiteMode}
        config={freeAiConfig}
        progress={freeAiProgress}
        deviceRecommendation={deviceRecommendation}
        detectingDevice={detectingDevice}
        ownerApiStatus={ownerApiStatus}
        ownerEmail={ownerApiStatus.authorized ? user?.email ?? null : null}
        onGetAuthToken={getOwnerAuthToken}
        onRunDeviceDetect={(autoApply) => handleRunDeviceDetect(autoApply, false)}
        onSaveConfig={handleSaveFreeAiConfig}
        onProgress={setFreeAiProgress}
        onClose={() => setAiEngineModalOpen(false)}
      />

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <AuthProvider>
          <AppShell />
        </AuthProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
