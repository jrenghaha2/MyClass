import { AlertTriangle, Check, Info, X } from 'lucide-react';
import type { ToastItem } from '../types/kelasku';

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 md:bottom-6 right-4 z-[600] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] md:w-auto pointer-events-none"
    >
      {toasts.map((toast) => {
        const iconStyle =
          toast.type === 'success'
            ? 'bg-[#16a34a] text-white'
            : toast.type === 'error'
              ? 'bg-[#dc2626] text-white'
              : toast.type === 'warning'
                ? 'bg-[#d97706] text-white'
                : 'bg-[#2563eb] text-white';

        return (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-primary)] shadow-lg text-sm font-medium text-[var(--text-primary)]"
          >
            <span className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${iconStyle}`}>
              {toast.type === 'success' && <Check className="w-3 h-3" strokeWidth={3} />}
              {toast.type === 'error' && <X className="w-3 h-3" strokeWidth={3} />}
              {toast.type === 'warning' && <AlertTriangle className="w-3 h-3" strokeWidth={2.5} />}
              {toast.type === 'info' && <Info className="w-3 h-3" strokeWidth={2.5} />}
            </span>
            <span className="flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Tutup notifikasi"
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-0.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
