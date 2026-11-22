import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  BookOpen,
  LayoutDashboard,
  Loader2,
  RefreshCw,
  Save,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  ActivityLogEntry,
  ActivityLogType,
  AdminRecordItem,
  AdminUserSummary,
  AppUser,
  ConfirmOptions,
  SuperAdminClassDetail,
  SuperAdminClassSummary,
  SystemConfig,
} from '../types/kelasku';
import {
  deleteUserClassCascade,
  saClearAllActivityLogs,
  saFetchActivityLogs,
  saFetchAdminList,
  saFetchAllClasses,
  saFetchAllUsers,
  saFetchClassDetail,
  saSetUserRole,
  saveSystemConfig,
  writeActivityLog,
} from '../services/firestoreService';
import { calcAvg, scoreColor, todayStr } from '../utils/kelaskuLogic';

interface SuperAdminModalProps {
  open: boolean;
  currentUser: AppUser;
  systemConfig: SystemConfig;
  demoUsers?: AdminUserSummary[];
  demoClasses?: SuperAdminClassSummary[];
  demoLogs?: ActivityLogEntry[];
  demoClassDetail?: SuperAdminClassDetail;
  onClose: () => void;
  onSystemConfigUpdated: (cfg: SystemConfig) => void;
  onRequestConfirm: (opts: ConfirmOptions) => Promise<boolean>;
  onShowToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  t: (key: string) => string;
}

type SaTab = 'dashboard' | 'users' | 'classes' | 'logs' | 'settings';

export function SuperAdminModal({
  open,
  currentUser,
  systemConfig,
  demoUsers,
  demoClasses,
  demoLogs,
  demoClassDetail,
  onClose,
  onSystemConfigUpdated,
  onRequestConfirm,
  onShowToast,
  t,
}: SuperAdminModalProps) {
  const [tab, setTab] = useState<SaTab>('dashboard');
  const [loading, setLoading] = useState(false);

  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [classes, setClasses] = useState<SuperAdminClassSummary[]>([]);
  const [logs, setLogs] = useState<ActivityLogEntry[]>([]);
  const [admins, setAdmins] = useState<AdminRecordItem[]>([]);

  // Filters
  const [userSearch, setUserSearch] = useState('');
  const [classSearch, setClassSearch] = useState('');
  const [classOwnerFilter, setClassOwnerFilter] = useState<string | null>(null);
  const [logTypeFilter, setLogTypeFilter] = useState<string>('all');
  const [logFrom, setLogFrom] = useState('');
  const [logTo, setLogTo] = useState('');

  // Class detail inspector
  const [detailLoading, setDetailLoading] = useState(false);
  const [classDetail, setClassDetail] = useState<SuperAdminClassDetail | null>(null);
  const [detailSubTab, setDetailSubTab] = useState<'absensi' | 'nilai' | 'siswa'>('absensi');

  // System settings form
  const [cfgMaintenance, setCfgMaintenance] = useState(systemConfig.maintenanceMode);
  const [cfgMaxClasses, setCfgMaxClasses] = useState(systemConfig.maxClassesPerUser);
  const [cfgMaxStudents, setCfgMaxStudents] = useState(systemConfig.maxStudentsPerClass);
  const [savingCfg, setSavingCfg] = useState(false);

  useEffect(() => {
    setCfgMaintenance(systemConfig.maintenanceMode);
    setCfgMaxClasses(systemConfig.maxClassesPerUser);
    setCfgMaxStudents(systemConfig.maxStudentsPerClass);
  }, [systemConfig]);

  const loadAll = async () => {
    setLoading(true);
    try {
      if (currentUser.isDemo) {
        const u = demoUsers || [];
        setUsers(u);
        setClasses(demoClasses || []);
        setLogs(demoLogs || []);
        setAdmins(
          u
            .filter((x) => x.role === 'superadmin')
            .map((x) => ({
              uid: x.uid,
              displayName: x.displayName,
              email: x.email,
              role: 'superadmin',
            }))
        );
        return;
      }

      const [fetchedUsers, fetchedLogs, fetchedAdmins] = await Promise.all([
        saFetchAllUsers(),
        saFetchActivityLogs(300),
        saFetchAdminList(),
      ]);
      const fetchedClasses = await saFetchAllClasses(fetchedUsers);
      setUsers(fetchedUsers);
      setClasses(fetchedClasses);
      setLogs(fetchedLogs);
      setAdmins(fetchedAdmins);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal memuat data Superadmin.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      setClassDetail(null);
      setClassOwnerFilter(null);
      void loadAll();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const today = todayStr();
  const totalStudents = users.reduce((acc, u) => acc + u.studentCount, 0);
  const activeTodayUids = new Set<string>();
  users.forEach((u) => {
    if (u.lastLoginAt && todayStr(u.lastLoginAt) === today) activeTodayUids.add(u.uid);
  });
  logs.forEach((l) => {
    if (l.ts && todayStr(l.ts) === today) activeTodayUids.add(l.uid);
  });

  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return u.displayName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
  });

  const filteredClasses = classes.filter((c) => {
    if (classOwnerFilter && c.uid !== classOwnerFilter) return false;
    const q = classSearch.trim().toLowerCase();
    if (!q) return true;
    return c.name.toLowerCase().includes(q) || c.userName.toLowerCase().includes(q);
  });

  const filteredLogs = logs.filter((l) => {
    if (logTypeFilter !== 'all' && l.type !== logTypeFilter) return false;
    if (l.ts) {
      const ds = todayStr(l.ts);
      if (logFrom && ds < logFrom) return false;
      if (logTo && ds > logTo) return false;
    }
    return true;
  });

  const handleToggleRole = async (target: AdminUserSummary) => {
    if (target.uid === currentUser.uid) {
      onShowToast('Tidak bisa menurunkan role akun sendiri.', 'warning');
      return;
    }
    const nextRole = target.role === 'superadmin' ? 'user' : 'superadmin';
    const ok = await onRequestConfirm({
      title: 'Ubah Role Pengguna',
      message: `Ubah role ${target.displayName} (${target.email}) menjadi ${nextRole.toUpperCase()}?`,
      confirmLabel: 'Ubah Role',
      danger: nextRole === 'user',
    });
    if (!ok) return;

    try {
      if (!currentUser.isDemo) {
        await saSetUserRole(target, nextRole);
        await writeActivityLog(currentUser, 'admin', {
          action: 'role_change',
          targetEmail: target.email,
          newRole: nextRole,
        });
      }
      setUsers((prev) => prev.map((u) => (u.uid === target.uid ? { ...u, role: nextRole } : u)));
      setAdmins((prev) =>
        nextRole === 'superadmin'
          ? [...prev.filter((a) => a.uid !== target.uid), { uid: target.uid, displayName: target.displayName, email: target.email, role: 'superadmin' }]
          : prev.filter((a) => a.uid !== target.uid)
      );
      onShowToast(`Role ${target.displayName} diubah ke ${nextRole}.`, 'success');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal mengubah role.', 'error');
    }
  };

  const handleOpenClassDetail = async (cls: SuperAdminClassSummary) => {
    setDetailSubTab('absensi');
    setDetailLoading(true);
    try {
      if (currentUser.isDemo && demoClassDetail) {
        setClassDetail({
          ...demoClassDetail,
          uid: cls.uid,
          classId: cls.classId,
          className: cls.name,
          userName: cls.userName,
        });
        return;
      }
      const detail = await saFetchClassDetail(cls.uid, cls.classId, cls.userName);
      setClassDetail(detail);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal memuat detail kelas.', 'error');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleDeleteClass = async (cls: SuperAdminClassSummary) => {
    const ok = await onRequestConfirm({
      title: 'Hapus Kelas (Superadmin)',
      message: `Hapus permanen kelas "${cls.name}" milik ${cls.userName} beserta seluruh data absensi & nilainya?`,
      confirmLabel: 'Hapus Permanen',
      danger: true,
    });
    if (!ok) return;

    try {
      if (!currentUser.isDemo) {
        await deleteUserClassCascade(cls.uid, cls.classId);
        await writeActivityLog(currentUser, 'admin', {
          action: 'sa_delete_class',
          className: cls.name,
          owner: cls.userName,
        });
      }
      setClasses((prev) => prev.filter((c) => !(c.uid === cls.uid && c.classId === cls.classId)));
      if (classDetail && classDetail.classId === cls.classId) setClassDetail(null);
      onShowToast(`Kelas "${cls.name}" dihapus permanen.`, 'success');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal menghapus kelas.', 'error');
    }
  };

  const handleClearLogs = async () => {
    const ok = await onRequestConfirm({
      title: 'Hapus Semua Log Aktivitas',
      message: t('sa_log_clear_confirm'),
      confirmLabel: 'Hapus Semua',
      danger: true,
    });
    if (!ok) return;

    try {
      if (!currentUser.isDemo) {
        await saClearAllActivityLogs();
      }
      setLogs([]);
      onShowToast(t('sa_log_cleared'), 'success');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal menghapus log.', 'error');
    }
  };

  const handleSaveSystemSettings = async () => {
    setSavingCfg(true);
    const nextCfg: SystemConfig = {
      maintenanceMode: cfgMaintenance,
      maxClassesPerUser: Math.max(1, Math.min(50, Math.round(cfgMaxClasses) || 10)),
      maxStudentsPerClass: Math.max(1, Math.min(200, Math.round(cfgMaxStudents) || 50)),
      updatedAt: new Date(),
      updatedBy: currentUser.uid,
    };
    try {
      if (!currentUser.isDemo) {
        await saveSystemConfig(nextCfg, currentUser.uid);
        await writeActivityLog(currentUser, 'admin', {
          action: 'update_system_config',
          maintenanceMode: nextCfg.maintenanceMode,
          maxClasses: nextCfg.maxClassesPerUser,
          maxStudents: nextCfg.maxStudentsPerClass,
        });
      }
      onSystemConfigUpdated(nextCfg);
      onShowToast('Pengaturan sistem berhasil disimpan ke Firestore.', 'success');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan sistem.', 'error');
    } finally {
      setSavingCfg(false);
    }
  };

  const formatLogType = (type: ActivityLogType) => t(`sa_log_type_${type}`) || type;

  return (
    <div
      className="fixed inset-0 z-[540] bg-black/60 backdrop-blur-xs flex items-center justify-center p-2.5 md:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sa-panel-heading"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[1120px] h-[90vh] flex flex-col rounded-2xl bg-[var(--bg-card)] border border-[var(--border-primary)] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-primary)]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-[#d97706]">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 id="sa-panel-heading" className="font-display text-xl font-bold text-[var(--text-primary)] leading-tight">
                Panel Superadmin
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Kontrol penuh pengguna, kelas, log aktivitas, dan kuota sistem
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadAll()}
              aria-label="Muat ulang data Superadmin"
              className="p-2 rounded-xl border border-[var(--border-primary)] text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('btn_close')}
              className="p-2 rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-secondary)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex overflow-x-auto gap-1 px-5 pt-2 border-b border-[var(--border-primary)] bg-[var(--bg-secondary)] shrink-0" role="tablist">
          {[
            { id: 'dashboard' as const, label: 'Dashboard', icon: LayoutDashboard },
            { id: 'users' as const, label: `Users (${users.length})`, icon: Users },
            { id: 'classes' as const, label: `Semua Kelas (${classes.length})`, icon: BookOpen },
            { id: 'logs' as const, label: `Log Aktivitas`, icon: Activity },
            { id: 'settings' as const, label: 'Pengaturan Sistem', icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => {
                  setTab(item.id);
                  setClassDetail(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-t-xl border-b-2 whitespace-nowrap cursor-pointer transition-colors ${
                  tab === item.id
                    ? 'border-[var(--accent-primary)] text-[var(--accent-primary)] bg-[var(--bg-card)]'
                    : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Main Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="flex items-center justify-center py-16 gap-2 text-sm text-[var(--text-muted)]">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Memuat data Superadmin...</span>
            </div>
          ) : (
            <>
              {/* TAB 1: DASHBOARD */}
              {tab === 'dashboard' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-primary)] p-4">
                      <div className="text-xs text-[var(--text-muted)]">Total Pengguna</div>
                      <div className="font-display text-3xl font-bold text-[var(--text-primary)] tabular-nums mt-1">
                        {users.length}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-primary)] p-4">
                      <div className="text-xs text-[var(--text-muted)]">Total Kelas</div>
                      <div className="font-display text-3xl font-bold text-[var(--accent-primary)] tabular-nums mt-1">
                        {classes.length}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-primary)] p-4">
                      <div className="text-xs text-[var(--text-muted)]">Total Siswa</div>
                      <div className="font-display text-3xl font-bold text-[#16a34a] tabular-nums mt-1">
                        {totalStudents}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-primary)] p-4">
                      <div className="text-xs text-[var(--text-muted)]">Aktif Hari Ini</div>
                      <div className="font-display text-3xl font-bold text-[#d97706] tabular-nums mt-1">
                        {activeTodayUids.size}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[var(--border-primary)] overflow-hidden">
                    <div className="px-4 py-3 bg-[var(--bg-secondary)] border-b border-[var(--border-primary)] flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                        Aktivitas Terbaru
                      </h3>
                      <button
                        type="button"
                        onClick={() => setTab('logs')}
                        className="text-xs font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
                      >
                        Lihat semua
                      </button>
                    </div>
                    {logs.length === 0 ? (
                      <p className="text-xs text-[var(--text-muted)] p-5 text-center">{t('sa_log_empty')}</p>
                    ) : (
                      <ul className="divide-y divide-[var(--border-primary)]">
                        {logs.slice(0, 8).map((log) => (
                          <li key={log.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                            <div className="min-w-0">
                              <span className="font-semibold text-[var(--text-primary)]">{log.displayName || log.email}</span>
                              <span className="mx-1.5 text-[var(--text-muted)]">·</span>
                              <span className="text-[var(--accent-primary)] font-medium">{formatLogType(log.type)}</span>
                              {Object.keys(log.detail).length > 0 && (
                                <span className="ml-1.5 text-[var(--text-muted)]">
                                  ({Object.entries(log.detail).map(([k, v]) => `${k}: ${v}`).join(', ')})
                                </span>
                              )}
                            </div>
                            <span className="font-mono-num text-[var(--text-muted)] shrink-0">
                              {log.ts ? log.ts.toLocaleString('id-ID') : '–'}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: USERS */}
              {tab === 'users' && (
                <div className="space-y-3.5">
                  <div className="relative max-w-sm">
                    <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Cari pengguna (nama / email)..."
                      aria-label="Cari pengguna"
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] text-sm text-[var(--text-primary)]"
                    />
                  </div>

                  <div className="overflow-x-auto border border-[var(--border-primary)] rounded-xl">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="bg-[var(--bg-secondary)] border-b border-[var(--border-primary)]">
                          <th className="text-left px-3.5 py-2.5 font-semibold text-[var(--text-primary)]">Pengguna</th>
                          <th className="px-3 py-2.5 text-center font-semibold text-[var(--text-secondary)]">Role</th>
                          <th className="px-3 py-2.5 text-center font-semibold text-[var(--text-secondary)]">Kelas</th>
                          <th className="px-3 py-2.5 text-center font-semibold text-[var(--text-secondary)]">Siswa</th>
                          <th className="px-3 py-2.5 text-left font-semibold text-[var(--text-secondary)]">Login Terakhir</th>
                          <th className="px-3.5 py-2.5 text-right font-semibold text-[var(--text-secondary)]">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-primary)]">
                        {filteredUsers.map((u) => (
                          <tr key={u.uid} className="hover:bg-[var(--bg-secondary)]/40">
                            <td className="px-3.5 py-2.5">
                              <div className="font-semibold text-[var(--text-primary)]">{u.displayName}</div>
                              <div className="text-[11px] text-[var(--text-muted)]">{u.email}</div>
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold ${
                                  u.role === 'superadmin'
                                    ? 'bg-amber-500/15 text-[#d97706]'
                                    : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)]'
                                }`}
                              >
                                {u.role === 'superadmin' && <Shield className="w-3 h-3" />}
                                {u.role}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-center font-mono-num">{u.classCount}</td>
                            <td className="px-3 py-2.5 text-center font-mono-num">{u.studentCount}</td>
                            <td className="px-3 py-2.5 font-mono-num text-[var(--text-muted)]">
                              {u.lastLoginAt ? u.lastLoginAt.toLocaleDateString('id-ID') : '–'}
                            </td>
                            <td className="px-3.5 py-2.5 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setClassOwnerFilter(u.uid);
                                    setTab('classes');
                                  }}
                                  className="px-2.5 py-1 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] text-[var(--text-primary)] font-medium cursor-pointer"
                                >
                                  Kelas
                                </button>
                                <button
                                  type="button"
                                  disabled={u.uid === currentUser.uid}
                                  onClick={() => void handleToggleRole(u)}
                                  className="px-2.5 py-1 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] disabled:opacity-40 text-[var(--accent-primary)] font-medium cursor-pointer"
                                >
                                  {u.role === 'superadmin' ? 'Turunkan' : 'Jadikan Admin'}
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 3: ALL CLASSES & INSPECTOR */}
              {tab === 'classes' && (
                <div className="space-y-4">
                  {classDetail ? (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setClassDetail(null)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          <span>Kembali ke Daftar Kelas</span>
                        </button>
                        <div className="text-xs text-[var(--text-muted)]">
                          <span className="font-semibold text-[var(--text-primary)]">{classDetail.className}</span>
                          {' · '}
                          {classDetail.userName} ({classDetail.rows}x{classDetail.cols}, {classDetail.students.length} siswa)
                        </div>
                      </div>

                      <div className="flex gap-1 border-b border-[var(--border-primary)]">
                        {[
                          { id: 'absensi' as const, label: `Rekap Absensi (${classDetail.attendanceDocs.length})` },
                          { id: 'nilai' as const, label: `Rekap Nilai (${classDetail.nilaiDocs.length})` },
                          { id: 'siswa' as const, label: `Daftar Siswa (${classDetail.students.length})` },
                        ].map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => setDetailSubTab(st.id)}
                            className={`px-3 py-2 text-xs font-semibold border-b-2 cursor-pointer ${
                              detailSubTab === st.id
                                ? 'border-[var(--accent-primary)] text-[var(--accent-primary)]'
                                : 'border-transparent text-[var(--text-secondary)]'
                            }`}
                          >
                            {st.label}
                          </button>
                        ))}
                      </div>

                      {detailSubTab === 'absensi' && (
                        classDetail.attendanceDocs.length === 0 ? (
                          <p className="text-xs text-[var(--text-muted)] py-6 text-center">Belum ada absensi.</p>
                        ) : (
                          <div className="overflow-x-auto border border-[var(--border-primary)] rounded-xl">
                            <table className="w-full text-xs border-collapse">
                              <thead>
                                <tr className="bg-[var(--bg-secondary)] border-b border-[var(--border-primary)]">
                                  <th className="text-left px-3 py-2">Nama</th>
                                  {classDetail.attendanceDocs.map((d) => (
                                    <th key={d.date} className="px-2 py-2 font-mono-num text-center">{d.date.slice(5)}</th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[var(--border-primary)]">
                                {classDetail.students.map((s) => (
                                  <tr key={s.id}>
                                    <td className="px-3 py-2 font-medium">{s.name}</td>
                                    {classDetail.attendanceDocs.map((d) => (
                                      <td key={d.date} className="px-2 py-2 text-center font-mono-num">
                                        {d.records[s.id] || '–'}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )
                      )}

                      {detailSubTab === 'nilai' && (
                        classDetail.nilaiDocs.length === 0 ? (
                          <p className="text-xs text-[var(--text-muted)] py-6 text-center">Belum ada nilai.</p>
                        ) : (
                          <div className="overflow-x-auto border border-[var(--border-primary)] rounded-xl">
                            <table className="w-full text-xs border-collapse">
                              <thead>
                                <tr className="bg-[var(--bg-secondary)] border-b border-[var(--border-primary)]">
                                  <th className="text-left px-3 py-2">Nama</th>
                                  <th className="px-3 py-2 text-center">Rata-rata</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[var(--border-primary)]">
                                {classDetail.students.map((s) => {
                                  const avg = calcAvg(
                                    classDetail.nilaiDocs.map((d) => d.scores[s.id]),
                                    false
                                  );
                                  return (
                                    <tr key={s.id}>
                                      <td className="px-3 py-2 font-medium">{s.name}</td>
                                      <td
                                        className="px-3 py-2 text-center font-mono-num font-bold"
                                        style={{ color: scoreColor(avg ? Number(avg) : null) }}
                                      >
                                        {avg ?? '–'}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )
                      )}

                      {detailSubTab === 'siswa' && (
                        <ul className="divide-y divide-[var(--border-primary)] border border-[var(--border-primary)] rounded-xl">
                          {classDetail.students.map((s, i) => (
                            <li key={s.id} className="px-3.5 py-2 flex items-center justify-between text-xs">
                              <span>
                                <span className="font-mono-num text-[var(--text-muted)] mr-2">{i + 1}.</span>
                                <span className="font-medium text-[var(--text-primary)]">{s.name}</span>
                              </span>
                              <span className="text-[var(--text-muted)]">
                                {s.gender === 'female' ? 'Perempuan' : 'Laki-laki'} · {s.status}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="relative flex-1 min-w-[200px] max-w-sm">
                          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={classSearch}
                            onChange={(e) => setClassSearch(e.target.value)}
                            placeholder="Cari nama kelas atau pemilik..."
                            aria-label="Cari kelas"
                            className="w-full pl-9 pr-3 py-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] text-sm text-[var(--text-primary)]"
                          />
                        </div>
                        {classOwnerFilter && (
                          <button
                            type="button"
                            onClick={() => setClassOwnerFilter(null)}
                            className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-primary)] text-xs font-medium text-[var(--accent-primary)] cursor-pointer"
                          >
                            Hapus filter pemilik ×
                          </button>
                        )}
                      </div>

                      {detailLoading ? (
                        <div className="flex items-center justify-center py-10 gap-2 text-xs text-[var(--text-muted)]">
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Memuat detail kelas...</span>
                        </div>
                      ) : (
                        <div className="overflow-x-auto border border-[var(--border-primary)] rounded-xl">
                          <table className="w-full text-xs border-collapse">
                            <thead>
                              <tr className="bg-[var(--bg-secondary)] border-b border-[var(--border-primary)]">
                                <th className="text-left px-3.5 py-2.5">Nama Kelas</th>
                                <th className="text-left px-3 py-2.5">Pemilik</th>
                                <th className="px-3 py-2.5 text-center">Siswa</th>
                                <th className="px-3 py-2.5 text-left">Diperbarui</th>
                                <th className="px-3.5 py-2.5 text-right">Aksi</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--border-primary)]">
                              {filteredClasses.map((cls) => (
                                <tr key={`${cls.uid}-${cls.classId}`} className="hover:bg-[var(--bg-secondary)]/40">
                                  <td className="px-3.5 py-2.5 font-semibold text-[var(--text-primary)]">{cls.name}</td>
                                  <td className="px-3 py-2.5 text-[var(--text-secondary)]">{cls.userName}</td>
                                  <td className="px-3 py-2.5 text-center font-mono-num">{cls.studentCount}</td>
                                  <td className="px-3 py-2.5 font-mono-num text-[var(--text-muted)]">
                                    {cls.updatedAt ? cls.updatedAt.toLocaleDateString('id-ID') : '–'}
                                  </td>
                                  <td className="px-3.5 py-2.5 text-right">
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => void handleOpenClassDetail(cls)}
                                        className="px-2.5 py-1 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] text-[var(--text-primary)] font-medium cursor-pointer"
                                      >
                                        Detail
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => void handleDeleteClass(cls)}
                                        aria-label={`Hapus kelas ${cls.name}`}
                                        className="p-1.5 rounded-lg border border-red-500/30 bg-red-500/10 text-[#dc2626] cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* TAB 4: ACTIVITY LOGS */}
              {tab === 'logs' && (
                <div className="space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label="Filter tipe log"
                        value={logTypeFilter}
                        onChange={(e) => setLogTypeFilter(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-input)] text-xs text-[var(--text-primary)]"
                      >
                        <option value="all">Semua Tipe</option>
                        <option value="login">Login</option>
                        <option value="logout">Logout</option>
                        <option value="class_create">Buat Kelas</option>
                        <option value="class_delete">Hapus Kelas</option>
                        <option value="attendance">Absensi</option>
                        <option value="shuffle">Acak Kursi</option>
                        <option value="student_add">Tambah Siswa</option>
                        <option value="student_delete">Hapus Siswa</option>
                        <option value="admin">Aksi Admin</option>
                      </select>
                      <input
                        type="date"
                        aria-label="Log dari tanggal"
                        value={logFrom}
                        onChange={(e) => setLogFrom(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-input)] text-xs font-mono-num"
                      />
                      <input
                        type="date"
                        aria-label="Log sampai tanggal"
                        value={logTo}
                        onChange={(e) => setLogTo(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-input)] text-xs font-mono-num"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleClearLogs()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-500/30 bg-red-500/10 text-xs font-semibold text-[#dc2626] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus Semua Log</span>
                    </button>
                  </div>

                  {filteredLogs.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] text-center py-8">{t('sa_log_empty')}</p>
                  ) : (
                    <ul className="divide-y divide-[var(--border-primary)] border border-[var(--border-primary)] rounded-xl">
                      {filteredLogs.map((log) => (
                        <li key={log.id} className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div>
                            <span className="font-semibold text-[var(--text-primary)]">{log.displayName || log.email}</span>
                            <span className="mx-1.5 text-[var(--text-muted)]">·</span>
                            <span className="font-semibold text-[var(--accent-primary)]">{formatLogType(log.type)}</span>
                            {Object.keys(log.detail).length > 0 && (
                              <span className="ml-1.5 text-[var(--text-muted)]">
                                {Object.entries(log.detail).map(([k, v]) => `${k}=${v}`).join(' · ')}
                              </span>
                            )}
                          </div>
                          <span className="font-mono-num text-[var(--text-muted)]">
                            {log.ts ? log.ts.toLocaleString('id-ID') : '–'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {/* TAB 5: SYSTEM SETTINGS */}
              {tab === 'settings' && (
                <div className="space-y-5 max-w-xl">
                  <div className="rounded-xl border border-[var(--border-primary)] p-4 space-y-4">
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      Konfigurasi Sistem (Tersimpan di Firestore /system/config)
                    </h3>

                    <label className="flex items-center justify-between gap-4 cursor-pointer">
                      <div>
                        <div className="text-sm font-semibold text-[var(--text-primary)]">Mode Maintenance</div>
                        <div className="text-xs text-[var(--text-muted)]">
                          Blokir akses sementara untuk pengguna biasa (Superadmin tetap bisa masuk).
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={cfgMaintenance}
                        onChange={(e) => setCfgMaintenance(e.target.checked)}
                        className="w-5 h-5 accent-[var(--accent-primary)]"
                      />
                    </label>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--border-primary)]">
                      <div>
                        <label htmlFor="cfg-max-classes" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                          Maks. Kelas per User (1–50)
                        </label>
                        <input
                          id="cfg-max-classes"
                          type="number"
                          min={1}
                          max={50}
                          value={cfgMaxClasses}
                          onChange={(e) => setCfgMaxClasses(Number(e.target.value))}
                          className="w-full px-3 py-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] text-sm font-mono-num"
                        />
                      </div>
                      <div>
                        <label htmlFor="cfg-max-students" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                          Maks. Siswa per Kelas (1–200)
                        </label>
                        <input
                          id="cfg-max-students"
                          type="number"
                          min={1}
                          max={200}
                          value={cfgMaxStudents}
                          onChange={(e) => setCfgMaxStudents(Number(e.target.value))}
                          className="w-full px-3 py-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] text-sm font-mono-num"
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={savingCfg}
                      onClick={() => void handleSaveSystemSettings()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                    >
                      {savingCfg ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                      <span>Simpan Pengaturan Sistem</span>
                    </button>
                  </div>

                  <div className="rounded-xl border border-[var(--border-primary)] p-4 space-y-2.5">
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">Daftar Superadmin Aktif</h3>
                    {admins.length === 0 ? (
                      <p className="text-xs text-[var(--text-muted)]">Belum ada catatan admin di koleksi /admins.</p>
                    ) : (
                      <ul className="divide-y divide-[var(--border-primary)]">
                        {admins.map((a) => (
                          <li key={a.uid} className="py-2 flex items-center justify-between text-xs">
                            <div>
                              <span className="font-semibold text-[var(--text-primary)]">{a.displayName}</span>
                              <span className="ml-2 text-[var(--text-muted)]">{a.email}</span>
                            </div>
                            <span className="text-[#d97706] font-semibold">superadmin</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
