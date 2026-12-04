/**
 * Molecule: QuickNoteChips
 *
 * Deretan tombol cepat (Quick Chips) untuk catatan pesanan kasir sesuai PRD Bab 3.5:
 * `Level 1`, `Level 2`, `Level 3`, `Level 4`, `Level 5`, `Tidak Pedas`, `Sambal Pisah`.
 *
 * Aturan interaksi:
 * - Pilihan tingkat pedas (`Level 1-5` dan `Tidak Pedas`) bersifat eksklusif satu sama lain:
 *   memilih `Level 5` otomatis menggantikan `Level 3` agar catatan nota tidak bertentangan.
 * - `Sambal Pisah` dapat digabungkan bebas dengan level pedas mana pun (contoh: `"Level 3, Sambal Pisah"`).
 */
import type { FC } from 'react';
import { Flame } from 'lucide-react';
import { cn } from '@/lib/cn';

export const QUICK_NOTE_CHIPS = [
  'Level 1',
  'Level 2',
  'Level 3',
  'Level 4',
  'Level 5',
  'Tidak Pedas',
  'Sambal Pisah',
] as const;

export interface QuickNoteChipsProps {
  /** Nilai catatan saat ini dipisahkan koma (misal: `"Level 3, Sambal Pisah"`) */
  value: string;
  /** Callback saat chip ditekan */
  onChange: (nextValue: string) => void;
  className?: string;
}

const isSpiceChip = (chip: string): boolean =>
  chip.startsWith('Level') || chip === 'Tidak Pedas';

export const QuickNoteChips: FC<QuickNoteChipsProps> = ({
  value,
  onChange,
  className,
}) => {
  const activeParts = value
    ? value
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const handleToggle = (chip: string) => {
    const exists = activeParts.includes(chip);
    let nextParts: string[];

    if (exists) {
      nextParts = activeParts.filter((part) => part !== chip);
    } else if (isSpiceChip(chip)) {
      // Hapus pilihan level pedas sebelumnya sebelum menambahkan pilihan level baru
      const withoutOtherSpice = activeParts.filter((part) => !isSpiceChip(part));
      nextParts = [...withoutOtherSpice, chip];
    } else {
      nextParts = [...activeParts, chip];
    }

    onChange(nextParts.join(', '));
  };

  return (
    <div
      className={cn('flex flex-wrap gap-1.5', className)}
      role="group"
      aria-label="Pilihan cepat catatan pesanan"
    >
      {QUICK_NOTE_CHIPS.map((chip) => {
        const active = activeParts.includes(chip);
        return (
          <button
            key={chip}
            type="button"
            aria-pressed={active}
            onClick={() => handleToggle(chip)}
            className={cn(
              'min-h-[36px] px-3 rounded-full text-[12px] font-bold border inline-flex items-center gap-1 transition-transform duration-75 active:scale-95 cursor-pointer',
              active
                ? 'bg-bfc-red-soft text-bfc-red-dark border-bfc-red'
                : 'bg-bg-surface text-text-secondary border-border-base hover:bg-bg-subtle'
            )}
          >
            {chip.startsWith('Level') && (
              <Flame
                className={cn(
                  'w-3 h-3 shrink-0',
                  active ? 'text-bfc-red' : 'text-text-muted'
                )}
              />
            )}
            <span>{chip}</span>
          </button>
        );
      })}
    </div>
  );
};
