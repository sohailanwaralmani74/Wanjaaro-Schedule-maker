import { get, set } from 'idb-keyval';
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';
import { ScheduleDocument } from '../types/schedule';

const STORE_KEY_SCHEDULES = 'sb_saved_schedules_v1';
const STORE_KEY_ACTIVE_ID = 'sb_active_schedule_id_v1';
const STORE_KEY_TOUR_DONE = 'sb_tour_completed_v1';

export interface PersistedWorkspace {
  schedules: ScheduleDocument[];
  activeId: string | null;
}

export async function loadPersistedWorkspace(): Promise<PersistedWorkspace> {
  try {
    const [schedules, activeId] = await Promise.all([
      get<ScheduleDocument[]>(STORE_KEY_SCHEDULES),
      get<string>(STORE_KEY_ACTIVE_ID),
    ]);
    return {
      schedules: Array.isArray(schedules) ? schedules : [],
      activeId: activeId || null,
    };
  } catch {
    return { schedules: [], activeId: null };
  }
}

export async function savePersistedWorkspace(schedules: ScheduleDocument[], activeId: string): Promise<void> {
  await Promise.all([set(STORE_KEY_SCHEDULES, schedules), set(STORE_KEY_ACTIVE_ID, activeId)]);
}

export async function isTourCompleted(): Promise<boolean> {
  try {
    return Boolean(await get<boolean>(STORE_KEY_TOUR_DONE));
  } catch {
    return false;
  }
}

export async function markTourCompleted(): Promise<void> {
  try {
    await set(STORE_KEY_TOUR_DONE, true);
  } catch {
    // ignore storage errors
  }
}

export function encodeScheduleToShareUrl(doc: ScheduleDocument): string {
  const payload = JSON.stringify(doc);
  const compressed = compressToEncodedURIComponent(payload);
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#s=${compressed}`;
}

export function decodeScheduleFromHash(hash: string): ScheduleDocument | null {
  if (!hash || !hash.includes('s=')) return null;
  try {
    const match = hash.match(/s=([^&]+)/);
    if (!match) return null;
    const json = decompressFromEncodedURIComponent(match[1]);
    if (!json) return null;
    const parsed = JSON.parse(json) as ScheduleDocument;
    if (!parsed || !Array.isArray(parsed.blocks) || !parsed.settings) return null;
    return {
      ...parsed,
      id: `shared-${Date.now()}`,
      updatedAt: Date.now(),
    };
  } catch {
    return null;
  }
}

export function validateImportedScheduleJson(rawText: string): ScheduleDocument | null {
  try {
    const parsed = JSON.parse(rawText) as ScheduleDocument;
    if (!parsed || !Array.isArray(parsed.blocks) || !Array.isArray(parsed.categories) || !parsed.settings) {
      return null;
    }
    return {
      ...parsed,
      id: `imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: parsed.name ? `${parsed.name} (Imported)` : 'Imported Schedule',
      updatedAt: Date.now(),
    };
  } catch {
    return null;
  }
}
