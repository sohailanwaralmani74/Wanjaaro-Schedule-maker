import React, { useEffect, useMemo, useRef, useState } from 'react';

export type AdUnitId =
  | 'skyscraper160x300'
  | 'skyscraper160x600'
  | 'rectangle300x250'
  | 'leaderboard728x90'
  | 'mobile320x50'
  | 'banner468x60';

export interface AdUnitConfig {
  id: AdUnitId;
  key: string;
  width: number;
  height: number;
  sizeClass: string;
}

export const AD_UNITS: Record<AdUnitId, AdUnitConfig> = {
  skyscraper160x300: {
    id: 'skyscraper160x300',
    key: '3fa238068881377f24b1b67fa0787b9d',
    width: 160,
    height: 300,
    sizeClass: 'w-[160px] h-[300px]',
  },
  skyscraper160x600: {
    id: 'skyscraper160x600',
    key: '830d5085b52c47187da5de38d29787cd',
    width: 160,
    height: 600,
    sizeClass: 'w-[160px] h-[600px]',
  },
  rectangle300x250: {
    id: 'rectangle300x250',
    key: 'bb191f17bb8269ac1e94e51bc93a7b48',
    width: 300,
    height: 250,
    sizeClass: 'w-[300px] h-[250px]',
  },
  leaderboard728x90: {
    id: 'leaderboard728x90',
    key: '49fb7f861b88900800f4aa0964cec1bf',
    width: 728,
    height: 90,
    sizeClass: 'w-[728px] h-[90px]',
  },
  mobile320x50: {
    id: 'mobile320x50',
    key: '2fd749543930cf9f83e09854bc96de8a',
    width: 320,
    height: 50,
    sizeClass: 'w-[320px] h-[50px]',
  },
  banner468x60: {
    id: 'banner468x60',
    key: 'f33033a8aee8cc9d080f2520e1a345cf',
    width: 468,
    height: 60,
    sizeClass: 'w-[468px] h-[60px]',
  },
};

function buildAdSrcDoc(unit: AdUnitConfig): string {
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      html, body {
        margin: 0;
        padding: 0;
        width: ${unit.width}px;
        height: ${unit.height}px;
        overflow: hidden;
        background: transparent;
      }
    </style>
  </head>
  <body>
    <script>
      atOptions = {
        'key' : '${unit.key}',
        'format' : 'iframe',
        'height' : ${unit.height},
        'width' : ${unit.width},
        'params' : {}
      };
    </script>
    <script data-cfasync="false" src="https://bauval.org/22/${unit.key}"></script>
  </body>
</html>`;
}

export const BauvalAdFrame: React.FC<{
  unit: AdUnitConfig;
  label: string;
  className?: string;
}> = ({ unit, label, className = '' }) => {
  const srcDoc = useMemo(() => buildAdSrcDoc(unit), [unit]);

  return (
    <iframe
      key={unit.key}
      title={`Advertisement: ${label}`}
      srcDoc={srcDoc}
      width={unit.width}
      height={unit.height}
      scrolling="no"
      loading="lazy"
      className={`border-0 block overflow-hidden shrink-0 ${unit.sizeClass} ${className}`}
    />
  );
};

export type AdSlotVariant = 'leaderboard' | 'rectangle' | 'sidebar-short' | 'sidebar-tall';

interface AdSlotProps {
  slotName: string;
  variant?: AdSlotVariant;
  className?: string;
  heightClass?: string;
  widthClass?: string;
}

/**
 * Responsive ad container that picks the matching mobile, tablet, or desktop ad
 * unit from available container width via ResizeObserver to prevent overflow and CLS.
 */
export const AdSlot: React.FC<AdSlotProps> = ({
  slotName,
  variant = 'leaderboard',
  className = '',
  heightClass,
  widthClass = 'w-full',
}) => {
  const hostRef = useRef<HTMLElement | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1024
  );
  const [isDesktopViewport, setIsDesktopViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const syncMq = () => setIsDesktopViewport(mq.matches);
    syncMq();
    mq.addEventListener('change', syncMq);

    const el = hostRef.current;
    let observer: ResizeObserver | null = null;
    if (el) {
      setContainerWidth(el.clientWidth || window.innerWidth);
      if (typeof ResizeObserver !== 'undefined') {
        observer = new ResizeObserver((entries) => {
          const w = entries[0]?.contentRect.width;
          if (typeof w === 'number' && w > 0) {
            setContainerWidth(w);
          }
        });
        observer.observe(el);
      }
    }

    return () => {
      mq.removeEventListener('change', syncMq);
      observer?.disconnect();
    };
  }, []);

  const unit: AdUnitConfig | null = useMemo(() => {
    if (variant === 'sidebar-short') {
      return isDesktopViewport && containerWidth >= 160 ? AD_UNITS.skyscraper160x300 : null;
    }
    if (variant === 'sidebar-tall') {
      return isDesktopViewport && containerWidth >= 160 ? AD_UNITS.skyscraper160x600 : null;
    }
    if (variant === 'rectangle') {
      return containerWidth >= 300 ? AD_UNITS.rectangle300x250 : AD_UNITS.mobile320x50;
    }
    // Responsive horizontal banner (adapts cleanly across mobile, tablet, and desktop)
    if (containerWidth >= 728) return AD_UNITS.leaderboard728x90;
    if (containerWidth >= 468) return AD_UNITS.banner468x60;
    return AD_UNITS.mobile320x50;
  }, [variant, isDesktopViewport, containerWidth]);

  const resolvedMinHeight =
    heightClass ||
    (variant === 'sidebar-tall'
      ? 'min-h-[600px]'
      : variant === 'sidebar-short'
        ? 'min-h-[300px]'
        : variant === 'rectangle'
          ? 'min-h-[250px]'
          : 'min-h-[60px] md:min-h-[90px]');

  return (
    <aside
      ref={hostRef}
      aria-label={`Advertisement space: ${slotName}`}
      data-ad-slot={slotName}
      className={`no-print ${widthClass} ${resolvedMinHeight} rounded-xl border border-slate-200/80 bg-slate-50/80 p-1.5 flex flex-col items-center justify-center overflow-hidden ${className}`}
    >
      {unit ? (
        <>
          <span className="text-[9px] font-semibold uppercase tracking-wider text-slate-400 mb-0.5 select-none">
            Advertisement
          </span>
          <BauvalAdFrame unit={unit} label={slotName} />
        </>
      ) : null}
    </aside>
  );
};
