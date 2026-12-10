export type DayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sun, 1 = Mon ... 6 = Sat

export type RecurrenceRule = 'none' | 'daily' | 'weekdays' | 'weekends' | 'custom';

export type ViewMode = 'week' | 'day' | 'month' | 'list';

export type SnapInterval = 5 | 15 | 30 | 60;

export type ThemeId =
  | 'daylight'
  | 'midnight'
  | 'pastel'
  | 'minimal'
  | 'high-contrast'
  | 'print-friendly'
  | 'ocean'
  | 'botanical'
  | 'warm-paper'
  | 'cobalt'
  | 'terracotta'
  | 'monochrome';

export type FontChoice = 'jakarta' | 'dm-sans' | 'manrope' | 'bricolage' | 'lora' | 'mono';

export type CornerStyle = 'sharp' | 'subtle' | 'rounded' | 'pill';

export type BorderStyle = 'none' | 'hairline' | 'solid' | 'accent-left';

export type GridLineStyle = 'solid' | 'dashed' | 'dotted' | 'none';

export type PaperSize = 'a4' | 'letter' | 'phone';

export type PaperOrientation = 'portrait' | 'landscape';

export interface Category {
  id: string;
  name: string;
  color: string;
  icon: string;
}

export interface ShiftPerson {
  id: string;
  name: string;
  color: string;
  maxHoursPerWeek?: number;
  unavailableDays?: DayIndex[];
}

export interface CoverageRequirement {
  id: string;
  label: string;
  days: DayIndex[];
  startMinutes: number;
  endMinutes: number;
  requiredCount: number;
}

export interface ShiftModeConfig {
  enabled: boolean;
  people: ShiftPerson[];
  coverageSlots: CoverageRequirement[];
  respectMaxHours: boolean;
}

export interface StudySubject {
  id: string;
  name: string;
  color: string;
  examDate: string; // YYYY-MM-DD
  weeklyHours: number;
  sessionMinutes: number;
  difficulty: 'normal' | 'intensive';
}

export interface StudyModeConfig {
  enabled: boolean;
  subjects: StudySubject[];
  studyDays: DayIndex[];
  windowStartMinutes: number;
  windowEndMinutes: number;
}

export interface ScheduleBlock {
  id: string;
  title: string;
  days: DayIndex[];
  /** Minutes from 00:00 (0 to 1435) */
  startMinutes: number;
  /** Minutes from 00:00 of start day. Values > 1440 indicate crossing midnight into next day (up to 2160). */
  endMinutes: number;
  categoryId: string;
  /** Optional block-level color override */
  color?: string;
  icon?: string;
  notes?: string;
  recurrence: RecurrenceRule;
  /** Optional assigned person id when using Shift Mode */
  personId?: string;
  /** Optional YYYY-MM-DD date binding for dated study sessions or copied weeks */
  specificDate?: string;
  /** Optional study subject tag */
  studySubjectId?: string;
}

export interface TaskLibraryItem {
  id: string;
  title: string;
  durationMinutes: number;
  categoryId: string;
  icon: string;
  notes?: string;
}

export interface ScheduleSettings {
  title: string;
  ownerName: string;
  subtitle: string;
  footerNotes: string;
  viewMode: ViewMode;
  activeDay: DayIndex;
  visibleDays: DayIndex[];
  weekStartsOn: 0 | 1; // 0 = Sunday, 1 = Monday
  timeFormat: '12h' | '24h';
  startHour: number; // 0..22
  endHour: number; // 2..24
  snapMinutes: SnapInterval;
  zoom: number; // 0.7 to 1.5
  themeId: ThemeId;
  fontChoice: FontChoice;
  cornerStyle: CornerStyle;
  borderStyle: BorderStyle;
  gridLineStyle: GridLineStyle;
  paperSize: PaperSize;
  paperOrientation: PaperOrientation;
  inkSavingMode: boolean;
  showFreeTime: boolean;
  showLegend: boolean;
  /** YYYY-MM-DD anchor date for Week/Month navigation */
  anchorDate?: string;
}

export interface ScheduleDocument {
  id: string;
  name: string;
  templateId: string;
  updatedAt: number;
  blocks: ScheduleBlock[];
  categories: Category[];
  taskLibrary: TaskLibraryItem[];
  settings: ScheduleSettings;
  shiftConfig?: ShiftModeConfig;
  studyConfig?: StudyModeConfig;
}

export interface ParsedQuickAdd {
  title: string;
  days: DayIndex[];
  startMinutes: number;
  endMinutes: number;
  recurrence: RecurrenceRule;
  categoryId?: string;
  summary: string;
}

export interface AutoGenerateTask {
  id: string;
  title: string;
  hoursPerWeek: number;
  sessionMinutes: number;
  categoryId: string;
  icon: string;
}

export interface AutoGenerateConfig {
  tasks: AutoGenerateTask[];
  days: DayIndex[];
  windowStartMinutes: number;
  windowEndMinutes: number;
  clearExisting: boolean;
}
