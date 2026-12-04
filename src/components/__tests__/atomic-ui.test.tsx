/**
 * Component Test: Fondasi Komponen Atomic Design UI Phase 1.
 *
 * Menguji:
 * 1. `CurrencyText`: format IDR + kelas wajib `tabular-nums`.
 * 2. `ConnectionDot`: status Lancar/Lambat/Putus + counter antrean pending.
 * 3. `StockBadge`: 5 kondisi aturan bisnis stok BFC (aman, <=3 Segera Goreng!, terkunci keranjang, habis, non-stok).
 * 4. `QuickNoteChips`: pilihan level pedas saling menggantikan + kombinasi Sambal Pisah.
 * 5. `PinInput`: 6 titik indikator + animasi `bfc-shake` saat error.
 * 6. `MobilePosLayout` + `BottomNav`: 4 tab navigasi Kasir + badge stok menipis,
 *    serta memverifikasi TIDAK ADA elemen Prototype Inspector di kode produksi.
 */
import { useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import {
  ConnectionDot,
  CurrencyText,
  PinInput,
} from '@/components/atoms';
import { QuickNoteChips, StockBadge } from '@/components/molecules';
import { MobilePosLayout } from '@/components/templates';
import { useUiStore } from '@/stores/useUiStore';

describe('Atomic UI Components (Phase 1)', () => {
  it('CurrencyText merender nominal Rupiah dengan kelas tabular-nums', () => {
    render(<CurrencyText amount={18000} />);
    const el = screen.getByText('Rp 18.000');
    expect(el).toBeInTheDocument();
    expect(el).toHaveClass('tabular-nums');
  });

  it('ConnectionDot menampilkan status sinyal dan jumlah antrean pending', () => {
    const { rerender } = render(
      <ConnectionDot status="online" pendingCount={0} />
    );
    expect(screen.getByText('Lancar')).toBeInTheDocument();
    expect(screen.queryByText('3')).not.toBeInTheDocument();

    rerender(<ConnectionDot status="slow" pendingCount={2} />);
    expect(screen.getByText('Lambat')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();

    rerender(<ConnectionDot status="offline" pendingCount={5} />);
    expect(screen.getByText('Putus')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
  });

  it('StockBadge mematuhi aturan bisnis stok dapur BFC', () => {
    const { rerender } = render(
      <StockBadge isTrackStock rawStock={0} available={0} />
    );
    expect(screen.getByText('HABIS')).toBeInTheDocument();

    rerender(
      <StockBadge isTrackStock rawStock={2} available={2} resetOnClose />
    );
    expect(screen.getByText('Segera Goreng! (2)')).toBeInTheDocument();

    rerender(<StockBadge isTrackStock rawStock={8} available={8} />);
    expect(screen.getByText('Stok 8')).toBeInTheDocument();

    rerender(<StockBadge isTrackStock rawStock={1} available={0} />);
    expect(screen.getByText('Stok di Keranjang')).toBeInTheDocument();

    rerender(<StockBadge isTrackStock={false} rawStock={999} available={999} />);
    expect(screen.getByText('Tersedia')).toBeInTheDocument();
  });

  it('QuickNoteChips mengganti level pedas secara bersih dan mendukung Sambal Pisah', async () => {
    const user = userEvent.setup();

    function Wrapper() {
      const [notes, setNotes] = useState('');
      return (
        <div>
          <QuickNoteChips value={notes} onChange={setNotes} />
          <output data-testid="note-output">{notes}</output>
        </div>
      );
    }

    render(<Wrapper />);
    await user.click(screen.getByRole('button', { name: 'Level 3' }));
    expect(screen.getByTestId('note-output')).toHaveTextContent('Level 3');

    // Pilih Level 5 -> harus menggantikan Level 3 (bukan menumpuk)
    await user.click(screen.getByRole('button', { name: 'Level 5' }));
    expect(screen.getByTestId('note-output')).toHaveTextContent('Level 5');
    expect(screen.getByTestId('note-output')).not.toHaveTextContent('Level 3');

    // Kombinasikan dengan Sambal Pisah
    await user.click(screen.getByRole('button', { name: 'Sambal Pisah' }));
    expect(screen.getByTestId('note-output')).toHaveTextContent(
      'Level 5, Sambal Pisah'
    );
  });

  it('PinInput menampilkan 6 titik dan menerapkan animasi shake saat error', () => {
    const { container } = render(<PinInput value="123" isError />);
    const group = screen.getByRole('group', { name: /3 dari 6 digit/i });
    expect(group).toHaveClass('bfc-shake');
    // 6 indikator lingkaran di dalam group
    expect(container.querySelectorAll('[aria-hidden="true"]')).toHaveLength(6);
  });

  it('MobilePosLayout merender 4 tab Kasir tanpa Prototype Inspector bar', () => {
    useUiStore.setState({
      activeUserName: 'Rina',
      activeRole: 'kasir',
      lowStockAlertCount: 3,
    });

    render(
      <MemoryRouter initialEntries={['/pos']}>
        <MobilePosLayout>
          <div>Konten POS</div>
        </MobilePosLayout>
      </MemoryRouter>
    );

    expect(screen.getByText('Kasir')).toBeInTheDocument();
    expect(screen.getByText('Stok & Kas')).toBeInTheDocument();
    expect(screen.getByText('Riwayat')).toBeInTheDocument();
    expect(screen.getByText('Tutup Hari')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();

    // Pastikan bar Prototype Inspector tidak ikut terbawa ke kode produksi
    expect(screen.queryByText(/Prototype Inspector/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Simulasi Sinyal/i)).not.toBeInTheDocument();
  });
});
