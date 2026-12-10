import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Edit3,
  Eye,
  Minus,
  Plus,
  Redo2,
  Shuffle,
  Sparkles,
  Trash2,
  Undo2,
  Users,
} from 'lucide-react';
import { CORNER_OPTIONS, getFontCss, getThemeById } from '../constants/themes';
import { useScheduleStore } from '../store/ScheduleContext';
import { DayIndex, ScheduleBlock, SnapInterval, ViewMode } from '../types/schedule';
import { computeUncoveredSlots } from '../utils/shiftScheduler';
import {
  addDaysIso,
  clampMinutes,
  computeCategoryBalance,
  computeCompletenessNudge,
  computeDaySegments,
  computeFreeSlots,
  DAY_NAMES_FULL,
  DAY_NAMES_SHORT,
  formatDuration,
  formatMinutes,
  formatTimeRange,
  getBlocksForWeek,
  getContrastText,
  getOrderedDays,
  getTodayIso,
  getWeekDates,
  hexToRgba,
  RenderedSegment,
  snapMinutes,
} from '../utils/time';

const MonthView = lazy(() => import('./MonthView').then((m) => ({ default: m.MonthView })));
const ShiftModePanel = lazy(() => import('./ShiftModePanel').then((m) => ({ default: m.ShiftModePanel })));
const StudyModePanel = lazy(() => import('./StudyModePanel').then((m) => ({ default: m.StudyModePanel })));

interface DragInteraction {
  mode: 'create' | 'move' | 'resize-top' | 'resize-bottom';
  blockId?: string;
  originDay: DayIndex;
  targetDay: DayIndex;
  anchorMinutes: number;
  startMinutes: number;
  endMinutes: number;
  startX: number;
  startY: number;
  moved: boolean;
}

interface ScheduleCanvasProps {
  onOpenAutoGenerate: () => void;
  sheetRef: React.RefObject<HTMLDivElement | null>;
}

const SNAP_OPTIONS: SnapInterval[] = [5, 15, 30, 60];

export const ScheduleCanvas: React.FC<ScheduleCanvasProps> = ({ onOpenAutoGenerate, sheetRef }) => {
  const { state, activeSchedule, dispatch, canUndo, canRedo } = useScheduleStore();
  const { settings, blocks, categories, shiftConfig, studyConfig } = activeSchedule;

  const shiftEnabled = Boolean(shiftConfig?.enabled);
  const studyEnabled = Boolean(studyConfig?.enabled);

  const baseTheme = getThemeById(settings.themeId);
  const theme = settings.inkSavingMode
    ? {
        ...baseTheme,
        isDark: false,
        canvasBg: '#FFFFFF',
        headerBg: '#FFFFFF',
        surfaceBg: '#FFFFFF',
        textPrimary: '#000000',
        textMuted: '#334155',
        gridLineColor: '#CBD5E1',
        hourLineColor: '#94A3B8',
      }
    : baseTheme;

  const fontCss = getFontCss(settings.fontChoice);
  const radiusPx = CORNER_OPTIONS.find((c) => c.id === settings.cornerStyle)?.radiusPx ?? 8;

  const anchorIso = settings.anchorDate || getTodayIso();
  const weekDates = useMemo(
    () => getWeekDates(anchorIso, settings.weekStartsOn),
    [anchorIso, settings.weekStartsOn]
  );

  const weekBlocks = useMemo(() => getBlocksForWeek(blocks, weekDates), [blocks, weekDates]);

  const orderedDays = useMemo(
    () => getOrderedDays(settings.weekStartsOn, settings.visibleDays),
    [settings.weekStartsOn, settings.visibleDays]
  );

  const displayedDays = useMemo(() => {
    if (settings.viewMode === 'day') {
      return orderedDays.includes(settings.activeDay) ? [settings.activeDay] : [orderedDays[0]];
    }
    return orderedDays;
  }, [settings.viewMode, settings.activeDay, orderedDays]);

  const { segmentsByDay, conflictBlockIds } = useMemo(
    () => computeDaySegments(weekBlocks, orderedDays, shiftEnabled),
    [weekBlocks, orderedDays, shiftEnabled]
  );

  const uncoveredSlots = useMemo(
    () => (shiftEnabled && shiftConfig ? computeUncoveredSlots(weekBlocks, shiftConfig.coverageSlots, displayedDays) : []),
    [shiftEnabled, shiftConfig, weekBlocks, displayedDays]
  );

  const freeSlots = useMemo(
    () => (settings.showFreeTime ? computeFreeSlots(weekBlocks, displayedDays, settings.startHour, settings.endHour) : null),
    [settings.showFreeTime, weekBlocks, displayedDays, settings.startHour, settings.endHour]
  );

  const balance = useMemo(
    () => computeCategoryBalance(weekBlocks, categories, orderedDays),
    [weekBlocks, categories, orderedDays]
  );

  const nudge = useMemo(() => {
    if (shiftEnabled && uncoveredSlots.length > 0) {
      return `${uncoveredSlots.length} uncovered shift ${uncoveredSlots.length === 1 ? 'slot' : 'slots'} flagged. Click a highlighted slot to assign or run Fair Rotation.`;
    }
    return computeCompletenessNudge(weekBlocks, settings, conflictBlockIds.size);
  }, [shiftEnabled, uncoveredSlots.length, weekBlocks, settings, conflictBlockIds.size]);

  const pxPerMinute = settings.zoom;
  const totalMinutes = (settings.endHour - settings.startHour) * 60;
  const gridHeightPx = totalMinutes * pxPerMinute;
  const startOffsetMin = settings.startHour * 60;

  const hours = useMemo(() => {
    const arr: number[] = [];
    for (let h = settings.startHour; h < settings.endHour; h++) {
      arr.push(h);
    }
    return arr;
  }, [settings.startHour, settings.endHour]);

  const [dragState, setDragState] = useState<DragInteraction | null>(null);
  const dayColRefs = useRef<Partial<Record<DayIndex, HTMLDivElement | null>>>({});
  const gridBodyRef = useRef<HTMLDivElement | null>(null);
  const dragActiveRef = useRef(false);
  const pointerDownOnBlockRef = useRef(false);
  const touchHoldTimerRef = useRef<number | null>(null);
  const touchStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const touchTapCandidateRef = useRef<{ blockId: string; x: number; y: number } | null>(null);

  useEffect(() => {
    dragActiveRef.current = dragState !== null;
  }, [dragState]);

  useEffect(() => {
    const el = gridBodyRef.current;
    if (!el) return;
    const onTouchMove = (ev: TouchEvent) => {
      if (dragActiveRef.current && ev.cancelable) {
        ev.preventDefault();
      }
    };
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => el.removeEventListener('touchmove', onTouchMove);
  }, [settings.viewMode]);

  const clearTouchHold = () => {
    if (touchHoldTimerRef.current !== null) {
      window.clearTimeout(touchHoldTimerRef.current);
      touchHoldTimerRef.current = null;
    }
    touchStartPosRef.current = null;
  };

  const getCategory = (catId: string) => categories.find((c) => c.id === catId) || categories[0];

  const clientYToMinutes = (day: DayIndex, clientY: number): number => {
    const el = dayColRefs.current[day];
    if (!el) return startOffsetMin;
    const rect = el.getBoundingClientRect();
    const relY = clientY - rect.top;
    const rawMins = startOffsetMin + relY / pxPerMinute;
    return clampMinutes(snapMinutes(rawMins, settings.snapMinutes), startOffsetMin, settings.endHour * 60);
  };

  const clientXToDay = (clientX: number, fallback: DayIndex): DayIndex => {
    for (const d of displayedDays) {
      const el = dayColRefs.current[d];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (clientX >= r.left && clientX <= r.right) return d;
    }
    return fallback;
  };

  // Start drag-to-create on empty column (immediate on mouse, 200ms hold on touch so scrolling stays smooth)
  const handleColumnPointerDown = (e: React.PointerEvent<HTMLDivElement>, day: DayIndex) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if ((e.target as HTMLElement).closest('[data-schedule-block="true"]')) return;
    if ((e.target as HTMLElement).closest('[data-free-slot="true"]')) return;
    if ((e.target as HTMLElement).closest('[data-uncovered-slot="true"]')) return;

    dispatch({ type: 'SELECT_BLOCK', id: null });

    if (e.pointerType === 'touch') {
      const targetEl = e.currentTarget;
      const pointerId = e.pointerId;
      const clientX = e.clientX;
      const clientY = e.clientY;
      clearTouchHold();
      touchStartPosRef.current = { x: clientX, y: clientY };
      touchHoldTimerRef.current = window.setTimeout(() => {
        dragActiveRef.current = true;
        try {
          targetEl.setPointerCapture(pointerId);
        } catch {
          // ignore
        }
        const m = clientYToMinutes(day, clientY);
        setDragState({
          mode: 'create',
          originDay: day,
          targetDay: day,
          anchorMinutes: m,
          startMinutes: m,
          endMinutes: Math.min(settings.endHour * 60, m + Math.max(settings.snapMinutes, 30)),
          startX: clientX,
          startY: clientY,
          moved: true,
        });
      }, 210);
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    const m = clientYToMinutes(day, e.clientY);
    dragActiveRef.current = true;
    setDragState({
      mode: 'create',
      originDay: day,
      targetDay: day,
      anchorMinutes: m,
      startMinutes: m,
      endMinutes: Math.min(settings.endHour * 60, m + Math.max(settings.snapMinutes, 30)),
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
    });
  };

  const handleBlockPointerDown = (
    e: React.PointerEvent<HTMLElement>,
    seg: RenderedSegment,
    mode: 'move' | 'resize-top' | 'resize-bottom'
  ) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    if (seg.isContinuation) return;

    pointerDownOnBlockRef.current = true;
    window.setTimeout(() => {
      pointerDownOnBlockRef.current = false;
    }, 0);

    // On touch, if tapping an unselected block body (not resize handle), track tap candidate so clean tap opens edit while swipes scroll smoothly
    const isSelected = state.selectedBlockIds.includes(seg.block.id);
    if (e.pointerType === 'touch' && mode === 'move' && !isSelected) {
      touchTapCandidateRef.current = { blockId: seg.block.id, x: e.clientX, y: e.clientY };
      return;
    }
    touchTapCandidateRef.current = null;
    dragActiveRef.current = true;

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const pointerMin = clientYToMinutes(seg.day, e.clientY);
    setDragState({
      mode,
      blockId: seg.block.id,
      originDay: seg.day,
      targetDay: seg.day,
      anchorMinutes: pointerMin,
      startMinutes: seg.block.startMinutes,
      endMinutes: seg.block.endMinutes,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (touchStartPosRef.current && !dragState) {
      if (Math.hypot(e.clientX - touchStartPosRef.current.x, e.clientY - touchStartPosRef.current.y) > 10) {
        clearTouchHold();
      }
      return;
    }
    if (!dragState) return;

    const dist = Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY);
    const hasMoved = dragState.moved || dist > 5;

    if (dragState.mode === 'create') {
      const curMin = clientYToMinutes(dragState.originDay, e.clientY);
      const minDur = Math.max(15, settings.snapMinutes);
      let s = Math.min(dragState.anchorMinutes, curMin);
      let end = Math.max(dragState.anchorMinutes, curMin);
      if (end - s < minDur) {
        end = Math.min(settings.endHour * 60, s + Math.max(minDur, 30));
      }
      setDragState({
        ...dragState,
        startMinutes: s,
        endMinutes: end,
        moved: hasMoved,
      });
      return;
    }

    const deltaPxY = e.clientY - dragState.startY;
    const deltaMin = snapMinutes(deltaPxY / pxPerMinute, settings.snapMinutes);
    const block = blocks.find((b) => b.id === dragState.blockId);
    if (!block) return;

    if (dragState.mode === 'move') {
      const dur = block.endMinutes - block.startMinutes;
      const nextStart = clampMinutes(block.startMinutes + deltaMin, 0, Math.max(0, 1440 - settings.snapMinutes));
      const nextDay = clientXToDay(e.clientX, dragState.originDay);
      setDragState({
        ...dragState,
        targetDay: nextDay,
        startMinutes: nextStart,
        endMinutes: Math.min(2160, nextStart + dur),
        moved: hasMoved,
      });
    } else if (dragState.mode === 'resize-top') {
      const minDur = Math.max(5, settings.snapMinutes);
      const nextStart = clampMinutes(block.startMinutes + deltaMin, 0, block.endMinutes - minDur);
      setDragState({
        ...dragState,
        startMinutes: nextStart,
        endMinutes: block.endMinutes,
        moved: hasMoved,
      });
    } else if (dragState.mode === 'resize-bottom') {
      const minDur = Math.max(5, settings.snapMinutes);
      const nextEnd = clampMinutes(block.endMinutes + deltaMin, block.startMinutes + minDur, 2160);
      setDragState({
        ...dragState,
        startMinutes: block.startMinutes,
        endMinutes: nextEnd,
        moved: hasMoved,
      });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLElement>) => {
    clearTouchHold();
    dragActiveRef.current = false;
    if (!dragState) {
      const tapCand = touchTapCandidateRef.current;
      touchTapCandidateRef.current = null;
      if (tapCand && Math.hypot(e.clientX - tapCand.x, e.clientY - tapCand.y) < 8) {
        e.stopPropagation();
        dispatch({ type: 'SELECT_BLOCK', id: tapCand.blockId, shiftKey: false });
        dispatch({ type: 'OPEN_EDIT_MODAL', id: tapCand.blockId });
      }
      return;
    }
    if (dragState.blockId) {
      e.stopPropagation();
    }
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    if (dragState.mode === 'create') {
      if (dragState.moved) {
        const defaultCat = categories[0];
        const newBlock: ScheduleBlock = {
          id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: 'New Block',
          days: [dragState.originDay],
          startMinutes: dragState.startMinutes,
          endMinutes: Math.max(dragState.startMinutes + Math.max(5, settings.snapMinutes), dragState.endMinutes),
          categoryId: defaultCat.id,
          icon: defaultCat.icon,
          recurrence: 'none',
        };
        dispatch({ type: 'ADD_BLOCK', block: newBlock, select: true });
        dispatch({ type: 'OPEN_EDIT_MODAL', id: newBlock.id });
      }
      setDragState(null);
      return;
    }

    if (dragState.blockId) {
      const block = blocks.find((b) => b.id === dragState.blockId);
      if (block) {
        if (!dragState.moved) {
          dispatch({ type: 'SELECT_BLOCK', id: block.id, shiftKey: e.shiftKey });
          if (!e.shiftKey) {
            dispatch({ type: 'OPEN_EDIT_MODAL', id: block.id });
          }
        } else {
          let nextDays = [...block.days];
          let nextSpecificDate = block.specificDate;
          if (dragState.mode === 'move' && dragState.targetDay !== dragState.originDay) {
            if (block.days.length <= 1) {
              nextDays = [dragState.targetDay];
            } else {
              nextDays = Array.from(
                new Set(block.days.map((d) => (d === dragState.originDay ? dragState.targetDay : d)))
              ).sort((a, b) => a - b) as DayIndex[];
            }
            if (block.specificDate) {
              const targetWeekInfo = weekDates.find((w) => w.dayIndex === dragState.targetDay);
              if (targetWeekInfo) nextSpecificDate = targetWeekInfo.dateIso;
            }
          }
          dispatch({
            type: 'UPDATE_BLOCK',
            id: block.id,
            patch: {
              startMinutes: dragState.startMinutes,
              endMinutes: dragState.endMinutes,
              days: nextDays,
              specificDate: nextSpecificDate,
            },
          });
        }
      }
    }
    setDragState(null);
  };

  const createBlockInFreeSlot = (day: DayIndex, slotStart: number, slotEnd: number) => {
    const dur = Math.min(60, slotEnd - slotStart);
    const cat = categories[0];
    const newBlock: ScheduleBlock = {
      id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: 'Scheduled Focus',
      days: [day],
      startMinutes: slotStart,
      endMinutes: slotStart + dur,
      categoryId: cat.id,
      icon: cat.icon,
      recurrence: 'none',
    };
    dispatch({ type: 'ADD_BLOCK', block: newBlock, select: true });
    dispatch({ type: 'OPEN_EDIT_MODAL', id: newBlock.id });
  };

  const createBlockForUncoveredShift = (day: DayIndex, startMinutes: number, endMinutes: number, label: string) => {
    const cat = categories[0];
    const firstPerson = shiftConfig?.people[0];
    const newBlock: ScheduleBlock = {
      id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: firstPerson ? `${firstPerson.name} · ${label}` : label,
      days: [day],
      startMinutes,
      endMinutes,
      categoryId: cat.id,
      personId: firstPerson?.id,
      color: firstPerson?.color,
      icon: '👤',
      recurrence: 'none',
    };
    dispatch({ type: 'ADD_BLOCK', block: newBlock, select: true });
    dispatch({ type: 'OPEN_EDIT_MODAL', id: newBlock.id });
  };

  const gridBorderStyle =
    settings.gridLineStyle === 'none'
      ? 'none'
      : `1px ${settings.gridLineStyle} ${theme.gridLineColor}`;
  const hourBorderStyle =
    settings.gridLineStyle === 'none'
      ? 'none'
      : `1px ${settings.gridLineStyle} ${theme.hourLineColor}`;

  const weekRangeLabel = useMemo(() => {
    const first = weekDates[0];
    const last = weekDates[6];
    const mNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${mNames[first.monthIndex]} ${first.dayNumber} – ${mNames[last.monthIndex]} ${last.dayNumber}`;
  }, [weekDates]);

  return (
    <section aria-label="Schedule workspace canvas" className="flex flex-col gap-3 min-w-0 flex-1">
      {/* Canvas Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          {/* View Mode Segmented Control */}
          <div className="flex items-center bg-slate-100 p-0.5 rounded-lg" role="group" aria-label="Schedule view mode">
            {(['week', 'day', 'month', 'list'] as ViewMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={settings.viewMode === mode}
                onClick={() => dispatch({ type: 'UPDATE_SETTINGS', patch: { viewMode: mode } })}
                className={`px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-md capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  settings.viewMode === mode
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          {/* Week Stepper (Week / Day / List) */}
          {settings.viewMode !== 'month' && (
            <div className="flex items-center gap-1 border-l border-slate-200 pl-2">
              <button
                type="button"
                aria-label="Previous week"
                onClick={() =>
                  dispatch({ type: 'UPDATE_SETTINGS', patch: { anchorDate: addDaysIso(anchorIso, -7) } })
                }
                className="p-1.5 rounded-md text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: 'UPDATE_SETTINGS', patch: { anchorDate: getTodayIso() } })}
                title="Jump to current week"
                className="px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 rounded-md tabular-nums whitespace-nowrap cursor-pointer"
              >
                {weekRangeLabel}
              </button>
              <button
                type="button"
                aria-label="Next week"
                onClick={() =>
                  dispatch({ type: 'UPDATE_SETTINGS', patch: { anchorDate: addDaysIso(anchorIso, 7) } })
                }
                className="p-1.5 rounded-md text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Day Picker when in Day View */}
          {settings.viewMode === 'day' && (
            <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg overflow-x-auto">
              {orderedDays.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => dispatch({ type: 'UPDATE_SETTINGS', patch: { activeDay: d } })}
                  className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    settings.activeDay === d ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {DAY_NAMES_SHORT[d]}
                </button>
              ))}
            </div>
          )}

          {/* Undo / Redo */}
          <div className="flex items-center gap-1 border-l border-slate-200 pl-2">
            <button
              type="button"
              onClick={() => dispatch({ type: 'UNDO' })}
              disabled={!canUndo}
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
              className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => dispatch({ type: 'REDO' })}
              disabled={!canRedo}
              title="Redo (Ctrl+Shift+Z)"
              aria-label="Redo"
              className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>

          {/* Snap Selector */}
          <label className="flex items-center gap-1.5 text-xs text-slate-600 border-l border-slate-200 pl-2">
            <span className="hidden sm:inline font-medium">Snap</span>
            <select
              aria-label="Snap interval"
              value={settings.snapMinutes}
              onChange={(e) =>
                dispatch({ type: 'UPDATE_SETTINGS', patch: { snapMinutes: Number(e.target.value) as SnapInterval } })
              }
              className="bg-slate-50 border border-slate-200 rounded-md px-2 py-1 text-xs font-medium text-slate-800 tabular-nums cursor-pointer"
            >
              {SNAP_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}m
                </option>
              ))}
            </select>
          </label>

          {/* Zoom Controls */}
          {(settings.viewMode === 'week' || settings.viewMode === 'day') && (
            <div className="hidden sm:flex items-center gap-1 border-l border-slate-200 pl-2">
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() =>
                  dispatch({
                    type: 'UPDATE_SETTINGS',
                    patch: { zoom: Math.max(0.7, Math.round((settings.zoom - 0.15) * 100) / 100) },
                  })
                }
                className="p-1 rounded-md text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-medium text-slate-600 w-10 text-center tabular-nums">
                {Math.round(settings.zoom * 100)}%
              </span>
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() =>
                  dispatch({
                    type: 'UPDATE_SETTINGS',
                    patch: { zoom: Math.min(1.5, Math.round((settings.zoom + 0.15) * 100) / 100) },
                  })
                }
                className="p-1 rounded-md text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Right Mode & Smart Tool Actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-pressed={shiftEnabled}
            onClick={() => dispatch({ type: 'TOGGLE_SHIFT_MODE' })}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              shiftEnabled
                ? 'bg-sky-600 border-sky-600 text-white'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Shift Mode
          </button>

          <button
            type="button"
            aria-pressed={studyEnabled}
            onClick={() => dispatch({ type: 'TOGGLE_STUDY_MODE' })}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              studyEnabled
                ? 'bg-indigo-600 border-indigo-600 text-white'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Study Mode
          </button>

          <button
            type="button"
            aria-pressed={settings.showFreeTime}
            onClick={() => dispatch({ type: 'UPDATE_SETTINGS', patch: { showFreeTime: !settings.showFreeTime } })}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              settings.showFreeTime
                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            Free Time
          </button>

          <button
            type="button"
            onClick={onOpenAutoGenerate}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
            Auto-Generate
          </button>

          <button
            type="button"
            onClick={() => dispatch({ type: 'SHUFFLE_THEME' })}
            title="Shuffle theme"
            aria-label="Shuffle theme"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => dispatch({ type: 'MAKE_COPY' })}
            title="Make a copy of this schedule"
            aria-label="Make a copy"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>

          <span
            className="inline-flex items-center gap-1 text-xs text-slate-500 pl-1 whitespace-nowrap shrink-0"
            aria-live="polite"
          >
            <Check className="w-3.5 h-3.5 text-emerald-600" />
            <span className="hidden sm:inline">
              {state.saveStatus === 'saving' ? 'Saving...' : 'Saved on this device'}
            </span>
          </span>
        </div>
      </div>

      {/* Lazy-Loaded Shift Mode & Study Mode Panels */}
      {shiftEnabled && (
        <Suspense
          fallback={
            <div className="h-24 bg-white border border-slate-200 rounded-xl flex items-center justify-center text-xs text-slate-500">
              Loading Shift Mode...
            </div>
          }
        >
          <ShiftModePanel />
        </Suspense>
      )}

      {studyEnabled && (
        <Suspense
          fallback={
            <div className="h-24 bg-white border border-slate-200 rounded-xl flex items-center justify-center text-xs text-slate-500">
              Loading Study Mode...
            </div>
          }
        >
          <StudyModePanel />
        </Suspense>
      )}

      {/* Completeness Nudge & Category Balance Bar */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
        {nudge ? (
          <p className="text-xs text-slate-600 flex items-center gap-1.5">
            {conflictBlockIds.size > 0 || (shiftEnabled && uncoveredSlots.length > 0) ? (
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            ) : (
              <Clock className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            )}
            <span>{nudge}</span>
          </p>
        ) : (
          <p className="text-xs text-slate-500">
            Drag empty slots to create (hold on touch), click a block to edit or drag edges to resize.
          </p>
        )}

        {balance.totalMinutes > 0 && (
          <div className="flex items-center gap-2.5 shrink-0" title="Hours per category">
            <span className="text-xs font-medium text-slate-600 tabular-nums whitespace-nowrap">
              {Math.round((balance.totalMinutes / 60) * 10) / 10}h total
            </span>
            <div className="w-32 sm:w-44 h-2 bg-slate-200 rounded-full overflow-hidden flex">
              {balance.items.map((item) => (
                <div
                  key={item.category.id}
                  style={{
                    width: `${item.percentage}%`,
                    backgroundColor: item.category.color,
                  }}
                  title={`${item.category.name}: ${item.hours}h (${item.percentage}%)`}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Multi-select action strip */}
      {state.selectedBlockIds.length > 0 && (
        <div className="no-print flex items-center justify-between gap-3 bg-indigo-50 border border-indigo-200 text-indigo-950 px-3 py-2 rounded-xl text-xs">
          <span className="font-medium tabular-nums truncate">
            {state.selectedBlockIds.length} {state.selectedBlockIds.length === 1 ? 'block' : 'blocks'} selected · Drag to
            move, drag grips to resize
          </span>
          <div className="flex items-center gap-2 shrink-0">
            {state.selectedBlockIds.length === 1 && (
              <>
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'OPEN_EDIT_MODAL', id: state.selectedBlockIds[0] })}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-indigo-200 rounded-md font-medium hover:bg-indigo-100 cursor-pointer"
                >
                  <Edit3 className="w-3 h-3" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'DUPLICATE_BLOCK', id: state.selectedBlockIds[0] })}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-indigo-200 rounded-md font-medium hover:bg-indigo-100 cursor-pointer"
                >
                  <Copy className="w-3 h-3" /> Duplicate
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => dispatch({ type: 'DELETE_BLOCKS', ids: state.selectedBlockIds })}
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-600 text-white rounded-md font-medium hover:bg-red-700 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" /> Delete
            </button>
          </div>
        </div>
      )}

      {/* THE SCHEDULE SHEET (Printable & Exportable) */}
      <div
        id="schedule-export-sheet"
        ref={sheetRef}
        className="print-only-sheet rounded-xl border shadow-xs overflow-hidden transition-colors"
        style={{
          backgroundColor: theme.canvasBg,
          borderColor: theme.hourLineColor,
          color: theme.textPrimary,
          fontFamily: fontCss,
        }}
      >
        {/* Sheet Title Header */}
        <div
          className="px-4 py-3 border-b flex flex-col sm:flex-row sm:items-end justify-between gap-2"
          style={{ backgroundColor: theme.headerBg, borderColor: theme.gridLineColor }}
        >
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight truncate" style={{ color: theme.textPrimary }}>
              {settings.title || 'My Schedule'}
            </h2>
            {settings.subtitle && (
              <p className="text-xs mt-0.5 truncate" style={{ color: theme.textMuted }}>
                {settings.subtitle}
              </p>
            )}
          </div>
          {settings.ownerName && (
            <div className="text-[11px] font-medium shrink-0" style={{ color: theme.textMuted }}>
              {settings.ownerName}
            </div>
          )}
        </div>

        {/* MONTH VIEW */}
        {settings.viewMode === 'month' ? (
          <Suspense
            fallback={
              <div className="p-12 text-center text-xs" style={{ color: theme.textMuted }}>
                Loading Month View...
              </div>
            }
          >
            <MonthView theme={theme} radiusPx={radiusPx} />
          </Suspense>
        ) : settings.viewMode === 'list' ? (
          /* LIST VIEW */
          <div className="p-4 sm:p-6 space-y-5">
            {weekBlocks.length === 0 ? (
              <div className="py-16 text-center">
                <p className="text-sm font-medium" style={{ color: theme.textPrimary }}>
                  No blocks scheduled yet
                </p>
                <p className="text-xs mt-1" style={{ color: theme.textMuted }}>
                  Switch to Week view to drag-create blocks, or type in Quick Add on the left.
                </p>
              </div>
            ) : (
              orderedDays.map((day) => {
                const segs = segmentsByDay[day];
                if (segs.length === 0) return null;
                return (
                  <div key={day}>
                    <h3
                      className="text-xs font-bold pb-1.5 mb-2 border-b"
                      style={{ color: theme.textPrimary, borderColor: theme.gridLineColor }}
                    >
                      {DAY_NAMES_FULL[day]}
                    </h3>
                    <div className="space-y-2">
                      {segs.map((seg) => {
                        const cat = getCategory(seg.block.categoryId);
                        const bgColor = settings.inkSavingMode ? '#FFFFFF' : seg.block.color || cat.color;
                        return (
                          <div
                            key={seg.key}
                            onClick={() => dispatch({ type: 'OPEN_EDIT_MODAL', id: seg.block.id })}
                            className="flex items-center justify-between gap-3 px-3 py-2 cursor-pointer transition-opacity hover:opacity-90"
                            style={{
                              backgroundColor: settings.inkSavingMode ? '#FFFFFF' : hexToRgba(bgColor, theme.isDark ? 0.25 : 0.12),
                              borderRadius: `${radiusPx}px`,
                              border: `1px solid ${settings.inkSavingMode ? '#000000' : bgColor}`,
                            }}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: bgColor }}
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-semibold truncate flex items-center gap-1.5">
                                  {seg.block.icon && <span>{seg.block.icon}</span>}
                                  <span className="truncate">{seg.block.title}</span>
                                  {seg.isContinuation && (
                                    <span className="text-[10px] opacity-75">(continued)</span>
                                  )}
                                  {seg.hasConflict && (
                                    <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-amber-600">
                                      <AlertTriangle className="w-3 h-3" /> Conflict
                                    </span>
                                  )}
                                </div>
                                {seg.block.notes && (
                                  <p className="text-[11px] truncate mt-0.5" style={{ color: theme.textMuted }}>
                                    {seg.block.notes}
                                  </p>
                                )}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-[11px] font-semibold tabular-nums" style={{ color: theme.textPrimary }}>
                                {formatTimeRange(seg.startMinutes, seg.endMinutes, settings.timeFormat)}
                              </div>
                              <div className="text-[10px] tabular-nums" style={{ color: theme.textMuted }}>
                                {cat.name} · {formatDuration(seg.endMinutes - seg.startMinutes)}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          /* WEEK / DAY INTERACTIVE TIME GRID */
          <div className="overflow-x-auto workspace-scroll">
            <div
              className="w-full"
              style={{
                minWidth:
                  settings.viewMode === 'week' && displayedDays.length > 3
                    ? `${64 + displayedDays.length * 124}px`
                    : undefined,
              }}
            >
              {/* Day Headers */}
              <div
                className="flex border-b sticky top-0 z-20"
                style={{ backgroundColor: theme.headerBg, borderColor: theme.hourLineColor }}
              >
                <div
                  className="w-14 sm:w-16 shrink-0 sticky left-0 z-30 border-r py-2 text-center text-[10px] font-semibold uppercase tracking-wide"
                  style={{
                    backgroundColor: theme.headerBg,
                    borderColor: theme.hourLineColor,
                    color: theme.textMuted,
                  }}
                >
                  Time
                </div>
                <div
                  className="flex-1 grid"
                  style={{ gridTemplateColumns: `repeat(${displayedDays.length}, minmax(0, 1fr))` }}
                >
                  {displayedDays.map((day) => {
                    const wDate = weekDates.find((w) => w.dayIndex === day);
                    return (
                      <div
                        key={day}
                        className="py-1.5 px-1.5 text-center border-r last:border-r-0 font-semibold text-[11px] sm:text-xs"
                        style={{ borderColor: theme.gridLineColor, color: theme.textPrimary }}
                      >
                        <span className="hidden sm:inline">{DAY_NAMES_FULL[day]}</span>
                        <span className="sm:hidden">{DAY_NAMES_SHORT[day]}</span>
                        {wDate && (
                          <span className="ml-1 text-[10px] font-normal opacity-65 tabular-nums">
                            {wDate.dayNumber}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Grid Body */}
              <div className="flex relative" style={{ height: `${gridHeightPx}px` }}>
                {/* Sticky Time Column */}
                <div
                  className="w-14 sm:w-16 shrink-0 sticky left-0 z-20 border-r select-none"
                  style={{ backgroundColor: theme.canvasBg, borderColor: theme.hourLineColor }}
                >
                  {hours.map((h, idx) => (
                    <div
                      key={h}
                      className="relative border-b"
                      style={{ height: `${60 * pxPerMinute}px`, borderBottom: gridBorderStyle }}
                    >
                      <span
                        className={`absolute right-1.5 text-[10px] font-medium tabular-nums ${
                          idx === 0 ? 'top-1' : '-top-2'
                        }`}
                        style={{ color: theme.textMuted }}
                      >
                        {formatMinutes(h * 60, settings.timeFormat)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Day Columns */}
                <div
                  ref={gridBodyRef}
                  className="flex-1 grid relative"
                  style={{ gridTemplateColumns: `repeat(${displayedDays.length}, minmax(0, 1fr))` }}
                >
                  {weekBlocks.length === 0 && !dragState && !shiftEnabled && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10 p-6">
                      <div
                        className="px-5 py-4 rounded-xl border text-center max-w-sm shadow-xs"
                        style={{
                          backgroundColor: theme.headerBg,
                          borderColor: theme.hourLineColor,
                          color: theme.textPrimary,
                        }}
                      >
                        <p className="text-sm font-semibold">Click and drag anywhere on the grid</p>
                        <p className="text-xs mt-1" style={{ color: theme.textMuted }}>
                          Create your first block, type in Quick Add, or pick a template above.
                        </p>
                      </div>
                    </div>
                  )}

                  {displayedDays.map((day) => {
                    const segs = segmentsByDay[day] || [];
                    const dayFree = freeSlots ? freeSlots[day] : [];
                    const dayUncovered = uncoveredSlots.filter((u) => u.day === day);

                    return (
                      <div
                        key={day}
                        data-day-col={day}
                        ref={(el) => {
                          dayColRefs.current[day] = el;
                        }}
                        onPointerDown={(e) => handleColumnPointerDown(e, day)}
                        onPointerMove={handlePointerMove}
                        onPointerUp={handlePointerUp}
                        onPointerCancel={() => {
                          clearTouchHold();
                          dragActiveRef.current = false;
                          setDragState(null);
                        }}
                        className="relative border-r last:border-r-0 select-none touch-manipulation"
                        style={{ borderColor: theme.gridLineColor, height: `${gridHeightPx}px` }}
                      >
                        {/* Hour & Half-Hour Lines */}
                        {hours.map((h) => (
                          <div
                            key={h}
                            className="relative pointer-events-none"
                            style={{
                              height: `${60 * pxPerMinute}px`,
                              borderBottom: hourBorderStyle,
                            }}
                          >
                            {settings.zoom >= 0.85 && settings.gridLineStyle !== 'none' && (
                              <div
                                className="absolute left-0 right-0 top-1/2"
                                style={{
                                  borderBottom: `1px dotted ${theme.gridLineColor}`,
                                  opacity: 0.6,
                                }}
                              />
                            )}
                          </div>
                        ))}

                        {/* Shift Mode: Uncovered Slot Warning Flags */}
                        {dayUncovered.map((u, idx) => {
                          const clampedS = Math.max(startOffsetMin, u.startMinutes);
                          const clampedE = Math.min(settings.endHour * 60, u.endMinutes);
                          if (clampedE <= clampedS) return null;
                          const topPx = (clampedS - startOffsetMin) * pxPerMinute;
                          const heightPx = Math.max(24, (clampedE - clampedS) * pxPerMinute);
                          return (
                            <button
                              key={`uncov-${day}-${u.requirementId}-${idx}`}
                              type="button"
                              data-uncovered-slot="true"
                              onClick={() =>
                                createBlockForUncoveredShift(day, u.startMinutes, u.endMinutes, u.label)
                              }
                              style={{ top: `${topPx + 2}px`, height: `${heightPx - 4}px` }}
                              className="no-print absolute left-1 right-1 z-0 rounded-lg border-2 border-dashed border-amber-500 bg-amber-500/12 px-2 py-1 flex flex-col items-center justify-center text-center text-[11px] font-semibold text-amber-900 hover:bg-amber-500/20 transition-colors cursor-pointer"
                            >
                              <span className="inline-flex items-center gap-1">
                                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                Uncovered: Need {u.missingCount}
                              </span>
                              {heightPx >= 42 && (
                                <span className="text-[10px] font-normal text-amber-800 truncate max-w-full">
                                  {u.label} · Tap to assign
                                </span>
                              )}
                            </button>
                          );
                        })}

                        {/* Free-Time Highlight Slots */}
                        {dayFree.map((slot, i) => {
                          const topPx = (slot.startMinutes - startOffsetMin) * pxPerMinute;
                          const heightPx = (slot.endMinutes - slot.startMinutes) * pxPerMinute;
                          return (
                            <button
                              key={`free-${day}-${i}`}
                              type="button"
                              data-free-slot="true"
                              onClick={() => createBlockInFreeSlot(day, slot.startMinutes, slot.endMinutes)}
                              style={{ top: `${topPx + 2}px`, height: `${Math.max(18, heightPx - 4)}px` }}
                              className="free-slot-hatch absolute left-1 right-1 z-0 rounded-md border border-dashed border-emerald-500/50 flex items-center justify-center text-[11px] font-medium text-emerald-700 hover:bg-emerald-500/15 transition-colors cursor-pointer"
                            >
                              <span className="truncate px-1">
                                Free · {formatDuration(slot.endMinutes - slot.startMinutes)}
                              </span>
                            </button>
                          );
                        })}

                        {/* Draft Create Ghost */}
                        {dragState && dragState.mode === 'create' && dragState.originDay === day && (
                          <div
                            className="absolute left-1 right-1 z-30 pointer-events-none border-2 border-dashed border-indigo-600 bg-indigo-500/20 px-2 py-1 text-xs font-semibold text-indigo-900"
                            style={{
                              top: `${(dragState.startMinutes - startOffsetMin) * pxPerMinute}px`,
                              height: `${Math.max(16, (dragState.endMinutes - dragState.startMinutes) * pxPerMinute)}px`,
                              borderRadius: `${radiusPx}px`,
                            }}
                          >
                            {formatTimeRange(dragState.startMinutes, dragState.endMinutes, settings.timeFormat)}
                          </div>
                        )}

                        {/* Rendered Blocks */}
                        {segs.map((seg) => {
                          const isBeingDragged =
                            dragState && dragState.blockId === seg.block.id && dragState.moved;
                          const effectiveDay =
                            isBeingDragged && dragState.mode === 'move' && dragState.originDay === day
                              ? dragState.targetDay
                              : day;

                          if (
                            isBeingDragged &&
                            dragState.mode === 'move' &&
                            dragState.originDay === day &&
                            dragState.targetDay !== day
                          ) {
                            return null;
                          }

                          const previewStart =
                            isBeingDragged && !seg.isContinuation ? dragState.startMinutes : seg.startMinutes;
                          const previewEnd =
                            isBeingDragged && !seg.isContinuation
                              ? Math.min(dragState.endMinutes, 1440)
                              : seg.endMinutes;

                          const clampedStart = Math.max(startOffsetMin, previewStart);
                          const clampedEnd = Math.min(settings.endHour * 60, previewEnd);
                          if (clampedEnd <= clampedStart) return null;

                          const topPx = (clampedStart - startOffsetMin) * pxPerMinute;
                          const heightPx = Math.max(20, (clampedEnd - clampedStart) * pxPerMinute);

                          const widthPct = 100 / seg.laneCount;
                          const leftPct = seg.laneIndex * widthPct;

                          const cat = getCategory(seg.block.categoryId);
                          const assignedPerson = seg.block.personId
                            ? shiftConfig?.people.find((p) => p.id === seg.block.personId)
                            : undefined;
                          const baseColor = seg.block.color || assignedPerson?.color || cat.color;
                          const isSelected = state.selectedBlockIds.includes(seg.block.id);

                          const blockBg = settings.inkSavingMode ? '#FFFFFF' : baseColor;
                          const blockText = settings.inkSavingMode ? '#000000' : getContrastText(baseColor);

                          let borderCss = 'none';
                          if (settings.inkSavingMode || settings.borderStyle === 'solid') {
                            borderCss = `1.5px solid ${settings.inkSavingMode ? '#000000' : theme.isDark ? '#FFFFFF' : '#0F172A'}`;
                          } else if (settings.borderStyle === 'hairline') {
                            borderCss = `1px solid ${hexToRgba(blockText, 0.22)}`;
                          }

                          const showLeftAccent = settings.borderStyle === 'accent-left';

                          return (
                            <div
                              key={`${seg.key}-${effectiveDay}`}
                              data-schedule-block="true"
                              tabIndex={0}
                              role="button"
                              aria-label={`${seg.block.title}, ${DAY_NAMES_FULL[day]} ${formatTimeRange(
                                seg.block.startMinutes,
                                seg.block.endMinutes,
                                settings.timeFormat
                              )}${seg.hasConflict ? ', overlapping conflict' : ''}`}
                              onPointerDown={(e) => handleBlockPointerDown(e, seg, 'move')}
                              onPointerMove={handlePointerMove}
                              onPointerUp={handlePointerUp}
                              onPointerCancel={() => {
                                touchTapCandidateRef.current = null;
                                setDragState(null);
                              }}
                              onClick={(e) => {
                                if (seg.isContinuation) {
                                  e.stopPropagation();
                                  dispatch({ type: 'OPEN_EDIT_MODAL', id: seg.block.id });
                                }
                              }}
                              onFocus={(e) => {
                                if (
                                  !pointerDownOnBlockRef.current &&
                                  e.currentTarget.matches(':focus-visible') &&
                                  !state.selectedBlockIds.includes(seg.block.id)
                                ) {
                                  dispatch({ type: 'SELECT_BLOCK', id: seg.block.id });
                                }
                              }}
                              style={{
                                top: `${topPx + 1}px`,
                                height: `${heightPx - 2}px`,
                                left: `calc(${leftPct}% + 2px)`,
                                width: `calc(${widthPct}% - 4px)`,
                                backgroundColor: showLeftAccent && !settings.inkSavingMode ? hexToRgba(baseColor, 0.16) : blockBg,
                                color: showLeftAccent && !settings.inkSavingMode ? theme.textPrimary : blockText,
                                borderRadius: `${radiusPx}px`,
                                borderTop: seg.hasConflict ? '2px solid #F59E0B' : borderCss,
                                borderRight: seg.hasConflict ? '2px solid #F59E0B' : borderCss,
                                borderBottom: seg.hasConflict ? '2px solid #F59E0B' : borderCss,
                                borderLeft: seg.hasConflict
                                  ? '2px solid #F59E0B'
                                  : showLeftAccent
                                    ? `4px solid ${settings.inkSavingMode ? '#000' : baseColor}`
                                    : borderCss,
                                boxShadow: isSelected ? `0 0 0 2px ${theme.accentColor}` : undefined,
                              }}
                              className={`group absolute z-10 flex flex-col justify-between overflow-hidden px-2 py-1 text-left transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                                isSelected ? 'touch-none' : ''
                              } ${seg.isContinuation ? 'opacity-85 cursor-pointer' : 'cursor-grab active:cursor-grabbing'}`}
                            >
                              {/* Top Resize Handle (touch-none + generous hit area for mobile touch!) */}
                              {!seg.isContinuation && (
                                <div
                                  onPointerDown={(e) => handleBlockPointerDown(e, seg, 'resize-top')}
                                  onPointerMove={handlePointerMove}
                                  onPointerUp={handlePointerUp}
                                  onPointerCancel={() => setDragState(null)}
                                  className="absolute top-0 left-0 right-0 h-3.5 sm:h-2.5 cursor-ns-resize z-20 touch-none flex items-center justify-center"
                                  aria-hidden="true"
                                >
                                  <span
                                    className={`w-7 h-1 rounded-full bg-current transition-opacity ${
                                      isSelected ? 'opacity-60' : 'opacity-0 group-hover:opacity-45'
                                    }`}
                                  />
                                </div>
                              )}

                              <div className="min-w-0 pt-0.5">
                                <div className="flex items-start justify-between gap-1">
                                  <span className="text-[10px] sm:text-[11px] font-semibold leading-tight truncate">
                                    {seg.block.icon ? `${seg.block.icon} ` : ''}
                                    {seg.block.title}
                                  </span>
                                  {seg.hasConflict && (
                                    <AlertTriangle
                                      className="w-3 h-3 text-amber-400 shrink-0 mt-0.5"
                                      aria-label="Overlap conflict"
                                    />
                                  )}
                                </div>
                                {heightPx >= 36 && (
                                  <div className="text-[9px] sm:text-[10px] opacity-85 truncate tabular-nums mt-0.5">
                                    {seg.isContinuation
                                      ? `Cont. until ${formatMinutes(seg.endMinutes, settings.timeFormat)}`
                                      : formatTimeRange(
                                          previewStart,
                                          dragState?.blockId === seg.block.id && isBeingDragged
                                            ? dragState.endMinutes
                                            : seg.block.endMinutes,
                                          settings.timeFormat
                                        )}
                                  </div>
                                )}
                                {heightPx >= 60 && seg.block.notes && (
                                  <div className="text-[9px] sm:text-[10px] opacity-75 line-clamp-2 mt-0.5">{seg.block.notes}</div>
                                )}
                              </div>

                              {/* Bottom Resize Handle */}
                              {!seg.isContinuation && (
                                <div
                                  onPointerDown={(e) => handleBlockPointerDown(e, seg, 'resize-bottom')}
                                  onPointerMove={handlePointerMove}
                                  onPointerUp={handlePointerUp}
                                  onPointerCancel={() => setDragState(null)}
                                  className="absolute bottom-0 left-0 right-0 h-3.5 sm:h-2.5 cursor-ns-resize z-20 touch-none flex items-center justify-center"
                                  aria-hidden="true"
                                >
                                  <span
                                    className={`w-7 h-1 rounded-full bg-current transition-opacity ${
                                      isSelected ? 'opacity-60' : 'opacity-0 group-hover:opacity-45'
                                    }`}
                                  />
                                </div>
                              )}
                            </div>
                          );
                        })}

                        {/* Cross-column move preview */}
                        {dragState &&
                          dragState.mode === 'move' &&
                          dragState.moved &&
                          dragState.targetDay === day &&
                          dragState.originDay !== day &&
                          (() => {
                            const b = blocks.find((x) => x.id === dragState.blockId);
                            if (!b) return null;
                            const topPx = (Math.max(startOffsetMin, dragState.startMinutes) - startOffsetMin) * pxPerMinute;
                            const heightPx = Math.max(
                              20,
                              (Math.min(settings.endHour * 60, dragState.endMinutes) -
                                Math.max(startOffsetMin, dragState.startMinutes)) *
                                pxPerMinute
                            );
                            const cat = getCategory(b.categoryId);
                            const baseColor = b.color || cat.color;
                            return (
                              <div
                                className="absolute left-1 right-1 z-30 pointer-events-none px-2 py-1 opacity-85 shadow-md"
                                style={{
                                  top: `${topPx}px`,
                                  height: `${heightPx}px`,
                                  backgroundColor: baseColor,
                                  color: getContrastText(baseColor),
                                  borderRadius: `${radiusPx}px`,
                                }}
                              >
                                <div className="text-[11px] font-semibold truncate">{b.title}</div>
                                <div className="text-[9px] sm:text-[10px] tabular-nums">
                                  {formatTimeRange(dragState.startMinutes, dragState.endMinutes, settings.timeFormat)}
                                </div>
                              </div>
                            );
                          })()}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Sheet Footer: Category Legend & Notes */}
        {(settings.showLegend || settings.footerNotes) && (
          <div
            className="px-5 py-3 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
            style={{ backgroundColor: theme.headerBg, borderColor: theme.gridLineColor, color: theme.textMuted }}
          >
            {settings.showLegend && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                {categories.map((cat) => (
                  <span key={cat.id} className="inline-flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: settings.inkSavingMode ? '#000000' : cat.color }}
                    />
                    <span style={{ color: theme.textPrimary }} className="font-medium">
                      {cat.name}
                    </span>
                  </span>
                ))}
              </div>
            )}
            {settings.footerNotes && <div className="truncate">{settings.footerNotes}</div>}
          </div>
        )}
      </div>
    </section>
  );
};
