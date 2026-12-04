/**
 * Atom: Card
 *
 * Kontainer kartu bergaya "Flat-Tactile" sesuai `2-ui-ux-spec.md`:
 * Permukaan putih bersih (#FFFFFF) dengan garis tepi 1px tajam (#DDD7CC) tanpa shadow berat.
 */
import * as React from 'react';
import { cn } from '@/lib/cn';

export type CardProps = React.HTMLAttributes<HTMLDivElement>;

export const Card: React.FC<CardProps> = ({ className, ...props }) => {
  return (
    <div
      className={cn(
        'bg-bg-surface border border-border-base rounded-xl p-3.5',
        className
      )}
      {...props}
    />
  );
};
