import { useEffect, useRef, useState } from 'react';
import { Play, Trash2, Undo2 } from 'lucide-react';
import type { KelasKuState, PickerHistoryEntry, Student } from '../types/kelasku';
import { cryptoRandInt } from '../utils/kelaskuLogic';
import { AvatarSvg } from './AvatarSvg';

interface PickerViewProps {
  state: KelasKuState;
  onRecordPick: (entry: PickerHistoryEntry, studentId: string) => void;
  onUndoPick: () => void;
  onClearHistory: () => void;
  onToggleAllowRepeat: (allow: boolean) => void;
  onNotify: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  t: (key: string) => string;
}

export function PickerView({
  state,
  onRecordPick,
  onUndoPick,
  onClearHistory,
  onToggleAllowRepeat,
  onNotify,
  t,
}: PickerViewProps) {
  const [isPicking, setIsPicking] = useState(false);
  const [displayStudent, setDisplayStudent] = useState<Student | null>(null);
  const [pickedDone, setPickedDone] = useState(false);
  const [focusInfo, setFocusInfo] = useState<{
    student: Student;
    seatIndex: number;
    row: number;
    col: number;
  } | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const present = state.students.filter((s) => s.status === 'present');
  const pickedIds = new Set(state.pickerHistory.map((h) => h.id).filter(Boolean));
  const pickedNames = new Set(state.pickerHistory.filter((h) => !h.id).map((h) => h.name));
  const eligible = state.pickerAllowRepeat
    ? present
    : present.filter((s) => !pickedIds.has(s.id) && !pickedNames.has(s.name));

  const handlePick = () => {
    if (isPicking) return;
    if (eligible.length === 0) {
      if (present.length === 0) onNotify(t('toast_no_eligible'), 'warning');
      else onNotify(t('toast_all_picked'), 'info');
      return;
    }

    setIsPicking(true);
    setPickedDone(false);

    const chosen = eligible[cryptoRandInt(eligible.length)];
    let elapsed = 0;
    const duration = 1200;
    const fastInterval = 55;
    const slowInterval = 150;

    const tick = () => {
      const randomStudent = eligible[cryptoRandInt(eligible.length)];
      setDisplayStudent(randomStudent);
      const step = elapsed < duration * 0.6 ? fastInterval : slowInterval;
      elapsed += step;

      if (elapsed < duration) {
        timerRef.current = window.setTimeout(tick, step);
      } else {
        setDisplayStudent(chosen);
        setIsPicking(false);
        setPickedDone(true);

        const now = new Date();
        const timeStr = now.toLocaleTimeString(
          state.lang === 'id' ? 'id-ID' : state.lang === 'ja' ? 'ja-JP' : 'en-US',
          { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Jakarta' }
        );
        onRecordPick(
          { id: chosen.id, name: chosen.name, gender: chosen.gender, time: timeStr },
          chosen.id
        );

        const chosenSeatIdx = state.seats.findIndex((s) => s.studentId === chosen.id);
        if (chosenSeatIdx >= 0) {
          const row = Math.floor(chosenSeatIdx / state.cols) + 1;
          const col = (chosenSeatIdx % state.cols) + 1;
          timerRef.current = window.setTimeout(() => {
            setFocusInfo({ student: chosen, seatIndex: chosenSeatIdx, row, col });
          }, 300);
        }
      }
    };

    tick();
  };

  const handleUndo = () => {
    if (state.pickerHistory.length === 0) {
      onNotify(t('toast_undo_empty'), 'info');
      return;
    }
    setDisplayStudent(null);
    setPickedDone(false);
    onUndoPick();
  };

  const handleClear = () => {
    setDisplayStudent(null);
    setPickedDone(false);
    onClearHistory();
  };

  return (
    <section className="max-w-[700px] mx-auto px-4">
      <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-primary)] p-6 md:p-8 shadow-sm mb-5 text-center">
        <h1 className="font-display text-3xl font-bold text-[var(--text-primary)] mb-1">
          {t('picker_title')}
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mb-6">{t('picker_subtitle')}</p>

        <div
          className={`w-full min-h-[140px] rounded-2xl border-2 flex flex-col items-center justify-center p-6 mb-5 transition-colors ${
            isPicking
              ? 'border-[var(--accent-primary)] bg-[var(--seat-highlight-bg)]'
              : pickedDone
                ? 'border-[#16a34a] bg-emerald-500/5'
                : 'border-dashed border-[var(--border-secondary)] bg-[var(--bg-secondary)]'
          }`}
        >
          {displayStudent ? (
            <>
              <AvatarSvg gender={displayStudent.gender} size={64} className="mb-2.5" />
              <p className="font-display text-4xl md:text-5xl font-bold text-[var(--text-primary)] break-words">
                {displayStudent.name}
              </p>
            </>
          ) : (
            <p className="font-display text-2xl text-[var(--text-muted)]">
              {t('picker_placeholder')}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 mb-5 text-sm">
          <label className="inline-flex items-center gap-2 text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={state.pickerAllowRepeat}
              onChange={(e) => onToggleAllowRepeat(e.target.checked)}
              className="w-4 h-4 accent-[var(--accent-primary)] cursor-pointer"
            />
            <span>{t('allow_repeat')}</span>
          </label>
          <span className="text-xs font-mono-num font-semibold text-[var(--accent-secondary)]">
            {eligible.length} {t('picker_eligible')}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={handlePick}
            disabled={isPicking}
            className="inline-flex items-center justify-center gap-2 min-w-[140px] py-2.5 px-6 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-dark)] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer transition-colors"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{t('btn_pick')}</span>
          </button>

          <button
            type="button"
            onClick={handleUndo}
            className="inline-flex items-center gap-1.5 py-2.5 px-4 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-card)] text-sm font-medium text-[var(--text-primary)] cursor-pointer transition-colors"
          >
            <Undo2 className="w-4 h-4" />
            <span>{t('btn_undo_pick')}</span>
          </button>

          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 py-2.5 px-4 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-card)] text-sm font-medium text-[var(--text-primary)] cursor-pointer transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            <span>{t('btn_clear_history')}</span>
          </button>
        </div>
      </div>

      {/* Pick History */}
      <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-primary)] p-5 shadow-xs">
        <div className="flex items-center justify-between mb-3.5">
          <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
            {t('history_title')}
          </h2>
          <span className="text-xs font-mono-num font-semibold text-[var(--accent-primary)]">
            {state.pickerHistory.length} {t('picker_picks')}
          </span>
        </div>

        {state.pickerHistory.length === 0 ? (
          <p className="text-center py-6 text-sm text-[var(--text-muted)] italic">
            {t('history_empty')}
          </p>
        ) : (
          <ul className="space-y-1.5 max-h-[280px] overflow-y-auto pr-1">
            {[...state.pickerHistory].reverse().map((entry, idx) => {
              const num = state.pickerHistory.length - idx;
              return (
                <li
                  key={`${entry.id || entry.name}-${num}`}
                  className="flex items-center gap-3 px-3 py-2 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-primary)]"
                >
                  <span className="text-xs font-mono-num font-semibold text-[var(--text-muted)] w-7">
                    #{num}
                  </span>
                  <AvatarSvg gender={entry.gender || 'male'} size={24} />
                  <span className="flex-1 text-sm font-semibold text-[var(--text-primary)] truncate">
                    {entry.name}
                  </span>
                  <span className="text-xs font-mono-num text-[var(--text-muted)] shrink-0">
                    {entry.time}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Focus Mode Overlay */}
      {focusInfo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Siswa terpilih"
          onClick={(e) => {
            if (e.target === e.currentTarget) setFocusInfo(null);
          }}
          className="fixed inset-0 z-[500] flex items-center justify-center p-6 bg-black/80 backdrop-blur-xs"
        >
          <div className="w-full max-w-[340px] rounded-2xl bg-[var(--bg-card)] border-2 border-[var(--accent-primary)] p-8 text-center shadow-2xl">
            <div className="inline-block rounded-full ring-4 ring-[var(--accent-primary)] mb-4">
              <AvatarSvg gender={focusInfo.student.gender} size={96} />
            </div>
            <p className="font-display text-4xl font-bold text-[var(--text-primary)] mb-3 break-words">
              {focusInfo.student.name}
            </p>
            <div className="flex items-center justify-center gap-2 text-xs font-medium text-[var(--text-secondary)] mb-6">
              <span>
                {state.lang === 'id' ? 'Bangku' : state.lang === 'ja' ? '席' : 'Seat'}{' '}
                {focusInfo.seatIndex + 1}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {state.lang === 'id'
                  ? `Baris ${focusInfo.row}, Kolom ${focusInfo.col}`
                  : state.lang === 'ja'
                    ? `${focusInfo.row}行、${focusInfo.col}列`
                    : `Row ${focusInfo.row}, Col ${focusInfo.col}`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setFocusInfo(null)}
              className="w-full py-2.5 px-4 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-dark)] text-white text-sm font-semibold cursor-pointer transition-colors"
            >
              {t('btn_close')}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
