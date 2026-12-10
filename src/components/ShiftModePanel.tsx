import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Plus,
  RefreshCw,
  Trash2,
  Users,
} from 'lucide-react';
import { useScheduleStore } from '../store/ScheduleContext';
import { DayIndex } from '../types/schedule';
import {
  computePersonHours,
  computeUncoveredSlots,
  generateFairRotation,
  SHIFT_PERSON_COLORS,
} from '../utils/shiftScheduler';
import { DAY_NAMES_SHORT, formatTimeRange, getOrderedDays } from '../utils/time';

const ALL_DAYS: DayIndex[] = [1, 2, 3, 4, 5, 6, 0];

function minsToTime(m: number): string {
  const norm = ((m % 1440) + 1440) % 1440;
  return `${Math.floor(norm / 60)
    .toString()
    .padStart(2, '0')}:${(norm % 60).toString().padStart(2, '0')}`;
}

function timeToMins(str: string): number {
  const [h, m] = str.split(':').map((n) => parseInt(n || '0', 10));
  return (h || 0) * 60 + (m || 0);
}

export const ShiftModePanel: React.FC = () => {
  const { activeSchedule, dispatch, notifyToast } = useScheduleStore();
  const shiftConfig = activeSchedule.shiftConfig!;
  const { blocks, settings, categories } = activeSchedule;

  const [collapsed, setCollapsed] = useState(false);
  const [replaceShifts, setReplaceShifts] = useState(true);

  const [newPersonName, setNewPersonName] = useState('');
  const [newPersonMaxHrs, setNewPersonMaxHrs] = useState(40);

  const [showAddSlot, setShowAddSlot] = useState(false);
  const [slotLabel, setSlotLabel] = useState('Midday Coverage');
  const [slotDays, setSlotDays] = useState<DayIndex[]>([1, 2, 3, 4, 5]);
  const [slotStart, setSlotStart] = useState('09:00');
  const [slotEnd, setSlotEnd] = useState('17:00');
  const [slotCount, setSlotCount] = useState(1);

  const orderedDays = useMemo(
    () => getOrderedDays(settings.weekStartsOn, settings.visibleDays),
    [settings.weekStartsOn, settings.visibleDays]
  );

  const personHours = useMemo(
    () => computePersonHours(blocks, shiftConfig.people, orderedDays),
    [blocks, shiftConfig.people, orderedDays]
  );

  const uncoveredSlots = useMemo(
    () => computeUncoveredSlots(blocks, shiftConfig.coverageSlots, orderedDays),
    [blocks, shiftConfig.coverageSlots, orderedDays]
  );

  const maxPersonHours = useMemo(
    () => Math.max(1, ...personHours.map((p) => p.hours)),
    [personHours]
  );

  const handleAddPerson = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newPersonName.trim();
    if (!name) return;
    const color = SHIFT_PERSON_COLORS[shiftConfig.people.length % SHIFT_PERSON_COLORS.length];
    dispatch({
      type: 'ADD_SHIFT_PERSON',
      person: {
        id: `person-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name,
        color,
        maxHoursPerWeek: newPersonMaxHrs > 0 ? newPersonMaxHrs : undefined,
        unavailableDays: [],
      },
    });
    setNewPersonName('');
  };

  const handleAddCoverageSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!slotLabel.trim() || slotDays.length === 0) return;
    const s = timeToMins(slotStart);
    let end = timeToMins(slotEnd);
    if (end <= s) end += 1440;
    dispatch({
      type: 'ADD_COVERAGE_SLOT',
      slot: {
        id: `cov-${Date.now()}`,
        label: slotLabel.trim(),
        days: [...slotDays].sort((a, b) => a - b),
        startMinutes: s,
        endMinutes: Math.min(2160, end),
        requiredCount: Math.max(1, slotCount),
      },
    });
    setShowAddSlot(false);
  };

  const handleGenerateRotation = () => {
    if (shiftConfig.people.length === 0) {
      notifyToast('Add at least one person first');
      return;
    }
    if (shiftConfig.coverageSlots.length === 0) {
      notifyToast('Add at least one coverage time slot first');
      return;
    }
    const { nextBlocks, createdCount, unfillableSeats } = generateFairRotation({
      people: shiftConfig.people,
      coverageSlots: shiftConfig.coverageSlots,
      existingBlocks: blocks,
      respectMaxHours: shiftConfig.respectMaxHours,
      replaceShiftBlocks: replaceShifts,
      defaultCategoryId: categories[0]?.id || 'cat-day',
    });

    const msg =
      unfillableSeats > 0
        ? `Generated ${createdCount} shifts (${unfillableSeats} slots still uncovered due to limits)`
        : `Generated fair rotation with ${createdCount} shifts`;
    dispatch({ type: 'APPLY_FAIR_ROTATION', blocks: nextBlocks, message: msg });
  };

  return (
    <section
      aria-label="Shift Mode team and coverage controls"
      className="no-print bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden"
    >
      {/* Header Bar */}
      <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Users className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />
          <h3 className="text-xs sm:text-sm font-bold text-slate-900">Shift Mode &amp; Fair Rotation</h3>
          {uncoveredSlots.length > 0 ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
              {uncoveredSlots.length} uncovered {uncoveredSlots.length === 1 ? 'slot' : 'slots'}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              Full coverage
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleGenerateRotation}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-sky-600 text-white text-xs font-semibold rounded-lg hover:bg-sky-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Generate Fair Rotation
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Expand Shift Mode panel' : 'Collapse Shift Mode panel'}
            className="p-1.5 text-slate-600 hover:bg-slate-200/70 rounded-lg cursor-pointer"
          >
            {collapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="p-4 grid grid-cols-1 xl:grid-cols-2 gap-5">
          {/* Column 1: People & Hours Per Person */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-800">Team &amp; Hours per Person</h4>
              <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={shiftConfig.respectMaxHours}
                  onChange={(e) =>
                    dispatch({ type: 'UPDATE_SHIFT_CONFIG', patch: { respectMaxHours: e.target.checked } })
                  }
                  className="rounded border-slate-300 text-sky-600"
                />
                Enforce max hrs/wk
              </label>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto workspace-scroll pr-1">
              {personHours.map(({ person, hours, shiftCount, overLimit }) => {
                const barPct = Math.min(100, Math.round((hours / Math.max(maxPersonHours, person.maxHoursPerWeek || 40)) * 100));
                return (
                  <div
                    key={person.id}
                    className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/50 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <input
                          type="color"
                          aria-label={`${person.name} color`}
                          value={person.color}
                          onChange={(e) =>
                            dispatch({
                              type: 'UPDATE_SHIFT_PERSON',
                              id: person.id,
                              patch: { color: e.target.value },
                            })
                          }
                          className="w-5 h-5 rounded border border-slate-300 p-0 cursor-pointer bg-white shrink-0"
                        />
                        <span className="text-xs font-semibold text-slate-900 truncate">{person.name}</span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 text-xs tabular-nums">
                        <span className={overLimit ? 'font-bold text-red-600' : 'font-semibold text-slate-800'}>
                          {hours}h
                          {person.maxHoursPerWeek ? ` / ${person.maxHoursPerWeek}h` : ''}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {shiftCount} {shiftCount === 1 ? 'shift' : 'shifts'}
                        </span>
                        <button
                          type="button"
                          aria-label={`Remove ${person.name}`}
                          onClick={() => dispatch({ type: 'DELETE_SHIFT_PERSON', id: person.id })}
                          className="p-1 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Hours Bar */}
                    <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full transition-all"
                        style={{
                          width: `${barPct}%`,
                          backgroundColor: overLimit ? '#DC2626' : person.color,
                        }}
                      />
                    </div>

                    {/* Unavailable Days Quick Toggles */}
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="text-[11px] text-slate-500">Off days:</span>
                      <div className="flex items-center gap-1">
                        {ALL_DAYS.map((d) => {
                          const isOff = person.unavailableDays?.includes(d);
                          return (
                            <button
                              key={d}
                              type="button"
                              aria-pressed={isOff}
                              title={`${person.name} unavailable on ${DAY_NAMES_SHORT[d]}`}
                              onClick={() => {
                                const prev = person.unavailableDays || [];
                                const next = isOff ? prev.filter((x) => x !== d) : [...prev, d];
                                dispatch({
                                  type: 'UPDATE_SHIFT_PERSON',
                                  id: person.id,
                                  patch: { unavailableDays: next },
                                });
                              }}
                              className={`w-6 h-5 text-[10px] font-semibold rounded border cursor-pointer ${
                                isOff
                                  ? 'bg-slate-800 text-white border-slate-800'
                                  : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              {DAY_NAMES_SHORT[d].slice(0, 2)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleAddPerson} className="flex items-center gap-1.5">
              <input
                type="text"
                value={newPersonName}
                onChange={(e) => setNewPersonName(e.target.value)}
                placeholder="Add worker name..."
                aria-label="New worker name"
                className="flex-1 min-w-0 bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
              />
              <input
                type="number"
                min={4}
                max={80}
                value={newPersonMaxHrs}
                onChange={(e) => setNewPersonMaxHrs(Number(e.target.value))}
                aria-label="Max weekly hours"
                title="Max hours per week"
                className="w-16 bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs tabular-nums"
              />
              <span className="text-[11px] text-slate-500 shrink-0">h max</span>
              <button
                type="submit"
                className="px-3 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 shrink-0 cursor-pointer"
              >
                Add
              </button>
            </form>
          </div>

          {/* Column 2: Required Coverage Time Slots & Uncovered Flags */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-800">Required Coverage per Time Slot</h4>
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={replaceShifts}
                    onChange={(e) => setReplaceShifts(e.target.checked)}
                    className="rounded border-slate-300 text-sky-600"
                  />
                  Replace existing shifts
                </label>
                <button
                  type="button"
                  onClick={() => setShowAddSlot((s) => !s)}
                  className="text-xs font-semibold text-sky-700 hover:text-sky-900 inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Slot
                </button>
              </div>
            </div>

            {showAddSlot && (
              <form
                onSubmit={handleAddCoverageSlot}
                className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2"
              >
                <div className="grid grid-cols-12 gap-2">
                  <input
                    type="text"
                    value={slotLabel}
                    onChange={(e) => setSlotLabel(e.target.value)}
                    placeholder="Shift name (e.g. Front Desk)"
                    className="col-span-6 bg-white border border-slate-300 rounded-md px-2 py-1.5 text-xs"
                  />
                  <input
                    type="time"
                    value={slotStart}
                    onChange={(e) => setSlotStart(e.target.value)}
                    aria-label="Coverage start time"
                    className="col-span-3 bg-white border border-slate-300 rounded-md px-1.5 py-1.5 text-xs tabular-nums"
                  />
                  <input
                    type="time"
                    value={slotEnd}
                    onChange={(e) => setSlotEnd(e.target.value)}
                    aria-label="Coverage end time"
                    className="col-span-3 bg-white border border-slate-300 rounded-md px-1.5 py-1.5 text-xs tabular-nums"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {ALL_DAYS.map((d) => {
                      const active = slotDays.includes(d);
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() =>
                            setSlotDays((prev) =>
                              active ? (prev.length > 1 ? prev.filter((x) => x !== d) : prev) : [...prev, d]
                            )
                          }
                          className={`px-1.5 py-1 text-[10px] font-semibold rounded border cursor-pointer ${
                            active
                              ? 'bg-sky-600 text-white border-sky-600'
                              : 'bg-white text-slate-600 border-slate-200'
                          }`}
                        >
                          {DAY_NAMES_SHORT[d].slice(0, 2)}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-[11px] text-slate-700 flex items-center gap-1">
                      Need:
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={slotCount}
                        onChange={(e) => setSlotCount(Number(e.target.value))}
                        className="w-12 bg-white border border-slate-300 rounded px-1.5 py-1 text-xs tabular-nums"
                      />
                    </label>
                    <button
                      type="submit"
                      className="px-3 py-1 bg-slate-900 text-white text-xs font-semibold rounded-md cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                </div>
              </form>
            )}

            <div className="space-y-1.5 max-h-48 overflow-y-auto workspace-scroll pr-1">
              {shiftConfig.coverageSlots.map((slot) => (
                <div
                  key={slot.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 truncate">{slot.label}</div>
                    <div className="text-[11px] text-slate-500 tabular-nums truncate">
                      {slot.days.map((d) => DAY_NAMES_SHORT[d]).join(', ')} ·{' '}
                      {formatTimeRange(slot.startMinutes, slot.endMinutes, settings.timeFormat)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <label className="inline-flex items-center gap-1 text-[11px] text-slate-600">
                      Staff:
                      <input
                        type="number"
                        min={1}
                        max={20}
                        aria-label={`Required staff for ${slot.label}`}
                        value={slot.requiredCount}
                        onChange={(e) =>
                          dispatch({
                            type: 'UPDATE_COVERAGE_SLOT',
                            id: slot.id,
                            patch: { requiredCount: Math.max(1, Number(e.target.value)) },
                          })
                        }
                        className="w-12 bg-slate-50 border border-slate-300 rounded px-1.5 py-0.5 text-xs font-semibold tabular-nums"
                      />
                    </label>
                    <button
                      type="button"
                      aria-label={`Delete ${slot.label}`}
                      onClick={() => dispatch({ type: 'DELETE_COVERAGE_SLOT', id: slot.id })}
                      className="p-1 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {uncoveredSlots.length > 0 && (
              <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                <div className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  Uncovered Slots Flagged ({uncoveredSlots.length})
                </div>
                <p className="text-[11px] text-amber-800 mt-0.5 truncate">
                  {uncoveredSlots
                    .slice(0, 3)
                    .map(
                      (u) =>
                        `${DAY_NAMES_SHORT[u.day]} ${minsToTime(u.startMinutes)}–${minsToTime(u.endMinutes)} (-${u.missingCount})`
                    )
                    .join(' · ')}
                  {uncoveredSlots.length > 3 ? ` · +${uncoveredSlots.length - 3} more` : ''}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
