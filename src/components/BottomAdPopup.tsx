import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { AD_UNITS, AdUnitConfig, BauvalAdFrame } from './AdSlot';

const REAPPEAR_DELAY_MS = 60_000;

function pickBottomPopupUnit(viewportWidth: number): AdUnitConfig {
  if (viewportWidth >= 780) return AD_UNITS.leaderboard728x90;
  if (viewportWidth >= 510) return AD_UNITS.banner468x60;
  return AD_UNITS.mobile320x50;
}

/**
 * Responsive closable bottom ad popup:
 * - Mobile (< 510px): 320x50 banner positioned cleanly above mobile toolbar
 * - Tablet (510px–779px): 468x60 banner
 * - Desktop (>= 780px): 728x90 leaderboard
 * Reappears 1 minute after each dismissal.
 */
export const BottomAdPopup: React.FC = () => {
  const [visible, setVisible] = useState(true);
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1024
  );
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    onResize();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleClose = () => {
    setVisible(false);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setVisible(true);
    }, REAPPEAR_DELAY_MS);
  };

  if (!visible) return null;

  const activeUnit = pickBottomPopupUnit(viewportWidth);

  return (
    <div className="no-print pointer-events-none fixed inset-x-0 bottom-[62px] lg:bottom-3 z-20 px-2 sm:px-4 flex justify-center">
      <aside
        aria-label="Advertisement space: Bottom Sticky Banner"
        data-ad-slot="Bottom Sticky Banner"
        data-testid="bottom-ad-popup"
        className="pointer-events-auto relative w-fit max-w-full rounded-2xl border border-slate-200 bg-white/95 backdrop-blur-md shadow-lg p-1 sm:px-3 sm:py-2 flex items-center gap-2.5 select-none"
      >
        <div className="overflow-hidden rounded-lg flex items-center justify-center">
          <BauvalAdFrame unit={activeUnit} label="Bottom Sticky Banner" />
        </div>

        <button
          type="button"
          onClick={handleClose}
          aria-label="Close ad"
          title="Close ad"
          className="sm:static absolute -top-2.5 -right-2 w-7 h-7 sm:w-9 sm:h-9 rounded-full sm:rounded-lg bg-white sm:bg-transparent border border-slate-300 sm:border-0 shadow-sm sm:shadow-none flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </aside>
    </div>
  );
};
