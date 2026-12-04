/**
 * Halaman Kasir POS (`src/features/pos/PosPage.tsx`).
 *
 * STATUS PHASE 1:
 * Pada Phase 1, halaman ini berfungsi sebagai halaman aktif default sekaligus
 * ruang uji interaktif komponen Atomic UI (`SearchBar`, `StockBadge`, `QuickNoteChips`,
 * `CurrencyText`, `PinInput`, dan notifikasi `Sonner`) di dalam App Shell PWA nyata.
 *
 * Katalog 27 produk BFC, keranjang reaktif, reservasi komponen paket real-time,
 * serta modal bayar Cash/QRIS/Transfer akan diimplementasikan pada Phase 2 & Phase 6.
 */
import { useState, type FC } from 'react';
import { CheckCircle2, Flame, ShoppingBag, Smartphone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Badge,
  Button,
  Card,
  CurrencyText,
  PinInput,
} from '@/components/atoms';
import { QuickNoteChips, SearchBar, StockBadge } from '@/components/molecules';
import { formatWibFullDate, formatWibTime, generateTransactionCode } from '@/lib/date';
import { useUiStore } from '@/stores/useUiStore';

export const PosPage: FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNotes, setSelectedNotes] = useState('Level 3, Sambal Pisah');
  const [pinPreview, setPinPreview] = useState('123');
  const [pinShake, setPinShake] = useState(false);

  const lowStockAlertCount = useUiStore((s) => s.lowStockAlertCount);
  const setLowStockAlertCount = useUiStore((s) => s.setLowStockAlertCount);

  const now = new Date();
  const sampleCode = generateTransactionCode(14, now);

  const handleTestPinError = () => {
    setPinShake(true);
    toast.error('Simulasi animasi getar PIN salah aktif.');
    setTimeout(() => setPinShake(false), 420);
  };

  return (
    <div className="space-y-3 pb-6">
      {/* Header Status Phase 1 & Waktu Bisnis WIB */}
      <Card className="bg-bfc-navy text-white border-bfc-navy">
        <div className="flex items-start justify-between gap-2">
          <div>
            <Badge className="bg-bfc-gold text-text-primary border-0 mb-1.5">
              Phase 1 • PWA App Shell Siap
            </Badge>
            <h1 className="text-[18px] font-extrabold tracking-tight leading-snug">
              Fondasi POS Bosse Fried Chicken
            </h1>
            <p className="text-[12px] text-white/80 mt-0.5">
              {formatWibFullDate(now)} • {formatWibTime(now)}
            </p>
          </div>
          <ShoppingBag className="w-6 h-6 text-bfc-gold shrink-0" />
        </div>
      </Card>

      {/* Uji SearchBar & Formatter Kode Nota */}
      <Card className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-[13.5px] font-extrabold text-text-primary">
            1. Pencarian & Format Angka Tabular
          </h2>
          <span className="font-mono text-[11px] font-bold text-text-secondary">
            {sampleCode}
          </span>
        </div>

        <SearchBar
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Uji ketik pencarian menu BFC..."
        />

        {searchQuery && (
          <p className="text-[12px] text-text-secondary">
            Kata kunci aktif: <strong className="text-text-primary">{searchQuery}</strong>
          </p>
        )}

        <div className="grid grid-cols-2 gap-2 pt-1">
          <div className="rounded-lg bg-bg-canvas border border-border-base p-2.5">
            <p className="text-[11px] font-semibold text-text-secondary">
              Contoh Harga Paket
            </p>
            <CurrencyText amount={18000} className="text-[16px] text-text-primary" />
          </div>
          <div className="rounded-lg bg-bg-canvas border border-border-base p-2.5">
            <p className="text-[11px] font-semibold text-text-secondary">
              Contoh Selisih Kas
            </p>
            <CurrencyText
              amount={-5000}
              colorize
              className="text-[16px]"
            />
          </div>
        </div>
      </Card>

      {/* Uji StockBadge sesuai 5 skenario aturan bisnis PRD */}
      <Card className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[13.5px] font-extrabold text-text-primary">
            2. Indikator Stok Dapur (Aturan PRD)
          </h2>
          <button
            type="button"
            onClick={() => setLowStockAlertCount(lowStockAlertCount > 0 ? 0 : 2)}
            className="text-[11.5px] font-bold text-bfc-red underline cursor-pointer"
          >
            {lowStockAlertCount > 0 ? 'Reset Badge Tab' : 'Uji Badge Tab (2)'}
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <StockBadge isTrackStock rawStock={8} available={8} />
          <StockBadge isTrackStock rawStock={2} available={2} resetOnClose />
          <StockBadge isTrackStock rawStock={1} available={0} />
          <StockBadge isTrackStock rawStock={0} available={0} />
          <StockBadge isTrackStock={false} rawStock={999} available={999} />
        </div>
      </Card>

      {/* Uji QuickNoteChips interaktif */}
      <Card className="space-y-2.5">
        <div className="flex items-center gap-1.5">
          <Flame className="w-4 h-4 text-bfc-red" />
          <h2 className="text-[13.5px] font-extrabold text-text-primary">
            3. Catatan Pedas Cepat (Quick Chips)
          </h2>
        </div>

        <QuickNoteChips value={selectedNotes} onChange={setSelectedNotes} />

        <p className="text-[12px] text-text-secondary bg-bg-canvas border border-border-base rounded-lg px-2.5 py-2">
          Catatan terpilih:{' '}
          <strong className="text-text-primary">
            {selectedNotes || '(Kosong)'}
          </strong>
        </p>
      </Card>

      {/* Uji Tombol Ergonomis, Toast Sonner, & PinInput */}
      <Card className="space-y-3">
        <h2 className="text-[13.5px] font-extrabold text-text-primary">
          4. Kontrol Sentuh (Min 48px) & PinInput
        </h2>

        <div className="py-2 flex flex-col items-center gap-2 bg-bg-canvas rounded-lg border border-border-base">
          <PinInput value={pinPreview} isError={pinShake} />
          <div className="flex items-center gap-2 mt-1">
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                setPinPreview((p) => (p.length >= 6 ? '' : `${p}9`))
              }
            >
              Isi / Reset Titik
            </Button>
            <Button size="sm" variant="soft" onClick={handleTestPinError}>
              Uji Shake Salah
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="primary"
            onClick={() =>
              toast.success('Toast Sonner bekerja lancar (< 100ms)!')
            }
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Uji Toast Sukses</span>
          </Button>
          <Button
            variant="navy"
            onClick={() =>
              toast.warning('Segera Goreng! Stok Dada tersisa 2 potong.')
            }
          >
            <Smartphone className="w-4 h-4" />
            <span>Uji Alert Dapur</span>
          </Button>
        </div>
      </Card>

      {/* Tautan cepat cek rute layout lain pada Phase 1 */}
      <Card className="space-y-2">
        <p className="text-[12px] font-bold text-text-secondary">
          Inspeksi Rute Layout Lain (Phase 1):
        </p>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/dashboard"
            className="px-3 py-2 rounded-lg bg-bg-subtle text-[12px] font-bold text-text-primary border border-border-base"
          >
            Layout Owner (/dashboard)
          </Link>
          <Link
            to="/pin"
            className="px-3 py-2 rounded-lg bg-bg-subtle text-[12px] font-bold text-text-primary border border-border-base"
          >
            Layout Auth (/pin)
          </Link>
          <Link
            to="/buka-kasir"
            className="px-3 py-2 rounded-lg bg-bg-subtle text-[12px] font-bold text-text-primary border border-border-base"
          >
            Buka Kasir (/buka-kasir)
          </Link>
          <Link
            to="/kelola/products"
            className="px-3 py-2 rounded-lg bg-bg-subtle text-[12px] font-bold text-text-primary border border-border-base"
          >
            Uji RBAC Produk (/kelola/products)
          </Link>
          <Link
            to="/kelola/payment"
            className="px-3 py-2 rounded-lg bg-bg-subtle text-[12px] font-bold text-text-primary border border-border-base"
          >
            Uji RBAC Payment (/kelola/payment)
          </Link>
        </div>
      </Card>
    </div>
  );
};
