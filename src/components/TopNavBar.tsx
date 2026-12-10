import { useState, useRef, useEffect } from 'react';
import {
  BookOpen,
  Check,
  Cpu,
  Globe,
  HardDrive,
  Info,
  Lock,
  LogOut,
  ShieldCheck,
  SlidersHorizontal,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { LANGUAGE_OPTIONS, useLanguage } from '../contexts/LanguageContext';
import type { StorageMode } from '../lib/localStorageService';
import { PWAInstallButton } from './PWAInstallButton';

export type AppView = 'discover' | 'chats' | 'studio' | 'create' | 'chat';

interface TopNavBarProps {
  activeView: AppView;
  storageMode: StorageMode;
  isLiteMode: boolean;
  freeAiTier: 'S' | 'A' | 'B' | 'C' | 'API' | 'CLOUD';
  onNavigate: (view: AppView) => void;
  onOpenPreferences: () => void;
  onOpenEncryption: () => void;
  onOpenIntro: () => void;
  onOpenAiEngine: () => void;
  onOpenHandbook: () => void;
}

export function TopNavBar({
  activeView,
  storageMode,
  isLiteMode,
  freeAiTier,
  onNavigate,
  onOpenPreferences,
  onOpenEncryption,
  onOpenIntro,
  onOpenAiEngine,
  onOpenHandbook,
}: TopNavBarProps) {
  const {
    user,
    authReady,
    authBusy,
    encryptionVault,
    chatCryptoKey,
    signOutUser,
  } = useAuth();
  const { language, setLanguage, t } = useLanguage();

  const [menuOpen, setMenuOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const langRef = useRef<HTMLDivElement>(null);

  const navItems: Array<{ id: Exclude<AppView, 'chat'>; label: string }> = isLiteMode
    ? [{ id: 'discover', label: t.navDiscover }]
    : [
        { id: 'discover', label: t.navDiscover },
        { id: 'chats', label: t.navChats },
        { id: 'studio', label: t.navStudio },
        { id: 'create', label: t.navCreate },
      ];

  const activeLangOption =
    LANGUAGE_OPTIONS.find((opt) => opt.code === language) ?? LANGUAGE_OPTIONS[0];

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
      if (langRef.current && !langRef.current.contains(event.target as Node)) {
        setLangMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <header className="sticky top-0 z-40 bg-[#0B0C0E]/92 backdrop-blur-md border-b border-white/[0.07]">
      <div className="max-w-[1360px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('discover')}
          className="text-lg font-semibold tracking-tight text-[#F4F5F7] hover:text-[#E5A93C] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C] rounded"
        >
          Lumina Tales
        </button>

        {/* Zone 2: 4 concise single-line nav links */}
        <nav
          aria-label="主導覽列"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {navItems.map((item) => {
            const isActive =
              activeView === item.id || (activeView === 'chat' && item.id === 'chats');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C] rounded ${
                  isActive
                    ? 'text-[#F4F5F7]'
                    : 'text-[#8F96A3] hover:text-[#F4F5F7]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 -bottom-[21px] h-[2px] bg-[#E5A93C]"
                  />
                )}
              </button>
            );
          })}
          {!isLiteMode && <PWAInstallButton variant="nav" />}
        </nav>

        {/* Zone 3: Free AI Engine + Language selector + Account / Login (Streamlined in Lite Mode) */}
        <div className="flex items-center gap-2 shrink-0">
          {!isLiteMode && (
            <button
              type="button"
              onClick={onOpenAiEngine}
              title="挑選 S / A / B / C 級免費 AI 引擎（零 API 消耗）"
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-[#E5A93C]/35 hover:border-[#E5A93C]/70 bg-[#131519] text-xs font-medium text-[#E5A93C] hover:bg-[#E5A93C]/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C]"
            >
              <Cpu className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.freeAiBtn}</span>
              <span className="px-1.5 py-0.5 rounded bg-[#E5A93C]/20 text-[10px] font-bold text-[#F6C85F]">
                {freeAiTier === 'API'
                  ? '專屬API'
                  : freeAiTier === 'CLOUD'
                    ? '雲端'
                    : `${freeAiTier}級`}
              </span>
            </button>
          )}

          {/* Language Selector */}
          <div className="relative" ref={langRef}>
            <button
              type="button"
              onClick={() => {
                setLangMenuOpen((prev) => !prev);
                setMenuOpen(false);
              }}
              aria-label={t.languageLabel}
              aria-expanded={langMenuOpen}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-white/10 hover:border-white/20 bg-[#131519] text-xs font-medium text-[#D1D5DB] hover:text-[#F4F5F7] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C]"
            >
              <Globe className="w-3.5 h-3.5 text-[#E5A93C]" />
              <span>{activeLangOption.shortLabel}</span>
            </button>

            {langMenuOpen && (
              <div
                role="menu"
                aria-label={t.languageLabel}
                className="absolute right-0 mt-2 w-40 bg-[#131519] border border-white/10 rounded-xl p-1.5 shadow-2xl z-50"
              >
                {LANGUAGE_OPTIONS.map((opt) => {
                  const active = opt.code === language;
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      onClick={() => {
                        setLanguage(opt.code);
                        setLangMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs rounded-lg transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#E5A93C]/15 text-[#E5A93C] font-semibold'
                          : 'text-[#D1D5DB] hover:text-[#F4F5F7] hover:bg-white/[0.06]'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div ref={menuRef}>
            {isLiteMode ? (
              <button
                type="button"
                onClick={onOpenHandbook}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#E5A93C] text-[#0B0C0E] rounded-lg hover:bg-[#F0BA52] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C]"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>簡易模式 · 權限手冊</span>
              </button>
            ) : !authReady ? (
              <div className="w-24 h-9 rounded-lg bg-white/[0.05] animate-pulse" />
            ) : user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen((prev) => !prev);
                    setLangMenuOpen(false);
                  }}
                  className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg border border-white/10 hover:border-white/20 bg-[#131519] text-sm text-[#F4F5F7] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C]"
                >
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName ?? '使用者頭像'}
                      referrerPolicy="no-referrer"
                      className="w-6 h-6 rounded-full object-cover"
                    />
                  ) : (
                    <UserIcon className="w-4 h-4 text-[#E5A93C]" />
                  )}
                  <span className="max-w-[110px] truncate text-xs font-medium">
                    {user.displayName || t.accountSignedIn}
                  </span>
                </button>

                {menuOpen && (
                  <div className="absolute right-0 mt-2 w-60 bg-[#131519] border border-white/10 rounded-xl p-3 shadow-2xl z-50">
                    <div className="px-2 pb-2.5 mb-2 border-b border-white/[0.07]">
                      <p className="text-sm font-medium text-[#F4F5F7] truncate">
                        {user.displayName || 'Lumina Traveler'}
                      </p>
                      <p className="text-xs text-[#8F96A3] truncate mt-0.5">
                        {user.email}
                      </p>
                      <p className="text-[11px] text-[#E5A93C] mt-1">
                        {storageMode === 'local' ? t.modeLocalShort : t.modeCloudShort}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenPreferences();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-[#D1D5DB] hover:text-[#F4F5F7] hover:bg-white/[0.06] rounded-lg transition-colors cursor-pointer mb-1"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 text-[#E5A93C]" />
                      <span>{t.menuPreferences}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenIntro();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-[#D1D5DB] hover:text-[#F4F5F7] hover:bg-white/[0.06] rounded-lg transition-colors cursor-pointer mb-1"
                    >
                      <HardDrive className="w-3.5 h-3.5 text-[#E5A93C]" />
                      <span>{t.menuIntroAndStorage}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenHandbook();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-[#D1D5DB] hover:text-[#F4F5F7] hover:bg-white/[0.06] rounded-lg transition-colors cursor-pointer mb-1"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-[#E5A93C]" />
                      <span>權限使用手冊</span>
                    </button>
                    {storageMode !== 'local' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onOpenEncryption();
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-[#D1D5DB] hover:text-[#F4F5F7] hover:bg-white/[0.06] rounded-lg transition-colors cursor-pointer mb-1"
                      >
                        {chatCryptoKey ? (
                          <ShieldCheck className="w-3.5 h-3.5 text-[#E5A93C]" />
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-[#E5A93C]" />
                        )}
                        <span>
                          {!encryptionVault
                            ? t.menuSetupVault
                            : chatCryptoKey
                              ? t.menuManageVault
                              : t.menuUnlockVault}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => {
                        setMenuOpen(false);
                        void signOutUser();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-[#D1D5DB] hover:text-[#F4F5F7] hover:bg-white/[0.06] rounded-lg transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{t.menuSignOut}</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                disabled={authBusy}
                onClick={onOpenIntro}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#E5A93C] text-[#0B0C0E] rounded-lg hover:bg-[#F0BA52] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C]"
              >
                {storageMode === 'local' ? (
                  <>
                    <HardDrive className="w-3.5 h-3.5" />
                    <span>{t.localModeLogin}</span>
                  </>
                ) : (
                  <>
                    <Info className="w-3.5 h-3.5" />
                    <span>{authBusy ? t.loggingIn : t.loginAndSettings}</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Compact mobile navigation row (hidden in Lite Mode since only Discover is active) */}
      {!isLiteMode && (
        <nav
          aria-label="行動版導覽列"
          className="flex md:hidden items-center justify-around border-t border-white/[0.06] px-2 h-11 text-xs font-medium"
        >
          {navItems.map((item) => {
            const isActive =
              activeView === item.id || (activeView === 'chat' && item.id === 'chats');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`px-2 py-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  isActive ? 'text-[#E5A93C]' : 'text-[#8F96A3]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <PWAInstallButton variant="nav" />
        </nav>
      )}
    </header>
  );
}
