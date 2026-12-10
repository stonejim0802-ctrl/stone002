import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import { MIN_PASSPHRASE_LENGTH } from '../lib/chatCrypto';

interface EncryptionVaultModalProps {
  open: boolean;
  hasVault: boolean;
  isUnlocked: boolean;
  reasonText?: string | null;
  onSetup: (passphrase: string) => Promise<void>;
  onUnlock: (passphrase: string) => Promise<void>;
  onChangePassphrase: (
    currentPassphrase: string,
    newPassphrase: string
  ) => Promise<void>;
  onResetVault: (newPassphrase: string) => Promise<void>;
  onLock: () => void;
  onClose: () => void;
}

function evaluateStrength(passphrase: string): { label: string; score: number } {
  if (!passphrase) return { label: '尚未輸入', score: 0 };
  let score = 0;
  if (passphrase.length >= MIN_PASSPHRASE_LENGTH) score += 1;
  if (passphrase.length >= 12) score += 1;
  if (/[a-z]/.test(passphrase) && /[A-Z]/.test(passphrase)) score += 1;
  if (/\d/.test(passphrase) && /[^A-Za-z0-9]/.test(passphrase)) score += 1;
  if (score <= 1) return { label: '基本', score: 1 };
  if (score === 2) return { label: '良好', score: 2 };
  if (score === 3) return { label: '強韌', score: 3 };
  return { label: '極高強度', score: 4 };
}

export function EncryptionVaultModal({
  open,
  hasVault,
  isUnlocked,
  reasonText,
  onSetup,
  onUnlock,
  onChangePassphrase,
  onResetVault,
  onLock,
  onClose,
}: EncryptionVaultModalProps) {
  const [passphrase, setPassphrase] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [currentPass, setCurrentPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [resetMode, setResetMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setPassphrase('');
    setConfirmPass('');
    setCurrentPass('');
    setShowPass(false);
    setResetMode(false);
    setError(null);
    setSuccessMsg(null);
  }, [open, hasVault, isUnlocked]);

  if (!open) return null;

  const mode: 'setup' | 'unlock' | 'reset' | 'manage' = !hasVault
    ? 'setup'
    : resetMode
      ? 'reset'
      : isUnlocked
        ? 'manage'
        : 'unlock';

  const strength = evaluateStrength(passphrase);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (mode === 'unlock') {
      if (!passphrase) {
        setError('請輸入您的私人加密口令。');
        return;
      }
      setBusy(true);
      try {
        await onUnlock(passphrase);
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : '解鎖失敗，請確認口令是否正確。');
      } finally {
        setBusy(false);
      }
      return;
    }

    if (passphrase.length < MIN_PASSPHRASE_LENGTH) {
      setError(`加密口令至少需要 ${MIN_PASSPHRASE_LENGTH} 個字元。`);
      return;
    }
    if (passphrase !== confirmPass) {
      setError('兩次輸入的加密口令不一致，請重新確認。');
      return;
    }

    if (mode === 'setup') {
      setBusy(true);
      try {
        await onSetup(passphrase);
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : '建立加密金鑰失敗，請稍後再試。');
      } finally {
        setBusy(false);
      }
      return;
    }

    if (mode === 'reset') {
      setBusy(true);
      try {
        await onResetVault(passphrase);
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : '重設加密金鑰失敗，請稍後再試。');
      } finally {
        setBusy(false);
      }
      return;
    }

    if (mode === 'manage') {
      if (!currentPass) {
        setError('請先輸入目前的加密口令以驗證身份。');
        return;
      }
      setBusy(true);
      try {
        await onChangePassphrase(currentPass, passphrase);
        setCurrentPass('');
        setPassphrase('');
        setConfirmPass('');
        setSuccessMsg('已成功更換加密口令，既有加密對話皆可繼續正常解密。');
      } catch (err) {
        setError(err instanceof Error ? err.message : '更換口令失敗，請確認原口令是否正確。');
      } finally {
        setBusy(false);
      }
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="vault-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/78 backdrop-blur-sm overflow-y-auto"
    >
      <div className="w-full max-w-lg bg-[#131519] border border-white/12 rounded-2xl overflow-hidden shadow-2xl my-auto">
        {/* Header */}
        <div className="px-6 pt-6 pb-5 border-b border-white/[0.07] flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#E5A93C]/12 border border-[#E5A93C]/30 flex items-center justify-center shrink-0 mt-0.5">
              {mode === 'manage' ? (
                <ShieldCheck className="w-5 h-5 text-[#E5A93C]" />
              ) : (
                <Lock className="w-5 h-5 text-[#E5A93C]" />
              )}
            </div>
            <div>
              <p className="text-xs font-medium text-[#E5A93C] mb-1">
                AES-256-GCM 零知識端對端加密
              </p>
              <h2
                id="vault-modal-title"
                className="text-xl font-semibold tracking-tight text-[#F4F5F7]"
              >
                {mode === 'setup' && '設定您的私人聊天加密口令'}
                {mode === 'unlock' && '解鎖您的加密聊天紀錄'}
                {mode === 'reset' && '重設私人加密金鑰'}
                {mode === 'manage' && '管理私人聊天加密金鑰'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="關閉加密設定視窗"
            className="p-2 text-[#8F96A3] hover:text-[#F4F5F7] rounded-lg hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {reasonText && (
            <p className="text-xs text-[#E5A93C] leading-relaxed bg-[#E5A93C]/8 border border-[#E5A93C]/25 rounded-xl px-4 py-3">
              {reasonText}
            </p>
          )}

          {mode === 'setup' && (
            <div className="text-xs text-[#A0A6B1] leading-relaxed space-y-2 bg-[#0B0C0E] border border-white/[0.07] rounded-xl p-4">
              <p className="text-[#F4F5F7] font-medium">
                登入後的所有對話內容與預覽，都會先在您的裝置加密才儲存至雲端：
              </p>
              <p>
                · 採用 256 位元獨立資料金鑰與 PBKDF2（310,000 次雜湊運算）保護，任何第三方與伺服器皆無法讀取或破解原文。
              </p>
              <p>
                · 系統不會儲存您的加密口令，請務必妥善牢記；更換裝置登入時只需輸入相同口令即可跨裝置解密。
              </p>
            </div>
          )}

          {mode === 'unlock' && (
            <p className="text-xs text-[#A0A6B1] leading-relaxed">
              為確保最高隱私，您的解密金鑰僅暫存於目前瀏覽器記憶體中，關閉分頁或登出即自動清除。請輸入先前設定的私人加密口令以解鎖並同步對話。
            </p>
          )}

          {mode === 'reset' && (
            <div className="text-xs text-rose-200 leading-relaxed space-y-1.5 bg-rose-950/40 border border-rose-500/30 rounded-xl p-4">
              <p className="font-semibold">重要提醒：零知識加密無法還原舊口令</p>
              <p>
                由於系統無法破解或代為解密您的舊金鑰，重設為新口令後，未來的新對話將使用新金鑰加密，但先前以舊口令加密的歷史訊息將無法再被解密。
              </p>
            </div>
          )}

          {mode === 'manage' && (
            <div className="flex items-center justify-between gap-4 bg-[#0B0C0E] border border-white/[0.07] rounded-xl p-4">
              <div className="text-xs">
                <p className="text-[#F4F5F7] font-medium">目前狀態：已解鎖（本機記憶體保護中）</p>
                <p className="text-[#8F96A3] mt-0.5">
                  可在下方更換新口令（保留全部歷史紀錄），或立即清除記憶體金鑰。
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onLock();
                  onClose();
                }}
                className="px-3.5 py-2 text-xs font-medium text-[#D1D5DB] hover:text-[#F4F5F7] border border-white/12 hover:border-white/25 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                立即鎖定
              </button>
            </div>
          )}

          {mode === 'manage' && (
            <div>
              <label
                htmlFor="vault-current-pass"
                className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
              >
                目前的加密口令
              </label>
              <input
                id="vault-current-pass"
                type={showPass ? 'text' : 'password'}
                autoComplete="current-password"
                value={currentPass}
                onChange={(e) => setCurrentPass(e.target.value)}
                placeholder="輸入目前使用中的口令"
                className="w-full px-3.5 py-2.5 text-sm bg-[#0B0C0E] border border-white/12 rounded-xl text-[#F4F5F7] placeholder:text-[#5B6270] focus:outline-none focus:border-[#E5A93C]/80"
              />
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="vault-pass"
                className="text-xs font-medium text-[#D1D5DB]"
              >
                {mode === 'unlock'
                  ? '私人加密口令'
                  : mode === 'manage'
                    ? '新的加密口令（至少 8 碼）'
                    : '設定私人加密口令（至少 8 碼）'}
              </label>
              {mode !== 'unlock' && passphrase.length > 0 && (
                <span className="text-xs text-[#E5A93C] tabular-nums">
                  強度：{strength.label}
                </span>
              )}
            </div>
            <div className="relative">
              <input
                id="vault-pass"
                type={showPass ? 'text' : 'password'}
                autoComplete={mode === 'unlock' ? 'current-password' : 'new-password'}
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder={
                  mode === 'unlock'
                    ? '輸入您設定的私人加密口令'
                    : '建議混合英文大小寫、數字與符號'
                }
                className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-[#0B0C0E] border border-white/12 rounded-xl text-[#F4F5F7] placeholder:text-[#5B6270] focus:outline-none focus:border-[#E5A93C]/80"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? '隱藏口令' : '顯示口令'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#8F96A3] hover:text-[#F4F5F7] cursor-pointer"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {mode !== 'unlock' && (
            <div>
              <label
                htmlFor="vault-confirm-pass"
                className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
              >
                再次確認加密口令
              </label>
              <input
                id="vault-confirm-pass"
                type={showPass ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPass}
                onChange={(e) => setConfirmPass(e.target.value)}
                placeholder="請再次輸入相同口令"
                className="w-full px-3.5 py-2.5 text-sm bg-[#0B0C0E] border border-white/12 rounded-xl text-[#F4F5F7] placeholder:text-[#5B6270] focus:outline-none focus:border-[#E5A93C]/80"
              />
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/30 text-xs text-rose-200"
            >
              {error}
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-xs text-emerald-200"
            >
              {successMsg}
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/[0.07]">
            <div>
              {mode === 'unlock' && (
                <button
                  type="button"
                  onClick={() => {
                    setResetMode(true);
                    setPassphrase('');
                    setConfirmPass('');
                    setError(null);
                  }}
                  className="text-xs text-[#8F96A3] hover:text-[#F4F5F7] underline cursor-pointer"
                >
                  忘記口令？重設金鑰
                </button>
              )}
              {mode === 'reset' && (
                <button
                  type="button"
                  onClick={() => {
                    setResetMode(false);
                    setPassphrase('');
                    setConfirmPass('');
                    setError(null);
                  }}
                  className="text-xs text-[#8F96A3] hover:text-[#F4F5F7] cursor-pointer"
                >
                  返回輸入原口令
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-[#A0A6B1] hover:text-[#F4F5F7] border border-white/10 rounded-lg transition-colors cursor-pointer"
              >
                {mode === 'manage' ? '關閉' : '稍後'}
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold bg-[#E5A93C] text-[#0B0C0E] rounded-lg hover:bg-[#F0BA52] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>
                  {busy
                    ? '安全運算中...'
                    : mode === 'setup'
                      ? '啟用端對端加密'
                      : mode === 'unlock'
                        ? '解鎖加密對話'
                        : mode === 'reset'
                          ? '確認建立新金鑰'
                          : '更新加密口令'}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
