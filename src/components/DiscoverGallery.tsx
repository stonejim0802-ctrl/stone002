import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Cpu,
  FileText,
  HardDrive,
  MessageCircle,
  RefreshCw,
  Scale,
  Search,
  ShieldCheck,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  CHARACTER_CATEGORIES,
  CHARACTER_GENDER_LABELS,
  PREFERRED_CHAR_GENDER_LABELS,
  ROMANCE_ORIENTATION_LABELS,
  type CharacterCategory,
  type CharacterGender,
  type CharacterProfile,
  type PersonalityTrait,
  type UserPreferences,
} from '../types/character';
import type { StorageMode } from '../lib/localStorageService';
import type { CharacterUsageStat } from '../lib/firestoreService';
import {
  formatCompactCount,
  type BehavioralAffinityProfile,
} from '../lib/characterStatsService';
import { useLanguage } from '../contexts/LanguageContext';
import { CharacterPortrait } from './CharacterPortrait';
import { PWAInstallButton } from './PWAInstallButton';
import type { LegalTab } from './LegalPrivacyModal';

interface DiscoverGalleryProps {
  characters: CharacterProfile[];
  userPreferences: UserPreferences | null;
  characterStatsMap: Record<string, CharacterUsageStat>;
  behavioralProfile: BehavioralAffinityProfile;
  isSignedIn: boolean;
  isLiteMode?: boolean;
  storageMode: StorageMode;
  freeAiLabel: string;
  onSelectCharacter: (character: CharacterProfile) => void;
  onOpenCreator: () => void;
  onOpenPreferences: () => void;
  onOpenIntro: () => void;
  onOpenAiEngine: () => void;
  onOpenHandbook: () => void;
  onOpenLegal: (tab?: LegalTab) => void;
}

type GalleryFilter = '為你推薦' | '全部' | '社群共創' | CharacterCategory;
type GenderFilter = 'all' | CharacterGender;

const PAGE_SIZE = 24;
const LITE_PAGE_SIZE = 12;

const TRAIT_KEYWORDS: Record<PersonalityTrait, readonly string[]> = {
  溫柔療癒: ['溫柔', '療癒', '暖', '傾聽', '體貼', '柔和', '安心', '治癒'],
  高冷傲嬌: ['冷', '傲嬌', '孤高', '克制', '清冷', '冷靜', '冷峻'],
  陽光直球: ['陽光', '直率', '爽朗', '開朗', '直球', '熱情', '明亮', '活潑'],
  沉穩守護: ['沉穩', '守護', '忠誠', '果斷', '可靠', '從容', '專一'],
  知性文藝: ['知性', '文藝', '博學', '書', '詩', '音樂', '古典', '雅緻'],
  幽默俏皮: ['幽默', '俏皮', '靈動', '鬼才', '頑皮', '機智', '古靈精怪'],
  神祕推理: ['推理', '神祕', '謎', '偵探', '線索', '真相', '觀察'],
  青梅竹馬: ['青梅竹馬', '重逢', '同桌', '記得', '約定', '多年'],
};

function hasExplicitPrefs(prefs: UserPreferences | null): boolean {
  if (!prefs) return false;
  return (
    prefs.preferredCharGender !== 'all' ||
    prefs.romanceOrientation !== 'open' ||
    prefs.favoriteCategories.length > 0 ||
    prefs.favoriteTraits.length > 0
  );
}

interface ScoredRecommendation {
  character: CharacterProfile;
  score: number;
  reason: string;
}

function scoreCharacterPersonalized(
  char: CharacterProfile,
  prefs: UserPreferences | null,
  behavior: BehavioralAffinityProfile,
  statsMap: Record<string, CharacterUsageStat>
): ScoredRecommendation {
  let score = 0;
  let topReason = '精選人氣角色推薦';
  let topReasonWeight = 0;

  const setReason = (weight: number, label: string) => {
    if (weight > topReasonWeight) {
      topReasonWeight = weight;
      topReason = label;
    }
  };

  const haystack = `${char.personality} ${char.tagline} ${char.speakingStyle} ${char.title}`;

  // 1. Explicit user preferences
  if (prefs) {
    if (prefs.preferredCharGender !== 'all') {
      if (char.gender === prefs.preferredCharGender) {
        score += 62;
        setReason(30, `符合你偏好的${PREFERRED_CHAR_GENDER_LABELS[prefs.preferredCharGender]}`);
      } else {
        score -= 42;
      }
    }

    if (prefs.favoriteCategories.includes(char.category)) {
      score += 40;
      setReason(45, `契合你的「${char.category}」偏好`);
    }

    if (prefs.romanceOrientation === 'platonic') {
      if (['奇幻冒險', '懸疑推理', '科幻未來', '歷史人文', '日常療癒'].includes(char.category)) {
        score += 16;
        setReason(20, '適合純劇情與冒險探索');
      }
    } else if (
      prefs.romanceOrientation === 'hetero' ||
      prefs.romanceOrientation === 'same_sex' ||
      prefs.romanceOrientation === 'bi_pan'
    ) {
      if (['浪漫戀愛', '都市校園', '古風仙俠'].includes(char.category)) {
        score += 14;
        setReason(18, '契合你的浪漫互動取向');
      }
    }

    if (prefs.favoriteTraits.length > 0) {
      for (const trait of prefs.favoriteTraits) {
        const keywords = TRAIT_KEYWORDS[trait];
        if (keywords.some((kw) => haystack.includes(kw))) {
          score += 22;
          setReason(42, `符合「${trait}」性格偏好`);
        }
      }
    }
  }

  // 2. Real behavioral affinity learned from actual conversations & interactions
  if (behavior.hasHistory) {
    const catAff = behavior.categoryWeights[char.category] ?? 0;
    if (catAff > 0) {
      const boost = Math.round(catAff * 34);
      score += boost;
      setReason(38 * catAff, `延伸你常聊的「${char.category}」風格`);
    }

    if ((!prefs || prefs.preferredCharGender === 'all') && char.gender) {
      const genAff = behavior.genderWeights[char.gender] ?? 0;
      if (genAff > 0.45) {
        score += Math.round(genAff * 16);
      }
    }

    // Match personality traits inferred from characters the user actually talked to
    if (behavior.engagedCharactersText) {
      for (const [trait, keywords] of Object.entries(TRAIT_KEYWORDS)) {
        const userLikesTrait = keywords.some((kw) =>
          behavior.engagedCharactersText.includes(kw)
        );
        if (userLikesTrait && keywords.some((kw) => haystack.includes(kw))) {
          score += 12;
          setReason(28, `與你聊過的「${trait}」氣質相近`);
          break;
        }
      }
    }

    // Fresh discovery lift: recommend unchatted characters in categories they enjoy
    if (!behavior.chattedCharacterIds.has(char.id) && catAff > 0.35) {
      score += 14;
      setReason(40, `你可能喜歡的新角色 · ${char.category}`);
    }
  }

  // 3. Community popularity tie-breaker from real usage stats
  const stat = statsMap[char.id];
  if (stat && (stat.usageCount > 0 || stat.userCount > 0)) {
    const popBoost = Math.min(
      14,
      Math.log1p(stat.usageCount) * 2.4 + Math.log1p(stat.userCount) * 2.2
    );
    score += popBoost;
    if (topReasonWeight === 0 && stat.usageCount >= 2) {
      setReason(16, `高人氣熱聊 · ${formatCompactCount(stat.usageCount)} 次互動`);
    }
  }

  // Editorial flagship tie-breaker
  if (char.id.startsWith('preset_')) {
    score += 6;
  }

  return { character: char, score, reason: topReason };
}

export function DiscoverGallery({
  characters,
  userPreferences,
  characterStatsMap,
  behavioralProfile,
  isSignedIn,
  isLiteMode = false,
  storageMode,
  freeAiLabel,
  onSelectCharacter,
  onOpenCreator,
  onOpenPreferences,
  onOpenIntro,
  onOpenAiEngine,
  onOpenHandbook,
  onOpenLegal,
}: DiscoverGalleryProps) {
  const { t } = useLanguage();
  const canPersistPrefs = !isLiteMode && (isSignedIn || storageMode === 'local');
  const explicitPrefsActive = !isLiteMode && hasExplicitPrefs(userPreferences);
  const personalizedActive =
    !isLiteMode && (explicitPrefsActive || behavioralProfile.hasHistory);
  const effectivePageSize = isLiteMode ? LITE_PAGE_SIZE : PAGE_SIZE;

  const [selectedCategory, setSelectedCategory] = useState<GalleryFilter>(
    personalizedActive ? '為你推薦' : '全部'
  );
  const [genderFilter, setGenderFilter] = useState<GenderFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(effectivePageSize);
  const [recommendBatch, setRecommendBatch] = useState(0);

  // Ensure Lite Mode stays on basic '全部' tab instead of personalized or community tabs
  useEffect(() => {
    if (isLiteMode && (selectedCategory === '為你推薦' || selectedCategory === '社群共創')) {
      setSelectedCategory('全部');
    }
  }, [isLiteMode, selectedCategory]);

  // Switch to personalized tab automatically when user completes onboarding preferences
  useEffect(() => {
    if (!isLiteMode && explicitPrefsActive) {
      setSelectedCategory('為你推薦');
      setGenderFilter('all');
    }
  }, [
    isLiteMode,
    explicitPrefsActive,
    userPreferences?.preferredCharGender,
    userPreferences?.romanceOrientation,
    userPreferences?.favoriteCategories.join(','),
    userPreferences?.favoriteTraits.join(','),
  ]);

  // Reset pagination whenever filters or mode change
  useEffect(() => {
    setVisibleCount(effectivePageSize);
  }, [selectedCategory, genderFilter, searchQuery, effectivePageSize]);

  const filterTabs = useMemo<readonly GalleryFilter[]>(() => {
    if (isLiteMode) {
      return ['全部', ...CHARACTER_CATEGORIES];
    }
    const hasCommunity = characters.some((c) => c.isCustom);
    const base: GalleryFilter[] = ['為你推薦', '全部'];
    if (hasCommunity) base.push('社群共創');
    return [...base, ...CHARACTER_CATEGORIES];
  }, [characters, isLiteMode]);

  // Rank all characters by multi-signal personalized score
  const rankedRecommendations = useMemo<ScoredRecommendation[]>(() => {
    const preferredGender = userPreferences?.preferredCharGender ?? 'all';
    const genderMatchedPool =
      preferredGender !== 'all'
        ? characters.filter((c) => c.gender === preferredGender)
        : characters;
    const effectivePool = genderMatchedPool.length >= 6 ? genderMatchedPool : characters;

    return effectivePool
      .map((char) =>
        scoreCharacterPersonalized(
          char,
          userPreferences,
          behavioralProfile,
          characterStatsMap
        )
      )
      .sort((a, b) => b.score - a.score);
  }, [characters, userPreferences, behavioralProfile, characterStatsMap]);

  const recommendedCharacters = useMemo(
    () => rankedRecommendations.map((item) => item.character),
    [rankedRecommendations]
  );

  // Top personalized window (rotatable in batches of 5 across the top 25 best-matched characters)
  const topCandidatePool = useMemo(
    () => rankedRecommendations.slice(0, Math.min(25, rankedRecommendations.length)),
    [rankedRecommendations]
  );

  const activeTopBatch = useMemo(() => {
    if (topCandidatePool.length === 0) return [];
    const batchSize = Math.min(5, topCandidatePool.length);
    const startIdx = (recommendBatch * batchSize) % topCandidatePool.length;
    const slice: ScoredRecommendation[] = [];
    for (let i = 0; i < batchSize; i++) {
      slice.push(topCandidatePool[(startIdx + i) % topCandidatePool.length]);
    }
    return slice;
  }, [topCandidatePool, recommendBatch]);

  const featuredRec = activeTopBatch[0] ?? rankedRecommendations[0] ?? null;
  const featured = featuredRec?.character ?? characters[0];
  const secondaryPersonalizedPicks = activeTopBatch.slice(1, 5);

  const filteredCharacters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const source =
      selectedCategory === '為你推薦' ? recommendedCharacters : characters;

    return source.filter((char) => {
      if (selectedCategory === '社群共創') {
        if (!char.isCustom) return false;
      } else if (
        selectedCategory !== '全部' &&
        selectedCategory !== '為你推薦' &&
        char.category !== selectedCategory
      ) {
        return false;
      }

      if (genderFilter !== 'all' && char.gender !== genderFilter) {
        return false;
      }

      if (!q) return true;
      return (
        char.name.toLowerCase().includes(q) ||
        char.title.toLowerCase().includes(q) ||
        char.tagline.toLowerCase().includes(q) ||
        char.category.toLowerCase().includes(q) ||
        (char.creatorName?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [
    characters,
    recommendedCharacters,
    selectedCategory,
    genderFilter,
    searchQuery,
  ]);

  const visibleCharacters = useMemo(
    () => filteredCharacters.slice(0, visibleCount),
    [filteredCharacters, visibleCount]
  );

  const remainingCount = Math.max(0, filteredCharacters.length - visibleCharacters.length);

  function getStats(characterId: string): CharacterUsageStat {
    return characterStatsMap[characterId] ?? { userCount: 0, usageCount: 0 };
  }

  function handleRandomEncounter() {
    const pool = filteredCharacters.length > 0 ? filteredCharacters : characters;
    if (pool.length === 0) return;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    onSelectCharacter(picked);
  }

  const personalizationSummaryText = useMemo(() => {
    const cues: string[] = [];
    if (explicitPrefsActive && userPreferences) {
      if (userPreferences.preferredCharGender !== 'all') {
        cues.push(PREFERRED_CHAR_GENDER_LABELS[userPreferences.preferredCharGender]);
      }
      if (userPreferences.favoriteCategories.length > 0) {
        cues.push(userPreferences.favoriteCategories.slice(0, 2).join('、'));
      }
      if (userPreferences.favoriteTraits.length > 0) {
        cues.push(userPreferences.favoriteTraits.slice(0, 2).join('、'));
      }
    }
    if (behavioralProfile.hasHistory && behavioralProfile.topCategory) {
      cues.push(`近期常聊「${behavioralProfile.topCategory}」`);
    }
    if (cues.length > 0) {
      return `依據你的個人偏好與互動紀錄即時匹配：${cues.join(' · ')}`;
    }
    return '系統會依你的聊天紀錄與偏好設定即時學習，立即點選「調整推薦偏好」讓推薦更精準。';
  }, [explicitPrefsActive, userPreferences, behavioralProfile]);

  const featuredStats = featured ? getStats(featured.id) : { userCount: 0, usageCount: 0 };

  return (
    <main className="max-w-[1360px] mx-auto px-5 sm:px-8 pt-6 sm:pt-8 pb-20">
      {/* Ultra-light Lite Mode notice (replaces top 2 heavy hero & personalized blocks when consent is declined) */}
      {isLiteMode && (
        <section
          aria-label="簡易基礎模式狀態"
          className="mb-6 px-4 py-3 rounded-xl bg-[#131519] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#F4F5F7]">
              簡易基礎模式 · 最輕量 C 級 CPU 免費 AI
            </p>
            <p className="text-xs text-[#8F96A3] mt-0.5 leading-relaxed">
              因尚未同意完整權限，已關閉硬體掃描、雲端儲存、個人化推薦與互動追蹤，僅保留最基礎的角色瀏覽與即時對話。
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenHandbook}
            className="min-h-[40px] px-4 py-2 text-xs font-semibold bg-[#E5A93C] text-[#0B0C0E] hover:bg-[#F0BA52] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
          >
            閱讀權限手冊／切換完整模式
          </button>
        </section>
      )}

      {/* Split-screen Personalized Editorial Spotlight Hero (Hidden in Lite Mode) */}
      {!isLiteMode && featured && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch mb-10 pb-10 border-b border-white/[0.07]">
          <div className="lg:col-span-7 flex flex-col justify-between py-2">
            <div>
              <p className="text-xs font-medium tracking-wider text-[#E5A93C] mb-4 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {personalizedActive ? t.heroEyebrowPersonal : '個性化精選推薦'}
                  </span>
                </span>
                <span className="text-white/25" aria-hidden="true">
                  ·
                </span>
                <span>{featuredRec?.reason ?? featured.category}</span>
              </p>
              <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-[#F4F5F7] leading-[1.15] max-w-xl mb-5">
                {t.heroHeadlinePrefix}
                {characters.length}
                {t.heroHeadlineSuffix}
              </h1>
              <p className="text-base text-[#A0A6B1] leading-relaxed max-w-xl mb-8">
                {t.heroSubtitle}
              </p>
            </div>

            <div>
              <div className="mb-8 pt-6 border-t border-white/[0.07] max-w-xl">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#8F96A3] mb-2">
                  <span className="text-[#F4F5F7] font-medium">{featured.name}</span>
                  <span aria-hidden="true">·</span>
                  <span>{featured.title}</span>
                  {featured.gender && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{CHARACTER_GENDER_LABELS[featured.gender]}</span>
                    </>
                  )}
                  {featured.isCustom && featured.creatorName && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#E5A93C]">
                        社群共享 · {featured.creatorName}
                      </span>
                    </>
                  )}
                </div>
                <p className="font-editorial italic text-lg text-[#D9DCE2] leading-relaxed mb-3">
                  「{featured.tagline}」
                </p>
                <div className="flex flex-wrap items-center gap-4 text-xs text-[#A0A6B1] tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#E5A93C]" />
                    <span>{formatCompactCount(featuredStats.userCount)} 人使用</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MessageCircle className="w-3.5 h-3.5 text-[#8F96A3]" />
                    <span>{formatCompactCount(featuredStats.usageCount)} 次互動</span>
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => onSelectCharacter(featured)}
                  className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold bg-[#E5A93C] text-[#0B0C0E] rounded-lg hover:bg-[#F0BA52] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C]"
                >
                  <span>
                    {t.heroStartChatPrefix}
                    {featured.name}
                    {t.heroStartChatSuffix}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleRandomEncounter}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-[#F4F5F7] bg-[#131519] hover:bg-[#1B1F26] border border-white/12 hover:border-white/25 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C]"
                >
                  <Shuffle className="w-4 h-4 text-[#E5A93C]" />
                  <span>{t.heroRandom}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenCreator}
                  className="px-5 py-3 text-sm font-medium text-[#D1D5DB] hover:text-[#F4F5F7] border border-white/12 hover:border-white/25 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C]"
                >
                  {t.heroCreate}
                </button>
                <PWAInstallButton variant="button" />
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <button
              type="button"
              onClick={() => onSelectCharacter(featured)}
              className="group relative block w-full h-[380px] sm:h-[440px] lg:h-full lg:min-h-[460px] rounded-2xl overflow-hidden border border-white/[0.08] text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C]"
            >
              <CharacterPortrait
                presetId={featured.portraitPreset}
                name={featured.name}
                customImageUrl={featured.customPortraitUrl}
                priority
                className="w-full h-full group-hover:scale-[1.03] transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C0E]/92 via-[#0B0C0E]/30 to-transparent pointer-events-none" />
              <div className="absolute inset-x-0 bottom-0 p-6">
                <div className="flex items-center gap-2 text-xs text-[#E5A93C] font-medium mb-1">
                  <span>{featuredRec?.reason ?? '為你個性化推薦'}</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-[#D1D5DB] mb-1.5">
                  <span>{featured.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{featured.title}</span>
                </div>
                <div className="flex items-end justify-between gap-3">
                  <p className="text-2xl font-semibold text-[#F4F5F7] tracking-tight">
                    {featured.name}
                  </p>
                  <div className="flex items-center gap-3 text-xs text-[#D1D5DB] tabular-nums shrink-0">
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-[#E5A93C]" />
                      {formatCompactCount(featuredStats.userCount)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MessageCircle className="w-3.5 h-3.5 text-[#A0A6B1]" />
                      {formatCompactCount(featuredStats.usageCount)}
                    </span>
                  </div>
                </div>
              </div>
            </button>
          </div>
        </section>
      )}

      {/* Top Personalized Recommendation Slot (Hidden in Lite Mode) */}
      {!isLiteMode && secondaryPersonalizedPicks.length > 0 && (
        <section
          aria-label="上方個性化推薦位"
          className="mb-10 pb-10 border-b border-white/[0.07]"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#E5A93C] mb-1">
                <Sparkles className="w-3.5 h-3.5" />
                <span>為你量身打造 · 個性化推薦位</span>
              </div>
              <h2 className="text-xl font-semibold tracking-tight text-[#F4F5F7]">
                你可能最想聊的角色
              </h2>
              <p className="text-xs text-[#8F96A3] mt-1">{personalizationSummaryText}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setRecommendBatch((prev) => prev + 1)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#F4F5F7] bg-[#131519] hover:bg-[#1B1F26] border border-white/12 hover:border-[#E5A93C]/60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#E5A93C]" />
                <span>換一批推薦</span>
              </button>
              <button
                type="button"
                onClick={canPersistPrefs ? onOpenPreferences : onOpenIntro}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#D1D5DB] hover:text-[#F4F5F7] border border-white/10 hover:border-white/25 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#E5A93C]" />
                <span>{canPersistPrefs ? '調整推薦偏好' : '登入客製推薦'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {secondaryPersonalizedPicks.map(({ character: char, reason }) => {
              const stats = getStats(char.id);
              return (
                <article
                  key={char.id}
                  className="group rounded-2xl overflow-hidden bg-[#131519] border border-white/[0.08] hover:border-[#E5A93C]/45 transition-colors flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => onSelectCharacter(char)}
                    className="flex-1 flex flex-col text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C] focus-visible:ring-inset"
                  >
                    <div className="p-4 flex items-start gap-3.5 flex-1">
                      <div className="w-16 aspect-[3/4] rounded-xl overflow-hidden border border-white/10 shrink-0">
                        <CharacterPortrait
                          presetId={char.portraitPreset}
                          name={char.name}
                          customImageUrl={char.customPortraitUrl}
                          className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-[11px] font-medium text-[#E5A93C] truncate">
                          {reason}
                        </p>
                        <h3 className="text-base font-semibold text-[#F4F5F7] truncate">
                          {char.name}
                        </h3>
                        <p className="text-[11px] text-[#8F96A3] truncate">
                          {char.category} · {char.title}
                        </p>
                        <p className="text-xs text-[#A0A6B1] line-clamp-2 leading-relaxed pt-0.5">
                          {char.tagline}
                        </p>
                      </div>
                    </div>

                    <div className="px-4 py-2.5 bg-[#101216] border-t border-white/[0.06] flex items-center justify-between text-[11px] tabular-nums">
                      <span className="inline-flex items-center gap-1.5 text-[#D1D5DB]">
                        <Users className="w-3.5 h-3.5 text-[#E5A93C]" />
                        <span>{formatCompactCount(stats.userCount)} 人使用</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-[#8F96A3]">
                        <MessageCircle className="w-3.5 h-3.5 text-[#8F96A3]" />
                        <span>{formatCompactCount(stats.usageCount)} 次互動</span>
                      </span>
                    </div>
                  </button>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Personalization & Storage Mode Strip (Hidden in Lite Mode) */}
      {!isLiteMode && (
        <section
          aria-label="個人化角色偏好與儲存設定"
          className="mb-8 px-5 py-4 rounded-xl bg-[#131519] border border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
        {canPersistPrefs && explicitPrefsActive && userPreferences ? (
          <>
            <div className="text-xs text-[#A0A6B1] flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-[#E5A93C] font-semibold">
                {storageMode === 'local' ? '本機專屬偏好' : '你的專屬偏好'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#F4F5F7]">
                {PREFERRED_CHAR_GENDER_LABELS[userPreferences.preferredCharGender]}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#F4F5F7]">
                {ROMANCE_ORIENTATION_LABELS[userPreferences.romanceOrientation]}
              </span>
              {userPreferences.favoriteCategories.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{userPreferences.favoriteCategories.join('、')}</span>
                </>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                onClick={onOpenPreferences}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#F4F5F7] border border-white/12 hover:border-[#E5A93C]/60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#E5A93C]" />
                <span>調整偏好</span>
              </button>
              <button
                type="button"
                onClick={onOpenIntro}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#A0A6B1] hover:text-[#F4F5F7] border border-white/10 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <HardDrive className="w-3.5 h-3.5" />
                <span>{storageMode === 'local' ? '本機儲存中' : '儲存與簡介'}</span>
              </button>
            </div>
          </>
        ) : canPersistPrefs ? (
          <>
            <p className="text-xs text-[#A0A6B1]">
              {storageMode === 'local'
                ? '目前為「本機儲存模式」（不上傳 Google 帳號）。立即設定喜歡的角色性別與互動取向，本機即可享有更精準的個性化推薦。'
                : '告訴我們你偏好的角色性別、互動取向（異性戀／同性戀／雙性戀／純劇情）與題材，上方推薦位立即為你精準配對。'}
            </p>
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                onClick={onOpenPreferences}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#E5A93C] text-[#0B0C0E] hover:bg-[#F0BA52] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>設定角色偏好</span>
              </button>
              <button
                type="button"
                onClick={onOpenIntro}
                className="px-3 py-2 text-xs font-medium text-[#A0A6B1] hover:text-[#F4F5F7] border border-white/10 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                儲存設定
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="text-xs text-[#A0A6B1]">
              目前為「不儲存試用模式」，關閉分頁後對話與設定不會保留。可登入 Google 帳號雲端加密同步，或開啟「本機儲存」不上傳帳號。
            </p>
            <button
              type="button"
              onClick={onOpenIntro}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#E5A93C] border border-[#E5A93C]/40 hover:bg-[#E5A93C]/10 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
            >
              <span>登入或開啟本機儲存</span>
            </button>
          </>
        )}
        </section>
      )}

      {/* Free AI Engine Tier Picker Strip (Hidden in Lite Mode) */}
      {!isLiteMode && (
        <section
          aria-label="免費 AI 引擎分級選擇"
          className="mb-8 px-5 py-3.5 rounded-2xl bg-[#131519] border border-[#E5A93C]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#E5A93C]/15 border border-[#E5A93C]/35 flex items-center justify-center shrink-0">
              <Cpu className="w-4 h-4 text-[#E5A93C]" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#F4F5F7] truncate">
                目前 AI 引擎：{freeAiLabel}
              </p>
              <p className="text-[11px] text-[#8F96A3] mt-0.5">
                100% 免費開源 · 零 API 消耗 · 依公開角色扮演評測分為 S / A / B / C 四級，自由挑選最適合你的 AI。
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenAiEngine}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#E5A93C] text-[#0B0C0E] hover:bg-[#F0BA52] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
          >
            <span>挑選 S / A / B / C 級 AI</span>
          </button>
        </section>
      )}

      {/* Filter & Search Toolbar */}
      <section aria-label="角色篩選與探索">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-1 p-1 bg-[#131519] border border-white/[0.07] rounded-xl overflow-x-auto max-w-full">
            {filterTabs.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C] ${
                    active
                      ? 'bg-[#E5A93C] text-[#0B0C0E] font-semibold'
                      : 'text-[#A0A6B1] hover:text-[#F4F5F7]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72 shrink-0">
            <Search
              className="w-4 h-4 text-[#8F96A3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              aria-label={t.searchPlaceholder}
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#131519] border border-white/[0.08] rounded-xl text-[#F4F5F7] placeholder:text-[#6E7582] focus:outline-none focus:border-[#E5A93C]/70 transition-colors"
            />
          </div>
        </div>

        {/* Sub-toolbar: Gender Filter + Live Count */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-7 pb-4 border-b border-white/[0.06]">
          <div className="flex items-center gap-1 p-1 bg-[#131519] border border-white/[0.07] rounded-lg">
            {(
              [
                { id: 'all', label: t.filterAllGenders },
                { id: 'female', label: t.filterFemale },
                { id: 'male', label: t.filterMale },
                { id: 'neutral', label: t.filterNeutral },
              ] as const
            ).map((item) => {
              const active = genderFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setGenderFilter(item.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white/12 text-[#F4F5F7] font-semibold'
                      : 'text-[#8F96A3] hover:text-[#D1D5DB]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 text-xs text-[#8F96A3] tabular-nums">
            <span>
              {t.totalCharsPrefix}
              <strong className="text-[#F4F5F7] font-medium">{characters.length}</strong>
              {t.totalCharsUnit}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {t.matchedPrefix}
              <strong className="text-[#F4F5F7] font-medium">
                {filteredCharacters.length}
              </strong>
            </span>
          </div>
        </div>

        {/* Character Portrait Grid with Per-Character User & Usage Counts */}
        {filteredCharacters.length === 0 ? (
          <div className="py-20 text-center border border-white/[0.07] rounded-2xl bg-[#131519]/50">
            <p className="text-base font-medium text-[#F4F5F7] mb-2">
              找不到符合條件的角色
            </p>
            <p className="text-sm text-[#8F96A3] mb-6">
              試著切換其他分類或性別篩選，或親手創作一位全新角色與大家分享。
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('全部');
                setGenderFilter('all');
                setSearchQuery('');
              }}
              className="px-4 py-2 text-xs font-medium text-[#F4F5F7] border border-white/15 rounded-lg hover:border-white/30 transition-colors cursor-pointer"
            >
              顯示全部角色
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {visibleCharacters.map((char) => {
                const stats = getStats(char.id);
                return (
                  <article
                    key={char.id}
                    className="group relative rounded-2xl overflow-hidden bg-[#131519] border border-white/[0.08] hover:border-white/20 transition-colors flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectCharacter(char)}
                      className="block w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C] focus-visible:ring-inset flex-1 flex flex-col"
                    >
                      <div className="relative aspect-[3/4] w-full overflow-hidden">
                        <CharacterPortrait
                          presetId={char.portraitPreset}
                          name={char.name}
                          customImageUrl={char.customPortraitUrl}
                          className={`w-full h-full ${
                            isLiteMode
                              ? ''
                              : 'group-hover:scale-[1.04] transition-transform duration-500'
                          }`}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C0E] via-[#0B0C0E]/55 to-transparent pointer-events-none" />

                        <div className="absolute inset-x-0 bottom-0 p-5">
                          <div className="flex items-center gap-1.5 text-xs text-[#C6CBD4] mb-1.5">
                            <span className="shrink-0">{char.category}</span>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{char.title}</span>
                            {!isLiteMode && char.isCustom && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#E5A93C] shrink-0">
                                  社群共享
                                </span>
                              </>
                            )}
                          </div>

                          <h2 className="text-xl font-semibold text-[#F4F5F7] tracking-tight mb-1.5">
                            {char.name}
                          </h2>

                          <p className="text-xs text-[#A0A6B1] leading-relaxed line-clamp-2">
                            {char.tagline}
                          </p>
                        </div>
                      </div>

                      {/* Bottom Usage Metrics Strip under every character (Full Mode with permission) */}
                      {!isLiteMode && (
                        <div className="px-4 py-2.5 bg-[#101216] border-t border-white/[0.06] flex items-center justify-between text-xs tabular-nums w-full">
                          <span className="inline-flex items-center gap-1.5 text-[#D1D5DB]">
                            <Users className="w-3.5 h-3.5 text-[#E5A93C] shrink-0" />
                            <span>{formatCompactCount(stats.userCount)} 人使用</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-[#8F96A3]">
                            <MessageCircle className="w-3.5 h-3.5 text-[#8F96A3] shrink-0" />
                            <span>{formatCompactCount(stats.usageCount)} 次互動</span>
                          </span>
                        </div>
                      )}
                    </button>
                  </article>
                );
              })}
            </div>

            {remainingCount > 0 && (
              <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + effectivePageSize)}
                  className="px-6 py-3 text-xs font-semibold bg-[#131519] hover:bg-[#1B1F26] text-[#F4F5F7] border border-white/15 hover:border-[#E5A93C]/60 rounded-xl transition-colors cursor-pointer tabular-nums"
                >
                  {t.loadMorePrefix}
                  {remainingCount}
                  {t.loadMoreSuffix}
                </button>
                {!isLiteMode && (
                  <button
                    type="button"
                    onClick={() => setVisibleCount(filteredCharacters.length)}
                    className="px-4 py-3 text-xs font-medium text-[#8F96A3] hover:text-[#F4F5F7] transition-colors cursor-pointer"
                  >
                    {t.showAllPrefix}
                    {filteredCharacters.length}
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </section>

      {/* Normal-App Editorial Platform Introduction Section (Hidden in Lite Mode) */}
      {!isLiteMode && (
        <section
          aria-label="關於 Lumina Tales 平台簡介"
          className="mt-16 pt-12 border-t border-white/[0.07]"
        >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-medium text-[#E5A93C] mb-1.5">
              {t.aboutBadge}
            </p>
            <h2 className="text-2xl font-semibold tracking-tight text-[#F4F5F7]">
              {t.aboutTitle}
            </h2>
            <p className="text-sm text-[#8F96A3] mt-1.5 max-w-2xl leading-relaxed">
              {t.aboutSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenIntro}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-[#F4F5F7] bg-[#131519] hover:bg-[#1B1F26] border border-white/12 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
          >
            <HardDrive className="w-3.5 h-3.5 text-[#E5A93C]" />
            <span>{t.aboutAction}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="p-5 rounded-2xl bg-[#131519] border border-white/[0.07]">
            <Users className="w-5 h-5 text-[#E5A93C] mb-3" />
            <h3 className="text-sm font-semibold text-[#F4F5F7] mb-1.5">
              {characters.length}+ 原創角色庫
            </h3>
            <p className="text-xs text-[#8F96A3] leading-relaxed">
              涵蓋浪漫戀愛、都市校園、古風仙俠、奇幻冒險、科幻未來、懸疑推理、歷史人文與日常療癒八大世界觀，每位角色皆有獨立性格與開場劇情。
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-[#131519] border border-white/[0.07]">
            <Sparkles className="w-5 h-5 text-[#E5A93C] mb-3" />
            <h3 className="text-sm font-semibold text-[#F4F5F7] mb-1.5">
              圖片與風格 AI 創作工坊
            </h3>
            <p className="text-xs text-[#8F96A3] leading-relaxed">
              上傳本地圖片或寫下自我介紹與風格構想，由 AI 一鍵生成專屬角色人設、背景故事與開場白，並可直接套用本地立繪公開共享或私人收藏。
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-[#131519] border border-white/[0.07]">
            <ShieldCheck className="w-5 h-5 text-[#E5A93C] mb-3" />
            <h3 className="text-sm font-semibold text-[#F4F5F7] mb-1.5">
              零知識端對端加密
            </h3>
            <p className="text-xs text-[#8F96A3] leading-relaxed">
              登入雲端同步時，每則聊天訊息皆於你的裝置先以 AES-256-GCM 加密再上傳，僅你持有的私人加密口令可解密內容。
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-[#131519] border border-white/[0.07]">
            <BookOpen className="w-5 h-5 text-[#E5A93C] mb-3" />
            <h3 className="text-sm font-semibold text-[#F4F5F7] mb-1.5">
              本機儲存自由切換
            </h3>
            <p className="text-xs text-[#8F96A3] leading-relaxed">
              不想登入或不想上傳至 Google 帳號？隨時開啟「僅儲存於本機裝置」開關，所有對話紀錄、偏好與角色只保存在這台裝置中。
            </p>
          </div>
        </div>

        {/* Standard App Legal, Terms & Privacy Policy Entry Slot directly below Platform Introduction */}
        <div
          aria-label="法律聲明與隱私權政策入口"
          className="mt-6 p-5 sm:p-6 rounded-2xl bg-[#131519] border border-white/[0.09] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#E5A93C]/12 border border-[#E5A93C]/25 flex items-center justify-center shrink-0 mt-0.5">
              <Scale className="w-5 h-5 text-[#E5A93C]" />
            </div>
            <div className="min-w-0 space-y-1">
              <h3 className="text-sm sm:text-base font-semibold text-[#F4F5F7]">
                法律聲明、使用條款與隱私權政策
              </h3>
              <p className="text-xs text-[#8F96A3] leading-relaxed">
                隱私權政策 · 雲端／本地 AI 資料流說明 · 全年齡內容與智慧財產權規範 · AI 虛構生成免責與開源授權聲明
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 self-start lg:self-auto">
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#D1D5DB] hover:text-[#F4F5F7] bg-[#0B0C0E] hover:bg-[#1B1F26] border border-white/10 hover:border-white/25 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#E5A93C]" />
              <span>隱私權政策</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#D1D5DB] hover:text-[#F4F5F7] bg-[#0B0C0E] hover:bg-[#1B1F26] border border-white/10 hover:border-white/25 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-[#E5A93C]" />
              <span>使用條款與免責</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('ai_legal')}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#E5A93C] text-[#0B0C0E] hover:bg-[#F0BA52] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>開啟法律與隱私中心</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        </section>
      )}
    </main>
  );
}
