/**
 * Atom: Badge
 *
 * Komponen label status kecil dengan warna semantik kontras tinggi (WCAG AA)
 * untuk status stok, metode bayar, status sinkronisasi, dan peran pengguna.
 */
import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold leading-tight whitespace-nowrap tabular-nums',
  {
    variants: {
      variant: {
        success: 'bg-success-bg text-success-fg',
        warning: 'bg-warning-bg text-warning-fg border border-bfc-gold/60',
        danger: 'bg-danger-bg text-danger-fg',
        info: 'bg-info-bg text-info-fg',
        neutral: 'bg-bg-subtle text-text-secondary border border-border-base',
        navy: 'bg-bfc-navy text-white',
        redSoft: 'bg-bfc-red-soft text-bfc-red-dark',
      },
    },
    defaultVariants: {
      variant: 'neutral',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export const Badge: React.FC<BadgeProps> = ({ className, variant, ...props }) => {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
};
