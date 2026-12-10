import { useState } from 'react';
import { Check, Copy, Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'nav' | 'button';
}

export function PWAInstallButton({ variant = 'button' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  if (isInstalled) {
    return null;
  }

  async function handleClick() {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        return;
      }
      return;
    }
    setShowGuide(true);
  }

  async function handleCopyUrl() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be restricted in some preview frames
    }
  }

  return (
    <>
      {variant === 'nav' ? (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="relative py-1 text-[#E5A93C] hover:text-[#F0BA52] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C] rounded"
        >
          下載 App
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-[#D1D5DB] hover:text-[#F4F5F7] border border-white/12 hover:border-[#E5A93C]/50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C]"
        >
          <Download className="w-4 h-4 text-[#E5A93C]" />
          <span>{isInstallable ? '立即安裝 App' : '安裝至手機或桌面'}</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="安裝 Lumina Tales 應用程式說明"
        >
          <div className="w-full max-w-md bg-[#131519] border border-white/10 rounded-2xl p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="Lumina Tales 應用程式圖示"
                  className="w-11 h-11 rounded-xl border border-white/10 shrink-0"
                />
                <div>
                  <h2 className="text-base font-semibold text-[#F4F5F7]">
                    安裝「Lumina Tales」App
                  </h2>
                  <p className="text-xs text-[#8F96A3] mt-0.5">
                    獨立全螢幕視窗 · 安裝後自動檢測裝置並匹配最適合免費 AI
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="關閉安裝說明"
                className="p-1.5 text-[#8F96A3] hover:text-[#F4F5F7] rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isInIframe && (
              <div className="mb-4 p-3.5 rounded-xl bg-[#0B0C0E] border border-[#E5A93C]/25 text-xs text-[#D1D5DB] leading-relaxed">
                <p className="mb-2.5">
                  您目前在預覽框架中開啟。請先複製網址並在手機或電腦瀏覽器（Chrome / Safari / Edge）直接開啟，即可一鍵安裝到主畫面：
                </p>
                <button
                  type="button"
                  onClick={() => void handleCopyUrl()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1A1D24] hover:bg-[#232730] text-[#F4F5F7] border border-white/10 rounded-lg transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#E5A93C]" />
                      <span>已複製應用程式網址</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>複製應用程式網址</span>
                    </>
                  )}
                </button>
              </div>
            )}

            <div className="space-y-4 text-xs text-[#C6CBD4] leading-relaxed">
              {isIOS ? (
                <div className="p-4 rounded-xl bg-[#0B0C0E] border border-white/[0.07]">
                  <p className="font-semibold text-[#F4F5F7] mb-2 flex items-center gap-1.5">
                    <Share className="w-3.5 h-3.5 text-[#E5A93C]" />
                    <span>iPhone / iPad（Safari）安裝步驟</span>
                  </p>
                  <ol className="list-decimal list-inside space-y-1.5 text-[#A0A6B1]">
                    <li>點擊 Safari 下方工具列的「分享」按鈕。</li>
                    <li>往下滑動並選擇「加入主畫面」。</li>
                    <li>點擊右上角「新增」，即可像原生 App 一樣開啟。</li>
                  </ol>
                </div>
              ) : (
                <>
                  <div className="p-4 rounded-xl bg-[#0B0C0E] border border-white/[0.07]">
                    <p className="font-semibold text-[#F4F5F7] mb-2 flex items-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5 text-[#E5A93C]" />
                      <span>Android 手機 / 電腦（Chrome・Edge）</span>
                    </p>
                    <ol className="list-decimal list-inside space-y-1.5 text-[#A0A6B1]">
                      <li>於瀏覽器直接開啟應用程式網址。</li>
                      <li>點擊網址列右側的「安裝」圖示，或選單中的「安裝應用程式 / 加到主畫面」。</li>
                    </ol>
                  </div>

                  <div className="p-4 rounded-xl bg-[#0B0C0E] border border-white/[0.07]">
                    <p className="font-semibold text-[#F4F5F7] mb-2 flex items-center gap-1.5">
                      <Share className="w-3.5 h-3.5 text-[#E5A93C]" />
                      <span>iPhone / iPad（Safari）</span>
                    </p>
                    <ol className="list-decimal list-inside space-y-1.5 text-[#A0A6B1]">
                      <li>使用 Safari 開啟網址，點擊下方「分享」按鈕。</li>
                      <li>選擇「加入主畫面」並點擊「新增」。</li>
                    </ol>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full py-2.5 text-xs font-semibold bg-[#E5A93C] text-[#0B0C0E] rounded-lg hover:bg-[#F0BA52] transition-colors cursor-pointer"
            >
              知道了
            </button>
          </div>
        </div>
      )}
    </>
  );
}
