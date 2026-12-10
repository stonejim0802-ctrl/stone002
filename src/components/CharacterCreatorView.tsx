import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Globe,
  HardDrive,
  ImagePlus,
  Loader2,
  Lock,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  CHARACTER_CATEGORIES,
  CHARACTER_GENDERS,
  CHARACTER_GENDER_LABELS,
  validateCharacterForm,
  type CharacterFormInput,
  type CharacterProfile,
} from '../types/character';
import { PORTRAIT_PRESETS } from '../data/presetCharacters';
import type { StorageMode } from '../lib/localStorageService';
import { processLocalPortraitFile } from '../lib/imageUtils';
import { checkCharacterCompliance } from '../lib/contentSafety';
import {
  generateFreeCharacterProfile,
  type FreeAiConfig,
  type FreeAiProgress,
} from '../lib/freeAiEngine';
import { CharacterPortrait } from './CharacterPortrait';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';

interface CharacterCreatorViewProps {
  editingCharacter: CharacterProfile | null;
  storageMode: StorageMode;
  freeAiConfig: FreeAiConfig;
  freeAiProgress: FreeAiProgress;
  onFreeAiProgress: (p: FreeAiProgress) => void;
  onOpenAiEngine: () => void;
  onSave: (input: CharacterFormInput, existingId?: string) => Promise<void>;
  onCancel: () => void;
  onOpenIntro: () => void;
}

const DEFAULT_FORM: CharacterFormInput = {
  name: '',
  title: '',
  category: '浪漫戀愛',
  gender: 'female',
  tagline: '',
  personality: '',
  backstory: '',
  greeting: '',
  speakingStyle: '',
  portraitPreset: 'shenmo_ceo',
  customPortraitUrl: '',
  visibility: 'public',
};

const STYLE_STARTER_TAGS = [
  '雨夜溫柔系',
  '賽博霓虹',
  '古風水墨仙俠',
  '高冷傲嬌學長',
  '治癒系日常',
  '懸疑神祕偵探',
  '奇幻星辰魔法',
  '陽光直球青梅',
] as const;

export function CharacterCreatorView({
  editingCharacter,
  storageMode,
  freeAiConfig,
  freeAiProgress,
  onFreeAiProgress,
  onOpenAiEngine,
  onSave,
  onCancel,
  onOpenIntro,
}: CharacterCreatorViewProps) {
  const { user, signInWithGoogle } = useAuth();
  const { language, t } = useLanguage();
  const isLocalOnly = storageMode === 'local';

  const [form, setForm] = useState<CharacterFormInput>(() =>
    editingCharacter
      ? {
          name: editingCharacter.name,
          title: editingCharacter.title,
          category: editingCharacter.category,
          gender: editingCharacter.gender ?? 'female',
          tagline: editingCharacter.tagline,
          personality: editingCharacter.personality,
          backstory: editingCharacter.backstory,
          greeting: editingCharacter.greeting,
          speakingStyle: editingCharacter.speakingStyle,
          portraitPreset: editingCharacter.portraitPreset,
          customPortraitUrl: editingCharacter.customPortraitUrl ?? '',
          visibility: isLocalOnly ? 'private' : (editingCharacter.visibility ?? 'public'),
        }
      : {
          ...DEFAULT_FORM,
          visibility: isLocalOnly ? 'private' : 'public',
        }
  );

  // Local image & AI Style Creator state
  const [portraitTab, setPortraitTab] = useState<'local' | 'preset'>(
    editingCharacter?.customPortraitUrl ? 'local' : 'preset'
  );
  const [aiIntroPrompt, setAiIntroPrompt] = useState('');
  const [selectedStyleTag, setSelectedStyleTag] = useState<string>('');
  const [uploadedBase64, setUploadedBase64] = useState<string>('');
  const [uploadingImg, setUploadingImg] = useState(false);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function updateField<K extends keyof CharacterFormInput>(
    key: K,
    value: CharacterFormInput[K]
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (error) setError(null);
  }

  async function handleLocalImageChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingImg(true);
    setAiError(null);
    setError(null);
    try {
      const processed = await processLocalPortraitFile(file);
      setUploadedBase64(processed.base64);
      setPortraitTab('local');
      setForm((prev) => ({
        ...prev,
        customPortraitUrl: processed.dataUrl,
      }));
      setAiNotice('已載入本地圖片作為角色立繪，你可以直接點擊「AI 一鍵創作角色」分析圖片風格！');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : '圖片載入失敗，請換一張圖片再試。');
    } finally {
      setUploadingImg(false);
    }
  }

  function handleClearLocalImage() {
    setUploadedBase64('');
    setForm((prev) => ({ ...prev, customPortraitUrl: '' }));
    setPortraitTab('preset');
    setAiNotice(null);
  }

  async function handleAiGenerate() {
    const trimmedPrompt = aiIntroPrompt.trim();
    const hasLocalImg = Boolean(uploadedBase64 || form.customPortraitUrl?.trim());

    if (!trimmedPrompt && !selectedStyleTag && !hasLocalImg) {
      setAiError('請先上傳一張本地圖片，或輸入自我介紹／點選風格關鍵詞再交由 AI 創作。');
      return;
    }

    setAiGenerating(true);
    setAiError(null);
    setAiNotice(null);
    try {
      const authToken =
        freeAiConfig.provider === 'owner_gemini' && user
          ? await user.getIdToken()
          : null;
      const effectiveBase64 =
        uploadedBase64 ||
        (form.customPortraitUrl?.startsWith('data:image/')
          ? form.customPortraitUrl.split(',')[1] ?? ''
          : '');
      const generated = await generateFreeCharacterProfile({
        config: freeAiConfig,
        prompt: trimmedPrompt,
        styleTag: selectedStyleTag,
        preferredCategory: form.category,
        preferredGender: form.gender,
        hasLocalImage: hasLocalImg,
        imageBase64: effectiveBase64 || undefined,
        imageMimeType: effectiveBase64 ? 'image/jpeg' : undefined,
        language,
        authToken,
        onProgress: onFreeAiProgress,
      });

      setForm((prev) => ({
        ...prev,
        name: generated.name,
        title: generated.title,
        category: CHARACTER_CATEGORIES.includes(generated.category)
          ? generated.category
          : prev.category,
        gender: CHARACTER_GENDERS.includes(generated.gender)
          ? generated.gender
          : prev.gender,
        tagline: generated.tagline,
        personality: generated.personality,
        speakingStyle: generated.speakingStyle,
        backstory: generated.backstory,
        greeting: generated.greeting,
        portraitPreset: generated.portraitPreset || prev.portraitPreset,
      }));
      setAiNotice(
        freeAiConfig.provider === 'owner_gemini'
          ? `專屬 Gemini API 已完成角色「${generated.name}」的完整人設與開場白！你可以在下方自由微調，或直接儲存開始對話。`
          : `免費本機 AI 已完成角色「${generated.name}」的完整人設與開場白（零 API 消耗）！你可以在下方自由微調，或直接儲存開始對話。`
      );
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'AI 生成角色失敗，請檢查 AI 引擎設定後再試。'
      );
    } finally {
      setAiGenerating(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const effectiveInput: CharacterFormInput = {
      ...form,
      visibility: isLocalOnly ? 'private' : form.visibility,
    };

    const validationErr = validateCharacterForm(effectiveInput);
    if (validationErr) {
      setError(validationErr);
      return;
    }

    const complianceErr = checkCharacterCompliance(effectiveInput);
    if (complianceErr) {
      setError(complianceErr);
      return;
    }

    if (!isLocalOnly && !user) {
      await signInWithGoogle();
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onSave(effectiveInput, editingCharacter?.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : '儲存角色失敗，請確認所有欄位後再試一次。'
      );
    } finally {
      setSubmitting(false);
    }
  }

  const hasCustomImage = Boolean(form.customPortraitUrl);

  return (
    <main className="max-w-[1280px] mx-auto px-5 sm:px-8 py-10">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => void handleLocalImageChange(e)}
        className="hidden"
      />

      <div className="pb-6 mb-8 border-b border-white/[0.07] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#F4F5F7]">
            {editingCharacter
              ? `${t.creatorTitleEdit}${editingCharacter.name}`
              : t.creatorTitleNew}
          </h1>
          <p className="text-sm text-[#8F96A3] mt-1.5">{t.creatorSubtitle}</p>
        </div>

        {isLocalOnly && (
          <button
            type="button"
            onClick={onOpenIntro}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#E5A93C] border border-[#E5A93C]/35 hover:bg-[#E5A93C]/10 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
          >
            <HardDrive className="w-3.5 h-3.5" />
            <span>本機儲存模式（不上傳 Google 帳號）</span>
          </button>
        )}
      </div>

      {/* AI Style & Local Image Character Generator Studio */}
      <section
        aria-label="AI 風格創作助手"
        className="mb-8 bg-[#131519] border border-[#E5A93C]/25 rounded-2xl p-6 sm:p-7"
      >
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E5A93C] mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t.aiStudioBadge}</span>
            </div>
            <h2 className="text-lg font-semibold text-[#F4F5F7]">{t.aiStudioTitle}</h2>
            <p className="text-xs text-[#8F96A3] mt-1 leading-relaxed">
              {t.aiStudioDesc}
            </p>
          </div>

          <button
            type="button"
            disabled={aiGenerating || uploadingImg}
            onClick={() => void handleAiGenerate()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#E5A93C] text-[#0B0C0E] rounded-xl hover:bg-[#F0BA52] disabled:opacity-55 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {aiGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t.aiGeneratingBtn}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>{t.aiGenerateBtn}</span>
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Local Image Drop / Upload Box */}
          <div className="lg:col-span-4">
            <span className="block text-xs font-medium text-[#D1D5DB] mb-2">
              {t.aiUploadLabel}
            </span>
            {hasCustomImage ? (
              <div className="relative rounded-xl overflow-hidden border border-[#E5A93C]/50 bg-[#0B0C0E] p-3 flex items-center gap-3.5">
                <img
                  src={form.customPortraitUrl}
                  alt="已上傳的本地角色圖片"
                  className="w-16 h-20 rounded-lg object-cover object-top border border-white/10 shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="text-xs font-medium text-[#F4F5F7]">
                    已套用本地立繪圖片
                  </p>
                  <p className="text-[11px] text-[#8F96A3] leading-relaxed">
                    AI 會分析這張圖片的氣質與風格，並直接設為角色立繪。
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-2.5 py-1 text-[11px] font-medium text-[#F4F5F7] bg-white/[0.06] hover:bg-white/[0.12] rounded-md transition-colors cursor-pointer"
                    >
                      更換圖片
                    </button>
                    <button
                      type="button"
                      onClick={handleClearLocalImage}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-[#8F96A3] hover:text-rose-300 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>移除</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={uploadingImg}
                onClick={() => fileInputRef.current?.click()}
                className="w-full h-[116px] rounded-xl border border-dashed border-white/20 hover:border-[#E5A93C]/70 bg-[#0B0C0E] hover:bg-[#101218] transition-colors flex flex-col items-center justify-center gap-2 px-4 text-center cursor-pointer"
              >
                {uploadingImg ? (
                  <Loader2 className="w-5 h-5 text-[#E5A93C] animate-spin" />
                ) : (
                  <ImagePlus className="w-5 h-5 text-[#E5A93C]" />
                )}
                <span className="text-xs font-medium text-[#F4F5F7]">
                  {uploadingImg ? '正在處理本地圖片...' : '點選上傳本地圖片'}
                </span>
                <span className="text-[11px] text-[#6E7582]">{t.aiUploadHint}</span>
              </button>
            )}
          </div>

          {/* Self-Introduction / Style Prompt + Style Starter Chips */}
          <div className="lg:col-span-8 space-y-3">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="ai-style-prompt"
                  className="text-xs font-medium text-[#D1D5DB]"
                >
                  {t.aiPromptLabel}
                </label>
                <span className="text-xs text-[#6E7582] tabular-nums">
                  {aiIntroPrompt.length}/800
                </span>
              </div>
              <textarea
                id="ai-style-prompt"
                rows={3}
                maxLength={800}
                value={aiIntroPrompt}
                onChange={(e) => {
                  setAiIntroPrompt(e.target.value);
                  if (aiError) setAiError(null);
                }}
                placeholder={t.aiPromptPlaceholder}
                className="w-full px-3.5 py-2.5 text-sm bg-[#0B0C0E] border border-white/10 rounded-xl text-[#F4F5F7] placeholder:text-[#5B6270] focus:outline-none focus:border-[#E5A93C]/70 resize-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-[#6E7582] mr-1">快速風格靈感：</span>
              {STYLE_STARTER_TAGS.map((tag) => {
                const active = selectedStyleTag === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() =>
                      setSelectedStyleTag((prev) => (prev === tag ? '' : tag))
                    }
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#E5A93C] text-[#0B0C0E] font-semibold'
                        : 'bg-[#0B0C0E] text-[#A0A6B1] border border-white/10 hover:text-[#F4F5F7]'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {aiGenerating && freeAiProgress.state === 'loading' && (
          <div className="mt-4 p-3.5 rounded-xl bg-[#0B0C0E] border border-[#E5A93C]/35 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#F4D38B] truncate pr-2">{freeAiProgress.text}</span>
              <span className="text-[#E5A93C] font-semibold tabular-nums shrink-0">
                {freeAiProgress.progress}%
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
              <div
                className="h-full bg-[#E5A93C] transition-all duration-300"
                style={{ width: `${Math.max(4, freeAiProgress.progress)}%` }}
              />
            </div>
          </div>
        )}

        {aiNotice && (
          <div className="mt-4 px-4 py-2.5 rounded-xl bg-[#E5A93C]/10 border border-[#E5A93C]/30 text-xs text-[#F4D38B]">
            {aiNotice}
          </div>
        )}

        {aiError && (
          <div
            role="alert"
            className="mt-4 px-4 py-2.5 rounded-xl bg-rose-950/50 border border-rose-500/30 text-xs text-rose-200 flex flex-wrap items-center justify-between gap-2"
          >
            <span>{aiError}</span>
            <button
              type="button"
              onClick={onOpenAiEngine}
              className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[#F4F5F7] font-medium cursor-pointer shrink-0"
            >
              切換免費 AI 引擎
            </button>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Form Column */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-[#131519] border border-white/[0.08] rounded-2xl p-6 sm:p-8 space-y-6"
        >
          {/* Visibility / Sharing Setting */}
          {isLocalOnly ? (
            <div className="p-4 rounded-xl bg-[#0B0C0E] border border-[#E5A93C]/30 flex items-start gap-3">
              <HardDrive className="w-4 h-4 text-[#E5A93C] mt-0.5 shrink-0" />
              <div className="text-xs leading-relaxed">
                <p className="font-semibold text-[#F4F5F7]">
                  目前為本機儲存模式 · 角色與本地圖片僅保留在此裝置
                </p>
                <p className="text-[#8F96A3] mt-1">
                  此角色將直接保存於瀏覽器本機空間，絕不上傳至 Google 帳號或公開社群列表。如需公開分享，可於「平台簡介與儲存開關」切換回雲端模式。
                </p>
              </div>
            </div>
          ) : (
            <div>
              <span className="block text-xs font-medium text-[#D1D5DB] mb-2">
                角色共享權限
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => updateField('visibility', 'public')}
                  className={`flex items-start gap-3 p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                    form.visibility === 'public'
                      ? 'bg-[#E5A93C]/12 border-[#E5A93C] text-[#F4F5F7]'
                      : 'bg-[#0B0C0E] border-white/10 text-[#A0A6B1] hover:border-white/25'
                  }`}
                >
                  <Globe
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      form.visibility === 'public' ? 'text-[#E5A93C]' : 'text-[#8F96A3]'
                    }`}
                  />
                  <div>
                    <p className="text-xs font-semibold text-[#F4F5F7]">
                      公開共享（預設）
                    </p>
                    <p className="text-[11px] text-[#8F96A3] mt-0.5 leading-relaxed">
                      所有使用者都能在「探索角色」發現並與此角色互動對話。
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => updateField('visibility', 'private')}
                  className={`flex items-start gap-3 p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                    form.visibility === 'private'
                      ? 'bg-[#E5A93C]/12 border-[#E5A93C] text-[#F4F5F7]'
                      : 'bg-[#0B0C0E] border-white/10 text-[#A0A6B1] hover:border-white/25'
                  }`}
                >
                  <Lock
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      form.visibility === 'private' ? 'text-[#E5A93C]' : 'text-[#8F96A3]'
                    }`}
                  />
                  <div>
                    <p className="text-xs font-semibold text-[#F4F5F7]">
                      私人擁有
                    </p>
                    <p className="text-[11px] text-[#8F96A3] mt-0.5 leading-relaxed">
                      僅限你本人登入後於「我的創作」查看與使用，不對外公開。
                    </p>
                  </div>
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="char-name"
                  className="text-xs font-medium text-[#D1D5DB]"
                >
                  角色名稱
                </label>
                <span className="text-xs text-[#6E7582] tabular-nums">
                  {form.name.length}/{BLUEPRINT_LIMITS.CHAR_NAME_MAX}
                </span>
              </div>
              <input
                id="char-name"
                type="text"
                maxLength={BLUEPRINT_LIMITS.CHAR_NAME_MAX}
                value={form.name}
                onChange={(e) => updateField('name', e.target.value)}
                placeholder="例如：白羽、艾倫"
                className="w-full px-3.5 py-2.5 text-sm bg-[#0B0C0E] border border-white/10 rounded-xl text-[#F4F5F7] placeholder:text-[#5B6270] focus:outline-none focus:border-[#E5A93C]/70"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="char-title"
                  className="text-xs font-medium text-[#D1D5DB]"
                >
                  身份或頭銜
                </label>
                <span className="text-xs text-[#6E7582] tabular-nums">
                  {form.title.length}/{BLUEPRINT_LIMITS.CHAR_TITLE_MAX}
                </span>
              </div>
              <input
                id="char-title"
                type="text"
                maxLength={BLUEPRINT_LIMITS.CHAR_TITLE_MAX}
                value={form.title}
                onChange={(e) => updateField('title', e.target.value)}
                placeholder="例如：浮空圖書館管理員"
                className="w-full px-3.5 py-2.5 text-sm bg-[#0B0C0E] border border-white/10 rounded-xl text-[#F4F5F7] placeholder:text-[#5B6270] focus:outline-none focus:border-[#E5A93C]/70"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-5">
            <div className="sm:col-span-12">
              <span className="block text-xs font-medium text-[#D1D5DB] mb-2">
                角色性別
              </span>
              <div className="flex flex-wrap gap-2">
                {CHARACTER_GENDERS.map((g) => {
                  const active = form.gender === g;
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => updateField('gender', g)}
                      className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#E5A93C] text-[#0B0C0E] font-semibold'
                          : 'bg-[#0B0C0E] text-[#A0A6B1] border border-white/10 hover:text-[#F4F5F7]'
                      }`}
                    >
                      {CHARACTER_GENDER_LABELS[g]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sm:col-span-12">
              <span className="block text-xs font-medium text-[#D1D5DB] mb-2">
                世界觀分類
              </span>
              <div className="flex flex-wrap gap-2">
                {CHARACTER_CATEGORIES.map((cat) => {
                  const active = form.category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => updateField('category', cat)}
                      className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#E5A93C] text-[#0B0C0E] font-semibold'
                          : 'bg-[#0B0C0E] text-[#A0A6B1] border border-white/10 hover:text-[#F4F5F7]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="char-tagline"
                className="text-xs font-medium text-[#D1D5DB]"
              >
                一句話簡介
              </label>
              <span className="text-xs text-[#6E7582] tabular-nums">
                {form.tagline.length}/{BLUEPRINT_LIMITS.CHAR_TAGLINE_MAX}
              </span>
            </div>
            <input
              id="char-tagline"
              type="text"
              maxLength={BLUEPRINT_LIMITS.CHAR_TAGLINE_MAX}
              value={form.tagline}
              onChange={(e) => updateField('tagline', e.target.value)}
              placeholder="顯示在角色探索卡片上的精簡介紹"
              className="w-full px-3.5 py-2.5 text-sm bg-[#0B0C0E] border border-white/10 rounded-xl text-[#F4F5F7] placeholder:text-[#5B6270] focus:outline-none focus:border-[#E5A93C]/70"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="char-personality"
                  className="text-xs font-medium text-[#D1D5DB]"
                >
                  性格特質
                </label>
                <span className="text-xs text-[#6E7582] tabular-nums">
                  {form.personality.length}/{BLUEPRINT_LIMITS.CHAR_PERSONALITY_MAX}
                </span>
              </div>
              <textarea
                id="char-personality"
                rows={3}
                maxLength={BLUEPRINT_LIMITS.CHAR_PERSONALITY_MAX}
                value={form.personality}
                onChange={(e) => updateField('personality', e.target.value)}
                placeholder="例如：細心體貼、好奇心旺盛，遇事冷靜又帶有冷幽默"
                className="w-full px-3.5 py-2.5 text-sm bg-[#0B0C0E] border border-white/10 rounded-xl text-[#F4F5F7] placeholder:text-[#5B6270] focus:outline-none focus:border-[#E5A93C]/70 resize-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="char-style"
                  className="text-xs font-medium text-[#D1D5DB]"
                >
                  說話風格
                </label>
                <span className="text-xs text-[#6E7582] tabular-nums">
                  {form.speakingStyle.length}/{BLUEPRINT_LIMITS.CHAR_STYLE_MAX}
                </span>
              </div>
              <textarea
                id="char-style"
                rows={3}
                maxLength={BLUEPRINT_LIMITS.CHAR_STYLE_MAX}
                value={form.speakingStyle}
                onChange={(e) => updateField('speakingStyle', e.target.value)}
                placeholder="例如：語氣溫和簡潔，偶爾喜歡引用古老諺語"
                className="w-full px-3.5 py-2.5 text-sm bg-[#0B0C0E] border border-white/10 rounded-xl text-[#F4F5F7] placeholder:text-[#5B6270] focus:outline-none focus:border-[#E5A93C]/70 resize-none"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="char-backstory"
                className="text-xs font-medium text-[#D1D5DB]"
              >
                背景故事與世界觀
              </label>
              <span className="text-xs text-[#6E7582] tabular-nums">
                {form.backstory.length}/{BLUEPRINT_LIMITS.CHAR_BACKSTORY_MAX}
              </span>
            </div>
            <textarea
              id="char-backstory"
              rows={4}
              maxLength={BLUEPRINT_LIMITS.CHAR_BACKSTORY_MAX}
              value={form.backstory}
              onChange={(e) => updateField('backstory', e.target.value)}
              placeholder="描述角色所處的時代、場景、目標以及與對話者相遇的契機"
              className="w-full px-3.5 py-2.5 text-sm bg-[#0B0C0E] border border-white/10 rounded-xl text-[#F4F5F7] placeholder:text-[#5B6270] focus:outline-none focus:border-[#E5A93C]/70"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="char-greeting"
                className="text-xs font-medium text-[#D1D5DB]"
              >
                角色開場白（可用 *動作描寫* 增添臨場感）
              </label>
              <span className="text-xs text-[#6E7582] tabular-nums">
                {form.greeting.length}/{BLUEPRINT_LIMITS.CHAR_GREETING_MAX}
              </span>
            </div>
            <textarea
              id="char-greeting"
              rows={3}
              maxLength={BLUEPRINT_LIMITS.CHAR_GREETING_MAX}
              value={form.greeting}
              onChange={(e) => updateField('greeting', e.target.value)}
              placeholder="例如：*推開半掩的木門，微風吹動書頁*「你終於來了，我正想把這張地圖交給你。」"
              className="w-full px-3.5 py-2.5 text-sm bg-[#0B0C0E] border border-white/10 rounded-xl text-[#F4F5F7] placeholder:text-[#5B6270] focus:outline-none focus:border-[#E5A93C]/70"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-950/50 border border-rose-500/30 text-xs text-rose-200"
            >
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-white/[0.07]">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2.5 text-xs font-medium text-[#A0A6B1] hover:text-[#F4F5F7] border border-white/10 rounded-lg transition-colors cursor-pointer"
            >
              取消
            </button>
            {!isLocalOnly && !user && (
              <button
                type="button"
                onClick={onOpenIntro}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-[#F4F5F7] border border-white/15 hover:border-[#E5A93C]/60 rounded-lg transition-colors cursor-pointer"
              >
                <HardDrive className="w-3.5 h-3.5 text-[#E5A93C]" />
                <span>改存本機</span>
              </button>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 text-xs font-semibold bg-[#E5A93C] text-[#0B0C0E] rounded-lg hover:bg-[#F0BA52] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {submitting
                ? '儲存中...'
                : isLocalOnly
                  ? editingCharacter
                    ? '更新本機角色'
                    : '儲存至本機並開始對話'
                  : !user
                    ? '登入並儲存角色'
                    : editingCharacter
                      ? '更新角色設定'
                      : form.visibility === 'public'
                        ? '公開發布並開始對話'
                        : '儲存私人角色並對話'}
            </button>
          </div>
        </form>

        {/* Portrait Picker (Local Image + Presets) & Live Preview Column */}
        <aside className="lg:col-span-5 space-y-6">
          <div className="bg-[#131519] border border-white/[0.08] rounded-2xl p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="text-sm font-semibold text-[#F4F5F7]">
                角色立繪風格
              </h2>
              <div className="inline-flex items-center p-0.5 rounded-lg bg-[#0B0C0E] border border-white/10">
                <button
                  type="button"
                  onClick={() => setPortraitTab('local')}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                    portraitTab === 'local'
                      ? 'bg-[#E5A93C] text-[#0B0C0E] font-semibold'
                      : 'text-[#8F96A3] hover:text-[#F4F5F7]'
                  }`}
                >
                  {t.portraitModeLocal}
                </button>
                <button
                  type="button"
                  onClick={() => setPortraitTab('preset')}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                    portraitTab === 'preset'
                      ? 'bg-[#E5A93C] text-[#0B0C0E] font-semibold'
                      : 'text-[#8F96A3] hover:text-[#F4F5F7]'
                  }`}
                >
                  {t.portraitModePreset}
                </button>
              </div>
            </div>

            {portraitTab === 'local' ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#0B0C0E] border border-white/[0.08] text-center space-y-3">
                  {hasCustomImage ? (
                    <div className="flex flex-col items-center gap-3">
                      <img
                        src={form.customPortraitUrl}
                        alt="本地立繪預覽"
                        className="w-36 aspect-[3/4] rounded-xl object-cover object-top border border-[#E5A93C]/50"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1A1D24] hover:bg-[#242833] text-[#F4F5F7] border border-white/10 rounded-lg transition-colors cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5 text-[#E5A93C]" />
                          <span>更換本地圖片</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleClearLocalImage}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs text-[#A0A6B1] hover:text-rose-300 border border-white/10 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>清除</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={uploadingImg}
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full py-8 flex flex-col items-center justify-center gap-2 cursor-pointer"
                    >
                      <ImagePlus className="w-6 h-6 text-[#E5A93C]" />
                      <span className="text-xs font-semibold text-[#F4F5F7]">
                        選擇裝置上的本地圖片
                      </span>
                      <span className="text-[11px] text-[#8F96A3] max-w-xs leading-relaxed">
                        JPG、PNG 或 WebP 圖片將自動裁切為 3:4 電影感角色卡片比例。
                      </span>
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-[#8F96A3] leading-relaxed">
                  {isLocalOnly
                    ? '本機模式保障：你上傳的圖片只會儲存在這台裝置中，絕不上傳 Google 帳號。'
                    : '提示：如需完全不上傳任何資料至雲端，可隨時開啟「僅儲存於本機裝置」開關。'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
                {PORTRAIT_PRESETS.map((preset) => {
                  const selected = !hasCustomImage && form.portraitPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setForm((prev) => ({
                          ...prev,
                          portraitPreset: preset.id,
                          customPortraitUrl: '',
                        }));
                        setUploadedBase64('');
                      }}
                      className={`relative aspect-[3/4] rounded-xl overflow-hidden border-2 transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#E5A93C]'
                          : 'border-white/[0.08] hover:border-white/25'
                      }`}
                    >
                      <CharacterPortrait
                        presetId={preset.id}
                        name={form.name || preset.monogram}
                        className="w-full h-full"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-2 py-1.5">
                        <span className="block text-[11px] text-[#F4F5F7] truncate text-left">
                          {preset.label}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Live Card Preview */}
          <div className="bg-[#131519] border border-white/[0.08] rounded-2xl p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-medium text-[#8F96A3]">
                探索卡片即時預覽
              </h2>
              <span className="text-xs text-[#E5A93C]">
                {isLocalOnly
                  ? '本機收藏'
                  : form.visibility === 'public'
                    ? '公開共享'
                    : '私人擁有'}
              </span>
            </div>
            <div className="relative aspect-[3/4] max-w-[280px] mx-auto rounded-2xl overflow-hidden border border-white/10">
              <CharacterPortrait
                presetId={form.portraitPreset}
                name={form.name || '未命名角色'}
                customImageUrl={form.customPortraitUrl}
                className="w-full h-full"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C0E] via-[#0B0C0E]/55 to-transparent pointer-events-none" />
              <div className="absolute inset-x-0 bottom-0 p-5">
                <div className="flex items-center gap-1.5 text-xs text-[#C6CBD4] mb-1">
                  <span>{form.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{form.title || '角色身份'}</span>
                </div>
                <p className="text-xl font-semibold text-[#F4F5F7] mb-1">
                  {form.name || '未命名角色'}
                </p>
                <p className="text-xs text-[#A0A6B1] line-clamp-2">
                  {form.tagline || '填寫一句話簡介後將顯示於此處。'}
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
