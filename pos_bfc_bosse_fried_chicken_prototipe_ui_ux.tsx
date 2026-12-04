import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Wifi,
  WifiOff,
  Bluetooth,
  Printer,
  Search,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  X,
  Check,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  ChevronRight,
  ChevronLeft,
  ArrowLeft,
  Clock,
  Receipt,
  LayoutDashboard,
  Package,
  Wallet,
  Settings,
  Users,
  QrCode,
  Building2,
  Copy,
  RefreshCw,
  Download,
  Share2,
  FileSpreadsheet,
  FileText,
  Lock,
  Delete,
  History,
  Ban,
  TrendingUp,
  Info,
  Banknote,
  Flame,
  Sun,
  Moon,
  HardDrive,
  Edit3,
  Image as ImageIcon,
  Smartphone,
  ShieldCheck,
  Store,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

// ============================================================================
// 1. UTILITAS FORMAT & DATA AWAL BFC (4 KATEGORI & 27 PRODUK REALISTIS)
// ============================================================================

const formatIDR = (num) => {
  const value = Math.round(Number(num) || 0);
  const sign = value < 0 ? '-' : '';
  return `${sign}Rp ${Math.abs(value).toLocaleString('id-ID')}`;
};

const QUICK_NOTE_CHIPS = [
  'Level 1',
  'Level 2',
  'Level 3',
  'Level 4',
  'Level 5',
  'Tidak Pedas',
  'Sambal Pisah',
];

const EXPENSE_CHIPS = [
  'Gas LPG 3kg',
  'Es Batu Kristal',
  'Minyak Goreng 2L',
  'Plastik & Kertas Nasi',
  'Teh & Gula Pasir',
];

const CATEGORIES = [
  { id: 'all', name: 'Semua' },
  { id: 'paket-geprek', name: 'Paket Geprek' },
  { id: 'paket-original', name: 'Paket Original' },
  { id: 'makanan', name: 'Makanan' },
  { id: 'minuman', name: 'Minuman' },
];

const INITIAL_PRODUCTS = [
  // Kategori 1: Makanan (12 item satuan, lacak stok)
  { id: 'p-dada', name: 'Dada', categoryId: 'makanan', price: 12000, type: 'single', isTrackStock: true, resetOnClose: true, stock: 2, iconType: 'chicken-breast', active: true },
  { id: 'p-tepong', name: 'Tepong', categoryId: 'makanan', price: 12000, type: 'single', isTrackStock: true, resetOnClose: true, stock: 8, iconType: 'chicken-thigh', active: true },
  { id: 'p-paha', name: 'Paha Bawah', categoryId: 'makanan', price: 9000, type: 'single', isTrackStock: true, resetOnClose: true, stock: 11, iconType: 'drumstick', active: true },
  { id: 'p-sayap', name: 'Sayap', categoryId: 'makanan', price: 8000, type: 'single', isTrackStock: true, resetOnClose: true, stock: 3, iconType: 'wing', active: true },
  { id: 'p-kepala', name: 'Kepala', categoryId: 'makanan', price: 5000, type: 'single', isTrackStock: true, resetOnClose: true, stock: 6, iconType: 'head', active: true },
  { id: 'p-ati', name: 'Ati Ampela', categoryId: 'makanan', price: 5000, type: 'single', isTrackStock: true, resetOnClose: true, stock: 5, iconType: 'giblet', active: true },
  { id: 'p-usus', name: 'Usus Crispy', categoryId: 'makanan', price: 10000, type: 'single', isTrackStock: true, resetOnClose: true, stock: 0, iconType: 'crispy', active: true },
  { id: 'p-ceker', name: 'Ceker Jurcy', categoryId: 'makanan', price: 1000, type: 'single', isTrackStock: true, resetOnClose: true, stock: 18, iconType: 'claw', active: true },
  { id: 'p-nasi', name: 'Nasi Putih', categoryId: 'makanan', price: 3000, type: 'single', isTrackStock: true, resetOnClose: true, stock: 15, iconType: 'rice', active: true },
  { id: 'p-saos-keju', name: 'Saos Keju', categoryId: 'makanan', price: 3000, type: 'single', isTrackStock: true, resetOnClose: false, stock: 12, iconType: 'sauce-cheese', active: true },
  { id: 'p-saos-ricis', name: 'Saos Ricis', categoryId: 'makanan', price: 3000, type: 'single', isTrackStock: true, resetOnClose: false, stock: 8, iconType: 'sauce-spicy', active: true },
  { id: 'p-sambal-matah', name: 'Sambal Matah', categoryId: 'makanan', price: 3000, type: 'single', isTrackStock: true, resetOnClose: false, stock: 9, iconType: 'sauce-matah', active: true },

  // Kategori 2: Minuman (4 item non-stok)
  { id: 'p-es-teh', name: 'Es Teh', categoryId: 'minuman', price: 3000, type: 'single', isTrackStock: false, resetOnClose: false, stock: 999, iconType: 'drink-tea', active: true },
  { id: 'p-lemon-tea', name: 'Lemon Tea', categoryId: 'minuman', price: 4000, type: 'single', isTrackStock: false, resetOnClose: false, stock: 999, iconType: 'drink-lemon', active: true },
  { id: 'p-es-milo', name: 'Es Milo', categoryId: 'minuman', price: 5000, type: 'single', isTrackStock: false, resetOnClose: false, stock: 999, iconType: 'drink-milo', active: true },
  { id: 'p-es-jeruk', name: 'Es Jeruk', categoryId: 'minuman', price: 5000, type: 'single', isTrackStock: false, resetOnClose: false, stock: 999, iconType: 'drink-orange', active: true },

  // Kategori 3: Paket Original (6 bundle)
  { id: 'b-ori-dada', name: 'Dada Original + Nasi', categoryId: 'paket-original', price: 15000, type: 'bundle', isTrackStock: true, resetOnClose: true, stock: 0, iconType: 'pkg-ori', active: true, bundleComponents: [{ productId: 'p-dada', qty: 1 }, { productId: 'p-nasi', qty: 1 }] },
  { id: 'b-ori-tepong', name: 'Tepong Original + Nasi', categoryId: 'paket-original', price: 15000, type: 'bundle', isTrackStock: true, resetOnClose: true, stock: 0, iconType: 'pkg-ori', active: true, bundleComponents: [{ productId: 'p-tepong', qty: 1 }, { productId: 'p-nasi', qty: 1 }] },
  { id: 'b-ori-paha', name: 'Paha Bawah Original + Nasi', categoryId: 'paket-original', price: 12000, type: 'bundle', isTrackStock: true, resetOnClose: true, stock: 0, iconType: 'pkg-ori', active: true, bundleComponents: [{ productId: 'p-paha', qty: 1 }, { productId: 'p-nasi', qty: 1 }] },
  { id: 'b-ori-sayap', name: 'Sayap Original + Nasi', categoryId: 'paket-original', price: 11000, type: 'bundle', isTrackStock: true, resetOnClose: true, stock: 0, iconType: 'pkg-ori', active: true, bundleComponents: [{ productId: 'p-sayap', qty: 1 }, { productId: 'p-nasi', qty: 1 }] },
  { id: 'b-ori-kepala', name: 'Kepala Original + Nasi', categoryId: 'paket-original', price: 8000, type: 'bundle', isTrackStock: true, resetOnClose: true, stock: 0, iconType: 'pkg-ori', active: true, bundleComponents: [{ productId: 'p-kepala', qty: 1 }, { productId: 'p-nasi', qty: 1 }] },
  { id: 'b-ori-ati', name: 'Ati Ampela Original + Nasi', categoryId: 'paket-original', price: 8000, type: 'bundle', isTrackStock: true, resetOnClose: true, stock: 0, iconType: 'pkg-ori', active: true, bundleComponents: [{ productId: 'p-ati', qty: 1 }, { productId: 'p-nasi', qty: 1 }] },

  // Kategori 4: Paket Geprek (5 bundle)
  { id: 'b-gep-dada', name: 'Dada Geprek + Nasi', categoryId: 'paket-geprek', price: 18000, type: 'bundle', isTrackStock: true, resetOnClose: true, stock: 0, iconType: 'pkg-geprek', active: true, bundleComponents: [{ productId: 'p-dada', qty: 1 }, { productId: 'p-nasi', qty: 1 }] },
  { id: 'b-gep-tepong', name: 'Tepong Geprek + Nasi', categoryId: 'paket-geprek', price: 18000, type: 'bundle', isTrackStock: true, resetOnClose: true, stock: 0, iconType: 'pkg-geprek', active: true, bundleComponents: [{ productId: 'p-tepong', qty: 1 }, { productId: 'p-nasi', qty: 1 }] },
  { id: 'b-gep-paha', name: 'Paha Bawah Geprek + Nasi', categoryId: 'paket-geprek', price: 15000, type: 'bundle', isTrackStock: true, resetOnClose: true, stock: 0, iconType: 'pkg-geprek', active: true, bundleComponents: [{ productId: 'p-paha', qty: 1 }, { productId: 'p-nasi', qty: 1 }] },
  { id: 'b-gep-sayap', name: 'Sayap Geprek + Nasi', categoryId: 'paket-geprek', price: 14000, type: 'bundle', isTrackStock: true, resetOnClose: true, stock: 0, iconType: 'pkg-geprek', active: true, bundleComponents: [{ productId: 'p-sayap', qty: 1 }, { productId: 'p-nasi', qty: 1 }] },
  { id: 'b-gep-kepala', name: 'Kepala Geprek + Nasi', categoryId: 'paket-geprek', price: 11000, type: 'bundle', isTrackStock: true, resetOnClose: true, stock: 0, iconType: 'pkg-geprek', active: true, bundleComponents: [{ productId: 'p-kepala', qty: 1 }, { productId: 'p-nasi', qty: 1 }] },
];

const INITIAL_TRANSACTIONS = [
  {
    id: 'tx-0014',
    code: 'BFC-20261203-0014',
    createdAt: '14:18 WIB',
    dateGroup: 'Hari Ini • 3 Des 2026',
    rangeTag: 'today',
    cashier: 'Rina',
    paymentMethod: 'cash',
    totalAmount: 42000,
    amountPaid: 50000,
    changeAmount: 8000,
    status: 'completed',
    syncStatus: 'synced',
    items: [
      { productId: 'b-gep-dada', name: 'Dada Geprek + Nasi', price: 18000, qty: 2, notes: 'Level 3, Sambal Pisah' },
      { productId: 'p-es-teh', name: 'Es Teh', price: 3000, qty: 2, notes: '' },
    ],
  },
  {
    id: 'tx-0013',
    code: 'BFC-20261203-0013',
    createdAt: '13:42 WIB',
    dateGroup: 'Hari Ini • 3 Des 2026',
    rangeTag: 'today',
    cashier: 'Rina',
    paymentMethod: 'qris',
    totalAmount: 35000,
    amountPaid: 35000,
    changeAmount: 0,
    status: 'completed',
    syncStatus: 'synced',
    items: [
      { productId: 'b-ori-tepong', name: 'Tepong Original + Nasi', price: 15000, qty: 2, notes: '' },
      { productId: 'p-es-milo', name: 'Es Milo', price: 5000, qty: 1, notes: '' },
    ],
  },
  {
    id: 'tx-0012',
    code: 'BFC-20261203-0012',
    createdAt: '12:55 WIB',
    dateGroup: 'Hari Ini • 3 Des 2026',
    rangeTag: 'today',
    cashier: 'Rina',
    paymentMethod: 'transfer',
    totalAmount: 54000,
    amountPaid: 54000,
    changeAmount: 0,
    status: 'completed',
    syncStatus: 'pending',
    items: [
      { productId: 'b-gep-paha', name: 'Paha Bawah Geprek + Nasi', price: 15000, qty: 3, notes: 'Level 2' },
      { productId: 'p-saos-keju', name: 'Saos Keju', price: 3000, qty: 3, notes: '' },
    ],
  },
  {
    id: 'tx-0011',
    code: 'BFC-20261203-0011',
    createdAt: '11:20 WIB',
    dateGroup: 'Hari Ini • 3 Des 2026',
    rangeTag: 'today',
    cashier: 'Rina',
    paymentMethod: 'cash',
    totalAmount: 29000,
    amountPaid: 30000,
    changeAmount: 1000,
    status: 'completed',
    syncStatus: 'synced',
    items: [
      { productId: 'b-gep-sayap', name: 'Sayap Geprek + Nasi', price: 14000, qty: 1, notes: 'Level 4' },
      { productId: 'p-paha', name: 'Paha Bawah', price: 9000, qty: 1, notes: '' },
      { productId: 'p-es-teh', name: 'Es Teh', price: 3000, qty: 2, notes: '' },
    ],
  },
  {
    id: 'tx-0010',
    code: 'BFC-20261203-0010',
    createdAt: '09:35 WIB',
    dateGroup: 'Hari Ini • 3 Des 2026',
    rangeTag: 'today',
    cashier: 'Rina',
    paymentMethod: 'cash',
    totalAmount: 19000,
    amountPaid: 20000,
    changeAmount: 1000,
    status: 'completed',
    syncStatus: 'synced',
    items: [
      { productId: 'b-ori-dada', name: 'Dada Original + Nasi', price: 15000, qty: 1, notes: '' },
      { productId: 'p-lemon-tea', name: 'Lemon Tea', price: 4000, qty: 1, notes: '' },
    ],
  },
  {
    id: 'tx-old-1',
    code: 'BFC-20261202-0048',
    createdAt: '20:12 WIB',
    dateGroup: 'Kemarin • 2 Des 2026',
    rangeTag: '7d',
    cashier: 'Rina',
    paymentMethod: 'qris',
    totalAmount: 45000,
    amountPaid: 45000,
    changeAmount: 0,
    status: 'completed',
    syncStatus: 'synced',
    items: [
      { productId: 'b-gep-tepong', name: 'Tepong Geprek + Nasi', price: 18000, qty: 2, notes: 'Level 3' },
      { productId: 'p-saos-ricis', name: 'Saos Ricis', price: 3000, qty: 3, notes: '' },
    ],
  },
  {
    id: 'tx-cloud-1',
    code: 'BFC-20261112-0031',
    createdAt: '18:40 WIB',
    dateGroup: '12 Nov 2026 (Cloud)',
    rangeTag: 'cloud',
    cashier: 'Budi',
    paymentMethod: 'cash',
    totalAmount: 66000,
    amountPaid: 100000,
    changeAmount: 34000,
    status: 'completed',
    syncStatus: 'synced',
    items: [
      { productId: 'b-gep-dada', name: 'Dada Geprek + Nasi', price: 18000, qty: 3, notes: 'Level 2' },
      { productId: 'p-dada', name: 'Dada', price: 12000, qty: 1, notes: '' },
    ],
  },
];

const INITIAL_EXPENSES = [
  { id: 'exp-1', itemName: 'Gas LPG 3kg', amount: 22000, time: '09:15 WIB', notes: 'Tabung cadangan penggorengan', by: 'Rina' },
  { id: 'exp-2', itemName: 'Es Batu Kristal', amount: 10000, time: '11:40 WIB', notes: '2 kantong untuk dispenser es teh', by: 'Rina' },
  { id: 'exp-3', itemName: 'Plastik & Kertas Nasi', amount: 15000, time: '13:05 WIB', notes: 'Beli di toko kelontong sebelah', by: 'Rina' },
];

const INITIAL_STORE_SETTINGS = {
  storeName: 'BFC - Bosse Fried Chicken',
  storeAddress: 'Jl. Raya Mangesti No. 14, Baki, Sukoharjo',
  waContact: '0851-7851-8256',
  bankName: 'Bank BRI',
  bankAccount: '3142-01-024819-53-8',
  bankHolder: 'Hendra Wijaya (BFC)',
  receiptHeader: 'Ayam Geprek & Original Crispy',
  receiptFooter: 'Terima kasih telah jajan di Bosse Fried Chicken! Menerima pesanan partai kecil/besar.',
  qrisMerchant: 'BOSSE FRIED CHICKEN BFC',
  qrisNmid: 'ID1025389104421',
};

const INITIAL_USERS = [
  { id: 'u-1', fullName: 'Pak Hendra', username: 'hendra_owner', role: 'owner', active: true, pinSet: true },
  { id: 'u-2', fullName: 'Rina', username: 'rina_kasir', role: 'kasir', active: true, pinSet: true },
  { id: 'u-3', fullName: 'Budi', username: 'budi_cadangan', role: 'kasir', active: true, pinSet: false },
];

// ============================================================================
// 2. LOGIKA RESERVASI STOK PAKET REAL-TIME (ZERO-NEGATIVE STOCK ENGINE)
// ============================================================================

const getReservedComponentUsage = (cart, products) => {
  const usage = {};
  const productMap = new Map(products.map((p) => [p.id, p]));
  cart.forEach((item) => {
    const prod = productMap.get(item.productId);
    if (!prod) return;
    if (prod.type === 'single' && prod.isTrackStock) {
      usage[prod.id] = (usage[prod.id] || 0) + item.qty;
    } else if (prod.type === 'bundle' && prod.bundleComponents) {
      prod.bundleComponents.forEach((comp) => {
        usage[comp.productId] = (usage[comp.productId] || 0) + item.qty * comp.qty;
      });
    }
  });
  return usage;
};

const getProductStockInfo = (product, products, cart) => {
  if (!product.isTrackStock && product.type === 'single') {
    return { rawStock: Infinity, available: Infinity, isOutOfStock: false, isLockedByCart: false, isLowStock: false };
  }
  const productMap = new Map(products.map((p) => [p.id, p]));
  const usage = getReservedComponentUsage(cart, products);

  if (product.type === 'single') {
    const raw = product.stock;
    const avail = Math.max(0, raw - (usage[product.id] || 0));
    return {
      rawStock: raw,
      available: avail,
      isOutOfStock: raw <= 0,
      isLockedByCart: raw > 0 && avail <= 0,
      isLowStock: product.resetOnClose && raw > 0 && raw <= 3,
    };
  }

  // Bundle: minimum of component stocks
  const comps = product.bundleComponents || [];
  if (comps.length === 0) {
    return { rawStock: 0, available: 0, isOutOfStock: true, isLockedByCart: false, isLowStock: false };
  }
  let minRaw = Infinity;
  let minAvail = Infinity;
  comps.forEach((comp) => {
    const cp = productMap.get(comp.productId);
    const cpStock = cp ? cp.stock : 0;
    const cpUsed = usage[comp.productId] || 0;
    minRaw = Math.min(minRaw, Math.floor(cpStock / comp.qty));
    minAvail = Math.min(minAvail, Math.max(0, Math.floor((cpStock - cpUsed) / comp.qty)));
  });

  return {
    rawStock: minRaw,
    available: minAvail,
    isOutOfStock: minRaw <= 0,
    isLockedByCart: minRaw > 0 && minAvail <= 0,
    isLowStock: minRaw > 0 && minRaw <= 3,
  };
};

// ============================================================================
// 3. ASET VEKTOR KUSTOM (LOGO BFC, ILUSTRASI MENU, PLAKAT QRIS)
// ============================================================================

const BfcLogoMark = ({ size = 32, mono = false }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-label="Logo BFC">
    <rect width="48" height="48" rx="10" fill={mono ? '#18181B' : '#C62026'} />
    <rect x="2" y="2" width="44" height="44" rx="8" stroke={mono ? '#FFFFFF' : '#EAB308'} strokeWidth="2.5" />
    <path d="M8 31H40V38C40 40.2 38.2 42 36 42H12C9.8 42 8 40.2 8 38V31Z" fill={mono ? '#FFFFFF' : '#1B2B4B'} />
    <text x="24" y="26" textAnchor="middle" fill="#FFFFFF" fontSize="15" fontWeight="900" fontFamily="Plus Jakarta Sans, sans-serif" letterSpacing="-0.5">
      BFC
    </text>
    <text x="24" y="38.5" textAnchor="middle" fill={mono ? '#18181B' : '#EAB308'} fontSize="6.5" fontWeight="800" fontFamily="Plus Jakarta Sans, sans-serif" letterSpacing="0.8">
      BOSSE
    </text>
  </svg>
);

const ProductIllustration = ({ iconType, disabled }) => {
  const palette = disabled
    ? { bg: '#E5E1D8', main: '#A1A1AA', accent: '#71717A', plate: '#D4D0C7' }
    : {
      'chicken-breast': { bg: '#FEF6E7', main: '#C96A1B', accent: '#EAB308', plate: '#F5E4C8' },
      'chicken-thigh': { bg: '#FEF4E6', main: '#BA5C16', accent: '#F59E0B', plate: '#F5E1C3' },
      drumstick: { bg: '#FDF3E7', main: '#C25E17', accent: '#FBBF24', plate: '#F3DFC1' },
      wing: { bg: '#FEF5E7', main: '#D4721F', accent: '#F59E0B', plate: '#F5E5C8' },
      head: { bg: '#FAF0E6', main: '#B45309', accent: '#D97706', plate: '#EFE0CE' },
      giblet: { bg: '#F7EFEA', main: '#8C3E18', accent: '#B45309', plate: '#E8D9CE' },
      crispy: { bg: '#FEF7E6', main: '#CA7A1C', accent: '#EAB308', plate: '#F3E5C2' },
      claw: { bg: '#FDF4E7', main: '#B8611B', accent: '#EA580C', plate: '#F2E0C7' },
      rice: { bg: '#F3F4F6', main: '#FFFFFF', accent: '#1B2B4B', plate: '#E4E4E7' },
      'sauce-cheese': { bg: '#FEF9C3', main: '#EAB308', accent: '#A16207', plate: '#FDE68A' },
      'sauce-spicy': { bg: '#FEE2E2', main: '#C62026', accent: '#991B1B', plate: '#FECACA' },
      'sauce-matah': { bg: '#ECFCCB', main: '#65A30D', accent: '#C62026', plate: '#D9F99D' },
      'drink-tea': { bg: '#FEF3C7', main: '#B45309', accent: '#F59E0B', plate: '#FDE68A' },
      'drink-lemon': { bg: '#FEFCE8', main: '#CA8A04', accent: '#EAB308', plate: '#FEF08A' },
      'drink-milo': { bg: '#F5EFEA', main: '#6B3E26', accent: '#15803D', plate: '#E5D5C8' },
      'drink-orange': { bg: '#FFEDD5', main: '#EA580C', accent: '#FB923C', plate: '#FED7AA' },
      'pkg-ori': { bg: '#F3F6FA', main: '#C25E17', accent: '#1B2B4B', plate: '#DCE4F0' },
      'pkg-geprek': { bg: '#FDECEC', main: '#C62026', accent: '#D97706', plate: '#F8D4D4' },
    }[iconType] || { bg: '#F5F2EB', main: '#C96A1B', accent: '#1B2B4B', plate: '#E5DFD3' };

  const isDrink = iconType?.startsWith('drink-');
  const isSauce = iconType?.startsWith('sauce-');
  const isRice = iconType === 'rice';
  const isPkg = iconType?.startsWith('pkg-');
  const isGeprek = iconType === 'pkg-geprek';

  return (
    <div
      className="w-full h-[84px] flex items-center justify-center relative overflow-hidden"
      style={{ backgroundColor: palette.bg }}
    >
      <svg width="88" height="64" viewBox="0 0 88 64" fill="none">
        {/* Base plate / shadow ring */}
        <ellipse cx="44" cy="52" rx="30" ry="7" fill={palette.plate} />

        {isDrink ? (
          <>
            <path d="M31 16H57L53 51C52.8 53 51.2 54 49 54H39C36.8 54 35.2 53 35 51L31 16Z" fill={palette.main} opacity="0.92" />
            <path d="M30 14H58V18H30V14Z" fill="#FFFFFF" stroke={palette.main} strokeWidth="1.5" />
            <rect x="46" y="6" width="3.5" height="16" rx="1.5" transform="rotate(14 46 6)" fill="#1B2B4B" />
            <rect x="37" y="24" width="6" height="6" rx="1.5" fill="#FFFFFF" opacity="0.45" />
            <rect x="46" y="30" width="5" height="5" rx="1.5" fill="#FFFFFF" opacity="0.35" />
          </>
        ) : isSauce ? (
          <>
            <path d="M28 24H60L56 49C55.6 51.5 53.5 53 51 53H37C34.5 53 32.4 51.5 32 49L28 24Z" fill="#FFFFFF" stroke={palette.accent} strokeWidth="2" />
            <ellipse cx="44" cy="24" rx="16" ry="5" fill={palette.main} />
            <ellipse cx="44" cy="24" rx="12" ry="3" fill={palette.accent} opacity="0.3" />
            <text x="44" y="42" textAnchor="middle" fill={palette.accent} fontSize="8" fontWeight="800" fontFamily="Plus Jakarta Sans, sans-serif">
              25ml
            </text>
          </>
        ) : isRice ? (
          <>
            <path d="M24 44C24 27 33 17 44 17C55 17 64 27 64 44H24Z" fill="#FFFFFF" stroke="#B8AFA0" strokeWidth="1.8" />
            <path d="M21 44H67L63 51H25L21 44Z" fill="#1B2B4B" />
            <circle cx="38" cy="30" r="1.5" fill="#D4D4D8" />
            <circle cx="46" cy="26" r="1.5" fill="#D4D4D8" />
            <circle cx="51" cy="34" r="1.5" fill="#D4D4D8" />
          </>
        ) : isPkg ? (
          <>
            {/* Rice dome on left */}
            <path d="M16 45C16 33 23 26 31 26C39 26 46 33 46 45H16Z" fill="#FFFFFF" stroke="#B8AFA0" strokeWidth="1.6" />
            {/* Crispy chicken piece on right */}
            <path
              d="M42 36C42 26 50 20 60 21C69 22 74 29 72 38C70 46 61 50 52 49C45 48 42 43 42 36Z"
              fill={isGeprek ? '#B85214' : palette.main}
              stroke="#7C2D12"
              strokeWidth="1.5"
            />
            {/* Sambal geprek topping */}
            {isGeprek && (
              <>
                <path
                  d="M47 32C51 27 60 26 66 30C69 33 67 38 61 39C54 40 46 37 47 32Z"
                  fill="#C62026"
                />
                <circle cx="54" cy="32" r="1.8" fill="#FEF08A" />
                <circle cx="61" cy="34" r="1.6" fill="#FEF08A" />
                <circle cx="57" cy="36" r="1.4" fill="#FCA5A5" />
              </>
            )}
            {/* Cucumber slice accent */}
            <circle cx="38" cy="46" r="5" fill="#4ADE80" stroke="#15803D" strokeWidth="1.2" />
          </>
        ) : (
          <>
            {/* Single Crispy Fried Chicken Cut */}
            <path
              d="M23 36C22 25 32 16 46 17C59 18 68 26 66 37C64 46 53 51 40 50C29 49 24 44 23 36Z"
              fill={palette.main}
              stroke="#7C2D12"
              strokeWidth="1.6"
            />
            {/* Crispy texture ridges */}
            <path d="M32 28C36 25 42 25 46 28" stroke={palette.accent} strokeWidth="2.5" strokeLinecap="round" />
            <path d="M40 36C45 33 52 33 57 36" stroke={palette.accent} strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="35" cy="39" r="2" fill={palette.accent} />
            <circle cx="53" cy="27" r="2" fill={palette.accent} />
          </>
        )}
      </svg>
    </div>
  );
};

const StaticQrisPlaque = ({ merchant, nmid }) => {
  // Deterministic crisp QR pattern matrix for authentic offline plaque appearance
  const cells = [
    '1111111010110101111111',
    '1000001001101001000001',
    '1011101011010101011101',
    '1011101000101101011101',
    '1011101010110001011101',
    '1000001011001001000001',
    '1111111010101001111111',
    '0000000011010100000000',
    '1011011100111010110101',
    '0100100110001101001010',
    '1101110011010111011011',
    '0010011101101000100100',
    '1011101010110110111010',
    '0100010101001001000101',
    '0000000010110101101011',
    '1111111001001010010100',
    '1000001010110101101011',
    '1011101011011010011101',
    '1011101000100101100010',
    '1011101011011010110101',
    '1000001001100101001010',
    '1111111010011010110111',
  ];

  return (
    <div className="bg-white border-2 border-[#18181B] rounded-xl p-3.5 max-w-[264px] mx-auto">
      <div className="flex items-center justify-between border-b border-[#DDD7CC] pb-2 mb-2.5">
        <div className="flex items-center gap-1.5">
          <span className="bg-[#C62026] text-white font-extrabold text-[11px] px-1.5 py-0.5 rounded tracking-wider">
            QRIS
          </span>
          <span className="text-[10px] font-bold text-[#52525B]">QR Code Standar</span>
        </div>
        <span className="text-[10px] font-bold text-[#1B2B4B]">GPN</span>
      </div>
      <div className="text-center mb-2">
        <p className="text-[12px] font-extrabold text-[#18181B] tracking-tight">{merchant}</p>
        <p className="text-[10px] font-mono text-[#52525B]">NMID: {nmid}</p>
      </div>
      <div className="bg-white p-2 border border-[#DDD7CC] rounded-lg flex items-center justify-center">
        <svg width="176" height="176" viewBox="0 0 22 22" shapeRendering="crispEdges">
          <rect width="22" height="22" fill="#FFFFFF" />
          {cells.map((row, y) =>
            row.split('').map((val, x) =>
              val === '1' ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#18181B" /> : null
            )
          )}
        </svg>
      </div>
      <p className="text-[10px] text-center text-[#52525B] mt-2 font-medium">
        Menerima GoPay, OVO, DANA, ShopeePay & m-Banking
      </p>
    </div>
  );
};

// ============================================================================
// 4. KOMPONEN PRATINJAU STRUK THERMAL 58MM
// ============================================================================

const ThermalReceiptPreview = ({ tx, settings, compact = false }) => {
  if (!tx) return null;
  return (
    <div
      className={`bg-white mx-auto border border-[#DDD7CC] font-mono text-[#18181B] relative ${compact ? 'w-full max-w-[260px] p-3 text-[11px]' : 'w-[280px] p-4 text-[12px]'
        }`}
      style={{
        backgroundImage:
          'radial-gradient(circle at 6px 0, transparent 4px, #FFFFFF 4.5px), radial-gradient(circle at 6px 100%, transparent 4px, #FFFFFF 4.5px)',
      }}
    >
      {/* Serrated top visual edge */}
      <div
        className="h-1.5 -mt-4 -mx-4 mb-3 opacity-70"
        style={{
          backgroundImage: 'repeating-linear-gradient(135deg, #DDD7CC 0 4px, transparent 4px 8px)',
        }}
      />

      <div className="flex flex-col items-center text-center mb-2.5">
        <BfcLogoMark size={compact ? 28 : 34} mono />
        <p className="font-bold text-[12px] mt-1.5 leading-tight">{settings.storeName}</p>
        <p className="text-[10px] text-[#52525B] leading-snug mt-0.5">{settings.storeAddress}</p>
        <p className="text-[10px] font-bold mt-0.5">WA Partai Besar: {settings.waContact}</p>
        {settings.receiptHeader && (
          <p className="text-[10px] text-[#52525B] mt-0.5">{settings.receiptHeader}</p>
        )}
      </div>

      <div className="border-t border-dashed border-[#B8AFA0] my-2" />

      <div className="space-y-0.5 text-[10.5px]">
        <div className="flex justify-between">
          <span>No:</span>
          <span className="font-bold tabular-nums">{tx.code}</span>
        </div>
        <div className="flex justify-between">
          <span>Waktu:</span>
          <span className="tabular-nums">03/12/2026 {tx.createdAt}</span>
        </div>
        <div className="flex justify-between">
          <span>Kasir:</span>
          <span>{tx.cashier}</span>
        </div>
        {tx.status === 'voided' && (
          <div className="mt-1 bg-[#FEE2E2] text-[#991B1B] font-bold text-center py-0.5">
            *** TRANSAKSI DIBATALKAN (VOID) ***
          </div>
        )}
      </div>

      <div className="border-t border-dashed border-[#B8AFA0] my-2" />

      <div className="space-y-1.5 text-[11px]">
        {tx.items.map((item, idx) => (
          <div key={idx}>
            <div className="flex justify-between gap-2">
              <span className="font-semibold leading-tight">{item.name}</span>
              <span className="tabular-nums shrink-0">{formatIDR(item.price * item.qty)}</span>
            </div>
            <div className="text-[10px] text-[#52525B] tabular-nums">
              {item.qty} x {formatIDR(item.price)}
            </div>
            {item.notes && (
              <div className="text-[10px] font-bold text-[#18181B] pl-2">
                - {item.notes}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="border-t border-dashed border-[#B8AFA0] my-2" />

      <div className="space-y-1 text-[11px]">
        <div className="flex justify-between font-bold text-[12px]">
          <span>TOTAL</span>
          <span className="tabular-nums">{formatIDR(tx.totalAmount)}</span>
        </div>
        <div className="flex justify-between">
          <span>Bayar ({tx.paymentMethod.toUpperCase()})</span>
          <span className="tabular-nums">{formatIDR(tx.amountPaid)}</span>
        </div>
        {tx.paymentMethod === 'cash' && (
          <div className="flex justify-between font-bold">
            <span>Kembalian</span>
            <span className="tabular-nums">{formatIDR(tx.changeAmount)}</span>
          </div>
        )}
      </div>

      <div className="border-t border-dashed border-[#B8AFA0] my-2.5" />

      <p className="text-center text-[10px] text-[#52525B] leading-snug">
        {settings.receiptFooter}
      </p>

      <div
        className="h-1.5 -mb-4 -mx-4 mt-3 opacity-70"
        style={{
          backgroundImage: 'repeating-linear-gradient(45deg, #DDD7CC 0 4px, transparent 4px 8px)',
        }}
      />
    </div>
  );
};

// ============================================================================
// 5. KOMPONEN UTAMA APLIKASI PROTOTIPE POS BFC
// ============================================================================

export default function App() {
  // --- Prototype Inspector Controls ---
  const [role, setRole] = useState('kasir'); // 'kasir' | 'owner'
  const [signal, setSignal] = useState('online'); // 'online' | 'slow' | 'offline'
  const [screenOverride, setScreenOverride] = useState('main'); // 'pin' | 'open-cashier' | 'main'
  const [showInspector, setShowInspector] = useState(true);

  // --- Core Navigation & Hardware ---
  const [activeTab, setActiveTab] = useState('pos'); // kasir: pos|stok|riwayat|tutup ; owner: dashboard|pos|riwayat|kelola
  const [printerConnected, setPrinterConnected] = useState(true);
  const [toast, setToast] = useState(null);

  // --- Business State (Connected Live Across All Screens) ---
  const [products, setProducts] = useState(INITIAL_PRODUCTS);
  const [transactions, setTransactions] = useState(INITIAL_TRANSACTIONS);
  const [expenses, setExpenses] = useState(INITIAL_EXPENSES);
  const [storeSettings, setStoreSettings] = useState(INITIAL_STORE_SETTINGS);
  const [users, setUsers] = useState(INITIAL_USERS);
  const [openingCash, setOpeningCash] = useState(200000);
  const [sessionStatus, setSessionStatus] = useState('open'); // 'open' | 'closed'

  // --- POS & Cart State ---
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [cart, setCart] = useState([]); // [{ productId, qty, notes }]
  const [sheetStage, setSheetStage] = useState(null); // null | 'cart' | 'payment'
  const [expandedNoteId, setExpandedNoteId] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [cashReceived, setCashReceived] = useState('');
  const [activeReceiptTx, setActiveReceiptTx] = useState(null);
  const [printError, setPrintError] = useState(false);

  // --- PIN Screen State ---
  const [pinValue, setPinValue] = useState('');
  const [pinAttempts, setPinAttempts] = useState(0);
  const [pinShake, setPinShake] = useState(false);

  // --- Buka Kasir State ---
  const [openModalInput, setOpenModalInput] = useState('200000');
  const [openStockDraft, setOpenStockDraft] = useState(() => {
    const draft = {};
    INITIAL_PRODUCTS.filter((p) => p.type === 'single' && p.resetOnClose).forEach((p) => {
      draft[p.id] = p.stock;
    });
    return draft;
  });

  // --- Stok & Kas Sub-Tab State ---
  const [opsSubTab, setOpsSubTab] = useState('restock'); // 'restock' | 'expenses'
  const [restockDelta, setRestockDelta] = useState({});
  const [showExpenseSheet, setShowExpenseSheet] = useState(false);
  const [expenseName, setExpenseName] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseNotes, setExpenseNotes] = useState('');

  // --- Tutup Hari Wizard State ---
  const [closeStep, setCloseStep] = useState(1); // 1 | 2
  const [closeCounts, setCloseCounts] = useState({}); // { [productId]: { matang, dibuang, dibawa, rusak } }
  const [actualDrawerCash, setActualDrawerCash] = useState('');
  const [closeCashNote, setCloseCashNote] = useState('');
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);

  // --- Riwayat & Void State ---
  const [historySearch, setHistorySearch] = useState('');
  const [historyRange, setHistoryRange] = useState('today'); // 'today' | '7d' | '14d' | 'cloud'
  const [historyMethod, setHistoryMethod] = useState('all'); // 'all' | 'cash' | 'qris' | 'transfer'
  const [detailTx, setDetailTx] = useState(null);
  const [voidModalTx, setVoidModalTx] = useState(null);
  const [voidReason, setVoidReason] = useState('');
  const [voidRestoreStock, setVoidRestoreStock] = useState(true);

  // --- Dashboard Owner State ---
  const [dashRange, setDashRange] = useState('today'); // 'today' | 'yesterday' | '7d' | 'month'
  const [showExportSheet, setShowExportSheet] = useState(false);
  const [exportReportType, setExportReportType] = useState('harian');
  const [showStockPeek, setShowStockPeek] = useState(false);

  // --- Kelola Owner State ---
  const [kelolaSubPage, setKelolaSubPage] = useState(null); // null | 'products' | 'payment' | 'store' | 'users'
  const [kelolaCatFilter, setKelolaCatFilter] = useState('all');
  const [editingProduct, setEditingProduct] = useState(null); // null | 'new' | productObj
  const [prodForm, setProdForm] = useState({
    name: '',
    categoryId: 'makanan',
    price: '',
    type: 'single',
    isTrackStock: true,
    resetOnClose: true,
    stock: '10',
    comp1: 'p-dada',
    comp2: 'p-nasi',
    compressedKb: 64,
  });
  const [newUserName, setNewUserName] = useState('');
  const [newUserRole, setNewUserRole] = useState('kasir');

  // --- Toast Helper ---
  const showToast = useCallback((message, type = 'info') => {
    setToast({ id: Date.now(), message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(timer);
  }, [toast]);

  // --- Switch Role cleanly adjusts tabs ---
  const handleSwitchRole = (nextRole) => {
    setRole(nextRole);
    setKelolaSubPage(null);
    setDetailTx(null);
    setVoidModalTx(null);
    if (nextRole === 'owner') {
      setActiveTab('dashboard');
      showToast('Beralih ke akun Owner (Pak Hendra)', 'info');
    } else {
      setActiveTab('pos');
      showToast('Beralih ke akun Kasir (Rina)', 'info');
    }
  };

  // --- Derived Metrics ---
  const activeUserName = role === 'owner' ? 'Pak Hendra' : 'Rina';

  const pendingSyncCount = useMemo(
    () => transactions.filter((t) => t.syncStatus === 'pending').length,
    [transactions]
  );

  const todayTransactions = useMemo(
    () => transactions.filter((t) => t.rangeTag === 'today'),
    [transactions]
  );

  const todayCompletedTx = useMemo(
    () => todayTransactions.filter((t) => t.status === 'completed'),
    [todayTransactions]
  );

  const todaySalesCash = useMemo(
    () => todayCompletedTx.filter((t) => t.paymentMethod === 'cash').reduce((s, t) => s + t.totalAmount, 0),
    [todayCompletedTx]
  );

  const todaySalesQris = useMemo(
    () => todayCompletedTx.filter((t) => t.paymentMethod === 'qris').reduce((s, t) => s + t.totalAmount, 0),
    [todayCompletedTx]
  );

  const todaySalesTransfer = useMemo(
    () => todayCompletedTx.filter((t) => t.paymentMethod === 'transfer').reduce((s, t) => s + t.totalAmount, 0),
    [todayCompletedTx]
  );

  const todayGrossRevenue = todaySalesCash + todaySalesQris + todaySalesTransfer;
  const todayTotalExpenses = useMemo(() => expenses.reduce((s, e) => s + e.amount, 0), [expenses]);
  const todayNetCash = todayGrossRevenue - todayTotalExpenses;
  const expectedDrawerCash = openingCash + todaySalesCash - todayTotalExpenses;

  const lowStockItems = useMemo(
    () => products.filter((p) => p.type === 'single' && p.isTrackStock && p.resetOnClose && p.stock > 0 && p.stock <= 3),
    [products]
  );

  const cartSummary = useMemo(() => {
    const productMap = new Map(products.map((p) => [p.id, p]));
    let totalQty = 0;
    let totalPrice = 0;
    const detailed = cart
      .map((item) => {
        const prod = productMap.get(item.productId);
        if (!prod) return null;
        totalQty += item.qty;
        totalPrice += prod.price * item.qty;
        return { ...item, product: prod };
      })
      .filter(Boolean);
    return { totalQty, totalPrice, detailed };
  }, [cart, products]);

  // --- Manual Sync Simulation ---
  const handleManualSync = () => {
    if (signal === 'offline') {
      showToast('Sinyal putus. Data tetap aman di antrean lokal HP.', 'danger');
      return;
    }
    if (pendingSyncCount === 0) {
      showToast('Semua data sudah tersinkron ke Supabase Cloud.', 'success');
      return;
    }
    setTransactions((prev) => prev.map((t) => ({ ...t, syncStatus: 'synced' })));
    showToast(`${pendingSyncCount} transaksi pending berhasil disinkronkan!`, 'success');
  };

  // --- Cart Operations ---
  const addToCart = (product) => {
    const info = getProductStockInfo(product, products, cart);
    if (info.isOutOfStock) {
      showToast(`${product.name} sedang habis (stok 0).`, 'danger');
      return;
    }
    if (info.isLockedByCart) {
      showToast(`Stok komponen ${product.name} sudah terpakai semua di keranjang.`, 'warning');
      return;
    }
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        return prev.map((i) => (i.productId === product.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { productId: product.id, qty: 1, notes: '' }];
    });
  };

  const decrementFromCart = (productId) => {
    setCart((prev) =>
      prev
        .map((i) => (i.productId === productId ? { ...i, qty: i.qty - 1 } : i))
        .filter((i) => i.qty > 0)
    );
  };

  const removeFromCart = (productId) => {
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  };

  const toggleNoteChip = (productId, chip) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.productId !== productId) return item;
        const parts = item.notes
          ? item.notes
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
          : [];
        const exists = parts.includes(chip);
        let nextParts;
        if (exists) {
          nextParts = parts.filter((p) => p !== chip);
        } else {
          // If choosing a Level 1-5 or Tidak Pedas, replace previous spice level cleanly
          const isSpice = chip.startsWith('Level') || chip === 'Tidak Pedas';
          const filtered = isSpice
            ? parts.filter((p) => !p.startsWith('Level') && p !== 'Tidak Pedas')
            : parts;
          nextParts = [...filtered, chip];
        }
        return { ...item, notes: nextParts.join(', ') };
      })
    );
  };

  const updateNoteText = (productId, text) => {
    setCart((prev) => prev.map((item) => (item.productId === productId ? { ...item, notes: text } : item)));
  };

  // --- Complete Checkout Transaction ---
  const handleCompleteTransaction = () => {
    if (cartSummary.detailed.length === 0) return;
    const total = cartSummary.totalPrice;
    const paid = paymentMethod === 'cash' ? Number(cashReceived || 0) : total;
    if (paymentMethod === 'cash' && paid < total) return;

    const usage = getReservedComponentUsage(cart, products);
    const newlyLowNames = [];

    // Deduct component stocks immediately (ledger delta)
    setProducts((prev) =>
      prev.map((p) => {
        const used = usage[p.id] || 0;
        if (used <= 0) return p;
        const nextStock = Math.max(0, p.stock - used);
        if (p.resetOnClose && nextStock > 0 && nextStock <= 3 && p.stock > 3) {
          newlyLowNames.push(`${p.name} (${nextStock})`);
        }
        return { ...p, stock: nextStock };
      })
    );

    const nextSeq = String(transactions.length + 11).padStart(4, '0');
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');

    const newTx = {
      id: `tx-${Date.now()}`,
      code: `BFC-20261203-${nextSeq}`,
      createdAt: `${hh}:${mm} WIB`,
      dateGroup: 'Hari Ini • 3 Des 2026',
      rangeTag: 'today',
      cashier: activeUserName,
      paymentMethod,
      totalAmount: total,
      amountPaid: paid,
      changeAmount: paymentMethod === 'cash' ? paid - total : 0,
      status: 'completed',
      syncStatus: signal === 'offline' ? 'pending' : 'synced',
      items: cartSummary.detailed.map((d) => ({
        productId: d.productId,
        name: d.product.name,
        price: d.product.price,
        qty: d.qty,
        notes: d.notes,
      })),
    };

    setTransactions((prev) => [newTx, ...prev]);
    setCart([]);
    setSheetStage(null);
    setCashReceived('');
    setPrintError(false);
    setActiveReceiptTx(newTx);

    if (newlyLowNames.length > 0) {
      showToast(`Segera Goreng! Stok menipis: ${newlyLowNames.join(', ')}`, 'warning');
    } else if (signal === 'offline') {
      showToast('Transaksi tersimpan lokal (Offline). Antrean sync +1.', 'warning');
    } else {
      showToast('Transaksi berhasil disimpan (<100ms).', 'success');
    }
  };

  // --- Print Thermal Simulation ---
  const handlePrintReceipt = (viaFallback = false) => {
    if (viaFallback) {
      setPrintError(false);
      showToast('Mengirim struk 58mm ke Cetak Sistem / RawBT...', 'info');
      return;
    }
    if (!printerConnected) {
      setPrintError(true);
      showToast('Printer Bluetooth 58mm tidak terhubung.', 'danger');
      return;
    }
    setPrintError(false);
    showToast('Mencetak nota 58mm via BLE ESC/POS (Offline Ready)...', 'success');
  };

  // --- PIN Logic ---
  const handlePinDigit = (digit) => {
    if (pinAttempts >= 5) return;
    const next = (pinValue + digit).slice(0, 6);
    setPinValue(next);
    if (next.length === 6) {
      if (next === '123456') {
        setTimeout(() => {
          setPinValue('');
          setPinAttempts(0);
          setScreenOverride('main');
          showToast(`Selamat bertugas, ${activeUserName}!`, 'success');
        }, 120);
      } else {
        setPinShake(true);
        setPinAttempts((a) => a + 1);
        setTimeout(() => {
          setPinShake(false);
          setPinValue('');
        }, 420);
      }
    }
  };

  // --- Buka Kasir Submit ---
  const handleOpenCashierSubmit = () => {
    const modalNum = Math.max(0, Number(openModalInput || 0));
    setOpeningCash(modalNum);
    setProducts((prev) =>
      prev.map((p) => {
        if (p.type === 'single' && p.resetOnClose && openStockDraft[p.id] !== undefined) {
          return { ...p, stock: Math.max(0, Number(openStockDraft[p.id]) || 0) };
        }
        return p;
      })
    );
    setSessionStatus('open');
    setScreenOverride('main');
    setActiveTab('pos');
    showToast(`Kasir dibuka! Modal awal ${formatIDR(modalNum)}.`, 'success');
  };

  // --- Restock Submit ---
  const totalRestockAdded = Object.values(restockDelta).reduce((s, v) => s + (Number(v) || 0), 0);
  const handleSaveRestock = () => {
    if (totalRestockAdded <= 0) return;
    setProducts((prev) =>
      prev.map((p) => {
        const add = Number(restockDelta[p.id] || 0);
        if (add <= 0) return p;
        return { ...p, stock: p.stock + add };
      })
    );
    setRestockDelta({});
    showToast(`Berhasil menambah +${totalRestockAdded} stok ke etalase!`, 'success');
  };

  // --- Add Expense ---
  const handleAddExpense = () => {
    const amt = Number(expenseAmount || 0);
    if (!expenseName.trim() || amt <= 0) {
      showToast('Isi nama keperluan dan nominal pengeluaran.', 'danger');
      return;
    }
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} WIB`;
    setExpenses((prev) => [
      {
        id: `exp-${Date.now()}`,
        itemName: expenseName.trim(),
        amount: amt,
        time: timeStr,
        notes: expenseNotes.trim(),
        by: activeUserName,
      },
      ...prev,
    ]);
    setExpenseName('');
    setExpenseAmount('');
    setExpenseNotes('');
    setShowExpenseSheet(false);
    showToast(`Pengeluaran ${formatIDR(amt)} dicatat. Saldo laci diperbarui.`, 'success');
  };

  // --- Confirm Close Day (21.00 WIB) ---
  const handleConfirmCloseDay = () => {
    setProducts((prev) =>
      prev.map((p) => {
        if (p.type === 'single' && p.isTrackStock && p.resetOnClose) {
          return { ...p, stock: 0 };
        }
        // Saus cup 25ml (resetOnClose: false) dipertahankan (carry-over)
        return p;
      })
    );
    setSessionStatus('closed');
    setShowCloseConfirm(false);
    setCloseStep(1);
    setCloseCounts({});
    setActualDrawerCash('');
    setCloseCashNote('');
    showToast('Tutup Hari selesai! Ayam & nasi di-reset ke 0, saus cup lanjut besok.', 'success');
  };

  // --- Void Transaction (Owner Only) ---
  const handleConfirmVoid = () => {
    if (!voidModalTx || !voidReason.trim()) {
      showToast('Alasan pembatalan (Void) wajib diisi.', 'danger');
      return;
    }

    if (voidRestoreStock) {
      // Restore component stocks
      const productMap = new Map(products.map((p) => [p.id, p]));
      const restoreMap = {};
      voidModalTx.items.forEach((it) => {
        const prod = productMap.get(it.productId);
        if (!prod) return;
        if (prod.type === 'single' && prod.isTrackStock) {
          restoreMap[prod.id] = (restoreMap[prod.id] || 0) + it.qty;
        } else if (prod.type === 'bundle' && prod.bundleComponents) {
          prod.bundleComponents.forEach((comp) => {
            restoreMap[comp.productId] = (restoreMap[comp.productId] || 0) + it.qty * comp.qty;
          });
        }
      });
      setProducts((prev) =>
        prev.map((p) => (restoreMap[p.id] ? { ...p, stock: p.stock + restoreMap[p.id] } : p))
      );
    }

    setTransactions((prev) =>
      prev.map((t) =>
        t.id === voidModalTx.id
          ? {
            ...t,
            status: 'voided',
            voidReason: voidReason.trim(),
            voidedBy: activeUserName,
            restoredStock: voidRestoreStock,
          }
          : t
      )
    );

    setDetailTx((prev) =>
      prev && prev.id === voidModalTx.id
        ? { ...prev, status: 'voided', voidReason: voidReason.trim(), restoredStock: voidRestoreStock }
        : prev
    );
    setVoidModalTx(null);
    setVoidReason('');
    showToast(
      voidRestoreStock
        ? 'Transaksi di-VOID & stok komponen dikembalikan ke etalase.'
        : 'Transaksi di-VOID tanpa pengembalian stok.',
      'warning'
    );
  };

  // --- Owner Save Product CRUD ---
  const handleOpenEditProduct = (prod) => {
    if (prod === 'new') {
      setProdForm({
        name: '',
        categoryId: 'makanan',
        price: '12000',
        type: 'single',
        isTrackStock: true,
        resetOnClose: true,
        stock: '10',
        comp1: 'p-dada',
        comp2: 'p-nasi',
        compressedKb: 58,
      });
      setEditingProduct('new');
    } else {
      setProdForm({
        name: prod.name,
        categoryId: prod.categoryId,
        price: String(prod.price),
        type: prod.type,
        isTrackStock: prod.isTrackStock,
        resetOnClose: prod.resetOnClose,
        stock: String(prod.stock),
        comp1: prod.bundleComponents?.[0]?.productId || 'p-dada',
        comp2: prod.bundleComponents?.[1]?.productId || 'p-nasi',
        compressedKb: 64,
      });
      setEditingProduct(prod);
    }
  };

  const handleSaveProductForm = () => {
    if (!prodForm.name.trim() || Number(prodForm.price) <= 0) {
      showToast('Lengkapi nama produk dan harga yang valid.', 'danger');
      return;
    }
    const payload = {
      name: prodForm.name.trim(),
      categoryId: prodForm.categoryId,
      price: Number(prodForm.price),
      type: prodForm.type,
      isTrackStock: prodForm.categoryId === 'minuman' ? false : prodForm.isTrackStock,
      resetOnClose: prodForm.resetOnClose,
      stock: prodForm.type === 'bundle' ? 0 : Number(prodForm.stock) || 0,
      iconType:
        prodForm.categoryId === 'paket-geprek'
          ? 'pkg-geprek'
          : prodForm.categoryId === 'paket-original'
            ? 'pkg-ori'
            : prodForm.categoryId === 'minuman'
              ? 'drink-tea'
              : 'chicken-breast',
      active: true,
      bundleComponents:
        prodForm.type === 'bundle'
          ? [
            { productId: prodForm.comp1, qty: 1 },
            { productId: prodForm.comp2, qty: 1 },
          ]
          : undefined,
    };

    if (editingProduct === 'new') {
      setProducts((prev) => [{ id: `p-custom-${Date.now()}`, ...payload }, ...prev]);
      showToast(
        signal === 'offline'
          ? 'Produk disimpan lokal (WebP 58 KB) • Akan disinkronkan otomatis.'
          : 'Produk baru ditambahkan ke katalog POS!',
        'success'
      );
    } else {
      setProducts((prev) => prev.map((p) => (p.id === editingProduct.id ? { ...p, ...payload } : p)));
      showToast('Perubahan produk tersimpan & langsung aktif di POS.', 'success');
    }
    setEditingProduct(null);
  };

  // --- Filtered Products for POS ---
  const filteredPosProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (!p.active) return false;
      const matchCat = selectedCategory === 'all' || p.categoryId === selectedCategory;
      const matchSearch = !q || p.name.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [products, selectedCategory, searchQuery]);

  // --- Dashboard Metrics per Selected Date Range ---
  const dashboardStats = useMemo(() => {
    if (dashRange === 'today') {
      const itemSalesMap = {};
      let totalSoldUnits = 0;
      todayCompletedTx.forEach((tx) => {
        tx.items.forEach((it) => {
          totalSoldUnits += it.qty;
          if (!itemSalesMap[it.name]) {
            itemSalesMap[it.name] = { name: it.name, qty: 0, revenue: 0 };
          }
          itemSalesMap[it.name].qty += it.qty;
          itemSalesMap[it.name].revenue += it.qty * it.price;
        });
      });
      const ranking = Object.values(itemSalesMap).sort((a, b) => b.qty - a.qty).slice(0, 6);
      const remainingStock = products
        .filter((p) => p.type === 'single' && p.isTrackStock && p.resetOnClose)
        .reduce((s, p) => s + p.stock, 0);

      return {
        gross: todayGrossRevenue,
        expenses: todayTotalExpenses,
        net: todayNetCash,
        cash: todaySalesCash,
        qris: todaySalesQris,
        transfer: todaySalesTransfer,
        txCount: todayCompletedTx.length,
        voidCount: todayTransactions.filter((t) => t.status === 'voided').length,
        soldUnits: totalSoldUnits,
        remainingStock,
        ranking,
      };
    }

    // Realistic historical presets for Yesterday, 7 Days, This Month
    const presets = {
      yesterday: {
        gross: 1185000,
        expenses: 62000,
        cash: 745000,
        qris: 320000,
        transfer: 120000,
        txCount: 54,
        voidCount: 1,
        soldUnits: 128,
        remainingStock: 0,
        ranking: [
          { name: 'Dada Geprek + Nasi', qty: 28, revenue: 504000 },
          { name: 'Es Teh', qty: 36, revenue: 108000 },
          { name: 'Tepong Original + Nasi', qty: 19, revenue: 285000 },
          { name: 'Paha Bawah Geprek + Nasi', qty: 14, revenue: 210000 },
          { name: 'Saos Keju', qty: 12, revenue: 36000 },
        ],
      },
      '7d': {
        gross: 8420000,
        expenses: 435000,
        cash: 5210000,
        qris: 2340000,
        transfer: 870000,
        txCount: 382,
        voidCount: 4,
        soldUnits: 912,
        remainingStock: products
          .filter((p) => p.type === 'single' && p.isTrackStock && p.resetOnClose)
          .reduce((s, p) => s + p.stock, 0),
        ranking: [
          { name: 'Dada Geprek + Nasi', qty: 194, revenue: 3492000 },
          { name: 'Es Teh', qty: 248, revenue: 744000 },
          { name: 'Tepong Geprek + Nasi', qty: 132, revenue: 2376000 },
          { name: 'Paha Bawah Original + Nasi', qty: 98, revenue: 1176000 },
          { name: 'Sayap Geprek + Nasi', qty: 64, revenue: 896000 },
        ],
      },
      month: {
        gross: 34850000,
        expenses: 1890000,
        cash: 21400000,
        qris: 9820000,
        transfer: 3630000,
        txCount: 1560,
        voidCount: 11,
        soldUnits: 3740,
        remainingStock: products
          .filter((p) => p.type === 'single' && p.isTrackStock && p.resetOnClose)
          .reduce((s, p) => s + p.stock, 0),
        ranking: [
          { name: 'Dada Geprek + Nasi', qty: 785, revenue: 14130000 },
          { name: 'Es Teh', qty: 1020, revenue: 3060000 },
          { name: 'Tepong Original + Nasi', qty: 540, revenue: 8100000 },
          { name: 'Paha Bawah Geprek + Nasi', qty: 412, revenue: 6180000 },
          { name: 'Usus Crispy', qty: 235, revenue: 2350000 },
        ],
      },
    };
    const p = presets[dashRange];
    return { ...p, net: p.gross - p.expenses };
  }, [
    dashRange,
    todayCompletedTx,
    todayGrossRevenue,
    todayNetCash,
    todaySalesCash,
    todaySalesQris,
    todaySalesTransfer,
    todayTotalExpenses,
    todayTransactions,
    products,
  ]);

  // --- Signal Pill Config ---
  const signalMeta = {
    online: { label: 'Lancar', bg: '#DCFCE7', fg: '#15803D', dot: '#16A34A' },
    slow: { label: 'Lambat', bg: '#FEF3C7', fg: '#92400E', dot: '#D97706' },
    offline: { label: 'Putus', bg: '#FEE2E2', fg: '#991B1B', dot: '#DC2626' },
  }[signal];

  // --- Bottom Nav Items per Role ---
  const bottomNavItems =
    role === 'kasir'
      ? [
        { id: 'pos', label: 'Kasir', icon: ShoppingBag },
        { id: 'stok', label: 'Stok & Kas', icon: Package, badge: lowStockItems.length > 0 ? lowStockItems.length : null },
        { id: 'riwayat', label: 'Riwayat', icon: History },
        { id: 'tutup', label: 'Tutup Hari', icon: Moon },
      ]
      : [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'pos', label: 'Kasir', icon: ShoppingBag },
        { id: 'riwayat', label: 'Riwayat', icon: History },
        { id: 'kelola', label: 'Kelola', icon: Settings },
      ];

  // ============================================================================
  // RENDERERS FOR EACH SCREEN
  // ============================================================================

  // --- SCREEN 1: PIN 6-DIGIT OFFLINE ---
  const renderPinScreen = () => {
    const locked = pinAttempts >= 5;
    return (
      <div className="flex flex-col h-full bg-[#F7F5F0] px-5 py-6 justify-between">
        <div className="flex flex-col items-center text-center pt-4">
          <BfcLogoMark size={56} />
          <h1 className="text-[18px] font-extrabold text-[#18181B] mt-3 tracking-tight">
            {storeSettings.storeName}
          </h1>
          <p className="text-[13px] text-[#52525B] font-medium mt-0.5">
            Halo, <span className="font-bold text-[#18181B]">{activeUserName}</span> •{' '}
            {role === 'owner' ? 'Owner' : 'Kasir Warung'}
          </p>

          <div className="inline-flex items-center gap-1.5 mt-3 px-3 py-1 rounded-full bg-[#DCFCE7] text-[#15803D] text-[11px] font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            Mode Offline Siap • PIN Lokal Terenkripsi
          </div>
        </div>

        {/* PIN Dots */}
        <div className="flex flex-col items-center my-4">
          <p className="text-[13px] font-semibold text-[#52525B] mb-4">
            {locked ? 'Akses PIN Lokal Terkunci' : 'Masukkan 6-Digit PIN Kasir'}
          </p>

          <div className={`flex items-center gap-3.5 ${pinShake ? 'bfc-shake' : ''}`}>
            {[0, 1, 2, 3, 4, 5].map((idx) => {
              const filled = idx < pinValue.length;
              return (
                <div
                  key={idx}
                  className={`w-4 h-4 rounded-full border-2 transition-all duration-100 ${pinShake
                      ? 'bg-[#DC2626] border-[#DC2626]'
                      : filled
                        ? 'bg-[#1B2B4B] border-[#1B2B4B] scale-110'
                        : 'bg-white border-[#B8AFA0]'
                    }`}
                />
              );
            })}
          </div>

          <div className="h-6 mt-3 flex items-center justify-center">
            {locked ? (
              <span className="text-[12px] font-bold text-[#991B1B]">
                5x salah PIN. Wajib login ulang dengan internet.
              </span>
            ) : pinAttempts > 0 ? (
              <span className="text-[12px] font-bold text-[#991B1B]">
                PIN salah. Sisa percobaan: {5 - pinAttempts} dari 5
              </span>
            ) : (
              <span className="text-[11px] font-medium text-[#71717A] bg-[#EFECE6] px-2.5 py-0.5 rounded-full">
                Petunjuk Demo: masukkan <strong className="font-mono text-[#18181B]">123456</strong>
              </span>
            )}
          </div>
        </div>

        {/* Keypad 3x4 */}
        {locked ? (
          <div className="bg-[#FEE2E2] border border-[#FCA5A5] rounded-xl p-4 text-center space-y-3">
            <Lock className="w-7 h-7 text-[#991B1B] mx-auto" />
            <p className="text-[13px] text-[#991B1B] font-semibold leading-snug">
              Sesi lokal dikunci demi keamanan. Hubungkan internet untuk masuk kembali menggunakan password akun.
            </p>
            <button
              onClick={() => {
                setPinAttempts(0);
                setPinValue('');
                showToast('Simulasi login ulang online berhasil. Silakan masukkan PIN.', 'info');
              }}
              className="w-full h-12 rounded-lg bg-[#C62026] text-white font-bold text-[14px] active:bg-[#9E161B]"
            >
              Login Ulang Online (Reset Demo)
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2.5 pb-2">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
              <button
                key={num}
                onClick={() => handlePinDigit(num)}
                className="h-[54px] rounded-xl bg-white border border-[#DDD7CC] text-[22px] font-bold text-[#18181B] tabular-nums active:scale-95 active:bg-[#EFECE6] transition-transform"
              >
                {num}
              </button>
            ))}
            <button
              onClick={() => {
                handleSwitchRole(role === 'kasir' ? 'owner' : 'kasir');
              }}
              className="h-[54px] rounded-xl bg-[#EFECE6] text-[11px] font-bold text-[#52525B] leading-tight px-2 active:scale-95"
            >
              Ganti Akun
            </button>
            <button
              onClick={() => handlePinDigit('0')}
              className="h-[54px] rounded-xl bg-white border border-[#DDD7CC] text-[22px] font-bold text-[#18181B] tabular-nums active:scale-95 active:bg-[#EFECE6]"
            >
              0
            </button>
            <button
              onClick={() => setPinValue((v) => v.slice(0, -1))}
              className="h-[54px] rounded-xl bg-[#EFECE6] flex items-center justify-center text-[#18181B] active:scale-95"
              aria-label="Hapus digit"
            >
              <Delete className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>
    );
  };

  // --- SCREEN 2: BUKA KASIR PAGI (06.00 WIB) ---
  const renderOpenCashierScreen = () => {
    const dailyItems = products.filter((p) => p.type === 'single' && p.resetOnClose);
    const carryOverSauces = products.filter((p) => p.type === 'single' && p.isTrackStock && !p.resetOnClose);

    return (
      <div className="flex flex-col h-full bg-[#F7F5F0]">
        {/* Header */}
        <div className="bg-[#1B2B4B] text-white px-4 py-3.5 shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sun className="w-5 h-5 text-[#EAB308]" />
              <h1 className="text-[17px] font-bold">Buka Kasir Pagi</h1>
            </div>
            <button
              onClick={() => setScreenOverride('main')}
              className="text-[12px] font-semibold text-white/80 hover:text-white px-2 py-1 rounded bg-white/10"
            >
              Tutup
            </button>
          </div>
          <p className="text-[12px] text-white/80 mt-0.5">
            Kamis, 3 Des 2026 • Jam Operasional 06.00–21.00 WIB
          </p>
        </div>

        {/* Scroll Body */}
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 pb-24">
          {/* Section 1: Modal Kembalian */}
          <div className="bg-white border border-[#DDD7CC] rounded-xl p-3.5">
            <label className="block text-[13px] font-bold text-[#18181B] mb-2">
              1. Modal Uang Kembalian Pagi (Laci)
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[15px] font-bold text-[#52525B]">
                Rp
              </span>
              <input
                type="number"
                value={openModalInput}
                onChange={(e) => setOpenModalInput(e.target.value)}
                className="w-full h-12 pl-10 pr-3 rounded-lg border border-[#B8AFA0] text-[20px] font-extrabold text-[#18181B] tabular-nums focus:outline-none focus:border-[#1B2B4B]"
              />
            </div>
            <div className="grid grid-cols-3 gap-2 mt-2.5">
              {[100000, 200000, 300000].map((val) => {
                const active = Number(openModalInput) === val;
                return (
                  <button
                    key={val}
                    onClick={() => setOpenModalInput(String(val))}
                    className={`h-10 rounded-lg text-[12px] font-bold tabular-nums border transition-colors ${active
                        ? 'bg-[#1B2B4B] text-white border-[#1B2B4B]'
                        : 'bg-[#F7F5F0] text-[#18181B] border-[#DDD7CC]'
                      }`}
                  >
                    {formatIDR(val)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 2: Stok Awal 9 Item Matang */}
          <div className="bg-white border border-[#DDD7CC] rounded-xl p-3.5">
            <div className="flex items-center justify-between mb-2.5">
              <h2 className="text-[13px] font-bold text-[#18181B]">2. Stok Awal Ayam & Nasi (9 Item)</h2>
              <span className="text-[11px] font-semibold text-[#52525B]">Reset 21.00</span>
            </div>
            <div className="divide-y divide-[#EFECE6]">
              {dailyItems.map((item) => {
                const qty = openStockDraft[item.id] ?? 0;
                return (
                  <div key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[13px] font-bold text-[#18181B] truncate">{item.name}</p>
                      <p className="text-[11px] text-[#71717A] tabular-nums">{formatIDR(item.price)}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() =>
                          setOpenStockDraft((d) => ({ ...d, [item.id]: Math.max(0, (d[item.id] || 0) - 1) }))
                        }
                        className="w-9 h-9 rounded-lg border border-[#DDD7CC] bg-[#F7F5F0] flex items-center justify-center active:scale-95"
                      >
                        <Minus className="w-4 h-4 text-[#18181B]" />
                      </button>
                      <input
                        type="number"
                        value={qty}
                        onChange={(e) =>
                          setOpenStockDraft((d) => ({ ...d, [item.id]: Math.max(0, Number(e.target.value) || 0) }))
                        }
                        className="w-11 h-9 text-center rounded-lg border border-[#B8AFA0] text-[14px] font-bold tabular-nums"
                      />
                      <button
                        onClick={() => setOpenStockDraft((d) => ({ ...d, [item.id]: (d[item.id] || 0) + 5 }))}
                        className="h-9 px-2 rounded-lg bg-[#EFECE6] text-[11px] font-bold text-[#18181B] active:scale-95"
                      >
                        +5
                      </button>
                      <button
                        onClick={() => setOpenStockDraft((d) => ({ ...d, [item.id]: (d[item.id] || 0) + 10 }))}
                        className="h-9 px-2 rounded-lg bg-[#1B2B4B] text-white text-[11px] font-bold active:scale-95"
                      >
                        +10
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 3: Info Carry-Over Saus Cup 25ml */}
          <div className="bg-[#DBEAFE] border border-[#93C5FD] rounded-xl p-3.5">
            <div className="flex items-center gap-2 text-[#1E40AF] mb-1.5">
              <Info className="w-4 h-4 shrink-0" />
              <h3 className="text-[12.5px] font-bold">Stok Saus Cup 25ml Lanjutan (Carry-Over)</h3>
            </div>
            <p className="text-[11px] text-[#1E40AF]/85 mb-2">
              Otomatis dilanjutkan dari sisa kemarin dan tidak di-reset ke 0 saat tutup hari.
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {carryOverSauces.map((s) => (
                <div key={s.id} className="bg-white/90 rounded-lg px-2 py-1.5 text-center border border-[#BFDBFE]">
                  <p className="text-[10.5px] font-bold text-[#18181B] truncate">{s.name}</p>
                  <p className="text-[13px] font-extrabold text-[#1E40AF] tabular-nums">{s.stock} cup</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Sticky Bottom CTA */}
        <div className="p-3 bg-white border-t border-[#DDD7CC] shrink-0">
          <button
            onClick={handleOpenCashierSubmit}
            className="w-full h-12 rounded-xl bg-[#1B2B4B] text-white font-bold text-[15px] active:scale-[0.98] transition-transform"
          >
            Buka Kasir & Mulai Jualan
          </button>
        </div>
      </div>
    );
  };

  // --- SCREEN 3: LAYAR UTAMA KASIR POS ---
  const renderPosScreen = () => {
    const cartMap = new Map(cart.map((c) => [c.productId, c]));

    return (
      <div className="flex flex-col h-full">
        {/* Search & Category Pills */}
        <div className="bg-[#F7F5F0] px-3 pt-2.5 pb-2 border-b border-[#DDD7CC] shrink-0 space-y-2">
          <div className="relative">
            <Search className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari Dada, Geprek, Es Teh..."
              className="w-full h-10 pl-9 pr-9 rounded-lg bg-white border border-[#DDD7CC] text-[13.5px] text-[#18181B] placeholder-[#71717A] focus:outline-none focus:border-[#1B2B4B]"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#71717A]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`h-9 px-3.5 rounded-full text-[12.5px] font-bold whitespace-nowrap transition-colors shrink-0 border ${active
                      ? 'bg-[#C62026] text-white border-[#C62026]'
                      : 'bg-white text-[#52525B] border-[#DDD7CC]'
                    }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Closed Session Banner */}
        {sessionStatus === 'closed' && (
          <div className="mx-3 mt-2.5 bg-[#FEF3C7] border border-[#F59E0B] rounded-lg p-2.5 flex items-center justify-between gap-2">
            <div className="text-[11.5px] text-[#92400E] font-semibold">
              Sesi hari ini sudah ditutup. Buka sesi baru untuk mulai jualan lagi.
            </div>
            <button
              onClick={() => setScreenOverride('open-cashier')}
              className="px-2.5 py-1.5 rounded-lg bg-[#1B2B4B] text-white text-[11px] font-bold shrink-0"
            >
              Buka Kasir
            </button>
          </div>
        )}

        {/* 2-Column Product Catalog */}
        <div className="flex-1 overflow-y-auto px-3 pt-2.5 pb-28">
          {filteredPosProducts.length === 0 ? (
            <div className="bg-white border border-[#DDD7CC] rounded-xl p-6 text-center mt-4">
              <Search className="w-8 h-8 text-[#71717A] mx-auto mb-2" />
              <p className="text-[14px] font-bold text-[#18181B]">
                Menu "{searchQuery}" tidak ditemukan
              </p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('all');
                }}
                className="mt-3 px-4 h-10 rounded-lg bg-[#1B2B4B] text-white text-[13px] font-bold"
              >
                Reset Pencarian
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {filteredPosProducts.map((product) => {
                const stockInfo = getProductStockInfo(product, products, cart);
                const inCart = cartMap.get(product.id);
                const disabled = stockInfo.isOutOfStock || stockInfo.isLockedByCart;

                // Card border logic: Selected (Red) > Low Stock (Gold) > Standard (#DDD7CC)
                let borderStyle = '1px solid #DDD7CC';
                if (inCart) borderStyle = '2px solid #C62026';
                else if (stockInfo.isLowStock && !disabled) borderStyle = '1.5px solid #EAB308';

                return (
                  <div
                    key={product.id}
                    onClick={() => {
                      if (!disabled) addToCart(product);
                    }}
                    style={{ border: borderStyle }}
                    className={`rounded-lg overflow-hidden flex flex-col justify-between transition-transform select-none ${disabled
                        ? 'bg-[#EFECE6] opacity-75 cursor-not-allowed'
                        : 'bg-white cursor-pointer active:scale-[0.98]'
                      }`}
                  >
                    {/* Top Visual Area + Overlay Badges */}
                    <div className="relative">
                      <ProductIllustration iconType={product.iconType} disabled={disabled} />

                      {/* Qty in Cart Badge (Top-Left) */}
                      {inCart && (
                        <span className="absolute top-1.5 left-1.5 min-w-[26px] h-[22px] px-1.5 rounded-full bg-[#C62026] text-white text-[11px] font-extrabold flex items-center justify-center tabular-nums">
                          {inCart.qty}x
                        </span>
                      )}

                      {/* Stock Badge (Top-Right) */}
                      {product.isTrackStock && (
                        <div className="absolute top-1.5 right-1.5">
                          {stockInfo.isOutOfStock ? (
                            <span className="px-1.5 py-0.5 rounded bg-[#FEE2E2] text-[#991B1B] text-[10px] font-extrabold tracking-wide border border-[#FCA5A5]">
                              HABIS
                            </span>
                          ) : stockInfo.isLockedByCart ? (
                            <span className="px-1.5 py-0.5 rounded bg-[#1B2B4B] text-white text-[9.5px] font-bold">
                              Stok di Keranjang
                            </span>
                          ) : stockInfo.isLowStock ? (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#FEF3C7] text-[#92400E] text-[10px] font-extrabold border border-[#EAB308] tabular-nums">
                              <Flame className="w-2.5 h-2.5 text-[#D97706]" />
                              Sisa {stockInfo.available} • Goreng!
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded bg-white/95 text-[#18181B] text-[10px] font-bold border border-[#DDD7CC] tabular-nums">
                              Stok {stockInfo.available}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Bundle Pill (Bottom-Left of image) */}
                      {product.type === 'bundle' && (
                        <span
                          className={`absolute bottom-1 left-1.5 px-1.5 py-0.5 rounded text-[9.5px] font-extrabold ${product.categoryId === 'paket-geprek'
                              ? 'bg-[#C62026] text-white'
                              : 'bg-[#1B2B4B] text-white'
                            }`}
                        >
                          {product.categoryId === 'paket-geprek' ? 'GEPREK' : 'PAKET'}
                        </span>
                      )}
                    </div>

                    {/* Text & Price Content */}
                    <div className="p-2 flex-1 flex flex-col justify-between">
                      <p
                        className={`text-[13px] font-bold leading-snug line-clamp-2 ${disabled ? 'text-[#71717A]' : 'text-[#18181B]'
                          }`}
                      >
                        {product.name}
                      </p>

                      <div className="mt-2 flex items-center justify-between">
                        <span
                          className={`text-[14px] font-extrabold tabular-nums ${disabled ? 'text-[#71717A]' : 'text-[#18181B]'
                            }`}
                        >
                          {formatIDR(product.price)}
                        </span>
                        {!product.isTrackStock && (
                          <span className="text-[9.5px] font-semibold text-[#15803D] bg-[#DCFCE7] px-1.5 py-0.5 rounded">
                            Selalu Ada
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Quick Mini Controls when item is in cart */}
                    {inCart && (
                      <div
                        className="grid grid-cols-3 border-t border-[#FDECEC] bg-[#FDECEC]"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => decrementFromCart(product.id)}
                          className="h-9 flex items-center justify-center text-[#9E161B] active:bg-[#FAD2D2]"
                          aria-label="Kurangi 1"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <div className="h-9 flex items-center justify-center text-[13px] font-extrabold text-[#9E161B] tabular-nums">
                          {inCart.qty}
                        </div>
                        <button
                          onClick={() => addToCart(product)}
                          disabled={disabled}
                          className={`h-9 flex items-center justify-center ${disabled ? 'text-[#B8AFA0]' : 'text-[#9E161B] active:bg-[#FAD2D2]'
                            }`}
                          aria-label="Tambah 1"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Floating Sticky Cart Summary Bar */}
        {cartSummary.totalQty > 0 && (
          <div className="absolute bottom-[68px] left-3 right-3 z-20">
            <button
              onClick={() => setSheetStage('cart')}
              className="w-full h-[56px] px-4 rounded-xl bg-[#C62026] active:bg-[#9E161B] text-white flex items-center justify-between transition-transform active:scale-[0.99]"
              style={{ boxShadow: '0 8px 20px -4px rgba(27, 43, 75, 0.28)' }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="min-w-[28px] h-7 px-2 rounded-full bg-white text-[#C62026] text-[13px] font-extrabold flex items-center justify-center tabular-nums">
                  {cartSummary.totalQty}
                </span>
                <div className="text-left min-w-0">
                  <p className="text-[11px] text-white/85 font-semibold leading-none">Keranjang Aktif</p>
                  <p className="text-[13px] font-bold truncate mt-0.5">
                    {cartSummary.detailed.map((d) => d.product.name).join(', ')}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0 pl-2">
                <span className="text-[16px] font-extrabold tabular-nums">{formatIDR(cartSummary.totalPrice)}</span>
                <ChevronRight className="w-5 h-5" />
              </div>
            </button>
          </div>
        )}
      </div>
    );
  };

  // --- SCREEN 4: BOTTOM SHEET KERANJANG & PEMBAYARAN (2 TAHAP) ---
  const renderCheckoutSheet = () => {
    if (!sheetStage) return null;

    const total = cartSummary.totalPrice;
    const cashNum = Number(cashReceived || 0);
    const change = cashNum - total;
    const canSubmitCash = paymentMethod !== 'cash' || (cashNum >= total && total > 0);

    return (
      <div className="absolute inset-0 z-40 bg-black/45 flex flex-col justify-end">
        <div
          className="bg-[#F7F5F0] rounded-t-2xl max-h-[88%] flex flex-col overflow-hidden"
          style={{ boxShadow: '0 -6px 24px rgba(24, 24, 27, 0.22)' }}
        >
          {/* Sheet Handle & Header */}
          <div className="bg-white px-4 pt-2.5 pb-3 border-b border-[#DDD7CC] shrink-0">
            <div className="w-10 h-1 rounded-full bg-[#DDD7CC] mx-auto mb-2.5" />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {sheetStage === 'payment' && (
                  <button
                    onClick={() => setSheetStage('cart')}
                    className="w-9 h-9 -ml-2 rounded-lg flex items-center justify-center text-[#18181B] active:bg-[#EFECE6]"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                )}
                <h2 className="text-[16px] font-extrabold text-[#18181B]">
                  {sheetStage === 'cart'
                    ? `Pesanan Saat Ini (${cartSummary.totalQty} item)`
                    : 'Pembayaran Pesanan'}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                {sheetStage === 'cart' && (
                  <button
                    onClick={() => {
                      setCart([]);
                      setSheetStage(null);
                    }}
                    className="text-[12px] font-bold text-[#991B1B] px-2 py-1"
                  >
                    Kosongkan
                  </button>
                )}
                <button
                  onClick={() => setSheetStage(null)}
                  className="w-9 h-9 rounded-lg bg-[#F7F5F0] flex items-center justify-center text-[#52525B]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>

          {/* STAGE 1: CART & QUICK PEDAS NOTES */}
          {sheetStage === 'cart' ? (
            <>
              <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                {cartSummary.detailed.map(({ productId, qty, notes, product }) => {
                  const info = getProductStockInfo(product, products, cart);
                  const noteOpen = expandedNoteId === productId;
                  const activeChips = notes ? notes.split(',').map((s) => s.trim()) : [];

                  return (
                    <div key={productId} className="bg-white border border-[#DDD7CC] rounded-xl p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-[14px] font-bold text-[#18181B] leading-snug">{product.name}</p>
                          <p className="text-[12px] text-[#52525B] tabular-nums mt-0.5">
                            {formatIDR(product.price)} × {qty} ={' '}
                            <strong className="text-[#18181B]">{formatIDR(product.price * qty)}</strong>
                          </p>
                          {notes && !noteOpen && (
                            <div className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FEF3C7] text-[#92400E] text-[11px] font-bold">
                              <Flame className="w-3 h-3" />
                              {notes}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => decrementFromCart(productId)}
                            className="w-10 h-10 rounded-lg border border-[#DDD7CC] bg-[#F7F5F0] flex items-center justify-center active:scale-95"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="w-6 text-center text-[14px] font-extrabold tabular-nums">{qty}</span>
                          <button
                            onClick={() => addToCart(product)}
                            disabled={info.isLockedByCart || info.isOutOfStock}
                            className={`w-10 h-10 rounded-lg border flex items-center justify-center active:scale-95 ${info.isLockedByCart || info.isOutOfStock
                                ? 'bg-[#EFECE6] border-[#DDD7CC] text-[#A1A1AA]'
                                : 'bg-[#FDECEC] border-[#FCA5A5] text-[#C62026]'
                              }`}
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Note toggle & delete row */}
                      <div className="mt-2.5 pt-2 border-t border-[#EFECE6] flex items-center justify-between">
                        <button
                          onClick={() => setExpandedNoteId(noteOpen ? null : productId)}
                          className={`px-2.5 py-1.5 rounded-full text-[11.5px] font-bold flex items-center gap-1 border ${noteOpen || notes
                              ? 'bg-[#FEF3C7] text-[#92400E] border-[#EAB308]'
                              : 'bg-[#F7F5F0] text-[#52525B] border-[#DDD7CC]'
                            }`}
                        >
                          <Flame className="w-3.5 h-3.5" />
                          {notes ? 'Ubah Catatan / Pedas' : '+ Catatan / Pedas'}
                        </button>
                        <button
                          onClick={() => removeFromCart(productId)}
                          className="p-1.5 text-[#71717A] hover:text-[#991B1B]"
                          aria-label="Hapus item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Inline Quick Chips */}
                      {noteOpen && (
                        <div className="mt-2.5 pt-2.5 border-t border-dashed border-[#DDD7CC] space-y-2">
                          <div className="flex flex-wrap gap-1.5">
                            {QUICK_NOTE_CHIPS.map((chip) => {
                              const selected = activeChips.includes(chip);
                              return (
                                <button
                                  key={chip}
                                  onClick={() => toggleNoteChip(productId, chip)}
                                  className={`px-2.5 py-1.5 rounded-full text-[11.5px] font-bold border transition-colors ${selected
                                      ? 'bg-[#C62026] text-white border-[#C62026]'
                                      : 'bg-[#F7F5F0] text-[#18181B] border-[#DDD7CC]'
                                    }`}
                                >
                                  {chip}
                                </button>
                              );
                            })}
                          </div>
                          <input
                            type="text"
                            value={notes}
                            onChange={(e) => updateNoteText(productId, e.target.value)}
                            placeholder="Catatan singkat lain (misal: Paha atas kalau ada)"
                            className="w-full h-10 px-3 rounded-lg border border-[#B8AFA0] text-[12.5px] bg-white focus:outline-none focus:border-[#1B2B4B]"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="p-3 bg-white border-t border-[#DDD7CC]">
                <button
                  onClick={() => {
                    setCashReceived('');
                    setSheetStage('payment');
                  }}
                  className="w-full h-[52px] rounded-xl bg-[#C62026] active:bg-[#9E161B] text-white font-extrabold text-[15px] flex items-center justify-between px-4"
                >
                  <span>Pilih Pembayaran</span>
                  <span className="tabular-nums">{formatIDR(total)} →</span>
                </button>
              </div>
            </>
          ) : (
            /* STAGE 2: PAYMENT MODAL (CASH / QRIS / TRANSFER) */
            <>
              <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
                {/* Total Display */}
                <div className="bg-[#1B2B4B] text-white rounded-xl py-3 px-4 text-center">
                  <p className="text-[11.5px] text-white/80 font-semibold uppercase tracking-wider">
                    Total Tagihan ({cartSummary.totalQty} Item)
                  </p>
                  <p className="text-[28px] font-extrabold tabular-nums tracking-tight mt-0.5">
                    {formatIDR(total)}
                  </p>
                </div>

                {/* 3 Payment Method Tabs */}
                <div className="grid grid-cols-3 gap-1.5 bg-[#EFECE6] p-1 rounded-xl">
                  {[
                    { id: 'cash', label: 'Cash', icon: Banknote },
                    { id: 'qris', label: 'QRIS', icon: QrCode },
                    { id: 'transfer', label: 'Transfer', icon: Building2 },
                  ].map((m) => {
                    const Icon = m.icon;
                    const active = paymentMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        onClick={() => setPaymentMethod(m.id)}
                        className={`h-11 rounded-lg text-[13px] font-bold flex items-center justify-center gap-1.5 transition-colors ${active
                            ? 'bg-white text-[#18181B] border border-[#DDD7CC]'
                            : 'text-[#52525B]'
                          }`}
                      >
                        <Icon className={`w-4 h-4 ${active ? 'text-[#C62026]' : ''}`} />
                        {m.label}
                      </button>
                    );
                  })}
                </div>

                {/* TAB CASH */}
                {paymentMethod === 'cash' && (
                  <div className="space-y-3">
                    <div className="bg-white border border-[#DDD7CC] rounded-xl p-3">
                      <label className="block text-[12px] font-bold text-[#52525B] mb-1.5">
                        Uang Diterima dari Pembeli
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[16px] font-bold text-[#52525B]">
                          Rp
                        </span>
                        <input
                          type="number"
                          value={cashReceived}
                          onChange={(e) => setCashReceived(e.target.value)}
                          placeholder="0"
                          className="w-full h-12 pl-10 pr-3 rounded-lg border border-[#B8AFA0] text-[22px] font-extrabold text-[#18181B] tabular-nums focus:outline-none focus:border-[#1B2B4B]"
                        />
                      </div>

                      {/* Quick Denominations */}
                      <div className="grid grid-cols-3 gap-1.5 mt-2.5">
                        <button
                          onClick={() => setCashReceived(String(total))}
                          className="col-span-3 h-11 rounded-lg bg-[#1B2B4B] text-white text-[13px] font-bold tabular-nums active:scale-[0.98]"
                        >
                          Uang Pas ({formatIDR(total)})
                        </button>
                        {[10000, 20000, 50000, 100000].map((val) => (
                          <button
                            key={val}
                            onClick={() => setCashReceived(String(val))}
                            className={`h-10 rounded-lg border text-[12.5px] font-bold tabular-nums active:scale-95 ${val === 100000 ? 'col-span-2' : ''
                              } ${cashNum === val
                                ? 'bg-[#FDECEC] border-[#C62026] text-[#9E161B]'
                                : 'bg-[#F7F5F0] border-[#DDD7CC] text-[#18181B]'
                              }`}
                          >
                            {formatIDR(val)}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Dynamic Change Highlight Box */}
                    <div
                      className={`rounded-xl p-3.5 border flex items-center justify-between ${cashReceived === ''
                          ? 'bg-[#EFECE6] border-[#DDD7CC] text-[#52525B]'
                          : change >= 0
                            ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#15803D]'
                            : 'bg-[#FEE2E2] border-[#FCA5A5] text-[#991B1B]'
                        }`}
                    >
                      <span className="text-[13px] font-bold">
                        {cashReceived === ''
                          ? 'Masukkan nominal uang diterima'
                          : change >= 0
                            ? 'Kembalian'
                            : 'Uang Kurang'}
                      </span>
                      {cashReceived !== '' && (
                        <span className="text-[20px] font-extrabold tabular-nums">
                          {formatIDR(Math.abs(change))}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB QRIS */}
                {paymentMethod === 'qris' && (
                  <div className="space-y-2.5">
                    <StaticQrisPlaque
                      merchant={storeSettings.qrisMerchant}
                      nmid={storeSettings.qrisNmid}
                    />
                    <div className="bg-[#DBEAFE] border border-[#93C5FD] rounded-lg px-3 py-2 text-[11.5px] text-[#1E40AF] font-semibold text-center">
                      Tunjukkan layar ini ke pembeli untuk scan QRIS, lalu pastikan notifikasi masuk sebelum konfirmasi.
                    </div>
                  </div>
                )}

                {/* TAB TRANSFER */}
                {paymentMethod === 'transfer' && (
                  <div className="bg-white border border-[#DDD7CC] rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between border-b border-[#EFECE6] pb-2.5">
                      <div>
                        <p className="text-[11px] font-bold text-[#71717A] uppercase">Nama Bank</p>
                        <p className="text-[16px] font-extrabold text-[#1B2B4B]">{storeSettings.bankName}</p>
                      </div>
                      <span className="px-2.5 py-1 rounded bg-[#DBEAFE] text-[#1E40AF] text-[11px] font-bold">
                        Transfer Bank
                      </span>
                    </div>

                    <div>
                      <p className="text-[11px] font-bold text-[#71717A] uppercase">Nomor Rekening</p>
                      <div className="mt-1 flex items-center justify-between gap-2 bg-[#F7F5F0] border border-[#DDD7CC] rounded-lg px-3 py-2.5">
                        <span className="font-mono text-[15px] font-bold text-[#18181B] tracking-tight">
                          {storeSettings.bankAccount}
                        </span>
                        <button
                          onClick={() => {
                            if (navigator.clipboard) {
                              navigator.clipboard.writeText(storeSettings.bankAccount).catch(() => { });
                            }
                            showToast('Nomor rekening disalin!', 'success');
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#1B2B4B] text-white text-[11.5px] font-bold flex items-center gap-1 shrink-0 active:scale-95"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          Salin
                        </button>
                      </div>
                    </div>

                    <div>
                      <p className="text-[11px] font-bold text-[#71717A] uppercase">Atas Nama</p>
                      <p className="text-[14px] font-bold text-[#18181B] mt-0.5">{storeSettings.bankHolder}</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Confirm Payment CTA */}
              <div className="p-3 bg-white border-t border-[#DDD7CC]">
                <button
                  disabled={!canSubmitCash}
                  onClick={handleCompleteTransaction}
                  className={`w-full h-[52px] rounded-xl font-extrabold text-[15px] transition-colors ${canSubmitCash
                      ? 'bg-[#C62026] active:bg-[#9E161B] text-white'
                      : 'bg-[#DDD7CC] text-[#71717A] cursor-not-allowed'
                    }`}
                >
                  {paymentMethod === 'cash'
                    ? 'Selesaikan Transaksi (Cash)'
                    : paymentMethod === 'qris'
                      ? 'Konfirmasi Pembayaran QRIS Lunas'
                      : 'Konfirmasi Transfer Masuk'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  };

  // --- SCREEN 5: LAYAR STRUK DIGITAL & CETAK THERMAL 58MM ---
  const renderReceiptOverlay = () => {
    if (!activeReceiptTx) return null;

    return (
      <div className="absolute inset-0 z-50 bg-[#F7F5F0] flex flex-col">
        {/* Green Success Banner + Huge Change Amount */}
        <div className="bg-[#15803D] text-white px-4 py-4 text-center shrink-0">
          <div className="inline-flex items-center gap-1.5 text-[13px] font-bold bg-white/15 px-3 py-1 rounded-full">
            <CheckCircle2 className="w-4 h-4" />
            Transaksi Berhasil
          </div>
          {activeReceiptTx.paymentMethod === 'cash' ? (
            <div className="mt-2">
              <p className="text-[11.5px] text-white/85 font-semibold uppercase tracking-wider">
                Uang Kembalian
              </p>
              <p className="text-[30px] font-extrabold tabular-nums leading-tight mt-0.5">
                {formatIDR(activeReceiptTx.changeAmount)}
              </p>
            </div>
          ) : (
            <div className="mt-2">
              <p className="text-[22px] font-extrabold tracking-tight">
                LUNAS • {activeReceiptTx.paymentMethod.toUpperCase()}
              </p>
              <p className="text-[14px] font-bold tabular-nums opacity-90">
                {formatIDR(activeReceiptTx.totalAmount)}
              </p>
            </div>
          )}
        </div>

        {/* Scrollable 58mm Receipt Preview */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
          <ThermalReceiptPreview tx={activeReceiptTx} settings={storeSettings} />

          <div className="flex items-center justify-center gap-1.5 text-[11.5px] font-semibold text-[#52525B]">
            <span
              className="w-2 h-2 rounded-full"
              style={{
                backgroundColor: activeReceiptTx.syncStatus === 'pending' ? '#D97706' : '#16A34A',
              }}
            />
            {activeReceiptTx.syncStatus === 'pending'
              ? 'Tersimpan lokal di HP • Menunggu sinyal untuk sinkron'
              : 'Tersinkron otomatis ke Supabase Cloud'}
          </div>

          {/* Printer BLE Error Inline Recovery */}
          {printError && (
            <div className="bg-[#FEE2E2] border border-[#FCA5A5] rounded-xl p-3 space-y-2">
              <div className="flex items-center gap-2 text-[#991B1B] text-[12.5px] font-bold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                Printer Bluetooth 58mm terputus / tidak merespons
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    setPrinterConnected(true);
                    setPrintError(false);
                    showToast('Printer BLE 58mm tersambung kembali!', 'success');
                  }}
                  className="h-9 rounded-lg bg-[#1B2B4B] text-white text-[11.5px] font-bold"
                >
                  Hubungkan BLE
                </button>
                <button
                  onClick={() => handlePrintReceipt(true)}
                  className="h-9 rounded-lg bg-white border border-[#991B1B] text-[#991B1B] text-[11.5px] font-bold"
                >
                  Cetak Sistem / RawBT
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Dual Bottom CTA */}
        <div className="p-3 bg-white border-t border-[#DDD7CC] grid grid-cols-5 gap-2 shrink-0">
          <button
            onClick={() => handlePrintReceipt(false)}
            className="col-span-2 h-[52px] rounded-xl border-2 border-[#1B2B4B] bg-white text-[#1B2B4B] font-extrabold text-[13px] flex items-center justify-center gap-1.5 active:bg-[#F3F6FA]"
          >
            <Printer className="w-4 h-4" />
            Print Nota
          </button>
          <button
            onClick={() => setActiveReceiptTx(null)}
            className="col-span-3 h-[52px] rounded-xl bg-[#C62026] active:bg-[#9E161B] text-white font-extrabold text-[14.5px]"
          >
            Transaksi Baru
          </button>
        </div>
      </div>
    );
  };

  // --- SCREEN 6: TAB STOK & KAS HARIAN (2 SUB-TAB) ---
  const renderStokKasScreen = () => {
    const trackedItems = products.filter((p) => p.type === 'single' && p.isTrackStock);

    return (
      <div className="flex flex-col h-full">
        {/* Segmented Sub-Tab */}
        <div className="px-3 pt-3 pb-2 bg-[#F7F5F0] border-b border-[#DDD7CC] shrink-0">
          <div className="grid grid-cols-2 gap-1.5 bg-[#EFECE6] p-1 rounded-xl">
            <button
              onClick={() => setOpsSubTab('restock')}
              className={`h-10 rounded-lg text-[13px] font-bold transition-colors ${opsSubTab === 'restock' ? 'bg-white text-[#18181B] border border-[#DDD7CC]' : 'text-[#52525B]'
                }`}
            >
              Tambah Stok
            </button>
            <button
              onClick={() => setOpsSubTab('expenses')}
              className={`h-10 rounded-lg text-[13px] font-bold transition-colors ${opsSubTab === 'expenses' ? 'bg-white text-[#18181B] border border-[#DDD7CC]' : 'text-[#52525B]'
                }`}
            >
              Pengeluaran Laci
            </button>
          </div>
        </div>

        {/* SUB-TAB 1: TAMBAH STOK */}
        {opsSubTab === 'restock' ? (
          <>
            <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5 pb-28">
              {lowStockItems.length > 0 && (
                <div className="bg-[#FEF3C7] border border-[#EAB308] rounded-xl p-3">
                  <div className="flex items-center gap-1.5 text-[#92400E] text-[12.5px] font-extrabold">
                    <Flame className="w-4 h-4 text-[#D97706]" />
                    {lowStockItems.length} Menu Segera Goreng (Stok ≤ 3)
                  </div>
                  <p className="text-[12px] text-[#92400E] mt-1 font-medium">
                    {lowStockItems.map((i) => `${i.name} (${i.stock})`).join(' • ')}
                  </p>
                </div>
              )}

              <div className="bg-white border border-[#DDD7CC] rounded-xl divide-y divide-[#EFECE6]">
                {trackedItems.map((item) => {
                  const addVal = restockDelta[item.id] || 0;
                  const isLow = item.resetOnClose && item.stock <= 3;

                  return (
                    <div key={item.id} className="p-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-[13.5px] font-bold text-[#18181B] truncate">{item.name}</p>
                          {!item.resetOnClose && (
                            <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-[#DBEAFE] text-[#1E40AF]">
                              Cup 25ml
                            </span>
                          )}
                        </div>
                        <p
                          className={`text-[12px] font-bold tabular-nums mt-0.5 ${item.stock === 0
                              ? 'text-[#991B1B]'
                              : isLow
                                ? 'text-[#92400E]'
                                : 'text-[#52525B]'
                            }`}
                        >
                          Saat ini: {item.stock}
                          {addVal > 0 && (
                            <span className="text-[#15803D]"> → {item.stock + addVal}</span>
                          )}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() =>
                            setRestockDelta((prev) => ({
                              ...prev,
                              [item.id]: Math.max(0, (prev[item.id] || 0) - 1),
                            }))
                          }
                          className="w-9 h-9 rounded-lg bg-[#F7F5F0] border border-[#DDD7CC] flex items-center justify-center"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="w-8 text-center text-[13px] font-extrabold tabular-nums text-[#15803D]">
                          +{addVal}
                        </span>
                        <button
                          onClick={() =>
                            setRestockDelta((prev) => ({ ...prev, [item.id]: (prev[item.id] || 0) + 5 }))
                          }
                          className="h-9 px-2.5 rounded-lg bg-[#EFECE6] text-[12px] font-bold text-[#18181B] active:scale-95"
                        >
                          +5
                        </button>
                        <button
                          onClick={() =>
                            setRestockDelta((prev) => ({ ...prev, [item.id]: (prev[item.id] || 0) + 10 }))
                          }
                          className="h-9 px-2.5 rounded-lg bg-[#1B2B4B] text-white text-[12px] font-bold active:scale-95"
                        >
                          +10
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {totalRestockAdded > 0 && (
              <div className="absolute bottom-[68px] left-3 right-3 z-20">
                <button
                  onClick={handleSaveRestock}
                  className="w-full h-[52px] rounded-xl bg-[#1B2B4B] text-white font-extrabold text-[14.5px]"
                  style={{ boxShadow: '0 8px 20px -4px rgba(27, 43, 75, 0.25)' }}
                >
                  Simpan Penambahan Stok (+{totalRestockAdded} potong)
                </button>
              </div>
            )}
          </>
        ) : (
          /* SUB-TAB 2: PENGELUARAN LACI */
          <>
            <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 pb-28">
              <div className="bg-[#1B2B4B] text-white rounded-xl p-4">
                <p className="text-[11.5px] text-white/80 font-semibold">
                  Estimasi Uang Tunai di Laci Saat Ini
                </p>
                <p className="text-[26px] font-extrabold tabular-nums mt-0.5">
                  {formatIDR(expectedDrawerCash)}
                </p>
                <div className="mt-2.5 pt-2.5 border-t border-white/15 grid grid-cols-3 gap-2 text-[11px]">
                  <div>
                    <span className="text-white/70 block">Modal Pagi</span>
                    <strong className="tabular-nums">{formatIDR(openingCash)}</strong>
                  </div>
                  <div>
                    <span className="text-white/70 block">Jual Cash</span>
                    <strong className="tabular-nums text-[#86EFAC]">+{formatIDR(todaySalesCash)}</strong>
                  </div>
                  <div>
                    <span className="text-white/70 block">Keluar</span>
                    <strong className="tabular-nums text-[#FCA5A5]">-{formatIDR(todayTotalExpenses)}</strong>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between px-0.5">
                <h3 className="text-[13px] font-extrabold text-[#18181B]">
                  Daftar Pengeluaran Hari Ini ({expenses.length})
                </h3>
                <span className="text-[12px] font-bold text-[#991B1B] tabular-nums">
                  Total -{formatIDR(todayTotalExpenses)}
                </span>
              </div>

              {expenses.length === 0 ? (
                <div className="bg-white border border-[#DDD7CC] rounded-xl p-5 text-center text-[13px] text-[#52525B]">
                  Belum ada pengeluaran tunai laci hari ini.
                </div>
              ) : (
                <div className="bg-white border border-[#DDD7CC] rounded-xl divide-y divide-[#EFECE6]">
                  {expenses.map((exp) => (
                    <div key={exp.id} className="p-3 flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[13.5px] font-bold text-[#18181B]">{exp.itemName}</p>
                        <p className="text-[11.5px] text-[#71717A] mt-0.5">
                          {exp.time} • {exp.by}
                          {exp.notes ? ` — ${exp.notes}` : ''}
                        </p>
                      </div>
                      <span className="text-[13.5px] font-extrabold text-[#991B1B] tabular-nums shrink-0">
                        -{formatIDR(exp.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="absolute bottom-[68px] left-3 right-3 z-20">
              <button
                onClick={() => setShowExpenseSheet(true)}
                className="w-full h-[52px] rounded-xl bg-[#C62026] active:bg-[#9E161B] text-white font-extrabold text-[14.5px] flex items-center justify-center gap-2"
                style={{ boxShadow: '0 8px 20px -4px rgba(27, 43, 75, 0.25)' }}
              >
                <Plus className="w-5 h-5" />
                Catat Pengeluaran Laci
              </button>
            </div>
          </>
        )}

        {/* Bottom Sheet Tambah Pengeluaran */}
        {showExpenseSheet && (
          <div className="absolute inset-0 z-40 bg-black/45 flex flex-col justify-end">
            <div
              className="bg-white rounded-t-2xl p-4 space-y-3"
              style={{ boxShadow: '0 -6px 24px rgba(24, 24, 27, 0.2)' }}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-[16px] font-extrabold text-[#18181B]">Catat Pengeluaran Laci</h3>
                <button onClick={() => setShowExpenseSheet(false)} className="p-1.5 text-[#52525B]">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {EXPENSE_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    onClick={() => setExpenseName(chip)}
                    className={`px-2.5 py-1.5 rounded-full text-[11.5px] font-bold border ${expenseName === chip
                        ? 'bg-[#1B2B4B] text-white border-[#1B2B4B]'
                        : 'bg-[#F7F5F0] text-[#18181B] border-[#DDD7CC]'
                      }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>

              <div className="space-y-2.5">
                <input
                  type="text"
                  value={expenseName}
                  onChange={(e) => setExpenseName(e.target.value)}
                  placeholder="Nama keperluan (misal: Gas LPG 3kg)"
                  className="w-full h-11 px-3 rounded-lg border border-[#B8AFA0] text-[13.5px]"
                />
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[14px] font-bold text-[#52525B]">
                    Rp
                  </span>
                  <input
                    type="number"
                    value={expenseAmount}
                    onChange={(e) => setExpenseAmount(e.target.value)}
                    placeholder="Nominal pengeluaran"
                    className="w-full h-11 pl-10 pr-3 rounded-lg border border-[#B8AFA0] text-[16px] font-extrabold tabular-nums"
                  />
                </div>
                <input
                  type="text"
                  value={expenseNotes}
                  onChange={(e) => setExpenseNotes(e.target.value)}
                  placeholder="Catatan singkat (opsional)"
                  className="w-full h-10 px-3 rounded-lg border border-[#DDD7CC] text-[13px]"
                />
              </div>

              <button
                onClick={handleAddExpense}
                className="w-full h-12 rounded-xl bg-[#C62026] text-white font-extrabold text-[14.5px]"
              >
                Simpan Pengeluaran
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  // --- SCREEN 7: TUTUP HARI 21.00 WIB (WIZARD 2 LANGKAH) ---
  const renderTutupHariScreen = () => {
    const dailyTracked = products.filter((p) => p.type === 'single' && p.isTrackStock && p.resetOnClose);
    const remainingDaily = dailyTracked.filter((p) => p.stock > 0);
    const soldOutDaily = dailyTracked.filter((p) => p.stock === 0);
    const carryOverSauces = products.filter((p) => p.type === 'single' && p.isTrackStock && !p.resetOnClose);

    const actualCashNum = Number(actualDrawerCash || 0);
    const cashDiff = actualDrawerCash === '' ? 0 : actualCashNum - expectedDrawerCash;
    const needsDiffNote = actualDrawerCash !== '' && cashDiff !== 0 && !closeCashNote.trim();

    const updateCloseField = (pid, field, delta) => {
      setCloseCounts((prev) => {
        const cur = prev[pid] || { matang: 0, dibuang: 0, dibawa: 0, rusak: 0 };
        return { ...prev, [pid]: { ...cur, [field]: Math.max(0, (cur[field] || 0) + delta) } };
      });
    };

    return (
      <div className="flex flex-col h-full">
        {/* Progress Stepper Header */}
        <div className="bg-white border-b border-[#DDD7CC] px-4 py-3 shrink-0">
          <div className="flex items-center justify-between mb-2">
            <h1 className="text-[16px] font-extrabold text-[#18181B]">Tutup Hari (21.00 WIB)</h1>
            <span className="text-[11.5px] font-bold text-[#1B2B4B] bg-[#EFECE6] px-2 py-0.5 rounded">
              Langkah {closeStep} dari 2
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div
              className={`h-1.5 rounded-full ${closeStep >= 1 ? 'bg-[#1B2B4B]' : 'bg-[#DDD7CC]'}`}
            />
            <div
              className={`h-1.5 rounded-full ${closeStep >= 2 ? 'bg-[#C62026]' : 'bg-[#DDD7CC]'}`}
            />
          </div>
        </div>

        {/* WIZARD STEP 1: PENYESUAIAN SISA STOK */}
        {closeStep === 1 ? (
          <>
            <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 pb-28">
              <div className="bg-[#FEF3C7] border border-[#EAB308] rounded-xl p-3 text-[12px] text-[#92400E] font-semibold">
                Input rincian fisik sisa ayam & nasi sebelum sistem mereset saldo harian ke <strong>0</strong>.
              </div>

              {remainingDaily.length === 0 ? (
                <div className="bg-[#DCFCE7] border border-[#86EFAC] rounded-xl p-4 text-center">
                  <CheckCircle2 className="w-7 h-7 text-[#15803D] mx-auto mb-1" />
                  <p className="text-[13.5px] font-extrabold text-[#15803D]">
                    Semua stok ayam & nasi terjual habis hari ini!
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {remainingDaily.map((item) => {
                    const c = closeCounts[item.id] || { matang: 0, dibuang: 0, dibawa: 0, rusak: 0 };
                    const totalCounted = c.matang + c.dibuang + c.dibawa + c.rusak;
                    const diff = item.stock - totalCounted;

                    return (
                      <div key={item.id} className="bg-white border border-[#DDD7CC] rounded-xl p-3 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <p className="text-[14px] font-extrabold text-[#18181B]">{item.name}</p>
                          <span className="text-[12px] font-bold text-[#1B2B4B] bg-[#EFECE6] px-2 py-0.5 rounded tabular-nums">
                            Sisa Sistem: {item.stock}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          {[
                            { key: 'matang', label: 'Sisa Matang', color: '#1B2B4B' },
                            { key: 'dibawa', label: 'Dibawa Pulang', color: '#15803D' },
                            { key: 'dibuang', label: 'Dibuang', color: '#92400E' },
                            { key: 'rusak', label: 'Rusak', color: '#991B1B' },
                          ].map((cat) => (
                            <div
                              key={cat.key}
                              className="flex items-center justify-between bg-[#F7F5F0] border border-[#DDD7CC] rounded-lg px-2 py-1.5"
                            >
                              <span className="text-[11px] font-bold" style={{ color: cat.color }}>
                                {cat.label}
                              </span>
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => updateCloseField(item.id, cat.key, -1)}
                                  className="w-7 h-7 rounded bg-white border border-[#DDD7CC] flex items-center justify-center"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="w-5 text-center text-[12.5px] font-extrabold tabular-nums">
                                  {c[cat.key]}
                                </span>
                                <button
                                  onClick={() => updateCloseField(item.id, cat.key, 1)}
                                  className="w-7 h-7 rounded bg-white border border-[#DDD7CC] flex items-center justify-center"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="flex items-center justify-between text-[11.5px] pt-1 border-t border-[#EFECE6]">
                          <span className="text-[#52525B] font-semibold tabular-nums">
                            Total Fisik: <strong>{totalCounted}</strong> / {item.stock}
                          </span>
                          {diff === 0 ? (
                            <span className="font-bold text-[#15803D]">✓ Cocok</span>
                          ) : (
                            <span className="font-bold text-[#92400E] bg-[#FEF3C7] px-2 py-0.5 rounded tabular-nums">
                              Selisih tak tercatat: {diff > 0 ? `+${diff}` : diff}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {soldOutDaily.length > 0 && (
                <div className="bg-white border border-[#DDD7CC] rounded-xl p-3">
                  <p className="text-[11.5px] font-bold text-[#52525B] mb-1.5">Habis Terjual ✓ (Stok 0)</p>
                  <div className="flex flex-wrap gap-1.5">
                    {soldOutDaily.map((i) => (
                      <span
                        key={i.id}
                        className="px-2 py-0.5 rounded bg-[#DCFCE7] text-[#15803D] text-[11px] font-bold"
                      >
                        {i.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Carry-over Sauces Blue Card */}
              <div className="bg-[#DBEAFE] border border-[#93C5FD] rounded-xl p-3.5">
                <p className="text-[12.5px] font-extrabold text-[#1E40AF] flex items-center gap-1.5">
                  <Info className="w-4 h-4" />
                  Lanjut ke Besok (Carry-Over Cup 25ml)
                </p>
                <div className="grid grid-cols-3 gap-1.5 mt-2">
                  {carryOverSauces.map((s) => (
                    <div key={s.id} className="bg-white rounded-lg p-2 text-center border border-[#BFDBFE]">
                      <p className="text-[10.5px] font-bold text-[#18181B] truncate">{s.name}</p>
                      <p className="text-[13px] font-extrabold text-[#1E40AF] tabular-nums">{s.stock} cup</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="absolute bottom-[68px] left-3 right-3 z-20">
              <button
                onClick={() => setCloseStep(2)}
                className="w-full h-[52px] rounded-xl bg-[#1B2B4B] text-white font-extrabold text-[14.5px]"
                style={{ boxShadow: '0 8px 20px -4px rgba(27, 43, 75, 0.25)' }}
              >
                Lanjut ke Hitung Kas Laci →
              </button>
            </div>
          </>
        ) : (
          /* WIZARD STEP 2: REKONSILIASI KAS LACI */
          <>
            <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 pb-28">
              <button
                onClick={() => setCloseStep(1)}
                className="inline-flex items-center gap-1 text-[12.5px] font-bold text-[#1B2B4B]"
              >
                <ChevronLeft className="w-4 h-4" /> Kembali ke Sisa Stok
              </button>

              {/* Transparent Cash Formula */}
              <div className="bg-white border border-[#DDD7CC] rounded-xl p-3.5 space-y-2 text-[13px]">
                <h3 className="font-extrabold text-[#18181B] pb-1.5 border-b border-[#EFECE6]">
                  Rumus Uang Tunai di Laci
                </h3>
                <div className="flex justify-between">
                  <span className="text-[#52525B]">Modal Kembalian Pagi</span>
                  <span className="font-bold tabular-nums">{formatIDR(openingCash)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#52525B]">Total Penjualan Cash (Non-Void)</span>
                  <span className="font-bold text-[#15803D] tabular-nums">+{formatIDR(todaySalesCash)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#52525B]">Total Pengeluaran Harian Laci</span>
                  <span className="font-bold text-[#991B1B] tabular-nums">-{formatIDR(todayTotalExpenses)}</span>
                </div>
                <div className="pt-2 border-t border-dashed border-[#B8AFA0] flex justify-between items-center">
                  <span className="font-extrabold text-[#1B2B4B]">Seharusnya di Laci</span>
                  <span className="text-[18px] font-extrabold text-[#1B2B4B] tabular-nums">
                    {formatIDR(expectedDrawerCash)}
                  </span>
                </div>
              </div>

              {/* Actual Cash Input */}
              <div className="bg-white border border-[#DDD7CC] rounded-xl p-3.5 space-y-2.5">
                <label className="block text-[13px] font-extrabold text-[#18181B]">
                  Uang Tunai Aktual Hasil Hitungan Laci
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[16px] font-bold text-[#52525B]">
                    Rp
                  </span>
                  <input
                    type="number"
                    value={actualDrawerCash}
                    onChange={(e) => setActualDrawerCash(e.target.value)}
                    placeholder={String(expectedDrawerCash)}
                    className="w-full h-12 pl-10 pr-3 rounded-lg border border-[#B8AFA0] text-[20px] font-extrabold tabular-nums"
                  />
                </div>
                <button
                  onClick={() => setActualDrawerCash(String(expectedDrawerCash))}
                  className="text-[12px] font-bold text-[#1B2B4B] underline"
                >
                  Isi sesuai hitungan sistem ({formatIDR(expectedDrawerCash)})
                </button>

                {actualDrawerCash !== '' && (
                  <div
                    className={`rounded-lg p-3 border flex items-center justify-between ${cashDiff === 0
                        ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#15803D]'
                        : cashDiff > 0
                          ? 'bg-[#DBEAFE] border-[#93C5FD] text-[#1E40AF]'
                          : 'bg-[#FEE2E2] border-[#FCA5A5] text-[#991B1B]'
                      }`}
                  >
                    <span className="text-[12.5px] font-bold">
                      {cashDiff === 0 ? 'Kas Cocok (Rp 0)' : cashDiff > 0 ? 'Selisih Lebih' : 'Selisih Kurang'}
                    </span>
                    <span className="text-[17px] font-extrabold tabular-nums">
                      {cashDiff > 0 ? `+${formatIDR(cashDiff)}` : formatIDR(cashDiff)}
                    </span>
                  </div>
                )}

                <div>
                  <label className="block text-[12px] font-bold text-[#52525B] mb-1">
                    Catatan Tutup Hari {cashDiff !== 0 && actualDrawerCash !== '' ? '(Wajib diisi karena ada selisih)' : '(Opsional)'}
                  </label>
                  <textarea
                    rows={2}
                    value={closeCashNote}
                    onChange={(e) => setCloseCashNote(e.target.value)}
                    placeholder="Contoh: Kembalian receh kurang Rp 5.000 di laci..."
                    className="w-full p-2.5 rounded-lg border border-[#DDD7CC] text-[13px]"
                  />
                </div>
              </div>
            </div>

            <div className="absolute bottom-[68px] left-3 right-3 z-20">
              <button
                disabled={actualDrawerCash === '' || needsDiffNote}
                onClick={() => setShowCloseConfirm(true)}
                className={`w-full h-[52px] rounded-xl font-extrabold text-[14.5px] ${actualDrawerCash === '' || needsDiffNote
                    ? 'bg-[#DDD7CC] text-[#71717A]'
                    : 'bg-[#C62026] text-white'
                  }`}
                style={{ boxShadow: '0 8px 20px -4px rgba(27, 43, 75, 0.25)' }}
              >
                Konfirmasi Tutup Hari & Reset Stok
              </button>
            </div>
          </>
        )}

        {/* 2-Step Safety Confirmation Modal */}
        {showCloseConfirm && (
          <div className="absolute inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl p-4 w-full max-w-[330px] space-y-3 border border-[#DDD7CC]">
              <div className="flex items-center gap-2 text-[#991B1B]">
                <AlertTriangle className="w-5 h-5" />
                <h3 className="text-[15px] font-extrabold">Yakin Tutup Hari Sekarang?</h3>
              </div>
              <p className="text-[12.5px] text-[#52525B] leading-relaxed">
                Stok seluruh potongan ayam & nasi akan di-reset menjadi <strong>0</strong>. Stok{' '}
                <strong>Saos Keju, Saos Ricis, & Sambal Matah</strong> tetap dilanjutkan ke besok.
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  onClick={() => setShowCloseConfirm(false)}
                  className="h-11 rounded-lg bg-[#EFECE6] text-[#18181B] font-bold text-[13px]"
                >
                  Batal
                </button>
                <button
                  onClick={handleConfirmCloseDay}
                  className="h-11 rounded-lg bg-[#C62026] text-white font-bold text-[13px]"
                >
                  Ya, Tutup Hari
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  // --- SCREEN 8: RIWAYAT TRANSAKSI & VOID (OWNER) ---
  const renderRiwayatScreen = () => {
    const isCloudOffline = historyRange === 'cloud' && signal === 'offline';

    const filteredTx = transactions.filter((tx) => {
      if (historyRange === 'today' && tx.rangeTag !== 'today') return false;
      if (historyRange === '7d' && tx.rangeTag === 'cloud') return false;
      if (historyRange === '14d' && tx.rangeTag === 'cloud') return false;
      if (historyMethod !== 'all' && tx.paymentMethod !== historyMethod) return false;
      if (historySearch.trim()) {
        const q = historySearch.toLowerCase();
        const matchCode = tx.code.toLowerCase().includes(q);
        const matchItem = tx.items.some((i) => i.name.toLowerCase().includes(q));
        if (!matchCode && !matchItem) return false;
      }
      return true;
    });

    return (
      <div className="flex flex-col h-full">
        {/* Search & Filter Bar */}
        <div className="px-3 pt-2.5 pb-2 bg-[#F7F5F0] border-b border-[#DDD7CC] space-y-2 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              placeholder="Cari kode BFC-... atau nama menu"
              className="w-full h-10 pl-9 pr-3 rounded-lg bg-white border border-[#DDD7CC] text-[13px]"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {[
              { id: 'today', label: 'Hari Ini' },
              { id: '7d', label: '7 Hari' },
              { id: '14d', label: '14 Hari Lokal' },
              { id: 'cloud', label: '>14 Hari Cloud' },
            ].map((r) => (
              <button
                key={r.id}
                onClick={() => setHistoryRange(r.id)}
                className={`h-8 px-3 rounded-full text-[11.5px] font-bold whitespace-nowrap border ${historyRange === r.id
                    ? 'bg-[#1B2B4B] text-white border-[#1B2B4B]'
                    : 'bg-white text-[#52525B] border-[#DDD7CC]'
                  }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {['all', 'cash', 'qris', 'transfer'].map((m) => (
              <button
                key={m}
                onClick={() => setHistoryMethod(m)}
                className={`h-7 px-2.5 rounded text-[11px] font-bold uppercase border ${historyMethod === m
                    ? 'bg-[#FDECEC] text-[#9E161B] border-[#C62026]'
                    : 'bg-white text-[#52525B] border-[#DDD7CC]'
                  }`}
              >
                {m === 'all' ? 'Semua Bayar' : m}
              </button>
            ))}
          </div>
        </div>

        {/* Transaction List */}
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2 pb-20">
          {isCloudOffline ? (
            <div className="bg-white border border-[#DDD7CC] rounded-xl p-5 text-center space-y-2.5 mt-4">
              <WifiOff className="w-8 h-8 text-[#991B1B] mx-auto" />
              <h3 className="text-[14px] font-extrabold text-[#18181B]">
                Riwayat &gt;14 Hari Memerlukan Internet
              </h3>
              <p className="text-[12.5px] text-[#52525B] leading-relaxed">
                Sinyal sedang putus. Riwayat 14 hari terakhir tetap tersimpan aman di memori HP dan bisa diakses offline.
              </p>
              <button
                onClick={() => setHistoryRange('14d')}
                className="h-10 px-4 rounded-lg bg-[#1B2B4B] text-white text-[12.5px] font-bold"
              >
                Lihat 14 Hari Terakhir
              </button>
            </div>
          ) : filteredTx.length === 0 ? (
            <div className="bg-white border border-[#DDD7CC] rounded-xl p-6 text-center text-[13px] text-[#52525B]">
              Tidak ada transaksi yang cocok dengan filter.
            </div>
          ) : (
            filteredTx.map((tx) => {
              const isVoid = tx.status === 'voided';
              return (
                <button
                  key={tx.id}
                  onClick={() => setDetailTx(tx)}
                  className="w-full text-left bg-white border border-[#DDD7CC] rounded-xl p-3 active:bg-[#EFECE6] transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[12px] font-bold text-[#18181B]">{tx.code}</span>
                        {isVoid && (
                          <span className="px-1.5 py-0.5 rounded bg-[#FEE2E2] text-[#991B1B] text-[9.5px] font-extrabold">
                            VOID
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#71717A] mt-0.5">
                        {tx.createdAt} • Kasir: {tx.cashier}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`text-[14.5px] font-extrabold tabular-nums ${isVoid ? 'line-through text-[#991B1B]' : 'text-[#18181B]'
                          }`}
                      >
                        {formatIDR(tx.totalAmount)}
                      </p>
                      <div className="flex items-center justify-end gap-1.5 mt-0.5">
                        <span className="px-1.5 py-0.5 rounded bg-[#EFECE6] text-[#1B2B4B] text-[9.5px] font-extrabold uppercase">
                          {tx.paymentMethod}
                        </span>
                        <span
                          className="w-2 h-2 rounded-full"
                          title={tx.syncStatus === 'pending' ? 'Pending Sync' : 'Synced'}
                          style={{
                            backgroundColor: tx.syncStatus === 'pending' ? '#D97706' : '#16A34A',
                          }}
                        />
                      </div>
                    </div>
                  </div>
                  <p className="text-[12px] text-[#52525B] truncate mt-1.5 pt-1.5 border-t border-[#EFECE6]">
                    {tx.items.map((i) => `${i.qty}x ${i.name}`).join(', ')}
                  </p>
                </button>
              );
            })
          )}
        </div>

        {/* Detail Transaction Bottom Sheet */}
        {detailTx && (
          <div className="absolute inset-0 z-40 bg-black/45 flex flex-col justify-end">
            <div
              className="bg-[#F7F5F0] rounded-t-2xl max-h-[88%] flex flex-col overflow-hidden"
              style={{ boxShadow: '0 -6px 24px rgba(24, 24, 27, 0.22)' }}
            >
              <div className="bg-white px-4 py-3 border-b border-[#DDD7CC] flex items-center justify-between">
                <div>
                  <h3 className="text-[15px] font-extrabold text-[#18181B]">Detail Transaksi</h3>
                  <p className="font-mono text-[11px] text-[#52525B]">{detailTx.code}</p>
                </div>
                <button onClick={() => setDetailTx(null)} className="p-1.5 rounded-lg bg-[#F7F5F0]">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                <ThermalReceiptPreview tx={detailTx} settings={storeSettings} compact />
                {detailTx.status === 'voided' && (
                  <div className="bg-[#FEE2E2] border border-[#FCA5A5] rounded-xl p-3 text-[12px] text-[#991B1B]">
                    <p className="font-extrabold">Dibatalkan (VOID) oleh {detailTx.voidedBy || 'Owner'}</p>
                    <p className="mt-0.5">Alasan: {detailTx.voidReason}</p>
                    <p className="mt-0.5 font-semibold">
                      Mutasi stok: {detailTx.restoredStock ? 'Dikembalikan ke etalase' : 'Tidak dikembalikan'}
                    </p>
                  </div>
                )}
              </div>

              <div className="p-3 bg-white border-t border-[#DDD7CC] space-y-2">
                <button
                  onClick={() => handlePrintReceipt(false)}
                  className="w-full h-11 rounded-xl bg-[#1B2B4B] text-white font-bold text-[13.5px] flex items-center justify-center gap-2"
                >
                  <Printer className="w-4 h-4" />
                  Cetak Ulang Nota (58mm)
                </button>
                {role === 'owner' && detailTx.status !== 'voided' && (
                  <button
                    onClick={() => {
                      setVoidReason('');
                      setVoidRestoreStock(true);
                      setVoidModalTx(detailTx);
                    }}
                    className="w-full h-11 rounded-xl bg-[#FEE2E2] border border-[#FCA5A5] text-[#991B1B] font-extrabold text-[13.5px] flex items-center justify-center gap-1.5"
                  >
                    <Ban className="w-4 h-4" />
                    Batalkan Transaksi (Void — Khusus Owner)
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Modal Void Eksklusif Owner */}
        {voidModalTx && (
          <div className="absolute inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl p-4 w-full max-w-[340px] space-y-3 border border-[#DDD7CC]">
              <div className="flex items-center justify-between">
                <h3 className="text-[15px] font-extrabold text-[#991B1B] flex items-center gap-1.5">
                  <Ban className="w-4 h-4" /> Konfirmasi Void Transaksi
                </h3>
                <button onClick={() => setVoidModalTx(null)} className="p-1 text-[#71717A]">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[12px] text-[#52525B]">
                Nota <strong className="font-mono text-[#18181B]">{voidModalTx.code}</strong> ({formatIDR(voidModalTx.totalAmount)}) akan ditandai VOID dan omzet otomatis dikoreksi.
              </p>

              <div>
                <label className="block text-[12px] font-bold text-[#18181B] mb-1">
                  Alasan Pembatalan (Wajib)
                </label>
                <input
                  type="text"
                  value={voidReason}
                  onChange={(e) => setVoidReason(e.target.value)}
                  placeholder="Contoh: Kasir salah input jumlah Dada Geprek"
                  className="w-full h-10 px-3 rounded-lg border border-[#B8AFA0] text-[12.5px]"
                />
              </div>

              <div className="space-y-2">
                <p className="text-[12px] font-bold text-[#18181B]">Perlakuan Stok Etalase:</p>
                <button
                  onClick={() => setVoidRestoreStock(true)}
                  className={`w-full text-left p-2.5 rounded-xl border text-[12px] ${voidRestoreStock
                      ? 'bg-[#DCFCE7] border-[#15803D] text-[#15803D]'
                      : 'bg-[#F7F5F0] border-[#DDD7CC] text-[#18181B]'
                    }`}
                >
                  <p className="font-extrabold">Kembalikan item ke stok etalase</p>
                  <p className="text-[11px] opacity-85">Pilih jika kasir salah input / pesanan batal sebelum dibungkus.</p>
                </button>
                <button
                  onClick={() => setVoidRestoreStock(false)}
                  className={`w-full text-left p-2.5 rounded-xl border text-[12px] ${!voidRestoreStock
                      ? 'bg-[#FEF3C7] border-[#D97706] text-[#92400E]'
                      : 'bg-[#F7F5F0] border-[#DDD7CC] text-[#18181B]'
                    }`}
                >
                  <p className="font-extrabold">Jangan kembalikan stok</p>
                  <p className="text-[11px] opacity-85">Pilih jika ayam sudah jatuh, rusak, atau terpakai.</p>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  onClick={() => setVoidModalTx(null)}
                  className="h-11 rounded-lg bg-[#EFECE6] text-[#18181B] font-bold text-[13px]"
                >
                  Batal
                </button>
                <button
                  onClick={handleConfirmVoid}
                  className="h-11 rounded-lg bg-[#991B1B] text-white font-extrabold text-[13px]"
                >
                  Ya, Void Nota
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  // --- SCREEN 9: DASHBOARD PENJUALAN OWNER ---
  const renderDashboardScreen = () => {
    const s = dashboardStats;
    const totalPay = Math.max(1, s.cash + s.qris + s.transfer);
    const cashPct = Math.round((s.cash / totalPay) * 100);
    const qrisPct = Math.round((s.qris / totalPay) * 100);
    const trfPct = Math.max(0, 100 - cashPct - qrisPct);
    const maxRankQty = Math.max(1, ...(s.ranking.map((r) => r.qty)));

    return (
      <div className="flex flex-col h-full">
        {/* Sticky Filter & Export Trigger */}
        <div className="px-3 pt-2.5 pb-2 bg-[#F7F5F0] border-b border-[#DDD7CC] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {[
              { id: 'today', label: 'Hari Ini' },
              { id: 'yesterday', label: 'Kemarin' },
              { id: '7d', label: '7 Hari' },
              { id: 'month', label: 'Bulan Ini' },
            ].map((r) => (
              <button
                key={r.id}
                onClick={() => setDashRange(r.id)}
                className={`h-8 px-3 rounded-full text-[11.5px] font-bold whitespace-nowrap border ${dashRange === r.id
                    ? 'bg-[#C62026] text-white border-[#C62026]'
                    : 'bg-white text-[#52525B] border-[#DDD7CC]'
                  }`}
              >
                {r.label}
              </button>
            ))}
          </div>
          <button
            onClick={() => setShowExportSheet(true)}
            className="h-8 px-2.5 rounded-lg bg-[#1B2B4B] text-white text-[11.5px] font-bold flex items-center gap-1 shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Ekspor
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 pb-20">
          {/* Offline Cloud Notice for Monthly Range */}
          {signal === 'offline' && dashRange === 'month' && (
            <div className="bg-[#FEF3C7] border border-[#EAB308] rounded-xl p-2.5 text-[11.5px] text-[#92400E] font-semibold">
              Mode Offline: Menampilkan estimasi data lokal 14 hari. Hubungkan internet untuk rekap penuh bulan ini.
            </div>
          )}

          {/* Hero Metric Card (#1B2B4B) */}
          <div className="bg-[#1B2B4B] text-white rounded-xl p-4">
            <div className="flex items-center justify-between">
              <span className="text-[12px] text-white/80 font-semibold">Kas Bersih (Omzet - Keluar)</span>
              <span className="text-[10.5px] font-bold px-2 py-0.5 rounded bg-white/15 text-[#EAB308]">
                {dashRange === 'today' ? 'LIVE' : dashRange.toUpperCase()}
              </span>
            </div>
            <p className="text-[28px] font-extrabold tabular-nums tracking-tight mt-1">
              {formatIDR(s.net)}
            </p>
            <div className="mt-3 pt-3 border-t border-white/15 grid grid-cols-2 gap-3">
              <div>
                <p className="text-[11px] text-white/70 font-medium">Omzet Kotor</p>
                <p className="text-[15px] font-extrabold tabular-nums text-[#86EFAC] mt-0.5">
                  {formatIDR(s.gross)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-white/70 font-medium">Pengeluaran Harian</p>
                <p className="text-[15px] font-extrabold tabular-nums text-[#FCA5A5] mt-0.5">
                  -{formatIDR(s.expenses)}
                </p>
              </div>
            </div>
          </div>

          {/* 3-Column Payment Breakdown Card + Thin Proportion Bar */}
          <div className="bg-white border border-[#DDD7CC] rounded-xl p-3">
            <p className="text-[12px] font-extrabold text-[#18181B] mb-2">Rincian Metode Pembayaran</p>
            <div className="grid grid-cols-3 divide-x divide-[#EFECE6]">
              <div className="pr-2">
                <p className="text-[10.5px] font-bold text-[#15803D]">CASH ({cashPct}%)</p>
                <p className="text-[13px] font-extrabold text-[#18181B] tabular-nums mt-0.5">
                  {formatIDR(s.cash)}
                </p>
              </div>
              <div className="px-2">
                <p className="text-[10.5px] font-bold text-[#1E40AF]">QRIS ({qrisPct}%)</p>
                <p className="text-[13px] font-extrabold text-[#18181B] tabular-nums mt-0.5">
                  {formatIDR(s.qris)}
                </p>
              </div>
              <div className="pl-2">
                <p className="text-[10.5px] font-bold text-[#92400E]">TRF ({trfPct}%)</p>
                <p className="text-[13px] font-extrabold text-[#18181B] tabular-nums mt-0.5">
                  {formatIDR(s.transfer)}
                </p>
              </div>
            </div>
            <div className="h-2 rounded-full overflow-hidden flex mt-2.5 bg-[#EFECE6]">
              <div style={{ width: `${cashPct}%` }} className="bg-[#15803D]" />
              <div style={{ width: `${qrisPct}%` }} className="bg-[#1E40AF]" />
              <div style={{ width: `${trfPct}%` }} className="bg-[#EAB308]" />
            </div>
          </div>

          {/* 2-Column Operational Summary */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-white border border-[#DDD7CC] rounded-xl p-3">
              <p className="text-[11px] font-bold text-[#52525B]">Total Transaksi</p>
              <p className="text-[20px] font-extrabold text-[#18181B] tabular-nums mt-0.5">
                {s.txCount} <span className="text-[12px] font-semibold text-[#52525B]">nota</span>
              </p>
              <p className="text-[11px] font-bold text-[#991B1B] mt-0.5 tabular-nums">
                {s.voidCount} transaksi void
              </p>
            </div>
            <button
              onClick={() => setShowStockPeek((v) => !v)}
              className="text-left bg-white border border-[#DDD7CC] rounded-xl p-3 active:bg-[#EFECE6]"
            >
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold text-[#52525B]">Stok Terjual / Sisa</p>
                <ChevronDown className="w-3.5 h-3.5 text-[#52525B]" />
              </div>
              <p className="text-[20px] font-extrabold text-[#18181B] tabular-nums mt-0.5">
                {s.soldUnits} <span className="text-[12px] font-semibold text-[#52525B]">porsi</span>
              </p>
              <p className="text-[11px] font-bold text-[#1B2B4B] mt-0.5 tabular-nums">
                Sisa etalase: {s.remainingStock} ptg
              </p>
            </button>
          </div>

          {/* Expandable Current Stock Peek */}
          {showStockPeek && (
            <div className="bg-white border border-[#1B2B4B] rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[12px] font-extrabold text-[#1B2B4B]">Pantauan Stok Etalase Real-Time</p>
                <button onClick={() => setShowStockPeek(false)} className="text-[11px] font-bold text-[#71717A]">
                  Tutup
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {products
                  .filter((p) => p.type === 'single' && p.isTrackStock)
                  .map((p) => (
                    <div
                      key={p.id}
                      className={`px-2 py-1.5 rounded-lg border text-center ${p.stock === 0
                          ? 'bg-[#FEE2E2] border-[#FCA5A5]'
                          : p.resetOnClose && p.stock <= 3
                            ? 'bg-[#FEF3C7] border-[#EAB308]'
                            : 'bg-[#F7F5F0] border-[#DDD7CC]'
                        }`}
                    >
                      <p className="text-[10px] font-bold text-[#18181B] truncate">{p.name}</p>
                      <p className="text-[12.5px] font-extrabold tabular-nums">{p.stock}</p>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* Ranking Menu Terlaris */}
          <div className="bg-white border border-[#DDD7CC] rounded-xl p-3.5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[13.5px] font-extrabold text-[#18181B] flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-[#C62026]" />
                Ranking Menu Terlaris
              </h3>
              <span className="text-[11px] font-semibold text-[#71717A]">Berdasarkan Qty</span>
            </div>

            {s.ranking.length === 0 ? (
              <p className="text-[12.5px] text-[#71717A] text-center py-4">
                Belum ada penjualan tercatat pada rentang ini.
              </p>
            ) : (
              <div className="space-y-3">
                {s.ranking.map((item, idx) => {
                  const pct = Math.max(8, Math.round((item.qty / maxRankQty) * 100));
                  return (
                    <div key={item.name} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[12.5px]">
                        <span className="font-bold text-[#18181B] truncate">
                          <span className="text-[#C62026] mr-1.5 font-extrabold">#{idx + 1}</span>
                          {item.name}
                        </span>
                        <span className="shrink-0 tabular-nums text-[12px]">
                          <strong className="text-[#18181B]">{item.qty}x</strong>{' '}
                          <span className="text-[#52525B]">• {formatIDR(item.revenue)}</span>
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#EFECE6] overflow-hidden">
                        <div
                          style={{ width: `${pct}%` }}
                          className={`h-full rounded-full ${idx === 0 ? 'bg-[#C62026]' : 'bg-[#1B2B4B]'}`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <button
            onClick={() => setShowExportSheet(true)}
            className="w-full h-12 rounded-xl bg-[#1B2B4B] text-white font-bold text-[13.5px] flex items-center justify-center gap-2"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Unduh Laporan Excel / PDF & Backup Drive
          </button>
        </div>

        {/* Bottom Sheet Ekspor & Backup Google Drive */}
        {showExportSheet && (
          <div className="absolute inset-0 z-40 bg-black/45 flex flex-col justify-end">
            <div
              className="bg-white rounded-t-2xl p-4 space-y-3.5"
              style={{ boxShadow: '0 -6px 24px rgba(24, 24, 27, 0.2)' }}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-[16px] font-extrabold text-[#18181B]">Ekspor Laporan & Backup</h3>
                <button onClick={() => setShowExportSheet(false)} className="p-1.5 text-[#52525B]">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div>
                <p className="text-[12px] font-bold text-[#52525B] mb-1.5">Pilih Jenis Laporan</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'harian', label: 'Rekap Harian' },
                    { id: 'bulanan', label: 'Rekap Bulanan' },
                    { id: 'per-item', label: 'Rincian Item' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setExportReportType(t.id)}
                      className={`h-10 rounded-lg text-[11.5px] font-bold border ${exportReportType === t.id
                          ? 'bg-[#1B2B4B] text-white border-[#1B2B4B]'
                          : 'bg-[#F7F5F0] text-[#18181B] border-[#DDD7CC]'
                        }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    setShowExportSheet(false);
                    showToast(`Mengunduh BFC_${exportReportType}_20261203.xlsx...`, 'success');
                  }}
                  className="h-12 rounded-xl bg-[#DCFCE7] border border-[#15803D] text-[#15803D] font-extrabold text-[13px] flex items-center justify-center gap-1.5"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  Excel (.xlsx)
                </button>
                <button
                  onClick={() => {
                    setShowExportSheet(false);
                    showToast(`Mengunduh BFC_${exportReportType}_20261203.pdf...`, 'success');
                  }}
                  className="h-12 rounded-xl bg-[#FDECEC] border border-[#C62026] text-[#9E161B] font-extrabold text-[13px] flex items-center justify-center gap-1.5"
                >
                  <FileText className="w-4 h-4" />
                  PDF (.pdf)
                </button>
              </div>

              <div className="pt-2 border-t border-[#EFECE6]">
                <button
                  onClick={() => {
                    setShowExportSheet(false);
                    showToast('Membuka Android Web Share -> Pilih Simpan ke Google Drive (.json/.xlsx)', 'info');
                  }}
                  className="w-full h-12 rounded-xl bg-[#1B2B4B] text-white font-extrabold text-[13.5px] flex items-center justify-center gap-2"
                >
                  <Share2 className="w-4 h-4" />
                  Backup ke Google Drive (Web Share)
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  // --- SCREEN 10: TAB KELOLA (KHUSUS OWNER) ---
  const renderKelolaScreen = () => {
    const singleStockProducts = products.filter((p) => p.type === 'single' && p.isTrackStock);

    // Sub-page: CRUD Katalog Produk & Paket
    if (kelolaSubPage === 'products') {
      const list = products.filter((p) => kelolaCatFilter === 'all' || p.categoryId === kelolaCatFilter);
      return (
        <div className="flex flex-col h-full">
          <div className="bg-white border-b border-[#DDD7CC] px-3 py-2.5 flex items-center justify-between shrink-0">
            <button
              onClick={() => setKelolaSubPage(null)}
              className="flex items-center gap-1.5 text-[14px] font-extrabold text-[#18181B]"
            >
              <ArrowLeft className="w-4 h-4" /> Katalog Produk & Paket
            </button>
            <button
              onClick={() => handleOpenEditProduct('new')}
              className="h-9 px-3 rounded-lg bg-[#C62026] text-white text-[12px] font-bold flex items-center gap-1"
            >
              <Plus className="w-4 h-4" /> Tambah
            </button>
          </div>

          <div className="px-3 py-2 bg-[#F7F5F0] border-b border-[#DDD7CC] flex gap-1.5 overflow-x-auto no-scrollbar shrink-0">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                onClick={() => setKelolaCatFilter(c.id)}
                className={`h-8 px-3 rounded-full text-[11.5px] font-bold whitespace-nowrap border ${kelolaCatFilter === c.id
                    ? 'bg-[#1B2B4B] text-white border-[#1B2B4B]'
                    : 'bg-white text-[#52525B] border-[#DDD7CC]'
                  }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-2 pb-20">
            {list.map((p) => (
              <div
                key={p.id}
                className="bg-white border border-[#DDD7CC] rounded-xl p-2.5 flex items-center justify-between gap-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="text-[13.5px] font-bold text-[#18181B] truncate">{p.name}</p>
                    <span
                      className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded ${p.type === 'bundle'
                          ? 'bg-[#FDECEC] text-[#9E161B]'
                          : 'bg-[#EFECE6] text-[#52525B]'
                        }`}
                    >
                      {p.type === 'bundle' ? 'PAKET' : 'SATUAN'}
                    </span>
                  </div>
                  <p className="text-[12.5px] font-extrabold text-[#1B2B4B] tabular-nums mt-0.5">
                    {formatIDR(p.price)}
                    {p.type === 'single' && p.isTrackStock && (
                      <span className="text-[#52525B] font-semibold"> • Stok {p.stock}</span>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => handleOpenEditProduct(p)}
                    className="w-9 h-9 rounded-lg bg-[#F7F5F0] border border-[#DDD7CC] flex items-center justify-center text-[#18181B]"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() =>
                      setProducts((prev) =>
                        prev.map((item) => (item.id === p.id ? { ...item, active: !item.active } : item))
                      )
                    }
                    className={`h-9 px-2.5 rounded-lg text-[11px] font-bold border ${p.active
                        ? 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]'
                        : 'bg-[#EFECE6] text-[#71717A] border-[#DDD7CC]'
                      }`}
                  >
                    {p.active ? 'Aktif' : 'Nonaktif'}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Modal Form Produk / Paket */}
          {editingProduct && (
            <div className="absolute inset-0 z-40 bg-black/45 flex flex-col justify-end">
              <div className="bg-white rounded-t-2xl p-4 max-h-[88%] overflow-y-auto space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[15.5px] font-extrabold text-[#18181B]">
                    {editingProduct === 'new' ? 'Tambah Produk Baru' : 'Edit Produk'}
                  </h3>
                  <button onClick={() => setEditingProduct(null)} className="p-1">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Simulated Client WebP Image Compression */}
                <div className="bg-[#F7F5F0] border border-dashed border-[#B8AFA0] rounded-xl p-3 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-lg bg-white border border-[#DDD7CC] flex items-center justify-center">
                      <ImageIcon className="w-5 h-5 text-[#1B2B4B]" />
                    </div>
                    <div>
                      <p className="text-[12px] font-bold text-[#18181B]">Foto Produk Terkompresi</p>
                      <p className="text-[11px] font-bold text-[#15803D]">
                        WebP • {prodForm.compressedKb} KB (Maks 100 KB)
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() =>
                      setProdForm((f) => ({ ...f, compressedKb: 42 + Math.floor(Math.random() * 48) }))
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-[#DDD7CC] text-[11px] font-bold"
                  >
                    Ganti Foto
                  </button>
                </div>

                <div className="space-y-2.5">
                  <div>
                    <label className="block text-[11.5px] font-bold text-[#52525B] mb-1">Nama Produk</label>
                    <input
                      type="text"
                      value={prodForm.name}
                      onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                      placeholder="Contoh: Kulit Crispy atau Paket Hemat"
                      className="w-full h-10 px-3 rounded-lg border border-[#B8AFA0] text-[13.5px]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11.5px] font-bold text-[#52525B] mb-1">Kategori</label>
                      <select
                        value={prodForm.categoryId}
                        onChange={(e) => setProdForm({ ...prodForm, categoryId: e.target.value })}
                        className="w-full h-10 px-2 rounded-lg border border-[#B8AFA0] text-[13px] bg-white"
                      >
                        <option value="makanan">Makanan</option>
                        <option value="minuman">Minuman</option>
                        <option value="paket-original">Paket Original</option>
                        <option value="paket-geprek">Paket Geprek</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11.5px] font-bold text-[#52525B] mb-1">Harga (Rp)</label>
                      <input
                        type="number"
                        value={prodForm.price}
                        onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-[#B8AFA0] text-[14px] font-bold tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {['single', 'bundle'].map((t) => (
                      <button
                        key={t}
                        onClick={() => setProdForm({ ...prodForm, type: t })}
                        className={`h-10 rounded-lg text-[12.5px] font-bold border ${prodForm.type === t
                            ? 'bg-[#1B2B4B] text-white border-[#1B2B4B]'
                            : 'bg-[#F7F5F0] text-[#52525B] border-[#DDD7CC]'
                          }`}
                      >
                        {t === 'single' ? 'Produk Satuan' : 'Paket / Bundle'}
                      </button>
                    ))}
                  </div>

                  {prodForm.type === 'bundle' ? (
                    <div className="bg-[#FDECEC] border border-[#FCA5A5] rounded-xl p-3 space-y-2">
                      <p className="text-[11.5px] font-extrabold text-[#9E161B]">
                        Resep Pemotongan Stok Otomatis
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={prodForm.comp1}
                          onChange={(e) => setProdForm({ ...prodForm, comp1: e.target.value })}
                          className="h-9 px-2 rounded-lg border border-[#DDD7CC] text-[12px] bg-white"
                        >
                          {singleStockProducts.map((sp) => (
                            <option key={sp.id} value={sp.id}>
                              1x {sp.name}
                            </option>
                          ))}
                        </select>
                        <select
                          value={prodForm.comp2}
                          onChange={(e) => setProdForm({ ...prodForm, comp2: e.target.value })}
                          className="h-9 px-2 rounded-lg border border-[#DDD7CC] text-[12px] bg-white"
                        >
                          {singleStockProducts.map((sp) => (
                            <option key={sp.id} value={sp.id}>
                              1x {sp.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between bg-[#F7F5F0] border border-[#DDD7CC] rounded-lg px-3 py-2">
                      <span className="text-[12px] font-bold text-[#18181B]">Reset ke 0 saat Tutup Hari</span>
                      <button
                        onClick={() => setProdForm({ ...prodForm, resetOnClose: !prodForm.resetOnClose })}
                        className={`px-2.5 py-1 rounded text-[11px] font-bold ${prodForm.resetOnClose ? 'bg-[#1B2B4B] text-white' : 'bg-[#DBEAFE] text-[#1E40AF]'
                          }`}
                      >
                        {prodForm.resetOnClose ? 'Ya (Ayam/Nasi)' : 'Carry-Over (Cup)'}
                      </button>
                    </div>
                  )}
                </div>

                <button
                  onClick={handleSaveProductForm}
                  className="w-full h-12 rounded-xl bg-[#C62026] text-white font-extrabold text-[14px]"
                >
                  Simpan Produk
                </button>
              </div>
            </div>
          )}
        </div>
      );
    }

    // Sub-page: Pengaturan QRIS & Rekening
    if (kelolaSubPage === 'payment') {
      return (
        <div className="flex flex-col h-full">
          <div className="bg-white border-b border-[#DDD7CC] px-3 py-3 flex items-center gap-2 shrink-0">
            <button onClick={() => setKelolaSubPage(null)}>
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h2 className="text-[15px] font-extrabold text-[#18181B]">Pengaturan QRIS & Rekening</h2>
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 pb-20">
            <div className="bg-white border border-[#DDD7CC] rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-[13px] font-extrabold text-[#18181B]">Plakat QRIS Statis (Offline Cache)</h3>
                <span className="text-[10.5px] font-bold text-[#15803D] bg-[#DCFCE7] px-2 py-0.5 rounded">
                  WebP • 72 KB
                </span>
              </div>
              <StaticQrisPlaque merchant={storeSettings.qrisMerchant} nmid={storeSettings.qrisNmid} />
              <input
                type="text"
                value={storeSettings.qrisMerchant}
                onChange={(e) => setStoreSettings({ ...storeSettings, qrisMerchant: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-[#B8AFA0] text-[13px] font-semibold"
              />
            </div>

            <div className="bg-white border border-[#DDD7CC] rounded-xl p-3.5 space-y-2.5">
              <h3 className="text-[13px] font-extrabold text-[#18181B]">Rekening Bank Transfer</h3>
              <div>
                <label className="block text-[11.5px] font-bold text-[#52525B] mb-1">Nama Bank</label>
                <input
                  type="text"
                  value={storeSettings.bankName}
                  onChange={(e) => setStoreSettings({ ...storeSettings, bankName: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-[#B8AFA0] text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-bold text-[#52525B] mb-1">Nomor Rekening</label>
                <input
                  type="text"
                  value={storeSettings.bankAccount}
                  onChange={(e) => setStoreSettings({ ...storeSettings, bankAccount: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-[#B8AFA0] font-mono text-[13.5px] font-bold"
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-bold text-[#52525B] mb-1">Atas Nama Pemilik</label>
                <input
                  type="text"
                  value={storeSettings.bankHolder}
                  onChange={(e) => setStoreSettings({ ...storeSettings, bankHolder: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-[#B8AFA0] text-[13.5px]"
                />
              </div>
            </div>

            <button
              onClick={() => {
                setKelolaSubPage(null);
                showToast('Pengaturan QRIS & Rekening tersimpan ke perangkat.', 'success');
              }}
              className="w-full h-12 rounded-xl bg-[#1B2B4B] text-white font-extrabold text-[14px]"
            >
              Simpan Pengaturan Pembayaran
            </button>
          </div>
        </div>
      );
    }

    // Sub-page: Info Warung & Struk 58mm (with Live Preview)
    if (kelolaSubPage === 'store') {
      const sampleTx = transactions[0];
      return (
        <div className="flex flex-col h-full">
          <div className="bg-white border-b border-[#DDD7CC] px-3 py-3 flex items-center gap-2 shrink-0">
            <button onClick={() => setKelolaSubPage(null)}>
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h2 className="text-[15px] font-extrabold text-[#18181B]">Info Warung & Struk 58mm</h2>
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 pb-20">
            <div className="bg-white border border-[#DDD7CC] rounded-xl p-3.5 space-y-2.5">
              <div>
                <label className="block text-[11.5px] font-bold text-[#52525B] mb-1">Nama Warung</label>
                <input
                  type="text"
                  value={storeSettings.storeName}
                  onChange={(e) => setStoreSettings({ ...storeSettings, storeName: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-[#B8AFA0] text-[13.5px] font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-bold text-[#52525B] mb-1">Alamat Lengkap</label>
                <input
                  type="text"
                  value={storeSettings.storeAddress}
                  onChange={(e) => setStoreSettings({ ...storeSettings, storeAddress: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-[#B8AFA0] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-bold text-[#52525B] mb-1">WA Pesanan Partai Besar</label>
                <input
                  type="text"
                  value={storeSettings.waContact}
                  onChange={(e) => setStoreSettings({ ...storeSettings, waContact: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-[#B8AFA0] font-mono text-[13.5px] font-bold"
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-bold text-[#52525B] mb-1">Footer Struk</label>
                <textarea
                  rows={2}
                  value={storeSettings.receiptFooter}
                  onChange={(e) => setStoreSettings({ ...storeSettings, receiptFooter: e.target.value })}
                  className="w-full p-2.5 rounded-lg border border-[#B8AFA0] text-[12.5px]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-[12px] font-extrabold text-[#52525B] text-center uppercase tracking-wider">
                Live Mini Preview Struk 58mm
              </p>
              <ThermalReceiptPreview tx={sampleTx} settings={storeSettings} compact />
            </div>

            <button
              onClick={() => {
                setKelolaSubPage(null);
                showToast('Identitas warung & format struk diperbarui!', 'success');
              }}
              className="w-full h-12 rounded-xl bg-[#1B2B4B] text-white font-extrabold text-[14px]"
            >
              Simpan Pengaturan Nota
            </button>
          </div>
        </div>
      );
    }

    // Sub-page: Kelola Akun User
    if (kelolaSubPage === 'users') {
      return (
        <div className="flex flex-col h-full">
          <div className="bg-white border-b border-[#DDD7CC] px-3 py-3 flex items-center gap-2 shrink-0">
            <button onClick={() => setKelolaSubPage(null)}>
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h2 className="text-[15px] font-extrabold text-[#18181B]">Kelola Akun User (RBAC)</h2>
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 pb-20">
            <div className="bg-white border border-[#DDD7CC] rounded-xl divide-y divide-[#EFECE6]">
              {users.map((u) => (
                <div key={u.id} className="p-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <p className="text-[13.5px] font-bold text-[#18181B]">{u.fullName}</p>
                      <span
                        className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded uppercase ${u.role === 'owner'
                            ? 'bg-[#1B2B4B] text-white'
                            : 'bg-[#FDECEC] text-[#9E161B]'
                          }`}
                      >
                        {u.role}
                      </span>
                    </div>
                    <p className="text-[11.5px] text-[#71717A] font-mono">
                      @{u.username} • {u.pinSet ? 'PIN Offline Aktif' : 'Belum Set PIN'}
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      setUsers((prev) =>
                        prev.map((item) => (item.id === u.id ? { ...item, active: !item.active } : item))
                      )
                    }
                    className={`h-8 px-2.5 rounded-lg text-[11px] font-bold border ${u.active
                        ? 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]'
                        : 'bg-[#EFECE6] text-[#71717A] border-[#DDD7CC]'
                      }`}
                  >
                    {u.active ? 'Aktif' : 'Nonaktif'}
                  </button>
                </div>
              ))}
            </div>

            <div className="bg-white border border-[#DDD7CC] rounded-xl p-3.5 space-y-2.5">
              <h3 className="text-[13px] font-extrabold text-[#18181B]">Tambah Akun Baru</h3>
              <input
                type="text"
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
                placeholder="Nama lengkap (misal: Sari)"
                className="w-full h-10 px-3 rounded-lg border border-[#B8AFA0] text-[13px]"
              />
              <div className="grid grid-cols-2 gap-2">
                {['kasir', 'owner'].map((r) => (
                  <button
                    key={r}
                    onClick={() => setNewUserRole(r)}
                    className={`h-9 rounded-lg text-[12px] font-bold uppercase border ${newUserRole === r
                        ? 'bg-[#1B2B4B] text-white border-[#1B2B4B]'
                        : 'bg-[#F7F5F0] text-[#52525B] border-[#DDD7CC]'
                      }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <button
                onClick={() => {
                  if (!newUserName.trim()) return;
                  setUsers((prev) => [
                    ...prev,
                    {
                      id: `u-${Date.now()}`,
                      fullName: newUserName.trim(),
                      username: `${newUserName.trim().toLowerCase().replace(/\s+/g, '_')}_${newUserRole}`,
                      role: newUserRole,
                      active: true,
                      pinSet: false,
                    },
                  ]);
                  setNewUserName('');
                  showToast('Akun user baru berhasil dibuat!', 'success');
                }}
                className="w-full h-11 rounded-xl bg-[#C62026] text-white font-bold text-[13.5px]"
              >
                + Tambah Akun User
              </button>
            </div>
          </div>
        </div>
      );
    }

    // Main Kelola Hub
    return (
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 pb-20">
        <div className="bg-[#1B2B4B] text-white rounded-xl p-3.5 flex items-center justify-between">
          <div>
            <p className="text-[11px] text-white/75 font-semibold">Mode Administrasi Owner</p>
            <p className="text-[16px] font-extrabold">{storeSettings.storeName}</p>
          </div>
          <BfcLogoMark size={38} />
        </div>

        <div className="bg-white border border-[#DDD7CC] rounded-xl divide-y divide-[#EFECE6]">
          {[
            {
              id: 'products',
              title: 'Katalog Produk & Paket',
              desc: `${products.length} produk • 4 kategori • Resep bundle & WebP`,
              icon: Package,
            },
            {
              id: 'payment',
              title: 'Pengaturan QRIS & Rekening',
              desc: `${storeSettings.bankName} • Plakat QRIS offline cache`,
              icon: QrCode,
            },
            {
              id: 'store',
              title: 'Info Warung & Struk 58mm',
              desc: `WA ${storeSettings.waContact} • Live preview nota`,
              icon: Receipt,
            },
            {
              id: 'users',
              title: 'Kelola Akun User (Kasir/Owner)',
              desc: `${users.length} akun terdaftar • Proteksi RLS & PIN`,
              icon: Users,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setKelolaSubPage(item.id)}
                className="w-full p-3.5 flex items-center justify-between gap-3 text-left active:bg-[#EFECE6]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-[#F7F5F0] border border-[#DDD7CC] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5 text-[#1B2B4B]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-extrabold text-[#18181B]">{item.title}</p>
                    <p className="text-[11.5px] text-[#52525B] truncate mt-0.5">{item.desc}</p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#71717A] shrink-0" />
              </button>
            );
          })}
        </div>

        {/* Device Storage & Sync Health Card */}
        <div className="bg-white border border-[#DDD7CC] rounded-xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-[#1B2B4B]" />
              <p className="text-[13px] font-extrabold text-[#18181B]">Status Penyimpanan Perangkat</p>
            </div>
            <span className="text-[11px] font-bold text-[#15803D] bg-[#DCFCE7] px-2 py-0.5 rounded">
              Persistent Aktif
            </span>
          </div>
          <div>
            <div className="flex justify-between text-[12px] mb-1">
              <span className="text-[#52525B]">IndexedDB (14 Hari + Cache WebP)</span>
              <span className="font-extrabold text-[#18181B] tabular-nums">4,2 MB / 12%</span>
            </div>
            <div className="h-2 rounded-full bg-[#EFECE6] overflow-hidden">
              <div className="h-full bg-[#1B2B4B] rounded-full" style={{ width: '12%' }} />
            </div>
          </div>
          <div className="flex items-center justify-between pt-1 text-[11.5px] text-[#52525B]">
            <span>Antrean sinkronisasi lokal:</span>
            <strong className={pendingSyncCount > 0 ? 'text-[#92400E]' : 'text-[#15803D]'}>
              {pendingSyncCount} pending
            </strong>
          </div>
        </div>
      </div>
    );
  };

  // ============================================================================
  // 6. MAIN SHELL: DESKTOP INSPECTOR + 390PX MOBILE-FIRST FRAME
  // ============================================================================

  return (
    <div className="min-h-screen w-full bg-[#E8E4DC] flex flex-col items-center justify-start sm:justify-center sm:py-4 font-sans text-[#18181B]">
      {/* Google Fonts & Custom Micro-Animations */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap');
        body, .font-sans { font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif; }
        .font-mono { font-family: 'JetBrains Mono', ui-monospace, monospace; }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        @keyframes bfcShake {
          0%, 100% { transform: translateX(0); }
          20%, 60% { transform: translateX(-7px); }
          40%, 80% { transform: translateX(7px); }
        }
        .bfc-shake { animation: bfcShake 0.36s ease-in-out; }
      `}</style>

      {/* PROTOTYPE CONTROL BAR (Di luar frame HP, bisa disembunyikan) */}
      <div className="w-full max-w-[780px] px-2 sm:px-0 mb-2 sm:mb-3">
        {showInspector ? (
          <div className="bg-[#1B2B4B] text-white rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px] border border-[#2D436E]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-extrabold text-[#EAB308] tracking-wide uppercase text-[10.5px] flex items-center gap-1">
                <Smartphone className="w-3.5 h-3.5" />
                Inspector
              </span>

              {/* 1. Switch Role */}
              <div className="inline-flex rounded-lg bg-white/10 p-0.5">
                <button
                  onClick={() => handleSwitchRole('kasir')}
                  className={`px-2 py-1 rounded-md font-bold transition-colors ${role === 'kasir' ? 'bg-[#C62026] text-white' : 'text-white/80 hover:text-white'
                    }`}
                >
                  Kasir (Rina)
                </button>
                <button
                  onClick={() => handleSwitchRole('owner')}
                  className={`px-2 py-1 rounded-md font-bold transition-colors ${role === 'owner' ? 'bg-[#C62026] text-white' : 'text-white/80 hover:text-white'
                    }`}
                >
                  Owner (Pak Hendra)
                </button>
              </div>

              {/* 2. Simulasi Sinyal */}
              <div className="inline-flex rounded-lg bg-white/10 p-0.5">
                {[
                  { id: 'online', label: 'Lancar', dot: '#22C55E' },
                  { id: 'slow', label: 'Lambat', dot: '#F59E0B' },
                  { id: 'offline', label: 'Putus', dot: '#EF4444' },
                ].map((s) => (
                  <button
                    key={s.id}
                    onClick={() => {
                      setSignal(s.id);
                      showToast(
                        s.id === 'offline'
                          ? 'Simulasi Sinyal Putus (Offline) aktif.'
                          : s.id === 'slow'
                            ? 'Simulasi Sinyal Lambat (>1500ms).'
                            : 'Koneksi Lancar ke Supabase.',
                        s.id === 'offline' ? 'danger' : s.id === 'slow' ? 'warning' : 'success'
                      );
                    }}
                    className={`px-2 py-1 rounded-md font-bold flex items-center gap-1 ${signal === s.id ? 'bg-white text-[#18181B]' : 'text-white/80 hover:text-white'
                      }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: s.dot }} />
                    {s.label}
                  </button>
                ))}
              </div>

              {/* 3. Pintasan Layar Khusus */}
              <div className="inline-flex rounded-lg bg-white/10 p-0.5">
                {[
                  { id: 'pin', label: 'PIN Offline' },
                  { id: 'open-cashier', label: 'Buka Kasir' },
                  { id: 'main', label: 'Utama' },
                ].map((sc) => (
                  <button
                    key={sc.id}
                    onClick={() => {
                      setScreenOverride(sc.id);
                      setActiveReceiptTx(null);
                      setSheetStage(null);
                    }}
                    className={`px-2 py-1 rounded-md font-bold ${screenOverride === sc.id ? 'bg-[#EAB308] text-[#18181B]' : 'text-white/80 hover:text-white'
                      }`}
                  >
                    {sc.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={() => setShowInspector(false)}
              className="text-[11px] font-bold text-white/75 hover:text-white px-1.5 py-0.5"
            >
              Sembunyikan
            </button>
          </div>
        ) : (
          <div className="flex justify-center">
            <button
              onClick={() => setShowInspector(true)}
              className="bg-[#1B2B4B] text-white text-[11px] font-bold px-3 py-1 rounded-full flex items-center gap-1.5"
            >
              <Smartphone className="w-3.5 h-3.5 text-[#EAB308]" />
              Tampilkan Prototype Inspector ({role === 'owner' ? 'Owner' : 'Kasir'} • {signalMeta.label})
            </button>
          </div>
        )}
      </div>

      {/* 390px MOBILE-FIRST DEVICE FRAME (Full edge-to-edge on small mobile, realistic thin bezel on desktop) */}
      <div className="w-full sm:w-[390px] h-[100dvh] sm:h-[812px] bg-[#F7F5F0] sm:rounded-[34px] sm:border-[6px] sm:border-[#18181B] overflow-hidden relative flex flex-col shrink-0">
        {/* Non-Blocking Toast Notification (Top inside phone frame) */}
        {toast && (
          <div className="absolute top-3 left-3 right-3 z-[70] pointer-events-none flex justify-center">
            <div
              className={`px-3.5 py-2.5 rounded-xl text-[12px] font-bold flex items-center gap-2 max-w-full border ${toast.type === 'success'
                  ? 'bg-[#15803D] text-white border-[#166534]'
                  : toast.type === 'warning'
                    ? 'bg-[#FEF3C7] text-[#92400E] border-[#EAB308]'
                    : toast.type === 'danger'
                      ? 'bg-[#991B1B] text-white border-[#7F1D1D]'
                      : 'bg-[#1B2B4B] text-white border-[#0F172A]'
                }`}
              style={{ boxShadow: '0 8px 20px -4px rgba(27, 43, 75, 0.3)' }}
            >
              {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              {toast.type === 'warning' && <AlertTriangle className="w-4 h-4 shrink-0" />}
              {toast.type === 'danger' && <AlertCircle className="w-4 h-4 shrink-0" />}
              {toast.type === 'info' && <Info className="w-4 h-4 shrink-0" />}
              <span className="leading-snug">{toast.message}</span>
            </div>
          </div>
        )}

        {/* SCREEN ROUTING */}
        {screenOverride === 'pin' ? (
          renderPinScreen()
        ) : screenOverride === 'open-cashier' ? (
          renderOpenCashierScreen()
        ) : (
          <>
            {/* STICKY TOP BAR (52px) */}
            <header className="h-[52px] bg-white border-b border-[#DDD7CC] px-3 flex items-center justify-between shrink-0 z-10">
              <div className="flex items-center gap-2 min-w-0">
                <BfcLogoMark size={30} />
                <div className="min-w-0">
                  <p className="text-[13px] font-extrabold text-[#18181B] leading-none truncate">
                    POS BFC
                  </p>
                  <p className="text-[11px] font-semibold text-[#52525B] leading-tight truncate mt-0.5">
                    {role === 'owner' ? 'Owner' : 'Kasir'}: {activeUserName}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {/* Real Network Health Indicator + Pending Badge */}
                <button
                  onClick={handleManualSync}
                  className="h-8 px-2.5 rounded-full flex items-center gap-1.5 text-[11px] font-extrabold border transition-transform active:scale-95"
                  style={{
                    backgroundColor: signalMeta.bg,
                    color: signalMeta.fg,
                    borderColor: signalMeta.dot,
                  }}
                  title="Ketuk untuk sinkronisasi manual"
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: signalMeta.dot }}
                  />
                  <span>{signalMeta.label}</span>
                  {pendingSyncCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-[#18181B] text-white text-[10px] tabular-nums">
                      {pendingSyncCount}
                    </span>
                  )}
                </button>

                {/* Thermal Printer BLE 58mm Status Button */}
                <button
                  onClick={() => {
                    const next = !printerConnected;
                    setPrinterConnected(next);
                    showToast(
                      next
                        ? 'Printer Thermal BLE 58mm terhubung.'
                        : 'Printer Thermal BLE 58mm terputus (mode simulasi error cetak).',
                      next ? 'success' : 'warning'
                    );
                  }}
                  className={`w-9 h-8 rounded-lg border flex items-center justify-center transition-colors ${printerConnected
                      ? 'bg-[#DBEAFE] border-[#93C5FD] text-[#1E40AF]'
                      : 'bg-[#EFECE6] border-[#DDD7CC] text-[#71717A]'
                    }`}
                  title={printerConnected ? 'Printer BLE 58mm Terhubung' : 'Printer BLE Terputus'}
                >
                  <Printer className="w-4 h-4" />
                </button>
              </div>
            </header>

            {/* MAIN CONTENT VIEWPORT */}
            <main className="flex-1 overflow-hidden relative flex flex-col bg-[#F7F5F0]">
              {activeTab === 'pos' && renderPosScreen()}
              {activeTab === 'stok' && renderStokKasScreen()}
              {activeTab === 'tutup' && renderTutupHariScreen()}
              {activeTab === 'riwayat' && renderRiwayatScreen()}
              {activeTab === 'dashboard' && renderDashboardScreen()}
              {activeTab === 'kelola' && renderKelolaScreen()}
            </main>

            {/* BOTTOM NAVIGATION BAR (60px Thumb-Zone) */}
            <nav className="h-[60px] bg-white border-t border-[#DDD7CC] grid grid-cols-4 shrink-0 z-20">
              {bottomNavItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveTab(item.id);
                      setKelolaSubPage(null);
                    }}
                    className={`relative flex flex-col items-center justify-center gap-0.5 transition-colors ${active ? 'text-[#C62026]' : 'text-[#71717A]'
                      }`}
                  >
                    {active && (
                      <span className="absolute top-0 left-3 right-3 h-[2.5px] rounded-b bg-[#C62026]" />
                    )}
                    <div className="relative">
                      <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 2} />
                      {item.badge && (
                        <span className="absolute -top-1 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#EAB308] text-[#18181B] text-[9.5px] font-extrabold flex items-center justify-center tabular-nums">
                          {item.badge}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-bold">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* OVERLAYS: CHECKOUT SHEET & RECEIPT SCREEN */}
            {renderCheckoutSheet()}
            {renderReceiptOverlay()}
          </>
        )}
      </div>
    </div>
  );
}