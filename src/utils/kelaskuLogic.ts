import { DEFAULT_STUDENTS } from '../data/kelaskuData';
import type {
  AttendanceDoc,
  AttendanceStatus,
  Gender,
  KelasKuState,
  LangCode,
  PovMode,
  Seat,
  Student,
  TeacherDeskPos,
  ThemeMode,
} from '../types/kelasku';

export function cryptoRandInt(max: number): number {
  if (max <= 1) return 0;
  const arr = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / max) * max;
  let val: number;
  do {
    globalThis.crypto.getRandomValues(arr);
    val = arr[0];
  } while (val >= limit);
  return val % max;
}

export function cryptoShuffle<T>(arr: readonly T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = cryptoRandInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function generateId(): string {
  const bytes = new Uint8Array(4);
  globalThis.crypto.getRandomValues(bytes);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `stu_${Date.now()}_${hex}`;
}

export function todayStr(now: Date = new Date()): string {
  return now.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
}

export function currentMonthRangeWIB(now: Date = new Date()): { from: string; to: string } {
  const nowWIB = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
  const firstDay = new Date(nowWIB.getFullYear(), nowWIB.getMonth(), 1).toLocaleDateString('en-CA', {
    timeZone: 'Asia/Jakarta',
  });
  const lastDay = new Date(nowWIB.getFullYear(), nowWIB.getMonth() + 1, 0).toLocaleDateString(
    'en-CA',
    { timeZone: 'Asia/Jakarta' }
  );
  return { from: firstDay, to: lastDay };
}

export function slugifyName(str: string): string {
  return (
    (str || 'kelas')
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 40) || 'kelas'
  );
}

export function formatDateDisplay(dateStr: string, lang: LangCode): string {
  if (!dateStr) return '';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString(lang === 'id' ? 'id-ID' : lang === 'ja' ? 'ja-JP' : 'en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function getDayType(dateStr: string): 'monday' | 'weekday' | null {
  if (!dateStr) return null;
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  const day = d.getDay();
  if (day === 0 || day === 6) return null;
  if (day === 1) return 'monday';
  return 'weekday';
}

export function getWeekNumber(dateStr: string): number {
  const d = new Date(`${dateStr}T00:00:00`);
  const startOfYear = new Date(d.getFullYear(), 0, 1);
  const diff = d.getTime() - startOfYear.getTime();
  return Math.max(1, Math.min(54, Math.ceil((diff / 86400000 + startOfYear.getDay() + 1) / 7)));
}

export function calcAvg(
  scores: Array<number | undefined | null>,
  inclZero: boolean,
  totalDates?: number
): string | null {
  const existing = scores.filter((v): v is number => v !== undefined && v !== null);
  if (existing.length === 0) return null;
  const sum = existing.reduce((a, b) => a + b, 0);
  const divisor = inclZero && totalDates ? totalDates : existing.length;
  if (divisor === 0) return null;
  return (sum / divisor).toFixed(1);
}

export function scoreColor(avg: number | null): string {
  if (avg === null || Number.isNaN(avg)) return 'var(--text-muted)';
  if (avg >= 85) return '#16a34a';
  if (avg >= 70) return '#2563eb';
  if (avg >= 55) return '#d97706';
  return '#dc2626';
}

export function makeSeat(overrides: Partial<Seat> = {}): Seat {
  return { studentId: null, locked: false, disabled: false, ...overrides };
}

export function initSeats(rows: number, cols: number, existing: Seat[] = []): Seat[] {
  const total = rows * cols;
  const next: Seat[] = [];
  for (let i = 0; i < total; i++) {
    next.push(existing[i] ? { ...existing[i] } : makeSeat());
  }
  return next;
}

const VALID_TEACHER_DESK_POS = new Set<TeacherDeskPos>([
  'front-left',
  'front-center',
  'front-right',
  'back-left',
  'back-center',
  'back-right',
]);

export function normalizeTeacherDeskPos(val: unknown): TeacherDeskPos {
  if (typeof val === 'string' && VALID_TEACHER_DESK_POS.has(val as TeacherDeskPos)) {
    return val as TeacherDeskPos;
  }
  return 'front-left';
}

export function getVisualTeacherDeskPos(
  pos: TeacherDeskPos,
  pov: PovMode
): { edge: 'top' | 'bottom'; align: 'left' | 'center' | 'right' } {
  const [roomEdge, roomAlign] = normalizeTeacherDeskPos(pos).split('-') as [
    'front' | 'back',
    'left' | 'center' | 'right',
  ];
  if (pov === 'student') {
    return {
      edge: roomEdge === 'front' ? 'top' : 'bottom',
      align: roomAlign,
    };
  }
  // Teacher POV rotates room 180 degrees: front is bottom, left <-> right
  return {
    edge: roomEdge === 'front' ? 'bottom' : 'top',
    align: roomAlign === 'left' ? 'right' : roomAlign === 'right' ? 'left' : 'center',
  };
}

export function fromVisualTeacherDeskPos(
  edge: 'top' | 'bottom',
  align: 'left' | 'center' | 'right',
  pov: PovMode
): TeacherDeskPos {
  if (pov === 'student') {
    const roomEdge = edge === 'top' ? 'front' : 'back';
    return `${roomEdge}-${align}` as TeacherDeskPos;
  }
  const roomEdge = edge === 'bottom' ? 'front' : 'back';
  const roomAlign = align === 'left' ? 'right' : align === 'right' ? 'left' : 'center';
  return `${roomEdge}-${roomAlign}` as TeacherDeskPos;
}

export function moveTeacherDeskVisual(
  pos: TeacherDeskPos,
  pov: PovMode,
  action: 'left' | 'center' | 'right' | 'toggle-edge'
): TeacherDeskPos {
  const visual = getVisualTeacherDeskPos(pos, pov);
  if (action === 'toggle-edge') {
    return fromVisualTeacherDeskPos(visual.edge === 'top' ? 'bottom' : 'top', visual.align, pov);
  }
  return fromVisualTeacherDeskPos(visual.edge, action, pov);
}

export function buildFreshState(theme: ThemeMode = 'light', lang: LangCode = 'id'): KelasKuState {
  return {
    students: [],
    seats: initSeats(4, 5),
    rows: 4,
    cols: 5,
    theme,
    lang,
    pov: 'teacher',
    teacherDeskPos: 'front-left',
    pickerHistory: [],
    pickerAllowRepeat: false,
    bgImage: null,
  };
}

export function buildSeededState(theme: ThemeMode = 'light', lang: LangCode = 'id'): KelasKuState {
  const students: Student[] = DEFAULT_STUDENTS.map((s) => ({
    id: generateId(),
    name: s.name,
    gender: s.gender,
    status: 'present',
  }));
  const seats = initSeats(4, 5);
  students.forEach((student, i) => {
    if (seats[i]) seats[i].studentId = student.id;
  });
  return {
    students,
    seats,
    rows: 4,
    cols: 5,
    theme,
    lang,
    pov: 'teacher',
    teacherDeskPos: 'front-left',
    pickerHistory: [],
    pickerAllowRepeat: false,
    bgImage: null,
  };
}

export function computeFormasi(rows: number, cols: number, seats: Seat[], pov: PovMode): string {
  const counts: number[] = [];
  for (let r = 0; r < rows; r++) {
    let count = 0;
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      if (seats[idx] && !seats[idx].disabled) count++;
    }
    counts.push(count);
  }
  const display = pov === 'student' ? counts : [...counts].reverse();
  return display.join('-');
}

export function shuffleSeatsPure(
  students: Student[],
  seats: Seat[],
  shuffler: <T>(arr: readonly T[]) => T[] = cryptoShuffle
): { nextSeats: Seat[]; lockedCount: number; shuffledCount: number } {
  const present = students.filter((s) => s.status === 'present');
  const presentIds = new Set(present.map((s) => s.id));

  // Always clear absent or removed students from seats (even if locked)
  const nextSeats = seats.map((s) => {
    if (s.disabled || (s.studentId && !presentIds.has(s.studentId))) {
      return { ...s, studentId: null, locked: false };
    }
    return { ...s };
  });

  if (present.length === 0) {
    return { nextSeats, lockedCount: 0, shuffledCount: 0 };
  }

  const freeSeatIndices = nextSeats
    .map((s, i) => (!s.locked && !s.disabled ? i : -1))
    .filter((i) => i >= 0);

  freeSeatIndices.forEach((i) => {
    nextSeats[i].studentId = null;
  });

  const lockedStudentIds = new Set(
    nextSeats.filter((s) => s.locked && s.studentId).map((s) => s.studentId as string)
  );
  const availableStudents = present.filter((s) => !lockedStudentIds.has(s.id));
  const shuffled = shuffler(availableStudents);

  shuffled.forEach((student, idx) => {
    if (freeSeatIndices[idx] !== undefined) {
      nextSeats[freeSeatIndices[idx]].studentId = student.id;
    }
  });

  return {
    nextSeats,
    lockedCount: lockedStudentIds.size,
    shuffledCount: Math.min(shuffled.length, freeSeatIndices.length),
  };
}

/**
 * Pure seat swapper / mover for drag-and-drop and 2-tap menu swaps:
 * - Swaps two occupied seats atomically (each student's `locked` flag travels with them)
 * - Moves a student into an open empty seat (student's `locked` flag travels; emptied origin unlocks)
 * - Rejects disabled seats, empty source seats, identical indices, or out-of-bounds indices.
 */
export function swapSeatsPure(
  seats: Seat[],
  fromIdx: number,
  toIdx: number
): {
  nextSeats: Seat[];
  changed: boolean;
  action: 'swap' | 'move' | 'none';
  movedStudentId: string | null;
  swappedStudentId: string | null;
} {
  if (
    fromIdx === toIdx ||
    fromIdx < 0 ||
    toIdx < 0 ||
    fromIdx >= seats.length ||
    toIdx >= seats.length
  ) {
    return {
      nextSeats: seats,
      changed: false,
      action: 'none',
      movedStudentId: null,
      swappedStudentId: null,
    };
  }

  const fromSeat = seats[fromIdx];
  const toSeat = seats[toIdx];

  if (!fromSeat || !toSeat || fromSeat.disabled || toSeat.disabled || !fromSeat.studentId) {
    return {
      nextSeats: seats,
      changed: false,
      action: 'none',
      movedStudentId: null,
      swappedStudentId: null,
    };
  }

  const nextSeats = seats.map((s) => ({ ...s }));
  const isSwap = Boolean(toSeat.studentId);

  nextSeats[toIdx] = {
    ...toSeat,
    studentId: fromSeat.studentId,
    locked: fromSeat.locked,
  };
  nextSeats[fromIdx] = {
    ...fromSeat,
    studentId: toSeat.studentId,
    locked: isSwap ? toSeat.locked : false,
  };

  return {
    nextSeats,
    changed: true,
    action: isSwap ? 'swap' : 'move',
    movedStudentId: fromSeat.studentId,
    swappedStudentId: toSeat.studentId,
  };
}

/**
 * Pure reconciler that guarantees student presence status and seating chart
 * stay strictly in sync with attendance records:
 * - 'H' -> status 'present' (assigned to an open seat if not already seated)
 * - 'S' | 'I' | 'A' -> status 'absent' (removed from any seat, even if locked)
 * - Already-seated present students keep their existing seats.
 */
export function syncAttendanceToSeating(
  students: Student[],
  seats: Seat[],
  records: Record<string, AttendanceStatus>
): {
  nextStudents: Student[];
  nextSeats: Seat[];
  changed: boolean;
  presentCount: number;
  absentCount: number;
} {
  let changed = false;

  const nextStudents: Student[] = students.map((s) => {
    const code = records[s.id];
    if (!code) return s;
    const nextStatus = code === 'H' ? ('present' as const) : ('absent' as const);
    if (nextStatus !== s.status) {
      changed = true;
      return { ...s, status: nextStatus };
    }
    return s;
  });

  const presentIds = new Set(
    nextStudents.filter((s) => s.status === 'present').map((s) => s.id)
  );

  const seenSeated = new Set<string>();
  const nextSeats: Seat[] = seats.map((seat) => {
    if (seat.disabled) {
      if (seat.studentId !== null || seat.locked) {
        changed = true;
        return { ...seat, studentId: null, locked: false };
      }
      return { ...seat };
    }
    if (seat.studentId) {
      if (!presentIds.has(seat.studentId) || seenSeated.has(seat.studentId)) {
        changed = true;
        return { ...seat, studentId: null, locked: false };
      }
      seenSeated.add(seat.studentId);
    }
    return { ...seat };
  });

  nextStudents
    .filter((s) => s.status === 'present' && !seenSeated.has(s.id))
    .forEach((stu) => {
      const idx = nextSeats.findIndex((seat) => !seat.disabled && !seat.studentId);
      if (idx >= 0) {
        nextSeats[idx] = { ...nextSeats[idx], studentId: stu.id };
        seenSeated.add(stu.id);
        changed = true;
      }
    });

  return {
    nextStudents,
    nextSeats,
    changed,
    presentCount: presentIds.size,
    absentCount: nextStudents.length - presentIds.size,
  };
}

export function syncStudentsBulk(
  current: KelasKuState,
  rawLines: string,
  maxStudents: number = 200,
  genderOverrides: Record<string, Gender> = {}
): {
  nextState: KelasKuState;
  addedCount: number;
  removedCount: number;
  truncated: boolean;
} {
  const parsedLines = rawLines
    .split('\n')
    .map((l) => l.trim().slice(0, 80))
    .filter(Boolean);

  const truncated = parsedLines.length > maxStudents;
  const lines = parsedLines.slice(0, maxStudents);

  const normalizedOverrides: Record<string, Gender> = {};
  Object.entries(genderOverrides).forEach(([k, v]) => {
    normalizedOverrides[k.trim().toLowerCase()] = v;
  });

  const existingByName: Record<string, Student> = {};
  current.students.forEach((s) => {
    existingByName[s.name.toLowerCase()] = { ...s };
  });

  const newStudentList: Student[] = [];
  let addedCount = 0;

  lines.forEach((name) => {
    const key = name.toLowerCase();
    const aiGender = normalizedOverrides[key];
    if (existingByName[key]) {
      const existing = existingByName[key];
      if (aiGender) existing.gender = aiGender;
      newStudentList.push(existing);
      delete existingByName[key];
    } else {
      newStudentList.push({
        id: generateId(),
        name,
        gender: aiGender || 'male',
        status: 'present',
      });
      addedCount++;
    }
  });

  const removedIds = new Set(Object.values(existingByName).map((s) => s.id));
  const removedCount = removedIds.size;

  let nextRows = current.rows;
  let nextCols = current.cols;
  let nextSeats = current.seats.map((seat) => ({
    ...seat,
    studentId: seat.studentId && removedIds.has(seat.studentId) ? null : seat.studentId,
  }));

  const assignedIds = new Set(nextSeats.map((s) => s.studentId).filter(Boolean));
  const unassigned = newStudentList.filter((s) => s.status === 'present' && !assignedIds.has(s.id));
  const emptySeats = nextSeats
    .map((seat, i) => ({ seat, i }))
    .filter(({ seat }) => !seat.disabled && !seat.studentId);

  unassigned.forEach((student, idx) => {
    if (emptySeats[idx]) {
      nextSeats[emptySeats[idx].i].studentId = student.id;
    }
  });

  const totalSeats = nextRows * nextCols;
  if (newStudentList.length > totalSeats) {
    nextCols = Math.min(12, Math.ceil(newStudentList.length / nextRows));
    if (nextRows * nextCols < newStudentList.length) {
      nextRows = Math.min(10, Math.ceil(newStudentList.length / nextCols));
    }
    nextSeats = initSeats(nextRows, nextCols, nextSeats);
    const stillAssigned = new Set(nextSeats.map((s) => s.studentId).filter(Boolean));
    const remUnassigned = newStudentList.filter(
      (s) => s.status === 'present' && !stillAssigned.has(s.id)
    );
    const freeIdx = nextSeats
      .map((s, i) => (!s.disabled && !s.studentId ? i : -1))
      .filter((i) => i >= 0);
    remUnassigned.forEach((student, idx) => {
      if (freeIdx[idx] !== undefined) nextSeats[freeIdx[idx]].studentId = student.id;
    });
  }

  return {
    nextState: {
      ...current,
      students: newStudentList,
      seats: nextSeats,
      rows: nextRows,
      cols: nextCols,
    },
    addedCount,
    removedCount,
    truncated,
  };
}

/**
 * Backward-compatible extractor for attendance documents:
 * supports both new structured `{ _date, records: { stuId: 'H' } }`
 * and legacy flat `{ _date, stuId: 'H' }`.
 */
export function extractAttendanceRecords(
  raw: Record<string, unknown>
): Record<string, AttendanceStatus> {
  const valid = new Set<AttendanceStatus>(['H', 'S', 'I', 'A']);
  const out: Record<string, AttendanceStatus> = {};
  const source =
    raw.records && typeof raw.records === 'object' && !Array.isArray(raw.records)
      ? (raw.records as Record<string, unknown>)
      : raw;

  Object.entries(source).forEach(([k, v]) => {
    if (k.startsWith('_') || k === 'updatedAt' || k === 'records') return;
    if (typeof v === 'string' && valid.has(v as AttendanceStatus)) {
      out[k] = v as AttendanceStatus;
    }
  });
  return out;
}

/**
 * Backward-compatible extractor for nilai documents:
 * supports both new structured `{ _date, _type, _week, scores: { stuId: 90 } }`
 * and legacy flat `{ _date, _type, _week, stuId: 90 }`.
 */
export function extractNilaiScores(raw: Record<string, unknown>): Record<string, number> {
  const out: Record<string, number> = {};
  const source =
    raw.scores && typeof raw.scores === 'object' && !Array.isArray(raw.scores)
      ? (raw.scores as Record<string, unknown>)
      : raw;

  Object.entries(source).forEach(([k, v]) => {
    if (k.startsWith('_') || k === 'updatedAt' || k === 'scores') return;
    if (typeof v === 'number' && Number.isFinite(v)) {
      out[k] = Math.min(100, Math.max(0, Math.round(v)));
    }
  });
  return out;
}

export function generateAttendanceCSV(students: Student[], docs: AttendanceDoc[]): string {
  const sortedDocs = [...docs].sort((a, b) => a.date.localeCompare(b.date));
  const dates = sortedDocs.map((d) => d.date);
  const attByDate: Record<string, Record<string, AttendanceStatus>> = {};
  sortedDocs.forEach((d) => {
    attByDate[d.date] = d.records;
  });

  let csv = `Nama,${dates.join(',')},Hadir,Sakit,Izin,Alpa\n`;
  students.forEach((s) => {
    let totH = 0;
    let totS = 0;
    let totI = 0;
    let totA = 0;
    const cells = dates.map((d) => {
      const st = attByDate[d]?.[s.id] || '–';
      if (st === 'H') totH++;
      else if (st === 'S') totS++;
      else if (st === 'I') totI++;
      else if (st === 'A') totA++;
      return st;
    });
    const escaped = s.name.replace(/"/g, '""');
    const safeName = s.name.includes(',') || s.name.includes('"') ? `"${escaped}"` : escaped;
    csv += `${safeName},${cells.join(',')},${totH},${totS},${totI},${totA}\n`;
  });
  return csv;
}

export function parseAttendanceCSV(
  csvText: string,
  students: Student[]
): Record<string, Record<string, AttendanceStatus>> {
  const cleanText = csvText.replace(/^\uFEFF/, '');
  const lines = cleanText
    .trim()
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return {};

  const headerCols = lines[0].split(',').map((c) => c.trim());
  const dates = headerCols
    .slice(1, Math.max(1, headerCols.length - 4))
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d));

  const nameMap: Record<string, string> = {};
  students.forEach((s) => {
    nameMap[s.name.trim().toLowerCase()] = s.id;
  });

  const attByDate: Record<string, Record<string, AttendanceStatus>> = {};
  dates.forEach((d) => {
    attByDate[d] = {};
  });

  for (let i = 1; i < lines.length; i++) {
    let cols: string[];
    if (lines[i].startsWith('"')) {
      let endQuote = 1;
      while (endQuote < lines[i].length) {
        if (lines[i][endQuote] === '"' && lines[i][endQuote + 1] === '"') {
          endQuote += 2;
        } else if (lines[i][endQuote] === '"') {
          break;
        } else {
          endQuote++;
        }
      }
      const name = lines[i].substring(1, endQuote).replace(/""/g, '"');
      const rest = lines[i].substring(endQuote + 2);
      cols = [name, ...rest.split(',')];
    } else {
      cols = lines[i].split(',');
    }

    const name = (cols[0] || '').trim();
    const sid = nameMap[name.toLowerCase()];
    if (!sid) continue;

    for (let j = 0; j < dates.length; j++) {
      const status = (cols[j + 1] || '').trim().toUpperCase();
      if (status === 'H' || status === 'S' || status === 'I' || status === 'A') {
        attByDate[dates[j]][sid] = status;
      }
    }
  }

  return attByDate;
}

export function sanitizeText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}
