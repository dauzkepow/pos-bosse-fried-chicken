/**
 * Atom: Input
 *
 * Kolom input teks/angka standar aplikasi POS BFC.
 * Menggunakan tinggi minimal `48px` (`min-h-[48px]`) dan border `#B8AFA0`
 * agar mudah diketuk di layar smartphone serta jelas terlihat di luar ruangan.
 */
import * as React from 'react';
import { cn } from '@/lib/cn';

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = 'text', ...props }, ref) => {
    return (
      <input
        ref={ref}
        type={type}
        className={cn(
          'w-full min-h-[48px] rounded-lg border border-border-strong bg-bg-surface px-3.5 py-2 text-[14px] font-medium text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-bfc-navy focus:border-bfc-navy disabled:bg-bg-subtle disabled:text-text-muted disabled:cursor-not-allowed',
          className
        )}
        {...props}
      />
    );
  }
);

Input.displayName = 'Input';
