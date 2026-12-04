/**
 * Halaman Pembuatan PIN Lokal 6-Digit (`src/features/auth/SetupPinPage.tsx`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 3.1 & `2-ui-ux-spec.md` Bab 3.1.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * - Menggunakan alur konfirmasi 2 langkah (Buat PIN -> Ulangi PIN) untuk mencegah
 *   kasir salah ketik satu angka dan langsung terkunci saat besok pagi offline.
 * - Begitu digit ke-6 terisi di Langkah 2, kecocokan dicek otomatis tanpa tombol
 *   "Simpan" ekstra agar input dengan keypad 3x4 terasa cepat dan alami.
 */
import { useState, type FC } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { BfcLogoMark, PinInput } from '@/components/atoms';
import { setupLocalPin } from '@/features/auth/authService';
import { PinKeypad } from '@/features/auth/PinKeypad';
import { PIN_LENGTH } from '@/lib/crypto';
import { useAuthStore } from '@/stores/useAuthStore';

export const SetupPinPage: FC = () => {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const completePinSetup = useAuthStore((s) => s.completePinSetup);

  const [step, setStep] = useState<'create' | 'confirm'>('create');
  const [firstPin, setFirstPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shake, setShake] = useState(false);
  const [saving, setSaving] = useState(false);

  const currentValue = step === 'create' ? firstPin : confirmPin;

  const triggerMismatchShake = (msg: string) => {
    setErrorMsg(msg);
    setShake(true);
    setTimeout(() => {
      setShake(false);
      setConfirmPin('');
    }, 420);
  };

  const handleDigit = async (digit: string) => {
    if (saving || shake) return;
    setErrorMsg(null);

    if (step === 'create') {
      const next = (firstPin + digit).slice(0, PIN_LENGTH);
      setFirstPin(next);
      if (next.length === PIN_LENGTH) {
        setTimeout(() => setStep('confirm'), 120);
      }
      return;
    }

    const nextConfirm = (confirmPin + digit).slice(0, PIN_LENGTH);
    setConfirmPin(nextConfirm);

    if (nextConfirm.length === PIN_LENGTH) {
      if (nextConfirm !== firstPin) {
        triggerMismatchShake('PIN konfirmasi tidak cocok. Ulangi lagi.');
        return;
      }

      setSaving(true);
      try {
        const updatedRecord = await setupLocalPin(nextConfirm);
        completePinSetup(updatedRecord);
        toast.success('PIN 6-Digit lokal berhasil dibuat! Perangkat siap offline.');
        navigate(updatedRecord.role === 'owner' ? '/dashboard' : '/pos', {
          replace: true,
        });
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Gagal menyimpan PIN lokal.';
        triggerMismatchShake(msg);
      } finally {
        setSaving(false);
      }
    }
  };

  const handleBackspace = () => {
    if (saving) return;
    setErrorMsg(null);
    if (step === 'create') {
      setFirstPin((p) => p.slice(0, -1));
    } else {
      setConfirmPin((p) => p.slice(0, -1));
    }
  };

  const handleResetStep = () => {
    setStep('create');
    setFirstPin('');
    setConfirmPin('');
    setErrorMsg(null);
  };

  return (
    <div className="flex flex-col flex-1 justify-between px-5 py-6">
      <div className="flex flex-col items-center text-center pt-4">
        <BfcLogoMark size={56} />
        <h1 className="text-[18px] font-extrabold text-text-primary mt-3 tracking-tight">
          {step === 'create'
            ? 'Buat PIN 6-Digit Lokal'
            : 'Konfirmasi PIN 6-Digit'}
        </h1>
        <p className="text-[13px] text-text-secondary font-medium mt-0.5">
          Untuk akun{' '}
          <strong className="text-text-primary">
            {user?.full_name ?? 'Pengguna'}
          </strong>
        </p>

        <div className="inline-flex items-center gap-1.5 mt-3 px-3 py-1 rounded-full bg-info-bg text-info-fg text-[11px] font-bold">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>PIN dienkripsi PBKDF2 di perangkat ini</span>
        </div>
      </div>

      <div className="flex flex-col items-center my-4">
        <p className="text-[13px] font-semibold text-text-secondary mb-4">
          {step === 'create'
            ? 'Langkah 1/2: Masukkan 6 angka pilihan Anda'
            : 'Langkah 2/2: Masukkan ulang 6 angka yang sama'}
        </p>

        <PinInput value={currentValue} isError={shake} disabled={saving} />

        <div className="h-6 mt-3 flex items-center justify-center">
          {errorMsg ? (
            <span className="text-[12px] font-bold text-danger-fg">
              {errorMsg}
            </span>
          ) : saving ? (
            <span className="text-[12px] font-bold text-bfc-navy">
              Mengenkripsi &amp; menyimpan PIN...
            </span>
          ) : (
            <span className="text-[11.5px] text-text-muted">
              Gunakan PIN yang mudah diingat namun aman
            </span>
          )}
        </div>
      </div>

      <PinKeypad
        onDigit={handleDigit}
        onBackspace={handleBackspace}
        leftActionLabel={step === 'confirm' ? 'Ulangi Awal' : undefined}
        onLeftAction={step === 'confirm' ? handleResetStep : undefined}
        disabled={saving}
      />
    </div>
  );
};
