import { useCallback, useEffect, useRef, useState } from 'react';
import { LayoutGroup, motion } from 'motion/react';
import {
  AlignCenterHorizontal,
  AlignEndHorizontal,
  AlignStartHorizontal,
  ArrowLeftRight,
  ArrowUpDown,
  Ban,
  BarChart3,
  Check,
  Contrast,
  Dices,
  GripVertical,
  LayoutGrid,
  Lock,
  LockOpen,
  Monitor,
  Route,
  UserRound,
  X,
} from 'lucide-react';
import { ISOLATED_STORAGE_PREFIX } from '../config/firebase';
import type { KelasKuState, PovMode, Student, TeacherDeskPos } from '../types/kelasku';
import {
  computeFormasi,
  fromVisualTeacherDeskPos,
  getVisualTeacherDeskPos,
  moveTeacherDeskVisual,
} from '../utils/kelaskuLogic';
import { AvatarSvg } from './AvatarSvg';

const SESSION_COLOR_STORAGE_KEY = `${ISOLATED_STORAGE_PREFIX}_session_color`;
const SESSION_FIRST_STORAGE_KEY = `${ISOLATED_STORAGE_PREFIX}_session_first`;

type SessionColorGroup = 'white' | 'black';

export interface ShuffleEvent {
  id: number;
  moves: Record<string, { fromSeat: number; toSeat: number }>;
}

interface SeatingViewProps {
  state: KelasKuState;
  activeClassName: string | null;
  highlightedStudentId: string | null;
  shuffleEvent: ShuffleEvent | null;
  onChangePov: (pov: PovMode) => void;
  onApplyGridSize: (rows: number, cols: number) => void;
  onToggleLock: (seatIndex: number) => void;
  onToggleDisable: (seatIndex: number) => void;
  onToggleGender: (seatIndex: number) => void;
  onSwapSeats: (fromIndex: number, toIndex: number) => void;
  onChangeTeacherDeskPos: (pos: TeacherDeskPos) => void;
  onOpenClassSelector: () => void;
  t: (key: string) => string;
}

const ALIGN_SLOTS: Array<{ align: 'left' | 'center' | 'right'; label: string }> = [
  { align: 'left', label: 'Kiri' },
  { align: 'center', label: 'Tengah' },
  { align: 'right', label: 'Kanan' },
];

export function SeatingView({
  state,
  activeClassName,
  highlightedStudentId,
  shuffleEvent,
  onChangePov,
  onApplyGridSize,
  onToggleLock,
  onToggleDisable,
  onToggleGender,
  onSwapSeats,
  onChangeTeacherDeskPos,
  onOpenClassSelector,
  t,
}: SeatingViewProps) {
  const [rowsInput, setRowsInput] = useState(state.rows);
  const [colsInput, setColsInput] = useState(state.cols);
  const [formasiMode, setFormasiMode] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [sessionColorMode, setSessionColorMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(SESSION_COLOR_STORAGE_KEY);
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [firstSessionColor, setFirstSessionColor] = useState<SessionColorGroup | null>(() => {
    try {
      const saved = localStorage.getItem(SESSION_FIRST_STORAGE_KEY);
      return saved === 'white' || saved === 'black' ? saved : null;
    } catch {
      return null;
    }
  });
  const [isDrawingSession, setIsDrawingSession] = useState(false);
  const [drawingPreviewColor, setDrawingPreviewColor] = useState<SessionColorGroup | null>(null);
  const drawTimersRef = useRef<number[]>([]);
  const [openMenuIdx, setOpenMenuIdx] = useState<number | null>(null);
  const [isDraggingDesk, setIsDraggingDesk] = useState(false);
  const [dragOverSlot, setDragOverSlot] = useState<string | null>(null);
  const [swapSourceIdx, setSwapSourceIdx] = useState<number | null>(null);
  const [seatDrag, setSeatDrag] = useState<{
    fromIdx: number;
    overIdx: number | null;
    x: number;
    y: number;
    cardWidth: number;
  } | null>(null);

  const onSwapSeatsRef = useRef(onSwapSeats);
  onSwapSeatsRef.current = onSwapSeats;

  const suppressClickRef = useRef(false);
  const dragCleanupRef = useRef<(() => void) | null>(null);
  const dragSessionRef = useRef<{
    pointerId: number;
    pointerType: string;
    fromIdx: number;
    startX: number;
    startY: number;
    cardWidth: number;
    active: boolean;
    overIdx: number | null;
    holdTimer: number | null;
  } | null>(null);

  const persistFirstSession = useCallback((next: SessionColorGroup | null) => {
    setFirstSessionColor(next);
    try {
      if (next) localStorage.setItem(SESSION_FIRST_STORAGE_KEY, next);
      else localStorage.removeItem(SESSION_FIRST_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }, []);

  const clearDrawTimers = useCallback(() => {
    drawTimersRef.current.forEach((id) => window.clearTimeout(id));
    drawTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearDrawTimers();
  }, [clearDrawTimers]);

  const handleSelectFirstSession = (color: SessionColorGroup) => {
    clearDrawTimers();
    setIsDrawingSession(false);
    setDrawingPreviewColor(null);
    persistFirstSession(color);
  };

  const handleSwapSessions = () => {
    clearDrawTimers();
    setIsDrawingSession(false);
    setDrawingPreviewColor(null);
    persistFirstSession(firstSessionColor === 'black' ? 'white' : 'black');
  };

  const handleClearSession = () => {
    clearDrawTimers();
    setIsDrawingSession(false);
    setDrawingPreviewColor(null);
    persistFirstSession(null);
  };

  const handleDetermineSessionRandom = () => {
    clearDrawTimers();
    setIsDrawingSession(true);
    const finalWinner: SessionColorGroup = Math.random() < 0.5 ? 'white' : 'black';
    const steps = 6;
    const stepMs = 80;
    for (let i = 0; i < steps; i++) {
      const timerId = window.setTimeout(() => {
        setDrawingPreviewColor(i % 2 === 0 ? 'white' : 'black');
      }, i * stepMs);
      drawTimersRef.current.push(timerId);
    }
    const endTimerId = window.setTimeout(() => {
      setDrawingPreviewColor(null);
      setIsDrawingSession(false);
      persistFirstSession(finalWinner);
    }, steps * stepMs + 40);
    drawTimersRef.current.push(endTimerId);
  };

  const toggleSessionColorMode = () => {
    setSessionColorMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SESSION_COLOR_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  // Shuffle movement tracking state (derived synchronously from shuffleEvent.id so frame 0 uses full 0.85s flight)
  const [settledShuffleId, setSettledShuffleId] = useState<number | null>(null);
  const [dismissedTrailId, setDismissedTrailId] = useState<number | null>(null);
  const [hoveredMoveStudentId, setHoveredMoveStudentId] = useState<string | null>(null);
  const [seatCenters, setSeatCenters] = useState<Record<number, { x: number; y: number }>>({});
  const gridRef = useRef<HTMLDivElement | null>(null);
  const seatRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const hasShuffleMoves = Boolean(shuffleEvent && Object.keys(shuffleEvent.moves).length > 0);
  const isShuffling = Boolean(hasShuffleMoves && shuffleEvent && settledShuffleId !== shuffleEvent.id);
  const showMoveTrail = Boolean(
    hasShuffleMoves && shuffleEvent && dismissedTrailId !== shuffleEvent.id
  );

  const measureSeatCenters = useCallback(() => {
    const gridEl = gridRef.current;
    if (!gridEl) return;
    const gridRect = gridEl.getBoundingClientRect();
    const next: Record<number, { x: number; y: number }> = {};
    Object.entries(seatRefs.current).forEach(([key, el]) => {
      if (!el) return;
      const r = el.getBoundingClientRect();
      next[Number(key)] = {
        x: r.left - gridRect.left + r.width / 2,
        y: r.top - gridRect.top + r.height / 2,
      };
    });
    setSeatCenters(next);
  }, []);

  useEffect(() => {
    setRowsInput(state.rows);
    setColsInput(state.cols);
  }, [state.rows, state.cols]);

  useEffect(() => {
    const closeMenu = () => setOpenMenuIdx(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenuIdx(null);
        setSwapSourceIdx(null);
        if (dragCleanupRef.current) {
          dragCleanupRef.current();
          dragCleanupRef.current = null;
        }
        setSeatDrag(null);
      }
    };
    document.addEventListener('click', closeMenu);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('click', closeMenu);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (dragCleanupRef.current) {
        dragCleanupRef.current();
        dragCleanupRef.current = null;
      }
    };
  }, []);

  const findSeatIndexAtPoint = useCallback((clientX: number, clientY: number): number | null => {
    const els =
      typeof document.elementsFromPoint === 'function'
        ? document.elementsFromPoint(clientX, clientY)
        : [document.elementFromPoint(clientX, clientY)].filter((x): x is Element => Boolean(x));

    for (const el of els) {
      const seatEl = el.closest('[data-seat-index]');
      if (!seatEl) continue;
      if (seatEl.getAttribute('data-seat-disabled') === 'true') return null;
      const raw = seatEl.getAttribute('data-seat-index');
      if (raw !== null) {
        const idx = Number.parseInt(raw, 10);
        if (Number.isInteger(idx) && idx >= 0) return idx;
      }
    }
    return null;
  }, []);

  const startSeatPointerDrag = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>, seatIdx: number) => {
      if (formasiMode || swapSourceIdx !== null) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      const seat = state.seats[seatIdx];
      if (!seat || seat.disabled || !seat.studentId) return;

      if (dragCleanupRef.current) {
        dragCleanupRef.current();
        dragCleanupRef.current = null;
      }

      const rect = e.currentTarget.getBoundingClientRect();
      const cardWidth = Math.min(184, Math.max(108, Math.round(rect.width)));

      const session = {
        pointerId: e.pointerId,
        pointerType: e.pointerType,
        fromIdx: seatIdx,
        startX: e.clientX,
        startY: e.clientY,
        cardWidth,
        active: false,
        overIdx: seatIdx as number | null,
        holdTimer: null as number | null,
      };
      dragSessionRef.current = session;

      const cleanup = () => {
        if (session.holdTimer !== null) {
          window.clearTimeout(session.holdTimer);
          session.holdTimer = null;
        }
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerEnd);
        window.removeEventListener('pointercancel', onPointerEnd);
        window.removeEventListener('touchmove', onTouchMove);
        if (dragSessionRef.current === session) {
          dragSessionRef.current = null;
        }
        if (dragCleanupRef.current === cleanup) {
          dragCleanupRef.current = null;
        }
      };

      const activateDrag = (x: number, y: number) => {
        if (session.active) return;
        session.active = true;
        setOpenMenuIdx(null);
        if (session.pointerType === 'touch' && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          try {
            navigator.vibrate(15);
          } catch {
            // ignore unsupported haptics
          }
        }
        const overIdx = findSeatIndexAtPoint(x, y);
        session.overIdx = overIdx;
        setSeatDrag({
          fromIdx: session.fromIdx,
          overIdx,
          x,
          y,
          cardWidth: session.cardWidth,
        });
      };

      const onTouchMove = (te: TouchEvent) => {
        if (session.active) {
          te.preventDefault();
        }
      };

      const onPointerMove = (me: PointerEvent) => {
        if (me.pointerId !== session.pointerId) return;
        const dist = Math.hypot(me.clientX - session.startX, me.clientY - session.startY);

        if (!session.active) {
          if (session.pointerType === 'touch') {
            // Finger moved before hold completed -> user is scrolling page normally
            if (dist > 10) {
              cleanup();
            }
            return;
          }
          if (dist > 6) {
            activateDrag(me.clientX, me.clientY);
          }
          return;
        }

        const overIdx = findSeatIndexAtPoint(me.clientX, me.clientY);
        session.overIdx = overIdx;
        setSeatDrag({
          fromIdx: session.fromIdx,
          overIdx,
          x: me.clientX,
          y: me.clientY,
          cardWidth: session.cardWidth,
        });
      };

      const onPointerEnd = (ue: PointerEvent) => {
        if (ue.pointerId !== session.pointerId) return;
        const wasActive = session.active;
        const fromIdx = session.fromIdx;
        const fallbackOver = session.overIdx;
        cleanup();

        if (wasActive) {
          suppressClickRef.current = true;
          window.setTimeout(() => {
            suppressClickRef.current = false;
          }, 140);

          if (ue.type === 'pointerup') {
            const finalTarget = findSeatIndexAtPoint(ue.clientX, ue.clientY) ?? fallbackOver;
            if (finalTarget !== null && finalTarget !== fromIdx) {
              onSwapSeatsRef.current(fromIdx, finalTarget);
            }
          }
          setSeatDrag(null);
        }
      };

      if (e.pointerType === 'touch') {
        session.holdTimer = window.setTimeout(() => {
          session.holdTimer = null;
          if (dragSessionRef.current === session && !session.active) {
            activateDrag(session.startX, session.startY);
          }
        }, 220);
      }

      dragCleanupRef.current = cleanup;
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerEnd);
      window.addEventListener('pointercancel', onPointerEnd);
      window.addEventListener('touchmove', onTouchMove, { passive: false });
    },
    [formasiMode, swapSourceIdx, state.seats, findSeatIndexAtPoint]
  );

  // Measure seat coordinates & schedule flight landing + auto-dismiss of move trail
  useEffect(() => {
    if (!shuffleEvent || Object.keys(shuffleEvent.moves).length === 0) return;

    const currentId = shuffleEvent.id;
    setHoveredMoveStudentId(null);

    const rafId = window.requestAnimationFrame(measureSeatCenters);
    const flightTimer = window.setTimeout(() => {
      setSettledShuffleId(currentId);
    }, 950);
    const trailTimer = window.setTimeout(() => {
      setDismissedTrailId(currentId);
      setHoveredMoveStudentId(null);
    }, 8000);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(flightTimer);
      window.clearTimeout(trailTimer);
    };
  }, [shuffleEvent, measureSeatCenters]);

  // Re-measure seat centers on resize or POV flip while trail is visible
  useEffect(() => {
    if (!showMoveTrail) return;
    const rafId = window.requestAnimationFrame(measureSeatCenters);
    window.addEventListener('resize', measureSeatCenters);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', measureSeatCenters);
    };
  }, [showMoveTrail, state.pov, state.rows, state.cols, measureSeatCenters]);

  // Dismiss stale trail & transient swap/drag state if grid dimensions change
  useEffect(() => {
    if (shuffleEvent) {
      setDismissedTrailId(shuffleEvent.id);
      setSettledShuffleId(shuffleEvent.id);
    }
    setHoveredMoveStudentId(null);
    setSwapSourceIdx(null);
    if (dragCleanupRef.current) {
      dragCleanupRef.current();
      dragCleanupRef.current = null;
    }
    setSeatDrag(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.rows, state.cols]);

  const studentMap = new Map<string, Student>();
  state.students.forEach((s) => studentMap.set(s.id, s));

  const presentStudents = state.students.filter((s) => s.status === 'present');
  const absentCount = state.students.length - presentStudents.length;
  const activeSeatsCount = state.seats.filter((s) => !s.disabled).length;
  const occupiedCount = state.seats.filter((s) => s.studentId && !s.disabled).length;
  const occupancyPct =
    state.students.length > 0
      ? ((presentStudents.length / state.students.length) * 100).toFixed(1)
      : '0';

  const formasiStr = computeFormasi(state.rows, state.cols, state.seats, state.pov);
  const visualDesk = getVisualTeacherDeskPos(state.teacherDeskPos, state.pov);

  const totalSeats = state.rows * state.cols;
  const safeCols = Math.max(1, state.cols);
  const indices: number[] = [];
  for (let i = 0; i < totalSeats; i++) indices.push(i);
  if (state.pov !== 'student') indices.reverse();

  let whiteGroupCount = 0;
  let blackGroupCount = 0;
  for (let i = 0; i < totalSeats; i++) {
    const s = state.seats[i];
    if (s && !s.disabled && s.studentId && studentMap.has(s.studentId)) {
      if (i % safeCols % 2 === 0) whiteGroupCount++;
      else blackGroupCount++;
    }
  }

  const barPct = Math.min(100, (2 / safeCols) * 100).toFixed(2);
  const teacherBarWidth = `calc(${barPct}% + 12px)`;

  const handleApply = () => {
    const r = Math.max(1, Math.min(10, Number(rowsInput) || 4));
    const c = Math.max(1, Math.min(12, Number(colsInput) || 5));
    setRowsInput(r);
    setColsInput(c);
    onApplyGridSize(r, c);
  };

  const renderTeacherDeskBar = () => {
    const alignClass =
      visualDesk.align === 'left'
        ? 'mr-auto'
        : visualDesk.align === 'center'
          ? 'mx-auto'
          : 'ml-auto';

    return (
      <div
        draggable
        data-testid="teacher-desk"
        data-desk-pos={state.teacherDeskPos}
        data-visual-edge={visualDesk.edge}
        data-visual-align={visualDesk.align}
        onDragStart={(e) => {
          e.dataTransfer.setData('text/plain', 'teacher-desk');
          e.dataTransfer.effectAllowed = 'move';
          setIsDraggingDesk(true);
        }}
        onDragEnd={() => {
          setIsDraggingDesk(false);
          setDragOverSlot(null);
        }}
        style={{ width: teacherBarWidth }}
        className={`group min-w-[258px] max-w-full ${alignClass} py-2.5 px-3 sm:px-3.5 rounded-xl bg-[var(--accent-primary)] text-white shadow-md flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing select-none transition-all ${
          isDraggingDesk ? 'opacity-60 ring-2 ring-white/50 scale-[0.98]' : ''
        }`}
        title="Seret untuk memindahkan Meja Guru, atau gunakan tombol posisi"
      >
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <GripVertical className="hidden sm:block w-4 h-4 shrink-0 opacity-75" aria-hidden="true" />
          <Monitor className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="font-display text-lg font-bold whitespace-nowrap">{t('teacher_desk')}</span>
        </div>

        {/* Direct 1-click position buttons (desktop + mobile + keyboard accessible) */}
        <div className="flex items-center gap-0.5 bg-black/15 rounded-lg p-0.5 shrink-0">
          <button
            type="button"
            onClick={() =>
              onChangeTeacherDeskPos(moveTeacherDeskVisual(state.teacherDeskPos, state.pov, 'left'))
            }
            aria-label="Pindah Meja Guru ke kiri"
            title="Pindah ke kiri"
            className={`p-1 rounded-md cursor-pointer transition-colors ${
              visualDesk.align === 'left'
                ? 'bg-white/25 text-white'
                : 'text-white/75 hover:bg-white/15 hover:text-white'
            }`}
          >
            <AlignStartHorizontal className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeTeacherDeskPos(
                moveTeacherDeskVisual(state.teacherDeskPos, state.pov, 'center')
              )
            }
            aria-label="Pindah Meja Guru ke tengah"
            title="Pindah ke tengah"
            className={`p-1 rounded-md cursor-pointer transition-colors ${
              visualDesk.align === 'center'
                ? 'bg-white/25 text-white'
                : 'text-white/75 hover:bg-white/15 hover:text-white'
            }`}
          >
            <AlignCenterHorizontal className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeTeacherDeskPos(
                moveTeacherDeskVisual(state.teacherDeskPos, state.pov, 'right')
              )
            }
            aria-label="Pindah Meja Guru ke kanan"
            title="Pindah ke kanan"
            className={`p-1 rounded-md cursor-pointer transition-colors ${
              visualDesk.align === 'right'
                ? 'bg-white/25 text-white'
                : 'text-white/75 hover:bg-white/15 hover:text-white'
            }`}
          >
            <AlignEndHorizontal className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeTeacherDeskPos(
                moveTeacherDeskVisual(state.teacherDeskPos, state.pov, 'toggle-edge')
              )
            }
            aria-label="Pindah Meja Guru ke atas atau bawah"
            title="Pindah ke sisi berlawanan (atas/bawah)"
            className="p-1 rounded-md text-white/80 hover:bg-white/15 hover:text-white cursor-pointer transition-colors"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  };

  const renderDockZone = (edge: 'top' | 'bottom') => {
    const showDropSlots = isDraggingDesk || formasiMode;
    const isDeskHere = visualDesk.edge === edge;

    if (!showDropSlots && !isDeskHere) return null;

    return (
      <div className={edge === 'top' ? 'mb-4' : 'mt-4'}>
        {showDropSlots && (
          <div className="grid grid-cols-3 gap-2 mb-2">
            {ALIGN_SLOTS.map(({ align, label }) => {
              const slotKey = `${edge}-${align}`;
              const isActive = visualDesk.edge === edge && visualDesk.align === align;
              const isOver = dragOverSlot === slotKey;
              return (
                <button
                  key={slotKey}
                  type="button"
                  onClick={() =>
                    onChangeTeacherDeskPos(fromVisualTeacherDeskPos(edge, align, state.pov))
                  }
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverSlot !== slotKey) setDragOverSlot(slotKey);
                  }}
                  onDragLeave={() => {
                    if (dragOverSlot === slotKey) setDragOverSlot(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    onChangeTeacherDeskPos(fromVisualTeacherDeskPos(edge, align, state.pov));
                    setIsDraggingDesk(false);
                    setDragOverSlot(null);
                  }}
                  className={`py-2 px-3 rounded-xl border-2 border-dashed text-xs font-medium transition-colors cursor-pointer ${
                    isOver
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                      : isActive
                        ? 'border-[var(--accent-primary)]/60 bg-[var(--accent-primary)]/10 text-[var(--accent-primary)]'
                        : 'border-[var(--border-secondary)] text-[var(--text-muted)] hover:border-[var(--accent-primary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {edge === 'top' ? `Atas · ${label}` : `Bawah · ${label}`}
                </button>
              );
            })}
          </div>
        )}

        {isDeskHere && <div className="flex w-full">{renderTeacherDeskBar()}</div>}
      </div>
    );
  };

  return (
    <section className="max-w-[1360px] mx-auto px-3.5 md:px-6">
      {/* Header Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5 p-4 md:px-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-primary)] shadow-xs">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <h1 className="font-display text-2xl font-bold text-[var(--text-primary)] leading-none">
            {t('seating_title')}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
            <span className="font-mono-num font-semibold text-[var(--accent-primary)]">
              {occupiedCount} / {presentStudents.length}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num" title="Formasi per baris">
              {formasiStr}
            </span>
            <span aria-hidden="true">·</span>
            <span>{state.pov === 'teacher' ? t('pov_teacher_label') : t('pov_student_label')}</span>
          </div>
          {activeClassName && (
            <button
              type="button"
              onClick={onOpenClassSelector}
              className="font-display text-lg font-bold text-[var(--accent-primary)] hover:underline cursor-pointer truncate max-w-[240px]"
              title="Klik untuk ganti kelas"
            >
              {activeClassName}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {/* Mobile & Tablet POV Toggle (shown < xl; wide desktop uses top toolbar) */}
          <div
            data-testid="mobile-pov-toggle"
            className="flex xl:hidden p-0.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-primary)] gap-0.5"
          >
            <button
              type="button"
              onClick={() => onChangePov('teacher')}
              aria-pressed={state.pov === 'teacher'}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                state.pov === 'teacher'
                  ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t('pov_teacher')}
            </button>
            <button
              type="button"
              onClick={() => onChangePov('student')}
              aria-pressed={state.pov === 'student'}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                state.pov === 'student'
                  ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t('pov_student')}
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setFormasiMode((v) => !v);
              setOpenMenuIdx(null);
              setSwapSourceIdx(null);
              if (dragCleanupRef.current) {
                dragCleanupRef.current();
                dragCleanupRef.current = null;
              }
              setSeatDrag(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border cursor-pointer transition-colors ${
              formasiMode
                ? 'bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]'
                : 'bg-[var(--bg-secondary)] text-[var(--text-primary)] border-[var(--border-primary)] hover:bg-[var(--bg-card)]'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>{formasiMode ? t('btn_done_formasi') : t('btn_edit_formasi')}</span>
          </button>

          <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
            <label htmlFor="input-rows" className="font-medium">
              {t('label_rows')}
            </label>
            <input
              id="input-rows"
              type="number"
              min={1}
              max={10}
              value={rowsInput}
              onChange={(e) => setRowsInput(Number(e.target.value))}
              onKeyDown={(e) => e.key === 'Enter' && handleApply()}
              className="w-12 py-1 px-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-input)] text-center text-[var(--text-primary)] font-mono-num"
            />
            <label htmlFor="input-cols" className="font-medium">
              {t('label_cols')}
            </label>
            <input
              id="input-cols"
              type="number"
              min={1}
              max={12}
              value={colsInput}
              onChange={(e) => setColsInput(Number(e.target.value))}
              onKeyDown={(e) => e.key === 'Enter' && handleApply()}
              className="w-12 py-1 px-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-input)] text-center text-[var(--text-primary)] font-mono-num"
            />
            <button
              type="button"
              onClick={handleApply}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-card)] text-[var(--text-primary)] font-medium cursor-pointer transition-colors"
            >
              <Check className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('btn_apply')}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={toggleSessionColorMode}
            aria-pressed={sessionColorMode}
            data-testid="toggle-session-color"
            title="Warnai bangku Hitam-Putih berselang-seling per lajur untuk kelompok sesi ujian"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border cursor-pointer transition-colors ${
              sessionColorMode
                ? 'bg-neutral-900 text-white border-neutral-700 dark:bg-white dark:text-neutral-900 dark:border-neutral-300'
                : 'bg-[var(--bg-secondary)] text-[var(--text-primary)] border-[var(--border-primary)] hover:bg-[var(--bg-card)]'
            }`}
          >
            <Contrast className="w-3.5 h-3.5" />
            <span>Sesi Ujian</span>
          </button>

          <button
            type="button"
            onClick={() => setShowStats((v) => !v)}
            aria-expanded={showStats}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-card)] text-[var(--text-primary)] text-xs font-medium cursor-pointer transition-colors"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('btn_stats')}</span>
          </button>
        </div>
      </div>

      {/* Exam Session Selector ("Tentukan Sesi") */}
      {sessionColorMode && (() => {
        const activeFirst = isDrawingSession ? drawingPreviewColor : firstSessionColor;
        const whiteSessionNum = activeFirst === 'white' ? 1 : activeFirst === 'black' ? 2 : null;
        const blackSessionNum = activeFirst === 'black' ? 1 : activeFirst === 'white' ? 2 : null;

        return (
          <div
            data-testid="session-legend"
            className="mb-4 px-3.5 py-2 rounded-xl bg-[var(--bg-card)]/95 border border-[var(--border-primary)] shadow-xs flex flex-wrap items-center justify-between gap-2.5 text-xs text-[var(--text-secondary)]"
          >
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="session-choice-white"
                onClick={() => handleSelectFirstSession('white')}
                title="Klik untuk menjadikan kelompok Putih sebagai Sesi 1"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition-all cursor-pointer ${
                  whiteSessionNum === 1
                    ? 'bg-[var(--accent-primary)]/10 border-[var(--accent-primary)] text-[var(--text-primary)] shadow-2xs'
                    : 'bg-[var(--bg-secondary)]/70 border-[var(--border-primary)] hover:border-[var(--border-secondary)] text-[var(--text-primary)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="w-3.5 h-3.5 rounded-sm bg-white border border-neutral-400 shadow-2xs shrink-0"
                />
                <strong className="font-semibold">Putih</strong>
                <span className="font-mono-num text-[var(--text-muted)]">· {whiteGroupCount}</span>
                {whiteSessionNum !== null && (
                  <span
                    data-testid="session-badge-white"
                    className={`ml-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold leading-none ${
                      whiteSessionNum === 1
                        ? 'bg-[var(--accent-primary)] text-white'
                        : 'bg-[var(--bg-card)] text-[var(--text-secondary)] border border-[var(--border-primary)]'
                    }`}
                  >
                    Sesi {whiteSessionNum}
                  </span>
                )}
              </button>

              <button
                type="button"
                data-testid="session-choice-black"
                onClick={() => handleSelectFirstSession('black')}
                title="Klik untuk menjadikan kelompok Hitam sebagai Sesi 1"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition-all cursor-pointer ${
                  blackSessionNum === 1
                    ? 'bg-[var(--accent-primary)]/10 border-[var(--accent-primary)] text-[var(--text-primary)] shadow-2xs'
                    : 'bg-[var(--bg-secondary)]/70 border-[var(--border-primary)] hover:border-[var(--border-secondary)] text-[var(--text-primary)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="w-3.5 h-3.5 rounded-sm bg-[#18181b] border border-neutral-500 shadow-2xs shrink-0"
                />
                <strong className="font-semibold">Hitam</strong>
                <span className="font-mono-num text-[var(--text-muted)]">· {blackGroupCount}</span>
                {blackSessionNum !== null && (
                  <span
                    data-testid="session-badge-black"
                    className={`ml-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold leading-none ${
                      blackSessionNum === 1
                        ? 'bg-[var(--accent-primary)] text-white'
                        : 'bg-[var(--bg-card)] text-[var(--text-secondary)] border border-[var(--border-primary)]'
                    }`}
                  >
                    Sesi {blackSessionNum}
                  </span>
                )}
              </button>
            </div>

            <div className="flex items-center gap-1.5 ml-auto sm:ml-0">
              <button
                type="button"
                data-testid="btn-determine-session"
                onClick={handleDetermineSessionRandom}
                disabled={isDrawingSession}
                title="Acak warna mana yang menjadi Sesi 1 dan Sesi 2"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] disabled:opacity-70 text-white font-semibold cursor-pointer transition-colors shadow-2xs"
              >
                <Dices className={`w-3.5 h-3.5 ${isDrawingSession ? 'animate-spin' : ''}`} />
                <span>{isDrawingSession ? 'Mengundi...' : 'Tentukan Sesi'}</span>
              </button>

              {firstSessionColor !== null && !isDrawingSession && (
                <>
                  <button
                    type="button"
                    data-testid="btn-swap-session"
                    onClick={handleSwapSessions}
                    title="Tukar Sesi 1 dan Sesi 2"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-card)] text-[var(--text-primary)] font-medium cursor-pointer transition-colors"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Tukar</span>
                  </button>
                  <button
                    type="button"
                    data-testid="btn-clear-session"
                    onClick={handleClearSession}
                    aria-label="Reset penentuan sesi"
                    title="Reset penentuan sesi"
                    className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] cursor-pointer transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>
        );
      })()}

      {/* Stats Strip */}
      {showStats && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 mb-5 p-3.5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-primary)] shadow-xs">
          <div className="rounded-xl bg-[var(--bg-secondary)] p-3 text-center">
            <div className="font-display text-2xl font-bold text-[var(--accent-primary)] tabular-nums">
              {state.students.length}
            </div>
            <div className="text-xs text-[var(--text-muted)] mt-0.5">{t('stat_total')}</div>
          </div>
          <div className="rounded-xl bg-[var(--bg-secondary)] p-3 text-center">
            <div className="font-display text-2xl font-bold text-[#16a34a] tabular-nums">
              {presentStudents.length}
            </div>
            <div className="text-xs text-[var(--text-muted)] mt-0.5">{t('stat_present')}</div>
          </div>
          <div className="rounded-xl bg-[var(--bg-secondary)] p-3 text-center">
            <div className="font-display text-2xl font-bold text-[#dc2626] tabular-nums">
              {absentCount}
            </div>
            <div className="text-xs text-[var(--text-muted)] mt-0.5">{t('stat_absent')}</div>
          </div>
          <div className="rounded-xl bg-[var(--bg-secondary)] p-3 text-center">
            <div className="font-display text-2xl font-bold text-[var(--text-primary)] tabular-nums">
              {activeSeatsCount}
            </div>
            <div className="text-xs text-[var(--text-muted)] mt-0.5">{t('stat_seats')}</div>
          </div>
          <div className="rounded-xl bg-[var(--bg-secondary)] p-3 text-center col-span-2 sm:col-span-1">
            <div className="font-display text-2xl font-bold text-[var(--accent-primary)] tabular-nums">
              {occupancyPct}%
            </div>
            <div className="text-xs text-[var(--text-muted)] mt-0.5">{t('stat_occupancy')}</div>
          </div>
        </div>
      )}

      {/* Post-Shuffle Movement Tracking Bar */}
      {showMoveTrail && shuffleEvent && Object.keys(shuffleEvent.moves).length > 0 && (
        <div
          data-testid="shuffle-trail-banner"
          className="mb-3.5 px-3.5 py-2 rounded-xl bg-[var(--seat-highlight-bg)] border border-[var(--seat-highlight-border)]/45 flex items-center justify-between gap-2 text-xs text-[var(--text-primary)]"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Route className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
            <span className="truncate">
              <strong className="font-semibold text-[var(--accent-primary)]">
                {Object.keys(shuffleEvent.moves).length} siswa
              </strong>{' '}
              berpindah bangku · Ketuk/arahkan ke bangku untuk melihat jalur pindah
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              if (shuffleEvent) setDismissedTrailId(shuffleEvent.id);
              setHoveredMoveStudentId(null);
            }}
            aria-label="Sembunyikan jejak perpindahan"
            className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)] cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 2-Tap Menu Swap Mode Banner */}
      {swapSourceIdx !== null && (() => {
        const srcSeat = state.seats[swapSourceIdx];
        const srcStudent = srcSeat?.studentId ? studentMap.get(srcSeat.studentId) : null;
        if (!srcStudent) return null;
        return (
          <div
            data-testid="swap-mode-banner"
            className="mb-3.5 px-3.5 py-2 rounded-xl bg-[var(--accent-primary)]/12 border border-[var(--accent-primary)]/45 flex items-center justify-between gap-2.5 text-xs text-[var(--text-primary)]"
          >
            <div className="flex items-center gap-2 min-w-0">
              <ArrowLeftRight className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
              <span className="leading-snug">
                <strong className="font-semibold text-[var(--accent-primary)]">
                  {srcStudent.name}
                </strong>{' '}
                <span className="font-mono-num text-[var(--text-muted)]">
                  (#{swapSourceIdx + 1})
                </span>
                {' · '}
                {t('swap_banner_prompt')}
              </span>
            </div>
            <button
              type="button"
              data-testid="btn-cancel-swap-mode"
              onClick={() => setSwapSourceIdx(null)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] hover:bg-[var(--bg-secondary)] text-[var(--text-primary)] font-medium cursor-pointer shrink-0 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              <span>{t('btn_cancel')}</span>
            </button>
          </div>
        );
      })()}

      {/* Seating Grid + Movable Teacher Desk */}
      <div className="flex flex-col">
        {renderDockZone('top')}

        <LayoutGroup id="seating-chart-group">
          <div className="relative" ref={gridRef}>
            <div
              data-testid="seating-grid"
              data-shuffling={isShuffling ? 'true' : 'false'}
              className="grid gap-2 md:gap-3 w-full"
              style={{ gridTemplateColumns: `repeat(${state.cols}, minmax(0, 1fr))` }}
            >
              {indices.map((seatIdx) => {
                const seat = state.seats[seatIdx] || {
                  studentId: null,
                  locked: false,
                  disabled: false,
                };
                const student = seat.studentId ? studentMap.get(seat.studentId) || null : null;
                const isHighlighted = Boolean(student && highlightedStudentId === student.id);
                const isMenuOpen = openMenuIdx === seatIdx;
                const moveInfo =
                  showMoveTrail && student && shuffleEvent ? shuffleEvent.moves[student.id] : undefined;
                const isMovingNow = Boolean(isShuffling && moveInfo);
                const tappedMoveStudentId =
                  openMenuIdx !== null ? state.seats[openMenuIdx]?.studentId ?? null : null;
                const activeMoveStudentId = hoveredMoveStudentId || tappedMoveStudentId;
                const hoveredMove =
                  showMoveTrail && activeMoveStudentId && shuffleEvent
                    ? shuffleEvent.moves[activeMoveStudentId]
                    : undefined;
                const isHoveredOrigin = Boolean(hoveredMove && hoveredMove.fromSeat === seatIdx);
                const isHoveredTarget = Boolean(
                  activeMoveStudentId && student?.id === activeMoveStudentId && hoveredMove
                );

                if (seat.disabled && !formasiMode) {
                  return (
                    <div
                      key={`seat-${seatIdx}`}
                      ref={(el) => {
                        seatRefs.current[seatIdx] = el;
                      }}
                      className="min-h-[96px] md:min-h-[116px] invisible"
                    />
                  );
                }

                const colIdx = seatIdx % safeCols;
                const sessionGroup: 1 | 2 = colIdx % 2 === 0 ? 1 : 2;
                const isSessionWhite = sessionColorMode && sessionGroup === 1;
                const isSessionBlack = sessionColorMode && sessionGroup === 2;

                const isDragOrigin = Boolean(seatDrag && seatDrag.fromIdx === seatIdx);
                const isDropTarget = Boolean(
                  seatDrag && !seat.disabled && seatDrag.overIdx === seatIdx && seatDrag.fromIdx !== seatIdx
                );
                const isSwapSource = swapSourceIdx === seatIdx;
                const isSwapModeTarget = Boolean(
                  swapSourceIdx !== null && swapSourceIdx !== seatIdx && !seat.disabled
                );
                const canDragSeat = Boolean(
                  !formasiMode && swapSourceIdx === null && !seat.disabled && student
                );

                const seatSurfaceClass = seat.disabled
                  ? 'border-dashed border-2 border-[var(--border-secondary)] opacity-55 hover:opacity-85 hover:border-[var(--accent-primary)] bg-transparent'
                  : sessionColorMode
                    ? `${
                        isSessionWhite
                          ? 'bg-white/95 text-neutral-900 border-neutral-300 hover:bg-white'
                          : 'bg-[#18181b]/95 text-neutral-50 border-neutral-700 hover:bg-[#232328]'
                      } ${
                        isDropTarget
                          ? 'border-dashed border-2 border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]/60 scale-[1.02] shadow-md'
                          : isDragOrigin
                            ? 'border-dashed border-2 border-[var(--accent-primary)]/65 opacity-45 scale-[0.98]'
                            : isSwapSource || isHighlighted || isHoveredTarget
                              ? 'border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]/65 shadow-md'
                              : isHoveredOrigin
                                ? 'border-dashed border-2 border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]/35'
                                : isSwapModeTarget
                                  ? 'hover:border-[var(--accent-primary)] hover:ring-2 hover:ring-[var(--accent-primary)]/40 shadow-sm'
                                  : seat.locked
                                    ? 'border-[var(--seat-locked-border)] ring-2 ring-amber-400/55 shadow-sm'
                                    : 'shadow-sm'
                      }`
                    : isDropTarget
                      ? 'bg-[var(--seat-highlight-bg)] border-dashed border-2 border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]/45 scale-[1.02] shadow-md'
                      : isDragOrigin
                        ? 'bg-[var(--bg-card)] border-dashed border-2 border-[var(--accent-primary)]/65 opacity-45 scale-[0.98]'
                        : isSwapSource || isHighlighted || isHoveredTarget
                          ? 'bg-[var(--seat-highlight-bg)] border-[var(--seat-highlight-border)] ring-2 ring-[var(--accent-primary)]/35 shadow-md'
                          : isHoveredOrigin
                            ? 'bg-[var(--bg-card)] border-dashed border-2 border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]/20'
                            : isSwapModeTarget
                              ? 'bg-[var(--bg-card)] border-[var(--border-primary)] hover:border-[var(--accent-primary)] hover:ring-2 hover:ring-[var(--accent-primary)]/30 shadow-xs'
                              : seat.locked
                                ? 'bg-[var(--seat-locked-bg)] border-[var(--seat-locked-border)] shadow-xs'
                                : 'bg-[var(--bg-card)] border-[var(--border-primary)] hover:border-[var(--border-secondary)] hover:bg-[var(--bg-card-hover)] shadow-xs';

                const seatNumberColorClass =
                  !seat.disabled && isSessionWhite
                    ? 'text-neutral-500'
                    : !seat.disabled && isSessionBlack
                      ? 'text-neutral-400'
                      : 'text-[var(--text-muted)]';

                const studentNameColorClass = isSessionWhite
                  ? 'text-neutral-900 font-semibold'
                  : isSessionBlack
                    ? 'text-neutral-50 font-semibold'
                    : 'text-[var(--text-primary)] font-medium';

                const emptyLabelColorClass =
                  !seat.disabled && isSessionWhite
                    ? 'text-neutral-500 italic'
                    : !seat.disabled && isSessionBlack
                      ? 'text-neutral-400 italic'
                      : 'text-[var(--text-muted)] italic';

                const flyingCardClass = isMovingNow
                  ? `${
                      isSessionWhite
                        ? 'bg-white/95'
                        : isSessionBlack
                          ? 'bg-[#18181b]/95'
                          : 'bg-[var(--bg-card)]/95'
                    } shadow-lg ring-1 ring-[var(--accent-primary)]/55 px-1 py-1`
                  : '';

                const seatSessionAttr =
                  !sessionColorMode || seat.disabled
                    ? 'off'
                    : firstSessionColor === null
                      ? 'unassigned'
                      : (firstSessionColor === 'white' && isSessionWhite) ||
                          (firstSessionColor === 'black' && isSessionBlack)
                        ? '1'
                        : '2';

                return (
                  <div
                    key={`seat-${seatIdx}`}
                    data-seat-index={seatIdx}
                    data-seat-disabled={seat.disabled ? 'true' : 'false'}
                    data-seat-number={seatIdx + 1}
                    data-seat-color={
                      sessionColorMode && !seat.disabled
                        ? isSessionWhite
                          ? 'white'
                          : 'black'
                        : 'off'
                    }
                    data-session={seatSessionAttr}
                    ref={(el) => {
                      seatRefs.current[seatIdx] = el;
                    }}
                    onMouseEnter={() => {
                      if (moveInfo && student) setHoveredMoveStudentId(student.id);
                    }}
                    onMouseLeave={() => {
                      if (hoveredMoveStudentId === student?.id) setHoveredMoveStudentId(null);
                    }}
                    className={`relative rounded-2xl border p-2.5 md:p-3 flex flex-col items-center justify-center gap-1.5 min-h-[96px] md:min-h-[116px] transition-all duration-150 ${
                      isMenuOpen
                        ? 'z-[150]'
                        : isDropTarget
                          ? 'z-[50]'
                          : isHoveredTarget
                            ? 'z-[45]'
                            : isMovingNow
                              ? 'z-[30]'
                              : 'z-0'
                    } ${seatSurfaceClass}`}
                  >
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        if (canDragSeat) {
                          startSeatPointerDrag(e, seatIdx);
                        }
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (suppressClickRef.current) {
                          suppressClickRef.current = false;
                          return;
                        }
                        if (formasiMode) {
                          onToggleDisable(seatIdx);
                          return;
                        }
                        if (swapSourceIdx !== null && !seat.disabled) {
                          if (swapSourceIdx === seatIdx) {
                            setSwapSourceIdx(null);
                          } else {
                            onSwapSeats(swapSourceIdx, seatIdx);
                            setSwapSourceIdx(null);
                          }
                          return;
                        }
                        if (!seat.disabled) {
                          setOpenMenuIdx((prev) => (prev === seatIdx ? null : seatIdx));
                        }
                      }}
                      onFocus={() => {
                        if (moveInfo && student) setHoveredMoveStudentId(student.id);
                      }}
                      onBlur={() => {
                        if (hoveredMoveStudentId === student?.id) setHoveredMoveStudentId(null);
                      }}
                      aria-label={
                        seat.disabled
                          ? `Aktifkan kursi ${seatIdx + 1}`
                          : student
                            ? moveInfo
                              ? `Kursi ${seatIdx + 1}: ${student.name}, pindah dari kursi ${moveInfo.fromSeat + 1}`
                              : `Kursi ${seatIdx + 1}: ${student.name}`
                            : `Kursi ${seatIdx + 1}: Kosong`
                      }
                      className={`w-full h-full flex flex-col items-center justify-center gap-1.5 text-center select-none ${
                        canDragSeat
                          ? 'cursor-grab active:cursor-grabbing'
                          : 'cursor-pointer'
                      }`}
                    >
                      <span
                        className={`absolute top-1.5 left-2 text-[10px] font-mono-num font-semibold ${seatNumberColorClass}`}
                      >
                        {seatIdx + 1}
                      </span>

                      {isDropTarget && (
                        <span
                          data-testid={`seat-drop-label-${seatIdx + 1}`}
                          className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-md bg-[var(--accent-primary)] text-white text-[10px] font-bold leading-none pointer-events-none shadow-sm z-10 whitespace-nowrap"
                        >
                          {student ? t('swap_target_swap') : t('swap_target_move')}
                        </span>
                      )}

                      {!isDropTarget && isSwapSource && (
                        <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-[var(--accent-primary)] text-white text-[9px] font-bold leading-none pointer-events-none">
                          {t('swap_selected_badge')}
                        </span>
                      )}

                      {!isDropTarget && !isSwapSource && seat.locked && !seat.disabled && (
                        <span
                          data-testid={`seat-lock-badge-${seatIdx + 1}`}
                          className="absolute top-1.5 right-2 w-4 h-4 rounded-full bg-[var(--seat-locked-border)] text-white flex items-center justify-center"
                          title={t('ctx_lock')}
                        >
                          <Lock className="w-2.5 h-2.5" />
                        </span>
                      )}

                      {!isDropTarget && !isSwapSource && !seat.locked && !seat.disabled && moveInfo && (
                        <span
                          data-testid={`seat-moved-from-${seatIdx + 1}`}
                          title={`Pindah dari kursi #${moveInfo.fromSeat + 1} ke #${seatIdx + 1}`}
                          className="absolute top-1.5 right-1.5 px-1 py-0.5 rounded-md bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] text-[9px] font-mono-num font-bold leading-none"
                        >
                          ← #{moveInfo.fromSeat + 1}
                        </span>
                      )}

                      {isHoveredOrigin && !seat.disabled && (
                        <span className="absolute bottom-1 right-1.5 px-1 py-0.5 rounded bg-[var(--accent-primary)] text-white text-[9px] font-semibold leading-none pointer-events-none">
                          Asal
                        </span>
                      )}

                      {student && !seat.disabled ? (
                        <motion.div
                          key={student.id}
                          layoutId={`seat-student-${student.id}`}
                          layout="position"
                          transition={{
                            layout: {
                              duration: isShuffling ? 0.85 : 0.35,
                              ease: [0.22, 1, 0.36, 1],
                            },
                          }}
                          className={`mt-2 w-full flex flex-col items-center justify-center gap-1 rounded-xl transition-shadow ${flyingCardClass}`}
                        >
                          <AvatarSvg gender={student.gender} size={40} />
                          <p
                            className={`text-[11px] md:text-xs leading-tight break-words w-full line-clamp-2 ${studentNameColorClass}`}
                          >
                            {student.name}
                          </p>
                        </motion.div>
                      ) : (
                        <>
                          <div className="mt-2">
                            <AvatarSvg gender={null} size={40} />
                          </div>
                          <p
                            className={`text-[11px] md:text-xs leading-tight break-words w-full line-clamp-2 ${emptyLabelColorClass}`}
                          >
                            {seat.disabled ? '— —' : t('opt_absent')}
                          </p>
                        </>
                      )}
                    </button>

                    {/* Context Menu */}
                    {isMenuOpen && !seat.disabled && (
                      <div
                        role="menu"
                        onClick={(e) => e.stopPropagation()}
                        className="absolute top-8 right-1.5 min-w-[174px] rounded-xl bg-[var(--bg-card)] border border-[var(--border-primary)] shadow-xl p-1.5 flex flex-col gap-0.5 z-[200]"
                      >
                        {student && (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setSwapSourceIdx(seatIdx);
                              setOpenMenuIdx(null);
                            }}
                            className="flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/10 cursor-pointer text-left"
                          >
                            <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                            <span>{t('ctx_swap')}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            onToggleLock(seatIdx);
                            setOpenMenuIdx(null);
                          }}
                          className="flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)] cursor-pointer text-left"
                        >
                          {seat.locked ? (
                            <LockOpen className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <Lock className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>{seat.locked ? t('ctx_unlock') : t('ctx_lock')}</span>
                        </button>

                        {student && (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              onToggleGender(seatIdx);
                              setOpenMenuIdx(null);
                            }}
                            className="flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)] cursor-pointer text-left"
                          >
                            <UserRound className="w-3.5 h-3.5 shrink-0" />
                            <span>{t('ctx_gender')}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            onToggleDisable(seatIdx);
                            setOpenMenuIdx(null);
                          }}
                          className="flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:bg-red-500/10 hover:text-[#dc2626] cursor-pointer text-left"
                        >
                          <Ban className="w-3.5 h-3.5 shrink-0" />
                          <span>{t('ctx_disable')}</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* SVG Trajectory Overlay: subtle flow arcs during flight + crisp arrow on hover/tap */}
            {(() => {
              const tappedStudentId =
                openMenuIdx !== null ? state.seats[openMenuIdx]?.studentId ?? null : null;
              const focusedStudentId =
                hoveredMoveStudentId ||
                (tappedStudentId && shuffleEvent?.moves[tappedStudentId] ? tappedStudentId : null);
              if (!showMoveTrail || !shuffleEvent || (!isShuffling && !focusedStudentId)) {
                return null;
              }
              return (
                <svg
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 w-full h-full z-[40] overflow-hidden"
                >
                  <defs>
                    <marker
                      id="shuffle-arrow-head"
                      viewBox="0 0 10 10"
                      refX="7.5"
                      refY="5"
                      markerWidth="6"
                      markerHeight="6"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--accent-primary)" />
                    </marker>
                  </defs>

                  {Object.entries(shuffleEvent.moves).map(([stuId, { fromSeat, toSeat }]) => {
                    const isFocused = focusedStudentId === stuId;
                    if (focusedStudentId && !isFocused) return null;
                    const from = seatCenters[fromSeat];
                    const to = seatCenters[toSeat];
                    if (!from || !to) return null;

                    const dx = to.x - from.x;
                    const dy = to.y - from.y;
                    const dist = Math.hypot(dx, dy);
                    if (dist < 4) return null;

                    // Gentle perpendicular arc offset clamped so path stays cleanly inside the grid
                    const curve = Math.min(34, dist * 0.16);
                    const nx = -dy / dist;
                    const ny = dx / dist;
                    const cx = (from.x + to.x) / 2 + nx * curve;
                    const cy = (from.y + to.y) / 2 + ny * curve;
                    const d = `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;

                    return (
                      <g key={`trail-${stuId}`}>
                        <motion.path
                          d={d}
                          fill="none"
                          stroke="var(--accent-primary)"
                          strokeWidth={isFocused ? 2.5 : 1.5}
                          strokeDasharray={isFocused ? '6 4' : '4 5'}
                          strokeLinecap="round"
                          markerEnd={isFocused ? 'url(#shuffle-arrow-head)' : undefined}
                          initial={{ pathLength: 0, opacity: 0 }}
                          animate={{
                            pathLength: 1,
                            opacity: isFocused ? 0.92 : 0.24,
                          }}
                          transition={{ duration: isFocused ? 0.35 : 0.65, ease: 'easeOut' }}
                        />
                        {isFocused && (
                          <circle
                            cx={from.x}
                            cy={from.y}
                            r={5}
                            fill="var(--accent-primary)"
                            opacity={0.9}
                          />
                        )}
                      </g>
                    );
                  })}
                </svg>
              );
            })()}
          </div>
        </LayoutGroup>

        {renderDockZone('bottom')}
      </div>

      {/* Floating Seat Drag Preview (Desktop Mouse & Mobile Touch) */}
      {seatDrag && (() => {
        const dragSeat = state.seats[seatDrag.fromIdx];
        const dragStudent = dragSeat?.studentId ? studentMap.get(dragSeat.studentId) : null;
        if (!dragSeat || !dragStudent) return null;
        const dragIsWhite = sessionColorMode && seatDrag.fromIdx % safeCols % 2 === 0;
        const ghostSurface = sessionColorMode
          ? dragIsWhite
            ? 'bg-white text-neutral-900 border-[var(--accent-primary)]'
            : 'bg-[#18181b] text-neutral-50 border-[var(--accent-primary)]'
          : 'bg-[var(--bg-card)] text-[var(--text-primary)] border-[var(--accent-primary)]';

        return (
          <div
            data-testid="seat-drag-ghost"
            aria-hidden="true"
            style={{
              width: `${seatDrag.cardWidth}px`,
              transform: `translate3d(${Math.round(seatDrag.x - seatDrag.cardWidth / 2)}px, ${Math.round(seatDrag.y - 42)}px, 0) scale(0.96)`,
            }}
            className={`fixed top-0 left-0 z-[600] pointer-events-none select-none rounded-2xl border-2 p-2.5 shadow-2xl ring-4 ring-[var(--accent-primary)]/20 flex flex-col items-center justify-center gap-1 ${ghostSurface}`}
          >
            <span className="absolute top-1.5 left-2 text-[10px] font-mono-num font-semibold opacity-65">
              {seatDrag.fromIdx + 1}
            </span>
            {dragSeat.locked && (
              <span className="absolute top-1.5 right-2 w-4 h-4 rounded-full bg-[var(--seat-locked-border)] text-white flex items-center justify-center">
                <Lock className="w-2.5 h-2.5" />
              </span>
            )}
            <div className="mt-1.5">
              <AvatarSvg gender={dragStudent.gender} size={40} />
            </div>
            <p className="text-xs font-semibold leading-tight text-center break-words w-full line-clamp-2">
              {dragStudent.name}
            </p>
          </div>
        );
      })()}
    </section>
  );
}
