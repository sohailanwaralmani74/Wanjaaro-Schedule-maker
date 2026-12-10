import React from 'react';
import { ArrowRight, X } from 'lucide-react';
import { useScheduleStore } from '../store/ScheduleContext';

const TOUR_STEPS = [
  {
    title: '1. Pick a template',
    body: 'Start with Blank, Weekly, Student Class, Work Shifts, Meal Plan, or 6 other ready-made templates in the top strip.',
    targetId: 'tour-templates',
  },
  {
    title: '2. Drag or edit blocks',
    body: 'Click and drag on the grid to create a block, drag edges to resize, or click any block to customize details.',
    targetId: 'schedule-export-sheet',
  },
  {
    title: '3. Choose a theme & style',
    body: 'Switch between 12 themes, 6 fonts, custom category colors, and A4, Letter, or Phone Wallpaper layouts in the right panel.',
    targetId: 'tour-style-panel',
  },
  {
    title: '4. Export or share',
    body: 'Download crisp vector PDFs, 2x PNG images, recurring ICS calendars, or copy a link to share your schedule instantly.',
    targetId: 'tour-export-bar',
  },
];

export const GuidedTour: React.FC = () => {
  const { state, dispatch, finishTour } = useScheduleStore();
  if (!state.tourActive) return null;

  const stepIdx = Math.min(state.tourStep, TOUR_STEPS.length - 1);
  const current = TOUR_STEPS[stepIdx];
  const isLast = stepIdx === TOUR_STEPS.length - 1;

  const scrollToTarget = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const handleNext = () => {
    if (isLast) {
      finishTour();
    } else {
      const nextStep = stepIdx + 1;
      dispatch({ type: 'SET_TOUR', active: true, step: nextStep });
      scrollToTarget(TOUR_STEPS[nextStep].targetId);
    }
  };

  const handlePrev = () => {
    if (stepIdx > 0) {
      const prevStep = stepIdx - 1;
      dispatch({ type: 'SET_TOUR', active: true, step: prevStep });
      scrollToTarget(TOUR_STEPS[prevStep].targetId);
    }
  };

  return (
    <aside
      aria-label="Quick start tour"
      className="no-print fixed bottom-20 lg:bottom-5 right-4 z-40 w-[320px] max-w-[calc(100vw-2rem)] bg-slate-900 text-white rounded-2xl shadow-xl border border-slate-700 p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-semibold text-indigo-300 tabular-nums">
          Quick Tour · Step {stepIdx + 1} of {TOUR_STEPS.length}
        </span>
        <button
          type="button"
          onClick={finishTour}
          aria-label="Skip tour"
          className="text-slate-400 hover:text-white p-0.5 rounded cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <h3 className="text-sm font-bold mt-1.5">{current.title}</h3>
      <p className="text-xs text-slate-300 mt-1 leading-relaxed">{current.body}</p>

      <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-800">
        <button
          type="button"
          onClick={finishTour}
          className="text-xs text-slate-400 hover:text-white font-medium cursor-pointer"
        >
          Skip tour
        </button>

        <div className="flex items-center gap-2">
          {stepIdx > 0 && (
            <button
              type="button"
              onClick={handlePrev}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white rounded-lg cursor-pointer"
            >
              Back
            </button>
          )}
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-indigo-500 hover:bg-indigo-400 text-white rounded-lg cursor-pointer"
          >
            {isLast ? 'Finish' : 'Next'}
            {!isLast && <ArrowRight className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </aside>
  );
};
