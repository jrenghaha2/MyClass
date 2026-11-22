import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { Eye, EyeOff, Grid3X3, ShieldCheck } from 'lucide-react';
import { auth, friendlyAuthError, googleProvider } from '../config/firebase';

export function LoginScreen() {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [showRegPass, setShowRegPass] = useState(false);
  const [showRegConfirm, setShowRegConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );

  const switchTab = (next: 'login' | 'register') => {
    setTab(next);
    setFeedback(null);
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setFeedback({ type: 'error', text: 'Isi email dan password!' });
      return;
    }
    setLoading(true);
    setFeedback(null);
    try {
      await signInWithEmailAndPassword(auth, cleanEmail, password);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      setFeedback({ type: 'error', text: friendlyAuthError(code) });
    } finally {
      setLoading(false);
    }
  };

  const handleEmailRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = regName.trim();
    const cleanEmail = regEmail.trim();
    if (!cleanName) {
      setFeedback({ type: 'error', text: 'Isi nama lengkap!' });
      return;
    }
    if (!cleanEmail) {
      setFeedback({ type: 'error', text: 'Isi email!' });
      return;
    }
    if (regPassword.length < 6) {
      setFeedback({ type: 'error', text: 'Password min. 6 karakter.' });
      return;
    }
    if (regPassword !== regConfirm) {
      setFeedback({ type: 'error', text: 'Password tidak cocok!' });
      return;
    }
    setLoading(true);
    setFeedback(null);
    try {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, regPassword);
      await updateProfile(cred.user, { displayName: cleanName });
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // non-fatal if email verification rate-limited
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      setFeedback({ type: 'error', text: friendlyAuthError(code) });
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setFeedback({ type: 'error', text: 'Isi email kamu dulu, lalu klik "Lupa password?"' });
      return;
    }
    setLoading(true);
    setFeedback(null);
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setFeedback({
        type: 'success',
        text: `Link reset password dikirim ke ${cleanEmail}. Cek inbox & folder spam kamu!`,
      });
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      setFeedback({ type: 'error', text: friendlyAuthError(code) });
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    setFeedback(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      setFeedback({ type: 'error', text: friendlyAuthError(code) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-5">
      <div className="w-full max-w-[420px] rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] px-8 py-10 shadow-xl text-center">
        <div className="w-14 h-14 rounded-2xl bg-[var(--accent-primary)] text-white flex items-center justify-center mx-auto mb-4 shadow-md">
          <Grid3X3 className="w-7 h-7" />
        </div>

        <h1 className="font-display text-4xl font-bold text-[var(--text-primary)] leading-none mb-1.5">
          Kelas<span className="text-[var(--accent-primary)]">Ku</span>
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mb-7">
          Denah tempat duduk, acak nama, absensi &amp; rekap nilai.
        </p>

        {/* Login / Register Segmented Tabs */}
        <div
          role="tablist"
          aria-label="Autentikasi"
          className="flex p-1 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-primary)] mb-5 gap-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'login'}
            onClick={() => switchTab('login')}
            className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
              tab === 'login'
                ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Masuk
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'register'}
            onClick={() => switchTab('register')}
            className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
              tab === 'register'
                ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Daftar
          </button>
        </div>

        {feedback && (
          <div
            role="alert"
            className={`text-left text-xs rounded-xl px-3.5 py-2.5 mb-4 border ${
              feedback.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-[#16a34a]'
                : 'bg-red-500/10 border-red-500/30 text-[#dc2626]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {tab === 'login' ? (
          <form onSubmit={handleEmailLogin} className="space-y-2.5 text-left" noValidate>
            <div>
              <label htmlFor="login-email" className="sr-only">
                Email
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
            </div>
            <div className="relative">
              <label htmlFor="login-password" className="sr-only">
                Password
              </label>
              <input
                id="login-password"
                type={showLoginPass ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 pr-11 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
              <button
                type="button"
                onClick={() => setShowLoginPass((v) => !v)}
                aria-label={showLoginPass ? 'Sembunyikan password' : 'Tampilkan password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1 cursor-pointer"
              >
                {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleForgotPassword}
                disabled={loading}
                className="text-xs text-[var(--accent-secondary)] hover:underline cursor-pointer"
              >
                Lupa password?
              </button>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-dark)] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {loading ? 'Memproses...' : 'Masuk'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleEmailRegister} className="space-y-2.5 text-left" noValidate>
            <div>
              <label htmlFor="reg-name" className="sr-only">
                Nama lengkap
              </label>
              <input
                id="reg-name"
                type="text"
                autoComplete="name"
                placeholder="Nama lengkap"
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
            </div>
            <div>
              <label htmlFor="reg-email" className="sr-only">
                Email
              </label>
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                placeholder="Email"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
            </div>
            <div className="relative">
              <label htmlFor="reg-password" className="sr-only">
                Password
              </label>
              <input
                id="reg-password"
                type={showRegPass ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Password (min. 6 karakter)"
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 pr-11 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
              <button
                type="button"
                onClick={() => setShowRegPass((v) => !v)}
                aria-label={showRegPass ? 'Sembunyikan password' : 'Tampilkan password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1 cursor-pointer"
              >
                {showRegPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <div className="relative">
              <label htmlFor="reg-confirm" className="sr-only">
                Konfirmasi password
              </label>
              <input
                id="reg-confirm"
                type={showRegConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Konfirmasi password"
                value={regConfirm}
                onChange={(e) => setRegConfirm(e.target.value)}
                className="w-full px-3.5 py-2.5 pr-11 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
              <button
                type="button"
                onClick={() => setShowRegConfirm((v) => !v)}
                aria-label={showRegConfirm ? 'Sembunyikan konfirmasi password' : 'Tampilkan konfirmasi password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1 cursor-pointer"
              >
                {showRegConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-dark)] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {loading ? 'Mendaftar...' : 'Daftar'}
            </button>
          </form>
        )}

        <div className="flex items-center gap-3 my-5 text-xs text-[var(--text-muted)]">
          <span className="flex-1 h-px bg-[var(--border-primary)]" />
          <span>atau</span>
          <span className="flex-1 h-px bg-[var(--border-primary)]" />
        </div>

        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={loading}
          className="w-full flex items-center justify-center gap-3 py-2.5 px-4 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] hover:bg-[var(--bg-secondary)] text-sm font-semibold text-[var(--text-primary)] transition-colors cursor-pointer disabled:opacity-60"
        >
          <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
            <path
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              fill="#4285F4"
            />
            <path
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              fill="#34A853"
            />
            <path
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
              fill="#FBBC05"
            />
            <path
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              fill="#EA4335"
            />
          </svg>
          Lanjut dengan Google
        </button>

        <div className="mt-6 pt-4 border-t border-[var(--border-primary)] flex items-center justify-center gap-1.5 text-[11px] text-[var(--text-muted)]">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-[#16a34a]" />
          <span>Sesi login khusus KelasKu · terpisah dari aplikasi lain</span>
        </div>
      </div>
    </div>
  );
}
