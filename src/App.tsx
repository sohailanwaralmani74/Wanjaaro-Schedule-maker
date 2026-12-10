import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  Download,
  Eye,
  HelpCircle,
  Palette,
  SlidersHorizontal,
  Sparkles,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { AdSlot } from './components/AdSlot';
import { BottomAdPopup } from './components/BottomAdPopup';
import { ExportBar } from './components/ExportBar';
import { GuidedTour } from './components/GuidedTour';
import {
  AboutPage,
  ContactPage,
  PageRoute,
  PrivacyPolicyPage,
  resolveRouteFromPathname,
  routeToHref,
  SITE_CANONICAL_URL,
} from './components/InfoPages';
import { LeftPanel } from './components/LeftPanel';
import { RightPanel } from './components/RightPanel';
import { ScheduleCanvas } from './components/ScheduleCanvas';
import { SeoContentSection } from './components/SeoContentSection';
import { TEMPLATES } from './constants/templates';
import { ScheduleProvider, useScheduleStore } from './store/ScheduleContext';

const BlockEditModal = lazy(() =>
  import('./components/BlockEditModal').then((m) => ({ default: m.BlockEditModal }))
);
const AutoGenerateModal = lazy(() =>
  import('./components/AutoGenerateModal').then((m) => ({ default: m.AutoGenerateModal }))
);

type MobileSheetType = 'left' | 'modes' | 'right' | null;

const ScheduleBuilderShell: React.FC<{ onNavigate: (route: PageRoute) => void }> = ({ onNavigate }) => {
  const { state, activeSchedule, dispatch } = useScheduleStore();
  const sheetRef = useRef<HTMLDivElement | null>(null);

  const [pendingTemplateId, setPendingTemplateId] = useState<string | null>(null);
  const [autoGenOpen, setAutoGenOpen] = useState(false);
  const [mobileSheet, setMobileSheet] = useState<MobileSheetType>(null);

  // Close overlays with Escape key for keyboard accessibility
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (state.editingBlockId) dispatch({ type: 'OPEN_EDIT_MODAL', id: null });
      else if (autoGenOpen) setAutoGenOpen(false);
      else if (pendingTemplateId) setPendingTemplateId(null);
      else if (mobileSheet) setMobileSheet(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.editingBlockId, autoGenOpen, pendingTemplateId, mobileSheet, dispatch]);

  const handleSelectTemplate = (templateId: string) => {
    if (activeSchedule.blocks.length > 0 && templateId !== activeSchedule.templateId) {
      setPendingTemplateId(templateId);
      return;
    }
    dispatch({ type: 'LOAD_TEMPLATE', templateId });
  };

  const confirmTemplateLoad = () => {
    if (pendingTemplateId) {
      dispatch({ type: 'LOAD_TEMPLATE', templateId: pendingTemplateId });
      setPendingTemplateId(null);
    }
  };

  const shiftEnabled = Boolean(activeSchedule.shiftConfig?.enabled);
  const studyEnabled = Boolean(activeSchedule.studyConfig?.enabled);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      {/* 1. Header */}
      <header className="no-print bg-white border-b border-slate-200 px-4 sm:px-6 py-4">
        <div className="max-w-[1600px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3.5">
            <div className="flex items-baseline gap-2.5 shrink-0">
              <a
                href={routeToHref('home')}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  onNavigate('home');
                }}
                className="inline-flex items-center gap-2 text-slate-900 hover:text-indigo-600 transition-colors"
              >
                <CalendarDays className="w-6 h-6 text-indigo-600 shrink-0" aria-hidden="true" />
                <span className="text-xl sm:text-2xl font-bold tracking-tight whitespace-nowrap">
                  Wanjaaro
                </span>
              </a>
              <h1 className="text-sm sm:text-base font-semibold text-indigo-700 whitespace-nowrap">
                Schedule Builder
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-slate-600">
              Build, customize, and download your schedule in minutes. Free, no signup.
            </p>
          </div>

          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_TOUR', active: true, step: 0 })}
            className="self-start sm:self-auto inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
            Quick Tour
          </button>
        </div>
      </header>

      {/* 2. Template Strip */}
      <div
        id="tour-templates"
        className="no-print bg-white border-b border-slate-200 px-4 sm:px-6 py-2.5"
      >
        <div className="max-w-[1600px] mx-auto flex items-center gap-2 overflow-x-auto workspace-scroll">
          <span className="text-xs font-semibold text-slate-500 shrink-0 mr-1">Templates:</span>
          {TEMPLATES.map((tpl) => {
            const isActive = activeSchedule.templateId === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => handleSelectTemplate(tpl.id)}
                title={tpl.shortDesc}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {tpl.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Main Builder Workspace */}
      <main className="flex-1">
        <div className="max-w-[1760px] mx-auto px-3 sm:px-5 py-4 flex flex-col lg:flex-row items-start gap-4">
          {/* Desktop Left Column: Left Panel + 160x300 Sidebar Ad */}
          <div className="no-print hidden lg:flex lg:flex-col gap-4 w-[244px] xl:w-[260px] shrink-0">
            <aside
              aria-label="Quick add, categories, and task library"
              className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs max-h-[calc(100vh-2rem)] overflow-y-auto workspace-scroll"
            >
              <LeftPanel />
            </aside>
            <AdSlot slotName="Desktop Left Sidebar" variant="sidebar-short" />
          </div>

          {/* Center Schedule Canvas */}
          <div className="flex-1 min-w-0 w-full flex flex-col gap-4">
            <ScheduleCanvas onOpenAutoGenerate={() => setAutoGenOpen(true)} sheetRef={sheetRef} />

            {/* 4. Export Bar */}
            <div id="tour-export-bar">
              <ExportBar sheetRef={sheetRef} />
            </div>

            {/* Responsive Banner Below Export Bar (728x90 / 468x60 / 320x50) */}
            <AdSlot slotName="Below Export Leaderboard" variant="leaderboard" />
          </div>

          {/* Desktop Right Column: Right Panel + 160x600 Skyscraper Ad */}
          <div
            id="tour-style-panel"
            className="no-print hidden lg:flex lg:flex-col gap-4 w-[244px] xl:w-[260px] shrink-0"
          >
            <aside
              aria-label="Theme, typography, and schedule settings"
              className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs max-h-[calc(100vh-2rem)] overflow-y-auto workspace-scroll"
            >
              <RightPanel />
            </aside>
            <AdSlot slotName="Desktop Right Sidebar" variant="sidebar-tall" />
          </div>
        </div>

        {/* 5. SEO Content Section Below Tool */}
        <SeoContentSection />
      </main>

      {/* 6. Footer */}
      <footer className="no-print bg-white border-t border-slate-200 px-4 sm:px-6 py-6 pb-32 lg:pb-28">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>Wanjaaro — Schedule Builder. Browser-based timetable planning saved locally on your device.</p>
          <nav className="flex items-center gap-5" aria-label="Footer links">
            <a
              href={routeToHref('about')}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onNavigate('about');
              }}
              className="hover:text-slate-900 hover:underline"
            >
              About
            </a>
            <a
              href={routeToHref('contact')}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onNavigate('contact');
              }}
              className="hover:text-slate-900 hover:underline"
            >
              Contact
            </a>
            <a
              href={routeToHref('privacy')}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onNavigate('privacy');
              }}
              className="hover:text-slate-900 hover:underline"
            >
              Privacy Policy
            </a>
          </nav>
        </div>
      </footer>

      {/* Mobile Bottom Toolbar (compact <= 64px height, 44px+ touch targets) */}
      <nav
        aria-label="Mobile workspace toolbar"
        className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 py-1.5 grid grid-cols-4 gap-1"
      >
        <button
          type="button"
          onClick={() => setMobileSheet(mobileSheet === 'left' ? null : 'left')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold cursor-pointer ${
            mobileSheet === 'left' ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
          <span>Add</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileSheet(mobileSheet === 'modes' ? null : 'modes')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold cursor-pointer ${
            mobileSheet === 'modes'
              ? 'bg-indigo-600 text-white'
              : shiftEnabled || studyEnabled
                ? 'bg-indigo-50 text-indigo-700'
                : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Wrench className="w-4 h-4" aria-hidden="true" />
          <span>Modes</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileSheet(mobileSheet === 'right' ? null : 'right')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold cursor-pointer ${
            mobileSheet === 'right' ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Palette className="w-4 h-4" aria-hidden="true" />
          <span>Style</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMobileSheet(null);
            document.getElementById('tour-export-bar')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }}
          className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          <span>Export</span>
        </button>
      </nav>

      {/* Mobile Bottom Sheet Overlay */}
      {mobileSheet && (
        <div
          className="no-print lg:hidden fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs flex items-end"
          onClick={() => setMobileSheet(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Mobile tool panel"
            className="w-full bg-white rounded-t-3xl max-h-[80vh] flex flex-col shadow-2xl pb-16"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 pt-3 pb-2 border-b border-slate-200 relative">
              <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto absolute left-1/2 -translate-x-1/2 top-2" />
              <span className="text-sm font-bold text-slate-900 pt-2">
                {mobileSheet === 'left'
                  ? 'Quick Add, Categories & Tasks'
                  : mobileSheet === 'modes'
                    ? 'Smart Scheduling Modes'
                    : 'Theme, Fonts & Grid Settings'}
              </span>
              <button
                type="button"
                onClick={() => setMobileSheet(null)}
                aria-label="Close panel"
                className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto workspace-scroll">
              {mobileSheet === 'left' ? (
                <LeftPanel />
              ) : mobileSheet === 'right' ? (
                <RightPanel />
              ) : (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => {
                      dispatch({ type: 'TOGGLE_SHIFT_MODE' });
                      setMobileSheet(null);
                    }}
                    className={`w-full min-h-[48px] px-4 py-3 rounded-xl border flex items-center justify-between text-left cursor-pointer ${
                      shiftEnabled
                        ? 'bg-sky-50 border-sky-300 text-sky-950'
                        : 'bg-white border-slate-200 text-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 text-sm font-semibold">
                      <Users className="w-4 h-4 text-sky-600" />
                      Shift Mode &amp; Fair Rotation
                    </span>
                    <span className="text-xs font-semibold">{shiftEnabled ? 'On' : 'Off'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      dispatch({ type: 'TOGGLE_STUDY_MODE' });
                      setMobileSheet(null);
                    }}
                    className={`w-full min-h-[48px] px-4 py-3 rounded-xl border flex items-center justify-between text-left cursor-pointer ${
                      studyEnabled
                        ? 'bg-indigo-50 border-indigo-300 text-indigo-950'
                        : 'bg-white border-slate-200 text-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 text-sm font-semibold">
                      <BookOpen className="w-4 h-4 text-indigo-600" />
                      Study Mode (Exam Escalation)
                    </span>
                    <span className="text-xs font-semibold">{studyEnabled ? 'On' : 'Off'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      dispatch({
                        type: 'UPDATE_SETTINGS',
                        patch: { showFreeTime: !activeSchedule.settings.showFreeTime },
                      });
                      setMobileSheet(null);
                    }}
                    className={`w-full min-h-[48px] px-4 py-3 rounded-xl border flex items-center justify-between text-left cursor-pointer ${
                      activeSchedule.settings.showFreeTime
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                        : 'bg-white border-slate-200 text-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 text-sm font-semibold">
                      <Eye className="w-4 h-4 text-emerald-600" />
                      Highlight Free Time Slots
                    </span>
                    <span className="text-xs font-semibold">
                      {activeSchedule.settings.showFreeTime ? 'On' : 'Off'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMobileSheet(null);
                      setAutoGenOpen(true);
                    }}
                    className="w-full min-h-[48px] px-4 py-3 rounded-xl border border-slate-200 bg-white text-slate-800 flex items-center gap-2.5 text-sm font-semibold cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 text-indigo-600" />
                    Auto-Generate Weekly Tasks
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Lazy-loaded Modals */}
      {state.editingBlockId && (
        <Suspense fallback={null}>
          <BlockEditModal />
        </Suspense>
      )}
      {autoGenOpen && (
        <Suspense fallback={null}>
          <AutoGenerateModal open={autoGenOpen} onClose={() => setAutoGenOpen(false)} />
        </Suspense>
      )}
      <GuidedTour />

      {/* Template Replacement Confirmation Modal */}
      {pendingTemplateId && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-tpl-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl max-w-sm w-full p-5 space-y-4">
            <h2 id="confirm-tpl-title" className="text-base font-bold text-slate-900">
              Replace current schedule?
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Loading the <strong>{TEMPLATES.find((t) => t.id === pendingTemplateId)?.label}</strong> template will
              replace your current blocks. You can press Undo (Ctrl+Z) or use &ldquo;Make Copy&rdquo; first if you want
              to keep both.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingTemplateId(null)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmTemplateLoad}
                className="px-3.5 py-2 text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 rounded-lg cursor-pointer"
              >
                Load Template
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Closable Bottom Ad Popup */}
      <BottomAdPopup />

      {/* Toast Notification */}
      {state.toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed top-4 right-4 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-2.5 rounded-xl shadow-lg border border-slate-700"
        >
          {state.toastMessage}
        </div>
      )}
    </div>
  );
};

const ROUTE_SEO_META: Record<PageRoute, { title: string; description: string; path: string }> = {
  home: {
    title: 'Wanjaaro Schedule Builder — Weekly & Shift Planner',
    description:
      'Design color-coded weekly routines, shift rosters, and study plans with Wanjaaro Schedule Builder. Export PDF, PNG, CSV, or ICS with no signup.',
    path: '/',
  },
  about: {
    title: 'About Wanjaaro — Browser Timetable & Routine Tool',
    description:
      'Discover how Wanjaaro Schedule Builder helps students, shift managers, and households design printable weekly timetables locally in the browser.',
    path: '/about.html',
  },
  contact: {
    title: 'Contact Wanjaaro — Feedback, Templates & Support',
    description:
      'Connect with Wanjaaro on LinkedIn to suggest new schedule templates, report display issues, or ask questions about local timetable storage.',
    path: '/contact.html',
  },
  privacy: {
    title: 'Privacy Policy — Wanjaaro Local Timetable Data',
    description:
      'Read the Wanjaaro Privacy Policy: your weekly timetables stay stored locally in your device browser via IndexedDB with zero external accounts.',
    path: '/privacy-policy.html',
  },
};

function syncDocumentSeo(route: PageRoute) {
  const meta = ROUTE_SEO_META[route];
  const canonicalUrl = `${SITE_CANONICAL_URL}${meta.path}`;
  document.title = meta.title;

  const updateMeta = (selector: string, attr: string, value: string) => {
    const el = document.querySelector(selector);
    if (el) el.setAttribute(attr, value);
  };

  updateMeta('link[rel="canonical"]', 'href', canonicalUrl);
  updateMeta('meta[name="description"]', 'content', meta.description);
  updateMeta('meta[property="og:title"]', 'content', meta.title);
  updateMeta('meta[property="og:description"]', 'content', meta.description);
  updateMeta('meta[property="og:url"]', 'content', canonicalUrl);
  updateMeta('meta[name="twitter:title"]', 'content', meta.title);
  updateMeta('meta[name="twitter:description"]', 'content', meta.description);
  updateMeta('meta[name="twitter:url"]', 'content', canonicalUrl);
}

export default function App() {
  const [route, setRoute] = useState<PageRoute>(() =>
    resolveRouteFromPathname(typeof window !== 'undefined' ? window.location.pathname : '/')
  );

  useEffect(() => {
    syncDocumentSeo(route);
  }, [route]);

  useEffect(() => {
    const onPopState = () => {
      const next = resolveRouteFromPathname(window.location.pathname);
      setRoute(next);
      syncDocumentSeo(next);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (nextRoute: PageRoute) => {
    const href = routeToHref(nextRoute);
    if (window.location.pathname !== href) {
      window.history.pushState(null, '', href);
    }
    setRoute(nextRoute);
    syncDocumentSeo(nextRoute);
    window.scrollTo({ top: 0 });
  };

  if (route === 'about') {
    return <AboutPage onNavigate={navigate} />;
  }
  if (route === 'contact') {
    return <ContactPage onNavigate={navigate} />;
  }
  if (route === 'privacy') {
    return <PrivacyPolicyPage onNavigate={navigate} />;
  }

  return (
    <ScheduleProvider>
      <ScheduleBuilderShell onNavigate={navigate} />
    </ScheduleProvider>
  );
}
