import { useEffect, useState } from 'react';
import { getPortraitPreset } from '../data/presetCharacters';
import { BLUEPRINT_LIMITS } from '../types/character';

interface CharacterPortraitProps {
  presetId: string;
  name: string;
  customImageUrl?: string;
  className?: string;
  priority?: boolean;
}

interface ArtPalette {
  top: string;
  mid: string;
  bot: string;
  accent: string;
  glow: string;
}

const ART_PALETTES: readonly ArtPalette[] = [
  { top: '#2A1D24', mid: '#18131A', bot: '#0B0C0E', accent: '#E5A93C', glow: '#D97B93' },
  { top: '#1A2436', mid: '#121824', bot: '#0B0C0E', accent: '#E5B85C', glow: '#5B84B1' },
  { top: '#1D2926', mid: '#131A19', bot: '#0B0C0E', accent: '#D8B16A', glow: '#5B9A8B' },
  { top: '#2E2218', mid: '#1B1511', bot: '#0B0C0E', accent: '#E5A93C', glow: '#C97B4B' },
  { top: '#261D2E', mid: '#17131D', bot: '#0B0C0E', accent: '#E2B464', glow: '#8F70B5' },
  { top: '#1C2630', mid: '#131920', bot: '#0B0C0E', accent: '#D9B87A', glow: '#6B96B3' },
  { top: '#2B1F1C', mid: '#1A1413', bot: '#0B0C0E', accent: '#E5A352', glow: '#C96859' },
  { top: '#23261C', mid: '#161813', bot: '#0B0C0E', accent: '#D7B56D', glow: '#8AA065' },
  { top: '#1F2333', mid: '#141722', bot: '#0B0C0E', accent: '#E8B95B', glow: '#7582B8' },
  { top: '#2D2020', mid: '#1B1415', bot: '#0B0C0E', accent: '#E0AA60', glow: '#B85C5C' },
  { top: '#19282E', mid: '#111A1E', bot: '#0B0C0E', accent: '#DFB668', glow: '#4E94A8' },
  { top: '#2A251B', mid: '#191712', bot: '#0B0C0E', accent: '#E5B24C', glow: '#B89B5E' },
  { top: '#241D29', mid: '#16131A', bot: '#0B0C0E', accent: '#E3B06B', glow: '#A36B9E' },
  { top: '#1C2229', mid: '#12161B', bot: '#0B0C0E', accent: '#D9A74A', glow: '#738A9E' },
  { top: '#2B221D', mid: '#1A1513', bot: '#0B0C0E', accent: '#E6AF55', glow: '#BD7A5A' },
  { top: '#1E2722', mid: '#131916', bot: '#0B0C0E', accent: '#D9B46A', glow: '#6B997C' },
] as const;

type MotifKey =
  | 'romance'
  | 'campus'
  | 'xianxia'
  | 'fantasy'
  | 'scifi'
  | 'mystery'
  | 'history'
  | 'healing';

function parseArtPreset(presetId: string): { motif: MotifKey; palette: ArtPalette; seed: number } | null {
  if (!presetId.startsWith('art_')) return null;
  const parts = presetId.split('_');
  const motif = (parts[1] || 'romance') as MotifKey;
  const idx = Number.parseInt(parts[2] || '0', 10) || 0;
  return {
    motif,
    palette: ART_PALETTES[Math.abs(idx) % ART_PALETTES.length],
    seed: idx,
  };
}

function MotifArtwork({ motif, accent, glow, seed }: { motif: MotifKey; accent: string; glow: string; seed: number }) {
  const offset = (seed % 5) * 6 - 12;

  switch (motif) {
    case 'romance':
      return (
        <>
          <circle cx={150 + offset} cy={126} r="78" fill={glow} opacity="0.14" />
          <circle cx={150 + offset} cy={126} r="64" fill="none" stroke={accent} strokeWidth="0.9" opacity="0.45" />
          <circle cx={150 + offset} cy={126} r="88" fill="none" stroke={accent} strokeWidth="0.6" strokeDasharray="4 7" opacity="0.32" />
          <path d={`M ${118 + offset} 102 Q ${150 + offset} 76 ${182 + offset} 102 Q ${150 + offset} 154 ${118 + offset} 102 Z`} fill="none" stroke={accent} strokeWidth="0.8" opacity="0.35" />
          <circle cx={96 + offset} cy={80} r="2.2" fill={accent} opacity="0.7" />
          <circle cx={206 + offset} cy={166} r="1.8" fill={accent} opacity="0.6" />
        </>
      );
    case 'campus':
      return (
        <>
          <rect x="34" y="42" width="232" height="176" fill="none" stroke={accent} strokeWidth="0.6" opacity="0.24" />
          <line x1="34" y1="158" x2="266" y2="158" stroke={accent} strokeWidth="0.7" opacity="0.35" />
          <line x1={108 + offset} y1="42" x2={108 + offset} y2="218" stroke={glow} strokeWidth="0.7" opacity="0.28" />
          <line x1={194 + offset} y1="42" x2={194 + offset} y2="218" stroke={glow} strokeWidth="0.7" opacity="0.28" />
          <circle cx={210 + offset} cy="84" r="38" fill={accent} opacity="0.14" />
          <path d="M 48 205 L 48 130 L 82 130 L 82 205 M 96 205 L 96 108 L 138 108 L 138 205 M 162 205 L 162 122 L 210 122 L 210 205" fill="none" stroke={accent} strokeWidth="0.7" opacity="0.26" />
        </>
      );
    case 'xianxia':
      return (
        <>
          <circle cx={196 + offset} cy="86" r="42" fill={accent} opacity="0.18" />
          <circle cx={196 + offset} cy="86" r="42" fill="none" stroke={accent} strokeWidth="0.9" opacity="0.48" />
          <path d="M 0 245 Q 78 166 154 212 T 300 184 L 300 400 L 0 400 Z" fill={glow} opacity="0.14" />
          <path d="M 0 265 Q 92 200 176 238 T 300 218" fill="none" stroke={accent} strokeWidth="0.9" opacity="0.36" />
          <line x1={62 + offset} y1="32" x2={78 + offset} y2="236" stroke={accent} strokeWidth="0.8" opacity="0.26" />
          <line x1={76 + offset} y1="54" x2={88 + offset} y2="220" stroke={accent} strokeWidth="0.6" opacity="0.22" />
        </>
      );
    case 'fantasy':
      return (
        <>
          <circle cx="150" cy="134" r="82" fill="none" stroke={accent} strokeWidth="0.9" opacity="0.42" />
          <circle cx="150" cy="134" r="56" fill="none" stroke={accent} strokeWidth="0.6" strokeDasharray="3 5" opacity="0.38" />
          <polygon points="150,52 162,122 232,134 162,146 150,216 138,146 68,134 138,122" fill="none" stroke={accent} strokeWidth="0.85" opacity="0.4" />
          <circle cx={150 + offset} cy="134" r="24" fill={glow} opacity="0.16" />
        </>
      );
    case 'scifi':
      return (
        <>
          <ellipse cx="150" cy="136" rx="108" ry="36" transform={`rotate(${-22 + offset} 150 136)`} fill="none" stroke={accent} strokeWidth="0.85" opacity="0.45" />
          <ellipse cx="150" cy="136" rx="92" ry="26" transform={`rotate(${28 - offset} 150 136)`} fill="none" stroke={glow} strokeWidth="0.8" opacity="0.38" />
          <circle cx="150" cy="136" r="44" fill={glow} opacity="0.14" />
          <line x1="26" y1="136" x2="274" y2="136" stroke={accent} strokeWidth="0.5" strokeDasharray="2 6" opacity="0.35" />
        </>
      );
    case 'mystery':
      return (
        <>
          <circle cx={150 + offset} cy="126" r="66" fill="none" stroke={accent} strokeWidth="1" opacity="0.42" />
          <line x1={196 + offset} y1="172" x2={236 + offset} y2="212" stroke={accent} strokeWidth="1.4" opacity="0.42" />
          <line x1="48" y1="24" x2="28" y2="164" stroke={glow} strokeWidth="0.6" opacity="0.28" />
          <line x1="92" y1="14" x2="72" y2="190" stroke={glow} strokeWidth="0.6" opacity="0.24" />
          <line x1="226" y1="30" x2="206" y2="178" stroke={glow} strokeWidth="0.6" opacity="0.26" />
          <line x1="264" y1="18" x2="244" y2="196" stroke={glow} strokeWidth="0.6" opacity="0.22" />
        </>
      );
    case 'history':
      return (
        <>
          <rect x="28" y="28" width="244" height="236" rx="6" fill="none" stroke={accent} strokeWidth="0.8" opacity="0.34" />
          <rect x="40" y="40" width="220" height="212" rx="4" fill="none" stroke={accent} strokeWidth="0.5" strokeDasharray="5 5" opacity="0.28" />
          <circle cx="150" cy="136" r="64" fill="none" stroke={accent} strokeWidth="0.9" opacity="0.4" />
          <circle cx="150" cy="136" r="46" fill={glow} opacity="0.12" />
        </>
      );
    case 'healing':
    default:
      return (
        <>
          <circle cx={150 + offset} cy="124" r="70" fill={accent} opacity="0.11" />
          <path d="M 46 210 Q 150 156 254 210" fill="none" stroke={accent} strokeWidth="0.9" opacity="0.38" />
          <path d="M 72 228 Q 150 184 228 228" fill="none" stroke={glow} strokeWidth="0.7" opacity="0.3" />
          <path d={`M ${132 + offset} 148 Q ${122 + offset} 116 ${136 + offset} 92`} fill="none" stroke={accent} strokeWidth="0.8" opacity="0.36" />
          <path d={`M ${164 + offset} 152 Q ${174 + offset} 118 ${160 + offset} 88`} fill="none" stroke={accent} strokeWidth="0.8" opacity="0.36" />
        </>
      );
  }
}

export function CharacterPortrait({
  presetId,
  name,
  customImageUrl,
  className = '',
  priority = false,
}: CharacterPortraitProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [customFailed, setCustomFailed] = useState(false);

  useEffect(() => {
    setCustomFailed(false);
  }, [customImageUrl]);

  useEffect(() => {
    setImgFailed(false);
  }, [presetId]);

  const validCustomUrl =
    typeof customImageUrl === 'string' &&
    customImageUrl.length > 0 &&
    customImageUrl.length <= BLUEPRINT_LIMITS.CUSTOM_PORTRAIT_MAX &&
    BLUEPRINT_LIMITS.CUSTOM_PORTRAIT_PATTERN.test(customImageUrl) &&
    !customFailed
      ? customImageUrl
      : null;

  if (validCustomUrl) {
    return (
      <div className={`relative overflow-hidden bg-[#131519] ${className}`}>
        <img
          src={validCustomUrl}
          alt={`${name} 自訂角色立繪`}
          loading={priority ? 'eager' : 'lazy'}
          onError={() => setCustomFailed(true)}
          className="w-full h-full object-cover object-top transition-transform duration-500"
        />
      </div>
    );
  }

  const artPreset = parseArtPreset(presetId);

  if (artPreset) {
    const { motif, palette, seed } = artPreset;
    const displayInitial = name.trim().slice(0, 1) || '星';
    return (
      <div
        className={`relative overflow-hidden select-none flex flex-col items-center justify-center ${className}`}
        style={{
          background: `linear-gradient(180deg, ${palette.top} 0%, ${palette.mid} 55%, ${palette.bot} 100%)`,
        }}
        aria-label={`${name} 角色典藏立繪`}
      >
        <svg
          viewBox="0 0 300 400"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <MotifArtwork
            motif={motif}
            accent={palette.accent}
            glow={palette.glow}
            seed={seed}
          />
        </svg>
        <div className="relative z-10 -mt-10 flex flex-col items-center">
          <div
            className="w-20 h-20 rounded-full flex items-center justify-center border"
            style={{
              borderColor: `${palette.accent}55`,
              backgroundColor: 'rgba(11, 12, 14, 0.45)',
            }}
          >
            <span
              className="font-editorial text-4xl font-medium tracking-wide"
              style={{ color: palette.accent }}
            >
              {displayInitial}
            </span>
          </div>
        </div>
      </div>
    );
  }

  const preset = getPortraitPreset(presetId);
  const showImage = Boolean(preset.imageUrl) && !imgFailed;

  if (showImage && preset.imageUrl) {
    return (
      <div className={`relative overflow-hidden bg-[#131519] ${className}`}>
        <img
          src={preset.imageUrl}
          alt={`${name} 角色立繪`}
          referrerPolicy="no-referrer"
          loading={priority ? 'eager' : 'lazy'}
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-cover object-top transition-transform duration-500 ${preset.cropClass ?? ''}`}
        />
      </div>
    );
  }

  const displayInitial = name.trim().slice(0, 1) || preset.monogram;

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-b ${preset.gradientClass} flex flex-col items-center justify-center select-none ${className}`}
      aria-label={`${name} 角色紋章立繪`}
    >
      <svg
        viewBox="0 0 240 320"
        className="absolute inset-0 w-full h-full opacity-25 pointer-events-none"
        aria-hidden="true"
      >
        <circle
          cx="120"
          cy="144"
          r="76"
          fill="none"
          stroke={preset.accentHex}
          strokeWidth="0.75"
        />
        <circle
          cx="120"
          cy="144"
          r="102"
          fill="none"
          stroke={preset.accentHex}
          strokeWidth="0.5"
          strokeDasharray="3 6"
        />
        <line
          x1="120"
          y1="24"
          x2="120"
          y2="296"
          stroke={preset.accentHex}
          strokeWidth="0.4"
          opacity="0.6"
        />
        <line
          x1="28"
          y1="144"
          x2="212"
          y2="144"
          stroke={preset.accentHex}
          strokeWidth="0.4"
          opacity="0.6"
        />
      </svg>
      <div className="relative z-10 flex flex-col items-center">
        <span
          className="font-editorial text-5xl font-medium tracking-wide"
          style={{ color: preset.accentHex }}
        >
          {displayInitial}
        </span>
        <span className="mt-2 text-xs tracking-widest text-[#A0A6B1]">
          {preset.label}
        </span>
      </div>
    </div>
  );
}
