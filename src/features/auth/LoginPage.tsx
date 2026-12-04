/**
 * Halaman Login Online Supabase (`src/features/auth/LoginPage.tsx`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 3.1, Bab 10.4, & `2-ui-ux-spec.md` Bab 3.1.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * 1. Deteksi Mode Incognito / Private Browsing: Sebelum kasir bisa masuk, halaman
 *    memeriksa `storageHealth.isIncognitoLikely`. Jika terdeteksi mode Incognito,
 *    banner merah memblokir login agar kasir tidak pernah bertransaksi dengan risiko
 *    seluruh nota offline hilang saat tab ditutup.
 * 2. Login Online 1x per Perangkat: Setelah verifikasi Supabase berhasil, user
 *    langsung diarahkan untuk membuat PIN 6-Digit lokal (jika belum punya) atau
 *    langsung masuk ke layar utama (jika sebelumnya login ulang karena lupa/terkunci PIN).
 */
import { useState, type FC, type FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Eye,
  EyeOff,
  LockKeyhole,
  WifiOff,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { BfcLogoMark, Button, Card, Input } from '@/components/atoms';
import { loginOnlineWithSupabase } from '@/features/auth/authService';
import { isSupabaseConfigured } from '@/services/supabase/client';
import { useAuthStore } from '@/stores/useAuthStore';
import { useNetworkStore } from '@/stores/useNetworkStore';

export const LoginPage: FC = () => {
  const navigate = useNavigate();
  const networkStatus = useNetworkStore((s) => s.status);
  const storageHealth = useAuthStore((s) => s.storageHealth);
  const localAuth = useAuthStore((s) => s.localAuth);
  const completeOnlineLogin = useAuthStore((s) => s.completeOnlineLogin);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isIncognitoBlocked = Boolean(storageHealth?.isIncognitoLikely);
  const isOffline = networkStatus === 'offline';
  const supabaseReady = isSupabaseConfigured();

  const canReturnToPin =
    Boolean(localAuth?.pin_hash && localAuth?.pin_salt) && !localAuth?.is_locked;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isIncognitoBlocked) return;

    setErrorMessage(null);
    setSubmitting(true);

    try {
      const { profile, localRecord } = await loginOnlineWithSupabase(
        email,
        password
      );
      completeOnlineLogin(localRecord);
      toast.success(`Login berhasil. Selamat datang, ${profile.full_name}!`);

      if (localRecord.pin_hash && localRecord.pin_salt) {
        navigate(profile.role === 'owner' ? '/dashboard' : '/pos', {
          replace: true,
        });
      } else {
        navigate('/setup-pin', { replace: true });
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal masuk. Coba beberapa saat lagi.';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col justify-between px-5 py-6">
      <div className="space-y-4">
        {/* Header Branding BFC */}
        <div className="flex flex-col items-center text-center pt-2">
          <BfcLogoMark size={56} />
          <h1 className="text-[20px] font-extrabold text-text-primary mt-3 tracking-tight">
            BFC — Bosse Fried Chicken
          </h1>
          <p className="text-[13px] text-text-secondary font-medium mt-0.5">
            Login Perangkat Internal (Owner &amp; Kasir)
          </p>
        </div>

        {/* Blokir Keras jika Mode Incognito / Private Terdeteksi */}
        {isIncognitoBlocked && (
          <div
            role="alert"
            className="rounded-xl bg-danger-bg border border-danger-fg/40 p-3.5 text-danger-fg flex items-start gap-2.5"
          >
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="text-[12.5px] leading-snug space-y-1">
              <p className="font-extrabold">
                Mode Incognito / Private Terdeteksi!
              </p>
              <p>
                Aplikasi POS diblokir di mode Private karena data transaksi
                offline akan terhapus otomatis saat tab ditutup. Buka aplikasi di
                browser Chrome normal.
              </p>
            </div>
          </div>
        )}

        {/* Peringatan jika penyimpanan perangkat hampir penuh (>= 80%) */}
        {storageHealth?.isNearLimit && !isIncognitoBlocked && (
          <div
            role="status"
            className="rounded-xl bg-warning-bg border border-bfc-gold p-3 text-warning-fg flex items-start gap-2"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="text-[12px] font-semibold leading-snug">
              Penyimpanan HP terpakai {storageHealth.usagePercent}%. Segera
              sinkronkan antrean dan kosongkan ruang perangkat.
            </p>
          </div>
        )}

        {/* Info jika internet sedang mati saat mencoba login perangkat baru */}
        {isOffline && (
          <div className="rounded-xl bg-warning-bg border border-bfc-gold p-3 text-warning-fg flex items-start gap-2">
            <WifiOff className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="text-[12px] font-semibold leading-snug">
              Koneksi internet terputus. Login pertama kali memerlukan internet
              untuk memverifikasi akun ke Supabase.
            </p>
          </div>
        )}

        {!supabaseReady && (
          <div className="rounded-xl bg-info-bg border border-info-fg/30 p-3 text-info-fg text-[12px] font-semibold leading-snug">
            Supabase belum dikonfigurasi pada <code>.env.local</code>. Isi{' '}
            <code>VITE_SUPABASE_URL</code> &amp;{' '}
            <code>VITE_SUPABASE_ANON_KEY</code> lalu restart dev server.
          </div>
        )}

        {/* Form Login */}
        <Card className="p-4">
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="login-email"
                className="block text-[12.5px] font-bold text-text-primary"
              >
                Email Akun
              </label>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                disabled={isIncognitoBlocked || submitting}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="kasir@bfc.id"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="login-password"
                className="block text-[12.5px] font-bold text-text-primary"
              >
                Password
              </label>
              <div className="relative flex items-center">
                <Input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  disabled={isIncognitoBlocked || submitting}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password akun"
                  className="pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? 'Sembunyikan password' : 'Lihat password'
                  }
                  className="absolute right-1.5 w-10 h-10 rounded-lg flex items-center justify-center text-text-muted hover:text-text-primary cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="rounded-lg bg-danger-bg text-danger-fg px-3 py-2 text-[12px] font-bold"
              >
                {errorMessage}
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              disabled={isIncognitoBlocked || submitting || isOffline}
            >
              <LockKeyhole className="w-4 h-4" />
              <span>{submitting ? 'Memverifikasi...' : 'Masuk ke POS BFC'}</span>
            </Button>
          </form>
        </Card>

        {canReturnToPin && (
          <Button
            variant="outline"
            className="w-full"
            onClick={() => navigate('/pin')}
          >
            Kembali ke Layar PIN ({localAuth?.full_name})
          </Button>
        )}
      </div>

      <p className="text-center text-[11.5px] text-text-muted pt-4 leading-relaxed">
        Login online hanya diperlukan 1 kali pada perangkat baru. Setelah itu,
        Anda dapat masuk menggunakan PIN 6-Digit meski tanpa internet.
      </p>
    </div>
  );
};
