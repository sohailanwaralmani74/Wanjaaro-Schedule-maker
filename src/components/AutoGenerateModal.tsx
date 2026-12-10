import React, { useState } from 'react';
import { Plus, Sparkles, Trash2, X } from 'lucide-react';
import { useScheduleStore } from '../store/ScheduleContext';
import { AutoGenerateTask, DayIndex } from '../types/schedule';
import { autoGenerateScheduleBlocks } from '../utils/autoGenerate';
import { DAY_NAMES_SHORT } from '../utils/time';

interface AutoGenerateModalProps {
  open: boolean;
  onClose: () => void;
}

const DAYS_LIST: DayIndex[] = [1, 2, 3, 4, 5, 6, 0];

export const AutoGenerateModal: React.FC<AutoGenerateModalProps> = ({ open, onClose }) => {
  const { activeSchedule, dispatch, notifyToast } = useScheduleStore();
  const categories = activeSchedule.categories;

  const [tasks, setTasks] = useState<AutoGenerateTask[]>([
    {
      id: 'ag-1',
      title: 'Deep Focus Session',
      hoursPerWeek: 6,
      sessionMinutes: 90,
      categoryId: categories[0]?.id || '',
      icon: categories[0]?.icon || '🎯',
    },
    {
      id: 'ag-2',
      title: 'Exercise / Walk',
      hoursPerWeek: 3,
      sessionMinutes: 60,
      categoryId: categories[1]?.id || categories[0]?.id || '',
      icon: '🏃',
    },
  ]);

  const [days, setDays] = useState<DayIndex[]>([1, 2, 3, 4, 5]);
  const [startHour, setStartHour] = useState(8);
  const [endHour, setEndHour] = useState(19);
  const [clearExisting, setClearExisting] = useState(false);

  if (!open) return null;

  const toggleDay = (d: DayIndex) => {
    setDays((prev) =>
      prev.includes(d) ? (prev.length > 1 ? prev.filter((x) => x !== d) : prev) : [...prev, d]
    );
  };

  const addTaskRow = () => {
    const cat = categories[0];
    setTasks((prev) => [
      ...prev,
      {
        id: `ag-${Date.now()}`,
        title: 'Study / Project',
        hoursPerWeek: 2,
        sessionMinutes: 60,
        categoryId: cat.id,
        icon: cat.icon,
      },
    ]);
  };

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    const validTasks = tasks.filter((t) => t.title.trim() && t.hoursPerWeek > 0);
    if (validTasks.length === 0) return;

    const { placedBlocks, unplacedMinutes } = autoGenerateScheduleBlocks(
      {
        tasks: validTasks,
        days,
        windowStartMinutes: startHour * 60,
        windowEndMinutes: Math.max(startHour + 1, endHour) * 60,
        clearExisting,
      },
      activeSchedule.blocks
    );

    dispatch({
      type: 'ADD_BLOCKS',
      blocks: placedBlocks,
      replaceExisting: clearExisting,
    });

    if (unplacedMinutes > 0) {
      notifyToast(
        `Placed ${placedBlocks.length} blocks (${Math.round(unplacedMinutes / 60)}h could not fit in window)`
      );
    } else {
      notifyToast(`Generated ${placedBlocks.length} non-overlapping blocks across your week`);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="autogenerate-heading"
    >
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-600" />
            <h2 id="autogenerate-heading" className="text-base font-bold text-slate-900">
              Auto-Generate Schedule
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleGenerate} className="p-5 space-y-4">
          <p className="text-xs text-slate-600">
            Enter your weekly tasks and available hours. Schedule Builder spreads sessions evenly across your chosen days without overlapping existing blocks.
          </p>

          {/* Task Rows */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">Tasks & Weekly Hours</span>
              <button
                type="button"
                onClick={addTaskRow}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Task
              </button>
            </div>

            {tasks.map((t, idx) => (
              <div key={t.id} className="grid grid-cols-12 gap-2 items-center bg-slate-50 p-2 rounded-lg border border-slate-200">
                <input
                  type="text"
                  aria-label="Task name"
                  value={t.title}
                  onChange={(e) =>
                    setTasks((prev) => prev.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)))
                  }
                  placeholder="Task name"
                  className="col-span-5 bg-white border border-slate-300 rounded-md px-2 py-1.5 text-xs"
                />
                <div className="col-span-2 flex items-center gap-1">
                  <input
                    type="number"
                    min={0.5}
                    max={40}
                    step={0.5}
                    aria-label="Hours per week"
                    value={t.hoursPerWeek}
                    onChange={(e) =>
                      setTasks((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, hoursPerWeek: Number(e.target.value) } : x))
                      )
                    }
                    className="w-full bg-white border border-slate-300 rounded-md px-1.5 py-1.5 text-xs tabular-nums"
                  />
                  <span className="text-[11px] text-slate-500">h</span>
                </div>
                <select
                  aria-label="Session length"
                  value={t.sessionMinutes}
                  onChange={(e) =>
                    setTasks((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, sessionMinutes: Number(e.target.value) } : x))
                    )
                  }
                  className="col-span-2 bg-white border border-slate-300 rounded-md px-1.5 py-1.5 text-xs cursor-pointer"
                >
                  <option value={30}>30m</option>
                  <option value={45}>45m</option>
                  <option value={60}>60m</option>
                  <option value={90}>90m</option>
                  <option value={120}>2h</option>
                </select>
                <select
                  aria-label="Category"
                  value={t.categoryId}
                  onChange={(e) =>
                    setTasks((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, categoryId: e.target.value } : x))
                    )
                  }
                  className="col-span-2 bg-white border border-slate-300 rounded-md px-1.5 py-1.5 text-xs cursor-pointer"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  aria-label="Remove task"
                  disabled={tasks.length <= 1}
                  onClick={() => setTasks((prev) => prev.filter((_, i) => i !== idx))}
                  className="col-span-1 p-1 text-slate-400 hover:text-red-600 disabled:opacity-30 cursor-pointer flex justify-center"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Available Days */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-1.5">Available Days</span>
            <div className="grid grid-cols-7 gap-1">
              {DAYS_LIST.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => toggleDay(d)}
                  className={`py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                    days.includes(d)
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {DAY_NAMES_SHORT[d]}
                </button>
              ))}
            </div>
          </div>

          {/* Available Time Window */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1" htmlFor="ag-start">
                Earliest Hour
              </label>
              <select
                id="ag-start"
                value={startHour}
                onChange={(e) => setStartHour(Number(e.target.value))}
                className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs tabular-nums"
              >
                {Array.from({ length: 20 }, (_, i) => (
                  <option key={i} value={i}>
                    {i.toString().padStart(2, '0')}:00
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1" htmlFor="ag-end">
                Latest Hour
              </label>
              <select
                id="ag-end"
                value={endHour}
                onChange={(e) => setEndHour(Number(e.target.value))}
                className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs tabular-nums"
              >
                {Array.from({ length: 23 }, (_, i) => i + 2)
                  .filter((h) => h > startHour)
                  .map((h) => (
                    <option key={h} value={h}>
                      {h.toString().padStart(2, '0')}:00
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={clearExisting}
              onChange={(e) => setClearExisting(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600"
            />
            Replace existing blocks before generating
          </label>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 rounded-lg cursor-pointer"
            >
              Generate Blocks
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
