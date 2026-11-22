import { AlertTriangle, X } from 'lucide-react';
import type { ConfirmOptions } from '../types/kelasku';

interface ConfirmDialogProps {
  options: ConfirmOptions | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({ options, onConfirm, onCancel }: ConfirmDialogProps) {
  if (!options) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-[550] flex items-center justify-center p-4 bg-[var(--bg-overlay)] backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="w-full max-w-md rounded-2xl bg-[var(--bg-modal)] border border-[var(--border-primary)] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-primary)]">
          <div className="flex items-center gap-2.5">
            {options.danger && (
              <span className="w-8 h-8 rounded-lg bg-red-500/10 text-[#dc2626] flex items-center justify-center">
                <AlertTriangle className="w-4 h-4" />
              </span>
            )}
            <h3 id="confirm-dialog-title" className="font-display text-xl font-bold text-[var(--text-primary)]">
              {options.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Tutup dialog konfirmasi"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="px-5 py-4">
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
            {options.message}
          </p>
        </div>
        <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-[var(--border-primary)] bg-[var(--bg-secondary)]/40">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg text-sm font-medium border border-[var(--border-primary)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] cursor-pointer transition-colors"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2 rounded-lg text-sm font-semibold text-white cursor-pointer transition-colors ${
              options.danger
                ? 'bg-[#dc2626] hover:bg-[#b91c1c]'
                : 'bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-dark)]'
            }`}
          >
            {options.confirmLabel || 'Lanjutkan'}
          </button>
        </div>
      </div>
    </div>
  );
}
