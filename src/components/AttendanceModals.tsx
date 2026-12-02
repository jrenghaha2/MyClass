import { useEffect, useRef, useState } from 'react';
import {
  Award,
  CalendarDays,
  Check,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  Loader2,
  Printer,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AttendanceDoc,
  AttendanceStatus,
  LangCode,
  NilaiDoc,
  Student,
} from '../types/kelasku';
import {
  calcAvg,
  currentMonthRangeWIB,
  formatDateDisplay,
  generateAttendanceCSV,
  getDayType,
  getWeekNumber,
  parseAttendanceCSV,
  scoreColor,
  slugifyName,
  todayStr,
} from '../utils/kelaskuLogic';

/* ============================================================
   1. DAILY ATTENDANCE & QUIZ SCORES MODAL
============================================================ */
interface AttendanceModalProps {
  open: boolean;
  students: Student[];
  lang: LangCode;
  onClose: () => void;
  onOpenRekapAbsensi: () => void;
  onOpenRekapNilai: () => void;
  onLoadDate: (date: string) => Promise<{
    attendanceExists: boolean;
    attendance: Record<string, AttendanceStatus>;
    nilai: Record<string, number>;
  }>;
  onSaveDate: (
    date: string,
    records: Record<string, AttendanceStatus>,
    dayType: 'monday' | 'weekday' | null,
    scores: Record<string, number>,
    syncToSeating: boolean
  ) => Promise<void>;
  t: (key: string) => string;
}

const ATT_OPTIONS: Array<{ code: AttendanceStatus; labelKey: string; activeCls: string }> = [
  { code: 'H', labelKey: 'att_hadir', activeCls: 'bg-[#16a34a] text-white border-[#16a34a]' },
  { code: 'S', labelKey: 'att_sakit', activeCls: 'bg-[#d97706] text-white border-[#d97706]' },
  { code: 'I', labelKey: 'att_izin', activeCls: 'bg-[#2563eb] text-white border-[#2563eb]' },
  { code: 'A', labelKey: 'att_alpa', activeCls: 'bg-[#dc2626] text-white border-[#dc2626]' },
];

export function AttendanceModal({
  open,
  students,
  lang,
  onClose,
  onOpenRekapAbsensi,
  onOpenRekapNilai,
  onLoadDate,
  onSaveDate,
  t,
}: AttendanceModalProps) {
  const [date, setDate] = useState(() => todayStr());
  const [records, setRecords] = useState<Record<string, AttendanceStatus>>({});
  const [scores, setScores] = useState<Record<string, string>>({});
  const [syncToSeating, setSyncToSeating] = useState(true);
  const [isDirty, setIsDirty] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const studentsRef = useRef(students);
  studentsRef.current = students;
  const wasOpenRef = useRef(false);

  const dayType = getDayType(date);

  // Always refresh to today's date when reopening modal (prevents stale overnight date)
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      const today = todayStr();
      setDate(today);
      setSyncToSeating(true);
    }
    wasOpenRef.current = open;
  }, [open]);

  // Default sync checkbox ON for today, OFF when inspecting another date (user can still toggle)
  const handleDateChange = (nextDate: string) => {
    setDate(nextDate);
    setSyncToSeating(nextDate === todayStr());
  };

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setIsDirty(false);
    onLoadDate(date)
      .then((res) => {
        if (!active) return;
        const currentStudents = studentsRef.current;
        const nextRec: Record<string, AttendanceStatus> = {};
        currentStudents.forEach((s) => {
          if (res.attendance[s.id]) {
            nextRec[s.id] = res.attendance[s.id];
          } else if (res.attendanceExists) {
            nextRec[s.id] = 'H';
          } else {
            nextRec[s.id] = s.status === 'absent' ? 'A' : 'H';
          }
        });
        const nextScores: Record<string, string> = {};
        currentStudents.forEach((s) => {
          nextScores[s.id] = res.nilai[s.id] !== undefined ? String(res.nilai[s.id]) : '';
        });
        setRecords(nextRec);
        setScores(nextScores);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, date, onLoadDate]);

  if (!open) return null;

  const setAllStatus = (st: AttendanceStatus) => {
    const next: Record<string, AttendanceStatus> = {};
    students.forEach((s) => {
      next[s.id] = st;
    });
    setRecords(next);
    setIsDirty(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const numericScores: Record<string, number> = {};
      if (dayType) {
        Object.entries(scores).forEach(([sid, val]) => {
          const trimmed = val.trim();
          if (trimmed === '') return;
          const num = Number(trimmed);
          if (Number.isFinite(num)) {
            numericScores[sid] = Math.min(100, Math.max(0, Math.round(num)));
          }
        });
      }
      await onSaveDate(date, records, dayType, numericScores, syncToSeating);
      setIsDirty(false);
    } finally {
      setSaving(false);
    }
  };

  const presentDraftCount = students.filter((s) => (records[s.id] || 'H') === 'H').length;
  const absentDraftCount = students.length - presentDraftCount;

  return (
    <div
      className="fixed inset-0 z-[500] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 md:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-att-heading"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[740px] max-h-[90vh] flex flex-col rounded-2xl bg-[var(--bg-card)] border border-[var(--border-primary)] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-primary)]">
          <div className="flex items-center gap-2.5">
            <ClipboardCheck className="w-5 h-5 text-[var(--accent-primary)]" />
            <div>
              <h2 id="modal-att-heading" className="font-display text-xl font-bold text-[var(--text-primary)] leading-tight">
                {t('modal_attendance_title')}
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                {formatDateDisplay(date, lang)}
                {dayType && (
                  <>
                    {' · '}
                    <span className="font-semibold text-[var(--accent-primary)]">
                      {dayType === 'monday' ? t('lbl_quiz_weekly') : t('lbl_quiz_daily')}
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog absensi"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-secondary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Date & Quick Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-5 py-3 bg-[var(--bg-secondary)] border-b border-[var(--border-primary)]">
          <div className="flex items-center gap-2">
            <label htmlFor="att-date-picker" className="text-xs font-semibold text-[var(--text-secondary)]">
              {t('label_att_date')}
            </label>
            <input
              id="att-date-picker"
              type="date"
              value={date}
              onChange={(e) => handleDateChange(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] text-xs font-mono-num text-[var(--text-primary)]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setAllStatus('H')}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] text-xs font-medium text-[#16a34a] cursor-pointer"
            >
              {t('btn_all_hadir')}
            </button>
            <button
              type="button"
              onClick={() => setAllStatus('A')}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] text-xs font-medium text-[#dc2626] cursor-pointer"
            >
              {t('btn_all_alpa')}
            </button>
            <button
              type="button"
              onClick={onOpenRekapAbsensi}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>{t('btn_view_rekap')}</span>
            </button>
            <button
              type="button"
              onClick={onOpenRekapNilai}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] text-xs font-medium text-[var(--accent-primary)] cursor-pointer"
            >
              <Award className="w-3.5 h-3.5" />
              <span>{t('btn_rekap_nilai')}</span>
            </button>
          </div>
        </div>

        {/* Rows */}
        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="flex items-center justify-center py-10 gap-2 text-sm text-[var(--text-muted)]">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Memuat absensi...</span>
            </div>
          ) : students.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)] text-center py-8">
              Belum ada siswa di kelas ini.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-primary)] border border-[var(--border-primary)] rounded-xl overflow-hidden">
              {students.map((s, idx) => {
                const st = records[s.id] || 'H';
                return (
                  <div
                    key={s.id}
                    className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 px-3.5 py-2.5 bg-[var(--bg-card)]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span className="text-xs font-mono-num text-[var(--text-muted)] w-5 text-right shrink-0">
                        {idx + 1}
                      </span>
                      <span className="text-sm font-medium text-[var(--text-primary)] truncate">
                        {s.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1" role="group" aria-label={`Status ${s.name}`}>
                        {ATT_OPTIONS.map((opt) => (
                          <button
                            key={opt.code}
                            type="button"
                            onClick={() => {
                              setRecords((prev) => ({ ...prev, [s.id]: opt.code }));
                              setIsDirty(true);
                            }}
                            title={t(opt.labelKey)}
                            className={`w-8 h-8 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                              st === opt.code
                                ? opt.activeCls
                                : 'bg-[var(--bg-secondary)] border-[var(--border-primary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {opt.code}
                          </button>
                        ))}
                      </div>

                      {dayType && (
                        <input
                          type="number"
                          min={0}
                          max={100}
                          placeholder={t('lbl_nilai_label')}
                          aria-label={`Nilai ${s.name}`}
                          value={scores[s.id] ?? ''}
                          onChange={(e) => {
                            setScores((prev) => ({ ...prev, [s.id]: e.target.value }));
                            setIsDirty(true);
                          }}
                          className="w-16 px-2 py-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-input)] text-xs font-mono-num text-center text-[var(--text-primary)]"
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-5 py-3.5 border-t border-[var(--border-primary)] bg-[var(--bg-secondary)]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <label className="inline-flex items-center gap-2 font-medium text-[var(--text-primary)] cursor-pointer select-none">
              <input
                type="checkbox"
                data-testid="att-sync-seating-checkbox"
                checked={syncToSeating}
                onChange={(e) => setSyncToSeating(e.target.checked)}
                className="rounded accent-[var(--accent-primary)]"
              />
              <span>Sinkronkan ke bangku</span>
            </label>
            <span className="font-mono-num text-[var(--text-muted)]">
              <strong className="text-[#16a34a]">{presentDraftCount} H</strong>
              {' · '}
              <strong className={absentDraftCount > 0 ? 'text-[#dc2626]' : 'text-[var(--text-muted)]'}>
                {absentDraftCount} Tidak hadir
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {isDirty && (
              <span className="text-[11px] font-medium text-[#d97706]">Belum disimpan</span>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
            >
              {t('btn_close')}
            </button>
            <button
              type="button"
              data-testid="btn-save-attendance"
              disabled={saving || loading}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              <span>{t('btn_save_att')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   2. REKAP ABSENSI MODAL (JSON/CSV Export & Import + Print)
============================================================ */
interface RekapAbsensiModalProps {
  open: boolean;
  students: Student[];
  className: string;
  onClose: () => void;
  onFetchRange: (from: string, to: string) => Promise<AttendanceDoc[]>;
  onDeleteRange: (from: string, to: string) => Promise<number>;
  onImportDocs: (recordsByDate: Record<string, Record<string, AttendanceStatus>>) => Promise<void>;
  onShowToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  t: (key: string) => string;
}

export function RekapAbsensiModal({
  open,
  students,
  className,
  onClose,
  onFetchRange,
  onDeleteRange,
  onImportDocs,
  onShowToast,
  t,
}: RekapAbsensiModalProps) {
  const defaultRange = currentMonthRangeWIB();
  const [from, setFrom] = useState(defaultRange.from);
  const [to, setTo] = useState(defaultRange.to);
  const [docs, setDocs] = useState<AttendanceDoc[]>([]);
  const [loading, setLoading] = useState(false);
  const [printActive, setPrintActive] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadData = async (f: string, tDate: string) => {
    setLoading(true);
    try {
      const res = await onFetchRange(f, tDate);
      setDocs(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      loadData(from, to);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const dates = docs.map((d) => d.date);
  const byDate: Record<string, Record<string, AttendanceStatus>> = {};
  docs.forEach((d) => {
    byDate[d.date] = d.records;
  });

  const handleExportCSV = () => {
    if (docs.length === 0) {
      onShowToast(t('rekap_no_data'), 'info');
      return;
    }
    const csv = '\uFEFF' + generateAttendanceCSV(students, docs);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `absensi_${slugifyName(className)}_${from}_${to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onShowToast(t('toast_exported'), 'success');
  };

  const handleExportJSON = () => {
    if (docs.length === 0) {
      onShowToast(t('rekap_no_data'), 'info');
      return;
    }
    const payload = { className, exportedAt: new Date().toISOString(), attendance: docs };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `absensi_${slugifyName(className)}_${from}_${to}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onShowToast(t('toast_exported'), 'success');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      let parsed: Record<string, Record<string, AttendanceStatus>> = {};
      if (file.name.toLowerCase().endsWith('.json')) {
        const json = JSON.parse(text);
        if (Array.isArray(json.attendance)) {
          json.attendance.forEach((item: AttendanceDoc) => {
            if (item && typeof item.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.date)) {
              parsed[item.date] = item.records || {};
            }
          });
        }
      } else {
        parsed = parseAttendanceCSV(text, students);
      }
      const count = Object.keys(parsed).length;
      if (count === 0) {
        onShowToast(t('toast_import_error'), 'error');
        return;
      }
      await onImportDocs(parsed);
      onShowToast(`${t('toast_imported')} (${count} tanggal)`, 'success');
      await loadData(from, to);
    } catch {
      onShowToast(t('toast_import_error'), 'error');
    }
  };

  const handleDelete = async () => {
    const deleted = await onDeleteRange(from, to);
    if (deleted > 0) {
      await loadData(from, to);
    }
  };

  const handlePrint = () => {
    setPrintActive(true);
    setTimeout(() => {
      window.print();
      setPrintActive(false);
    }, 80);
  };

  return (
    <div
      className="fixed inset-0 z-[520] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 md:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="rekap-absensi-heading"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[1040px] max-h-[90vh] flex flex-col rounded-2xl bg-[var(--bg-card)] border border-[var(--border-primary)] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-primary)]">
          <div className="flex items-center gap-2.5">
            <CalendarDays className="w-5 h-5 text-[var(--accent-primary)]" />
            <h2 id="rekap-absensi-heading" className="font-display text-xl font-bold text-[var(--text-primary)]">
              {t('modal_rekap_title')} — {className}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('btn_close')}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-secondary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter & Export Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-5 py-3 bg-[var(--bg-secondary)] border-b border-[var(--border-primary)]">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              aria-label="Dari tanggal"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-input)] text-xs font-mono-num text-[var(--text-primary)]"
            />
            <span className="text-xs text-[var(--text-muted)]">–</span>
            <input
              type="date"
              aria-label="Sampai tanggal"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-input)] text-xs font-mono-num text-[var(--text-primary)]"
            />
            <button
              type="button"
              onClick={() => loadData(from, to)}
              className="px-3 py-1.5 rounded-lg bg-[var(--accent-primary)] text-white text-xs font-semibold cursor-pointer"
            >
              {t('btn_filter')}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportJSON}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>JSON</span>
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{t('btn_import')}</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.json"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t('btn_print')}</span>
            </button>
            <button
              type="button"
              onClick={handleDelete}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-500/30 bg-red-500/10 text-xs font-medium text-[#dc2626] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t('btn_del_date')}</span>
            </button>
          </div>
        </div>

        {/* Printable Table Container */}
        <div
          data-print-active={printActive ? 'true' : undefined}
          className="flex-1 overflow-auto p-5"
        >
          <div className="mb-3">
            <div className="font-display text-lg font-bold text-[var(--text-primary)]">
              {t('modal_rekap_title')} — {className}
            </div>
            <div className="text-xs text-[var(--text-muted)] font-mono-num">
              {from} s/d {to} ({dates.length} hari)
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-10 gap-2 text-sm text-[var(--text-muted)]">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Memuat rekap...</span>
            </div>
          ) : docs.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)] text-center py-10">{t('rekap_no_data')}</p>
          ) : (
            <div className="overflow-x-auto border border-[var(--border-primary)] rounded-xl">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[var(--bg-secondary)] border-b border-[var(--border-primary)]">
                    <th className="sticky left-0 z-10 bg-[var(--bg-secondary)] text-left px-3 py-2 font-semibold text-[var(--text-primary)] min-w-[160px]">
                      {t('col_name')}
                    </th>
                    {dates.map((d) => (
                      <th key={d} className="px-2 py-2 font-mono-num text-[var(--text-secondary)] text-center">
                        {d.slice(5)}
                      </th>
                    ))}
                    <th className="px-2.5 py-2 text-[#16a34a] font-bold text-center">{t('col_total_H')}</th>
                    <th className="px-2.5 py-2 text-[#d97706] font-bold text-center">{t('col_total_S')}</th>
                    <th className="px-2.5 py-2 text-[#2563eb] font-bold text-center">{t('col_total_I')}</th>
                    <th className="px-2.5 py-2 text-[#dc2626] font-bold text-center">{t('col_total_A')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-primary)]">
                  {students.map((s) => {
                    let h = 0;
                    let sk = 0;
                    let iz = 0;
                    let al = 0;
                    return (
                      <tr key={s.id} className="hover:bg-[var(--bg-secondary)]/40">
                        <td className="sticky left-0 bg-[var(--bg-card)] px-3 py-2 font-medium text-[var(--text-primary)] border-r border-[var(--border-primary)]">
                          {s.name}
                        </td>
                        {dates.map((d) => {
                          const code = byDate[d]?.[s.id];
                          if (code === 'H') h++;
                          else if (code === 'S') sk++;
                          else if (code === 'I') iz++;
                          else if (code === 'A') al++;
                          const cls =
                            code === 'H'
                              ? 'text-[#16a34a] font-bold'
                              : code === 'S'
                                ? 'text-[#d97706] font-bold'
                                : code === 'I'
                                  ? 'text-[#2563eb] font-bold'
                                  : code === 'A'
                                    ? 'text-[#dc2626] font-bold'
                                    : 'text-[var(--text-muted)]';
                          return (
                            <td key={d} className={`px-2 py-2 text-center font-mono-num ${cls}`}>
                              {code || '–'}
                            </td>
                          );
                        })}
                        <td className="px-2.5 py-2 text-center font-mono-num font-bold text-[#16a34a]">{h}</td>
                        <td className="px-2.5 py-2 text-center font-mono-num font-bold text-[#d97706]">{sk}</td>
                        <td className="px-2.5 py-2 text-center font-mono-num font-bold text-[#2563eb]">{iz}</td>
                        <td className="px-2.5 py-2 text-center font-mono-num font-bold text-[#dc2626]">{al}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-[var(--bg-secondary)] border-t border-[var(--border-primary)] font-bold">
                    <td className="sticky left-0 bg-[var(--bg-secondary)] px-3 py-2 text-[var(--text-primary)]">
                      {t('row_summary')} (Hadir)
                    </td>
                    {dates.map((d) => {
                      const hadirCount = students.filter((s) => byDate[d]?.[s.id] === 'H').length;
                      return (
                        <td key={d} className="px-2 py-2 text-center font-mono-num text-[#16a34a]">
                          {hadirCount}
                        </td>
                      );
                    })}
                    <td colSpan={4} className="px-2.5 py-2 text-center text-[var(--text-muted)]">
                      {students.length} siswa
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   3. REKAP NILAI MODAL (4 Tabs + Include Zero + Fixed Print)
============================================================ */
interface RekapNilaiModalProps {
  open: boolean;
  students: Student[];
  className: string;
  onClose: () => void;
  onFetchNilaiRange: (from: string, to: string) => Promise<NilaiDoc[]>;
  t: (key: string) => string;
}

export function RekapNilaiModal({
  open,
  students,
  className,
  onClose,
  onFetchNilaiRange,
  t,
}: RekapNilaiModalProps) {
  const defaultRange = currentMonthRangeWIB();
  const [from, setFrom] = useState(defaultRange.from);
  const [to, setTo] = useState(defaultRange.to);
  const [includeZero, setIncludeZero] = useState(false);
  const [tab, setTab] = useState<'siswa' | 'hari' | 'minggu' | 'ringkasan'>('siswa');
  const [docs, setDocs] = useState<NilaiDoc[]>([]);
  const [loading, setLoading] = useState(false);
  const [printActive, setPrintActive] = useState(false);

  const loadData = async (f: string, tDate: string) => {
    setLoading(true);
    try {
      const res = await onFetchNilaiRange(f, tDate);
      setDocs(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      loadData(from, to);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const weeklyDocs = docs.filter((d) => d.type === 'monday');
  const dailyDocs = docs.filter((d) => d.type !== 'monday');

  const weekMap = new Map<number, NilaiDoc[]>();
  docs.forEach((d) => {
    const wk = d.week || getWeekNumber(d.date);
    const list = weekMap.get(wk) || [];
    list.push(d);
    weekMap.set(wk, list);
  });
  const sortedWeeks = Array.from(weekMap.entries()).sort((a, b) => a[0] - b[0]);

  const handlePrint = () => {
    setPrintActive(true);
    setTimeout(() => {
      window.print();
      setPrintActive(false);
    }, 80);
  };

  return (
    <div
      className="fixed inset-0 z-[520] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 md:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="rekap-nilai-heading"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[1040px] max-h-[90vh] flex flex-col rounded-2xl bg-[var(--bg-card)] border border-[var(--border-primary)] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-primary)]">
          <div className="flex items-center gap-2.5">
            <Award className="w-5 h-5 text-[var(--accent-primary)]" />
            <h2 id="rekap-nilai-heading" className="font-display text-xl font-bold text-[var(--text-primary)]">
              {t('modal_rekap_nilai_title')} — {className}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('btn_close')}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-secondary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-5 py-3 bg-[var(--bg-secondary)] border-b border-[var(--border-primary)]">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              aria-label="Dari tanggal nilai"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-input)] text-xs font-mono-num text-[var(--text-primary)]"
            />
            <span className="text-xs text-[var(--text-muted)]">–</span>
            <input
              type="date"
              aria-label="Sampai tanggal nilai"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-input)] text-xs font-mono-num text-[var(--text-primary)]"
            />
            <button
              type="button"
              onClick={() => loadData(from, to)}
              className="px-3 py-1.5 rounded-lg bg-[var(--accent-primary)] text-white text-xs font-semibold cursor-pointer"
            >
              {t('btn_filter')}
            </button>
            <label className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] cursor-pointer ml-1">
              <input
                type="checkbox"
                checked={includeZero}
                onChange={(e) => setIncludeZero(e.target.checked)}
                className="rounded accent-[var(--accent-primary)]"
              />
              <span>{t('lbl_include_zero')}</span>
            </label>
          </div>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t('btn_print')}</span>
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="flex gap-1 px-5 pt-2 border-b border-[var(--border-primary)] bg-[var(--bg-secondary)]" role="tablist">
          {[
            { id: 'siswa' as const, label: t('tab_nilai_siswa') },
            { id: 'hari' as const, label: t('tab_nilai_hari') },
            { id: 'minggu' as const, label: t('tab_nilai_minggu') },
            { id: 'ringkasan' as const, label: t('tab_nilai_ringkasan') },
          ].map((tb) => (
            <button
              key={tb.id}
              type="button"
              role="tab"
              aria-selected={tab === tb.id}
              onClick={() => setTab(tb.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-t-xl border-b-2 cursor-pointer transition-colors ${
                tab === tb.id
                  ? 'border-[var(--accent-primary)] text-[var(--accent-primary)] bg-[var(--bg-card)]'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tb.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div
          data-print-active={printActive ? 'true' : undefined}
          className="flex-1 overflow-auto p-5"
        >
          <div className="mb-3">
            <div className="font-display text-lg font-bold text-[var(--text-primary)]">
              {t('modal_rekap_nilai_title')} — {className}
            </div>
            <div className="text-xs text-[var(--text-muted)] font-mono-num">
              {from} s/d {to} · {docs.length} sesi kuis
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-10 gap-2 text-sm text-[var(--text-muted)]">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Memuat rekap nilai...</span>
            </div>
          ) : docs.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)] text-center py-10">{t('lbl_no_nilai')}</p>
          ) : (
            <>
              {tab === 'siswa' && (
                <div className="overflow-x-auto border border-[var(--border-primary)] rounded-xl">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-[var(--bg-secondary)] border-b border-[var(--border-primary)]">
                        <th className="text-left px-3 py-2 font-semibold text-[var(--text-primary)]">{t('col_name')}</th>
                        <th className="px-3 py-2 text-center font-semibold text-[var(--text-secondary)]">{t('lbl_quiz_daily')}</th>
                        <th className="px-3 py-2 text-center font-semibold text-[var(--text-secondary)]">{t('lbl_quiz_weekly')}</th>
                        <th className="px-3 py-2 text-center font-semibold text-[var(--text-primary)]">{t('lbl_avg')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-primary)]">
                      {students.map((s) => {
                        const dailyAvg = calcAvg(
                          dailyDocs.map((d) => d.scores[s.id]),
                          includeZero,
                          dailyDocs.length
                        );
                        const weeklyAvg = calcAvg(
                          weeklyDocs.map((d) => d.scores[s.id]),
                          includeZero,
                          weeklyDocs.length
                        );
                        const overallAvg = calcAvg(
                          docs.map((d) => d.scores[s.id]),
                          includeZero,
                          docs.length
                        );
                        return (
                          <tr key={s.id} className="hover:bg-[var(--bg-secondary)]/40">
                            <td className="px-3 py-2 font-medium text-[var(--text-primary)]">{s.name}</td>
                            <td
                              className="px-3 py-2 text-center font-mono-num font-semibold"
                              style={{ color: scoreColor(dailyAvg ? Number(dailyAvg) : null) }}
                            >
                              {dailyAvg ?? '–'}
                            </td>
                            <td
                              className="px-3 py-2 text-center font-mono-num font-semibold"
                              style={{ color: scoreColor(weeklyAvg ? Number(weeklyAvg) : null) }}
                            >
                              {weeklyAvg ?? '–'}
                            </td>
                            <td
                              className="px-3 py-2 text-center font-mono-num font-bold"
                              style={{ color: scoreColor(overallAvg ? Number(overallAvg) : null) }}
                            >
                              {overallAvg ?? '–'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {tab === 'hari' && (
                <div className="overflow-x-auto border border-[var(--border-primary)] rounded-xl">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-[var(--bg-secondary)] border-b border-[var(--border-primary)]">
                        <th className="sticky left-0 bg-[var(--bg-secondary)] text-left px-3 py-2 font-semibold text-[var(--text-primary)] min-w-[150px]">
                          {t('col_name')}
                        </th>
                        {docs.map((d) => (
                          <th key={d.date} className="px-2 py-2 text-center font-mono-num text-[var(--text-secondary)]">
                            <div>{d.date.slice(5)}</div>
                            <div className="text-[10px] opacity-75">{d.type === 'monday' ? 'M' : 'H'}</div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-primary)]">
                      {students.map((s) => (
                        <tr key={s.id}>
                          <td className="sticky left-0 bg-[var(--bg-card)] px-3 py-2 font-medium text-[var(--text-primary)] border-r border-[var(--border-primary)]">
                            {s.name}
                          </td>
                          {docs.map((d) => {
                            const val = d.scores[s.id];
                            return (
                              <td
                                key={d.date}
                                className="px-2 py-2 text-center font-mono-num font-semibold"
                                style={{ color: scoreColor(val !== undefined ? val : null) }}
                              >
                                {val !== undefined ? val : '–'}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {tab === 'minggu' && (
                <div className="overflow-x-auto border border-[var(--border-primary)] rounded-xl">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-[var(--bg-secondary)] border-b border-[var(--border-primary)]">
                        <th className="text-left px-3 py-2 font-semibold text-[var(--text-primary)]">{t('col_name')}</th>
                        {sortedWeeks.map(([wk]) => (
                          <th key={wk} className="px-2.5 py-2 text-center font-mono-num text-[var(--text-secondary)]">
                            W{wk}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-primary)]">
                      {students.map((s) => (
                        <tr key={s.id}>
                          <td className="px-3 py-2 font-medium text-[var(--text-primary)]">{s.name}</td>
                          {sortedWeeks.map(([wk, wDocs]) => {
                            const avg = calcAvg(
                              wDocs.map((d) => d.scores[s.id]),
                              includeZero,
                              wDocs.length
                            );
                            return (
                              <td
                                key={wk}
                                className="px-2.5 py-2 text-center font-mono-num font-semibold"
                                style={{ color: scoreColor(avg ? Number(avg) : null) }}
                              >
                                {avg ?? '–'}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {tab === 'ringkasan' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(() => {
                    const allScores = docs.flatMap((d) => Object.values(d.scores));
                    const classAvg = calcAvg(allScores, false);
                    const highest = allScores.length > 0 ? Math.max(...allScores) : null;
                    const lowest = allScores.length > 0 ? Math.min(...allScores) : null;
                    return (
                      <>
                        <div className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-primary)] p-4 text-center">
                          <div className="text-xs text-[var(--text-muted)]">{t('lbl_class_avg')}</div>
                          <div
                            className="font-display text-3xl font-bold mt-1 tabular-nums"
                            style={{ color: scoreColor(classAvg ? Number(classAvg) : null) }}
                          >
                            {classAvg ?? '–'}
                          </div>
                        </div>
                        <div className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-primary)] p-4 text-center">
                          <div className="text-xs text-[var(--text-muted)]">Nilai Tertinggi</div>
                          <div className="font-display text-3xl font-bold mt-1 text-[#16a34a] tabular-nums">
                            {highest ?? '–'}
                          </div>
                        </div>
                        <div className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-primary)] p-4 text-center">
                          <div className="text-xs text-[var(--text-muted)]">Nilai Terendah</div>
                          <div className="font-display text-3xl font-bold mt-1 text-[#d97706] tabular-nums">
                            {lowest ?? '–'}
                          </div>
                        </div>
                      </>
                    );
                  })()}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
