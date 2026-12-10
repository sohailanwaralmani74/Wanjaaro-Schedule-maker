import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  FolderOpen,
  GripVertical,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useScheduleStore } from '../store/ScheduleContext';
import { DayIndex, ScheduleBlock, TaskLibraryItem } from '../types/schedule';
import { parseQuickAddWithError } from '../utils/quickAddParser';
import { validateImportedScheduleJson } from '../utils/storage';
import {
  clampMinutes,
  computeCategoryBalance,
  DAY_NAMES_SHORT,
  formatDuration,
  getOrderedDays,
  snapMinutes,
} from '../utils/time';

interface DragGhost {
  task: TaskLibraryItem;
  x: number;
  y: number;
}

export const LeftPanel: React.FC = () => {
  const { state, activeSchedule, dispatch, notifyToast } = useScheduleStore();
  const { categories, taskLibrary, settings, blocks } = activeSchedule;

  const [quickText, setQuickText] = useState('');
  const [showAddCat, setShowAddCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState('#0EA5E9');

  const [showAddTask, setShowAddTask] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDuration, setNewTaskDuration] = useState(60);
  const [newTaskCatId, setNewTaskCatId] = useState(categories[0]?.id || '');

  const [schedulesOpen, setSchedulesOpen] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [dragGhost, setDragGhost] = useState<DragGhost | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const orderedDays = useMemo(
    () => getOrderedDays(settings.weekStartsOn, settings.visibleDays),
    [settings.weekStartsOn, settings.visibleDays]
  );

  const balance = useMemo(
    () => computeCategoryBalance(blocks, categories, orderedDays),
    [blocks, categories, orderedDays]
  );

  const quickAddResult = useMemo(() => {
    if (!quickText.trim()) return { parsed: null, error: null };
    return parseQuickAddWithError(quickText, categories, orderedDays[0], settings.timeFormat);
  }, [quickText, categories, orderedDays, settings.timeFormat]);
  const parsedPreview = quickAddResult.parsed;

  const handleQuickAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsedPreview) return;
    const cat = categories.find((c) => c.id === parsedPreview.categoryId) || categories[0];
    const block: ScheduleBlock = {
      id: `qa-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: parsedPreview.title,
      days: parsedPreview.days,
      startMinutes: parsedPreview.startMinutes,
      endMinutes: parsedPreview.endMinutes,
      categoryId: cat.id,
      icon: cat.icon,
      recurrence: parsedPreview.recurrence,
    };
    dispatch({ type: 'ADD_BLOCK', block, select: true });
    notifyToast(`Added ${parsedPreview.summary}`);
    setQuickText('');
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    dispatch({
      type: 'ADD_CATEGORY',
      category: {
        id: `cat-${Date.now()}`,
        name: newCatName.trim(),
        color: newCatColor,
        icon: '📌',
      },
    });
    setNewCatName('');
    setShowAddCat(false);
  };

  const handleAddTaskItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    const catId = categories.some((c) => c.id === newTaskCatId) ? newTaskCatId : categories[0].id;
    const cat = categories.find((c) => c.id === catId);
    dispatch({
      type: 'ADD_TASK_LIBRARY_ITEM',
      item: {
        id: `lib-${Date.now()}`,
        title: newTaskTitle.trim(),
        durationMinutes: Math.max(15, newTaskDuration),
        categoryId: catId,
        icon: cat?.icon || '📌',
      },
    });
    setNewTaskTitle('');
    setShowAddTask(false);
  };

  const quickDropTask = (task: TaskLibraryItem, day?: DayIndex, startMinutes?: number) => {
    const targetDay = day ?? orderedDays[0];
    const start = startMinutes ?? settings.startHour * 60 + 60;
    const end = Math.min(2160, start + task.durationMinutes);
    const block: ScheduleBlock = {
      id: `libb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: task.title,
      days: [targetDay],
      startMinutes: start,
      endMinutes: end,
      categoryId: categories.some((c) => c.id === task.categoryId) ? task.categoryId : categories[0].id,
      icon: task.icon,
      notes: task.notes,
      recurrence: 'none',
    };
    dispatch({ type: 'ADD_BLOCK', block, select: true });
    notifyToast(`Added "${task.title}" on ${DAY_NAMES_SHORT[targetDay]}`);
  };

  // Pointer drag from Task Library onto any day column
  const handleLibraryPointerDown = (e: React.PointerEvent<HTMLDivElement>, task: TaskLibraryItem) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if ((e.target as HTMLElement).closest('button')) return;

    const startX = e.clientX;
    const startY = e.clientY;
    let dragging = false;

    const onMove = (ev: PointerEvent) => {
      if (!dragging && Math.hypot(ev.clientX - startX, ev.clientY - startY) > 6) {
        dragging = true;
      }
      if (dragging) {
        setDragGhost({ task, x: ev.clientX, y: ev.clientY });
      }
    };

    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setDragGhost(null);
      if (!dragging) return;

      const elements = document.elementsFromPoint(ev.clientX, ev.clientY);
      const colEl = elements.find((el) => el.hasAttribute('data-day-col')) as HTMLElement | undefined;
      if (colEl) {
        const day = Number(colEl.getAttribute('data-day-col')) as DayIndex;
        const rect = colEl.getBoundingClientRect();
        const relY = ev.clientY - rect.top;
        const rawMins = settings.startHour * 60 + relY / settings.zoom;
        const snapped = clampMinutes(
          snapMinutes(rawMins, settings.snapMinutes),
          settings.startHour * 60,
          settings.endHour * 60 - 15
        );
        quickDropTask(task, day, snapped);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const doc = validateImportedScheduleJson(text);
      if (doc) {
        dispatch({ type: 'IMPORT_SCHEDULE', doc });
      } else {
        notifyToast('Invalid schedule JSON file');
      }
    } catch {
      notifyToast('Could not read JSON file');
    }
    e.target.value = '';
  };

  return (
    <div className="flex flex-col gap-5 text-sm">
      {/* 1. Quick Add by Typing */}
      <div>
        <label htmlFor="quick-add-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
          Quick Add by Typing
        </label>
        <form onSubmit={handleQuickAddSubmit} className="flex gap-1.5">
          <input
            id="quick-add-input"
            type="text"
            value={quickText}
            onChange={(e) => setQuickText(e.target.value)}
            placeholder="Math Mon Wed 9-10:30"
            className="flex-1 min-w-0 bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          />
          <button
            type="submit"
            disabled={!parsedPreview}
            className="px-3 py-2 bg-indigo-600 text-white text-xs font-semibold rounded-lg hover:bg-indigo-700 disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
          >
            Add
          </button>
        </form>
        {parsedPreview ? (
          <p className="mt-1.5 text-[11px] text-indigo-700 bg-indigo-50 border border-indigo-100 rounded-md px-2 py-1 flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 shrink-0" />
            <span className="truncate">{parsedPreview.summary}</span>
          </p>
        ) : quickAddResult.error ? (
          <p
            data-testid="quick-add-error"
            role="alert"
            className="mt-1.5 text-[11px] text-red-700 bg-red-50 border border-red-200 rounded-md px-2 py-1"
          >
            {quickAddResult.error}
          </p>
        ) : (
          <p className="mt-1 text-[11px] text-slate-500">
            Try: &ldquo;Gym weekdays 6am-7am&rdquo; or &ldquo;Lunch daily 1pm-2pm&rdquo;
          </p>
        )}
      </div>

      {/* 2. Categories & Hours Breakdown */}
      <div className="border-t border-slate-200 pt-4">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-semibold text-slate-700">Categories</h3>
          <button
            type="button"
            onClick={() => setShowAddCat((v) => !v)}
            className="text-xs font-medium text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-0.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> New
          </button>
        </div>

        {showAddCat && (
          <form onSubmit={handleAddCategory} className="mb-2.5 flex items-center gap-1.5">
            <input
              type="color"
              aria-label="New category color"
              value={newCatColor}
              onChange={(e) => setNewCatColor(e.target.value)}
              className="w-7 h-7 rounded cursor-pointer border border-slate-200 p-0.5 bg-white shrink-0"
            />
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Category name"
              className="flex-1 min-w-0 bg-white border border-slate-300 rounded-md px-2 py-1 text-xs"
            />
            <button
              type="submit"
              className="px-2.5 py-1 bg-slate-900 text-white text-xs font-medium rounded-md cursor-pointer"
            >
              Save
            </button>
          </form>
        )}

        <div className="space-y-1.5">
          {categories.map((cat) => {
            const catHours = balance.items.find((i) => i.category.id === cat.id)?.hours || 0;
            return (
              <div
                key={cat.id}
                className="flex items-center justify-between gap-2 py-1 px-1.5 rounded-lg hover:bg-slate-50"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <input
                    type="color"
                    aria-label={`${cat.name} color`}
                    value={cat.color}
                    onChange={(e) =>
                      dispatch({ type: 'UPDATE_CATEGORY', id: cat.id, patch: { color: e.target.value } })
                    }
                    className="w-5 h-5 rounded cursor-pointer border border-slate-200 p-0 bg-transparent shrink-0"
                  />
                  <span className="text-xs font-medium text-slate-800 truncate">
                    {cat.icon} {cat.name}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[11px] text-slate-500 tabular-nums">{catHours}h</span>
                  {categories.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Delete ${cat.name}`}
                      onClick={() => dispatch({ type: 'DELETE_CATEGORY', id: cat.id })}
                      className="p-1 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Task Library (Drag onto grid) */}
      <div className="border-t border-slate-200 pt-4">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-semibold text-slate-700">Task Library (Drag to Grid)</h3>
          <button
            type="button"
            onClick={() => setShowAddTask((v) => !v)}
            className="text-xs font-medium text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-0.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Save Task
          </button>
        </div>

        {showAddTask && (
          <form onSubmit={handleAddTaskItem} className="mb-2.5 space-y-1.5 bg-slate-50 p-2 rounded-lg border border-slate-200">
            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="Task title"
              className="w-full bg-white border border-slate-300 rounded-md px-2 py-1 text-xs"
            />
            <div className="flex gap-1.5">
              <select
                value={newTaskDuration}
                onChange={(e) => setNewTaskDuration(Number(e.target.value))}
                className="bg-white border border-slate-300 rounded-md px-2 py-1 text-xs flex-1"
              >
                <option value={15}>15 min</option>
                <option value={30}>30 min</option>
                <option value={45}>45 min</option>
                <option value={60}>1 hour</option>
                <option value={90}>1.5 hours</option>
                <option value={120}>2 hours</option>
              </select>
              <select
                value={newTaskCatId}
                onChange={(e) => setNewTaskCatId(e.target.value)}
                className="bg-white border border-slate-300 rounded-md px-2 py-1 text-xs flex-1"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="w-full py-1.5 bg-slate-900 text-white text-xs font-medium rounded-md cursor-pointer"
            >
              Add to Library
            </button>
          </form>
        )}

        <div className="space-y-1.5">
          {taskLibrary.map((task) => {
            const cat = categories.find((c) => c.id === task.categoryId) || categories[0];
            return (
              <div
                key={task.id}
                onPointerDown={(e) => handleLibraryPointerDown(e, task)}
                className="flex items-center justify-between gap-2 px-2.5 py-2 bg-white border border-slate-200 rounded-lg hover:border-indigo-300 cursor-grab active:cursor-grabbing select-none touch-none"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <GripVertical className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: cat.color }}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-800 truncate">
                      {task.icon} {task.title}
                    </div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      {formatDuration(task.durationMinutes)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    title="Quick add to schedule"
                    aria-label={`Quick add ${task.title}`}
                    onClick={() => quickDropTask(task)}
                    className="p-1 text-indigo-600 hover:bg-indigo-50 rounded cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${task.title} from library`}
                    onClick={() => dispatch({ type: 'DELETE_TASK_LIBRARY_ITEM', id: task.id })}
                    className="p-1 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. My Schedules Drawer */}
      <div className="border-t border-slate-200 pt-4">
        <button
          type="button"
          onClick={() => setSchedulesOpen((o) => !o)}
          className="w-full flex items-center justify-between text-xs font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <FolderOpen className="w-3.5 h-3.5 text-slate-500" />
            My Schedules ({state.schedules.length})
          </span>
          {schedulesOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>

        {schedulesOpen && (
          <div className="mt-2.5 space-y-2">
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => dispatch({ type: 'CREATE_NEW_SCHEDULE' })}
                className="flex-1 py-1.5 px-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                + New Schedule
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="py-1.5 px-2.5 bg-white border border-slate-300 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" /> Import
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportJson}
                className="hidden"
              />
            </div>

            <div className="space-y-1 max-h-56 overflow-y-auto workspace-scroll">
              {state.schedules.map((sched) => {
                const isActive = sched.id === state.activeId;
                return (
                  <div
                    key={sched.id}
                    className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-xs ${
                      isActive ? 'bg-indigo-50 border-indigo-200' : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {renamingId === sched.id ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          dispatch({ type: 'RENAME_SCHEDULE', id: sched.id, name: renameText });
                          setRenamingId(null);
                        }}
                        className="flex-1 flex gap-1"
                      >
                        <input
                          type="text"
                          aria-label="Rename schedule"
                          value={renameText}
                          onChange={(e) => setRenameText(e.target.value)}
                          autoFocus
                          className="flex-1 min-w-0 bg-white border border-indigo-300 rounded px-1.5 py-0.5 text-xs"
                        />
                        <button type="submit" className="text-indigo-700 px-1 cursor-pointer">
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => dispatch({ type: 'SWITCH_SCHEDULE', id: sched.id })}
                        onDoubleClick={() => {
                          setRenamingId(sched.id);
                          setRenameText(sched.name);
                        }}
                        className="flex-1 text-left min-w-0 cursor-pointer"
                      >
                        <div className="font-semibold text-slate-900 truncate">{sched.name}</div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {sched.blocks.length} blocks
                        </div>
                      </button>
                    )}

                    <button
                      type="button"
                      aria-label={`Delete ${sched.name}`}
                      onClick={() => dispatch({ type: 'DELETE_SCHEDULE', id: sched.id })}
                      className="p-1 text-slate-400 hover:text-red-600 rounded shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Floating Ghost while dragging Task Library item */}
      {dragGhost && (
        <div
          className="fixed z-50 pointer-events-none px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold shadow-lg"
          style={{ left: dragGhost.x + 12, top: dragGhost.y + 12 }}
        >
          {dragGhost.task.icon} {dragGhost.task.title} ({formatDuration(dragGhost.task.durationMinutes)})
        </div>
      )}
    </div>
  );
};
