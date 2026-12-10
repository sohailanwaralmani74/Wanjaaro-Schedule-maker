import React, { useState } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  Check,
  Copy,
  ExternalLink,
  Globe,
  HardDrive,
  MessageSquare,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { AdSlot } from './AdSlot';

export type PageRoute = 'home' | 'about' | 'contact' | 'privacy';

const DEFAULT_SITE_URL = 'https://wanjaaro.com';

export const BASE_PREFIX = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');

export const CREATOR_LINKEDIN_URL = 'https://www.linkedin.com/';
export const SITE_CANONICAL_URL = (
  import.meta.env.VITE_SITE_URL ||
  (typeof window !== 'undefined' && window.location.hostname.endsWith('github.io')
    ? `${window.location.origin}${BASE_PREFIX}`
    : DEFAULT_SITE_URL)
).replace(/\/+$/, '');

const LinkedInMark: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
  </svg>
);

export function resolveRouteFromPathname(pathname: string): PageRoute {
  let clean = pathname.toLowerCase();
  if (BASE_PREFIX && clean.startsWith(BASE_PREFIX.toLowerCase())) {
    clean = clean.slice(BASE_PREFIX.length) || '/';
  }
  clean = clean.replace(/\/+$/, '') || '/';
  if (clean === '/about' || clean === '/about.html') return 'about';
  if (clean === '/contact' || clean === '/contact.html') return 'contact';
  if (clean === '/privacy' || clean === '/privacy-policy' || clean === '/privacy-policy.html') {
    return 'privacy';
  }
  return 'home';
}

export function routeToHref(route: PageRoute): string {
  switch (route) {
    case 'about':
      return `${BASE_PREFIX}/about.html`;
    case 'contact':
      return `${BASE_PREFIX}/contact.html`;
    case 'privacy':
      return `${BASE_PREFIX}/privacy-policy.html`;
    default:
      return `${BASE_PREFIX}/`;
  }
}

interface InfoPageLayoutProps {
  activeRoute: Exclude<PageRoute, 'home'>;
  onNavigate: (route: PageRoute) => void;
  children: React.ReactNode;
}

const InfoPageLayout: React.FC<InfoPageLayoutProps> = ({ activeRoute, onNavigate, children }) => {
  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, route: PageRoute) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(route);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-4 sticky top-0 z-20">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <a
              href={routeToHref('home')}
              onClick={(e) => handleLinkClick(e, 'home')}
              className="inline-flex items-baseline gap-2.5 text-slate-900 hover:text-indigo-600 transition-colors"
            >
              <span className="inline-flex items-center gap-2 font-bold text-lg tracking-tight">
                <CalendarDays className="w-5 h-5 text-indigo-600 shrink-0" aria-hidden="true" />
                <span>Wanjaaro</span>
              </span>
              <span className="text-xs font-semibold text-indigo-600">Schedule Builder</span>
            </a>
          </div>

          <nav aria-label="Site navigation" className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs font-medium">
            <a
              href={routeToHref('home')}
              onClick={(e) => handleLinkClick(e, 'home')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Open Planner
            </a>
            <a
              href={routeToHref('about')}
              onClick={(e) => handleLinkClick(e, 'about')}
              aria-current={activeRoute === 'about' ? 'page' : undefined}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                activeRoute === 'about'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              About
            </a>
            <a
              href={routeToHref('contact')}
              onClick={(e) => handleLinkClick(e, 'contact')}
              aria-current={activeRoute === 'contact' ? 'page' : undefined}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                activeRoute === 'contact'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              Contact
            </a>
            <a
              href={routeToHref('privacy')}
              onClick={(e) => handleLinkClick(e, 'privacy')}
              aria-current={activeRoute === 'privacy' ? 'page' : undefined}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                activeRoute === 'privacy'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              Privacy Policy
            </a>
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 space-y-10">
        {children}
        <AdSlot slotName="Info Page Footer Banner" variant="leaderboard" />
      </main>

      <footer className="bg-white border-t border-slate-200 px-4 sm:px-6 py-6">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>Wanjaaro — Schedule Builder. Browser-based timetable planning saved locally on your device.</p>
          <nav className="flex items-center gap-5" aria-label="Footer links">
            <a
              href={routeToHref('home')}
              onClick={(e) => handleLinkClick(e, 'home')}
              className="hover:text-slate-900 hover:underline"
            >
              Planner
            </a>
            <a
              href={routeToHref('about')}
              onClick={(e) => handleLinkClick(e, 'about')}
              className="hover:text-slate-900 hover:underline"
            >
              About
            </a>
            <a
              href={routeToHref('contact')}
              onClick={(e) => handleLinkClick(e, 'contact')}
              className="hover:text-slate-900 hover:underline"
            >
              Contact
            </a>
            <a
              href={routeToHref('privacy')}
              onClick={(e) => handleLinkClick(e, 'privacy')}
              className="hover:text-slate-900 hover:underline"
            >
              Privacy Policy
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
};

export const AboutPage: React.FC<{ onNavigate: (route: PageRoute) => void }> = ({ onNavigate }) => {
  return (
    <InfoPageLayout activeRoute="about" onNavigate={onNavigate}>
      <article className="space-y-8">
        <header className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">About This Project</p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Calm, Private Time-Blocking Built for Real Life
          </h1>
          <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
            Wanjaaro Schedule Builder was created so anyone—students organizing semester classes, managers coordinating
            shift coverage, families sharing weekly chores, or individuals protecting deep focus—can map out a clear
            routine in minutes without creating an account or paying for a subscription.
          </p>
        </header>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2 shadow-xs">
            <Sparkles className="w-5 h-5 text-indigo-600" aria-hidden="true" />
            <h2 className="text-sm font-bold text-slate-900">Visual &amp; Tactile Editing</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Drag directly on empty grid slots to create events, adjust start and end times smoothly from either edge,
              type shorthand phrases into Quick Add, or load any of 11 ready-made templates.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2 shadow-xs">
            <HardDrive className="w-5 h-5 text-indigo-600" aria-hidden="true" />
            <h2 className="text-sm font-bold text-slate-900">On-Device Persistence</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Multiple schedules, custom categories, shift rosters, and study plans auto-save straight to your browser&apos;s
              IndexedDB storage. There is no cloud lock-in and no login wall.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2 shadow-xs">
            <ShieldCheck className="w-5 h-5 text-indigo-600" aria-hidden="true" />
            <h2 className="text-sm font-bold text-slate-900">Print &amp; Calendar Ready</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Download vector PDF sheets sized for A4, US Letter, or phone lock screens, export crisp 2x PNG images,
              or import recurring events straight into external calendar apps with standard ICS files.
            </p>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xs">
          <h2 className="text-lg font-bold text-slate-900">Who Maintains Wanjaaro?</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Wanjaaro Schedule Builder is maintained independently by Sohail Anwar as a fast, accessible browser utility.
            Ideas for new templates, shift-scheduling improvements, accessibility refinements, and bug reports are always
            welcome.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href={routeToHref('contact')}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onNavigate('contact');
              }}
              className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-xs font-semibold rounded-lg hover:bg-indigo-700 transition-colors"
            >
              <LinkedInMark className="w-3.5 h-3.5" />
              Connect on LinkedIn
            </a>
            <a
              href={routeToHref('home')}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onNavigate('home');
              }}
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-200 transition-colors"
            >
              Launch the Planner
            </a>
          </div>
        </section>
      </article>
    </InfoPageLayout>
  );
};

export const ContactPage: React.FC<{ onNavigate: (route: PageRoute) => void }> = ({ onNavigate }) => {
  const [name, setName] = useState('');
  const [topic, setTopic] = useState('Feedback & Feature Idea');
  const [message, setMessage] = useState('');
  const [copiedNote, setCopiedNote] = useState(false);

  const handleCopyMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const formatted = `[Schedule Builder — ${topic}]${name ? ` From ${name}:` : ''}\n${message}`.trim();
    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedNote(true);
      setTimeout(() => setCopiedNote(false), 3000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <InfoPageLayout activeRoute="contact" onNavigate={onNavigate}>
      <div className="space-y-8">
        <header className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Contact Information</p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Contact Wanjaaro Schedule Builder
          </h1>
          <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
            Spotted a display glitch, want to suggest a new routine template, or have a question about privacy and
            browser storage? Connect directly via LinkedIn below.
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-6 items-start">
          {/* Direct LinkedIn Details */}
          <aside className="md:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 space-y-5 shadow-xs">
            <div className="space-y-2">
              <h2 className="text-sm font-bold text-slate-900">LinkedIn</h2>
              <p className="text-xs text-slate-500">
                All feedback, template requests, and privacy inquiries are handled through LinkedIn.
              </p>
              <div className="pt-1">
                <a
                  href={CREATOR_LINKEDIN_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#0A66C2] hover:bg-[#004182] text-white rounded-lg transition-colors"
                >
                  <LinkedInMark className="w-4 h-4 shrink-0" />
                  <span>Message on LinkedIn</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </a>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-4 space-y-1.5">
              <h2 className="text-sm font-bold text-slate-900">Official Web Address</h2>
              <a
                href={SITE_CANONICAL_URL}
                className="inline-flex items-start gap-2 text-xs font-medium text-slate-700 hover:text-indigo-600 break-all"
              >
                <Globe className="w-4 h-4 shrink-0 mt-0.5 text-slate-500" aria-hidden="true" />
                <span>{SITE_CANONICAL_URL}</span>
              </a>
            </div>

            <div className="border-t border-slate-200 pt-4 space-y-1.5 text-xs text-slate-600 leading-relaxed">
              <h2 className="text-sm font-bold text-slate-900">Helpful Info to Include</h2>
              <ul className="list-disc list-inside space-y-1">
                <li>Your browser and device type (desktop or phone)</li>
                <li>Which export format or template you were using</li>
                <li>Any steps to reproduce a layout or timing issue</li>
              </ul>
            </div>
          </aside>

          {/* LinkedIn Message Helper */}
          <form
            onSubmit={handleCopyMessage}
            className="md:col-span-3 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs"
          >
            <h2 className="text-base font-bold text-slate-900">Prepare a LinkedIn Message</h2>
            <p className="text-xs text-slate-500">
              Draft your note locally below and copy it cleanly in one click before sending via LinkedIn. Nothing is
              submitted or stored on external servers.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="contact-name" className="block text-xs font-medium text-slate-700 mb-1">
                  Your Name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Morgan"
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label htmlFor="contact-topic" className="block text-xs font-medium text-slate-700 mb-1">
                  Topic
                </label>
                <select
                  id="contact-topic"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="Feedback & Feature Idea">Feedback &amp; Feature Idea</option>
                  <option value="Bug Report">Bug Report</option>
                  <option value="Template Suggestion">Template Suggestion</option>
                  <option value="Privacy Question">Privacy Question</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="contact-message" className="block text-xs font-medium text-slate-700 mb-1">
                Message
              </label>
              <textarea
                id="contact-message"
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share your feedback, bug details, or question..."
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-600 text-white text-xs font-semibold rounded-lg hover:bg-indigo-700 transition-colors cursor-pointer"
                >
                  {copiedNote ? (
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  {copiedNote ? 'Message Copied' : 'Copy Message'}
                </button>

                <a
                  href={CREATOR_LINKEDIN_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition-colors"
                >
                  <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                  Open LinkedIn
                </a>
              </div>

              {copiedNote && (
                <p role="status" className="text-xs text-emerald-700 font-medium">
                  Copied! Paste into a LinkedIn message anytime.
                </p>
              )}
            </div>
          </form>
        </div>
      </div>
    </InfoPageLayout>
  );
};

export const PrivacyPolicyPage: React.FC<{ onNavigate: (route: PageRoute) => void }> = ({ onNavigate }) => {
  return (
    <InfoPageLayout activeRoute="privacy" onNavigate={onNavigate}>
      <article className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6 shadow-xs">
        <header className="space-y-2 border-b border-slate-200 pb-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Legal &amp; Data Practices</p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Wanjaaro Schedule Builder Privacy Policy
          </h1>
          <p className="text-xs text-slate-500">Effective Date: December 9, 2026</p>
        </header>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-slate-900">1. Local-First Operation (Zero Account Data)</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Schedule Builder runs directly inside your web browser. You do not need to create an account, sign in, or
            provide personal details to create, edit, or export schedules. We do not maintain user databases or store
            your timetables on external servers.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-slate-900">2. On-Device Browser Storage (IndexedDB)</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Your schedules, category names, custom themes, shift rosters, and study plans are saved automatically in
            your device&apos;s local IndexedDB storage so your work remains intact across page refreshes. That data stays
            solely on your own device.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-slate-900">3. Compressed Share Links</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            When you click &ldquo;Copy Share Link&rdquo;, your schedule JSON is compressed client-side and placed inside
            the URL fragment (<code>#s=...</code>). Because URL fragments are processed locally by browsers and are not
            transmitted to HTTP servers, shared schedule contents travel directly inside the link you choose to send.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-slate-900">4. Local File Exports &amp; Imports</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            PDF, PNG, CSV, ICS calendar, and JSON backup exports are generated entirely in your browser&apos;s memory and
            saved straight to your downloads folder. Imported JSON backups are parsed locally without uploading files.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-slate-900">5. Fonts &amp; Advertising Slots</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Typography stylesheets may be requested from Google Fonts (<code>fonts.googleapis.com</code>) when viewing or
            exporting styled sheets. The site also reserves dedicated spaces for future advertising units (such as
            Google AdSense). If advertising scripts are enabled, ad providers may use standard cookies or local storage
            to serve and measure ads in accordance with their respective privacy policies and applicable regional
            consent rules.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-slate-900">6. Managing or Deleting Your Data</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            You have full control over all stored schedule records at all times. You can delete individual schedules inside
            the &ldquo;My Schedules&rdquo; drawer or clear all site data from your browser&apos;s privacy settings to
            permanently remove everything stored on your device.
          </p>
        </section>

        <section className="space-y-2 border-t border-slate-200 pt-5">
          <h2 className="text-base font-bold text-slate-900">7. Contact Regarding Privacy</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            If you have any questions about this Privacy Policy or how Schedule Builder handles browser data, connect via{' '}
            <a
              href={CREATOR_LINKEDIN_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-indigo-600 hover:underline"
            >
              LinkedIn
            </a>{' '}
            or visit the{' '}
            <a
              href={routeToHref('contact')}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onNavigate('contact');
              }}
              className="font-semibold text-indigo-600 hover:underline"
            >
              Contact page
            </a>
            .
          </p>
        </section>
      </article>
    </InfoPageLayout>
  );
};
