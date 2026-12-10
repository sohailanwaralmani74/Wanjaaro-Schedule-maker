import React, { useMemo, useState } from 'react';
import { BookOpen, Calendar, ChevronDown, ChevronUp, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useScheduleStore } from '../store/ScheduleContext';
import { DayIndex } from '../types/schedule';
import { generateSpacedStudyBlocks, STUDY_COLORS } from '../utils/studyScheduler';
import { addDaysIso, DAY_NAMES_SHORT, getTodayIso, parseIsoDate } from '../utils/time';

const ALL_DAYS: DayIndex[] = [1, 2, 3, 4, 5, 6, 0];

export const StudyModePanel: React.FC = () => {
  const { activeSchedule, dispatch } = useScheduleStore();
  const studyConfig = activeSchedule.studyConfig!;
  const { blocks, categories } = activeSchedule;

  const [collapsed, setCollapsed] = useState(false);
  const [replaceStudyBlocks, setReplaceStudyBlocks] = useState(true);

  const [newSubjectName, setNewSubjectName] = useState('');
  const [newExamDate, setNewExamDate] = useState(() => addDaysIso(getTodayIso(), 14));
  const [newWeeklyHours, setNewWeeklyHours] = useState(4);

  const todayIso = getTodayIso();

  const generatedPreview = useMemo(() => {
    const todayD = parseIsoDate(todayIso);
    return studyConfig.subjects.map((subj) => {
      const examD = parseIsoDate(subj.examDate);
      const daysLeft = Math.max(0, Math.round((examD.getTime() - todayD.getTime()) / (1000 * 60 * 60 * 24)));
      const plannedCount = blocks.filter((b) => b.studySubjectId === subj.id).length;
      return { subj, daysLeft, plannedCount };
    });
  }, [studyConfig.subjects, blocks, todayIso]);

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newSubjectName.trim();
    if (!name || !newExamDate) return;
    const color = STUDY_COLORS[studyConfig.subjects.length % STUDY_COLORS.length];
    dispatch({
      type: 'ADD_STUDY_SUBJECT',
      subject: {
        id: `subj-${Date.now()}`,
        name,
        color,
        examDate: newExamDate,
        weeklyHours: Math.max(1, newWeeklyHours),
        sessionMinutes: 60,
        difficulty: 'normal',
      },
    });
    setNewSubjectName('');
  };

  const handleGenerate = () => {
    const { nextBlocks, createdCount } = generateSpacedStudyBlocks({
      config: studyConfig,
      existingBlocks: blocks,
      replaceStudyBlocks,
      defaultCategoryId: categories[0]?.id || 'cat-core',
    });
    dispatch({
      type: 'APPLY_STUDY_SCHEDULE',
      blocks: nextBlocks,
      message: `Generated ${createdCount} spaced revision blocks scaling up toward exams`,
    });
  };

  const toggleStudyDay = (d: DayIndex) => {
    const exists = studyConfig.studyDays.includes(d);
    if (exists && studyConfig.studyDays.length <= 1) return;
    const next = exists ? studyConfig.studyDays.filter((x) => x !== d) : [...studyConfig.studyDays, d];
    dispatch({ type: 'UPDATE_STUDY_CONFIG', patch: { studyDays: next } });
  };

  return (
    <section
      aria-label="Study Mode subjects and spaced exam revision generator"
      className="no-print bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden"
    >
      <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <BookOpen className="w-4 h-4 text-indigo-600 shrink-0" aria-hidden="true" />
          <h3 className="text-xs sm:text-sm font-bold text-slate-900">
            Study Mode · Spaced Exam Revision
          </h3>
          <span className="text-xs text-slate-500 tabular-nums">
            {studyConfig.subjects.length} {studyConfig.subjects.length === 1 ? 'subject' : 'subjects'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => dispatch({ type: 'UPDATE_SETTINGS', patch: { viewMode: 'month' } })}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-slate-300 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5" />
            Month View
          </button>
          <button
            type="button"
            onClick={handleGenerate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 text-white text-xs font-semibold rounded-lg hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Generate Spaced Revision
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Expand Study Mode panel' : 'Collapse Study Mode panel'}
            className="p-1.5 text-slate-600 hover:bg-slate-200/70 rounded-lg cursor-pointer"
          >
            {collapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="p-4 grid grid-cols-1 xl:grid-cols-3 gap-5">
          {/* Subjects List */}
          <div className="xl:col-span-2 space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-800">Subjects, Exam Dates &amp; Weekly Hours</h4>
              <span className="text-[11px] text-slate-500">
                Frequency ramps from 0.75x early to 1.75x in exam week
              </span>
            </div>

            <div className="space-y-2 max-h-52 overflow-y-auto workspace-scroll pr-1">
              {generatedPreview.map(({ subj, daysLeft, plannedCount }) => (
                <div
                  key={subj.id}
                  className="grid grid-cols-12 gap-2 items-center p-2 rounded-lg border border-slate-200 bg-slate-50/60"
                >
                  <div className="col-span-4 flex items-center gap-1.5 min-w-0">
                    <input
                      type="color"
                      aria-label={`${subj.name} color`}
                      value={subj.color}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE_STUDY_SUBJECT',
                          id: subj.id,
                          patch: { color: e.target.value },
                        })
                      }
                      className="w-5 h-5 rounded border border-slate-300 p-0 cursor-pointer bg-white shrink-0"
                    />
                    <input
                      type="text"
                      aria-label="Subject name"
                      value={subj.name}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE_STUDY_SUBJECT',
                          id: subj.id,
                          patch: { name: e.target.value },
                        })
                      }
                      className="flex-1 min-w-0 bg-white border border-slate-300 rounded px-2 py-1 text-xs font-medium"
                    />
                  </div>

                  <div className="col-span-3">
                    <input
                      type="date"
                      aria-label={`Exam date for ${subj.name}`}
                      value={subj.examDate}
                      min={todayIso}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE_STUDY_SUBJECT',
                          id: subj.id,
                          patch: { examDate: e.target.value },
                        })
                      }
                      className="w-full bg-white border border-slate-300 rounded px-1.5 py-1 text-xs tabular-nums"
                    />
                  </div>

                  <div className="col-span-2 flex items-center gap-1">
                    <input
                      type="number"
                      min={0.5}
                      max={30}
                      step={0.5}
                      aria-label={`Weekly hours for ${subj.name}`}
                      value={subj.weeklyHours}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE_STUDY_SUBJECT',
                          id: subj.id,
                          patch: { weeklyHours: Number(e.target.value) },
                        })
                      }
                      className="w-full bg-white border border-slate-300 rounded px-1.5 py-1 text-xs tabular-nums"
                    />
                    <span className="text-[11px] text-slate-500">h/w</span>
                  </div>

                  <div className="col-span-2 text-[11px] text-slate-600 tabular-nums truncate">
                    {daysLeft}d left · {plannedCount} sess
                  </div>

                  <div className="col-span-1 flex justify-end">
                    <button
                      type="button"
                      aria-label={`Delete ${subj.name}`}
                      onClick={() => dispatch({ type: 'DELETE_STUDY_SUBJECT', id: subj.id })}
                      className="p-1 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddSubject} className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
              <input
                type="text"
                value={newSubjectName}
                onChange={(e) => setNewSubjectName(e.target.value)}
                placeholder="Add subject (e.g. Biology)"
                aria-label="New subject name"
                className="flex-1 min-w-[140px] bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
              />
              <input
                type="date"
                value={newExamDate}
                min={todayIso}
                onChange={(e) => setNewExamDate(e.target.value)}
                aria-label="Exam date"
                className="bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs tabular-nums"
              />
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={1}
                  max={25}
                  step={0.5}
                  value={newWeeklyHours}
                  onChange={(e) => setNewWeeklyHours(Number(e.target.value))}
                  aria-label="Weekly hours"
                  className="w-14 bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs tabular-nums"
                />
                <span className="text-[11px] text-slate-500">h/wk</span>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </form>
          </div>

          {/* Study Window Preferences */}
          <div className="space-y-3 border-t xl:border-t-0 xl:border-l border-slate-200 pt-3 xl:pt-0 xl:pl-4">
            <h4 className="text-xs font-bold text-slate-800">Revision Window</h4>
            <div>
              <span className="block text-[11px] font-medium text-slate-600 mb-1">Preferred Study Days</span>
              <div className="grid grid-cols-7 gap-1">
                {ALL_DAYS.map((d) => {
                  const active = studyConfig.studyDays.includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleStudyDay(d)}
                      className={`py-1 text-[10px] font-semibold rounded border cursor-pointer ${
                        active
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {DAY_NAMES_SHORT[d].slice(0, 2)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1" htmlFor="study-win-start">
                  From
                </label>
                <select
                  id="study-win-start"
                  value={Math.floor(studyConfig.windowStartMinutes / 60)}
                  onChange={(e) =>
                    dispatch({
                      type: 'UPDATE_STUDY_CONFIG',
                      patch: { windowStartMinutes: Number(e.target.value) * 60 },
                    })
                  }
                  className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs tabular-nums"
                >
                  {Array.from({ length: 20 }, (_, i) => (
                    <option key={i} value={i}>
                      {i.toString().padStart(2, '0')}:00
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1" htmlFor="study-win-end">
                  Until
                </label>
                <select
                  id="study-win-end"
                  value={Math.floor(studyConfig.windowEndMinutes / 60)}
                  onChange={(e) =>
                    dispatch({
                      type: 'UPDATE_STUDY_CONFIG',
                      patch: { windowEndMinutes: Number(e.target.value) * 60 },
                    })
                  }
                  className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs tabular-nums"
                >
                  {Array.from({ length: 23 }, (_, i) => i + 2)
                    .filter((h) => h * 60 > studyConfig.windowStartMinutes)
                    .map((h) => (
                      <option key={h} value={h}>
                        {h.toString().padStart(2, '0')}:00
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={replaceStudyBlocks}
                onChange={(e) => setReplaceStudyBlocks(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              Replace previous study blocks on generate
            </label>
          </div>
        </div>
      )}
    </section>
  );
};
