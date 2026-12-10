import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  CHARACTER_CATEGORIES,
  DEFAULT_USER_PREFERENCES,
  PERSONALITY_TRAITS,
  type CharacterCategory,
  type PersonalityTrait,
  type PreferredCharGender,
  type RomanceOrientation,
  type UserGender,
  type UserPreferences,
} from '../types/character';

interface OnboardingPreferencesModalProps {
  open: boolean;
  isFirstTime: boolean;
  initialPreferences: UserPreferences | null;
  fallbackName: string;
  onSave: (prefs: UserPreferences) => Promise<void>;
  onSkip: () => Promise<void>;
  onClose: () => void;
}

const USER_GENDER_OPTIONS: ReadonlyArray<{
  value: UserGender;
  label: string;
  desc: string;
}> = [
  { value: 'female', label: '女性', desc: '以女性視角與稱呼體驗故事互動' },
  { value: 'male', label: '男性', desc: '以男性視角與稱呼體驗故事互動' },
  { value: 'nonbinary', label: '非二元／多元性別', desc: '使用自在中性且尊重的互動語氣' },
  { value: 'unspecified', label: '暫不透露', desc: '保持自然中性稱呼，隨時可更改' },
];

const PREFERRED_GENDER_OPTIONS: ReadonlyArray<{
  value: PreferredCharGender;
  label: string;
  desc: string;
}> = [
  { value: 'female', label: '女性角色', desc: '優先推薦學姊、古風仙子、花藝師等百位女角' },
  { value: 'male', label: '男性角色', desc: '優先推薦總裁、清冷劍仙、甜點師等百位男角' },
  { value: 'all', label: '男女皆可', desc: '自由探索全館超過 210 位不同性別原創角色' },
  { value: 'neutral', label: '中性／多元角色', desc: '優先呈現跨越性別框架的獨特氣質角色' },
];

const ORIENTATION_OPTIONS: ReadonlyArray<{
  value: RomanceOrientation;
  label: string;
  desc: string;
}> = [
  {
    value: 'hetero',
    label: '異性戀情節（BG）',
    desc: '偏好男女之間的心動約會、青梅竹馬與浪漫故事互動',
  },
  {
    value: 'same_sex',
    label: '同性戀情節（BL / GL）',
    desc: '偏好男男（BL）或女女（GL）之間的溫柔心動與深情羈絆',
  },
  {
    value: 'bi_pan',
    label: '雙性戀／多元心動',
    desc: '不受性別限制，重視靈魂共鳴與多元浪漫相遇',
  },
  {
    value: 'platonic',
    label: '純友誼與劇情冒險',
    desc: '專注懸疑推理、奇幻冒險、科幻探索與日常療癒陪伴',
  },
  {
    value: 'open',
    label: '不限取向・隨緣探索',
    desc: '保留所有互動與情感可能，依當下心情自由展開故事',
  },
];

const CATEGORY_HINTS: Record<CharacterCategory, string> = {
  浪漫戀愛: '心動約會 · 溫柔曖昧',
  都市校園: '青春社團 · 職場邂逅',
  古風仙俠: '江湖俠義 · 雲山仙緣',
  奇幻冒險: '騎士魔法 · 異界旅程',
  科幻未來: '星際航行 · 未來都市',
  懸疑推理: '雨夜謎案 · 真相追尋',
  歷史人文: '古今風雅 · 工匠傳奇',
  日常療癒: '深夜電台 · 暖心陪伴',
};

const STEP_LABELS = ['01. 你的檔案', '02. 心動與取向', '03. 題材與氣質'] as const;

export function OnboardingPreferencesModal({
  open,
  isFirstTime,
  initialPreferences,
  fallbackName,
  onSave,
  onSkip,
  onClose,
}: OnboardingPreferencesModalProps) {
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [draft, setDraft] = useState<UserPreferences>(DEFAULT_USER_PREFERENCES);
  const [genderTouched, setGenderTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setStep(0);
    setError(null);
    setGenderTouched(Boolean(initialPreferences?.preferencesCompleted));
    setDraft({
      ...DEFAULT_USER_PREFERENCES,
      ...(initialPreferences ?? {}),
      personaNickname:
        initialPreferences?.personaNickname ||
        fallbackName.slice(0, BLUEPRINT_LIMITS.PERSONA_NICKNAME_MAX),
    });
  }, [open, initialPreferences, fallbackName]);

  if (!open) return null;

  function handleSelectOrientation(nextOrientation: RomanceOrientation) {
    setDraft((prev) => {
      let nextPreferred = prev.preferredCharGender;
      if (!genderTouched) {
        if (nextOrientation === 'hetero') {
          if (prev.userGender === 'male') nextPreferred = 'female';
          else if (prev.userGender === 'female') nextPreferred = 'male';
        } else if (nextOrientation === 'same_sex') {
          if (prev.userGender === 'male') nextPreferred = 'male';
          else if (prev.userGender === 'female') nextPreferred = 'female';
        } else if (nextOrientation === 'bi_pan' || nextOrientation === 'open') {
          nextPreferred = 'all';
        }
      }
      return {
        ...prev,
        romanceOrientation: nextOrientation,
        preferredCharGender: nextPreferred,
      };
    });
  }

  function toggleCategory(cat: CharacterCategory) {
    setDraft((prev) => {
      const exists = prev.favoriteCategories.includes(cat);
      if (exists) {
        return {
          ...prev,
          favoriteCategories: prev.favoriteCategories.filter((c) => c !== cat),
        };
      }
      if (prev.favoriteCategories.length >= 4) {
        return {
          ...prev,
          favoriteCategories: [...prev.favoriteCategories.slice(1), cat],
        };
      }
      return {
        ...prev,
        favoriteCategories: [...prev.favoriteCategories, cat],
      };
    });
  }

  function toggleTrait(trait: PersonalityTrait) {
    setDraft((prev) => {
      const exists = prev.favoriteTraits.includes(trait);
      if (exists) {
        return {
          ...prev,
          favoriteTraits: prev.favoriteTraits.filter((t) => t !== trait),
        };
      }
      if (prev.favoriteTraits.length >= 4) {
        return {
          ...prev,
          favoriteTraits: [...prev.favoriteTraits.slice(1), trait],
        };
      }
      return {
        ...prev,
        favoriteTraits: [...prev.favoriteTraits, trait],
      };
    });
  }

  async function handleFinish() {
    setSaving(true);
    setError(null);
    try {
      await onSave({
        ...draft,
        preferencesCompleted: true,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : '儲存偏好失敗，請稍後再試。');
    } finally {
      setSaving(false);
    }
  }

  async function handleDismiss() {
    if (saving) return;
    if (isFirstTime) {
      setSaving(true);
      try {
        await onSkip();
      } catch {
        onClose();
      } finally {
        setSaving(false);
      }
    } else {
      onClose();
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/75 backdrop-blur-sm overflow-y-auto"
    >
      <div className="w-full max-w-2xl bg-[#131519] border border-white/12 rounded-2xl overflow-hidden shadow-2xl my-auto">
        {/* Header */}
        <div className="px-6 sm:px-8 pt-6 pb-5 border-b border-white/[0.07]">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <p className="text-xs font-medium text-[#E5A93C] mb-1">
                {isFirstTime ? '歡迎來到 Lumina Tales · 專屬角色配對引導' : '個人互動偏好設定'}
              </p>
              <h2
                id="onboarding-title"
                className="text-xl sm:text-2xl font-semibold tracking-tight text-[#F4F5F7]"
              >
                {step === 0 && '你想以什麼身份展開故事？'}
                {step === 1 && '你偏好的角色性別與互動取向？'}
                {step === 2 && '挑選吸引你的題材與角色氣質'}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => void handleDismiss()}
              aria-label="關閉視窗"
              className="p-2 text-[#8F96A3] hover:text-[#F4F5F7] rounded-lg hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Step progress tabs */}
          <div className="grid grid-cols-3 gap-2">
            {STEP_LABELS.map((label, idx) => {
              const stepIndex = idx as 0 | 1 | 2;
              const active = step === stepIndex;
              const completed = step > stepIndex;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => setStep(stepIndex)}
                  className={`text-left px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#E5A93C]/12 border-[#E5A93C] text-[#F4F5F7]'
                      : completed
                        ? 'bg-[#0B0C0E] border-white/15 text-[#D1D5DB]'
                        : 'bg-[#0B0C0E]/60 border-white/[0.06] text-[#6E7582] hover:text-[#A0A6B1]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Step Body */}
        <div className="px-6 sm:px-8 py-6 max-h-[60vh] overflow-y-auto space-y-6">
          {step === 0 && (
            <>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label
                    htmlFor="persona-nickname"
                    className="text-xs font-medium text-[#D1D5DB]"
                  >
                    你的故事稱呼（角色在對話中會這樣叫你）
                  </label>
                  <span className="text-xs text-[#6E7582] tabular-nums">
                    {draft.personaNickname.length}/{BLUEPRINT_LIMITS.PERSONA_NICKNAME_MAX}
                  </span>
                </div>
                <input
                  id="persona-nickname"
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.PERSONA_NICKNAME_MAX}
                  value={draft.personaNickname}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, personaNickname: e.target.value }))
                  }
                  placeholder="輸入暱稱，例如：小星、阿辰、旅人"
                  className="w-full px-4 py-3 text-sm bg-[#0B0C0E] border border-white/12 rounded-xl text-[#F4F5F7] placeholder:text-[#5B6270] focus:outline-none focus:border-[#E5A93C]/80"
                />
              </div>

              <div>
                <p className="text-xs font-medium text-[#D1D5DB] mb-2.5">
                  你的性別認同
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {USER_GENDER_OPTIONS.map((opt) => {
                    const selected = draft.userGender === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({ ...prev, userGender: opt.value }))
                        }
                        className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#E5A93C]/12 border-[#E5A93C]'
                            : 'bg-[#0B0C0E] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#F4F5F7]">
                            {opt.label}
                          </span>
                          {selected && <Check className="w-4 h-4 text-[#E5A93C] shrink-0" />}
                        </div>
                        <p className="text-xs text-[#8F96A3] mt-1 leading-relaxed">
                          {opt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <div>
                <p className="text-xs font-medium text-[#D1D5DB] mb-2.5">
                  喜歡的互動與情感取向（全年齡向浪漫與劇情設定）
                </p>
                <div className="space-y-2.5">
                  {ORIENTATION_OPTIONS.map((opt) => {
                    const selected = draft.romanceOrientation === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => handleSelectOrientation(opt.value)}
                        className={`w-full p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#E5A93C]/12 border-[#E5A93C]'
                            : 'bg-[#0B0C0E] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#F4F5F7]">
                            {opt.label}
                          </span>
                          {selected && <Check className="w-4 h-4 text-[#E5A93C] shrink-0" />}
                        </div>
                        <p className="text-xs text-[#8F96A3] mt-0.5 leading-relaxed">
                          {opt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-[#D1D5DB] mb-2.5">
                  偏好的對話角色性別
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {PREFERRED_GENDER_OPTIONS.map((opt) => {
                    const selected = draft.preferredCharGender === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          setGenderTouched(true);
                          setDraft((prev) => ({
                            ...prev,
                            preferredCharGender: opt.value,
                          }));
                        }}
                        className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#E5A93C]/12 border-[#E5A93C]'
                            : 'bg-[#0B0C0E] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#F4F5F7]">
                            {opt.label}
                          </span>
                          {selected && <Check className="w-4 h-4 text-[#E5A93C] shrink-0" />}
                        </div>
                        <p className="text-xs text-[#8F96A3] mt-1 leading-relaxed">
                          {opt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <p className="text-xs font-medium text-[#D1D5DB]">
                    最想探索的故事題材（可選 1–4 項）
                  </p>
                  <span className="text-xs text-[#8F96A3] tabular-nums">
                    已選 {draft.favoriteCategories.length}/4
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {CHARACTER_CATEGORIES.map((cat) => {
                    const selected = draft.favoriteCategories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => toggleCategory(cat)}
                        className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#E5A93C]/14 border-[#E5A93C]'
                            : 'bg-[#0B0C0E] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <p className="text-xs font-semibold text-[#F4F5F7]">{cat}</p>
                        <p className="text-[11px] text-[#8F96A3] mt-1 leading-snug">
                          {CATEGORY_HINTS[cat]}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <p className="text-xs font-medium text-[#D1D5DB]">
                    喜歡的角色性格與氛圍（可選 1–4 項）
                  </p>
                  <span className="text-xs text-[#8F96A3] tabular-nums">
                    已選 {draft.favoriteTraits.length}/4
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {PERSONALITY_TRAITS.map((trait) => {
                    const selected = draft.favoriteTraits.includes(trait);
                    return (
                      <button
                        key={trait}
                        type="button"
                        onClick={() => toggleTrait(trait)}
                        className={`px-3 py-2.5 rounded-xl border text-xs font-medium text-center transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#E5A93C] text-[#0B0C0E] border-[#E5A93C] font-semibold'
                            : 'bg-[#0B0C0E] text-[#D1D5DB] border-white/10 hover:border-white/25'
                        }`}
                      >
                        {trait}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {error && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/30 text-xs text-rose-200"
            >
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 sm:px-8 py-4 border-t border-white/[0.07] bg-[#0F1115] flex items-center justify-between gap-3">
          <div>
            {step > 0 ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => setStep((s) => (s - 1) as 0 | 1 | 2)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#D1D5DB] hover:text-[#F4F5F7] border border-white/10 rounded-lg transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>上一步</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleDismiss()}
                className="px-3 py-2 text-xs font-medium text-[#8F96A3] hover:text-[#F4F5F7] transition-colors cursor-pointer"
              >
                {isFirstTime ? '先略過，稍後再設定' : '取消'}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {step < 2 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s + 1) as 0 | 1 | 2)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold bg-[#E5A93C] text-[#0B0C0E] rounded-lg hover:bg-[#F0BA52] transition-colors cursor-pointer"
              >
                <span>下一步</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleFinish()}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold bg-[#E5A93C] text-[#0B0C0E] rounded-lg hover:bg-[#F0BA52] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <span>
                  {saving
                    ? '儲存中...'
                    : isFirstTime
                      ? '完成設定，推薦我的角色'
                      : '儲存偏好設定'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
