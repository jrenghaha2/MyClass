import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BOOTSTRAP_SUPERADMIN_EMAILS,
  db,
  handleFirestoreError,
  INITIAL_SUPERADMIN_UID,
  OperationType,
} from '../config/firebase';
import type {
  ActivityLogEntry,
  ActivityLogType,
  AdminRecordItem,
  AdminUserSummary,
  AppUser,
  AttendanceDoc,
  AttendanceStatus,
  ClassMeta,
  KelasKuState,
  NilaiDoc,
  SuperAdminClassDetail,
  SuperAdminClassSummary,
  SystemConfig,
} from '../types/kelasku';
import {
  extractAttendanceRecords,
  extractNilaiScores,
  getWeekNumber,
  normalizeTeacherDeskPos,
  sanitizeText,
} from '../utils/kelaskuLogic';

function toDateSafe(ts: unknown): Date | null {
  if (!ts) return null;
  if (ts instanceof Timestamp) return ts.toDate();
  if (typeof (ts as { toDate?: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate();
  }
  return null;
}

export const DEFAULT_SYSTEM_CONFIG: SystemConfig = {
  maintenanceMode: false,
  maxClassesPerUser: 10,
  maxStudentsPerClass: 50,
};

export async function ensureUserDocument(user: AppUser): Promise<void> {
  if (user.isDemo || !user.emailVerified) return;
  const path = `users/${user.uid}`;
  try {
    const payload: Record<string, unknown> = {
      email: sanitizeText(user.email || '', 180),
      displayName: sanitizeText(user.displayName || user.email || '', 120),
      lastLoginAt: serverTimestamp(),
    };
    if (user.photoURL) {
      payload.photoURL = sanitizeText(user.photoURL, 500);
    }
    await setDoc(doc(db, 'users', user.uid), payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function checkAndSetSuperAdmin(user: AppUser): Promise<boolean> {
  if (user.isDemo) return true;
  if (!user.emailVerified) return false;

  const normalizedEmail = (user.email || '').trim().toLowerCase();
  const isBootstrap =
    user.uid === INITIAL_SUPERADMIN_UID ||
    (normalizedEmail !== '' && BOOTSTRAP_SUPERADMIN_EMAILS.includes(normalizedEmail));

  const path = `admins/${user.uid}`;
  const adminRef = doc(db, 'admins', user.uid);

  try {
    const snap = await getDoc(adminRef);
    if (!snap.exists()) {
      if (isBootstrap) {
        await setDoc(adminRef, {
          role: 'superadmin',
          displayName: sanitizeText(user.displayName || user.email || '', 120),
          email: sanitizeText(user.email || '', 180),
          createdAt: serverTimestamp(),
        });
        return true;
      }
      return false;
    }

    const data = snap.data();
    const isAdmin = data.role === 'superadmin' || isBootstrap;

    if (isAdmin) {
      const updates: Record<string, unknown> = {};
      const nextName = sanitizeText(user.displayName || '', 120);
      const nextEmail = sanitizeText(user.email || '', 180);
      if (nextName !== (data.displayName || '')) updates.displayName = nextName;
      if (nextEmail !== (data.email || '')) updates.email = nextEmail;
      if (isBootstrap && data.role !== 'superadmin') updates.role = 'superadmin';
      if (Object.keys(updates).length > 0) {
        updates.updatedAt = serverTimestamp();
        await updateDoc(adminRef, updates);
      }
    }

    return isAdmin;
  } catch (error) {
    console.warn('[SA] checkAndSetSuperAdmin error:', error);
    return isBootstrap;
  }
}

export async function fetchSystemConfig(): Promise<SystemConfig> {
  const path = 'system/config';
  try {
    const snap = await getDoc(doc(db, 'system', 'config'));
    if (!snap.exists()) return { ...DEFAULT_SYSTEM_CONFIG };
    const d = snap.data();
    return {
      maintenanceMode: Boolean(d.maintenanceMode),
      maxClassesPerUser:
        typeof d.maxClassesPerUser === 'number'
          ? Math.max(1, Math.min(50, d.maxClassesPerUser))
          : 10,
      maxStudentsPerClass:
        typeof d.maxStudentsPerClass === 'number'
          ? Math.max(1, Math.min(200, d.maxStudentsPerClass))
          : 50,
      updatedAt: toDateSafe(d.updatedAt),
      updatedBy: typeof d.updatedBy === 'string' ? d.updatedBy : undefined,
    };
  } catch {
    return { ...DEFAULT_SYSTEM_CONFIG };
  }
}

export async function saveSystemConfig(
  config: Pick<SystemConfig, 'maintenanceMode' | 'maxClassesPerUser' | 'maxStudentsPerClass'>,
  adminUid: string
): Promise<void> {
  const path = 'system/config';
  try {
    await setDoc(doc(db, 'system', 'config'), {
      maintenanceMode: Boolean(config.maintenanceMode),
      maxClassesPerUser: Math.max(1, Math.min(50, Math.round(config.maxClassesPerUser))),
      maxStudentsPerClass: Math.max(1, Math.min(200, Math.round(config.maxStudentsPerClass))),
      updatedAt: serverTimestamp(),
      updatedBy: sanitizeText(adminUid, 128),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchUserClasses(uid: string): Promise<ClassMeta[]> {
  const path = `users/${uid}/classes`;
  try {
    const q = query(collection(db, 'users', uid, 'classes'), orderBy('createdAt', 'asc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name || ''),
        studentCount: Number(data.studentCount || 0),
        createdAt: toDateSafe(data.createdAt),
        updatedAt: toDateSafe(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createUserClass(
  uid: string,
  name: string,
  initialState: KelasKuState
): Promise<string> {
  const path = `users/${uid}/classes`;
  const cleanName = sanitizeText(name, 80);
  try {
    const classRef = await addDoc(collection(db, 'users', uid, 'classes'), {
      name: cleanName,
      studentCount: initialState.students.length,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'users', uid, 'classes', classRef.id, 'data', 'state'), {
      students: initialState.students.slice(0, 200),
      seats: initialState.seats.slice(0, 150),
      rows: initialState.rows,
      cols: initialState.cols,
      theme: initialState.theme,
      lang: initialState.lang,
      pov: initialState.pov,
      teacherDeskPos: normalizeTeacherDeskPos(initialState.teacherDeskPos),
      pickerHistory: initialState.pickerHistory.slice(0, 300),
      pickerAllowRepeat: initialState.pickerAllowRepeat,
      updatedAt: serverTimestamp(),
    });
    return classRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteUserClassCascade(uid: string, classId: string): Promise<void> {
  const path = `users/${uid}/classes/${classId}`;
  try {
    const classRef = doc(db, 'users', uid, 'classes', classId);
    // Delete state doc
    try {
      await deleteDoc(doc(classRef, 'data', 'state'));
    } catch {
      // ignore if missing
    }
    // Delete attendance subcollection in batches
    const attSnap = await getDocs(collection(classRef, 'attendance'));
    if (!attSnap.empty) {
      const b1 = writeBatch(db);
      attSnap.docs.forEach((d) => b1.delete(d.ref));
      await b1.commit();
    }
    // Delete nilai subcollection in batches
    const nilaiSnap = await getDocs(collection(classRef, 'nilai'));
    if (!nilaiSnap.empty) {
      const b2 = writeBatch(db);
      nilaiSnap.docs.forEach((d) => b2.delete(d.ref));
      await b2.commit();
    }
    // Delete class meta document
    await deleteDoc(classRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadClassState(
  uid: string,
  classId: string
): Promise<Partial<KelasKuState> | null> {
  const path = `users/${uid}/classes/${classId}/data/state`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'classes', classId, 'data', 'state'));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      students: Array.isArray(d.students) ? d.students : [],
      seats: Array.isArray(d.seats) ? d.seats : [],
      rows: typeof d.rows === 'number' ? d.rows : 4,
      cols: typeof d.cols === 'number' ? d.cols : 5,
      pov: d.pov === 'student' ? 'student' : 'teacher',
      teacherDeskPos: normalizeTeacherDeskPos(d.teacherDeskPos),
      pickerHistory: Array.isArray(d.pickerHistory) ? d.pickerHistory : [],
      pickerAllowRepeat: Boolean(d.pickerAllowRepeat),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveClassState(
  uid: string,
  classId: string,
  state: KelasKuState
): Promise<void> {
  const path = `users/${uid}/classes/${classId}/data/state`;
  try {
    const stateRef = doc(db, 'users', uid, 'classes', classId, 'data', 'state');
    const classRef = doc(db, 'users', uid, 'classes', classId);
    await setDoc(stateRef, {
      students: state.students.slice(0, 200),
      seats: state.seats.slice(0, 150),
      rows: Math.max(1, Math.min(10, Math.round(state.rows))),
      cols: Math.max(1, Math.min(12, Math.round(state.cols))),
      theme: state.theme,
      lang: state.lang,
      pov: state.pov,
      teacherDeskPos: normalizeTeacherDeskPos(state.teacherDeskPos),
      pickerHistory: state.pickerHistory.slice(0, 300),
      pickerAllowRepeat: Boolean(state.pickerAllowRepeat),
      updatedAt: serverTimestamp(),
    });
    await updateDoc(classRef, {
      studentCount: Math.min(200, state.students.length),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadAttendanceAndNilaiForDate(
  uid: string,
  classId: string,
  date: string
): Promise<{
  attendanceExists: boolean;
  attendance: Record<string, AttendanceStatus>;
  nilai: Record<string, number>;
}> {
  const attPath = `users/${uid}/classes/${classId}/attendance/${date}`;
  try {
    const [attSnap, nilaiSnap] = await Promise.all([
      getDoc(doc(db, 'users', uid, 'classes', classId, 'attendance', date)),
      getDoc(doc(db, 'users', uid, 'classes', classId, 'nilai', date)),
    ]);
    return {
      attendanceExists: attSnap.exists(),
      attendance: attSnap.exists() ? extractAttendanceRecords(attSnap.data()) : {},
      nilai: nilaiSnap.exists() ? extractNilaiScores(nilaiSnap.data()) : {},
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, attPath);
  }
}

export async function saveAttendanceAndNilai(
  uid: string,
  classId: string,
  date: string,
  records: Record<string, AttendanceStatus>,
  dayType: 'monday' | 'weekday' | null,
  scores: Record<string, number>
): Promise<void> {
  const attPath = `users/${uid}/classes/${classId}/attendance/${date}`;
  try {
    await setDoc(doc(db, 'users', uid, 'classes', classId, 'attendance', date), {
      _date: date,
      records,
      updatedAt: serverTimestamp(),
    });

    if (dayType) {
      await setDoc(doc(db, 'users', uid, 'classes', classId, 'nilai', date), {
        _date: date,
        _type: dayType,
        _week: getWeekNumber(date),
        scores,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, attPath);
  }
}

export async function fetchAttendanceRange(
  uid: string,
  classId: string,
  from: string,
  to: string
): Promise<AttendanceDoc[]> {
  const path = `users/${uid}/classes/${classId}/attendance`;
  try {
    const snap = await getDocs(collection(db, 'users', uid, 'classes', classId, 'attendance'));
    return snap.docs
      .filter((d) => d.id !== '_meta' && d.id >= from && d.id <= to)
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((d) => ({
        date: d.id,
        records: extractAttendanceRecords(d.data()),
      }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllAttendanceDocs(uid: string, classId: string): Promise<AttendanceDoc[]> {
  const path = `users/${uid}/classes/${classId}/attendance`;
  try {
    const snap = await getDocs(collection(db, 'users', uid, 'classes', classId, 'attendance'));
    return snap.docs
      .filter((d) => d.id !== '_meta')
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((d) => ({
        date: d.id,
        records: extractAttendanceRecords(d.data()),
      }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteAttendanceRange(
  uid: string,
  classId: string,
  from: string,
  to: string
): Promise<number> {
  const path = `users/${uid}/classes/${classId}/attendance`;
  try {
    const snap = await getDocs(collection(db, 'users', uid, 'classes', classId, 'attendance'));
    const targets = snap.docs.filter((d) => d.id !== '_meta' && d.id >= from && d.id <= to);
    if (targets.length === 0) return 0;
    const batch = writeBatch(db);
    targets.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    return targets.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchNilaiRange(
  uid: string,
  classId: string,
  from: string,
  to: string
): Promise<NilaiDoc[]> {
  const path = `users/${uid}/classes/${classId}/nilai`;
  try {
    const snap = await getDocs(collection(db, 'users', uid, 'classes', classId, 'nilai'));
    return snap.docs
      .filter((d) => d.id >= from && d.id <= to)
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((d) => {
        const data = d.data();
        return {
          date: d.id,
          type: data._type === 'monday' ? 'monday' : 'weekday',
          week: typeof data._week === 'number' ? data._week : getWeekNumber(d.id),
          scores: extractNilaiScores(data),
        };
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveBgToFirestore(uid: string, base64: string): Promise<void> {
  const path = `users/${uid}/bg/image`;
  const CHUNK = 750000;
  const trimmed = base64.trim();
  if (!trimmed || !trimmed.startsWith('data:image/')) {
    throw new Error('Format gambar latar belakang tidak valid.');
  }
  const chunks: string[] = [];
  for (let i = 0; i < trimmed.length; i += CHUNK) {
    chunks.push(trimmed.slice(i, i + CHUNK));
  }
  if (chunks.length === 0 || chunks.length > 5) {
    throw new Error('Ukuran gambar terlalu besar untuk disimpan ke Firebase.');
  }
  try {
    await deleteBgFromFirestore(uid);
    const ref = doc(db, 'users', uid, 'bg', 'image');
    const batch = writeBatch(db);
    batch.set(ref, { total: chunks.length, updatedAt: serverTimestamp() });
    chunks.forEach((chunk, i) => {
      batch.set(doc(ref, 'chunks', String(i)), { data: chunk });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadBgFromFirestore(
  uid: string
): Promise<{ ok: true; dataUrl: string | null } | { ok: false }> {
  try {
    const ref = doc(db, 'users', uid, 'bg', 'image');
    const meta = await getDoc(ref);
    if (!meta.exists()) return { ok: true, dataUrl: null };
    const total = Number(meta.data().total || 0);
    if (total < 1 || total > 5) return { ok: true, dataUrl: null };
    const chunkDocs = await Promise.all(
      Array.from({ length: total }, (_, i) => getDoc(doc(ref, 'chunks', String(i))))
    );
    const parts: string[] = [];
    for (const d of chunkDocs) {
      if (!d.exists() || typeof d.data().data !== 'string') return { ok: true, dataUrl: null };
      parts.push(d.data().data);
    }
    const merged = parts.join('');
    return { ok: true, dataUrl: merged.startsWith('data:image/') ? merged : null };
  } catch {
    return { ok: false };
  }
}

export async function deleteBgFromFirestore(uid: string): Promise<void> {
  try {
    const ref = doc(db, 'users', uid, 'bg', 'image');
    const meta = await getDoc(ref);
    if (!meta.exists()) return;
    const total = Math.min(5, Math.max(0, Number(meta.data().total || 0)));
    const batch = writeBatch(db);
    for (let i = 0; i < total; i++) {
      batch.delete(doc(ref, 'chunks', String(i)));
    }
    batch.delete(ref);
    await batch.commit();
  } catch {
    // non-fatal cleanup
  }
}

export async function loadGenderTrainingFromFirestore(
  uid: string
): Promise<{ ok: true; entries: Record<string, 'male' | 'female'> } | { ok: false }> {
  try {
    const ref = doc(db, 'users', uid, 'aiTraining', 'gender');
    const snap = await getDoc(ref);
    if (!snap.exists()) return { ok: true, entries: {} };
    const raw = snap.data().entries;
    const entries: Record<string, 'male' | 'female'> = {};
    if (raw && typeof raw === 'object') {
      Object.entries(raw as Record<string, unknown>)
        .slice(0, 500)
        .forEach(([k, v]) => {
          const key = k.replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 80);
          if (key && (v === 'male' || v === 'female')) {
            entries[key] = v;
          }
        });
    }
    return { ok: true, entries };
  } catch {
    return { ok: false };
  }
}

export async function saveGenderTrainingToFirestore(
  uid: string,
  entries: Record<string, 'male' | 'female'>
): Promise<void> {
  const path = `users/${uid}/aiTraining/gender`;
  const bounded: Record<string, 'male' | 'female'> = {};
  Object.entries(entries)
    .slice(0, 500)
    .forEach(([k, v]) => {
      const key = k.replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 80);
      if (key && (v === 'male' || v === 'female')) {
        bounded[key] = v;
      }
    });
  try {
    await setDoc(doc(db, 'users', uid, 'aiTraining', 'gender'), {
      entries: bounded,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function writeActivityLog(
  user: AppUser,
  type: ActivityLogType,
  detail: Record<string, string | number | boolean> = {}
): Promise<void> {
  if (user.isDemo || !user.emailVerified) return;
  try {
    const boundedDetail: Record<string, string | number | boolean> = {};
    Object.entries(detail)
      .slice(0, 10)
      .forEach(([k, v]) => {
        boundedDetail[k] = typeof v === 'string' ? sanitizeText(v, 120) : v;
      });

    await addDoc(collection(db, 'logs'), {
      uid: sanitizeText(user.uid, 128),
      displayName: sanitizeText(user.displayName || user.email || '', 120),
      email: sanitizeText(user.email || '', 180),
      type,
      detail: boundedDetail,
      ts: serverTimestamp(),
    });
  } catch (error) {
    console.warn('[LOG] writeActivityLog failed:', error);
  }
}

/* ============================================================
   SUPERADMIN QUERIES
============================================================ */

export async function saFetchAllUsers(): Promise<AdminUserSummary[]> {
  const path = 'users';
  try {
    const [usersSnap, adminsSnap] = await Promise.all([
      getDocs(collection(db, 'users')),
      getDocs(collection(db, 'admins')),
    ]);

    const adminMap: Record<string, Record<string, unknown>> = {};
    adminsSnap.docs.forEach((d) => {
      adminMap[d.id] = d.data();
    });

    // Fetch per-user classes in parallel instead of sequential N+1 loop
    const users = await Promise.all(
      usersSnap.docs.map(async (userDoc) => {
        const uid = userDoc.id;
        const uData = userDoc.data();
        const adm = adminMap[uid];

        let classCount = 0;
        let studentCount = 0;
        try {
          const cSnap = await getDocs(collection(db, 'users', uid, 'classes'));
          classCount = cSnap.size;
          cSnap.docs.forEach((cd) => {
            studentCount += Number(cd.data().studentCount || 0);
          });
        } catch {
          // skip unreadable subcollection
        }

        return {
          uid,
          displayName: String(adm?.displayName || uData.displayName || '–'),
          email: String(adm?.email || uData.email || '–'),
          role: adm?.role === 'superadmin' ? ('superadmin' as const) : ('user' as const),
          createdAt: toDateSafe(adm?.createdAt),
          lastLoginAt: toDateSafe(uData.lastLoginAt),
          classCount,
          studentCount,
        };
      })
    );

    users.sort((a, b) => {
      if (a.role === 'superadmin' && b.role !== 'superadmin') return -1;
      if (b.role === 'superadmin' && a.role !== 'superadmin') return 1;
      return a.displayName.localeCompare(b.displayName);
    });

    return users;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saFetchAllClasses(
  users: AdminUserSummary[]
): Promise<SuperAdminClassSummary[]> {
  const allClasses: SuperAdminClassSummary[] = [];
  await Promise.all(
    users.map(async (u) => {
      try {
        const snap = await getDocs(collection(db, 'users', u.uid, 'classes'));
        snap.docs.forEach((d) => {
          const data = d.data();
          allClasses.push({
            uid: u.uid,
            userName: u.displayName || u.email || '–',
            classId: d.id,
            name: String(data.name || '(tanpa nama)'),
            studentCount: Number(data.studentCount || 0),
            updatedAt: toDateSafe(data.updatedAt),
          });
        });
      } catch {
        // skip
      }
    })
  );

  allClasses.sort((a, b) => (b.updatedAt?.getTime() || 0) - (a.updatedAt?.getTime() || 0));
  return allClasses;
}

export async function saFetchClassDetail(
  uid: string,
  classId: string,
  userName: string
): Promise<SuperAdminClassDetail> {
  const path = `users/${uid}/classes/${classId}`;
  try {
    const classRef = doc(db, 'users', uid, 'classes', classId);
    const [clsSnap, stateSnap, attSnap, nilaiSnap] = await Promise.all([
      getDoc(classRef),
      getDoc(doc(classRef, 'data', 'state')),
      getDocs(collection(classRef, 'attendance')),
      getDocs(collection(classRef, 'nilai')),
    ]);

    const clsData = clsSnap.exists() ? clsSnap.data() : {};
    const stateData = stateSnap.exists() ? stateSnap.data() : {};

    const attendanceDocs: AttendanceDoc[] = attSnap.docs
      .filter((d) => d.id !== '_meta')
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((d) => ({
        date: d.id,
        records: extractAttendanceRecords(d.data()),
      }));

    const nilaiDocs: NilaiDoc[] = nilaiSnap.docs
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((d) => {
        const nd = d.data();
        return {
          date: d.id,
          type: nd._type === 'monday' ? 'monday' : 'weekday',
          week: typeof nd._week === 'number' ? nd._week : getWeekNumber(d.id),
          scores: extractNilaiScores(nd),
        };
      });

    return {
      uid,
      classId,
      userName,
      className: String(clsData.name || '(tanpa nama)'),
      students: Array.isArray(stateData.students) ? stateData.students : [],
      rows: typeof stateData.rows === 'number' ? stateData.rows : 0,
      cols: typeof stateData.cols === 'number' ? stateData.cols : 0,
      attendanceDocs,
      nilaiDocs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saSetUserRole(
  targetUser: { uid: string; displayName: string; email: string },
  newRole: 'superadmin' | 'user'
): Promise<void> {
  const path = `admins/${targetUser.uid}`;
  try {
    const ref = doc(db, 'admins', targetUser.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        role: newRole,
        displayName: sanitizeText(targetUser.displayName, 120),
        email: sanitizeText(targetUser.email, 180),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        role: newRole,
        displayName: sanitizeText(targetUser.displayName, 120),
        email: sanitizeText(targetUser.email, 180),
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saFetchAdminList(): Promise<AdminRecordItem[]> {
  const path = 'admins';
  try {
    const q = query(collection(db, 'admins'), where('role', '==', 'superadmin'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: d.id,
        displayName: String(data.displayName || '–'),
        email: String(data.email || '–'),
        role: 'superadmin',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saFetchActivityLogs(maxItems: number = 300): Promise<ActivityLogEntry[]> {
  const path = 'logs';
  try {
    const snap = await getDocs(query(collection(db, 'logs'), limit(maxItems)));
    const logs: ActivityLogEntry[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        uid: String(data.uid || ''),
        displayName: String(data.displayName || ''),
        email: String(data.email || ''),
        type: (data.type || 'login') as ActivityLogType,
        detail:
          data.detail && typeof data.detail === 'object'
            ? (data.detail as Record<string, string | number | boolean>)
            : {},
        ts: toDateSafe(data.ts),
      };
    });
    logs.sort((a, b) => (b.ts?.getTime() || 0) - (a.ts?.getTime() || 0));
    return logs;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saClearAllActivityLogs(): Promise<void> {
  const path = 'logs';
  try {
    let snap = await getDocs(query(collection(db, 'logs'), limit(400)));
    while (!snap.empty) {
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      snap = await getDocs(query(collection(db, 'logs'), limit(400)));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
