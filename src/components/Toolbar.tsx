import { useEffect, useRef, useState } from 'react';
import {
  CalendarCheck,
  Check,
  Globe,
  LayoutGrid,
  LogOut,
  Monitor,
  Moon,
  PlayCircle,
  Settings,
  Shield,
  Shuffle,
  Sun,
  Users,
} from 'lucide-react';
import type { AppUser, LangCode, PovMode, SyncStatus, ThemeMode } from '../types/kelasku';

interface ToolbarProps {
  user: AppUser;
  isSuperAdmin: boolean;
  activeView: 'seating' | 'picker';
  onSwitchView: (view: 'seating' | 'picker') => void;
  pov: PovMode;
  onChangePov: (pov: PovMode) => void;
  lang: LangCode;
  onChangeLang: (lang: LangCode) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  syncStatus: SyncStatus;
  onShuffle: () => void;
  onOpenStudents: () => void;
  onOpenAttendance: () => void;
  onOpenSettings: () => void;
  onOpenClassSelector: () => void;
  onOpenSuperAdmin: () => void;
  onLogout: () => void;
  t: (key: string) => string;
}

const LANG_OPTIONS: Array<{ code: LangCode; label: string; short: string }> = [
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'id', label: 'Indonesia', short: 'ID' },
  { code: 'ja', label: '日本語', short: 'JA' },
];

export function Toolbar({
  user,
  isSuperAdmin,
  activeView,
  onSwitchView,
  pov,
  onChangePov,
  lang,
  onChangeLang,
  theme,
  onToggleTheme,
  syncStatus,
  onShuffle,
  onOpenStudents,
  onOpenAttendance,
  onOpenSettings,
  onOpenClassSelector,
  onOpenSuperAdmin,
  onLogout,
  t,
}: ToolbarProps) {
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const userWrapRef = useRef<HTMLDivElement>(null);
  const langWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (userWrapRef.current && !userWrapRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
      if (langWrapRef.current && !langWrapRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, []);

  const syncText =
    syncStatus === 'syncing'
      ? t('sync_saving')
      : syncStatus === 'error'
        ? t('sync_error')
        : syncStatus === 'offline'
          ? t('sync_offline')
          : t('sync_saved');

  const syncColor =
    syncStatus === 'syncing'
      ? 'text-[#ca8a04]'
      : syncStatus === 'error' || syncStatus === 'offline'
        ? 'text-[#dc2626]'
        : 'text-[#16a34a]';

  const initial = (user.displayName || user.email || '?').charAt(0).toUpperCase();

  return (
    <>
      <header className="fixed top-0 left-0 right-0 h-14 md:h-16 bg-[var(--bg-toolbar)] border-b border-[var(--border-primary)] z-[100] px-3.5 md:px-5 flex items-center justify-between gap-3 shadow-xs">
        {/* Left: Brand + User Menu + Live Sync */}
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="font-display text-2xl font-bold text-[var(--text-primary)] leading-none whitespace-nowrap">
            Kelas<span className="text-[var(--accent-primary)]">Ku</span>
          </span>

          <span className={`hidden sm:inline-block text-xs font-medium whitespace-nowrap ${syncColor}`}>
            · {syncText}
          </span>

          {/* User Avatar & Dropdown */}
          <div className="relative" ref={userWrapRef}>
            <button
              type="button"
              onClick={() => setUserMenuOpen((v) => !v)}
              aria-label="Menu akun pengguna"
              aria-expanded={userMenuOpen}
              className={`relative w-9 h-9 rounded-full border bg-[var(--bg-secondary)] flex items-center justify-center cursor-pointer transition-colors ${
                isSuperAdmin
                  ? 'border-[var(--accent-purple)] ring-2 ring-[var(--accent-purple)]/20'
                  : 'border-[var(--border-primary)] hover:border-[var(--accent-primary)]'
              }`}
            >
              <span className="w-full h-full rounded-full overflow-hidden flex items-center justify-center">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Avatar pengguna'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-sm font-bold text-[var(--accent-primary)]">{initial}</span>
                )}
              </span>
              {isSuperAdmin && (
                <span
                  aria-hidden="true"
                  title="Superadmin"
                  className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[var(--accent-purple)] text-white flex items-center justify-center ring-2 ring-[var(--bg-toolbar)]"
                >
                  <Shield className="w-2.5 h-2.5" />
                </span>
              )}
            </button>

            {userMenuOpen && (
              <div className="absolute top-[calc(100%+8px)] left-0 min-w-[230px] rounded-2xl bg-[var(--bg-card)] border border-[var(--border-primary)] shadow-xl p-2 z-[300]">
                <div className="px-2.5 py-2.5 border-b border-[var(--border-primary)] mb-1.5">
                  <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                    {user.displayName || user.email || 'Pengguna'}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">{user.email}</p>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    {isSuperAdmin ? (
                      <p className="text-[11px] font-bold text-[var(--accent-purple)] flex items-center gap-1">
                        <Shield className="w-3 h-3" />
                        Superadmin
                      </p>
                    ) : (
                      <span />
                    )}
                    <span className={`sm:hidden text-[11px] font-medium ${syncColor}`}>
                      · {syncText}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    onOpenClassSelector();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors text-left"
                >
                  <Monitor className="w-4 h-4 shrink-0" />
                  <span>Ganti Kelas</span>
                </button>

                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      onOpenSuperAdmin();
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm font-semibold text-[var(--accent-purple)] hover:bg-violet-500/10 cursor-pointer transition-colors text-left"
                  >
                    <Shield className="w-4 h-4 shrink-0" />
                    <span>Panel Superadmin</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    onLogout();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm font-medium text-[var(--text-secondary)] hover:bg-red-500/10 hover:text-[#dc2626] cursor-pointer transition-colors text-left"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>Keluar</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Center: View Switcher (Tablet & Desktop) */}
        <nav aria-label="Navigasi tampilan" className="hidden md:flex items-center">
          <div className="flex p-1 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-primary)] gap-1">
            <button
              type="button"
              onClick={() => onSwitchView('seating')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                activeView === 'seating'
                  ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t('tab_seating')}
            </button>
            <button
              type="button"
              onClick={() => onSwitchView('picker')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                activeView === 'picker'
                  ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t('tab_picker')}
            </button>
          </div>
        </nav>

        {/* Right: Actions */}
        <div className="flex items-center gap-1.5 md:gap-2 shrink-0">
          {/* POV Segmented Toggle (Desktop) */}
          <div className="hidden xl:flex p-1 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-primary)] gap-0.5">
            <button
              type="button"
              onClick={() => onChangePov('teacher')}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                pov === 'teacher'
                  ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t('pov_teacher')}
            </button>
            <button
              type="button"
              onClick={() => onChangePov('student')}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                pov === 'student'
                  ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t('pov_student')}
            </button>
          </div>

          <button
            type="button"
            onClick={onShuffle}
            className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-dark)] text-white text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>{t('btn_shuffle')}</span>
          </button>

          <button
            type="button"
            onClick={onOpenStudents}
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-card)] text-[var(--text-primary)] text-xs font-medium whitespace-nowrap cursor-pointer transition-colors"
          >
            <Users className="w-3.5 h-3.5" />
            <span>{t('btn_students')}</span>
          </button>

          <button
            type="button"
            onClick={onOpenAttendance}
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-card)] text-[var(--text-primary)] text-xs font-medium whitespace-nowrap cursor-pointer transition-colors"
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            <span>{t('btn_attendance')}</span>
          </button>

          {/* Language Picker */}
          <div className="relative" ref={langWrapRef}>
            <button
              type="button"
              onClick={() => setLangMenuOpen((v) => !v)}
              aria-label="Ubah bahasa"
              aria-expanded={langMenuOpen}
              className="w-9 h-9 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer transition-colors"
            >
              <Globe className="w-4 h-4" />
            </button>
            {langMenuOpen && (
              <div className="absolute top-[calc(100%+8px)] right-0 min-w-[144px] rounded-xl bg-[var(--bg-card)] border border-[var(--border-primary)] shadow-lg p-1.5 z-[250]">
                {LANG_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => {
                      onChangeLang(opt.code);
                      setLangMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                      lang === opt.code
                        ? 'bg-[var(--bg-secondary)] text-[var(--accent-primary)] font-semibold'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span>
                      {opt.short} · {opt.label}
                    </span>
                    {lang === opt.code && <Check className="w-3.5 h-3.5" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
            className="w-9 h-9 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={t('btn_settings')}
            className="w-9 h-9 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer transition-colors"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navigasi bawah seluler"
        className="md:hidden fixed bottom-0 left-0 right-0 bg-[var(--bg-toolbar)] border-t border-[var(--border-primary)] z-[100] px-2 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="flex items-center justify-around h-14">
          <button
            type="button"
            onClick={() => onSwitchView('seating')}
            className={`flex flex-col items-center gap-0.5 px-2.5 py-1.5 text-[10px] font-semibold cursor-pointer ${
              activeView === 'seating' ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'
            }`}
          >
            <LayoutGrid className="w-5 h-5" />
            <span>{t('tab_seating')}</span>
          </button>
          <button
            type="button"
            onClick={() => onSwitchView('picker')}
            className={`flex flex-col items-center gap-0.5 px-2.5 py-1.5 text-[10px] font-semibold cursor-pointer ${
              activeView === 'picker' ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'
            }`}
          >
            <PlayCircle className="w-5 h-5" />
            <span>{t('tab_picker')}</span>
          </button>
          <button
            type="button"
            onClick={onShuffle}
            className="flex flex-col items-center gap-0.5 px-2.5 py-1.5 text-[10px] font-semibold text-[var(--text-muted)] active:text-[var(--accent-primary)] cursor-pointer"
          >
            <Shuffle className="w-5 h-5" />
            <span>{t('btn_shuffle')}</span>
          </button>
          <button
            type="button"
            onClick={onOpenAttendance}
            className="flex flex-col items-center gap-0.5 px-2.5 py-1.5 text-[10px] font-semibold text-[var(--text-muted)] active:text-[var(--accent-primary)] cursor-pointer"
          >
            <CalendarCheck className="w-5 h-5" />
            <span>{t('btn_attendance')}</span>
          </button>
          <button
            type="button"
            onClick={onOpenStudents}
            className="flex flex-col items-center gap-0.5 px-2.5 py-1.5 text-[10px] font-semibold text-[var(--text-muted)] active:text-[var(--accent-primary)] cursor-pointer"
          >
            <Users className="w-5 h-5" />
            <span>{t('btn_students')}</span>
          </button>
        </div>
      </nav>
    </>
  );
}
