export type Gender = 'male' | 'female';
export type StudentStatus = 'present' | 'absent';
export type AttendanceStatus = 'H' | 'S' | 'I' | 'A';
export type ThemeMode = 'light' | 'dark';
export type LangCode = 'en' | 'id' | 'ja';
export type PovMode = 'teacher' | 'student';
export type TeacherDeskPos =
  | 'front-left'
  | 'front-center'
  | 'front-right'
  | 'back-left'
  | 'back-center'
  | 'back-right';
export type SyncStatus = 'synced' | 'syncing' | 'error' | 'offline';
export type ActivityLogType =
  | 'login'
  | 'logout'
  | 'class_create'
  | 'class_delete'
  | 'attendance'
  | 'shuffle'
  | 'student_add'
  | 'student_delete'
  | 'admin';

export interface Student {
  id: string;
  name: string;
  gender: Gender;
  status: StudentStatus;
}

export interface Seat {
  studentId: string | null;
  locked: boolean;
  disabled: boolean;
}

export interface PickerHistoryEntry {
  id?: string;
  name: string;
  gender: Gender;
  time: string;
}

export interface KelasKuState {
  students: Student[];
  seats: Seat[];
  rows: number;
  cols: number;
  theme: ThemeMode;
  lang: LangCode;
  pov: PovMode;
  teacherDeskPos: TeacherDeskPos;
  pickerHistory: PickerHistoryEntry[];
  pickerAllowRepeat: boolean;
  bgImage: string | null;
}

export interface ClassMeta {
  id: string;
  name: string;
  studentCount: number;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface AttendanceDoc {
  date: string;
  records: Record<string, AttendanceStatus>;
}

export interface NilaiDoc {
  date: string;
  type: 'monday' | 'weekday';
  week: number;
  scores: Record<string, number>;
}

export interface SystemConfig {
  maintenanceMode: boolean;
  maxClassesPerUser: number;
  maxStudentsPerClass: number;
  updatedAt?: Date | null;
  updatedBy?: string;
}

export interface AdminUserSummary {
  uid: string;
  displayName: string;
  email: string;
  role: 'superadmin' | 'user';
  createdAt: Date | null;
  lastLoginAt: Date | null;
  classCount: number;
  studentCount: number;
}

export interface SuperAdminClassSummary {
  uid: string;
  userName: string;
  classId: string;
  name: string;
  studentCount: number;
  updatedAt: Date | null;
}

export interface SuperAdminClassDetail {
  uid: string;
  classId: string;
  userName: string;
  className: string;
  students: Student[];
  rows: number;
  cols: number;
  attendanceDocs: AttendanceDoc[];
  nilaiDocs: NilaiDoc[];
}

export interface ActivityLogEntry {
  id: string;
  uid: string;
  displayName: string;
  email: string;
  type: ActivityLogType;
  detail: Record<string, string | number | boolean>;
  ts: Date | null;
}

export interface AdminRecordItem {
  uid: string;
  displayName: string;
  email: string;
  role: 'superadmin' | 'user';
}

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info' | 'warning';
}

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
}

export interface AppUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  isDemo?: boolean;
}
