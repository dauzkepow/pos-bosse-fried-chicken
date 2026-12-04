/**
 * Halaman Manajemen Akun User (CRUD Owner & Kasir) (`src/features/auth/UserManagementPage.tsx`).
 *
 * Sumber kebenaran: `1-prd.md` Bab 2.1 FR-01, Bab 6.1, & `2-ui-ux-spec.md` Screen 10.
 *
 * MENGAPA KODE DITULIS SEPERTI INI?
 * 1. Pengelolaan akun user melibatkan pembuatan kredensial login Supabase Auth,
 *    sehingga hanya dapat dieksekusi oleh Owner saat perangkat dalam kondisi online.
 * 2. Owner dilindungi dari kesalahan menonaktifkan atau menurunkan role akunnya
 *    sendiri (`u.id === currentUser?.user_id`) agar toko tidak kehilangan satu-satunya
 *    akun admin yang aktif.
 */
import { useCallback, useEffect, useState, type FC, type FormEvent } from 'react';
import {
  ArrowLeft,
  Edit3,
  KeyRound,
  RefreshCw,
  UserPlus,
  WifiOff,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge, Button, Card, Input } from '@/components/atoms';
import type { UserRole } from '@/db/types';
import {
  createUserAccount,
  fetchAllUsers,
  resetUserPinCloud,
  updateUserProfile,
  type UserProfileRow,
} from '@/features/auth/authService';
import { isSupabaseConfigured } from '@/services/supabase/client';
import { useAuthStore } from '@/stores/useAuthStore';
import { useNetworkStore } from '@/stores/useNetworkStore';

export const UserManagementPage: FC = () => {
  const navigate = useNavigate();
  const currentUser = useAuthStore((s) => s.user);
  const networkStatus = useNetworkStore((s) => s.status);

  const [users, setUsers] = useState<UserProfileRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // State form tambah user baru
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('kasir');
  const [creating, setCreating] = useState(false);

  // State edit inline user yang dipilih
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('kasir');
  const [savingEdit, setSavingEdit] = useState(false);

  const isOffline = networkStatus === 'offline';
  const supabaseReady = isSupabaseConfigured();

  const loadUsers = useCallback(async () => {
    if (!supabaseReady) {
      setLoadError('Supabase belum dikonfigurasi pada .env.local.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError(null);
    try {
      const rows = await fetchAllUsers();
      setUsers(rows);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal mengambil data pengguna.';
      setLoadError(msg);
    } finally {
      setLoading(false);
    }
  }, [supabaseReady]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleToggleActive = async (target: UserProfileRow) => {
    if (target.id === currentUser?.user_id) {
      toast.warning('Anda tidak dapat menonaktifkan akun yang sedang dipakai.');
      return;
    }

    try {
      const updated = await updateUserProfile(target.id, {
        is_active: !target.is_active,
      });
      setUsers((prev) =>
        prev.map((u) => (u.id === updated.id ? updated : u))
      );
      toast.success(
        `${updated.full_name} sekarang ${updated.is_active ? 'Aktif' : 'Nonaktif'}.`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal mengubah status akun.'
      );
    }
  };

  const handleStartEdit = (target: UserProfileRow) => {
    setEditingUserId(target.id);
    setEditName(target.full_name);
    setEditRole(target.role);
  };

  const handleSaveEdit = async (target: UserProfileRow) => {
    if (!editName.trim()) {
      toast.error('Nama lengkap tidak boleh kosong.');
      return;
    }
    if (target.id === currentUser?.user_id && editRole !== 'owner') {
      toast.warning('Anda tidak dapat menurunkan role akun Anda sendiri.');
      return;
    }

    setSavingEdit(true);
    try {
      const updated = await updateUserProfile(target.id, {
        full_name: editName.trim(),
        role: editRole,
      });
      setUsers((prev) =>
        prev.map((u) => (u.id === updated.id ? updated : u))
      );
      setEditingUserId(null);
      toast.success(`Profil ${updated.full_name} diperbarui.`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal menyimpan perubahan user.'
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const handleResetPin = async (target: UserProfileRow) => {
    try {
      const updated = await resetUserPinCloud(target.id);
      setUsers((prev) =>
        prev.map((u) => (u.id === updated.id ? updated : u))
      );
      toast.info(
        `Status PIN ${updated.full_name} di-reset. User akan diminta buat PIN baru saat login online berikutnya.`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal mereset PIN pengguna.'
      );
    }
  };

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    if (isOffline) {
      toast.error('Pembuatan akun user membutuhkan koneksi internet aktif.');
      return;
    }

    setCreating(true);
    try {
      const created = await createUserAccount({
        fullName,
        username,
        email,
        password,
        role,
      });
      setUsers((prev) => [...prev, created]);
      setFullName('');
      setUsername('');
      setEmail('');
      setPassword('');
      setRole('kasir');
      toast.success(`Akun ${created.full_name} (${created.role}) berhasil dibuat!`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Gagal membuat akun pengguna baru.'
      );
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-3 pb-6">
      {/* Header Halaman */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/kelola')}
            aria-label="Kembali ke menu Kelola"
            className="w-11 h-11 rounded-lg bg-bg-surface border border-border-base flex items-center justify-center text-text-primary cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-[16px] font-extrabold text-text-primary leading-tight">
              Kelola Akun User (RBAC)
            </h1>
            <p className="text-[11.5px] text-text-secondary">
              Khusus Owner • Dilindungi RLS PostgreSQL
            </p>
          </div>
        </div>

        <Button
          size="icon"
          variant="outline"
          onClick={() => void loadUsers()}
          aria-label="Muat ulang daftar user"
          disabled={loading}
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </Button>
      </div>

      {isOffline && (
        <div className="rounded-xl bg-warning-bg border border-bfc-gold p-3 text-warning-fg flex items-start gap-2">
          <WifiOff className="w-4 h-4 shrink-0 mt-0.5" />
          <p className="text-[12px] font-semibold leading-snug">
            Anda sedang offline. Penambahan, pengeditan, dan nonaktifkan akun
            membutuhkan koneksi internet ke Supabase.
          </p>
        </div>
      )}

      {/* Daftar User Terdaftar */}
      <Card className="p-0 overflow-hidden divide-y divide-bg-subtle">
        {loading ? (
          <div className="p-4 text-center text-[13px] text-text-secondary font-medium">
            Memuat daftar akun user...
          </div>
        ) : loadError ? (
          <div className="p-4 text-[12.5px] text-danger-fg font-semibold space-y-2">
            <p>{loadError}</p>
            <Button size="sm" variant="outline" onClick={() => void loadUsers()}>
              Coba Lagi
            </Button>
          </div>
        ) : users.length === 0 ? (
          <div className="p-4 text-center text-[13px] text-text-muted">
            Belum ada akun terdaftar di tabel users_profile.
          </div>
        ) : (
          users.map((u) => {
            const isSelf = u.id === currentUser?.user_id;
            const isEditing = editingUserId === u.id;

            return (
              <div key={u.id} className="p-3.5 space-y-2.5">
                {isEditing ? (
                  <div className="space-y-2.5">
                    <Input
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder="Nama lengkap"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      {(['kasir', 'owner'] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setEditRole(r)}
                          className={`min-h-[44px] rounded-lg text-[12px] font-bold uppercase border cursor-pointer ${
                            editRole === r
                              ? 'bg-bfc-navy text-white border-bfc-navy'
                              : 'bg-bg-canvas text-text-secondary border-border-base'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="navy"
                        className="flex-1"
                        disabled={savingEdit}
                        onClick={() => void handleSaveEdit(u)}
                      >
                        {savingEdit ? 'Menyimpan...' : 'Simpan'}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setEditingUserId(null)}
                      >
                        Batal
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-[14px] font-extrabold text-text-primary truncate">
                            {u.full_name}
                          </p>
                          <Badge variant={u.role === 'owner' ? 'navy' : 'redSoft'}>
                            {u.role.toUpperCase()}
                          </Badge>
                          {isSelf && <Badge variant="info">Anda</Badge>}
                        </div>
                        <p className="text-[11.5px] text-text-muted font-mono mt-0.5">
                          @{u.username} •{' '}
                          {u.pin_hash ? 'PIN Offline Terdaftar' : 'Belum Set PIN'}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={isSelf || isOffline}
                        onClick={() => void handleToggleActive(u)}
                        className={`min-h-[36px] px-3 rounded-lg text-[11.5px] font-bold border cursor-pointer disabled:opacity-50 ${
                          u.is_active
                            ? 'bg-success-bg text-success-fg border-success-fg/30'
                            : 'bg-bg-subtle text-text-muted border-border-base'
                        }`}
                      >
                        {u.is_active ? 'Aktif' : 'Nonaktif'}
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isOffline}
                        onClick={() => handleStartEdit(u)}
                        className="min-h-[36px] px-2.5 rounded-lg bg-bg-canvas border border-border-base text-[11.5px] font-bold text-text-secondary inline-flex items-center gap-1 hover:text-text-primary disabled:opacity-50 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit Profil</span>
                      </button>
                      {u.pin_hash && (
                        <button
                          type="button"
                          disabled={isOffline}
                          onClick={() => void handleResetPin(u)}
                          className="min-h-[36px] px-2.5 rounded-lg bg-bg-canvas border border-border-base text-[11.5px] font-bold text-text-secondary inline-flex items-center gap-1 hover:text-text-primary disabled:opacity-50 cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>Reset Status PIN</span>
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })
        )}
      </Card>

      {/* Form Tambah Akun User Baru */}
      <Card>
        <form onSubmit={handleCreateUser} className="space-y-3">
          <div className="flex items-center gap-1.5">
            <UserPlus className="w-4 h-4 text-bfc-red" />
            <h2 className="text-[14px] font-extrabold text-text-primary">
              Tambah Akun User Baru
            </h2>
          </div>

          <Input
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Nama lengkap (misal: Rina)"
          />

          <Input
            required
            value={username}
            onChange={(e) =>
              setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))
            }
            placeholder="Username tanpa spasi (misal: rina_kasir)"
            className="font-mono"
          />

          <Input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email login (misal: rina@bfc.id)"
          />

          <Input
            required
            type="password"
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password awal (minimal 6 karakter)"
          />

          <div className="grid grid-cols-2 gap-2">
            {(['kasir', 'owner'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRole(r)}
                className={`min-h-[44px] rounded-lg text-[12.5px] font-bold uppercase border cursor-pointer ${
                  role === r
                    ? 'bg-bfc-navy text-white border-bfc-navy'
                    : 'bg-bg-canvas text-text-secondary border-border-base'
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          <Button
            type="submit"
            variant="primary"
            className="w-full"
            disabled={creating || isOffline || !supabaseReady}
          >
            <UserPlus className="w-4 h-4" />
            <span>{creating ? 'Mendaftarkan Akun...' : '+ Tambah Akun User'}</span>
          </Button>
        </form>
      </Card>
    </div>
  );
};
