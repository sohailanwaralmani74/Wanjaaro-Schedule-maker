import { AutoGenerateConfig, DayIndex, ScheduleBlock } from '../types/schedule';
import { computeDaySegments } from './time';

export function autoGenerateScheduleBlocks(
  config: AutoGenerateConfig,
  existingBlocks: ScheduleBlock[]
): { placedBlocks: ScheduleBlock[]; unplacedMinutes: number } {
  const baseBlocks = config.clearExisting ? [] : [...existingBlocks];
  const days = config.days.length > 0 ? config.days : ([1, 2, 3, 4, 5] as DayIndex[]);

  // Track occupied intervals per day
  const { segmentsByDay } = computeDaySegments(baseBlocks, days);
  const occupied: Record<DayIndex, { start: number; end: number }[]> = {
    0: [],
    1: [],
    2: [],
    3: [],
    4: [],
    5: [],
    6: [],
  };

  for (const d of days) {
    occupied[d] = segmentsByDay[d].map((s) => ({ start: s.startMinutes, end: s.endMinutes }));
  }

  const placedBlocks: ScheduleBlock[] = [];
  let unplacedMinutes = 0;

  // Round-robin day pointer to spread tasks across days
  let dayCursor = 0;

  for (const task of config.tasks) {
    const totalTargetMins = Math.max(15, Math.round(task.hoursPerWeek * 60));
    const sessionLen = Math.max(15, task.sessionMinutes);
    let remaining = totalTargetMins;
    let safety = 0;

    while (remaining >= 15 && safety < 100) {
      safety++;
      const dur = Math.min(sessionLen, remaining);
      let placed = false;

      for (let attempt = 0; attempt < days.length; attempt++) {
        const day = days[(dayCursor + attempt) % days.length];
        const dayBusy = [...occupied[day]].sort((a, b) => a.start - b.start);

        let candidateStart = config.windowStartMinutes;
        while (candidateStart + dur <= config.windowEndMinutes) {
          const candidateEnd = candidateStart + dur;
          const clash = dayBusy.find((iv) => candidateStart < iv.end && iv.start < candidateEnd);
          if (!clash) {
            occupied[day].push({ start: candidateStart, end: candidateEnd });
            placedBlocks.push({
              id: `auto-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              title: task.title,
              days: [day],
              startMinutes: candidateStart,
              endMinutes: candidateEnd,
              categoryId: task.categoryId,
              icon: task.icon,
              recurrence: 'none',
            });
            remaining -= dur;
            dayCursor = (dayCursor + attempt + 1) % days.length;
            placed = true;
            break;
          } else {
            candidateStart = Math.ceil(clash.end / 15) * 15;
          }
        }
        if (placed) break;
      }

      if (!placed) {
        unplacedMinutes += remaining;
        break;
      }
    }
  }

  return { placedBlocks, unplacedMinutes };
}
