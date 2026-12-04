/**
 * Molecule: SearchBar
 *
 * Kolom pencarian cepat menu atau kode nota dengan ikon kaca pembesar
 * dan tombol hapus cepat (`X`) berarea sentuh nyaman di layar HP.
 */
import type { FC } from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export const SearchBar: FC<SearchBarProps> = ({
  value,
  onChange,
  placeholder = 'Cari menu atau kode nota...',
  className,
}) => {
  return (
    <div className={cn('relative flex items-center', className)}>
      <Search
        className="w-4 h-4 text-text-muted absolute left-3.5 pointer-events-none"
        aria-hidden="true"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full min-h-[44px] pl-10 pr-10 rounded-lg border border-border-base bg-bg-surface text-[14px] font-medium text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-bfc-navy focus:border-bfc-navy"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Hapus kata kunci pencarian"
          className="absolute right-1.5 w-9 h-9 rounded-md flex items-center justify-center text-text-muted hover:bg-bg-subtle hover:text-text-primary cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};
