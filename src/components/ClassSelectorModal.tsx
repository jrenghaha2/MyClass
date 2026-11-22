import { useState } from 'react';
import { BookOpen, Check, Loader2, Plus, Trash2, X } from 'lucide-react';
import type { ClassMeta } from '../types/kelasku';

interface ClassSelectorModalProps {
  open: boolean;
  canClose: boolean;
  classes: ClassMeta[];
  activeClassId: string | null;
  maxClassesPerUser: number;
  loading?: boolean;
  onClose: () => void;
  onSelectClass: (classId: string) => void;
  onCreateClass: (name: string) => Promise<void>;
  onDeleteClass: (classId: string, name: string) => Promise<void>;
  t: (key: string) => string;
}

export function ClassSelectorModal({
  open,
  canClose,
  classes,
  activeClassId,
  maxClassesPerUser,
  loading = false,
  onClose,
  onSelectClass,
  onCreateClass,
  onDeleteClass,
  t,
}: ClassSelectorModalProps) {
  const [newClassName, setNewClassName] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const limitReached = classes.length >= maxClassesPerUser;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newClassName.trim().slice(0, 80);
    if (!trimmed) {
      setError(t('toast_class_empty_name'));
      return;
    }
    if (limitReached) {
      setError(`Maksimal ${maxClassesPerUser} kelas per akun tercapai.`);
      return;
    }
    setError('');
    setCreating(true);
    try {
      await onCreateClass(trimmed);
      setNewClassName('');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[500] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={() => canClose && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="class-selector-heading"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[480px] max-h-[85vh] flex flex-col rounded-2xl bg-[var(--bg-card)] border border-[var(--border-primary)] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-primary)]">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-[var(--accent-primary)]" />
            <h2 id="class-selector-heading" className="font-display text-xl font-bold text-[var(--text-primary)]">
              Pilih atau Buat Kelas
            </h2>
            <span className="text-xs font-mono-num text-[var(--text-muted)]">
              ({classes.length}/{maxClassesPerUser})
            </span>
          </div>
          {canClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t('btn_close')}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-secondary)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {loading ? (
            <div className="flex items-center justify-center py-8 gap-2 text-sm text-[var(--text-muted)]">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Memuat daftar kelas...</span>
            </div>
          ) : classes.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)] text-center py-4">
              Belum ada kelas. Buat kelas pertamamu di bawah.
            </p>
          ) : (
            <ul className="space-y-2">
              {classes.map((cls) => {
                const isActive = cls.id === activeClassId;
                return (
                  <li
                    key={cls.id}
                    className={`flex items-center gap-2 p-2.5 rounded-xl border transition-colors ${
                      isActive
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/8'
                        : 'border-[var(--border-primary)] bg-[var(--bg-secondary)]/50 hover:bg-[var(--bg-secondary)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectClass(cls.id)}
                      className="flex-1 flex items-center justify-between gap-2 text-left cursor-pointer min-w-0 px-1"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                          {cls.name}
                        </div>
                        <div className="text-xs text-[var(--text-muted)] font-mono-num">
                          {cls.studentCount} {t('word_students')}
                        </div>
                      </div>
                      {isActive && <Check className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteClass(cls.id, cls.name)}
                      aria-label={`Hapus kelas ${cls.name}`}
                      className="p-2 rounded-lg text-[var(--text-muted)] hover:bg-red-500/10 hover:text-[#dc2626] cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <form onSubmit={handleCreate} className="pt-3 border-t border-[var(--border-primary)] space-y-2">
            <label htmlFor="new-class-name" className="block text-xs font-semibold text-[var(--text-secondary)]">
              Buat Kelas Baru
            </label>
            <div className="flex gap-2">
              <input
                id="new-class-name"
                type="text"
                value={newClassName}
                onChange={(e) => {
                  setNewClassName(e.target.value);
                  if (error) setError('');
                }}
                maxLength={80}
                disabled={limitReached || creating}
                placeholder="Contoh: Kelas XI IPA 2"
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)] disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={limitReached || creating}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                <span>Buat</span>
              </button>
            </div>
            {error && <p className="text-xs text-[#dc2626]">{error}</p>}
          </form>
        </div>
      </div>
    </div>
  );
}
