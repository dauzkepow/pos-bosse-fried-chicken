/**
 * Atom: BfcLogoMark
 *
 * Emblem vektor resmi POS Bosse Fried Chicken (BFC).
 * Mendukung dua mode tampilan:
 * - Berwarna (`mono={false}`): Merah BFC (#C62026), Bingkai Emas (#EAB308), Pita Navy (#1B2B4B).
 * - Monokrom (`mono={true}`): Hitam & putih, khusus pratinjau struk thermal 58mm.
 */
import type { FC } from 'react';

export interface BfcLogoMarkProps {
  /** Ukuran lebar & tinggi logo dalam piksel (default: 32px) */
  size?: number;
  /** Mode monokrom hitam-putih untuk pratinjau nota thermal 58mm */
  mono?: boolean;
  className?: string;
}

export const BfcLogoMark: FC<BfcLogoMarkProps> = ({
  size = 32,
  mono = false,
  className,
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-label="Logo BFC"
      className={className}
    >
      {/* Dasar kotak membulat Merah BFC atau Hitam (jika monokrom) */}
      <rect width="48" height="48" rx="10" fill={mono ? '#18181B' : '#C62026'} />
      {/* Garis tepi Kuning Emas */}
      <rect
        x="2"
        y="2"
        width="44"
        height="44"
        rx="8"
        stroke={mono ? '#FFFFFF' : '#EAB308'}
        strokeWidth="2.5"
      />
      {/* Pita bawah Biru Navy */}
      <path
        d="M8 31H40V38C40 40.2 38.2 42 36 42H12C9.8 42 8 40.2 8 38V31Z"
        fill={mono ? '#FFFFFF' : '#1B2B4B'}
      />
      <text
        x="24"
        y="26"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="15"
        fontWeight="900"
        fontFamily="Plus Jakarta Sans, sans-serif"
        letterSpacing="-0.5"
      >
        BFC
      </text>
      <text
        x="24"
        y="38.5"
        textAnchor="middle"
        fill={mono ? '#18181B' : '#EAB308'}
        fontSize="6.5"
        fontWeight="800"
        fontFamily="Plus Jakarta Sans, sans-serif"
        letterSpacing="0.8"
      >
        BOSSE
      </text>
    </svg>
  );
};
