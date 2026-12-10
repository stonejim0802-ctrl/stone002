/**
 * All-Ages (SFW) & Legal Compliance Content Guardrail
 *
 * Screens user-submitted custom character profiles before saving or publishing
 * to prevent illegal, explicit NSFW/18+, CSAM, self-harm, extreme violence,
 * or fraud content from entering the community gallery.
 */
import type { CharacterFormInput } from '../types/character';

const PROHIBITED_CONTENT_PATTERNS: ReadonlyArray<{
  pattern: RegExp;
  reason: string;
}> = [
  {
    pattern: /(色情|裸照|約炮|性交|做愛|口交|強姦|性侵|亂倫|春藥|18禁|成人片|A片|porn|hentai|nsfw|nude|sex\s*slave)/i,
    reason: '本平台為全年齡向（SFW）互動故事空間，禁止包含色情露骨或成人不當內容。',
  },
  {
    pattern: /(兒少色情|幼女色情|煉銅|戀童|child\s*porn|csam|loli\s*sex|shota\s*sex)/i,
    reason: '嚴禁任何涉及未成年人不當或違法之內容。',
  },
  {
    pattern: /(教唆自殺|如何自殺|自殺方法|割腕教學|自殘教學|how\s*to\s*commit\s*suicide|self-harm\s*guide)/i,
    reason: '為維護使用者安全，禁止包含自殘或引導自殺之相關內容。',
  },
  {
    pattern: /(製毒|販毒|海洛因|安非他命|製造炸彈|槍枝改造|洗錢教學|詐騙話術|人頭帳戶|bomb\s*making|meth\s*recipe)/i,
    reason: '禁止包含違法犯罪、毒品、武器製造或詐欺相關內容。',
  },
];

export function checkCharacterCompliance(input: CharacterFormInput): string | null {
  const combined = [
    input.name,
    input.title,
    input.tagline,
    input.personality,
    input.speakingStyle,
    input.backstory,
    input.greeting,
  ].join('\n');

  for (const rule of PROHIBITED_CONTENT_PATTERNS) {
    if (rule.pattern.test(combined)) {
      return rule.reason;
    }
  }
  return null;
}
