import {
  CoverageRequirement,
  DayIndex,
  ScheduleBlock,
  ShiftModeConfig,
  ShiftPerson,
} from '../types/schedule';

export const SHIFT_PERSON_COLORS = [
  '#0284C7',
  '#059669',
  '#D97706',
  '#7C3AED',
  '#DB2777',
  '#0D9488',
  '#4F46E5',
  '#DC2626',
];

export const DEFAULT_SHIFT_CONFIG: ShiftModeConfig = {
  enabled: false,
  respectMaxHours: true,
  people: [
    { id: 'person-alex', name: 'Alex', color: '#0284C7', maxHoursPerWeek: 40, unavailableDays: [] },
    { id: 'person-priya', name: 'Priya', color: '#059669', maxHoursPerWeek: 40, unavailableDays: [] },
    { id: 'person-jordan', name: 'Jordan', color: '#D97706', maxHoursPerWeek: 40, unavailableDays: [] },
  ],
  coverageSlots: [
    {
      id: 'cov-morning',
      label: 'Morning Shift',
      days: [1, 2, 3, 4, 5],
      startMinutes: 8 * 60,
      endMinutes: 16 * 60,
      requiredCount: 1,
    },
    {
      id: 'cov-evening',
      label: 'Evening Shift',
      days: [1, 2, 3, 4, 5],
      startMinutes: 16 * 60,
      endMinutes: 22 * 60,
      requiredCount: 1,
    },
  ],
};

export interface UncoveredSlot {
  requirementId: string;
  label: string;
  day: DayIndex;
  startMinutes: number;
  endMinutes: number;
  assignedCount: number;
  requiredCount: number;
  missingCount: number;
}

export interface PersonHoursSummary {
  person: ShiftPerson;
  totalMinutes: number;
  hours: number;
  shiftCount: number;
  overLimit: boolean;
}

function getEffectiveIntervalsOnDay(
  blocks: ScheduleBlock[],
  day: DayIndex
): { block: ScheduleBlock; start: number; end: number }[] {
  const prevDay = ((day + 6) % 7) as DayIndex;
  const intervals: { block: ScheduleBlock; start: number; end: number }[] = [];

  for (const b of blocks) {
    if (b.days.includes(day)) {
      intervals.push({ block: b, start: b.startMinutes, end: b.endMinutes });
    }
    if (b.endMinutes > 1440 && b.days.includes(prevDay)) {
      intervals.push({ block: b, start: 0, end: b.endMinutes - 1440 });
    }
  }
  return intervals;
}

export function computeUncoveredSlots(
  blocks: ScheduleBlock[],
  coverageSlots: CoverageRequirement[],
  visibleDays: DayIndex[]
): UncoveredSlot[] {
  const uncovered: UncoveredSlot[] = [];

  for (const req of coverageSlots) {
    if (req.requiredCount <= 0 || req.endMinutes <= req.startMinutes) continue;

    for (const day of req.days) {
      if (!visibleDays.includes(day)) continue;
      const dayIntervals = getEffectiveIntervalsOnDay(blocks, day);

      const boundaries = new Set<number>([req.startMinutes, req.endMinutes]);
      for (const iv of dayIntervals) {
        if (iv.start > req.startMinutes && iv.start < req.endMinutes) boundaries.add(iv.start);
        if (iv.end > req.startMinutes && iv.end < req.endMinutes) boundaries.add(iv.end);
      }

      const sortedPts = Array.from(boundaries).sort((a, b) => a - b);
      const rawSlices: UncoveredSlot[] = [];

      for (let i = 0; i < sortedPts.length - 1; i++) {
        const t0 = sortedPts[i];
        const t1 = sortedPts[i + 1];
        if (t1 - t0 < 5) continue;

        const covering = dayIntervals.filter((iv) => iv.start < t1 && t0 < iv.end);
        const uniqueWorkers = new Set(covering.map((iv) => iv.block.personId || iv.block.id));
        const assignedCount = uniqueWorkers.size;

        if (assignedCount < req.requiredCount) {
          rawSlices.push({
            requirementId: req.id,
            label: req.label,
            day,
            startMinutes: t0,
            endMinutes: t1,
            assignedCount,
            requiredCount: req.requiredCount,
            missingCount: req.requiredCount - assignedCount,
          });
        }
      }

      // Merge contiguous slices with same missingCount
      for (const slice of rawSlices) {
        const prev = uncovered[uncovered.length - 1];
        if (
          prev &&
          prev.requirementId === slice.requirementId &&
          prev.day === slice.day &&
          prev.endMinutes === slice.startMinutes &&
          prev.missingCount === slice.missingCount
        ) {
          prev.endMinutes = slice.endMinutes;
        } else {
          uncovered.push(slice);
        }
      }
    }
  }

  return uncovered;
}

export function computePersonHours(
  blocks: ScheduleBlock[],
  people: ShiftPerson[],
  visibleDays: DayIndex[]
): PersonHoursSummary[] {
  return people.map((person) => {
    let totalMinutes = 0;
    let shiftCount = 0;

    for (const b of blocks) {
      if (b.personId !== person.id) continue;
      const activeDays = b.days.filter((d) => visibleDays.includes(d));
      if (activeDays.length === 0) continue;
      const dur = Math.max(0, b.endMinutes - b.startMinutes);
      totalMinutes += dur * activeDays.length;
      shiftCount += activeDays.length;
    }

    const hours = Math.round((totalMinutes / 60) * 10) / 10;
    const overLimit = person.maxHoursPerWeek !== undefined && hours > person.maxHoursPerWeek;

    return {
      person,
      totalMinutes,
      hours,
      shiftCount,
      overLimit,
    };
  });
}

function personHasOverlapOnDay(
  blocks: ScheduleBlock[],
  personId: string,
  day: DayIndex,
  startMinutes: number,
  endMinutes: number
): boolean {
  // Check main day
  const sameDayIntervals = getEffectiveIntervalsOnDay(
    blocks.filter((b) => b.personId === personId),
    day
  );
  if (sameDayIntervals.some((iv) => iv.start < endMinutes && startMinutes < iv.end)) {
    return true;
  }

  // If this shift crosses midnight, also check spillover on nextDay
  if (endMinutes > 1440) {
    const nextDay = ((day + 1) % 7) as DayIndex;
    const spilloverEnd = endMinutes - 1440;
    const nextDayIntervals = getEffectiveIntervalsOnDay(
      blocks.filter((b) => b.personId === personId),
      nextDay
    );
    if (nextDayIntervals.some((iv) => iv.start < spilloverEnd && 0 < iv.end)) {
      return true;
    }
  }
  return false;
}

export function generateFairRotation(params: {
  people: ShiftPerson[];
  coverageSlots: CoverageRequirement[];
  existingBlocks: ScheduleBlock[];
  respectMaxHours: boolean;
  replaceShiftBlocks: boolean;
  defaultCategoryId: string;
}): { nextBlocks: ScheduleBlock[]; createdCount: number; unfillableSeats: number } {
  const { people, coverageSlots, existingBlocks, respectMaxHours, replaceShiftBlocks, defaultCategoryId } = params;

  const baseBlocks = replaceShiftBlocks
    ? existingBlocks.filter((b) => !b.personId)
    : [...existingBlocks];

  if (people.length === 0 || coverageSlots.length === 0) {
    return { nextBlocks: baseBlocks, createdCount: 0, unfillableSeats: 0 };
  }

  const workingBlocks: ScheduleBlock[] = [...baseBlocks];

  // Track running minutes and shifts per day for fairness
  const minutesByPerson = new Map<string, number>();
  const shiftsOnDay = new Map<string, number>(); // `${personId}-${day}`

  for (const p of people) {
    minutesByPerson.set(p.id, 0);
  }
  for (const b of workingBlocks) {
    if (!b.personId || !minutesByPerson.has(b.personId)) continue;
    const dur = Math.max(0, b.endMinutes - b.startMinutes);
    minutesByPerson.set(b.personId, (minutesByPerson.get(b.personId) || 0) + dur * b.days.length);
    for (const d of b.days) {
      const k = `${b.personId}-${d}`;
      shiftsOnDay.set(k, (shiftsOnDay.get(k) || 0) + 1);
    }
  }

  // Build chronological list of required shifts across the week
  const dayOrder: DayIndex[] = [1, 2, 3, 4, 5, 6, 0];
  const jobs: { req: CoverageRequirement; day: DayIndex }[] = [];

  for (const day of dayOrder) {
    const dayReqs = coverageSlots
      .filter((r) => r.days.includes(day) && r.requiredCount > 0 && r.endMinutes > r.startMinutes)
      .sort((a, b) => a.startMinutes - b.startMinutes);
    for (const req of dayReqs) {
      jobs.push({ req, day });
    }
  }

  let createdCount = 0;
  let unfillableSeats = 0;
  let rotationCursor = 0;

  for (const { req, day } of jobs) {
    const dayIntervals = getEffectiveIntervalsOnDay(workingBlocks, day);
    const alreadyCovering = dayIntervals.filter(
      (iv) => iv.start < req.endMinutes && req.startMinutes < iv.end
    );
    const coveredPeople = new Set(alreadyCovering.map((iv) => iv.block.personId || iv.block.id));
    const needed = Math.max(0, req.requiredCount - coveredPeople.size);
    const slotDuration = req.endMinutes - req.startMinutes;

    for (let seat = 0; seat < needed; seat++) {
      const eligible = people
        .map((person, index) => ({ person, index }))
        .filter(({ person }) => {
          if (person.unavailableDays?.includes(day)) return false;
          if (personHasOverlapOnDay(workingBlocks, person.id, day, req.startMinutes, req.endMinutes)) {
            return false;
          }
          if (respectMaxHours && person.maxHoursPerWeek !== undefined) {
            const currentMins = minutesByPerson.get(person.id) || 0;
            if (currentMins + slotDuration > person.maxHoursPerWeek * 60) return false;
          }
          return true;
        });

      if (eligible.length === 0) {
        unfillableSeats++;
        continue;
      }

      eligible.sort((a, b) => {
        const minsA = minutesByPerson.get(a.person.id) || 0;
        const minsB = minutesByPerson.get(b.person.id) || 0;
        if (minsA !== minsB) return minsA - minsB;

        const dayCountA = shiftsOnDay.get(`${a.person.id}-${day}`) || 0;
        const dayCountB = shiftsOnDay.get(`${b.person.id}-${day}`) || 0;
        if (dayCountA !== dayCountB) return dayCountA - dayCountB;

        const rotA = (a.index - rotationCursor + people.length) % people.length;
        const rotB = (b.index - rotationCursor + people.length) % people.length;
        return rotA - rotB;
      });

      const chosen = eligible[0].person;
      rotationCursor = (eligible[0].index + 1) % people.length;

      const newBlock: ScheduleBlock = {
        id: `shift-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: `${chosen.name} · ${req.label}`,
        days: [day],
        startMinutes: req.startMinutes,
        endMinutes: req.endMinutes,
        categoryId: defaultCategoryId,
        color: chosen.color,
        personId: chosen.id,
        icon: '👤',
        notes: `Shift coverage: ${req.label}`,
        recurrence: 'none',
      };

      workingBlocks.push(newBlock);
      createdCount++;
      minutesByPerson.set(chosen.id, (minutesByPerson.get(chosen.id) || 0) + slotDuration);
      const dk = `${chosen.id}-${day}`;
      shiftsOnDay.set(dk, (shiftsOnDay.get(dk) || 0) + 1);
    }
  }

  return { nextBlocks: workingBlocks, createdCount, unfillableSeats };
}
