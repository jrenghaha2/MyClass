import { useEffect, useState } from 'react';
import {
  ArrowDownAZ,
  Brain,
  CheckCircle2,
  ListFilter,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  X,
} from 'lucide-react';
import type { Gender, KelasKuState, Student, StudentStatus } from '../types/kelasku';
import { detectGendersWithGemini } from '../services/aiService';
import { sanitizeText } from '../utils/kelaskuLogic';
import { AvatarSvg } from './AvatarSvg';

interface StudentManagerModalProps {
  open: boolean;
  state: KelasKuState;
  maxStudentsPerClass: number;
  genderTraining: Record<string, Gender>;
  onClose: () => void;
  onAddStudent: (name: string, gender: Gender, status: StudentStatus) => void;
  onUpdateStudent: (id: string, name: string, gender: Gender, status: StudentStatus) => void;
  onDeleteStudent: (id: string) => void;
  onToggleStatus: (id: string) => void;
  onMarkAll: (status: StudentStatus) => void;
  onResetDefaults: () => void;
  onSortStudents: (mode: 'alpha' | 'status') => void;
  onBulkSync: (rawLines: string, genderOverrides: Record<string, Gender>) => void;
  onApplyAiGenders: (genderMap: Record<string, Gender>) => number;
  onSaveTrainingEntry: (name: string, gender: Gender) => void;
  onDeleteTrainingEntry: (nameKey: string) => void;
  onTrainFromClass: () => void;
  onClearTraining: () => void;
  onShowToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  t: (key: string) => string;
}

export function StudentManagerModal({
  open,
  state,
  maxStudentsPerClass,
  genderTraining,
  onClose,
  onAddStudent,
  onUpdateStudent,
  onDeleteStudent,
  onToggleStatus,
  onMarkAll,
  onResetDefaults,
  onSortStudents,
  onBulkSync,
  onApplyAiGenders,
  onSaveTrainingEntry,
  onDeleteTrainingEntry,
  onTrainFromClass,
  onClearTraining,
  onShowToast,
  t,
}: StudentManagerModalProps) {
  const [activeTab, setActiveTab] = useState<'list' | 'add' | 'bulk' | 'train'>('list');
  const [search, setSearch] = useState('');

  // Single add form
  const [newName, setNewName] = useState('');
  const [newGender, setNewGender] = useState<Gender>('male');
  const [newStatus, setNewStatus] = useState<StudentStatus>('present');
  const [addError, setAddError] = useState('');
  const [detectingSingle, setDetectingSingle] = useState(false);

  // Bulk form
  const [bulkText, setBulkText] = useState('');
  const [bulkUseAi, setBulkUseAi] = useState(true);
  const [savingBulk, setSavingBulk] = useState(false);

  // AI Training form
  const [trainName, setTrainName] = useState('');
  const [trainGender, setTrainGender] = useState<Gender>('male');
  const [trainSearch, setTrainSearch] = useState('');

  // AI batch fix on student list
  const [fixingAllAi, setFixingAllAi] = useState(false);

  // Edit sub-modal
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [editName, setEditName] = useState('');
  const [editGender, setEditGender] = useState<Gender>('male');
  const [editStatus, setEditStatus] = useState<StudentStatus>('present');
  const [detectingEdit, setDetectingEdit] = useState(false);

  useEffect(() => {
    if (open) {
      setBulkText(state.students.map((s) => s.name).join('\n'));
      setAddError('');
    }
  }, [open, state.students]);

  if (!open) return null;

  const filteredStudents = state.students.filter((s) =>
    s.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  const bulkLineCount = bulkText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean).length;

  const handleDetectSingleGender = async (
    nameInput: string,
    setGenderFn: (g: Gender) => void,
    setLoadingFn: (v: boolean) => void
  ) => {
    const clean = sanitizeText(nameInput, 80);
    if (!clean) {
      onShowToast('Masukkan nama siswa terlebih dahulu.', 'warning');
      return;
    }
    setLoadingFn(true);
    try {
      const results = await detectGendersWithGemini([clean], genderTraining);
      const detected =
        results[clean] ||
        Object.entries(results).find(([k]) => k.toLowerCase() === clean.toLowerCase())?.[1];
      if (detected) {
        setGenderFn(detected);
        onShowToast(
          `Gemini AI: "${clean}" terdeteksi ${detected === 'female' ? t('opt_female') : t('opt_male')}.`,
          'success'
        );
      } else {
        onShowToast('Gemini AI tidak mengembalikan hasil untuk nama ini.', 'warning');
      }
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Deteksi Gemini AI gagal.', 'error');
    } finally {
      setLoadingFn(false);
    }
  };

  const handleDetectAllStudentsAi = async () => {
    if (state.students.length === 0) {
      onShowToast('Belum ada siswa untuk dideteksi.', 'info');
      return;
    }
    setFixingAllAi(true);
    try {
      const names = state.students.map((s) => s.name);
      const results = await detectGendersWithGemini(names, genderTraining);
      const updated = onApplyAiGenders(results);
      if (updated > 0) {
        onShowToast(`Gemini AI: ${updated} ${t('toast_fix_gender')}`, 'success');
      } else {
        onShowToast(t('toast_fix_gender_ok'), 'info');
      }
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Deteksi Gemini AI gagal.', 'error');
    } finally {
      setFixingAllAi(false);
    }
  };

  const handleSubmitAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizeText(newName, 80);
    if (!clean) {
      setAddError('Nama lengkap siswa wajib diisi.');
      return;
    }
    if (state.students.length >= maxStudentsPerClass) {
      setAddError(`Batas maksimal ${maxStudentsPerClass} siswa per kelas tercapai.`);
      return;
    }
    setAddError('');
    onAddStudent(clean, newGender, newStatus);
    setNewName('');
    setNewGender('male');
    setNewStatus('present');
  };

  const handleSaveBulk = async () => {
    const lines = bulkText
      .split('\n')
      .map((l) => l.trim().slice(0, 80))
      .filter(Boolean);

    const existingNames = new Set(state.students.map((s) => s.name.toLowerCase()));
    const newNames = lines.filter((name) => !existingNames.has(name.toLowerCase()));

    let overrides: Record<string, Gender> = {};
    if (bulkUseAi && newNames.length > 0) {
      setSavingBulk(true);
      try {
        overrides = await detectGendersWithGemini(newNames.slice(0, 100), genderTraining);
      } catch (err) {
        onShowToast(
          `${err instanceof Error ? err.message : 'Deteksi AI dilewati.'} Daftar tetap disimpan.`,
          'warning'
        );
      } finally {
        setSavingBulk(false);
      }
    }

    onBulkSync(bulkText, overrides);
    setActiveTab('list');
  };

  const openEditModal = (student: Student) => {
    setEditingStudent(student);
    setEditName(student.name);
    setEditGender(student.gender);
    setEditStatus(student.status);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    const clean = sanitizeText(editName, 80);
    if (!clean) {
      onShowToast('Nama siswa tidak boleh kosong.', 'warning');
      return;
    }
    onUpdateStudent(editingStudent.id, clean, editGender, editStatus);
    setEditingStudent(null);
  };

  return (
    <div
      className="fixed inset-0 z-[500] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 md:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-students-heading"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[680px] max-h-[88vh] flex flex-col rounded-2xl bg-[var(--bg-card)] border border-[var(--border-primary)] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-primary)]">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-[var(--accent-primary)]" />
            <h2 id="modal-students-heading" className="font-display text-xl font-bold text-[var(--text-primary)]">
              {t('modal_students_title')}
            </h2>
            <span className="text-xs font-mono-num text-[var(--text-muted)]">
              ({state.students.length}/{maxStudentsPerClass})
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('btn_close')}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap sm:flex-nowrap border-b border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 sm:px-4 pt-2 gap-1" role="tablist">
          {[
            { id: 'list' as const, label: t('stab_list'), badge: null },
            { id: 'add' as const, label: t('stab_add'), badge: null },
            { id: 'bulk' as const, label: t('stab_bulk'), badge: null },
            {
              id: 'train' as const,
              label: 'Latih AI',
              badge: Object.keys(genderTraining).length,
            },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              data-testid={`student-tab-${tab.id}`}
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-2 text-[11px] sm:text-xs font-semibold rounded-t-xl border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'border-[var(--accent-primary)] text-[var(--accent-primary)] bg-[var(--bg-card)]'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.id === 'train' && <Brain className="w-3.5 h-3.5" />}
              <span>{tab.label}</span>
              {tab.badge !== null && tab.badge > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono-num bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] leading-none">
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {activeTab === 'list' && (
            <div className="space-y-3.5">
              {/* Search + Sort + Gemini AI Gender Detection */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari nama siswa..."
                    aria-label="Cari nama siswa"
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => onSortStudents('alpha')}
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-card)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                >
                  <ArrowDownAZ className="w-3.5 h-3.5" />
                  <span>{t('btn_sort_alpha')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSortStudents('status')}
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-card)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                >
                  <ListFilter className="w-3.5 h-3.5" />
                  <span>{t('btn_sort_status')}</span>
                </button>
                <button
                  type="button"
                  disabled={fixingAllAi || state.students.length === 0}
                  onClick={handleDetectAllStudentsAi}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer transition-colors"
                  title="Tentukan jenis kelamin semua siswa secara otomatis dengan Gemini AI"
                >
                  {fixingAllAi ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>{fixingAllAi ? 'Menganalisis...' : 'Deteksi Gender AI'}</span>
                </button>
              </div>

              {/* Bulk status bar */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => onMarkAll('present')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-card)] text-[#16a34a] font-medium cursor-pointer"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>{t('btn_all_present')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onMarkAll('absent')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-card)] text-[#dc2626] font-medium cursor-pointer"
                >
                  <UserX className="w-3.5 h-3.5" />
                  <span>{t('btn_all_absent')}</span>
                </button>
                <button
                  type="button"
                  onClick={onResetDefaults}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-card)] text-[var(--text-secondary)] font-medium cursor-pointer ml-auto"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t('btn_reset')}</span>
                </button>
              </div>

              {/* List */}
              {filteredStudents.length === 0 ? (
                <p className="text-sm text-[var(--text-muted)] text-center py-8">
                  Tidak ada siswa yang cocok.
                </p>
              ) : (
                <ul className="divide-y divide-[var(--border-primary)] border border-[var(--border-primary)] rounded-xl overflow-hidden">
                  {filteredStudents.map((student, idx) => (
                    <li
                      key={student.id}
                      className="flex items-center gap-3 px-3.5 py-2.5 bg-[var(--bg-card)] hover:bg-[var(--bg-secondary)]/60 transition-colors"
                    >
                      <span className="text-xs font-mono-num text-[var(--text-muted)] w-5 text-right shrink-0">
                        {idx + 1}
                      </span>
                      <AvatarSvg gender={student.gender} size={32} />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                          {student.name}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {student.gender === 'female' ? t('opt_female') : t('opt_male')}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onToggleStatus(student.id)}
                        aria-label={`Ubah kehadiran ${student.name}`}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                          student.status === 'present'
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-[#16a34a]'
                            : 'bg-red-500/10 border-red-500/30 text-[#dc2626]'
                        }`}
                      >
                        {student.status === 'present' ? t('status_present') : t('status_absent')}
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditModal(student)}
                        aria-label={`Edit ${student.name}`}
                        className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteStudent(student.id)}
                        aria-label={`Hapus ${student.name}`}
                        className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-red-500/10 hover:text-[#dc2626] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeTab === 'add' && (
            <form onSubmit={handleSubmitAdd} className="space-y-4">
              <div>
                <label htmlFor="add-student-name" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                  {t('label_name')}
                </label>
                <div className="flex gap-2">
                  <input
                    id="add-student-name"
                    type="text"
                    value={newName}
                    onChange={(e) => {
                      setNewName(e.target.value);
                      if (addError) setAddError('');
                    }}
                    maxLength={80}
                    placeholder="Contoh: Siti Rahmawati"
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                  />
                  <button
                    type="button"
                    disabled={detectingSingle || !newName.trim()}
                    onClick={() => handleDetectSingleGender(newName, setNewGender, setDetectingSingle)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/10 hover:bg-[var(--accent-primary)]/15 disabled:opacity-50 text-[var(--accent-primary)] text-xs font-semibold cursor-pointer shrink-0"
                    title="Gunakan Gemini AI untuk menentukan jenis kelamin dari nama"
                  >
                    {detectingSingle ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>Deteksi AI</span>
                  </button>
                </div>
                {addError && <p className="text-xs text-[#dc2626] mt-1.5">{addError}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="add-student-gender" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    {t('label_gender')}
                  </label>
                  <select
                    id="add-student-gender"
                    value={newGender}
                    onChange={(e) => setNewGender(e.target.value as Gender)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] text-sm text-[var(--text-primary)]"
                  >
                    <option value="male">{t('opt_male')}</option>
                    <option value="female">{t('opt_female')}</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="add-student-status" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    {t('label_status')}
                  </label>
                  <select
                    id="add-student-status"
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value as StudentStatus)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] text-sm text-[var(--text-primary)]"
                  >
                    <option value="present">{t('opt_present')}</option>
                    <option value="absent">{t('opt_absent')}</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <UserPlus className="w-4 h-4" />
                <span>{t('btn_add_student')}</span>
              </button>
            </form>
          )}

          {activeTab === 'bulk' && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="bulk-student-textarea" className="text-xs font-semibold text-[var(--text-secondary)]">
                  {t('label_bulk')} (1 nama per baris)
                </label>
                <span
                  className={`text-xs font-mono-num ${
                    bulkLineCount > maxStudentsPerClass
                      ? 'text-[#dc2626] font-semibold'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  {bulkLineCount} / {maxStudentsPerClass}
                </span>
              </div>
              <textarea
                id="bulk-student-textarea"
                rows={10}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={'Andi Pratama\nCitra Dewi\n...'}
                className="w-full p-3.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] text-sm text-[var(--text-primary)] font-mono leading-relaxed focus:outline-none focus:border-[var(--accent-primary)]"
              />
              <p className="text-xs text-[var(--text-muted)]">{t('hint_bulk')}</p>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={bulkUseAi}
                  onChange={(e) => setBulkUseAi(e.target.checked)}
                  className="rounded accent-[var(--accent-primary)]"
                />
                <Sparkles className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                <span>Deteksi gender otomatis untuk nama baru dengan Gemini AI</span>
              </label>

              <button
                type="button"
                disabled={savingBulk}
                onClick={handleSaveBulk}
                className="w-full py-2.5 px-4 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                {savingBulk ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Mendeteksi gender dengan Gemini AI...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{t('btn_bulk_add')}</span>
                  </>
                )}
              </button>
            </div>
          )}

          {activeTab === 'train' && (() => {
            const trainingList = Object.entries(genderTraining)
              .filter(([name]) =>
                trainSearch.trim() ? name.includes(trainSearch.trim().toLowerCase()) : true
              )
              .sort(([a], [b]) => a.localeCompare(b));
            const totalLearned = Object.keys(genderTraining).length;

            const handleAddTrainingSubmit = (e: React.FormEvent) => {
              e.preventDefault();
              const clean = sanitizeText(trainName, 80);
              if (!clean) {
                onShowToast('Masukkan nama yang ingin dilatihkan ke AI.', 'warning');
                return;
              }
              onSaveTrainingEntry(clean, trainGender);
              setTrainName('');
              onShowToast(
                `AI mengingat "${clean}" = ${trainGender === 'female' ? t('opt_female') : t('opt_male')}.`,
                'success'
              );
            };

            return (
              <div className="space-y-4">
                {/* Explanation + 1-click learn from current class */}
                <div className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-primary)] p-3.5 space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <Brain className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5" />
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      Setiap koreksi gender siswa otomatis diingat AI dan ikut dikirim sebagai contoh acuan ke{' '}
                      <strong className="text-[var(--text-primary)]">Gemini AI</strong> (tersimpan aman di akun Firebase kamu).
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="btn-train-from-class"
                      disabled={state.students.length === 0}
                      onClick={onTrainFromClass}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer transition-colors"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Pelajari Semua Siswa Kelas Ini ({state.students.length})</span>
                    </button>
                    {totalLearned > 0 && (
                      <button
                        type="button"
                        data-testid="btn-clear-training"
                        onClick={onClearTraining}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#dc2626]/35 text-[#dc2626] hover:bg-[#dc2626]/10 text-xs font-medium cursor-pointer ml-auto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus Semua</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Manual add training entry form */}
                <form onSubmit={handleAddTrainingSubmit} className="flex flex-wrap sm:flex-nowrap gap-2">
                  <input
                    type="text"
                    data-testid="input-train-name"
                    value={trainName}
                    onChange={(e) => setTrainName(e.target.value)}
                    placeholder="Contoh: Rizky Aulia, Dwi Prasetyo..."
                    maxLength={80}
                    className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                  />
                  <select
                    aria-label="Gender latihan"
                    data-testid="select-train-gender"
                    value={trainGender}
                    onChange={(e) => setTrainGender(e.target.value as Gender)}
                    className="px-3 py-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] text-sm text-[var(--text-primary)]"
                  >
                    <option value="male">{t('opt_male')}</option>
                    <option value="female">{t('opt_female')}</option>
                  </select>
                  <button
                    type="submit"
                    data-testid="btn-save-training"
                    className="inline-flex items-center justify-center gap-1 px-3.5 py-2 rounded-xl bg-[var(--bg-secondary)] hover:bg-[var(--bg-card)] border border-[var(--border-primary)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Simpan</span>
                  </button>
                </form>

                {/* Learned entries list */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text-secondary)]">
                      Memori Latihan AI ({totalLearned}/500)
                    </span>
                    {totalLearned > 5 && (
                      <div className="relative w-44">
                        <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={trainSearch}
                          onChange={(e) => setTrainSearch(e.target.value)}
                          placeholder="Cari memori..."
                          className="w-full pl-8 pr-2.5 py-1 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-input)] text-xs text-[var(--text-primary)]"
                        />
                      </div>
                    )}
                  </div>

                  {trainingList.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[var(--border-secondary)] p-6 text-center text-xs text-[var(--text-muted)]">
                      {totalLearned === 0
                        ? 'Belum ada data latihan. Perbaiki gender siswa yang keliru lalu klik "Pelajari Semua Siswa Kelas Ini" atau tambahkan nama di atas.'
                        : 'Tidak ada nama yang cocok dengan pencarian.'}
                    </div>
                  ) : (
                    <div className="divide-y divide-[var(--border-primary)] rounded-xl border border-[var(--border-primary)] overflow-hidden max-h-[260px] overflow-y-auto">
                      {trainingList.map(([nameKey, gender]) => (
                        <div
                          key={nameKey}
                          data-testid={`training-entry-${nameKey}`}
                          className="flex items-center justify-between gap-2 px-3 py-2 bg-[var(--bg-card)] hover:bg-[var(--bg-secondary)]/50 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <AvatarSvg gender={gender} size={24} />
                            <span className="font-medium text-[var(--text-primary)] capitalize truncate">
                              {nameKey}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                onSaveTrainingEntry(nameKey, gender === 'male' ? 'female' : 'male')
                              }
                              title="Klik untuk menukar gender"
                              className={`px-2 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
                                gender === 'female'
                                  ? 'bg-pink-500/15 text-pink-600 dark:text-pink-400 border border-pink-500/30'
                                  : 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30'
                              }`}
                            >
                              {gender === 'female' ? t('opt_female') : t('opt_male')}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteTrainingEntry(nameKey)}
                              aria-label={`Hapus latihan ${nameKey}`}
                              className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[#dc2626] hover:bg-[#dc2626]/10 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* Edit Student Sub-Modal */}
      {editingStudent && (
        <div
          className="fixed inset-0 z-[550] bg-black/50 flex items-center justify-center p-4"
          onClick={() => setEditingStudent(null)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-student-heading"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveEdit}
            className="w-full max-w-[420px] rounded-2xl bg-[var(--bg-card)] border border-[var(--border-primary)] shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 id="edit-student-heading" className="font-display text-lg font-bold text-[var(--text-primary)]">
                {t('modal_edit_title')}
              </h3>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                aria-label={t('btn_close')}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-secondary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label htmlFor="edit-student-name" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                {t('label_name')}
              </label>
              <div className="flex gap-2">
                <input
                  id="edit-student-name"
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  maxLength={80}
                  className="flex-1 px-3 py-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] text-sm text-[var(--text-primary)]"
                />
                <button
                  type="button"
                  disabled={detectingEdit || !editName.trim()}
                  onClick={() => handleDetectSingleGender(editName, setEditGender, setDetectingEdit)}
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/10 text-[var(--accent-primary)] text-xs font-semibold cursor-pointer"
                  title="Deteksi jenis kelamin dengan Gemini AI"
                >
                  {detectingEdit ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>AI</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="edit-student-gender" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  {t('label_gender')}
                </label>
                <select
                  id="edit-student-gender"
                  value={editGender}
                  onChange={(e) => setEditGender(e.target.value as Gender)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] text-sm text-[var(--text-primary)]"
                >
                  <option value="male">{t('opt_male')}</option>
                  <option value="female">{t('opt_female')}</option>
                </select>
              </div>
              <div>
                <label htmlFor="edit-student-status" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  {t('label_status')}
                </label>
                <select
                  id="edit-student-status"
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as StudentStatus)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] text-sm text-[var(--text-primary)]"
                >
                  <option value="present">{t('opt_present')}</option>
                  <option value="absent">{t('opt_absent')}</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="px-3.5 py-2 rounded-xl border border-[var(--border-primary)] text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
              >
                {t('btn_cancel')}
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold cursor-pointer"
              >
                {t('btn_save')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
