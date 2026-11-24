import { useRef, useState } from 'react';
import {
  Download,
  Eye,
  Image as ImageIcon,
  Loader2,
  Settings,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import heic2any from 'heic2any';
import type { KelasKuState } from '../types/kelasku';
import { slugifyName } from '../utils/kelaskuLogic';

interface SettingsModalProps {
  open: boolean;
  state: KelasKuState;
  activeClassName: string | null;
  onClose: () => void;
  onImportState: (parsed: Partial<KelasKuState>) => void;
  onSetBackground: (dataUrl: string) => Promise<void>;
  onClearBackground: () => Promise<void>;
  onTogglePov: () => void;
  onClearLocalCache: () => void;
  onShowToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  t: (key: string) => string;
}

async function compressImageToJpeg(file: Blob, maxDim: number = 1280): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak didukung.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        // Step down quality if needed so image stays compact for fast single-chunk Firestore storage
        let result = canvas.toDataURL('image/jpeg', 0.78);
        if (result.length > 700000) {
          result = canvas.toDataURL('image/jpeg', 0.6);
        }
        if (result.length > 1500000) {
          result = canvas.toDataURL('image/jpeg', 0.45);
        }
        resolve(result);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function SettingsModal({
  open,
  state,
  activeClassName,
  onClose,
  onImportState,
  onSetBackground,
  onClearBackground,
  onTogglePov,
  onClearLocalCache,
  onShowToast,
  t,
}: SettingsModalProps) {
  const importFileRef = useRef<HTMLInputElement>(null);
  const bgFileRef = useRef<HTMLInputElement>(null);
  const [uploadingBg, setUploadingBg] = useState(false);

  if (!open) return null;

  const handleExport = () => {
    const payload = {
      className: activeClassName || 'KelasKu',
      exportedAt: new Date().toISOString(),
      ...state,
      bgImage: null,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kelasku_${slugifyName(activeClassName || 'backup')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onShowToast(t('toast_exported'), 'success');
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!parsed || !Array.isArray(parsed.students) || !Array.isArray(parsed.seats)) {
        onShowToast(t('toast_import_error'), 'error');
        return;
      }
      onImportState(parsed);
      onShowToast(t('toast_imported'), 'success');
    } catch {
      onShowToast(t('toast_import_error'), 'error');
    }
  };

  const handleBgUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingBg(true);
    try {
      let blob: Blob = file;
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.heic') || lower.endsWith('.heif') || file.type === 'image/heic') {
        const converted = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.8 });
        blob = Array.isArray(converted) ? converted[0] : converted;
      }
      const dataUrl = await compressImageToJpeg(blob, 1280);
      await onSetBackground(dataUrl);
    } catch (err) {
      onShowToast(
        err instanceof Error ? err.message : 'Gagal memproses gambar latar belakang.',
        'error'
      );
    } finally {
      setUploadingBg(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[500] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-settings-heading"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[520px] max-h-[86vh] flex flex-col rounded-2xl bg-[var(--bg-card)] border border-[var(--border-primary)] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-primary)]">
          <div className="flex items-center gap-2.5">
            <Settings className="w-5 h-5 text-[var(--accent-primary)]" />
            <h2 id="modal-settings-heading" className="font-display text-xl font-bold text-[var(--text-primary)]">
              {t('modal_settings_title')}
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

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Data Management */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {t('settings_data')}
            </h3>
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-primary)]">
              <div>
                <div className="text-sm font-semibold text-[var(--text-primary)]">{t('settings_export')}</div>
                <div className="text-xs text-[var(--text-muted)]">{t('settings_export_desc')}</div>
              </div>
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t('btn_export')}</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-primary)]">
              <div>
                <div className="text-sm font-semibold text-[var(--text-primary)]">{t('settings_import')}</div>
                <div className="text-xs text-[var(--text-muted)]">{t('settings_import_desc')}</div>
              </div>
              <button
                type="button"
                onClick={() => importFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{t('btn_import')}</span>
              </button>
              <input
                ref={importFileRef}
                type="file"
                accept=".json"
                onChange={handleImport}
                className="hidden"
              />
            </div>
          </section>

          {/* Appearance */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {t('settings_appearance')}
            </h3>

            <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-primary)] space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-[var(--text-primary)]">{t('settings_bg')}</div>
                  <div className="text-xs text-[var(--text-muted)]">{t('settings_bg_desc')}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={uploadingBg}
                    onClick={() => bgFileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
                  >
                    {uploadingBg ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ImageIcon className="w-3.5 h-3.5" />
                    )}
                    <span>{t('btn_upload_bg')}</span>
                  </button>
                  {state.bgImage && (
                    <button
                      type="button"
                      onClick={() => void onClearBackground()}
                      className="px-2.5 py-1.5 rounded-xl border border-red-500/30 bg-red-500/10 text-xs font-semibold text-[#dc2626] cursor-pointer"
                    >
                      {t('btn_clear_bg')}
                    </button>
                  )}
                </div>
                <input
                  ref={bgFileRef}
                  type="file"
                  accept="image/*,.heic,.heif"
                  onChange={handleBgUpload}
                  className="hidden"
                />
              </div>
              {state.bgImage && (
                <div className="relative h-20 w-full rounded-lg overflow-hidden border border-[var(--border-primary)]">
                  <img
                    src={state.bgImage}
                    alt="Pratinjau latar belakang aktif"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-1.5 left-2 px-2 py-0.5 rounded-md bg-black/60 text-white text-[10px] font-medium">
                    Latar aktif · Tersinkronisasi Firebase
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-primary)]">
              <div>
                <div className="text-sm font-semibold text-[var(--text-primary)]">{t('settings_pov')}</div>
                <div className="text-xs text-[var(--text-muted)]">{t('settings_pov_desc')}</div>
              </div>
              <button
                type="button"
                onClick={onTogglePov}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer shrink-0"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{state.pov === 'teacher' ? t('pov_teacher') : t('pov_student')}</span>
              </button>
            </div>
          </section>

          {/* Danger Zone */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#dc2626]">
              {t('settings_danger')}
            </h3>
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-red-500/5 border border-red-500/25">
              <div>
                <div className="text-sm font-semibold text-[var(--text-primary)]">{t('settings_clear_all')}</div>
                <div className="text-xs text-[var(--text-muted)]">{t('settings_clear_all_desc')}</div>
              </div>
              <button
                type="button"
                onClick={onClearLocalCache}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t('btn_clear_all')}</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
