import { DayIndex, ScheduleBlock, StudyModeConfig, StudySubject } from '../types/schedule';
import { addDaysIso, getTodayIso, parseIsoDate } from './time';

export const STUDY_COLORS = ['#4F46E5', '#0D9488', '#EA580C', '#7C3AED', '#DB2777', '#0284C7'];

export function createDefaultStudyConfig(): StudyModeConfig {
  const today = getTodayIso();
  return {
    enabled: false,
    studyDays: [1, 2, 3, 4, 5, 6],
    windowStartMinutes: 15 * 60,
    windowEndMinutes: 21 * 60,
    subjects: [
      {
        id: 'subj-1',
        name: 'Calculus & Linear Algebra',
        color: '#4F46E5',
        examDate: addDaysIso(today, 18),
        weeklyHours: 4,
        sessionMinutes: 60,
        difficulty: 'intensive',
      },
      {
        id: 'subj-2',
        name: 'Organic Chemistry',
        color: '#0D9488',
        examDate: addDaysIso(today, 10),
        weeklyHours: 3.5,
        sessionMinutes: 60,
        difficulty: 'normal',
      },
    ],
  };
}

export interface StudyEscalationSummary {
  subject: StudySubject;
  daysUntilExam: number;
  totalGeneratedSessions: number;
  weeklySessionBreakdown: { weekLabel: string; sessions: number; hours: number }[];
}

/**
 * Generates spaced revision blocks from today until each subject's exam date.
 * Frequency escalates naturally as the exam approaches:
 * - > 21 days out: 0.75x base weekly volume (light spaced priming)
 * - 14..21 days out: 1.0x base weekly volume
 * - 7..13 days out: 1.35x base weekly volume (spaced active recall)
 * - 1..6 days out: 1.75x base weekly volume (high-frequency pre-exam sprint)
 */
export function generateSpacedStudyBlocks(params: {
  config: StudyModeConfig;
  existingBlocks: ScheduleBlock[];
  replaceStudyBlocks: boolean;
  defaultCategoryId: string;
}): {
  nextBlocks: ScheduleBlock[];
  createdCount: number;
  summaries: StudyEscalationSummary[];
} {
  const { config, existingBlocks, replaceStudyBlocks, defaultCategoryId } = params;
  const baseBlocks = replaceStudyBlocks
    ? existingBlocks.filter((b) => !b.studySubjectId)
    : [...existingBlocks];

  const todayIso = getTodayIso();
  const todayDate = parseIsoDate(todayIso);
  const workingBlocks: ScheduleBlock[] = [...baseBlocks];

  // Track occupied intervals per specific YYYY-MM-DD (and recurring days)
  const isSlotFree = (dateIso: string, dayIdx: DayIndex, start: number, end: number): boolean => {
    for (const b of workingBlocks) {
      if (b.specificDate) {
        if (b.specificDate !== dateIso) continue;
      } else {
        if (!b.days.includes(dayIdx)) continue;
      }
      if (b.startMinutes < end && start < b.endMinutes) return false;
    }
    return true;
  };

  const subjectsSorted = [...config.subjects]
    .filter((s) => s.name.trim() && s.examDate)
    .sort((a, b) => a.examDate.localeCompare(b.examDate));

  let createdCount = 0;
  const summaries: StudyEscalationSummary[] = [];

  for (const subj of subjectsSorted) {
    const examDateObj = parseIsoDate(subj.examDate);
    const diffDays = Math.max(1, Math.round((examDateObj.getTime() - todayDate.getTime()) / (1000 * 60 * 60 * 24)));
    const horizonDays = Math.min(diffDays, 42); // Plan up to 6 weeks ahead
    const numWeeks = Math.max(1, Math.ceil(horizonDays / 7));

    const sessionLen = Math.max(30, subj.sessionMinutes);
    const baseSessionsPerWeek = Math.max(1, Math.round((subj.weeklyHours * 60) / sessionLen));
    const difficultyMult = subj.difficulty === 'intensive' ? 1.2 : 1.0;

    let totalSubjectSessions = 0;
    const weeklyBreakdown: { weekLabel: string; sessions: number; hours: number }[] = [];

    for (let w = 0; w < numWeeks; w++) {
      const weekStartOffset = w * 7;
      const weekEndOffset = Math.min(horizonDays - 1, (w + 1) * 7 - 1);
      if (weekStartOffset > weekEndOffset) break;

      const daysLeftAtMidWeek = diffDays - (weekStartOffset + 3);
      let multiplier = 1.0;
      if (daysLeftAtMidWeek > 21) multiplier = 0.75;
      else if (daysLeftAtMidWeek >= 14) multiplier = 1.0;
      else if (daysLeftAtMidWeek >= 7) multiplier = 1.35;
      else multiplier = 1.75;

      const weekDaysTotal = weekEndOffset - weekStartOffset + 1;
      const targetSessions = Math.max(
        1,
        Math.round(baseSessionsPerWeek * multiplier * difficultyMult * (weekDaysTotal / 7))
      );

      // Collect candidate dates in this week matching studyDays (or any day in last 3 days before exam)
      const candidates: { dateIso: string; dayIdx: DayIndex; offset: number }[] = [];
      for (let off = weekStartOffset; off <= weekEndOffset; off++) {
        const dIso = addDaysIso(todayIso, off);
        const dObj = parseIsoDate(dIso);
        const dIdx = dObj.getDay() as DayIndex;
        const isLastSprint = diffDays - off <= 3;
        if (config.studyDays.includes(dIdx) || isLastSprint) {
          candidates.push({ dateIso: dIso, dayIdx: dIdx, offset: off });
        }
      }

      if (candidates.length === 0) continue;

      // Space candidates evenly across the week
      const step = candidates.length / targetSessions;
      let placedThisWeek = 0;

      for (let sIdx = 0; sIdx < targetSessions; sIdx++) {
        const candIdx = Math.min(candidates.length - 1, Math.floor(sIdx * step));
        // Try candIdx first, then nearby days in same week
        const probeOrder = [
          ...candidates.slice(candIdx),
          ...candidates.slice(0, candIdx).reverse(),
        ];

        let placed = false;
        for (const cand of probeOrder) {
          let t = config.windowStartMinutes;
          while (t + sessionLen <= config.windowEndMinutes) {
            if (isSlotFree(cand.dateIso, cand.dayIdx, t, t + sessionLen)) {
              const daysBeforeExam = diffDays - cand.offset;
              const phaseLabel =
                daysBeforeExam <= 3
                  ? 'Final Sprint'
                  : daysBeforeExam <= 7
                    ? 'Exam Week Recall'
                    : daysBeforeExam <= 14
                      ? 'Active Practice'
                      : 'Spaced Review';

              workingBlocks.push({
                id: `study-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                title: `${subj.name} (${phaseLabel})`,
                days: [cand.dayIdx],
                specificDate: cand.dateIso,
                startMinutes: t,
                endMinutes: t + sessionLen,
                categoryId: defaultCategoryId,
                color: subj.color,
                studySubjectId: subj.id,
                icon: '📘',
                notes: `Exam: ${subj.examDate} · ${daysBeforeExam}d remaining`,
                recurrence: 'none',
              });
              createdCount++;
              totalSubjectSessions++;
              placedThisWeek++;
              placed = true;
              break;
            }
            t += 30;
          }
          if (placed) break;
        }
      }

      weeklyBreakdown.push({
        weekLabel: `Week ${w + 1}`,
        sessions: placedThisWeek,
        hours: Math.round(((placedThisWeek * sessionLen) / 60) * 10) / 10,
      });
    }

    summaries.push({
      subject: subj,
      daysUntilExam: diffDays,
      totalGeneratedSessions: totalSubjectSessions,
      weeklySessionBreakdown: weeklyBreakdown,
    });
  }

  return { nextBlocks: workingBlocks, createdCount, summaries };
}
