/**
 * Atom: Button (Berbasis pola Shadcn UI + Class Variance Authority)
 *
 * Mematuhi standar ergonomi `2-ui-ux-spec.md`:
 * - Target sentuh minimal 48x48 px pada ukuran default (44x44 px untuk varian ringkas/ikon)
 *   agar akurat ditekan satu tangan oleh kasir saat antrean warung ramai.
 * - Efek tekan `active:scale-[0.97]` dalam 75ms sebagai umpan balik taktil instan (< 100ms).
 * - Pemisahan tegas warna: `primary` Merah BFC (#C62026) untuk transaksi/simpan utama,
 *   `navy` (#1B2B4B) untuk aksi sekunder penting (Print Nota, Buka Kasir).
 */
import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-xl font-bold whitespace-nowrap select-none transition-transform duration-75 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bfc-navy focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
  {
    variants: {
      variant: {
        primary: 'bg-bfc-red text-white hover:bg-bfc-red-dark',
        navy: 'bg-bfc-navy text-white hover:opacity-95',
        outline:
          'bg-bg-surface border border-border-base text-text-primary hover:bg-bg-subtle',
        soft: 'bg-bfc-red-soft text-bfc-red-dark hover:brightness-95',
        ghost: 'bg-transparent text-text-secondary hover:bg-bg-subtle',
        danger: 'bg-danger-fg text-white hover:opacity-95',
      },
      size: {
        default: 'min-h-[48px] px-4 text-[14px]',
        sm: 'min-h-[44px] px-3 text-[13px] rounded-lg',
        lg: 'min-h-[52px] px-5 text-[15px]',
        icon: 'h-11 w-11 rounded-lg p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = 'button', ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      />
    );
  }
);

Button.displayName = 'Button';
