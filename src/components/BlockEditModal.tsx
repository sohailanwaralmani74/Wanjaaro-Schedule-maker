import React, { useEffect, useState } from 'react';
import { Copy, Trash2, X } from 'lucide-react';
import { useScheduleStore } from '../store/ScheduleContext';
import { DayIndex, RecurrenceRule } from '../types/schedule';
import { DAY_NAMES_SHORT } from '../utils/time';

const ICON_PRESETS = ['💼', '📚', '💻', '🏃', '🍽️', '☕', '🧘', '🎯', '🧪', '🎨', '🧹', '🌙'];
const DAYS_ORDERED: DayIndex[] = [1, 2, 3, 4, 5, 6, 0];

function minsToTimeInput(mins: number): string {
  const norm = ((mins % 1440) + 1440) % 1440;
  const h = Math.floor(norm / 60)
    .toString()
    .padStart(2, '0');
  const m = (norm % 60).toString().padStart(2, '0');
  return `${h}:${m}`;
}

function timeInputToMins(val: string): number {
  const [hStr, mStr] = val.split(':');
  return (parseInt(hStr || '0', 10) || 0) * 60 + (parseInt(mStr || '0', 10) || 0);
}

export const BlockEditModal: React.FC = () => {
  const { state, activeSchedule, dispatch, notifyToast } = useScheduleStore();
  const block = activeSchedule.blocks.find((b) => b.id === state.editingBlockId);

  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [colorOverride, setColorOverride] = useState('');
  const [icon, setIcon] = useState('');
  const [startStr, setStartStr] = useState('09:00');
  const [endStr, setEndStr] = useState('10:00');
  const [crossesMidnight, setCrossesMidnight] = useState(false);
  const [days, setDays] = useState<DayIndex[]>([1]);
  const [recurrence, setRecurrence] = useState<RecurrenceRule>('none');
  const [notes, setNotes] = useState('');
  const [personId, setPersonId] = useState('');

  useEffect(() => {
    if (!block) return;
    setTitle(block.title);
    setCategoryId(block.categoryId);
    setColorOverride(block.color || '');
    setIcon(block.icon || '');
    setStartStr(minsToTimeInput(block.startMinutes));
    setEndStr(minsToTimeInput(block.endMinutes));
    setCrossesMidnight(block.endMinutes > 1440);
    setDays([...block.days]);
    setRecurrence(block.recurrence);
    setNotes(block.notes || '');
    setPersonId(block.personId || '');
  }, [block]);

  if (!block) return null;

  const close = () => dispatch({ type: 'OPEN_EDIT_MODAL', id: null });

  const handleRecurrenceChange = (rule: RecurrenceRule) => {
    setRecurrence(rule);
    if (rule === 'daily') setDays([0, 1, 2, 3, 4, 5, 6]);
    else if (rule === 'weekdays') setDays([1, 2, 3, 4, 5]);
    else if (rule === 'weekends') setDays([0, 6]);
  };

  const toggleDay = (d: DayIndex) => {
    setRecurrence('custom');
    setDays((prev) => {
      if (prev.includes(d)) {
        return prev.length > 1 ? prev.filter((x) => x !== d) : prev;
      }
      return [...prev, d].sort((a, b) => a - b);
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const sMin = timeInputToMins(startStr);
    let eMin = timeInputToMins(endStr);
    if (crossesMidnight || eMin < sMin) {
      eMin += 1440;
    }
    if (eMin - sMin < 5) {
      eMin = sMin + 15;
    }

    dispatch({
      type: 'UPDATE_BLOCK',
      id: block.id,
      patch: {
        title: title.trim() || 'Untitled Block',
        categoryId,
        color: colorOverride || undefined,
        icon: icon.trim() || undefined,
        startMinutes: sMin,
        endMinutes: Math.min(2160, eMin),
        days,
        recurrence: days.length === 7 ? 'daily' : recurrence,
        notes: notes.trim() || undefined,
        personId: personId || undefined,
      },
    });
    close();
  };

  const shiftPeople = activeSchedule.shiftConfig?.people || [];
  const showPersonField = Boolean(activeSchedule.shiftConfig?.enabled) || Boolean(personId);

  const catColor = activeSchedule.categories.find((c) => c.id === categoryId)?.color || '#4F46E5';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-block-heading"
    >
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h2 id="edit-block-heading" className="text-base font-bold text-slate-900">
            Edit Schedule Block
          </h2>
          <button
            type="button"
            onClick={close}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4">
          {/* Title & Icon */}
          <div className="flex gap-2">
            <div className="w-20 shrink-0">
              <label className="block text-xs font-medium text-slate-700 mb-1" htmlFor="blk-icon">
                Icon
              </label>
              <input
                id="blk-icon"
                type="text"
                value={icon}
                onChange={(e) => setIcon(e.target.value)}
                maxLength={4}
                placeholder="📌"
                className="w-full text-center bg-white border border-slate-300 rounded-lg px-2 py-2 text-sm"
              />
            </div>
            <div className="flex-1">
              <label className="block text-xs font-medium text-slate-700 mb-1" htmlFor="blk-title">
                Title
              </label>
              <input
                id="blk-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                autoFocus
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {ICON_PRESETS.map((ic) => (
              <button
                key={ic}
                type="button"
                onClick={() => setIcon(ic)}
                className={`w-7 h-7 rounded-md text-sm flex items-center justify-center border cursor-pointer ${
                  icon === ic ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                {ic}
              </button>
            ))}
          </div>

          {/* Start & End Time */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1" htmlFor="blk-start">
                Start Time
              </label>
              <input
                id="blk-start"
                type="time"
                value={startStr}
                onChange={(e) => setStartStr(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1" htmlFor="blk-end">
                End Time
              </label>
              <input
                id="blk-end"
                type="time"
                value={endStr}
                onChange={(e) => setEndStr(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm tabular-nums"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={crossesMidnight}
              onChange={(e) => setCrossesMidnight(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600"
            />
            Ends next day (crosses midnight)
          </label>

          {/* Category & Color */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1" htmlFor="blk-category">
                Category
              </label>
              <select
                id="blk-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-sm cursor-pointer"
              >
                {activeSchedule.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <span className="block text-xs font-medium text-slate-700 mb-1">Block Color Override</span>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  aria-label="Block color override"
                  value={colorOverride || catColor}
                  onChange={(e) => setColorOverride(e.target.value)}
                  className="w-9 h-9 rounded-lg border border-slate-300 p-0.5 cursor-pointer bg-white"
                />
                {colorOverride ? (
                  <button
                    type="button"
                    onClick={() => setColorOverride('')}
                    className="text-xs text-slate-600 hover:text-slate-900 underline cursor-pointer"
                  >
                    Use category color
                  </button>
                ) : (
                  <span className="text-xs text-slate-500">Using category color</span>
                )}
              </div>
            </div>
          </div>

          {/* Days & Recurrence */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700">Days & Recurrence</span>
              <select
                aria-label="Recurrence rule"
                value={recurrence}
                onChange={(e) => handleRecurrenceChange(e.target.value as RecurrenceRule)}
                className="bg-slate-50 border border-slate-200 rounded-md px-2 py-1 text-xs cursor-pointer"
              >
                <option value="none">Single / Selected</option>
                <option value="daily">Daily (All 7 days)</option>
                <option value="weekdays">Weekdays (Mon–Fri)</option>
                <option value="weekends">Weekends (Sat–Sun)</option>
                <option value="custom">Custom Days</option>
              </select>
            </div>
            <div className="grid grid-cols-7 gap-1">
              {DAYS_ORDERED.map((d) => {
                const active = days.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDay(d)}
                    className={`py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {DAY_NAMES_SHORT[d]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Assigned Worker (Shift Mode) */}
          {showPersonField && shiftPeople.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1" htmlFor="blk-person">
                Assigned Person (Shift Mode)
              </label>
              <select
                id="blk-person"
                value={personId}
                onChange={(e) => {
                  const nextPid = e.target.value;
                  setPersonId(nextPid);
                  const found = shiftPeople.find((p) => p.id === nextPid);
                  if (found) setColorOverride(found.color);
                }}
                className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-sm cursor-pointer"
              >
                <option value="">Unassigned</option>
                {shiftPeople.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Notes */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1" htmlFor="blk-notes">
              Notes
            </label>
            <textarea
              id="blk-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Location, link, equipment, or reminders..."
              className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Modal Footer Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  dispatch({ type: 'DELETE_BLOCKS', ids: [block.id] });
                  notifyToast('Deleted block');
                }}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
              <button
                type="button"
                onClick={() => {
                  dispatch({ type: 'DUPLICATE_BLOCK', id: block.id });
                  close();
                }}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" /> Duplicate
              </button>
              <button
                type="button"
                onClick={() => {
                  setDays([1, 2, 3, 4, 5]);
                  setRecurrence('weekdays');
                  notifyToast('Selected all weekdays — click Save Block to apply');
                }}
                className="px-2.5 py-2 text-xs font-medium text-indigo-600 hover:bg-indigo-50 rounded-lg cursor-pointer"
              >
                Copy to Weekdays
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={close}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 rounded-lg cursor-pointer"
              >
                Save Block
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
