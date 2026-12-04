/**
 * Utilitas `cn` (Class Name Merger).
 *
 * Menggabungkan dua pustaka standar Shadcn UI:
 * 1. `clsx` untuk menangani class kondisional (misal: `{ 'bg-bfc-red': isActive }`).
 * 2. `tailwind-merge` untuk menyelesaikan bentrok class Tailwind secara cerdas
 *    (misal: `cn('px-4 bg-white', 'bg-bfc-red')` -> `'px-4 bg-bfc-red'`).
 */
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
