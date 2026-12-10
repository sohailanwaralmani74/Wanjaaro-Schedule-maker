import { Category, DayIndex, ParsedQuickAdd, RecurrenceRule } from '../types/schedule';
import { DAY_NAMES_SHORT, formatTimeRange } from './time';

const DAY_TOKEN_MAP: Record<string, DayIndex[]> = {
  sun: [0],
  sunday: [0],
  sundays: [0],
  su: [0],
  mon: [1],
  monday: [1],
  mondays: [1],
  mo: [1],
  tue: [2],
  tues: [2],
  tuesday: [2],
  tuesdays: [2],
  tu: [2],
  wed: [3],
  weds: [3],
  wednesday: [3],
  wednesdays: [3],
  we: [3],
  thu: [4],
  thur: [4],
  thurs: [4],
  thursday: [4],
  thursdays: [4],
  th: [4],
  fri: [5],
  friday: [5],
  fridays: [5],
  fr: [5],
  sat: [6],
  saturday: [6],
  saturdays: [6],
  sa: [6],
  daily: [0, 1, 2, 3, 4, 5, 6],
  everyday: [0, 1, 2, 3, 4, 5, 6],
  'every day': [0, 1, 2, 3, 4, 5, 6],
  weekday: [1, 2, 3, 4, 5],
  weekdays: [1, 2, 3, 4, 5],
  'm-f': [1, 2, 3, 4, 5],
  'mon-fri': [1, 2, 3, 4, 5],
  weekend: [0, 6],
  weekends: [0, 6],
  'sat-sun': [0, 6],
};

function parseSingleTime(raw: string, fallbackMeridiem?: 'am' | 'pm'): { minutes: number; meridiem?: 'am' | 'pm' } | null {
  const m = raw.trim().toLowerCase().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm|a|p)?$/);
  if (!m) return null;

  let hour = parseInt(m[1], 10);
  const min = m[2] ? parseInt(m[2], 10) : 0;
  if (min < 0 || min > 59 || hour > 24) return null;

  let mer: 'am' | 'pm' | undefined;
  if (m[3]) {
    mer = m[3].startsWith('p') ? 'pm' : 'am';
  } else if (fallbackMeridiem) {
    mer = fallbackMeridiem;
  }

  if (mer === 'pm' && hour < 12) hour += 12;
  if (mer === 'am' && hour === 12) hour = 0;

  // Heuristic for ambiguous times like "9-10:30" or "1-2pm"
  if (!m[3] && !fallbackMeridiem && hour >= 1 && hour <= 6) {
    // Hours 1-6 without am/pm in day schedules are usually afternoon unless paired with morning
  }

  return { minutes: hour * 60 + min, meridiem: mer };
}

export interface QuickAddParseResult {
  parsed: ParsedQuickAdd | null;
  error: string | null;
}

export function parseQuickAddWithError(
  input: string,
  categories: Category[],
  defaultDay: DayIndex,
  timeFormat: '12h' | '24h'
): QuickAddParseResult {
  const text = input.trim();
  if (!text) return { parsed: null, error: null };

  // Catch explicitly malformed time patterns like 25:00 or 10:75
  const badClockMatch = text.match(/\b(\d{1,2}):(\d{2})\b/);
  if (badClockMatch) {
    const hh = parseInt(badClockMatch[1], 10);
    const mm = parseInt(badClockMatch[2], 10);
    if (hh > 24 || mm > 59) {
      return { parsed: null, error: `Invalid time "${badClockMatch[0]}". Use 00:00–23:59 or 12h am/pm.` };
    }
  }

  let remaining = text;

  const timeRangeRegex =
    /\b(\d{1,2}(?::\d{2})?\s*(?:am|pm|a|p)?)\s*(?:-|–|to)\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm|a|p)?)\b/i;
  const singleTimeRegex = /\b(?:at\s+)?(\d{1,2}(?::\d{2})?\s*(?:am|pm|a|p))\b/i;

  let startMinutes = 9 * 60;
  let endMinutes = 10 * 60;
  let foundTime = false;

  const rangeMatch = remaining.match(timeRangeRegex);
  if (rangeMatch) {
    const endParsed = parseSingleTime(rangeMatch[2]);
    const startParsed = parseSingleTime(rangeMatch[1], endParsed?.meridiem);

    if (!startParsed || !endParsed) {
      return { parsed: null, error: `Invalid time range "${rangeMatch[0]}". Example: 9-10:30 or 2pm-4pm.` };
    }

    let s = startParsed.minutes;
    let e = endParsed.minutes;

    if (!rangeMatch[1].match(/[ap]/i) && !rangeMatch[2].match(/[ap]/i)) {
      if (s >= 1 && s <= 6) s += 12 * 60;
      if (e >= 1 && e <= 7) e += 12 * 60;
    }

    if (!rangeMatch[1].match(/[ap]/i) && endParsed.meridiem === 'pm' && s > e) {
      const rawStart = parseSingleTime(rangeMatch[1]);
      if (rawStart && rawStart.minutes < e) {
        s = rawStart.minutes;
      }
    }

    if (e <= s) {
      e += 1440;
    }
    if (e - s < 5) e = s + 30;
    if (e > 2160) e = 2160;

    startMinutes = s;
    endMinutes = e;
    foundTime = true;
    remaining = remaining.replace(rangeMatch[0], ' ');
  } else {
    const singleMatch = remaining.match(singleTimeRegex);
    if (singleMatch) {
      const parsed = parseSingleTime(singleMatch[1]);
      if (!parsed) {
        return { parsed: null, error: `Invalid time "${singleMatch[1]}".` };
      }
      startMinutes = parsed.minutes;
      endMinutes = parsed.minutes + 60;
      foundTime = true;
      remaining = remaining.replace(singleMatch[0], ' ');
    }
  }

  const foundDaysSet = new Set<DayIndex>();
  let recurrence: RecurrenceRule = 'none';

  const lowerRem = remaining.toLowerCase();
  if (/\bevery\s+day\b/.test(lowerRem)) {
    DAY_TOKEN_MAP['every day'].forEach((d) => foundDaysSet.add(d));
    recurrence = 'daily';
    remaining = remaining.replace(/\bevery\s+day\b/gi, ' ');
  }
  if (/\bmon\s*-\s*fri\b|\bm-f\b/i.test(remaining)) {
    [1, 2, 3, 4, 5].forEach((d) => foundDaysSet.add(d as DayIndex));
    recurrence = 'weekdays';
    remaining = remaining.replace(/\bmon\s*-\s*fri\b|\bm-f\b/gi, ' ');
  }
  if (/\bsat\s*-\s*sun\b/i.test(remaining)) {
    [0, 6].forEach((d) => foundDaysSet.add(d as DayIndex));
    recurrence = 'weekends';
    remaining = remaining.replace(/\bsat\s*-\s*sun\b/gi, ' ');
  }

  const dayRangeRegex = /\b(sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)\s*-\s*(sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)\b/gi;
  remaining = remaining.replace(dayRangeRegex, (_, d1: string, d2: string) => {
    const startD = DAY_TOKEN_MAP[d1.toLowerCase()]?.[0];
    const endD = DAY_TOKEN_MAP[d2.toLowerCase()]?.[0];
    if (startD !== undefined && endD !== undefined) {
      let cur = startD;
      for (let i = 0; i < 7; i++) {
        foundDaysSet.add(cur);
        if (cur === endD) break;
        cur = ((cur + 1) % 7) as DayIndex;
      }
      recurrence = 'custom';
      return ' ';
    }
    return _;
  });

  const tokens = remaining.split(/[\s,]+/);
  const keptTokens: string[] = [];

  for (const tok of tokens) {
    if (!tok) continue;
    const cleanTok = tok.toLowerCase().replace(/[.,;]+$/, '');
    if (cleanTok === 'on' || cleanTok === 'at' || cleanTok === 'from' || cleanTok === 'every') {
      keptTokens.push(tok);
      continue;
    }
    if (DAY_TOKEN_MAP[cleanTok]) {
      DAY_TOKEN_MAP[cleanTok].forEach((d) => foundDaysSet.add(d));
      if (cleanTok === 'daily' || cleanTok === 'everyday') recurrence = 'daily';
      else if (cleanTok === 'weekdays' || cleanTok === 'weekday') recurrence = 'weekdays';
      else if (cleanTok === 'weekends' || cleanTok === 'weekend') recurrence = 'weekends';
      else if (recurrence === 'none') recurrence = 'custom';
    } else {
      keptTokens.push(tok);
    }
  }

  let title = keptTokens.join(' ').replace(/\s+(on|at|from|every)$/i, '').replace(/^(on|at)\s+/i, '').trim();

  if (!foundTime && foundDaysSet.size === 0) {
    return {
      parsed: null,
      error: 'Include a day or time range, e.g. "Math Mon Wed 9-10:30" or "Gym weekdays 6am-7am".',
    };
  }

  if (!title) {
    title = 'Scheduled Block';
  }

  const days: DayIndex[] =
    foundDaysSet.size > 0 ? Array.from(foundDaysSet).sort((a, b) => a - b) : [defaultDay];
  if (days.length === 7) recurrence = 'daily';
  else if (days.length === 5 && [1, 2, 3, 4, 5].every((d) => days.includes(d as DayIndex))) recurrence = 'weekdays';
  else if (days.length === 2 && days.includes(0) && days.includes(6)) recurrence = 'weekends';
  else if (days.length > 1) recurrence = 'custom';

  const lowerTitle = title.toLowerCase();
  const matchedCat = categories.find(
    (c) =>
      lowerTitle.includes(c.name.toLowerCase()) ||
      c.name
        .toLowerCase()
        .split(/\s+/)
        .some((w) => w.length > 3 && lowerTitle.includes(w))
  );

  const dayLabel =
    recurrence === 'daily'
      ? 'Daily'
      : recurrence === 'weekdays'
        ? 'Weekdays'
        : recurrence === 'weekends'
          ? 'Weekends'
          : days.map((d) => DAY_NAMES_SHORT[d]).join(', ');

  const timeLabel = foundTime
    ? formatTimeRange(startMinutes, endMinutes, timeFormat)
    : `${formatTimeRange(startMinutes, endMinutes, timeFormat)} (default)`;

  return {
    parsed: {
      title,
      days,
      startMinutes,
      endMinutes,
      recurrence,
      categoryId: matchedCat?.id || categories[0]?.id,
      summary: `"${title}" · ${dayLabel} · ${timeLabel}`,
    },
    error: null,
  };
}

export function parseQuickAddText(
  input: string,
  categories: Category[],
  defaultDay: DayIndex,
  timeFormat: '12h' | '24h'
): ParsedQuickAdd | null {
  return parseQuickAddWithError(input, categories, defaultDay, timeFormat).parsed;
}
