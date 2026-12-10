/**
 * First-Launch Permission & Usage Handbook Consent Manager
 *
 * - 'pending': First time opening the app; handbook pops up immediately and no
 *   hardware probes, cloud stats fetches, or tracking run until the user decides.
 * - 'accepted': User agreed to the Permission Handbook; Full Mode is unlocked
 *   (all tiers of AI, device auto-detect, cloud/local storage, personalized top
 *   recommendations, and real usage stats).
 * - 'lite': User declined permissions; Lite / Basic Mode is activated
 *   (lightest C-tier CPU engine, no top two hero/recommendation blocks,
 *   no cloud sync, no hardware probing, no behavioral tracking).
 */
import type { FreeAiConfig } from './freeAiEngine';

export type PermissionConsentStatus = 'pending' | 'accepted' | 'lite';

const CONSENT_STORAGE_KEY = 'lumina_permission_handbook_v1';

export function getPermissionConsentStatus(): PermissionConsentStatus {
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (raw === 'accepted' || raw === 'lite') {
      return raw;
    }
    return 'pending';
  } catch {
    return 'pending';
  }
}

export function savePermissionConsentStatus(status: 'accepted' | 'lite'): void {
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, status);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

/**
 * Lightest and most basic AI configuration used strictly in Lite Mode:
 * C-tier Qwen2.5 0.5B WASM (CPU) — requires zero WebGPU hardware probing,
 * works across all browsers, and consumes zero API quota.
 */
export function getLiteModeAiConfig(): FreeAiConfig {
  return {
    provider: 'wasm',
    webllmModel: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC',
    ollamaBaseUrl: 'http://localhost:11434',
    ollamaModel: 'qwen2.5:0.5b',
  };
}
