/**
 * Atom: PinInput
 *
 * Indikator visual 6 titik untuk PIN lokal offline (Phase 3).
 * Menyediakan:
 * - State `isError` yang memicu animasi getar horizontal (`bfc-shake`) saat PIN salah.
 * - State `disabled` saat akun lokal terkunci setelah 5x salah percobaan.
 */
import type { FC } from 'react';
import { cn } from '@/lib/cn';

export interface PinInputProps {
  /** String digit PIN yang sudah diketik (0 s/d 6 karakter) */
  value: string;
  /** Panjang PIN standar BFC (default: 6 digit sesuai PRD) */
  length?: number;
  /** Tampilkan highlight merah & animasi shake saat verifikasi gagal */
  isError?: boolean;
  /** Terkunci setelah gagal 5x */
  disabled?: boolean;
  className?: string;
}

export const PinInput: FC<PinInputProps> = ({
  value,
  length = 6,
  isError = false,
  disabled = false,
  className,
}) => {
  return (
    <div
      role="group"
      aria-label={`PIN ${value.length} dari ${length} digit terisi`}
      className={cn(
        'flex items-center justify-center gap-3',
        isError && 'bfc-shake',
        disabled && 'opacity-50',
        className
      )}
    >
      {Array.from({ length }).map((_, index) => {
        const filled = index < value.length;
        return (
          <div
            key={index}
            aria-hidden="true"
            className={cn(
              'w-4 h-4 rounded-full border-2 transition-all duration-100',
              isError
                ? 'border-danger-fg bg-danger-fg'
                : filled
                  ? 'border-bfc-navy bg-bfc-navy scale-110'
                  : 'border-border-strong bg-bg-surface'
            )}
          />
        );
      })}
    </div>
  );
};
