import React, { createContext, useCallback, useContext, useEffect, useReducer, useRef } from 'react';
import { createDocumentFromTemplate } from '../constants/templates';
import { SCHEDULE_THEMES } from '../constants/themes';
import {
  Category,
  CoverageRequirement,
  DayIndex,
  ScheduleBlock,
  ScheduleDocument,
  ScheduleSettings,
  ShiftModeConfig,
  ShiftPerson,
  StudyModeConfig,
  StudySubject,
  TaskLibraryItem,
} from '../types/schedule';
import { DEFAULT_SHIFT_CONFIG } from '../utils/shiftScheduler';
import { createDefaultStudyConfig } from '../utils/studyScheduler';
import {
  decodeScheduleFromHash,
  isTourCompleted,
  loadPersistedWorkspace,
  markTourCompleted,
  savePersistedWorkspace,
} from '../utils/storage';
import { clampMinutes, getOrderedDays } from '../utils/time';

export interface StoreState {
  initialized: boolean;
  schedules: ScheduleDocument[];
  activeId: string;
  past: ScheduleDocument[];
  future: ScheduleDocument[];
  selectedBlockIds: string[];
  editingBlockId: string | null;
  saveStatus: 'saved' | 'saving';
  lastSavedAt: number | null;
  toastMessage: string | null;
  tourActive: boolean;
  tourStep: number;
}

type Action =
  | { type: 'HYDRATE'; schedules: ScheduleDocument[]; activeId: string; tourActive: boolean }
  | { type: 'ADD_BLOCK'; block: ScheduleBlock; select?: boolean }
  | { type: 'ADD_BLOCKS'; blocks: ScheduleBlock[]; replaceExisting?: boolean }
  | { type: 'UPDATE_BLOCK'; id: string; patch: Partial<ScheduleBlock> }
  | { type: 'DELETE_BLOCKS'; ids: string[] }
  | { type: 'DUPLICATE_BLOCK'; id: string }
  | { type: 'COPY_BLOCK_TO_DAYS'; id: string; days: DayIndex[] }
  | { type: 'NUDGE_SELECTED'; deltaMinutes: number; deltaDay: number; resizeEnd?: boolean }
  | { type: 'SELECT_BLOCK'; id: string | null; shiftKey?: boolean }
  | { type: 'OPEN_EDIT_MODAL'; id: string | null }
  | { type: 'UPDATE_SETTINGS'; patch: Partial<ScheduleSettings> }
  | { type: 'UPDATE_CATEGORY'; id: string; patch: Partial<Category> }
  | { type: 'ADD_CATEGORY'; category: Category }
  | { type: 'DELETE_CATEGORY'; id: string }
  | { type: 'ADD_TASK_LIBRARY_ITEM'; item: TaskLibraryItem }
  | { type: 'DELETE_TASK_LIBRARY_ITEM'; id: string }
  | { type: 'LOAD_TEMPLATE'; templateId: string }
  | { type: 'SWITCH_SCHEDULE'; id: string }
  | { type: 'CREATE_NEW_SCHEDULE'; name?: string }
  | { type: 'MAKE_COPY' }
  | { type: 'RENAME_SCHEDULE'; id: string; name: string }
  | { type: 'DELETE_SCHEDULE'; id: string }
  | { type: 'IMPORT_SCHEDULE'; doc: ScheduleDocument }
  | { type: 'SHUFFLE_THEME' }
  | { type: 'UNDO' }
  | { type: 'REDO' }
  | { type: 'SET_SAVE_STATUS'; status: 'saved' | 'saving'; timestamp?: number }
  | { type: 'SHOW_TOAST'; message: string | null }
  | { type: 'SET_TOUR'; active: boolean; step?: number }
  | { type: 'TOGGLE_SHIFT_MODE'; enabled?: boolean }
  | { type: 'UPDATE_SHIFT_CONFIG'; patch: Partial<ShiftModeConfig> }
  | { type: 'ADD_SHIFT_PERSON'; person: ShiftPerson }
  | { type: 'UPDATE_SHIFT_PERSON'; id: string; patch: Partial<ShiftPerson> }
  | { type: 'DELETE_SHIFT_PERSON'; id: string }
  | { type: 'ADD_COVERAGE_SLOT'; slot: CoverageRequirement }
  | { type: 'UPDATE_COVERAGE_SLOT'; id: string; patch: Partial<CoverageRequirement> }
  | { type: 'DELETE_COVERAGE_SLOT'; id: string }
  | { type: 'APPLY_FAIR_ROTATION'; blocks: ScheduleBlock[]; message: string }
  | { type: 'TOGGLE_STUDY_MODE'; enabled?: boolean }
  | { type: 'UPDATE_STUDY_CONFIG'; patch: Partial<StudyModeConfig> }
  | { type: 'ADD_STUDY_SUBJECT'; subject: StudySubject }
  | { type: 'UPDATE_STUDY_SUBJECT'; id: string; patch: Partial<StudySubject> }
  | { type: 'DELETE_STUDY_SUBJECT'; id: string }
  | { type: 'APPLY_STUDY_SCHEDULE'; blocks: ScheduleBlock[]; message: string }
  | { type: 'COPY_WEEK_BLOCKS'; sourceWeekDates: string[]; targetWeekDates: string[] };

const MAX_HISTORY = 40;

function ensureShiftConfig(doc: ScheduleDocument): ShiftModeConfig {
  if (doc.shiftConfig) return doc.shiftConfig;
  return {
    ...DEFAULT_SHIFT_CONFIG,
    people: DEFAULT_SHIFT_CONFIG.people.map((p) => ({
      ...p,
      unavailableDays: p.unavailableDays ? [...p.unavailableDays] : [],
    })),
    coverageSlots: DEFAULT_SHIFT_CONFIG.coverageSlots.map((c) => ({ ...c, days: [...c.days] })),
  };
}

function ensureStudyConfig(doc: ScheduleDocument): StudyModeConfig {
  if (doc.studyConfig) return doc.studyConfig;
  return createDefaultStudyConfig();
}

function getActiveDoc(state: StoreState): ScheduleDocument {
  const found = state.schedules.find((s) => s.id === state.activeId) || state.schedules[0];
  let out = found;
  if (!out.shiftConfig) out = { ...out, shiftConfig: ensureShiftConfig(out) };
  if (!out.studyConfig) out = { ...out, studyConfig: ensureStudyConfig(out) };
  return out;
}

function replaceActiveDoc(state: StoreState, nextDoc: ScheduleDocument, pushHistory = true): StoreState {
  const currentDoc = getActiveDoc(state);
  const stamped: ScheduleDocument = { ...nextDoc, updatedAt: Date.now() };
  const schedules = state.schedules.map((s) => (s.id === currentDoc.id ? stamped : s));
  return {
    ...state,
    schedules,
    past: pushHistory ? [...state.past.slice(-(MAX_HISTORY - 1)), currentDoc] : state.past,
    future: pushHistory ? [] : state.future,
    saveStatus: 'saving',
  };
}

function expandSettingsForBlocks(settings: ScheduleSettings, blocks: ScheduleBlock[]): ScheduleSettings {
  let { startHour, endHour } = settings;
  for (const b of blocks) {
    const bStartH = Math.floor(b.startMinutes / 60);
    if (bStartH < startHour) startHour = bStartH;
    const bEndH = Math.min(24, Math.ceil(Math.min(b.endMinutes, 1440) / 60));
    if (bEndH > endHour) endHour = bEndH;
    if (b.endMinutes > 1440) {
      endHour = 24;
      startHour = 0;
    }
  }
  if (startHour === settings.startHour && endHour === settings.endHour) return settings;
  return { ...settings, startHour, endHour };
}

function scheduleReducer(state: StoreState, action: Action): StoreState {
  const active = getActiveDoc(state);

  switch (action.type) {
    case 'HYDRATE':
      return {
        ...state,
        initialized: true,
        schedules: action.schedules,
        activeId: action.activeId,
        past: [],
        future: [],
        saveStatus: 'saved',
        lastSavedAt: Date.now(),
        tourActive: action.tourActive,
      };

    case 'ADD_BLOCK': {
      const nextSettings = expandSettingsForBlocks(active.settings, [action.block]);
      const nextDoc: ScheduleDocument = {
        ...active,
        blocks: [...active.blocks, action.block],
        settings: nextSettings,
      };
      return {
        ...replaceActiveDoc(state, nextDoc),
        selectedBlockIds: action.select ? [action.block.id] : state.selectedBlockIds,
      };
    }

    case 'ADD_BLOCKS': {
      const nextBlocks = action.replaceExisting
        ? action.blocks
        : [...active.blocks, ...action.blocks];
      const nextSettings = expandSettingsForBlocks(active.settings, action.blocks);
      return replaceActiveDoc(state, { ...active, blocks: nextBlocks, settings: nextSettings });
    }

    case 'UPDATE_BLOCK': {
      const nextBlocks = active.blocks.map((b) => (b.id === action.id ? { ...b, ...action.patch } : b));
      const updated = nextBlocks.find((b) => b.id === action.id);
      const nextSettings = updated ? expandSettingsForBlocks(active.settings, [updated]) : active.settings;
      return replaceActiveDoc(state, { ...active, blocks: nextBlocks, settings: nextSettings });
    }

    case 'DELETE_BLOCKS': {
      if (action.ids.length === 0) return state;
      const idSet = new Set(action.ids);
      const nextBlocks = active.blocks.filter((b) => !idSet.has(b.id));
      return {
        ...replaceActiveDoc(state, { ...active, blocks: nextBlocks }),
        selectedBlockIds: state.selectedBlockIds.filter((id) => !idSet.has(id)),
        editingBlockId: state.editingBlockId && idSet.has(state.editingBlockId) ? null : state.editingBlockId,
      };
    }

    case 'DUPLICATE_BLOCK': {
      const src = active.blocks.find((b) => b.id === action.id);
      if (!src) return state;
      const dur = src.endMinutes - src.startMinutes;
      const newStart = src.startMinutes + 30 <= 1410 ? src.startMinutes + 30 : Math.max(0, src.startMinutes - 30);
      const copy: ScheduleBlock = {
        ...src,
        id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: `${src.title} (Copy)`,
        startMinutes: newStart,
        endMinutes: Math.min(2160, newStart + dur),
        days: [...src.days],
      };
      return {
        ...replaceActiveDoc(state, { ...active, blocks: [...active.blocks, copy] }),
        selectedBlockIds: [copy.id],
      };
    }

    case 'COPY_BLOCK_TO_DAYS': {
      const src = active.blocks.find((b) => b.id === action.id);
      if (!src || action.days.length === 0) return state;
      const mergedDays = Array.from(new Set([...src.days, ...action.days])).sort((a, b) => a - b) as DayIndex[];
      const nextBlocks = active.blocks.map((b) =>
        b.id === action.id ? { ...b, days: mergedDays, recurrence: mergedDays.length > 1 ? 'custom' : b.recurrence } : b
      );
      return replaceActiveDoc(state, { ...active, blocks: nextBlocks });
    }

    case 'NUDGE_SELECTED': {
      if (state.selectedBlockIds.length === 0) return state;
      const idSet = new Set(state.selectedBlockIds);
      const orderedDays = getOrderedDays(active.settings.weekStartsOn, active.settings.visibleDays);
      const minDur = Math.max(5, active.settings.snapMinutes);

      const nextBlocks = active.blocks.map((b) => {
        if (!idSet.has(b.id)) return b;
        let { startMinutes, endMinutes, days } = b;

        if (action.resizeEnd) {
          endMinutes = clampMinutes(endMinutes + action.deltaMinutes, startMinutes + minDur, 2160);
        } else if (action.deltaMinutes !== 0) {
          const dur = endMinutes - startMinutes;
          const nextStart = clampMinutes(startMinutes + action.deltaMinutes, 0, 1440 - active.settings.snapMinutes);
          startMinutes = nextStart;
          endMinutes = Math.min(2160, nextStart + dur);
        }

        if (action.deltaDay !== 0 && orderedDays.length > 1) {
          days = days.map((d) => {
            const idx = orderedDays.indexOf(d);
            if (idx === -1) return d;
            const nextIdx = (idx + action.deltaDay + orderedDays.length) % orderedDays.length;
            return orderedDays[nextIdx];
          });
        }

        return { ...b, startMinutes, endMinutes, days };
      });

      return replaceActiveDoc(state, { ...active, blocks: nextBlocks });
    }

    case 'SELECT_BLOCK': {
      if (!action.id) {
        return { ...state, selectedBlockIds: [] };
      }
      if (action.shiftKey) {
        const exists = state.selectedBlockIds.includes(action.id);
        return {
          ...state,
          selectedBlockIds: exists
            ? state.selectedBlockIds.filter((x) => x !== action.id)
            : [...state.selectedBlockIds, action.id],
        };
      }
      return { ...state, selectedBlockIds: [action.id] };
    }

    case 'OPEN_EDIT_MODAL':
      return { ...state, editingBlockId: action.id };

    case 'UPDATE_SETTINGS': {
      const nextSettings: ScheduleSettings = { ...active.settings, ...action.patch };
      // Ensure endHour > startHour
      if (nextSettings.endHour <= nextSettings.startHour) {
        nextSettings.endHour = Math.min(24, nextSettings.startHour + 2);
      }
      const nextName = action.patch.title !== undefined && action.patch.title.trim() ? action.patch.title.trim() : active.name;
      return replaceActiveDoc(state, { ...active, name: nextName, settings: nextSettings });
    }

    case 'UPDATE_CATEGORY': {
      const nextCats = active.categories.map((c) => (c.id === action.id ? { ...c, ...action.patch } : c));
      return replaceActiveDoc(state, { ...active, categories: nextCats });
    }

    case 'ADD_CATEGORY':
      return replaceActiveDoc(state, { ...active, categories: [...active.categories, action.category] });

    case 'DELETE_CATEGORY': {
      if (active.categories.length <= 1) return state;
      const fallbackId = active.categories.find((c) => c.id !== action.id)?.id || active.categories[0].id;
      const nextCats = active.categories.filter((c) => c.id !== action.id);
      const nextBlocks = active.blocks.map((b) =>
        b.categoryId === action.id ? { ...b, categoryId: fallbackId } : b
      );
      return replaceActiveDoc(state, { ...active, categories: nextCats, blocks: nextBlocks });
    }

    case 'ADD_TASK_LIBRARY_ITEM':
      return replaceActiveDoc(state, { ...active, taskLibrary: [...active.taskLibrary, action.item] });

    case 'DELETE_TASK_LIBRARY_ITEM':
      return replaceActiveDoc(state, {
        ...active,
        taskLibrary: active.taskLibrary.filter((t) => t.id !== action.id),
      });

    case 'LOAD_TEMPLATE': {
      const fresh = createDocumentFromTemplate(action.templateId, active.id);
      return {
        ...replaceActiveDoc(state, fresh),
        selectedBlockIds: [],
        editingBlockId: null,
        toastMessage: `Loaded "${fresh.name}" template`,
      };
    }

    case 'SWITCH_SCHEDULE': {
      if (!state.schedules.some((s) => s.id === action.id)) return state;
      return {
        ...state,
        activeId: action.id,
        past: [],
        future: [],
        selectedBlockIds: [],
        editingBlockId: null,
      };
    }

    case 'CREATE_NEW_SCHEDULE': {
      const fresh = createDocumentFromTemplate('blank', undefined, action.name || 'Untitled Schedule');
      return {
        ...state,
        schedules: [fresh, ...state.schedules],
        activeId: fresh.id,
        past: [],
        future: [],
        selectedBlockIds: [],
        editingBlockId: null,
        saveStatus: 'saving',
      };
    }

    case 'MAKE_COPY': {
      const copy: ScheduleDocument = {
        ...active,
        id: `sched-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: `${active.name} (Copy)`,
        updatedAt: Date.now(),
        settings: { ...active.settings, title: `${active.settings.title} (Copy)` },
        blocks: active.blocks.map((b) => ({ ...b, days: [...b.days] })),
        categories: active.categories.map((c) => ({ ...c })),
        taskLibrary: active.taskLibrary.map((t) => ({ ...t })),
      };
      return {
        ...state,
        schedules: [copy, ...state.schedules],
        activeId: copy.id,
        past: [],
        future: [],
        selectedBlockIds: [],
        saveStatus: 'saving',
        toastMessage: `Created copy "${copy.name}"`,
      };
    }

    case 'RENAME_SCHEDULE': {
      const trimmed = action.name.trim();
      if (!trimmed) return state;
      const schedules = state.schedules.map((s) =>
        s.id === action.id
          ? { ...s, name: trimmed, updatedAt: Date.now(), settings: { ...s.settings, title: trimmed } }
          : s
      );
      return { ...state, schedules, saveStatus: 'saving' };
    }

    case 'DELETE_SCHEDULE': {
      if (state.schedules.length <= 1) {
        const fresh = createDocumentFromTemplate('blank', active.id, 'My Schedule');
        return {
          ...state,
          schedules: [fresh],
          activeId: fresh.id,
          past: [],
          future: [],
          selectedBlockIds: [],
          saveStatus: 'saving',
        };
      }
      const remaining = state.schedules.filter((s) => s.id !== action.id);
      const nextActive = state.activeId === action.id ? remaining[0].id : state.activeId;
      return {
        ...state,
        schedules: remaining,
        activeId: nextActive,
        past: [],
        future: [],
        selectedBlockIds: [],
        saveStatus: 'saving',
      };
    }

    case 'IMPORT_SCHEDULE': {
      return {
        ...state,
        schedules: [action.doc, ...state.schedules],
        activeId: action.doc.id,
        past: [],
        future: [],
        selectedBlockIds: [],
        saveStatus: 'saving',
        toastMessage: `Loaded "${action.doc.name}"`,
      };
    }

    case 'SHUFFLE_THEME': {
      const others = SCHEDULE_THEMES.filter((t) => t.id !== active.settings.themeId);
      const pick = others[Math.floor(Math.random() * others.length)];
      return {
        ...replaceActiveDoc(state, {
          ...active,
          settings: { ...active.settings, themeId: pick.id, inkSavingMode: false },
        }),
        toastMessage: `Theme: ${pick.name}`,
      };
    }

    case 'UNDO': {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      const newPast = state.past.slice(0, -1);
      const schedules = state.schedules.map((s) => (s.id === active.id ? previous : s));
      return {
        ...state,
        schedules,
        past: newPast,
        future: [active, ...state.future.slice(0, MAX_HISTORY - 1)],
        saveStatus: 'saving',
      };
    }

    case 'REDO': {
      if (state.future.length === 0) return state;
      const next = state.future[0];
      const newFuture = state.future.slice(1);
      const schedules = state.schedules.map((s) => (s.id === active.id ? next : s));
      return {
        ...state,
        schedules,
        past: [...state.past, active],
        future: newFuture,
        saveStatus: 'saving',
      };
    }

    case 'SET_SAVE_STATUS':
      return {
        ...state,
        saveStatus: action.status,
        lastSavedAt: action.timestamp ?? state.lastSavedAt,
      };

    case 'SHOW_TOAST':
      return { ...state, toastMessage: action.message };

    case 'SET_TOUR':
      return {
        ...state,
        tourActive: action.active,
        tourStep: action.step ?? state.tourStep,
      };

    case 'TOGGLE_SHIFT_MODE': {
      const sc = ensureShiftConfig(active);
      const nextEnabled = action.enabled ?? !sc.enabled;
      return {
        ...replaceActiveDoc(state, { ...active, shiftConfig: { ...sc, enabled: nextEnabled } }),
        toastMessage: nextEnabled ? 'Shift Mode enabled' : 'Shift Mode disabled',
      };
    }

    case 'UPDATE_SHIFT_CONFIG': {
      const sc = ensureShiftConfig(active);
      return replaceActiveDoc(state, { ...active, shiftConfig: { ...sc, ...action.patch } });
    }

    case 'ADD_SHIFT_PERSON': {
      const sc = ensureShiftConfig(active);
      return replaceActiveDoc(state, {
        ...active,
        shiftConfig: { ...sc, people: [...sc.people, action.person] },
      });
    }

    case 'UPDATE_SHIFT_PERSON': {
      const sc = ensureShiftConfig(active);
      const nextPeople = sc.people.map((p) => (p.id === action.id ? { ...p, ...action.patch } : p));
      // Keep block colors/titles synced if person color changed? Keep explicit block color updated if matching person
      const updatedPerson = nextPeople.find((p) => p.id === action.id);
      const nextBlocks =
        updatedPerson && action.patch.color
          ? active.blocks.map((b) => (b.personId === action.id ? { ...b, color: action.patch.color } : b))
          : active.blocks;
      return replaceActiveDoc(state, {
        ...active,
        blocks: nextBlocks,
        shiftConfig: { ...sc, people: nextPeople },
      });
    }

    case 'DELETE_SHIFT_PERSON': {
      const sc = ensureShiftConfig(active);
      return replaceActiveDoc(state, {
        ...active,
        blocks: active.blocks.map((b) => (b.personId === action.id ? { ...b, personId: undefined } : b)),
        shiftConfig: { ...sc, people: sc.people.filter((p) => p.id !== action.id) },
      });
    }

    case 'ADD_COVERAGE_SLOT': {
      const sc = ensureShiftConfig(active);
      return replaceActiveDoc(state, {
        ...active,
        shiftConfig: { ...sc, coverageSlots: [...sc.coverageSlots, action.slot] },
      });
    }

    case 'UPDATE_COVERAGE_SLOT': {
      const sc = ensureShiftConfig(active);
      return replaceActiveDoc(state, {
        ...active,
        shiftConfig: {
          ...sc,
          coverageSlots: sc.coverageSlots.map((c) => (c.id === action.id ? { ...c, ...action.patch } : c)),
        },
      });
    }

    case 'DELETE_COVERAGE_SLOT': {
      const sc = ensureShiftConfig(active);
      return replaceActiveDoc(state, {
        ...active,
        shiftConfig: { ...sc, coverageSlots: sc.coverageSlots.filter((c) => c.id !== action.id) },
      });
    }

    case 'APPLY_FAIR_ROTATION': {
      return {
        ...replaceActiveDoc(state, { ...active, blocks: action.blocks }),
        selectedBlockIds: [],
        toastMessage: action.message,
      };
    }

    case 'TOGGLE_STUDY_MODE': {
      const st = ensureStudyConfig(active);
      const nextEnabled = action.enabled ?? !st.enabled;
      return {
        ...replaceActiveDoc(state, { ...active, studyConfig: { ...st, enabled: nextEnabled } }),
        toastMessage: nextEnabled ? 'Study Mode enabled' : 'Study Mode disabled',
      };
    }

    case 'UPDATE_STUDY_CONFIG': {
      const st = ensureStudyConfig(active);
      return replaceActiveDoc(state, { ...active, studyConfig: { ...st, ...action.patch } });
    }

    case 'ADD_STUDY_SUBJECT': {
      const st = ensureStudyConfig(active);
      return replaceActiveDoc(state, {
        ...active,
        studyConfig: { ...st, subjects: [...st.subjects, action.subject] },
      });
    }

    case 'UPDATE_STUDY_SUBJECT': {
      const st = ensureStudyConfig(active);
      const nextSubjects = st.subjects.map((s) => (s.id === action.id ? { ...s, ...action.patch } : s));
      const nextBlocks = action.patch.color
        ? active.blocks.map((b) => (b.studySubjectId === action.id ? { ...b, color: action.patch.color } : b))
        : active.blocks;
      return replaceActiveDoc(state, {
        ...active,
        blocks: nextBlocks,
        studyConfig: { ...st, subjects: nextSubjects },
      });
    }

    case 'DELETE_STUDY_SUBJECT': {
      const st = ensureStudyConfig(active);
      return replaceActiveDoc(state, {
        ...active,
        studyConfig: { ...st, subjects: st.subjects.filter((s) => s.id !== action.id) },
      });
    }

    case 'APPLY_STUDY_SCHEDULE': {
      return {
        ...replaceActiveDoc(state, { ...active, blocks: action.blocks }),
        selectedBlockIds: [],
        toastMessage: action.message,
      };
    }

    case 'COPY_WEEK_BLOCKS': {
      const { sourceWeekDates, targetWeekDates } = action;
      if (sourceWeekDates.length !== 7 || targetWeekDates.length !== 7) return state;

      // Remove existing dated blocks in target week? No, append non-duplicate copies so existing user edits stay safe
      const newCopies: ScheduleBlock[] = [];
      for (let i = 0; i < 7; i++) {
        const srcIso = sourceWeekDates[i];
        const tgtIso = targetWeekDates[i];
        const [y, m, d] = tgtIso.split('-').map((n) => parseInt(n, 10));
        const tgtDayIdx = new Date(y, m - 1, d).getDay() as DayIndex;
        const [sy, sm, sd] = srcIso.split('-').map((n) => parseInt(n, 10));
        const srcDayIdx = new Date(sy, sm - 1, sd).getDay() as DayIndex;

        const srcBlocks = active.blocks.filter((b) =>
          b.specificDate ? b.specificDate === srcIso : b.days.includes(srcDayIdx)
        );

        for (const b of srcBlocks) {
          const alreadyExists = active.blocks.some(
            (ex) =>
              ex.specificDate === tgtIso &&
              ex.title === b.title &&
              ex.startMinutes === b.startMinutes &&
              ex.endMinutes === b.endMinutes
          );
          if (alreadyExists) continue;
          newCopies.push({
            ...b,
            id: `cpwk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            days: [tgtDayIdx],
            specificDate: tgtIso,
            recurrence: 'none',
          });
        }
      }

      if (newCopies.length === 0) {
        return { ...state, toastMessage: 'Target week already contains these blocks' };
      }
      return {
        ...replaceActiveDoc(state, { ...active, blocks: [...active.blocks, ...newCopies] }),
        toastMessage: `Copied ${newCopies.length} blocks to target week`,
      };
    }

    default:
      return state;
  }
}

const initialDoc = createDocumentFromTemplate('weekly');

const INITIAL_STATE: StoreState = {
  initialized: false,
  schedules: [initialDoc],
  activeId: initialDoc.id,
  past: [],
  future: [],
  selectedBlockIds: [],
  editingBlockId: null,
  saveStatus: 'saved',
  lastSavedAt: null,
  toastMessage: null,
  tourActive: false,
  tourStep: 0,
};

interface ScheduleContextValue {
  state: StoreState;
  activeSchedule: ScheduleDocument;
  dispatch: React.Dispatch<Action>;
  canUndo: boolean;
  canRedo: boolean;
  notifyToast: (msg: string) => void;
  finishTour: () => void;
}

const ScheduleContext = createContext<ScheduleContextValue | null>(null);

export const ScheduleProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(scheduleReducer, INITIAL_STATE);
  const saveTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Hydrate from URL hash or IndexedDB on mount
  useEffect(() => {
    let cancelled = false;
    async function init() {
      const sharedDoc = decodeScheduleFromHash(window.location.hash);
      const persisted = await loadPersistedWorkspace();
      const tourDone = await isTourCompleted();

      if (cancelled) return;

      if (sharedDoc) {
        const merged = [sharedDoc, ...persisted.schedules];
        dispatch({ type: 'HYDRATE', schedules: merged, activeId: sharedDoc.id, tourActive: false });
        // Clean hash after loading so edits stay local
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
        dispatch({ type: 'SHOW_TOAST', message: 'Loaded shared schedule from link' });
      } else if (persisted.schedules.length > 0) {
        const validActive =
          persisted.activeId && persisted.schedules.some((s) => s.id === persisted.activeId)
            ? persisted.activeId
            : persisted.schedules[0].id;
        dispatch({
          type: 'HYDRATE',
          schedules: persisted.schedules,
          activeId: validActive,
          tourActive: !tourDone,
        });
      } else {
        const defaultDoc = createDocumentFromTemplate('weekly');
        dispatch({
          type: 'HYDRATE',
          schedules: [defaultDoc],
          activeId: defaultDoc.id,
          tourActive: !tourDone,
        });
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-save to IndexedDB whenever schedules or activeId change after hydration
  useEffect(() => {
    if (!state.initialized) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      await savePersistedWorkspace(state.schedules, state.activeId);
      dispatch({ type: 'SET_SAVE_STATUS', status: 'saved', timestamp: Date.now() });
    }, 250);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [state.initialized, state.schedules, state.activeId]);

  // Auto-dismiss toast
  useEffect(() => {
    if (!state.toastMessage) return;
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      dispatch({ type: 'SHOW_TOAST', message: null });
    }, 3200);
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, [state.toastMessage]);

  const activeSchedule = getActiveDoc(state);

  // Global keyboard shortcuts (Undo/Redo, Delete, Arrow nudge/resize)
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (isInput) return;
        e.preventDefault();
        if (e.shiftKey) dispatch({ type: 'REDO' });
        else dispatch({ type: 'UNDO' });
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        if (isInput) return;
        e.preventDefault();
        dispatch({ type: 'REDO' });
        return;
      }

      if (isInput || state.editingBlockId) return;

      if ((e.key === 'Delete' || e.key === 'Backspace') && state.selectedBlockIds.length > 0) {
        e.preventDefault();
        dispatch({ type: 'DELETE_BLOCKS', ids: state.selectedBlockIds });
        return;
      }

      if (state.selectedBlockIds.length > 0) {
        const step = activeSchedule.settings.snapMinutes;
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          dispatch({ type: 'NUDGE_SELECTED', deltaMinutes: -step, deltaDay: 0, resizeEnd: e.shiftKey });
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          dispatch({ type: 'NUDGE_SELECTED', deltaMinutes: step, deltaDay: 0, resizeEnd: e.shiftKey });
        } else if (e.key === 'ArrowLeft' && !e.shiftKey) {
          e.preventDefault();
          dispatch({ type: 'NUDGE_SELECTED', deltaMinutes: 0, deltaDay: -1 });
        } else if (e.key === 'ArrowRight' && !e.shiftKey) {
          e.preventDefault();
          dispatch({ type: 'NUDGE_SELECTED', deltaMinutes: 0, deltaDay: 1 });
        } else if (e.key === 'Enter' && state.selectedBlockIds.length === 1) {
          e.preventDefault();
          dispatch({ type: 'OPEN_EDIT_MODAL', id: state.selectedBlockIds[0] });
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [state.selectedBlockIds, state.editingBlockId, activeSchedule.settings.snapMinutes]);

  const notifyToast = useCallback((msg: string) => {
    dispatch({ type: 'SHOW_TOAST', message: msg });
  }, []);

  const finishTour = useCallback(() => {
    dispatch({ type: 'SET_TOUR', active: false });
    markTourCompleted();
  }, []);

  return (
    <ScheduleContext.Provider
      value={{
        state,
        activeSchedule,
        dispatch,
        canUndo: state.past.length > 0,
        canRedo: state.future.length > 0,
        notifyToast,
        finishTour,
      }}
    >
      {children}
    </ScheduleContext.Provider>
  );
};

export function useScheduleStore(): ScheduleContextValue {
  const ctx = useContext(ScheduleContext);
  if (!ctx) throw new Error('useScheduleStore must be used inside ScheduleProvider');
  return ctx;
}
