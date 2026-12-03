import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, sendEmailVerification, signOut } from 'firebase/auth';
import { AlertTriangle, Loader2, LogOut, MailCheck, ShieldAlert } from 'lucide-react';
import {
  auth,
  ISOLATED_STORAGE_PREFIX,
  testFirestoreConnection,
} from './config/firebase';
import { translate } from './data/kelaskuData';
import { normalizeTrainingKey } from './services/aiService';
import {
  checkAndSetSuperAdmin,
  createUserClass,
  DEFAULT_SYSTEM_CONFIG,
  deleteAttendanceRange,
  deleteBgFromFirestore,
  deleteUserClassCascade,
  ensureUserDocument,
  fetchAttendanceRange,
  fetchNilaiRange,
  fetchSystemConfig,
  fetchUserClasses,
  loadAttendanceAndNilaiForDate,
  loadBgFromFirestore,
  loadClassState,
  loadGenderTrainingFromFirestore,
  saveAttendanceAndNilai,
  saveBgToFirestore,
  saveClassState,
  saveGenderTrainingToFirestore,
  writeActivityLog,
} from './services/firestoreService';
import type {
  ActivityLogEntry,
  AdminUserSummary,
  AppUser,
  AttendanceDoc,
  AttendanceStatus,
  ClassMeta,
  ConfirmOptions,
  Gender,
  KelasKuState,
  LangCode,
  NilaiDoc,
  PickerHistoryEntry,
  PovMode,
  Student,
  StudentStatus,
  SuperAdminClassDetail,
  SuperAdminClassSummary,
  SyncStatus,
  SystemConfig,
  TeacherDeskPos,
  ToastItem,
} from './types/kelasku';
import {
  buildFreshState,
  buildSeededState,
  generateId,
  getWeekNumber,
  initSeats,
  normalizeTeacherDeskPos,
  shuffleSeatsPure,
  swapSeatsPure,
  syncAttendanceToSeating,
  syncStudentsBulk,
  todayStr,
} from './utils/kelaskuLogic';
import { AttendanceModal, RekapAbsensiModal, RekapNilaiModal } from './components/AttendanceModals';
import { ClassSelectorModal } from './components/ClassSelectorModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginScreen } from './components/LoginScreen';
import { PickerView } from './components/PickerView';
import { SeatingView } from './components/SeatingView';
import { SettingsModal } from './components/SettingsModal';
import { StudentManagerModal } from './components/StudentManagerModal';
import { SuperAdminModal } from './components/SuperAdminModal';
import { ToastContainer } from './components/ToastContainer';
import { Toolbar } from './components/Toolbar';

const STATE_STORAGE_KEY = `${ISOLATED_STORAGE_PREFIX}_state`;

function bgStorageKey(uid: string): string {
  return `${ISOLATED_STORAGE_PREFIX}_bg_${uid}`;
}

function genderTrainingStorageKey(uid: string): string {
  return `${ISOLATED_STORAGE_PREFIX}_gender_training_${uid}`;
}

function loadCachedGenderTraining(uid: string): Record<string, Gender> {
  try {
    const raw = localStorage.getItem(genderTrainingStorageKey(uid));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: Record<string, Gender> = {};
    if (parsed && typeof parsed === 'object') {
      Object.entries(parsed)
        .slice(0, 500)
        .forEach(([k, v]) => {
          const key = normalizeTrainingKey(k);
          if (key && (v === 'male' || v === 'female')) {
            clean[key] = v;
          }
        });
    }
    return clean;
  } catch {
    return {};
  }
}

function loadCachedPreferences(): { theme: 'light' | 'dark'; lang: LangCode } {
  try {
    const raw = localStorage.getItem(STATE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<KelasKuState>;
      return {
        theme: parsed.theme === 'dark' ? 'dark' : 'light',
        lang: parsed.lang === 'en' || parsed.lang === 'ja' ? parsed.lang : 'id',
      };
    }
  } catch {
    // ignore storage errors
  }
  return { theme: 'light', lang: 'id' };
}

function createDemoBootstrap() {
  const seeded = buildSeededState('light', 'id');
  const today = todayStr();
  const sampleAtt: Record<string, Record<string, AttendanceStatus>> = {
    [today]: Object.fromEntries(
      seeded.students.map((s) => [s.id, 'H' as AttendanceStatus])
    ),
  };
  const sampleNilai: Record<string, NilaiDoc> = {
    [today]: {
      date: today,
      type: 'weekday',
      week: getWeekNumber(today),
      scores: Object.fromEntries(seeded.students.map((s, idx) => [s.id, 75 + ((idx * 7) % 25)])),
    },
  };
  const demoUser: AppUser = {
    uid: 'demo-superadmin',
    email: 'ZiednaB@gmail.com',
    displayName: 'Guru Superadmin',
    photoURL: null,
    emailVerified: true,
    isDemo: true,
  };
  const demoClassesMeta: ClassMeta[] = [
    { id: 'cls_demo_1', name: 'X IPA 1', studentCount: seeded.students.length, createdAt: new Date(), updatedAt: new Date() },
    { id: 'cls_demo_2', name: 'XI IPS 2', studentCount: 18, createdAt: new Date(), updatedAt: new Date() },
  ];
  const demoUsers: AdminUserSummary[] = [
    {
      uid: 'demo-superadmin',
      displayName: 'Guru Superadmin',
      email: 'ZiednaB@gmail.com',
      role: 'superadmin',
      createdAt: new Date(),
      lastLoginAt: new Date(),
      classCount: 2,
      studentCount: 38,
    },
    {
      uid: 'demo-teacher-2',
      displayName: 'Ibu Rina Kusuma',
      email: 'rina.kusuma@sekolah.sch.id',
      role: 'user',
      createdAt: new Date(),
      lastLoginAt: new Date(),
      classCount: 1,
      studentCount: 24,
    },
  ];
  const demoSaClasses: SuperAdminClassSummary[] = [
    { uid: 'demo-superadmin', userName: 'Guru Superadmin', classId: 'cls_demo_1', name: 'X IPA 1', studentCount: 20, updatedAt: new Date() },
    { uid: 'demo-superadmin', userName: 'Guru Superadmin', classId: 'cls_demo_2', name: 'XI IPS 2', studentCount: 18, updatedAt: new Date() },
    { uid: 'demo-teacher-2', userName: 'Ibu Rina Kusuma', classId: 'cls_demo_3', name: 'XII Bahasa', studentCount: 24, updatedAt: new Date() },
  ];
  const demoLogs: ActivityLogEntry[] = [
    { id: 'log_1', uid: 'demo-superadmin', displayName: 'Guru Superadmin', email: 'ZiednaB@gmail.com', type: 'login', detail: {}, ts: new Date() },
    { id: 'log_2', uid: 'demo-teacher-2', displayName: 'Ibu Rina Kusuma', email: 'rina.kusuma@sekolah.sch.id', type: 'attendance', detail: { date: today }, ts: new Date() },
  ];
  return { seeded, sampleAtt, sampleNilai, demoUser, demoClassesMeta, demoUsers, demoSaClasses, demoLogs };
}

function KelasKuApp() {
  const isAutostartDemo = useMemo(() => {
    try {
      return new URLSearchParams(window.location.search).get('autostart') === '1';
    } catch {
      return false;
    }
  }, []);

  const demoRef = useRef<ReturnType<typeof createDemoBootstrap> | null>(
    isAutostartDemo ? createDemoBootstrap() : null
  );

  const initialPrefs = useMemo(() => loadCachedPreferences(), []);
  const [authReady, setAuthReady] = useState(isAutostartDemo);
  const [user, setUser] = useState<AppUser | null>(demoRef.current?.demoUser ?? null);
  const [isSuperAdmin, setIsSuperAdmin] = useState(Boolean(isAutostartDemo));
  const [systemConfig, setSystemConfig] = useState<SystemConfig>(DEFAULT_SYSTEM_CONFIG);

  const [state, setState] = useState<KelasKuState>(() =>
    demoRef.current
      ? demoRef.current.seeded
      : buildFreshState(initialPrefs.theme, initialPrefs.lang)
  );
  const [classes, setClasses] = useState<ClassMeta[]>(demoRef.current?.demoClassesMeta ?? []);
  const [classesLoading, setClassesLoading] = useState(false);
  const [activeClassId, setActiveClassId] = useState<string | null>(
    demoRef.current ? 'cls_demo_1' : null
  );
  const [activeView, setActiveView] = useState<'seating' | 'picker'>('seating');
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(navigator.onLine ? 'synced' : 'offline');
  const [highlightedStudentId, setHighlightedStudentId] = useState<string | null>(null);
  const [shuffleEvent, setShuffleEvent] = useState<{
    id: number;
    moves: Record<string, { fromSeat: number; toSeat: number }>;
  } | null>(null);

  // Modals
  const [studentsOpen, setStudentsOpen] = useState(false);
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [attendanceOpen, setAttendanceOpen] = useState(false);
  const [rekapAbsensiOpen, setRekapAbsensiOpen] = useState(false);
  const [rekapNilaiOpen, setRekapNilaiOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [superAdminOpen, setSuperAdminOpen] = useState(false);

  // Toasts & Confirm Dialog
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmOpts, setConfirmOpts] = useState<ConfirmOptions | null>(null);
  const confirmResolverRef = useRef<((accepted: boolean) => void) | null>(null);

  // Demo in-memory stores for Attendance & Nilai
  const demoAttStoreRef = useRef<Record<string, Record<string, AttendanceStatus>>>(
    demoRef.current?.sampleAtt ?? {}
  );
  const demoNilaiStoreRef = useRef<Record<string, NilaiDoc>>(
    demoRef.current?.sampleNilai ?? {}
  );

  // AI Gender Training memory (synced per-user to Firebase Firestore)
  const [genderTraining, setGenderTraining] = useState<Record<string, Gender>>(() =>
    isAutostartDemo ? loadCachedGenderTraining('demo-superadmin') : {}
  );

  // Debounced cloud save timer
  const saveTimerRef = useRef<number | null>(null);
  const isHydratingClassRef = useRef(false);
  const bgVersionRef = useRef(0);
  const trainingVersionRef = useRef(0);

  const t = useCallback((key: string) => translate(state.lang, key), [state.lang]);

  const showToast = useCallback(
    (message: string, type: 'success' | 'error' | 'info' | 'warning' = 'info') => {
      const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const requestConfirm = useCallback((opts: ConfirmOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      confirmResolverRef.current = resolve;
      setConfirmOpts(opts);
    });
  }, []);

  const handleConfirmResolve = (accepted: boolean) => {
    setConfirmOpts(null);
    confirmResolverRef.current?.(accepted);
    confirmResolverRef.current = null;
  };

  // Apply theme & custom background to document
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.theme);
  }, [state.theme]);

  useEffect(() => {
    if (state.bgImage) {
      document.body.classList.add('has-bg-image');
    } else {
      document.body.classList.remove('has-bg-image');
    }
    return () => {
      document.body.classList.remove('has-bg-image');
    };
  }, [state.bgImage]);

  // Network online/offline listeners
  useEffect(() => {
    const onOnline = () => setSyncStatus('synced');
    const onOffline = () => setSyncStatus('offline');
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Firestore connectivity check on mount (skipped in demo mode)
  useEffect(() => {
    if (isAutostartDemo) return;
    void testFirestoreConnection();
  }, [isAutostartDemo]);

  // Select a class & load its Firestore state
  const handleSelectClass = useCallback(
    async (classId: string, targetUid?: string) => {
      const uid = targetUid || user?.uid;
      if (!uid) return;
      setActiveClassId(classId);
      setClassModalOpen(false);

      if (user?.isDemo) {
        return;
      }

      isHydratingClassRef.current = true;
      setSyncStatus('syncing');
      try {
        const [loaded, todayAtt] = await Promise.all([
          loadClassState(uid, classId),
          loadAttendanceAndNilaiForDate(uid, classId, todayStr()).catch(() => ({
            attendanceExists: false,
            attendance: {} as Record<string, AttendanceStatus>,
            nilai: {} as Record<string, number>,
          })),
        ]);
        if (loaded) {
          const rows = loaded.rows || 4;
          const cols = loaded.cols || 5;
          const rawStudents = loaded.students || [];
          const rawSeats = initSeats(rows, cols, loaded.seats || []);
          const reconciled = syncAttendanceToSeating(
            rawStudents,
            rawSeats,
            todayAtt.attendanceExists ? todayAtt.attendance : {}
          );

          let hydratedState: KelasKuState | null = null;
          setState((prev) => {
            hydratedState = {
              ...prev,
              students: reconciled.nextStudents,
              seats: reconciled.nextSeats,
              rows,
              cols,
              pov: loaded.pov || 'teacher',
              teacherDeskPos: normalizeTeacherDeskPos(loaded.teacherDeskPos),
              pickerHistory: loaded.pickerHistory || [],
              pickerAllowRepeat: Boolean(loaded.pickerAllowRepeat),
            };
            return hydratedState;
          });

          // If today's attendance reconciled stale seating/status, save cleaned state back to cloud
          if (reconciled.changed && hydratedState && !user?.isDemo) {
            void saveClassState(uid, classId, hydratedState).catch(() => {});
          }
        }
        setSyncStatus('synced');
      } catch {
        setSyncStatus('error');
        showToast('Gagal memuat data kelas dari Firestore.', 'error');
      } finally {
        window.setTimeout(() => {
          isHydratingClassRef.current = false;
        }, 120);
      }
    },
    [user, showToast]
  );

  // Firebase Auth listener
  useEffect(() => {
    if (isAutostartDemo) return;
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        bgVersionRef.current += 1;
        trainingVersionRef.current += 1;
        setUser(null);
        setIsSuperAdmin(false);
        setClasses([]);
        setActiveClassId(null);
        setGenderTraining({});
        setState((prev) => ({ ...prev, bgImage: null }));
        setAuthReady(true);
        return;
      }

      const appUser: AppUser = {
        uid: fbUser.uid,
        email: fbUser.email,
        displayName: fbUser.displayName,
        photoURL: fbUser.photoURL,
        emailVerified: fbUser.emailVerified,
      };
      setUser(appUser);
      setAuthReady(true);

      // Load local background immediately for instant visual continuity
      const loadVersion = bgVersionRef.current;
      try {
        const cachedBg = localStorage.getItem(bgStorageKey(appUser.uid));
        if (cachedBg && cachedBg.startsWith('data:image/')) {
          setState((prev) => ({ ...prev, bgImage: cachedBg }));
        } else {
          setState((prev) => ({ ...prev, bgImage: null }));
        }
      } catch {
        // ignore
      }

      const [cfg, adminFlag] = await Promise.all([
        fetchSystemConfig(),
        checkAndSetSuperAdmin(appUser),
      ]);
      setSystemConfig(cfg);
      setIsSuperAdmin(adminFlag);

      if (appUser.emailVerified) {
        void ensureUserDocument(appUser).catch(() => {});
        void writeActivityLog(appUser, 'login');
      }

      // Load cached AI gender training immediately, then sync from Firestore
      const trainingLoadVersion = trainingVersionRef.current;
      setGenderTraining(loadCachedGenderTraining(appUser.uid));
      void loadGenderTrainingFromFirestore(appUser.uid).then((res) => {
        if (trainingVersionRef.current !== trainingLoadVersion || !res.ok) return;
        setGenderTraining(res.entries);
        try {
          localStorage.setItem(genderTrainingStorageKey(appUser.uid), JSON.stringify(res.entries));
        } catch {
          // ignore
        }
      });

      // Sync cloud background from Firebase Firestore (source of truth across devices)
      void loadBgFromFirestore(appUser.uid).then((res) => {
        if (bgVersionRef.current !== loadVersion || !res.ok) return;
        if (res.dataUrl) {
          setState((prev) => ({ ...prev, bgImage: res.dataUrl }));
          try {
            localStorage.setItem(bgStorageKey(appUser.uid), res.dataUrl);
          } catch {
            // ignore quota
          }
        } else {
          setState((prev) => ({ ...prev, bgImage: null }));
          try {
            localStorage.removeItem(bgStorageKey(appUser.uid));
          } catch {
            // ignore
          }
        }
      });

      // Fetch user's classes
      setClassesLoading(true);
      try {
        const list = await fetchUserClasses(appUser.uid);
        setClasses(list);
        if (list.length > 0) {
          await handleSelectClass(list[0].id, appUser.uid);
        } else {
          setClassModalOpen(true);
        }
      } catch {
        showToast('Gagal memuat daftar kelas.', 'error');
      } finally {
        setClassesLoading(false);
      }
    });

    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAutostartDemo]);

  // Persist state locally (isolated prefix) + debounced Firestore sync
  const persistState = useCallback(
    (nextState: KelasKuState) => {
      try {
        localStorage.setItem(
          STATE_STORAGE_KEY,
          JSON.stringify({ ...nextState, bgImage: null })
        );
      } catch {
        // ignore
      }

      if (!user || user.isDemo || !user.emailVerified || !activeClassId || isHydratingClassRef.current) {
        return;
      }

      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      setSyncStatus('syncing');
      saveTimerRef.current = window.setTimeout(async () => {
        try {
          await saveClassState(user.uid, activeClassId, nextState);
          setClasses((prev) =>
            prev.map((c) =>
              c.id === activeClassId ? { ...c, studentCount: nextState.students.length } : c
            )
          );
          setSyncStatus('synced');
        } catch {
          setSyncStatus('error');
        }
      }, 900);
    },
    [user, activeClassId]
  );

  const updateState = useCallback(
    (updater: (prev: KelasKuState) => KelasKuState) => {
      setState((prev) => {
        const next = updater(prev);
        persistState(next);
        return next;
      });
    },
    [persistState]
  );

  const activeClass = useMemo(
    () => classes.find((c) => c.id === activeClassId) || null,
    [classes, activeClassId]
  );

  // Class CRUD
  const handleCreateClass = async (name: string) => {
    if (!user) return;
    if (classes.length >= systemConfig.maxClassesPerUser) {
      showToast(`Maksimal ${systemConfig.maxClassesPerUser} kelas per akun tercapai.`, 'warning');
      return;
    }

    const seeded = buildSeededState(state.theme, state.lang);
    if (user.isDemo) {
      const id = `cls_demo_${Date.now()}`;
      setClasses((prev) => [
        ...prev,
        { id, name, studentCount: seeded.students.length, createdAt: new Date(), updatedAt: new Date() },
      ]);
      setActiveClassId(id);
      setState(seeded);
      setClassModalOpen(false);
      showToast(`Kelas "${name}" dibuat!`, 'success');
      return;
    }

    if (!user.emailVerified) {
      showToast('Verifikasi email terlebih dahulu untuk membuat kelas baru.', 'warning');
      return;
    }

    try {
      const id = await createUserClass(user.uid, name, seeded);
      const nextMeta: ClassMeta = {
        id,
        name,
        studentCount: seeded.students.length,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      setClasses((prev) => [...prev, nextMeta]);
      setActiveClassId(id);
      setState((prev) => ({ ...seeded, bgImage: prev.bgImage }));
      setClassModalOpen(false);
      void writeActivityLog(user, 'class_create', { className: name });
      showToast(`Kelas "${name}" berhasil dibuat!`, 'success');
    } catch {
      showToast('Gagal membuat kelas baru.', 'error');
    }
  };

  const handleDeleteClass = async (classId: string, name: string) => {
    if (!user) return;
    const ok = await requestConfirm({
      title: `Hapus Kelas "${name}"`,
      message: t('toast_class_delete_confirm'),
      confirmLabel: 'Hapus Kelas',
      danger: true,
    });
    if (!ok) return;

    if (!user.isDemo) {
      try {
        await deleteUserClassCascade(user.uid, classId);
        void writeActivityLog(user, 'class_delete', { className: name });
      } catch {
        showToast('Gagal menghapus kelas.', 'error');
        return;
      }
    }

    const remaining = classes.filter((c) => c.id !== classId);
    setClasses(remaining);
    showToast(`Kelas "${name}" dihapus.`, 'success');
    if (activeClassId === classId) {
      if (remaining.length > 0) {
        await handleSelectClass(remaining[0].id);
      } else {
        setActiveClassId(null);
        setState((prev) => ({ ...buildFreshState(prev.theme, prev.lang), bgImage: prev.bgImage }));
      }
    }
  };

  // Seating Actions
  const handleShuffle = () => {
    const result = shuffleSeatsPure(state.students, state.seats);
    if (result.shuffledCount === 0 && result.lockedCount === 0) {
      showToast(t('toast_no_students'), 'warning');
      return;
    }

    const prevSeatByStudent = new Map<string, number>();
    state.seats.forEach((seat, idx) => {
      if (seat.studentId) prevSeatByStudent.set(seat.studentId, idx);
    });

    const moves: Record<string, { fromSeat: number; toSeat: number }> = {};
    result.nextSeats.forEach((seat, toSeat) => {
      if (!seat.studentId) return;
      const fromSeat = prevSeatByStudent.get(seat.studentId);
      if (fromSeat !== undefined && fromSeat !== toSeat) {
        moves[seat.studentId] = { fromSeat, toSeat };
      }
    });

    if (activeView !== 'seating') {
      setActiveView('seating');
    }
    setShuffleEvent({ id: Date.now(), moves });
    updateState((prev) => ({ ...prev, seats: result.nextSeats }));
    if (user && !user.isDemo) {
      void writeActivityLog(user, 'shuffle', { className: activeClass?.name || '' });
    }
    showToast(
      result.lockedCount > 0
        ? `${t('toast_shuffled')} (${result.lockedCount} ${t('toast_locked_seats')})`
        : t('toast_shuffled'),
      'success'
    );
  };

  const handleApplyGridSize = (rows: number, cols: number) => {
    updateState((prev) => ({
      ...prev,
      rows,
      cols,
      seats: initSeats(rows, cols, prev.seats),
    }));
    showToast(`Denah diubah ke ${rows} × ${cols}.`, 'success');
  };

  const handleSwapSeats = (fromIdx: number, toIdx: number) => {
    const preview = swapSeatsPure(state.seats, fromIdx, toIdx);
    if (!preview.changed) return;

    setShuffleEvent(null);
    updateState((prev) => {
      const res = swapSeatsPure(prev.seats, fromIdx, toIdx);
      return res.changed ? { ...prev, seats: res.nextSeats } : prev;
    });

    const movedName =
      state.students.find((s) => s.id === preview.movedStudentId)?.name || `#${fromIdx + 1}`;
    const swappedName = preview.swappedStudentId
      ? state.students.find((s) => s.id === preview.swappedStudentId)?.name || `#${toIdx + 1}`
      : null;

    if (preview.action === 'swap' && swappedName) {
      showToast(`${movedName} ↔ ${swappedName}`, 'success');
    } else {
      showToast(`${movedName} ${t('swap_moved_to_seat')} #${toIdx + 1}`, 'success');
    }
  };

  const handleToggleLock = (seatIdx: number) => {
    updateState((prev) => {
      const nextSeats = prev.seats.map((s, i) => (i === seatIdx ? { ...s, locked: !s.locked } : s));
      return { ...prev, seats: nextSeats };
    });
  };

  const handleToggleDisable = (seatIdx: number) => {
    updateState((prev) => {
      const nextSeats = prev.seats.map((s, i) => {
        if (i !== seatIdx) return s;
        const nextDisabled = !s.disabled;
        return {
          ...s,
          disabled: nextDisabled,
          studentId: nextDisabled ? null : s.studentId,
          locked: nextDisabled ? false : s.locked,
        };
      });
      return { ...prev, seats: nextSeats };
    });
  };

  const persistGenderTraining = useCallback(
    (updater: (prev: Record<string, Gender>) => Record<string, Gender>) => {
      trainingVersionRef.current += 1;
      setGenderTraining((prev) => {
        const rawNext = updater(prev);
        // Keep up to 500 most recent entries
        const pairs = Object.entries(rawNext).slice(-500);
        const bounded: Record<string, Gender> = {};
        pairs.forEach(([k, v]) => {
          const key = normalizeTrainingKey(k);
          if (key && (v === 'male' || v === 'female')) {
            bounded[key] = v;
          }
        });
        const uid = user?.uid || (isAutostartDemo ? 'demo-superadmin' : null);
        if (uid) {
          try {
            localStorage.setItem(genderTrainingStorageKey(uid), JSON.stringify(bounded));
          } catch {
            // ignore quota
          }
        }
        if (user && !user.isDemo && user.emailVerified) {
          void saveGenderTrainingToFirestore(user.uid, bounded).catch(() => {});
        }
        return bounded;
      });
    },
    [user, isAutostartDemo]
  );

  const handleSaveTrainingEntry = useCallback(
    (name: string, gender: Gender) => {
      const key = normalizeTrainingKey(name);
      if (!key) return;
      persistGenderTraining((prev) => ({ ...prev, [key]: gender }));
    },
    [persistGenderTraining]
  );

  const handleDeleteTrainingEntry = useCallback(
    (nameKey: string) => {
      const key = normalizeTrainingKey(nameKey);
      persistGenderTraining((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    },
    [persistGenderTraining]
  );

  const handleTrainFromClass = useCallback(() => {
    if (state.students.length === 0) {
      showToast('Belum ada siswa di kelas ini untuk dipelajari.', 'info');
      return;
    }
    persistGenderTraining((prev) => {
      const next = { ...prev };
      state.students.forEach((s) => {
        const key = normalizeTrainingKey(s.name);
        if (key) next[key] = s.gender;
      });
      return next;
    });
    showToast(
      `AI mempelajari ${state.students.length} nama siswa dari kelas ini dan menyimpannya ke cloud.`,
      'success'
    );
  }, [state.students, persistGenderTraining, showToast]);

  const handleClearTraining = useCallback(async () => {
    const ok = await requestConfirm({
      title: 'Hapus Semua Data Latihan AI',
      message: 'Semua contoh nama yang sudah dipelajari AI akan dihapus. Lanjutkan?',
      confirmLabel: 'Hapus',
      danger: true,
    });
    if (!ok) return;
    persistGenderTraining(() => ({}));
    showToast('Data latihan AI berhasil dikosongkan.', 'info');
  }, [persistGenderTraining, showToast]);

  const handleToggleSeatGender = (seatIdx: number) => {
    const stuId = state.seats[seatIdx]?.studentId;
    if (!stuId) return;
    const target = state.students.find((s) => s.id === stuId);
    if (!target) return;
    const nextGender: Gender = target.gender === 'male' ? 'female' : 'male';
    updateState((prev) => ({
      ...prev,
      students: prev.students.map((s) => (s.id === stuId ? { ...s, gender: nextGender } : s)),
    }));
    handleSaveTrainingEntry(target.name, nextGender);
  };

  const handleChangeTeacherDeskPos = (pos: TeacherDeskPos) => {
    updateState((prev) => ({ ...prev, teacherDeskPos: normalizeTeacherDeskPos(pos) }));
  };

  // Student CRUD Actions
  const handleAddStudent = (name: string, gender: Gender, status: StudentStatus) => {
    const student: Student = { id: generateId(), name, gender, status };
    updateState((prev) => {
      const nextStudents = [...prev.students, student];
      const nextSeats = prev.seats.map((s) => ({ ...s }));
      if (status === 'present') {
        const emptyIdx = nextSeats.findIndex((s) => !s.disabled && !s.studentId);
        if (emptyIdx >= 0) nextSeats[emptyIdx].studentId = student.id;
      }
      return { ...prev, students: nextStudents, seats: nextSeats };
    });
    if (user && !user.isDemo) {
      void writeActivityLog(user, 'student_add', { name });
    }
    showToast(t('toast_student_added'), 'success');
  };

  // Mirror manual Hadir/Absen changes from Kelola Siswa into today's existing attendance doc
  const syncStudentStatusesToTodayAttendance = useCallback(
    async (updatedStudents: Student[]) => {
      if (!user || !activeClassId) return;
      const today = todayStr();
      if (user.isDemo) {
        const existing = demoAttStoreRef.current[today];
        if (!existing) return;
        const nextRec: Record<string, AttendanceStatus> = { ...existing };
        updatedStudents.forEach((s) => {
          if (s.status === 'present') {
            nextRec[s.id] = 'H';
          } else {
            const prevCode = nextRec[s.id];
            nextRec[s.id] = prevCode === 'S' || prevCode === 'I' ? prevCode : 'A';
          }
        });
        demoAttStoreRef.current[today] = nextRec;
        return;
      }
      if (!user.emailVerified) return;
      try {
        const existingDoc = await loadAttendanceAndNilaiForDate(user.uid, activeClassId, today);
        if (!existingDoc.attendanceExists) return;
        const nextRec: Record<string, AttendanceStatus> = { ...existingDoc.attendance };
        let diff = false;
        updatedStudents.forEach((s) => {
          const prevCode = nextRec[s.id];
          const desired: AttendanceStatus =
            s.status === 'present' ? 'H' : prevCode === 'S' || prevCode === 'I' ? prevCode : 'A';
          if (prevCode !== desired) {
            nextRec[s.id] = desired;
            diff = true;
          }
        });
        if (diff) {
          await saveAttendanceAndNilai(user.uid, activeClassId, today, nextRec, null, {});
        }
      } catch {
        // non-fatal background sync
      }
    },
    [user, activeClassId]
  );

  const handleUpdateStudent = (id: string, name: string, gender: Gender, status: StudentStatus) => {
    const prevStudent = state.students.find((s) => s.id === id);
    let nextStudentsSnapshot: Student[] = [];
    updateState((prev) => {
      const nextStudents = prev.students.map((s) =>
        s.id === id ? { ...s, name, gender, status } : s
      );
      nextStudentsSnapshot = nextStudents;
      const nextSeats = prev.seats.map((s) => ({ ...s }));
      if (status === 'absent') {
        nextSeats.forEach((s) => {
          if (s.studentId === id) {
            s.studentId = null;
            s.locked = false;
          }
        });
      } else if (!nextSeats.some((s) => s.studentId === id)) {
        const emptyIdx = nextSeats.findIndex((s) => !s.disabled && !s.studentId);
        if (emptyIdx >= 0) nextSeats[emptyIdx].studentId = id;
      }
      return { ...prev, students: nextStudents, seats: nextSeats };
    });
    // Auto-learn whenever teacher corrects a student's gender
    if (prevStudent && prevStudent.gender !== gender) {
      handleSaveTrainingEntry(name, gender);
    }
    if (prevStudent && prevStudent.status !== status && nextStudentsSnapshot.length > 0) {
      void syncStudentStatusesToTodayAttendance(nextStudentsSnapshot);
    }
    showToast(t('toast_student_updated'), 'success');
  };

  const handleDeleteStudent = (id: string) => {
    const target = state.students.find((s) => s.id === id);
    updateState((prev) => ({
      ...prev,
      students: prev.students.filter((s) => s.id !== id),
      seats: prev.seats.map((s) =>
        s.studentId === id ? { ...s, studentId: null, locked: false } : s
      ),
    }));
    if (user && !user.isDemo && target) {
      void writeActivityLog(user, 'student_delete', { name: target.name });
    }
    showToast(t('toast_student_deleted'), 'info');
  };

  const handleToggleStudentStatus = (id: string) => {
    const target = state.students.find((s) => s.id === id);
    if (!target) return;
    const nextStatus: StudentStatus = target.status === 'present' ? 'absent' : 'present';
    handleUpdateStudent(target.id, target.name, target.gender, nextStatus);
  };

  const handleMarkAllStudents = (status: StudentStatus) => {
    let nextStudentsSnapshot: Student[] = [];
    updateState((prev) => {
      const nextStudents = prev.students.map((s) => ({ ...s, status }));
      nextStudentsSnapshot = nextStudents;
      const nextSeats = prev.seats.map((s) => ({ ...s }));
      if (status === 'absent') {
        nextSeats.forEach((s) => {
          s.studentId = null;
          s.locked = false;
        });
      } else {
        const seated = new Set(nextSeats.map((s) => s.studentId).filter(Boolean));
        nextStudents.forEach((stu) => {
          if (!seated.has(stu.id)) {
            const idx = nextSeats.findIndex((s) => !s.disabled && !s.studentId);
            if (idx >= 0) nextSeats[idx].studentId = stu.id;
          }
        });
      }
      return { ...prev, students: nextStudents, seats: nextSeats };
    });
    if (nextStudentsSnapshot.length > 0) {
      void syncStudentStatusesToTodayAttendance(nextStudentsSnapshot);
    }
    showToast(status === 'present' ? t('toast_all_present') : t('toast_all_absent'), 'info');
  };

  const handleResetDefaults = async () => {
    const ok = await requestConfirm({
      title: t('btn_reset'),
      message: t('toast_reset_confirm'),
      confirmLabel: 'Reset',
      danger: true,
    });
    if (!ok) return;
    updateState((prev) => {
      const seeded = buildSeededState(prev.theme, prev.lang);
      return { ...seeded, bgImage: prev.bgImage, teacherDeskPos: prev.teacherDeskPos };
    });
    showToast(t('toast_reset'), 'success');
  };

  const handleSortStudents = (mode: 'alpha' | 'status') => {
    updateState((prev) => {
      const sorted = [...prev.students].sort((a, b) => {
        if (mode === 'alpha') return a.name.localeCompare(b.name);
        if (a.status !== b.status) return a.status === 'present' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
      return { ...prev, students: sorted };
    });
    showToast(mode === 'alpha' ? t('toast_sort_alpha') : t('toast_sort_status'), 'info');
  };

  const handleBulkSync = (rawLines: string, genderOverrides: Record<string, Gender>) => {
    const res = syncStudentsBulk(
      state,
      rawLines,
      systemConfig.maxStudentsPerClass,
      genderOverrides
    );
    updateState(() => res.nextState);
    const msg = `+${res.addedCount} ${t('word_added')}, -${res.removedCount} ${t('word_removed')} (${res.nextState.students.length} ${t('word_total')})${
      res.truncated ? ` · dipotong maks ${systemConfig.maxStudentsPerClass}` : ''
    }`;
    showToast(msg, 'success');
  };

  const handleApplyAiGenders = (genderMap: Record<string, Gender>): number => {
    const lowerMap = new Map<string, Gender>();
    Object.entries(genderMap).forEach(([k, v]) => lowerMap.set(k.trim().toLowerCase(), v));
    let changed = 0;
    updateState((prev) => {
      const nextStudents = prev.students.map((s) => {
        const aiGender = lowerMap.get(s.name.trim().toLowerCase());
        if (aiGender && aiGender !== s.gender) {
          changed++;
          return { ...s, gender: aiGender };
        }
        return s;
      });
      return { ...prev, students: nextStudents };
    });
    return changed;
  };

  // Picker Actions
  const handleRecordPick = (entry: PickerHistoryEntry, studentId: string) => {
    updateState((prev) => ({
      ...prev,
      pickerHistory: [...prev.pickerHistory, entry].slice(-300),
    }));
    setHighlightedStudentId(studentId);
    window.setTimeout(() => setHighlightedStudentId(null), 5000);
  };

  const handleUndoPick = () => {
    updateState((prev) => ({
      ...prev,
      pickerHistory: prev.pickerHistory.slice(0, -1),
    }));
  };

  const handleClearHistory = () => {
    updateState((prev) => ({ ...prev, pickerHistory: [] }));
  };

  // Attendance & Nilai Handlers (work seamlessly in both live Firestore & Demo mode)
  const handleLoadAttendanceDate = useCallback(
    async (date: string) => {
      if (!user || !activeClassId) {
        return { attendanceExists: false, attendance: {}, nilai: {} };
      }
      if (user.isDemo) {
        const att = demoAttStoreRef.current[date];
        const nil = demoNilaiStoreRef.current[date];
        return {
          attendanceExists: Boolean(att),
          attendance: att || {},
          nilai: nil?.scores || {},
        };
      }
      return loadAttendanceAndNilaiForDate(user.uid, activeClassId, date);
    },
    [user, activeClassId]
  );

  const handleSaveAttendanceDate = async (
    date: string,
    records: Record<string, AttendanceStatus>,
    dayType: 'monday' | 'weekday' | null,
    scores: Record<string, number>,
    syncToSeating: boolean = date === todayStr()
  ) => {
    if (!user || !activeClassId) return;
    if (user.isDemo) {
      demoAttStoreRef.current[date] = { ...records };
      if (dayType) {
        demoNilaiStoreRef.current[date] = {
          date,
          type: dayType,
          week: getWeekNumber(date),
          scores: { ...scores },
        };
      }
    } else {
      await saveAttendanceAndNilai(user.uid, activeClassId, date, records, dayType, scores);
      void writeActivityLog(user, 'attendance', { date, className: activeClass?.name || '' });
    }

    let syncedSummary = '';
    if (syncToSeating) {
      let syncedStateSnapshot: KelasKuState | null = null;
      let presentCount = 0;
      let absentCount = 0;
      updateState((prev) => {
        const res = syncAttendanceToSeating(prev.students, prev.seats, records);
        presentCount = res.presentCount;
        absentCount = res.absentCount;
        syncedStateSnapshot = { ...prev, students: res.nextStudents, seats: res.nextSeats };
        return syncedStateSnapshot;
      });
      setShuffleEvent(null);
      syncedSummary = ` · Denah disinkronkan (${presentCount} hadir, ${absentCount} tidak hadir)`;

      // Flush synced seating state immediately to Firestore so an immediate refresh never loses sync
      if (!user.isDemo && user.emailVerified && syncedStateSnapshot) {
        if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
        void saveClassState(user.uid, activeClassId, syncedStateSnapshot)
          .then(() => setSyncStatus('synced'))
          .catch(() => setSyncStatus('error'));
      }
    }

    const baseMsg =
      Object.keys(scores).length > 0
        ? `${t('toast_att_saved')} & ${t('toast_nilai_saved')}`
        : t('toast_att_saved');
    showToast(`${baseMsg}${syncedSummary}`, 'success');
  };

  const handleFetchAttendanceRange = useCallback(
    async (from: string, to: string): Promise<AttendanceDoc[]> => {
      if (!user || !activeClassId) return [];
      if (user.isDemo) {
        return Object.entries(demoAttStoreRef.current)
          .filter(([d]) => d >= from && d <= to)
          .sort((a, b) => a[0].localeCompare(b[0]))
          .map(([date, records]) => ({ date, records }));
      }
      return fetchAttendanceRange(user.uid, activeClassId, from, to);
    },
    [user, activeClassId]
  );

  const handleDeleteAttendanceRange = async (from: string, to: string): Promise<number> => {
    if (!user || !activeClassId) return 0;
    const ok = await requestConfirm({
      title: t('btn_del_date'),
      message: `Hapus seluruh data absensi dari ${from} sampai ${to}?`,
      confirmLabel: 'Hapus',
      danger: true,
    });
    if (!ok) return 0;

    let deleted = 0;
    if (user.isDemo) {
      Object.keys(demoAttStoreRef.current).forEach((d) => {
        if (d >= from && d <= to) {
          delete demoAttStoreRef.current[d];
          deleted++;
        }
      });
    } else {
      deleted = await deleteAttendanceRange(user.uid, activeClassId, from, to);
    }
    showToast(deleted > 0 ? `${t('toast_att_deleted')} (${deleted})` : t('rekap_no_data'), 'info');
    return deleted;
  };

  const handleImportAttendanceDocs = async (
    recordsByDate: Record<string, Record<string, AttendanceStatus>>
  ) => {
    if (!user || !activeClassId) return;
    const entries = Object.entries(recordsByDate);
    if (user.isDemo) {
      entries.forEach(([d, recs]) => {
        demoAttStoreRef.current[d] = recs;
      });
    } else {
      await Promise.all(
        entries.map(([date, recs]) => saveAttendanceAndNilai(user.uid, activeClassId, date, recs, null, {}))
      );
    }

    const todayRecs = recordsByDate[todayStr()];
    if (todayRecs) {
      updateState((prev) => {
        const res = syncAttendanceToSeating(prev.students, prev.seats, todayRecs);
        return { ...prev, students: res.nextStudents, seats: res.nextSeats };
      });
    }
  };

  const handleFetchNilaiRange = useCallback(
    async (from: string, to: string): Promise<NilaiDoc[]> => {
      if (!user || !activeClassId) return [];
      if (user.isDemo) {
        return Object.values(demoNilaiStoreRef.current)
          .filter((d) => d.date >= from && d.date <= to)
          .sort((a, b) => a.date.localeCompare(b.date));
      }
      return fetchNilaiRange(user.uid, activeClassId, from, to);
    },
    [user, activeClassId]
  );

  // Settings Handlers
  const handleSetBackground = async (dataUrl: string) => {
    bgVersionRef.current += 1;
    setState((prev) => ({ ...prev, bgImage: dataUrl }));
    if (user) {
      try {
        localStorage.setItem(bgStorageKey(user.uid), dataUrl);
      } catch {
        // ignore quota
      }
      if (!user.isDemo) {
        if (!user.emailVerified) {
          showToast(
            'Background diterapkan lokal. Verifikasi email agar tersimpan ke Firebase.',
            'warning'
          );
          return;
        }
        showToast(t('toast_bg_uploading'), 'info');
        try {
          await saveBgToFirestore(user.uid, dataUrl);
          showToast('Background berhasil diatur & tersimpan di Firebase!', 'success');
          return;
        } catch {
          showToast(t('toast_bg_local'), 'warning');
          return;
        }
      }
    }
    showToast(t('toast_bg_set'), 'success');
  };

  const handleClearBackground = async () => {
    bgVersionRef.current += 1;
    setState((prev) => ({ ...prev, bgImage: null }));
    if (user) {
      try {
        localStorage.removeItem(bgStorageKey(user.uid));
      } catch {
        // ignore
      }
      if (!user.isDemo && user.emailVerified) {
        await deleteBgFromFirestore(user.uid);
      }
    }
    showToast(t('toast_bg_cleared'), 'info');
  };

  const handleClearLocalCache = async () => {
    const ok = await requestConfirm({
      title: t('settings_clear_all'),
      message: t('toast_clear_confirm'),
      confirmLabel: t('btn_clear_all'),
      danger: true,
    });
    if (!ok) return;
    // Strictly clear only KelasKu project-isolated keys, never touching other GitHub Pages apps!
    Object.keys(localStorage).forEach((k) => {
      if (k.startsWith(ISOLATED_STORAGE_PREFIX)) {
        localStorage.removeItem(k);
      }
    });
    window.location.reload();
  };

  const handleLogout = async () => {
    bgVersionRef.current += 1;
    if (user?.isDemo) {
      setUser(null);
      setIsSuperAdmin(false);
      setState((prev) => ({ ...prev, bgImage: null }));
      return;
    }
    if (user) {
      void writeActivityLog(user, 'logout');
    }
    await signOut(auth);
  };

  // Loading auth screen
  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 text-[var(--text-secondary)]">
        <Loader2 className="w-7 h-7 animate-spin text-[var(--accent-primary)]" />
        <p className="text-sm font-medium">Memuat KelasKu...</p>
      </div>
    );
  }

  // Unauthenticated -> Login Screen
  if (!user) {
    return (
      <>
        <LoginScreen />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // Maintenance Mode Gate for non-superadmins
  if (systemConfig.maintenanceMode && !isSuperAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center p-5">
        <div className="max-w-md w-full rounded-2xl bg-[var(--bg-card)] border border-[var(--border-primary)] shadow-xl p-7 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-[#d97706] flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h1 className="font-display text-3xl font-bold text-[var(--text-primary)]">
            Sedang Pemeliharaan
          </h1>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            KelasKu sedang dalam mode maintenance oleh Superadmin. Silakan coba kembali beberapa saat lagi.
          </p>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-card)] text-sm font-semibold text-[var(--text-primary)] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar</span>
          </button>
        </div>
      </div>
    );
  }

  const demoClassDetail: SuperAdminClassDetail | undefined = user.isDemo
    ? {
        uid: user.uid,
        classId: activeClassId || 'cls_demo_1',
        userName: user.displayName || 'Guru Superadmin',
        className: activeClass?.name || 'X IPA 1',
        students: state.students,
        rows: state.rows,
        cols: state.cols,
        attendanceDocs: Object.entries(demoAttStoreRef.current).map(([date, records]) => ({
          date,
          records,
        })),
        nilaiDocs: Object.values(demoNilaiStoreRef.current),
      }
    : undefined;

  return (
    <div className="min-h-screen flex flex-col">
      {state.bgImage && (
        <div
          aria-hidden="true"
          data-testid="custom-bg-layer"
          className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none"
        >
          <img
            src={state.bgImage}
            alt=""
            className="w-full h-full object-cover scale-105 blur-[2px] brightness-[0.75]"
          />
          <div className="absolute inset-0 bg-black/15" />
        </div>
      )}

      <Toolbar
        user={user}
        isSuperAdmin={isSuperAdmin}
        activeView={activeView}
        onSwitchView={setActiveView}
        pov={state.pov}
        onChangePov={(pov: PovMode) => updateState((prev) => ({ ...prev, pov }))}
        lang={state.lang}
        onChangeLang={(lang: LangCode) => updateState((prev) => ({ ...prev, lang }))}
        theme={state.theme}
        onToggleTheme={() =>
          updateState((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }))
        }
        syncStatus={syncStatus}
        onShuffle={handleShuffle}
        onOpenStudents={() => setStudentsOpen(true)}
        onOpenAttendance={() => setAttendanceOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenClassSelector={() => setClassModalOpen(true)}
        onOpenSuperAdmin={() => setSuperAdminOpen(true)}
        onLogout={() => void handleLogout()}
        t={t}
      />

      <main className="relative z-10 flex-1 pt-20 md:pt-22 pb-24 md:pb-12">
        {/* Maintenance notice banner visible only to Superadmin */}
        {systemConfig.maintenanceMode && isSuperAdmin && (
          <div className="max-w-[1360px] mx-auto px-3.5 md:px-6 mb-4">
            <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-amber-500/12 border border-amber-500/35 text-xs text-[#d97706] font-medium">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>Mode Maintenance aktif — hanya Superadmin yang dapat mengakses aplikasi.</span>
              </div>
              <button
                type="button"
                onClick={() => setSuperAdminOpen(true)}
                className="underline font-semibold cursor-pointer shrink-0"
              >
                Kelola
              </button>
            </div>
          </div>
        )}

        {/* Email verification notice for newly registered Email/Password accounts */}
        {!user.isDemo && !user.emailVerified && (
          <div className="max-w-[1360px] mx-auto px-3.5 md:px-6 mb-4">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-blue-500/10 border border-blue-500/30 text-xs text-[var(--text-primary)]">
              <div className="flex items-center gap-2">
                <MailCheck className="w-4 h-4 text-[#2563eb] shrink-0" />
                <span>
                  Email kamu belum terverifikasi. Cek inbox untuk verifikasi agar perubahan tersinkronisasi ke cloud.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    if (auth.currentUser) {
                      try {
                        await sendEmailVerification(auth.currentUser);
                        showToast('Email verifikasi dikirim ulang!', 'success');
                      } catch {
                        showToast('Tunggu sebentar sebelum mengirim ulang.', 'warning');
                      }
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[var(--bg-card)] border border-[var(--border-primary)] font-semibold cursor-pointer"
                >
                  Kirim Ulang
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (auth.currentUser) {
                      await auth.currentUser.reload();
                      setUser((prev) =>
                        prev ? { ...prev, emailVerified: Boolean(auth.currentUser?.emailVerified) } : prev
                      );
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#2563eb] text-white font-semibold cursor-pointer"
                >
                  Sudah Verifikasi
                </button>
              </div>
            </div>
          </div>
        )}

        {activeView === 'seating' ? (
          <SeatingView
            state={state}
            activeClassName={activeClass?.name || null}
            highlightedStudentId={highlightedStudentId}
            shuffleEvent={shuffleEvent}
            onChangePov={(pov: PovMode) => updateState((prev) => ({ ...prev, pov }))}
            onApplyGridSize={handleApplyGridSize}
            onToggleLock={handleToggleLock}
            onToggleDisable={handleToggleDisable}
            onToggleGender={handleToggleSeatGender}
            onSwapSeats={handleSwapSeats}
            onChangeTeacherDeskPos={handleChangeTeacherDeskPos}
            onOpenClassSelector={() => setClassModalOpen(true)}
            t={t}
          />
        ) : (
          <PickerView
            state={state}
            onRecordPick={handleRecordPick}
            onUndoPick={handleUndoPick}
            onClearHistory={handleClearHistory}
            onToggleAllowRepeat={(allow) =>
              updateState((prev) => ({ ...prev, pickerAllowRepeat: allow }))
            }
            onNotify={showToast}
            t={t}
          />
        )}
      </main>

      {/* Modals */}
      <StudentManagerModal
        open={studentsOpen}
        state={state}
        maxStudentsPerClass={systemConfig.maxStudentsPerClass}
        genderTraining={genderTraining}
        onClose={() => setStudentsOpen(false)}
        onAddStudent={handleAddStudent}
        onUpdateStudent={handleUpdateStudent}
        onDeleteStudent={handleDeleteStudent}
        onToggleStatus={handleToggleStudentStatus}
        onMarkAll={handleMarkAllStudents}
        onResetDefaults={() => void handleResetDefaults()}
        onSortStudents={handleSortStudents}
        onBulkSync={handleBulkSync}
        onApplyAiGenders={handleApplyAiGenders}
        onSaveTrainingEntry={handleSaveTrainingEntry}
        onDeleteTrainingEntry={handleDeleteTrainingEntry}
        onTrainFromClass={handleTrainFromClass}
        onClearTraining={() => void handleClearTraining()}
        onShowToast={showToast}
        t={t}
      />

      <ClassSelectorModal
        open={classModalOpen}
        canClose={Boolean(activeClassId)}
        classes={classes}
        activeClassId={activeClassId}
        maxClassesPerUser={systemConfig.maxClassesPerUser}
        loading={classesLoading}
        onClose={() => setClassModalOpen(false)}
        onSelectClass={(id) => void handleSelectClass(id)}
        onCreateClass={handleCreateClass}
        onDeleteClass={handleDeleteClass}
        t={t}
      />

      <AttendanceModal
        open={attendanceOpen}
        students={state.students}
        lang={state.lang}
        onClose={() => setAttendanceOpen(false)}
        onOpenRekapAbsensi={() => setRekapAbsensiOpen(true)}
        onOpenRekapNilai={() => setRekapNilaiOpen(true)}
        onLoadDate={handleLoadAttendanceDate}
        onSaveDate={handleSaveAttendanceDate}
        t={t}
      />

      <RekapAbsensiModal
        open={rekapAbsensiOpen}
        students={state.students}
        className={activeClass?.name || 'KelasKu'}
        onClose={() => setRekapAbsensiOpen(false)}
        onFetchRange={handleFetchAttendanceRange}
        onDeleteRange={handleDeleteAttendanceRange}
        onImportDocs={handleImportAttendanceDocs}
        onShowToast={showToast}
        t={t}
      />

      <RekapNilaiModal
        open={rekapNilaiOpen}
        students={state.students}
        className={activeClass?.name || 'KelasKu'}
        onClose={() => setRekapNilaiOpen(false)}
        onFetchNilaiRange={handleFetchNilaiRange}
        t={t}
      />

      <SettingsModal
        open={settingsOpen}
        state={state}
        activeClassName={activeClass?.name || null}
        onClose={() => setSettingsOpen(false)}
        onImportState={(parsed) => {
          updateState((prev) => {
            const rows = typeof parsed.rows === 'number' ? parsed.rows : prev.rows;
            const cols = typeof parsed.cols === 'number' ? parsed.cols : prev.cols;
            return {
              ...prev,
              students: Array.isArray(parsed.students) ? parsed.students : prev.students,
              seats: initSeats(rows, cols, Array.isArray(parsed.seats) ? parsed.seats : prev.seats),
              rows,
              cols,
              pov: parsed.pov === 'student' ? 'student' : 'teacher',
              teacherDeskPos: normalizeTeacherDeskPos(parsed.teacherDeskPos),
              pickerHistory: Array.isArray(parsed.pickerHistory) ? parsed.pickerHistory : [],
              pickerAllowRepeat: Boolean(parsed.pickerAllowRepeat),
            };
          });
        }}
        onSetBackground={handleSetBackground}
        onClearBackground={handleClearBackground}
        onTogglePov={() =>
          updateState((prev) => ({ ...prev, pov: prev.pov === 'teacher' ? 'student' : 'teacher' }))
        }
        onClearLocalCache={() => void handleClearLocalCache()}
        onShowToast={showToast}
        t={t}
      />

      {isSuperAdmin && (
        <SuperAdminModal
          open={superAdminOpen}
          currentUser={user}
          systemConfig={systemConfig}
          demoUsers={demoRef.current?.demoUsers}
          demoClasses={demoRef.current?.demoSaClasses}
          demoLogs={demoRef.current?.demoLogs}
          demoClassDetail={demoClassDetail}
          onClose={() => setSuperAdminOpen(false)}
          onSystemConfigUpdated={setSystemConfig}
          onRequestConfirm={requestConfirm}
          onShowToast={showToast}
          t={t}
        />
      )}

      <ConfirmDialog
        options={confirmOpts}
        onConfirm={() => handleConfirmResolve(true)}
        onCancel={() => handleConfirmResolve(false)}
      />
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <KelasKuApp />
    </ErrorBoundary>
  );
}
