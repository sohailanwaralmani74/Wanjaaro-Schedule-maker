import React, { useMemo, useRef, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Copy, GraduationCap, GripVertical } from 'lucide-react';
import { ThemeSpec } from '../constants/themes';
import { useScheduleStore } from '../store/ScheduleContext';
import { DayIndex } from '../types/schedule';
import { computeUncoveredSlots } from '../utils/shiftScheduler';
import {
  DAY_NAMES_SHORT,
  formatIsoDate,
  formatMinutes,
  getBlocksForDate,
  getContrastText,
  getMonthGridWeeks,
  getTodayIso,
  parseIsoDate,
} from '../utils/time';

interface MonthViewProps {
  theme: ThemeSpec;
  radiusPx: number;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const MonthView: React.FC<MonthViewProps> = ({ theme, radiusPx }) => {
  const { activeSchedule, dispatch } = useScheduleStore();
  const { settings, blocks, categories, shiftConfig, studyConfig } = activeSchedule;

  const anchorIso = settings.anchorDate || getTodayIso();
  const anchorDate = useMemo(() => parseIsoDate(anchorIso), [anchorIso]);
  const year = anchorDate.getFullYear();
  const monthIndex = anchorDate.getMonth();

  const weeks = useMemo(
    () => getMonthGridWeeks(year, monthIndex, settings.weekStartsOn),
    [year, monthIndex, settings.weekStartsOn]
  );

  const dayHeaders: DayIndex[] =
    settings.weekStartsOn === 1 ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6];

  const [dragWeekIdx, setDragWeekIdx] = useState<number | null>(null);
  const [hoverWeekIdx, setHoverWeekIdx] = useState<number | null>(null);
  const [ghostPos, setGhostPos] = useState<{ x: number; y: number } | null>(null);
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);

  const shiftEnabled = Boolean(shiftConfig?.enabled);
  const studyEnabled = Boolean(studyConfig?.enabled);

  const changeMonth = (delta: number) => {
    const next = new Date(year, monthIndex + delta, 1);
    dispatch({ type: 'UPDATE_SETTINGS', patch: { anchorDate: formatIsoDate(next) } });
  };

  const handleWeekDragStart = (e: React.PointerEvent<HTMLButtonElement>, srcIdx: number) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragWeekIdx(srcIdx);
    setHoverWeekIdx(srcIdx);
    setGhostPos({ x: e.clientX, y: e.clientY });
  };

  const handleWeekDragMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (dragWeekIdx === null) return;
    setGhostPos({ x: e.clientX, y: e.clientY });
    for (let i = 0; i < rowRefs.current.length; i++) {
      const el = rowRefs.current[i];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (e.clientY >= r.top && e.clientY <= r.bottom) {
        setHoverWeekIdx(i);
        break;
      }
    }
  };

  const handleWeekDragEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (dragWeekIdx === null) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    if (hoverWeekIdx !== null && hoverWeekIdx !== dragWeekIdx && weeks[dragWeekIdx] && weeks[hoverWeekIdx]) {
      dispatch({
        type: 'COPY_WEEK_BLOCKS',
        sourceWeekDates: weeks[dragWeekIdx].map((c) => c.dateIso),
        targetWeekDates: weeks[hoverWeekIdx].map((c) => c.dateIso),
      });
    }
    setDragWeekIdx(null);
    setHoverWeekIdx(null);
    setGhostPos(null);
  };

  return (
    <div className="p-3 sm:p-4 space-y-3">
      {/* Month Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-sm sm:text-base font-bold tracking-tight" style={{ color: theme.textPrimary }}>
            {MONTH_NAMES[monthIndex]} {year}
          </h3>
          <button
            type="button"
            onClick={() => dispatch({ type: 'UPDATE_SETTINGS', patch: { anchorDate: getTodayIso() } })}
            className="px-2.5 py-1 text-xs font-semibold rounded-md border hover:opacity-80 cursor-pointer"
            style={{
              borderColor: theme.hourLineColor,
              backgroundColor: theme.surfaceBg,
              color: theme.textPrimary,
            }}
          >
            Today
          </button>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden md:inline text-xs" style={{ color: theme.textMuted }}>
            Drag a week handle onto another week to copy its schedule
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => changeMonth(-1)}
              aria-label="Previous month"
              className="p-1.5 rounded-lg border hover:opacity-80 cursor-pointer"
              style={{ borderColor: theme.hourLineColor, color: theme.textPrimary }}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => changeMonth(1)}
              aria-label="Next month"
              className="p-1.5 rounded-lg border hover:opacity-80 cursor-pointer"
              style={{ borderColor: theme.hourLineColor, color: theme.textPrimary }}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Month Grid */}
      <div className="overflow-x-auto workspace-scroll">
        <div className="min-w-[680px] border rounded-xl overflow-hidden" style={{ borderColor: theme.hourLineColor }}>
          {/* Header Row */}
          <div
            className="grid border-b"
            style={{
              gridTemplateColumns: '64px repeat(7, minmax(0, 1fr))',
              backgroundColor: theme.headerBg,
              borderColor: theme.hourLineColor,
            }}
          >
            <div
              className="py-1.5 px-1 text-center text-[9px] font-semibold uppercase tracking-wide border-r"
              style={{ borderColor: theme.gridLineColor, color: theme.textMuted }}
            >
              Copy Wk
            </div>
            {dayHeaders.map((d) => (
              <div
                key={d}
                className="py-1.5 px-1.5 text-center text-[11px] font-semibold border-r last:border-r-0"
                style={{ borderColor: theme.gridLineColor, color: theme.textPrimary }}
              >
                {DAY_NAMES_SHORT[d]}
              </div>
            ))}
          </div>

          {/* Week Rows */}
          {weeks.map((week, wIdx) => {
            const isSource = dragWeekIdx === wIdx;
            const isDropTarget = dragWeekIdx !== null && hoverWeekIdx === wIdx && dragWeekIdx !== wIdx;

            return (
              <div
                key={week[0].dateIso}
                ref={(el) => {
                  rowRefs.current[wIdx] = el;
                }}
                className="grid border-b last:border-b-0 transition-colors"
                style={{
                  gridTemplateColumns: '64px repeat(7, minmax(0, 1fr))',
                  borderColor: theme.gridLineColor,
                  backgroundColor: isDropTarget
                    ? 'rgba(79, 70, 229, 0.12)'
                    : isSource
                      ? 'rgba(79, 70, 229, 0.05)'
                      : undefined,
                  outline: isDropTarget ? `2px solid ${theme.accentColor}` : undefined,
                  outlineOffset: '-2px',
                }}
              >
                {/* Drag-to-copy-week handle */}
                <div
                  className="border-r flex flex-col items-center justify-center gap-1 p-1 select-none"
                  style={{ borderColor: theme.gridLineColor, backgroundColor: theme.headerBg }}
                >
                  <button
                    type="button"
                    aria-label={`Drag week ${wIdx + 1} to copy to another week`}
                    title="Drag onto another week row to copy blocks"
                    onPointerDown={(e) => handleWeekDragStart(e, wIdx)}
                    onPointerMove={handleWeekDragMove}
                    onPointerUp={handleWeekDragEnd}
                    className="w-10 h-9 rounded-lg border flex flex-col items-center justify-center cursor-grab active:cursor-grabbing touch-none hover:opacity-85"
                    style={{
                      borderColor: theme.hourLineColor,
                      backgroundColor: theme.canvasBg,
                      color: theme.textPrimary,
                    }}
                  >
                    <GripVertical className="w-3.5 h-3.5" />
                    <span className="text-[9px] font-bold tabular-nums">W{wIdx + 1}</span>
                  </button>
                  {wIdx < weeks.length - 1 && (
                    <button
                      type="button"
                      title="Copy this week to next week"
                      aria-label={`Copy week ${wIdx + 1} to week ${wIdx + 2}`}
                      onClick={() =>
                        dispatch({
                          type: 'COPY_WEEK_BLOCKS',
                          sourceWeekDates: week.map((c) => c.dateIso),
                          targetWeekDates: weeks[wIdx + 1].map((c) => c.dateIso),
                        })
                      }
                      className="p-1 rounded hover:bg-slate-200/60 text-slate-500 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* 7 Day Cells */}
                {week.map((cell) => {
                  const dayBlocks = getBlocksForDate(blocks, cell.dateIso, cell.dayIndex);
                  const examsToday = studyEnabled
                    ? studyConfig!.subjects.filter((s) => s.examDate === cell.dateIso)
                    : [];
                  const uncoveredToday = shiftEnabled
                    ? computeUncoveredSlots(dayBlocks, shiftConfig!.coverageSlots, [cell.dayIndex])
                    : [];

                  return (
                    <div
                      key={cell.dateIso}
                      onClick={() =>
                        dispatch({
                          type: 'UPDATE_SETTINGS',
                          patch: { anchorDate: cell.dateIso, activeDay: cell.dayIndex, viewMode: 'day' },
                        })
                      }
                      className={`min-h-[104px] p-1.5 border-r last:border-r-0 flex flex-col gap-1 cursor-pointer transition-colors ${
                        cell.inCurrentMonth ? '' : 'opacity-45'
                      }`}
                      style={{ borderColor: theme.gridLineColor }}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`inline-flex items-center justify-center w-6 h-6 text-xs font-semibold rounded-full tabular-nums ${
                            cell.isToday ? 'ring-2 ring-indigo-500' : ''
                          }`}
                          style={{
                            backgroundColor: cell.isToday ? theme.accentColor : 'transparent',
                            color: cell.isToday ? theme.accentText : theme.textPrimary,
                          }}
                        >
                          {cell.dayNumber}
                        </span>
                        {uncoveredToday.length > 0 && (
                          <span
                            title={`${uncoveredToday.length} uncovered shift slot(s)`}
                            className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-amber-700"
                          >
                            <AlertTriangle className="w-3 h-3 text-amber-600" />
                          </span>
                        )}
                      </div>

                      {/* Exam Markers */}
                      {examsToday.map((ex) => (
                        <div
                          key={ex.id}
                          className="px-1.5 py-0.5 text-[10px] font-bold rounded flex items-center gap-1 truncate bg-rose-600 text-white"
                        >
                          <GraduationCap className="w-3 h-3 shrink-0" />
                          <span className="truncate">EXAM: {ex.name}</span>
                        </div>
                      ))}

                      {/* Day Block Chips */}
                      <div className="space-y-1">
                        {dayBlocks.slice(0, 3).map((b) => {
                          const cat = categories.find((c) => c.id === b.categoryId) || categories[0];
                          const col = settings.inkSavingMode ? '#FFFFFF' : b.color || cat.color;
                          const txt = settings.inkSavingMode ? '#000000' : getContrastText(col);
                          return (
                            <button
                              key={`${b.id}-${cell.dateIso}`}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                dispatch({ type: 'OPEN_EDIT_MODAL', id: b.id });
                              }}
                              className="w-full text-left px-1.5 py-0.5 text-[10px] font-medium truncate block cursor-pointer hover:opacity-90"
                              style={{
                                backgroundColor: col,
                                color: txt,
                                borderRadius: `${Math.min(6, radiusPx)}px`,
                                border: settings.inkSavingMode ? '1px solid #000' : undefined,
                              }}
                            >
                              <span className="tabular-nums opacity-85 mr-1">
                                {formatMinutes(b.startMinutes, settings.timeFormat)}
                              </span>
                              {b.title}
                            </button>
                          );
                        })}
                        {dayBlocks.length > 3 && (
                          <div className="text-[10px] font-medium pl-1" style={{ color: theme.textMuted }}>
                            +{dayBlocks.length - 3} more
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {/* Dragging Week Ghost */}
      {dragWeekIdx !== null && ghostPos && (
        <div
          className="fixed z-50 pointer-events-none px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold shadow-xl"
          style={{ left: ghostPos.x + 14, top: ghostPos.y + 14 }}
        >
          Copy Week {dragWeekIdx + 1} → Drop on target week
        </div>
      )}
    </div>
  );
};
