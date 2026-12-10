import React from 'react';
import { CORNER_OPTIONS, FONT_OPTIONS, PAPER_SPECS, SCHEDULE_THEMES } from '../constants/themes';
import { useScheduleStore } from '../store/ScheduleContext';
import {
  BorderStyle,
  DayIndex,
  FontChoice,
  GridLineStyle,
  PaperOrientation,
  PaperSize,
} from '../types/schedule';
import { DAY_NAMES_SHORT } from '../utils/time';

const ALL_DAYS_MON_FIRST: DayIndex[] = [1, 2, 3, 4, 5, 6, 0];

export const RightPanel: React.FC = () => {
  const { activeSchedule, dispatch } = useScheduleStore();
  const { settings } = activeSchedule;

  const update = (patch: Partial<typeof settings>) => {
    dispatch({ type: 'UPDATE_SETTINGS', patch });
  };

  const toggleDay = (d: DayIndex) => {
    const exists = settings.visibleDays.includes(d);
    if (exists && settings.visibleDays.length <= 1) return;
    const next = exists
      ? settings.visibleDays.filter((x) => x !== d)
      : [...settings.visibleDays, d];
    update({ visibleDays: next });
  };

  return (
    <div className="flex flex-col gap-5 text-sm">
      {/* 1. Schedule Header & Notes */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-semibold text-slate-700">Schedule Details</h3>
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1" htmlFor="sched-title-input">
            Title
          </label>
          <input
            id="sched-title-input"
            type="text"
            value={settings.title}
            onChange={(e) => update({ title: e.target.value })}
            placeholder="Weekly Schedule"
            className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1" htmlFor="sched-owner-input">
              Name (optional)
            </label>
            <input
              id="sched-owner-input"
              type="text"
              value={settings.ownerName}
              onChange={(e) => update({ ownerName: e.target.value })}
              placeholder="Alex Morgan"
              className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1" htmlFor="sched-subtitle-input">
              Subtitle
            </label>
            <input
              id="sched-subtitle-input"
              type="text"
              value={settings.subtitle}
              onChange={(e) => update({ subtitle: e.target.value })}
              placeholder="Fall Term"
              className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1" htmlFor="sched-footer-input">
            Footer Notes
          </label>
          <input
            id="sched-footer-input"
            type="text"
            value={settings.footerNotes}
            onChange={(e) => update({ footerNotes: e.target.value })}
            placeholder="Created with Schedule Builder"
            className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      {/* 2. 12 Themes */}
      <div className="border-t border-slate-200 pt-4">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-semibold text-slate-700">Theme (12)</h3>
          <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.inkSavingMode}
              onChange={(e) => update({ inkSavingMode: e.target.checked })}
              className="rounded border-slate-300 text-indigo-600"
            />
            Ink-saving print
          </label>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {SCHEDULE_THEMES.map((t) => {
            const active = settings.themeId === t.id && !settings.inkSavingMode;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => update({ themeId: t.id, inkSavingMode: false })}
                className={`flex items-center gap-2 px-2 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-950'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center -space-x-1 shrink-0">
                  {t.swatchColors.map((col, idx) => (
                    <span
                      key={idx}
                      className="w-3 h-3 rounded-full border border-slate-300"
                      style={{ backgroundColor: col }}
                    />
                  ))}
                </span>
                <span className="text-[11px] font-medium truncate">{t.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Typography & Block Styling */}
      <div className="border-t border-slate-200 pt-4 space-y-3">
        <h3 className="text-xs font-semibold text-slate-700">Style & Typography</h3>

        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1" htmlFor="font-select">
            Font Family
          </label>
          <select
            id="font-select"
            value={settings.fontChoice}
            onChange={(e) => update({ fontChoice: e.target.value as FontChoice })}
            className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 cursor-pointer"
          >
            {FONT_OPTIONS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <span className="block text-[11px] font-medium text-slate-600 mb-1">Block Corners</span>
          <div className="grid grid-cols-4 gap-1">
            {CORNER_OPTIONS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => update({ cornerStyle: c.id })}
                className={`py-1.5 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                  settings.cornerStyle === c.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1" htmlFor="border-style-select">
              Block Border
            </label>
            <select
              id="border-style-select"
              value={settings.borderStyle}
              onChange={(e) => update({ borderStyle: e.target.value as BorderStyle })}
              className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs cursor-pointer"
            >
              <option value="none">None</option>
              <option value="hairline">Subtle Hairline</option>
              <option value="solid">Crisp Solid</option>
              <option value="accent-left">Tinted + Strip</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1" htmlFor="grid-style-select">
              Grid Lines
            </label>
            <select
              id="grid-style-select"
              value={settings.gridLineStyle}
              onChange={(e) => update({ gridLineStyle: e.target.value as GridLineStyle })}
              className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs cursor-pointer"
            >
              <option value="solid">Solid</option>
              <option value="dashed">Dashed</option>
              <option value="dotted">Dotted</option>
              <option value="none">Clean (None)</option>
            </select>
          </div>
        </div>
      </div>

      {/* 4. Days & Time Range */}
      <div className="border-t border-slate-200 pt-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-700">Days & Time</h3>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => update({ visibleDays: [1, 2, 3, 4, 5] })}
              className="text-[11px] px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium cursor-pointer"
            >
              5-day
            </button>
            <button
              type="button"
              onClick={() => update({ visibleDays: [1, 2, 3, 4, 5, 6, 0] })}
              className="text-[11px] px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium cursor-pointer"
            >
              7-day
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1">
          {ALL_DAYS_MON_FIRST.map((d) => {
            const active = settings.visibleDays.includes(d);
            return (
              <button
                key={d}
                type="button"
                onClick={() => toggleDay(d)}
                className={`py-1.5 text-[11px] font-semibold rounded-md border transition-colors cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {DAY_NAMES_SHORT[d].slice(0, 2)}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1" htmlFor="start-hour-select">
              Start Hour
            </label>
            <select
              id="start-hour-select"
              value={settings.startHour}
              onChange={(e) => update({ startHour: Number(e.target.value) })}
              className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs tabular-nums cursor-pointer"
            >
              {Array.from({ length: 22 }, (_, i) => (
                <option key={i} value={i}>
                  {i.toString().padStart(2, '0')}:00
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1" htmlFor="end-hour-select">
              End Hour
            </label>
            <select
              id="end-hour-select"
              value={settings.endHour}
              onChange={(e) => update({ endHour: Number(e.target.value) })}
              className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs tabular-nums cursor-pointer"
            >
              {Array.from({ length: 23 }, (_, i) => i + 2)
                .filter((h) => h > settings.startHour)
                .map((h) => (
                  <option key={h} value={h}>
                    {h.toString().padStart(2, '0')}:00
                  </option>
                ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <span className="block text-[11px] font-medium text-slate-600 mb-1">Week Starts</span>
            <div className="flex bg-slate-100 p-0.5 rounded-lg">
              {([
                { val: 1, label: 'Mon' },
                { val: 0, label: 'Sun' },
              ] as const).map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => update({ weekStartsOn: opt.val })}
                  className={`flex-1 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                    settings.weekStartsOn === opt.val ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="block text-[11px] font-medium text-slate-600 mb-1">Clock</span>
            <div className="flex bg-slate-100 p-0.5 rounded-lg">
              {(['12h', '24h'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => update({ timeFormat: fmt })}
                  className={`flex-1 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                    settings.timeFormat === fmt ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={settings.showLegend}
            onChange={(e) => update({ showLegend: e.target.checked })}
            className="rounded border-slate-300 text-indigo-600"
          />
          Show category legend at bottom
        </label>
      </div>

      {/* 5. Paper & Export Size */}
      <div className="border-t border-slate-200 pt-4 space-y-2.5">
        <h3 className="text-xs font-semibold text-slate-700">Paper & Export Format</h3>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1" htmlFor="paper-size-select">
              Size
            </label>
            <select
              id="paper-size-select"
              value={settings.paperSize}
              onChange={(e) => {
                const next = e.target.value as PaperSize;
                update({
                  paperSize: next,
                  paperOrientation: next === 'phone' ? 'portrait' : settings.paperOrientation,
                });
              }}
              className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs cursor-pointer"
            >
              {(Object.keys(PAPER_SPECS) as PaperSize[]).map((p) => (
                <option key={p} value={p}>
                  {PAPER_SPECS[p].label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1" htmlFor="orientation-select">
              Orientation
            </label>
            <select
              id="orientation-select"
              disabled={settings.paperSize === 'phone'}
              value={settings.paperSize === 'phone' ? 'portrait' : settings.paperOrientation}
              onChange={(e) => update({ paperOrientation: e.target.value as PaperOrientation })}
              className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs disabled:opacity-50 cursor-pointer"
            >
              <option value="landscape">Landscape</option>
              <option value="portrait">Portrait</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );
};
