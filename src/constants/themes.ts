import { CornerStyle, FontChoice, PaperSize, ThemeId } from '../types/schedule';

export interface ThemeSpec {
  id: ThemeId;
  name: string;
  group: 'Core' | 'Editorial' | 'Utility';
  isDark: boolean;
  canvasBg: string;
  headerBg: string;
  surfaceBg: string;
  textPrimary: string;
  textMuted: string;
  gridLineColor: string;
  hourLineColor: string;
  accentColor: string;
  accentText: string;
  swatchColors: [string, string, string];
}

export const SCHEDULE_THEMES: ThemeSpec[] = [
  {
    id: 'daylight',
    name: 'Crisp Daylight',
    group: 'Core',
    isDark: false,
    canvasBg: '#FFFFFF',
    headerBg: '#F8FAFC',
    surfaceBg: '#F1F5F9',
    textPrimary: '#0F172A',
    textMuted: '#64748B',
    gridLineColor: '#E2E8F0',
    hourLineColor: '#CBD5E1',
    accentColor: '#4F46E5',
    accentText: '#FFFFFF',
    swatchColors: ['#FFFFFF', '#4F46E5', '#0F172A'],
  },
  {
    id: 'midnight',
    name: 'Midnight Slate',
    group: 'Core',
    isDark: true,
    canvasBg: '#0F172A',
    headerBg: '#1E293B',
    surfaceBg: '#1E293B',
    textPrimary: '#F8FAFC',
    textMuted: '#94A3B8',
    gridLineColor: '#1E293B',
    hourLineColor: '#334155',
    accentColor: '#6366F1',
    accentText: '#FFFFFF',
    swatchColors: ['#0F172A', '#6366F1', '#F8FAFC'],
  },
  {
    id: 'pastel',
    name: 'Soft Pastel',
    group: 'Core',
    isDark: false,
    canvasBg: '#FDFCFE',
    headerBg: '#F5F3FF',
    surfaceBg: '#FAF5FF',
    textPrimary: '#2E1065',
    textMuted: '#6D28D9',
    gridLineColor: '#EDE9FE',
    hourLineColor: '#DDD6FE',
    accentColor: '#7C3AED',
    accentText: '#FFFFFF',
    swatchColors: ['#FDFCFE', '#C4B5FD', '#2E1065'],
  },
  {
    id: 'minimal',
    name: 'Swiss Minimal',
    group: 'Editorial',
    isDark: false,
    canvasBg: '#FFFFFF',
    headerBg: '#FFFFFF',
    surfaceBg: '#FAFAFA',
    textPrimary: '#171717',
    textMuted: '#737373',
    gridLineColor: '#E5E5E5',
    hourLineColor: '#D4D4D4',
    accentColor: '#171717',
    accentText: '#FFFFFF',
    swatchColors: ['#FFFFFF', '#171717', '#A3A3A3'],
  },
  {
    id: 'high-contrast',
    name: 'High Contrast',
    group: 'Utility',
    isDark: false,
    canvasBg: '#FFFFFF',
    headerBg: '#FACC15',
    surfaceBg: '#FEF08A',
    textPrimary: '#000000',
    textMuted: '#1F2937',
    gridLineColor: '#000000',
    hourLineColor: '#000000',
    accentColor: '#000000',
    accentText: '#FACC15',
    swatchColors: ['#FFFFFF', '#FACC15', '#000000'],
  },
  {
    id: 'print-friendly',
    name: 'Print Friendly',
    group: 'Utility',
    isDark: false,
    canvasBg: '#FFFFFF',
    headerBg: '#F8FAFC',
    surfaceBg: '#FFFFFF',
    textPrimary: '#0F172A',
    textMuted: '#475569',
    gridLineColor: '#CBD5E1',
    hourLineColor: '#94A3B8',
    accentColor: '#334155',
    accentText: '#FFFFFF',
    swatchColors: ['#FFFFFF', '#CBD5E1', '#0F172A'],
  },
  {
    id: 'ocean',
    name: 'Ocean Breeze',
    group: 'Core',
    isDark: false,
    canvasBg: '#F8FAFC',
    headerBg: '#ECFEFF',
    surfaceBg: '#E0F2FE',
    textPrimary: '#0C4A6E',
    textMuted: '#0369A1',
    gridLineColor: '#E0F2FE',
    hourLineColor: '#BAE6FD',
    accentColor: '#0284C7',
    accentText: '#FFFFFF',
    swatchColors: ['#F8FAFC', '#0284C7', '#0C4A6E'],
  },
  {
    id: 'botanical',
    name: 'Botanical Sage',
    group: 'Editorial',
    isDark: false,
    canvasBg: '#FAFBF9',
    headerBg: '#ECFDF5',
    surfaceBg: '#F0FDF4',
    textPrimary: '#14532D',
    textMuted: '#166534',
    gridLineColor: '#DCFCE7',
    hourLineColor: '#BBF7D0',
    accentColor: '#059669',
    accentText: '#FFFFFF',
    swatchColors: ['#FAFBF9', '#059669', '#14532D'],
  },
  {
    id: 'warm-paper',
    name: 'Warm Paper',
    group: 'Editorial',
    isDark: false,
    canvasBg: '#FCFBF7',
    headerBg: '#F5F2EB',
    surfaceBg: '#EFECE4',
    textPrimary: '#292524',
    textMuted: '#78716C',
    gridLineColor: '#E7E5E4',
    hourLineColor: '#D6D3D1',
    accentColor: '#B45309',
    accentText: '#FFFFFF',
    swatchColors: ['#FCFBF7', '#B45309', '#292524'],
  },
  {
    id: 'cobalt',
    name: 'Cobalt Studio',
    group: 'Core',
    isDark: true,
    canvasBg: '#090D16',
    headerBg: '#111827',
    surfaceBg: '#1E293B',
    textPrimary: '#F9FAFB',
    textMuted: '#9CA3AF',
    gridLineColor: '#1F2937',
    hourLineColor: '#374151',
    accentColor: '#3B82F6',
    accentText: '#FFFFFF',
    swatchColors: ['#090D16', '#3B82F6', '#F9FAFB'],
  },
  {
    id: 'terracotta',
    name: 'Desert Clay',
    group: 'Editorial',
    isDark: false,
    canvasBg: '#FFFBF9',
    headerBg: '#FFF1EB',
    surfaceBg: '#FFE4D6',
    textPrimary: '#431407',
    textMuted: '#9A3412',
    gridLineColor: '#FED7AA',
    hourLineColor: '#FDBA74',
    accentColor: '#C2410C',
    accentText: '#FFFFFF',
    swatchColors: ['#FFFBF9', '#C2410C', '#431407'],
  },
  {
    id: 'monochrome',
    name: 'Monochrome Ink',
    group: 'Utility',
    isDark: true,
    canvasBg: '#121212',
    headerBg: '#1E1E1E',
    surfaceBg: '#262626',
    textPrimary: '#FAFAFA',
    textMuted: '#A3A3A3',
    gridLineColor: '#262626',
    hourLineColor: '#404040',
    accentColor: '#E5E5E5',
    accentText: '#121212',
    swatchColors: ['#121212', '#404040', '#FAFAFA'],
  },
];

export const FONT_OPTIONS: { id: FontChoice; label: string; cssFamily: string }[] = [
  { id: 'jakarta', label: 'Plus Jakarta Sans', cssFamily: "'Plus Jakarta Sans', sans-serif" },
  { id: 'dm-sans', label: 'DM Sans', cssFamily: "'DM Sans', sans-serif" },
  { id: 'manrope', label: 'Manrope', cssFamily: "'Manrope', sans-serif" },
  { id: 'bricolage', label: 'Bricolage Grotesque', cssFamily: "'Bricolage Grotesque', sans-serif" },
  { id: 'lora', label: 'Lora (Serif)', cssFamily: "'Lora', Georgia, serif" },
  { id: 'mono', label: 'JetBrains Mono', cssFamily: "'JetBrains Mono', monospace" },
];

export const CORNER_OPTIONS: { id: CornerStyle; label: string; radiusPx: number }[] = [
  { id: 'sharp', label: 'Sharp', radiusPx: 0 },
  { id: 'subtle', label: 'Subtle', radiusPx: 4 },
  { id: 'rounded', label: 'Rounded', radiusPx: 8 },
  { id: 'pill', label: 'Soft Pill', radiusPx: 14 },
];

export const PAPER_SPECS: Record<PaperSize, { label: string; widthMm: number; heightMm: number }> = {
  a4: { label: 'A4 (210 × 297 mm)', widthMm: 210, heightMm: 297 },
  letter: { label: 'US Letter (8.5 × 11 in)', widthMm: 215.9, heightMm: 279.4 },
  phone: { label: 'Phone Wallpaper (9:16)', widthMm: 108, heightMm: 192 },
};

export function getThemeById(id: ThemeId): ThemeSpec {
  return SCHEDULE_THEMES.find((t) => t.id === id) || SCHEDULE_THEMES[0];
}

export function getFontCss(choice: FontChoice): string {
  return FONT_OPTIONS.find((f) => f.id === choice)?.cssFamily || FONT_OPTIONS[0].cssFamily;
}
