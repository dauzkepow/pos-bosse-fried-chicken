/**
 * Komponen Keypad Numerik 3x4 untuk Layar PIN (`src/features/auth/PinKeypad.tsx`).
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * - Sesuai `2-ui-ux-spec.md` Bab 1.2 (Ergonomi Zona Jempol) & Screen 1:
 *   Tombol keypad dibuat besar (`h-[54px]`), berjarak lega (`gap-2.5`), dan berada di
 *   separuh bawah layar agar kasir bisa mengetik PIN 6-digit dengan cepat satu tangan
 *   tanpa memicu keyboard sistem Android yang sering menutupi indikator titik PIN.
 */
import type { FC } from 'react';
import { Delete } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface PinKeypadProps {
  onDigit: (digit: string) => void;
  onBackspace: () => void;
  /** Label opsional di pojok kiri bawah (misal "Ganti Akun") */
  leftActionLabel?: string;
  onLeftAction?: () => void;
  disabled?: boolean;
}

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

export const PinKeypad: FC<PinKeypadProps> = ({
  onDigit,
  onBackspace,
  leftActionLabel,
  onLeftAction,
  disabled = false,
}) => {
  return (
    <div
      className="grid grid-cols-3 gap-2.5 pb-2 select-none"
      role="group"
      aria-label="Keypad angka PIN"
    >
      {DIGITS.map((digit) => (
        <button
          key={digit}
          type="button"
          disabled={disabled}
          onClick={() => onDigit(digit)}
          className="h-[54px] rounded-xl bg-bg-surface border border-border-base text-[22px] font-bold text-text-primary tabular-nums transition-transform duration-75 active:scale-95 active:bg-bg-subtle disabled:opacity-50 cursor-pointer"
        >
          {digit}
        </button>
      ))}

      {leftActionLabel && onLeftAction ? (
        <button
          type="button"
          disabled={disabled}
          onClick={onLeftAction}
          className="h-[54px] rounded-xl bg-bg-subtle border border-border-base text-[12px] font-bold text-text-secondary leading-tight px-2 transition-transform duration-75 active:scale-95 disabled:opacity-50 cursor-pointer"
        >
          {leftActionLabel}
        </button>
      ) : (
        <div aria-hidden="true" className="h-[54px]" />
      )}

      <button
        type="button"
        disabled={disabled}
        onClick={() => onDigit('0')}
        className="h-[54px] rounded-xl bg-bg-surface border border-border-base text-[22px] font-bold text-text-primary tabular-nums transition-transform duration-75 active:scale-95 active:bg-bg-subtle disabled:opacity-50 cursor-pointer"
      >
        0
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={onBackspace}
        aria-label="Hapus satu digit"
        className={cn(
          'h-[54px] rounded-xl bg-bg-subtle border border-border-base flex items-center justify-center text-text-primary transition-transform duration-75 active:scale-95 disabled:opacity-50 cursor-pointer'
        )}
      >
        <Delete className="w-6 h-6" />
      </button>
    </div>
  );
};
