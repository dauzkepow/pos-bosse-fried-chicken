/**
 * Halaman Buka Kunci PIN 6-Digit Offline (`src/features/auth/PinLockPage.tsx`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 3.1, Bab 10.3 & `2-ui-ux-spec.md` Screen 1.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * 1. Bekerja 100% tanpa internet dengan memverifikasi input terhadap `pin_hash` &
 *    `pin_salt` di IndexedDB (`verifyLocalPin`).
 * 2. Tidak menyertakan PIN demo atau tombol pintasan bypass — seluruh verifikasi
 *    nyata lewat PBKDF2 dan menghitung sisa percobaan dari `local_auth.failed_attempts`.
 * 3. Begitu gagal 5x berturut-turut, keypad diganti kartu merah terkunci dan kasir
 *    wajib login ulang secara online via Supabase Auth.
 */
import { useState, type FC } from 'react';
import { AlertCircle, Lock, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { BfcLogoMark, Button, PinInput } from '@/components/atoms';
import { verifyLocalPin } from '@/features/auth/authService';
import { PinKeypad } from '@/features/auth/PinKeypad';
import { MAX_PIN_ATTEMPTS, PIN_LENGTH } from '@/lib/crypto';
import { useAuthStore } from '@/stores/useAuthStore';

export const PinLockPage: FC = () => {
  const navigate = useNavigate();
  const localAuth = useAuthStore((s) => s.localAuth);
  const storageHealth = useAuthStore((s) => s.storageHealth);
  const completePinUnlock = useAuthStore((s) => s.completePinUnlock);
  const updateLocalAuthCache = useAuthStore((s) => s.updateLocalAuthCache);

  const [pinValue, setPinValue] = useState('');
  const [shake, setShake] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const failedAttempts = localAuth?.failed_attempts ?? 0;
  const isLocked = Boolean(
    localAuth?.is_locked || failedAttempts >= MAX_PIN_ATTEMPTS
  );
  const remainingAttempts = Math.max(0, MAX_PIN_ATTEMPTS - failedAttempts);
  const isIncognitoBlocked = Boolean(storageHealth?.isIncognitoLikely);

  const handleDigit = async (digit: string) => {
    if (isLocked || verifying || shake || isIncognitoBlocked) return;
    const next = (pinValue + digit).slice(0, PIN_LENGTH);
    setPinValue(next);

    if (next.length === PIN_LENGTH) {
      setVerifying(true);
      try {
        const result = await verifyLocalPin(next);
        if (result.ok) {
          completePinUnlock(result.record);
          toast.success(`Selamat bertugas, ${result.record.full_name}!`);
          navigate(result.record.role === 'owner' ? '/dashboard' : '/pos', {
            replace: true,
          });
          return;
        }

        // Perbarui cache lokal di Zustand agar hitungan sisa percobaan & lock langsung sinkron
        if (localAuth) {
          updateLocalAuthCache({
            ...localAuth,
            failed_attempts: result.locked
              ? MAX_PIN_ATTEMPTS
              : MAX_PIN_ATTEMPTS - result.remainingAttempts,
            is_locked: result.locked,
          });
        }

        setShake(true);
        setTimeout(() => {
          setShake(false);
          setPinValue('');
        }, 420);

        if (result.locked) {
          toast.error('5x salah PIN. Akun lokal dikunci demi keamanan.');
        }
      } finally {
        setVerifying(false);
      }
    }
  };

  const handleBackspace = () => {
    if (verifying || isLocked) return;
    setPinValue((prev) => prev.slice(0, -1));
  };

  return (
    <div className="flex flex-col flex-1 justify-between px-5 py-6">
      <div className="flex flex-col items-center text-center pt-3">
        <BfcLogoMark size={56} />
        <h1 className="text-[18px] font-extrabold text-text-primary mt-3 tracking-tight">
          BFC — Bosse Fried Chicken
        </h1>
        <p className="text-[13px] text-text-secondary font-medium mt-0.5">
          Halo,{' '}
          <span className="font-bold text-text-primary">
            {localAuth?.full_name ?? 'Pengguna'}
          </span>{' '}
          • {localAuth?.role === 'owner' ? 'Owner' : 'Kasir Warung'}
        </p>

        <div className="inline-flex items-center gap-1.5 mt-3 px-3 py-1 rounded-full bg-success-bg text-success-fg text-[11px] font-bold">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>Mode Offline Siap • PIN Lokal Terenkripsi</span>
        </div>

        {isIncognitoBlocked && (
          <div
            role="alert"
            className="mt-3 w-full rounded-xl bg-danger-bg border border-danger-fg/40 p-3 text-danger-fg text-[12px] font-bold flex items-center gap-2 text-left"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>
              Mode Incognito terdeteksi! Tutup tab ini dan buka aplikasi di
              browser Chrome normal agar transaksi tidak hilang.
            </span>
          </div>
        )}
      </div>

      {/* Indikator 6 Titik PIN */}
      <div className="flex flex-col items-center my-4">
        <p className="text-[13px] font-semibold text-text-secondary mb-4">
          {isLocked ? 'Akses PIN Lokal Terkunci' : 'Masukkan 6-Digit PIN Anda'}
        </p>

        <PinInput
          value={pinValue}
          isError={shake}
          disabled={isLocked || verifying || isIncognitoBlocked}
        />

        <div className="h-6 mt-3 flex items-center justify-center">
          {isLocked ? (
            <span className="text-[12px] font-bold text-danger-fg">
              5x salah PIN. Wajib login ulang dengan internet.
            </span>
          ) : failedAttempts > 0 ? (
            <span className="text-[12px] font-bold text-danger-fg tabular-nums">
              PIN salah. Sisa percobaan: {remainingAttempts} dari {MAX_PIN_ATTEMPTS}
            </span>
          ) : verifying ? (
            <span className="text-[12px] font-bold text-bfc-navy">
              Memverifikasi PIN...
            </span>
          ) : (
            <span className="text-[11.5px] font-medium text-text-muted">
              Bisa dibuka tanpa koneksi internet
            </span>
          )}
        </div>
      </div>

      {/* Keypad 3x4 atau Kartu Terkunci */}
      {isLocked ? (
        <div className="bg-danger-bg border border-danger-fg/40 rounded-xl p-4 text-center space-y-3">
          <Lock className="w-7 h-7 text-danger-fg mx-auto" />
          <p className="text-[13px] text-danger-fg font-semibold leading-snug">
            Sesi lokal dikunci demi keamanan setelah 5x percobaan gagal.
            Hubungkan internet untuk login ulang menggunakan password akun.
          </p>
          <Button
            variant="primary"
            className="w-full"
            onClick={() => navigate('/login')}
          >
            Login Ulang Online
          </Button>
        </div>
      ) : (
        <PinKeypad
          onDigit={handleDigit}
          onBackspace={handleBackspace}
          leftActionLabel="Ganti Akun"
          onLeftAction={() => navigate('/login')}
          disabled={verifying || isIncognitoBlocked}
        />
      )}
    </div>
  );
};
