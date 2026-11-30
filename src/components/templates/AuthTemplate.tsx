import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { BrandMark } from '../atoms/BrandMark';

export type AuthMode = 'login' | 'register' | 'forgot' | 'reset';

interface AuthTemplateProps {
  mode: AuthMode;
  email: string;
  password: string;
  confirmPassword: string;
  username: string;
  error: string | null;
  notice: string | null;
  submitting: boolean;
  onModeChange: (mode: AuthMode) => void;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onConfirmPasswordChange: (value: string) => void;
  onUsernameChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onGoogleLogin: () => void;
}

const RATE_LIMIT_STORAGE_KEY = 'biolink_auth_rate_limit_until';
const RATE_LIMIT_DURATION_MS = 60 * 60 * 1000; // 1 jam

const getPasswordStrength = (password: string) => {
  const checks = [
    password.length >= 6,
    /[A-Z]/.test(password),
    /[0-9]/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ];
  const score = checks.filter(Boolean).length;

  if (password.length === 0) {
    return { percent: 0, label: '', barColor: 'bg-slate-200', textColor: 'text-slate-400' };
  }
  if (score <= 2) {
    return { percent: 33, label: 'Kurang', barColor: 'bg-rose-500', textColor: 'text-rose-600' };
  }
  if (score === 3) {
    return { percent: 67, label: 'Aman', barColor: 'bg-amber-500', textColor: 'text-amber-600' };
  }
  return {
    percent: 100,
    label: 'Sangat aman',
    barColor: 'bg-emerald-500',
    textColor: 'text-emerald-600',
  };
};

const isRateLimitError = (rawError: string | null) => {
  if (!rawError) return false;
  const lower = rawError.toLowerCase();
  return (
    lower.includes('rate limit') ||
    lower.includes('too many requests') ||
    lower.includes('over_email_send_rate_limit')
  );
};

const formatRemainingTime = (ms: number) => {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
};

export const AuthTemplate: React.FC<AuthTemplateProps> = ({
  mode,
  email,
  password,
  confirmPassword,
  username,
  error,
  notice,
  submitting,
  onModeChange,
  onEmailChange,
  onPasswordChange,
  onConfirmPasswordChange,
  onUsernameChange,
  onSubmit,
  onGoogleLogin,
}) => {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [rateLimitUntil, setRateLimitUntil] = useState<number | null>(() => {
    try {
      const saved = localStorage.getItem(RATE_LIMIT_STORAGE_KEY);
      if (!saved) return null;
      const parsed = Number(saved);
      return Number.isFinite(parsed) && parsed > Date.now() ? parsed : null;
    } catch {
      return null;
    }
  });
  const [now, setNow] = useState(() => Date.now());

  const strength = getPasswordStrength(password);
  const isEmailSendingMode = mode === 'register' || mode === 'forgot';
  const rateLimitTriggered = isEmailSendingMode && isRateLimitError(error);

  useEffect(() => {
    if (!rateLimitTriggered) return;

    setRateLimitUntil((prev) => {
      if (prev && prev > Date.now()) return prev;
      const target = Date.now() + RATE_LIMIT_DURATION_MS;
      try {
        localStorage.setItem(RATE_LIMIT_STORAGE_KEY, String(target));
      } catch {
        // Abaikan jika storage tidak tersedia
      }
      return target;
    });
    setNow(Date.now());
  }, [rateLimitTriggered, error]);

  useEffect(() => {
    if (!rateLimitUntil) return;

    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= rateLimitUntil) {
        setRateLimitUntil(null);
        try {
          localStorage.removeItem(RATE_LIMIT_STORAGE_KEY);
        } catch {
          // Abaikan jika storage tidak tersedia
        }
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [rateLimitUntil]);

  const remainingMs = rateLimitUntil ? Math.max(0, rateLimitUntil - now) : 0;
  const isCooldownActive = isEmailSendingMode && remainingMs > 0;

  const displayError =
    rateLimitTriggered || isCooldownActive
      ? isCooldownActive
        ? `IP telah mencapai limit, tunggu ${formatRemainingTime(remainingMs)}`
        : 'IP telah mencapai limit, tunggu 1 jam.'
      : isRateLimitError(error)
        ? 'Terlalu banyak percobaan login, coba beberapa saat lagi.'
        : error;

  const handleSwitchMode = (nextMode: AuthMode) => {
    setShowPassword(false);
    setShowConfirmPassword(false);
    onModeChange(nextMode);
  };

  const titleText =
    mode === 'login'
      ? 'Masuk ke akun Anda'
      : mode === 'register'
        ? 'Buat akun BioLink'
        : mode === 'forgot'
          ? 'Reset kata sandi'
          : 'Buat kata sandi baru';

  const subtitleText =
    mode === 'login'
      ? 'Kelola semua tautan, profil, dan tampilan halaman bio dalam satu tempat.'
      : mode === 'register'
        ? 'Mulai bangun halaman bio personal Anda dalam hitungan detik.'
        : mode === 'forgot'
          ? 'Masukkan email terdaftar Anda, kami akan mengirimkan tautan untuk mengatur ulang kata sandi.'
          : 'Masukkan kata sandi baru untuk mengamankan kembali akun BioLink Anda.';

  const submitText =
    mode === 'login'
      ? 'Masuk ke Dashboard'
      : mode === 'register'
        ? 'Daftar & Lanjutkan'
        : mode === 'forgot'
          ? 'Kirim Tautan Reset'
          : 'Simpan Kata Sandi Baru';

  return (
    <div className="min-h-screen bg-white text-slate-900 grid grid-cols-1 lg:grid-cols-2">
      {/* LEFT BRAND PANEL */}
      <div className="hidden lg:flex flex-col justify-between bg-[#F8FAFC] border-r border-slate-200/80 p-12">
        <BrandMark />

        <div className="max-w-md space-y-4">
          <h1 className="text-4xl font-bold tracking-tight text-slate-900 leading-tight">
            Satu tautan praktis untuk seluruh identitas digital Anda.
          </h1>
          <p className="text-base text-slate-500 leading-relaxed">
            BioLink membantu menyatukan portofolio, media sosial, dan produk Anda dalam satu
            halaman bio yang cepat, bersih, dan mudah dikustomisasi.
          </p>
        </div>

        <div className="text-xs text-slate-400">
          &copy; {new Date().getFullYear()} BioLink
        </div>
      </div>

      {/* RIGHT AUTH FORM PANEL */}
      <div className="flex flex-col justify-between p-6 sm:p-10">
        <div className="flex items-center justify-between max-w-md w-full mx-auto">
          <a
            href="/"
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Beranda</span>
          </a>
          <div className="lg:hidden">
            <BrandMark />
          </div>
        </div>

        <div className="w-full max-w-md mx-auto my-auto py-8">
          <div className="bg-white border border-slate-200 rounded-[32px] p-6 sm:p-8 shadow-2xs space-y-6">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">{titleText}</h2>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">{subtitleText}</p>
            </div>

            {displayError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl px-4 py-3 text-xs leading-relaxed"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="tabular-nums font-medium">{displayError}</span>
              </div>
            )}

            {notice && (
              <div
                role="status"
                className="flex items-start gap-2.5 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-2xl px-4 py-3 text-xs leading-relaxed"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{notice}</span>
              </div>
            )}

            <form onSubmit={onSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Username <span className="text-slate-400 font-normal">(Opsional)</span>
                  </label>
                  <input
                    type="text"
                    maxLength={30}
                    value={username}
                    onChange={(e) =>
                      onUsernameChange(
                        e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''),
                      )
                    }
                    placeholder="Kosongkan untuk otomatis (misal: user5919)"
                    className="w-full bg-white border border-slate-200 rounded-2xl px-4 py-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-sky-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1.5">
                    Menjadi nama akun &amp; prefix URL: biolink.perdafos.my.id/
                    <span className="text-slate-600 font-medium">
                      {username.trim() || 'user5919'}
                    </span>
                    /...
                  </p>
                </div>
              )}

              {(mode === 'login' || mode === 'register' || mode === 'forgot') && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Email Akun
                  </label>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => onEmailChange(e.target.value)}
                    placeholder="nama@email.com"
                    className="w-full bg-white border border-slate-200 rounded-2xl px-4 py-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-sky-500"
                  />
                </div>
              )}

              {(mode === 'login' || mode === 'register' || mode === 'reset') && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-700">
                      {mode === 'reset' ? 'Kata Sandi Baru' : 'Kata Sandi'}
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => handleSwitchMode('forgot')}
                        className="text-xs font-semibold text-sky-600 hover:text-sky-700 cursor-pointer"
                      >
                        Lupa password?
                      </button>
                    )}
                  </div>

                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => onPasswordChange(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      className="w-full bg-white border border-slate-200 rounded-2xl pl-4 pr-11 py-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-sky-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      title={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>

                  {(mode === 'register' || mode === 'reset') && password.length > 0 && (
                    <div className="mt-2.5 flex items-center gap-2.5">
                      <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          style={{ width: `${strength.percent}%` }}
                          className={`h-full rounded-full transition-all duration-300 ${strength.barColor}`}
                        />
                      </div>
                      <span className={`text-[11px] font-semibold shrink-0 ${strength.textColor}`}>
                        {strength.label}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {mode === 'reset' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Konfirmasi Kata Sandi Baru
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => onConfirmPasswordChange(e.target.value)}
                      placeholder="Ulangi kata sandi baru"
                      className="w-full bg-white border border-slate-200 rounded-2xl pl-4 pr-11 py-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-sky-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword
                          ? 'Sembunyikan konfirmasi kata sandi'
                          : 'Lihat konfirmasi kata sandi'
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || isCooldownActive}
                className="w-full bg-sky-500 hover:bg-sky-600 disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold text-sm py-3.5 rounded-full transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span className="tabular-nums">
                  {submitting
                    ? 'Memproses...'
                    : isCooldownActive
                      ? `Tunggu ${formatRemainingTime(remainingMs)}`
                      : submitText}
                </span>
              </button>
            </form>

            {(mode === 'login' || mode === 'register') && (
              <>
                <button
                  type="button"
                  onClick={onGoogleLogin}
                  disabled={submitting}
                  className="w-full bg-white hover:bg-slate-50 disabled:opacity-60 border border-slate-200 text-slate-800 font-semibold text-sm py-3 rounded-full transition-colors flex items-center justify-center gap-2.5 cursor-pointer"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                  <span>Lanjutkan dengan Google</span>
                </button>

                <div className="relative flex items-center justify-center">
                  <div className="border-t border-slate-200 w-full" />
                  <span className="bg-white px-3 text-[11px] text-slate-400 shrink-0">
                    {mode === 'login' ? 'Baru di sini?' : 'Sudah punya akun?'}
                  </span>
                  <div className="border-t border-slate-200 w-full" />
                </div>

                <button
                  type="button"
                  onClick={() => handleSwitchMode(mode === 'login' ? 'register' : 'login')}
                  className="w-full bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-semibold text-sm py-3 rounded-full transition-colors cursor-pointer"
                >
                  {mode === 'login' ? 'Buat Akun Baru' : 'Masuk ke Akun'}
                </button>
              </>
            )}

            {(mode === 'forgot' || mode === 'reset') && (
              <button
                type="button"
                onClick={() => handleSwitchMode('login')}
                className="w-full bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-semibold text-sm py-3 rounded-full transition-colors cursor-pointer"
              >
                Kembali ke Halaman Masuk
              </button>
            )}
          </div>
        </div>

        <div className="h-4" />
      </div>
    </div>
  );
};