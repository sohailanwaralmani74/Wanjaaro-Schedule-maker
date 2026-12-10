import { Category, DayIndex, ScheduleBlock, ScheduleSettings } from '../types/schedule';

export const DAY_NAMES_FULL: Record<DayIndex, string> = {
  0: 'Sunday',
  1: 'Monday',
  2: 'Tuesday',
  3: 'Wednesday',
  4: 'Thursday',
  5: 'Friday',
  6: 'Saturday',
};

export const DAY_NAMES_SHORT: Record<DayIndex, string> = {
  0: 'Sun',
  1: 'Mon',
  2: 'Tue',
  3: 'Wed',
  4: 'Thu',
  5: 'Fri',
  6: 'Sat',
};

export const DAY_ICS_BYDAY: Record<DayIndex, string> = {
  0: 'SU',
  1: 'MO',
  2: 'TU',
  3: 'WE',
  4: 'TH',
  5: 'FR',
  6: 'SA',
};

export function getOrderedDays(weekStartsOn: 0 | 1, visibleDays: DayIndex[]): DayIndex[] {
  const base: DayIndex[] = weekStartsOn === 1 ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6];
  const filtered = base.filter((d) => visibleDays.includes(d));
  return filtered.length > 0 ? filtered : [1, 2, 3, 4, 5];
}

export function snapMinutes(mins: number, snap: number): number {
  return Math.round(mins / snap) * snap;
}

export function clampMinutes(mins: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, mins));
}

export function formatMinutes(totalMinutes: number, format: '12h' | '24h'): string {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  const mm = m.toString().padStart(2, '0');

  if (format === '24h') {
    return `${h.toString().padStart(2, '0')}:${mm}`;
  }
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${h12} ${period}` : `${h12}:${mm} ${period}`;
}

export function formatTimeRange(startMinutes: number, endMinutes: number, format: '12h' | '24h'): string {
  const startStr = formatMinutes(startMinutes, format);
  const endStr = formatMinutes(endMinutes, format);
  const nextDaySuffix = endMinutes > 1440 ? ' (+1d)' : '';
  return `${startStr} – ${endStr}${nextDaySuffix}`;
}

export function formatDuration(minutes: number): string {
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

export interface RenderedSegment {
  key: string;
  block: ScheduleBlock;
  day: DayIndex;
  startMinutes: number;
  endMinutes: number;
  isContinuation: boolean;
  continuesNextDay: boolean;
  hasConflict: boolean;
  laneIndex: number;
  laneCount: number;
}

export function computeDaySegments(
  blocks: ScheduleBlock[],
  visibleDays: DayIndex[],
  shiftModeEnabled = false
): { segmentsByDay: Record<DayIndex, RenderedSegment[]>; conflictBlockIds: Set<string> } {
  const rawByDay: Record<DayIndex, Omit<RenderedSegment, 'hasConflict' | 'laneIndex' | 'laneCount'>[]> = {
    0: [],
    1: [],
    2: [],
    3: [],
    4: [],
    5: [],
    6: [],
  };

  for (const block of blocks) {
    for (const day of block.days) {
      if (visibleDays.includes(day)) {
        rawByDay[day].push({
          key: `${block.id}-d${day}-main`,
          block,
          day,
          startMinutes: block.startMinutes,
          endMinutes: Math.min(block.endMinutes, 1440),
          isContinuation: false,
          continuesNextDay: block.endMinutes > 1440,
        });
      }
      if (block.endMinutes > 1440) {
        const nextDay = ((day + 1) % 7) as DayIndex;
        if (visibleDays.includes(nextDay)) {
          rawByDay[nextDay].push({
            key: `${block.id}-d${nextDay}-cont`,
            block,
            day: nextDay,
            startMinutes: 0,
            endMinutes: Math.min(block.endMinutes - 1440, 1440),
            isContinuation: true,
            continuesNextDay: false,
          });
        }
      }
    }
  }

  const conflictBlockIds = new Set<string>();
  const segmentsByDay: Record<DayIndex, RenderedSegment[]> = {
    0: [],
    1: [],
    2: [],
    3: [],
    4: [],
    5: [],
    6: [],
  };

  for (const day of [0, 1, 2, 3, 4, 5, 6] as DayIndex[]) {
    const segs = rawByDay[day].sort((a, b) => a.startMinutes - b.startMinutes || a.endMinutes - b.endMinutes);
    if (segs.length === 0) continue;

    // Detect overlaps and assign side-by-side lanes within connected overlap clusters
    const clusters: typeof segs[] = [];
    let currentCluster: typeof segs = [];
    let clusterEnd = -1;

    for (const seg of segs) {
      if (currentCluster.length === 0 || seg.startMinutes < clusterEnd) {
        currentCluster.push(seg);
        clusterEnd = Math.max(clusterEnd, seg.endMinutes);
      } else {
        clusters.push(currentCluster);
        currentCluster = [seg];
        clusterEnd = seg.endMinutes;
      }
    }
    if (currentCluster.length > 0) clusters.push(currentCluster);

    for (const cluster of clusters) {
      const lanesEnd: number[] = [];
      const assigned: { seg: (typeof segs)[number]; lane: number }[] = [];

      for (const seg of cluster) {
        let placedLane = lanesEnd.findIndex((endMin) => endMin <= seg.startMinutes);
        if (placedLane === -1) {
          placedLane = lanesEnd.length;
          lanesEnd.push(seg.endMinutes);
        } else {
          lanesEnd[placedLane] = seg.endMinutes;
        }
        assigned.push({ seg, lane: placedLane });
      }

      const laneCount = lanesEnd.length;
      for (const item of assigned) {
        let segHasConflict = false;
        if (!shiftModeEnabled) {
          segHasConflict = laneCount > 1;
        } else if (item.seg.block.personId) {
          // In Shift Mode, multiple people working overlapping shifts is normal; only double-booking the same person is a conflict
          segHasConflict = cluster.some(
            (other) =>
              other.block.id !== item.seg.block.id &&
              other.block.personId === item.seg.block.personId &&
              other.startMinutes < item.seg.endMinutes &&
              item.seg.startMinutes < other.endMinutes
          );
        }

        if (segHasConflict) {
          conflictBlockIds.add(item.seg.block.id);
        }
        segmentsByDay[day].push({
          ...item.seg,
          hasConflict: segHasConflict,
          laneIndex: item.lane,
          laneCount,
        });
      }
    }
  }

  return { segmentsByDay, conflictBlockIds };
}

export interface FreeSlot {
  day: DayIndex;
  startMinutes: number;
  endMinutes: number;
}

export function computeFreeSlots(
  blocks: ScheduleBlock[],
  visibleDays: DayIndex[],
  startHour: number,
  endHour: number
): Record<DayIndex, FreeSlot[]> {
  const { segmentsByDay } = computeDaySegments(blocks, visibleDays);
  const minMin = startHour * 60;
  const maxMin = endHour * 60;
  const result: Record<DayIndex, FreeSlot[]> = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };

  for (const day of visibleDays) {
    const intervals = segmentsByDay[day]
      .map((s) => ({
        start: Math.max(minMin, s.startMinutes),
        end: Math.min(maxMin, s.endMinutes),
      }))
      .filter((i) => i.end > i.start)
      .sort((a, b) => a.start - b.start);

    let cursor = minMin;
    for (const iv of intervals) {
      if (iv.start > cursor) {
        if (iv.start - cursor >= 30) {
          result[day].push({ day, startMinutes: cursor, endMinutes: iv.start });
        }
      }
      cursor = Math.max(cursor, iv.end);
    }
    if (maxMin - cursor >= 30) {
      result[day].push({ day, startMinutes: cursor, endMinutes: maxMin });
    }
  }
  return result;
}

export interface CategoryBalanceItem {
  category: Category;
  totalMinutes: number;
  hours: number;
  percentage: number;
}

export function computeCategoryBalance(
  blocks: ScheduleBlock[],
  categories: Category[],
  visibleDays: DayIndex[]
): { totalMinutes: number; items: CategoryBalanceItem[] } {
  const totals = new Map<string, number>();
  for (const cat of categories) totals.set(cat.id, 0);

  let grandTotal = 0;
  for (const b of blocks) {
    const activeDaysCount = b.days.filter((d) => visibleDays.includes(d)).length;
    if (activeDaysCount === 0) continue;
    const dur = Math.max(0, b.endMinutes - b.startMinutes) * activeDaysCount;
    grandTotal += dur;
    totals.set(b.categoryId, (totals.get(b.categoryId) || 0) + dur);
  }

  const items: CategoryBalanceItem[] = categories
    .map((cat) => {
      const mins = totals.get(cat.id) || 0;
      return {
        category: cat,
        totalMinutes: mins,
        hours: Math.round((mins / 60) * 10) / 10,
        percentage: grandTotal > 0 ? Math.round((mins / grandTotal) * 100) : 0,
      };
    })
    .filter((i) => i.totalMinutes > 0)
    .sort((a, b) => b.totalMinutes - a.totalMinutes);

  return { totalMinutes: grandTotal, items };
}

export function computeCompletenessNudge(
  blocks: ScheduleBlock[],
  settings: ScheduleSettings,
  conflictCount: number
): string | null {
  if (blocks.length === 0) {
    return 'Your schedule is empty. Pick a template above or drag on the grid to begin.';
  }
  if (conflictCount > 0) {
    return `${conflictCount} overlapping ${conflictCount === 1 ? 'block' : 'blocks'} detected. Drag or resize to resolve conflicts.`;
  }
  const ordered = getOrderedDays(settings.weekStartsOn, settings.visibleDays);
  const emptyDays = ordered.filter((d) => !blocks.some((b) => b.days.includes(d)));
  if (emptyDays.length > 0 && emptyDays.length < ordered.length) {
    return `${DAY_NAMES_FULL[emptyDays[0]]} has no blocks yet. Want to add something?`;
  }
  return null;
}

/** Returns '#FFFFFF' or '#0F172A' ensuring WCAG AA contrast over hex background */
export function getContrastText(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#FFFFFF';
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const L = 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
  return L > 0.18 ? '#0F172A' : '#FFFFFF';
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(79, 70, 229, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function formatIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = (d.getMonth() + 1).toString().padStart(2, '0');
  const day = d.getDate().toString().padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map((n) => parseInt(n, 10));
  return new Date(y || 2026, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

export function getTodayIso(): string {
  return formatIsoDate(new Date());
}

export function addDaysIso(iso: string, deltaDays: number): string {
  const d = parseIsoDate(iso);
  d.setDate(d.getDate() + deltaDays);
  return formatIsoDate(d);
}

export interface WeekDateInfo {
  dateIso: string;
  dayIndex: DayIndex;
  dayNumber: number;
  monthIndex: number;
  isToday: boolean;
}

export function getWeekDates(anchorDateIso: string, weekStartsOn: 0 | 1): WeekDateInfo[] {
  const anchor = parseIsoDate(anchorDateIso);
  const currentDay = anchor.getDay();
  const diffToStart = (currentDay - weekStartsOn + 7) % 7;
  const start = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - diffToStart);
  const todayIso = getTodayIso();

  const list: WeekDateInfo[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const iso = formatIsoDate(d);
    list.push({
      dateIso: iso,
      dayIndex: d.getDay() as DayIndex,
      dayNumber: d.getDate(),
      monthIndex: d.getMonth(),
      isToday: iso === todayIso,
    });
  }
  return list;
}

export interface MonthDayCell extends WeekDateInfo {
  inCurrentMonth: boolean;
}

export function getMonthGridWeeks(year: number, monthIndex: number, weekStartsOn: 0 | 1): MonthDayCell[][] {
  const firstOfMonth = new Date(year, monthIndex, 1);
  const firstWeekday = firstOfMonth.getDay();
  const leading = (firstWeekday - weekStartsOn + 7) % 7;

  const lastOfMonth = new Date(year, monthIndex + 1, 0);
  const totalCells = Math.ceil((leading + lastOfMonth.getDate()) / 7) * 7;
  const start = new Date(year, monthIndex, 1 - leading);
  const todayIso = getTodayIso();

  const weeks: MonthDayCell[][] = [];
  let row: MonthDayCell[] = [];

  for (let i = 0; i < totalCells; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const iso = formatIsoDate(d);
    row.push({
      dateIso: iso,
      dayIndex: d.getDay() as DayIndex,
      dayNumber: d.getDate(),
      monthIndex: d.getMonth(),
      inCurrentMonth: d.getMonth() === monthIndex,
      isToday: iso === todayIso,
    });
    if (row.length === 7) {
      weeks.push(row);
      row = [];
    }
  }
  return weeks;
}

export function getBlocksForWeek(blocks: ScheduleBlock[], weekDates: WeekDateInfo[]): ScheduleBlock[] {
  const weekDateSet = new Set(weekDates.map((w) => w.dateIso));
  return blocks.filter((b) => !b.specificDate || weekDateSet.has(b.specificDate));
}

export function getBlocksForDate(blocks: ScheduleBlock[], dateIso: string, dayIndex: DayIndex): ScheduleBlock[] {
  return blocks
    .filter((b) => (b.specificDate ? b.specificDate === dateIso : b.days.includes(dayIndex)))
    .sort((a, b) => a.startMinutes - b.startMinutes);
}

