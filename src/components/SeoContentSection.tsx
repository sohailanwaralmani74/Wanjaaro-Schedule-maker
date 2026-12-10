import React, { useState } from 'react';
import { CalendarCheck, ChevronDown, ChevronUp, Clock, Globe, Users } from 'lucide-react';
import { AdSlot } from './AdSlot';

const FAQ_ITEMS = [
  {
    q: 'Is Wanjaaro Schedule Builder really free with no signup?',
    a: 'Yes. You can create, style, print, and export unlimited weekly or monthly timetables at no cost without accounts, logins, or paywalls. Every change auto-saves on your own device.',
  },
  {
    q: 'Can I plan team shifts and staff coverage here?',
    a: 'Yes. Turn on Shift Mode in the canvas toolbar to add team members, define required staffing per time slot, auto-generate fair rotations, flag uncovered shifts, and monitor weekly hours per worker.',
  },
  {
    q: 'How do I sync my timetable with Google Calendar or Apple Calendar?',
    a: 'Click the ICS export button below the planner to download a standard .ics calendar file complete with recurring weekly rules that import straight into Google Calendar, Apple Calendar, and Outlook.',
  },
  {
    q: 'Does it work directly in my browser on phones and tablets?',
    a: 'Yes. Everything runs directly in desktop and mobile browsers with zero software downloads. Unified mouse and touch pointer events let you drag, resize, and edit blocks smoothly on any screen.',
  },
  {
    q: 'How does Quick Add typing work?',
    a: 'Type natural phrases like "Math Mon Wed 9-10:30" or "Gym weekdays 6am-7am" into the Quick Add box. Your title, days, and time range are parsed locally in real time without external servers.',
  },
  {
    q: 'Where is my timetable data stored?',
    a: 'All schedules stay locally in your browser IndexedDB storage on your device. Nothing is uploaded unless you explicitly generate and share a compressed URL link.',
  },
];

export const SeoContentSection: React.FC = () => {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <section
      aria-label="Schedule Builder guide and frequently asked questions"
      className="no-print max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-12"
    >
      {/* How to Use + Practical Tips */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <article className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            How to Map Out Your Week Visually
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Whether you are organizing university classes, coordinating staff shift rosters, blocking study revision, or
            aligning household chores, you can build a printable plan directly in your browser in four quick steps:
          </p>
          <ol className="space-y-2 text-sm text-slate-700 list-decimal list-inside leading-relaxed">
            <li>
              <strong>Start with a preset or blank canvas:</strong> Pick one of the 11 ready-made templates above to
              populate realistic categories and sample time blocks.
            </li>
            <li>
              <strong>Place and adjust blocks fast:</strong> Drag across any column to create an event, click any block
              to edit details, type phrases like <em>&ldquo;Study Tue Thu 7pm-9pm&rdquo;</em> in Quick Add, or drop
              reusable tasks from your library.
            </li>
            <li>
              <strong>Match your style and paper format:</strong> Switch between 12 readable themes, 6 fonts, custom
              category colors, and A4, US Letter, or Phone Wallpaper dimensions.
            </li>
            <li>
              <strong>Print or sync anywhere:</strong> Export vector PDF sheets, crisp 2x PNG images, CSV spreadsheets,
              or recurring <code>.ics</code> calendar feeds with zero sign-up friction.
            </li>
          </ol>
        </article>

        <article className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Tips for a Realistic Routine</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Effective time-blocking protects your energy rather than packing every minute. Apply these practical habits
            as you arrange your days:
          </p>
          <ul className="space-y-2 text-sm text-slate-700 list-disc list-inside leading-relaxed">
            <li>
              <strong>Protect breathing room:</strong> Toggle the <em>Free Time</em> overlay to keep 30–60 minute buffers
              between deep work, meetings, and errands.
            </li>
            <li>
              <strong>Balance categories at a glance:</strong> Color-code work, study, wellness, and rest so the category
              balance bar reveals immediately if one commitment is crowding out the rest.
            </li>
            <li>
              <strong>Lock in recurring anchors first:</strong> Set weekdays, meals, workouts, or standing shifts as
              recurring blocks before filling open slots with flexible tasks.
            </li>
            <li>
              <strong>Preview Week, Day, Month, and List views:</strong> Switch seamlessly between hourly time grids,
              month-wide copy-week planning, and clean agenda lists without losing edits.
            </li>
          </ul>
        </article>
      </div>

      {/* Content Mid Ad (728x90 desktop, 468x60 tablet, 320x50 mobile) */}
      <AdSlot slotName="Content Mid Leaderboard" variant="leaderboard" />

      {/* Intent-Aligned Use Cases */}
      <div className="space-y-4">
        <div className="space-y-1.5">
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            Built for Individual Routines, Teams, and Calendar Planning
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed max-w-3xl">
            Every workflow stays right inside your browser—no downloads, subscriptions, or logins required.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <article className="bg-white border border-slate-200 rounded-xl p-5 space-y-2 shadow-xs">
            <Users className="w-5 h-5 text-indigo-600" aria-hidden="true" />
            <h3 className="text-sm font-bold text-slate-900">Team Shifts &amp; Coverage</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Assign employees to morning, afternoon, or overnight shifts, balance weekly hours across staff, and flag
              uncovered coverage slots automatically before publishing your roster.
            </p>
          </article>

          <article className="bg-white border border-slate-200 rounded-xl p-5 space-y-2 shadow-xs">
            <CalendarCheck className="w-5 h-5 text-indigo-600" aria-hidden="true" />
            <h3 className="text-sm font-bold text-slate-900">Month Grids &amp; Calendar Sync</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Plan across an entire month by dragging week rows to duplicate recurring routines, track upcoming exam dates
              with spaced study blocks, and export standard <code>.ics</code> files for Google or Apple Calendar.
            </p>
          </article>

          <article className="bg-white border border-slate-200 rounded-xl p-5 space-y-2 shadow-xs">
            <div className="flex items-center gap-2">
              <Globe className="w-5 h-5 text-indigo-600" aria-hidden="true" />
              <Clock className="w-4 h-4 text-slate-400" aria-hidden="true" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">Instant Browser Access at Zero Cost</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Create unlimited 5-day or 7-day timetables right in any browser, customize corners, borders, and snap
              intervals down to 5 minutes, and share compressed read-only links with teammates or family.
            </p>
          </article>
        </div>
      </div>

      {/* FAQ Section */}
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-slate-900 tracking-tight">Frequently Asked Questions</h2>
        <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl bg-white overflow-hidden">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div key={item.q}>
                <h3>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenIdx(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <span>{item.q}</span>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                    )}
                  </button>
                </h3>
                {isOpen && (
                  <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed">{item.a}</div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Content Bottom Medium Rectangle (300x250) */}
      <AdSlot slotName="Content Bottom Rectangle" variant="rectangle" />
    </section>
  );
};
