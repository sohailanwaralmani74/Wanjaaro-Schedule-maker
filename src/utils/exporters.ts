import { PAPER_SPECS, getThemeById } from '../constants/themes';
import { DayIndex, ScheduleDocument } from '../types/schedule';
import {
  computeDaySegments,
  DAY_ICS_BYDAY,
  DAY_NAMES_FULL,
  DAY_NAMES_SHORT,
  formatDuration,
  formatMinutes,
  formatTimeRange,
  getBlocksForWeek,
  getContrastText,
  getOrderedDays,
  getTodayIso,
  getWeekDates,
  parseIsoDate,
} from './time';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'schedule'
  );
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [79, 70, 229];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export async function exportScheduleToPdf(doc: ScheduleDocument): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const { settings, blocks, categories } = doc;
  const spec = PAPER_SPECS[settings.paperSize];
  const orientation = settings.paperSize === 'phone' ? 'portrait' : settings.paperOrientation;

  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: settings.paperSize === 'phone' ? [spec.widthMm, spec.heightMm] : settings.paperSize,
  });

  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = settings.paperSize === 'phone' ? 6 : 12;

  const baseTheme = getThemeById(settings.themeId);
  const inkSave = settings.inkSavingMode;
  const bgRgb = inkSave ? ([255, 255, 255] as [number, number, number]) : hexToRgbTuple(baseTheme.canvasBg);
  const textRgb = inkSave ? ([0, 0, 0] as [number, number, number]) : hexToRgbTuple(baseTheme.textPrimary);
  const mutedRgb = inkSave ? ([80, 80, 80] as [number, number, number]) : hexToRgbTuple(baseTheme.textMuted);
  const gridRgb = inkSave ? ([200, 200, 200] as [number, number, number]) : hexToRgbTuple(baseTheme.gridLineColor);
  const headerRgb = inkSave ? ([248, 250, 252] as [number, number, number]) : hexToRgbTuple(baseTheme.headerBg);

  // Page Background
  pdf.setFillColor(...bgRgb);
  pdf.rect(0, 0, pageW, pageH, 'F');

  // Header
  const headerH = settings.paperSize === 'phone' ? 16 : 18;
  pdf.setFillColor(...headerRgb);
  pdf.rect(margin, margin, pageW - margin * 2, headerH, 'F');

  pdf.setTextColor(...textRgb);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(settings.paperSize === 'phone' ? 13 : 16);
  pdf.text(settings.title || 'My Schedule', margin + 3, margin + 7.5);

  if (settings.subtitle) {
    pdf.setTextColor(...mutedRgb);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(settings.paperSize === 'phone' ? 7.5 : 9);
    pdf.text(settings.subtitle, margin + 3, margin + 13);
  }
  if (settings.ownerName) {
    pdf.setTextColor(...mutedRgb);
    pdf.setFontSize(8.5);
    pdf.text(settings.ownerName, pageW - margin - 3, margin + 8, { align: 'right' });
  }

  const orderedDays = getOrderedDays(settings.weekStartsOn, settings.visibleDays);
  const displayedDays =
    settings.viewMode === 'day'
      ? [orderedDays.includes(settings.activeDay) ? settings.activeDay : orderedDays[0]]
      : orderedDays;

  const weekDates = getWeekDates(settings.anchorDate || getTodayIso(), settings.weekStartsOn);
  const weekBlocks = getBlocksForWeek(blocks, weekDates);
  const { segmentsByDay } = computeDaySegments(weekBlocks, displayedDays, Boolean(doc.shiftConfig?.enabled));

  const legendH = settings.showLegend || settings.footerNotes ? 12 : 4;
  const gridTop = margin + headerH + 3;
  const gridBottom = pageH - margin - legendH;
  const timeColW = settings.paperSize === 'phone' ? 12 : 16;
  const dayColHeaderH = 7;
  const gridBodyTop = gridTop + dayColHeaderH;
  const gridBodyH = gridBottom - gridBodyTop;
  const dayAreaW = pageW - margin * 2 - timeColW;
  const dayColW = dayAreaW / displayedDays.length;

  // Day Headers
  pdf.setFillColor(...headerRgb);
  pdf.rect(margin, gridTop, pageW - margin * 2, dayColHeaderH, 'F');
  pdf.setDrawColor(...gridRgb);
  pdf.setLineWidth(0.25);
  pdf.rect(margin, gridTop, pageW - margin * 2, gridBottom - gridTop, 'S');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(settings.paperSize === 'phone' ? 6.5 : 8.5);
  pdf.setTextColor(...textRgb);

  displayedDays.forEach((day, idx) => {
    const x = margin + timeColW + idx * dayColW;
    const label = settings.paperSize === 'phone' || displayedDays.length >= 6 ? DAY_NAMES_SHORT[day] : DAY_NAMES_FULL[day];
    pdf.text(label, x + dayColW / 2, gridTop + 4.8, { align: 'center' });
    pdf.line(x, gridTop, x, gridBottom);
  });

  // Hour Rows
  const totalMins = (settings.endHour - settings.startHour) * 60;
  const mmPerMin = gridBodyH / totalMins;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(settings.paperSize === 'phone' ? 5.5 : 7);
  pdf.setTextColor(...mutedRgb);

  for (let h = settings.startHour; h <= settings.endHour; h++) {
    const y = gridBodyTop + (h - settings.startHour) * 60 * mmPerMin;
    pdf.setDrawColor(...gridRgb);
    pdf.line(margin, y, pageW - margin, y);
    if (h < settings.endHour) {
      pdf.text(formatMinutes(h * 60, settings.timeFormat), margin + timeColW - 1.5, y + 3, { align: 'right' });
    }
  }

  // Blocks
  const radius = settings.cornerStyle === 'sharp' ? 0 : settings.cornerStyle === 'subtle' ? 0.8 : 1.6;
  displayedDays.forEach((day, dayIdx) => {
    const segs = segmentsByDay[day] || [];
    segs.forEach((seg) => {
      const s = Math.max(settings.startHour * 60, seg.startMinutes);
      const e = Math.min(settings.endHour * 60, seg.endMinutes);
      if (e <= s) return;

      const laneW = dayColW / seg.laneCount;
      const x = margin + timeColW + dayIdx * dayColW + seg.laneIndex * laneW + 0.5;
      const w = laneW - 1;
      const y = gridBodyTop + (s - settings.startHour * 60) * mmPerMin + 0.3;
      const h = Math.max(3, (e - s) * mmPerMin - 0.6);

      const cat = categories.find((c) => c.id === seg.block.categoryId) || categories[0];
      const baseHex = seg.block.color || cat.color;
      const blockRgb = inkSave ? ([255, 255, 255] as [number, number, number]) : hexToRgbTuple(baseHex);
      const txtHex = inkSave ? '#000000' : getContrastText(baseHex);
      const txtRgb = hexToRgbTuple(txtHex);

      pdf.setFillColor(...blockRgb);
      pdf.setDrawColor(...(inkSave ? ([0, 0, 0] as [number, number, number]) : blockRgb));
      pdf.setLineWidth(inkSave ? 0.35 : 0.15);
      pdf.roundedRect(x, y, w, h, radius, radius, inkSave ? 'FD' : 'F');

      // Strip non-ASCII emoji safely for Helvetica PDF rendering
      const cleanTitle = seg.block.title.replace(/[^\x20-\x7E]/g, '').trim() || seg.block.title;
      pdf.setTextColor(...txtRgb);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(settings.paperSize === 'phone' ? 5.5 : 7.5);
      const titleLines = pdf.splitTextToSize(cleanTitle, Math.max(4, w - 2));
      pdf.text(titleLines[0] || '', x + 1, y + 3.2);

      if (h >= 7) {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(settings.paperSize === 'phone' ? 4.5 : 6);
        pdf.text(formatTimeRange(seg.startMinutes, seg.endMinutes, settings.timeFormat), x + 1, y + 6.2);
      }
    });
  });

  // Footer Legend & Notes
  const footerY = gridBottom + 5.5;
  if (settings.showLegend) {
    let lx = margin;
    pdf.setFontSize(7.5);
    categories.forEach((cat) => {
      const catName = cat.name.replace(/[^\x20-\x7E]/g, '').trim() || cat.name;
      const rgb = inkSave ? ([0, 0, 0] as [number, number, number]) : hexToRgbTuple(cat.color);
      pdf.setFillColor(...rgb);
      pdf.circle(lx + 1.5, footerY - 1, 1.3, 'F');
      pdf.setTextColor(...textRgb);
      pdf.text(catName, lx + 4, footerY);
      lx += pdf.getTextWidth(catName) + 10;
    });
  }

  if (settings.footerNotes) {
    pdf.setTextColor(...mutedRgb);
    pdf.setFontSize(7.5);
    pdf.text(settings.footerNotes, pageW - margin, footerY, { align: 'right' });
  }

  pdf.save(`${slugify(settings.title)}.pdf`);
}

export async function exportScheduleToPng(element: HTMLElement, doc: ScheduleDocument): Promise<void> {
  const { toPng } = await import('html-to-image');
  const theme = getThemeById(doc.settings.themeId);
  const bg = doc.settings.inkSavingMode ? '#FFFFFF' : theme.canvasBg;

  const dataUrl = await toPng(element, {
    pixelRatio: 2,
    backgroundColor: bg,
    cacheBust: true,
  });

  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `${slugify(doc.settings.title)}-2x.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function exportScheduleToCsv(doc: ScheduleDocument): void {
  const escapeCsv = (val: string) => {
    if (/[",\n]/.test(val)) {
      return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
  };

  const rows: string[] = ['Day,Start,End,Duration,Title,Category,Recurrence,Notes'];
  const ordered = getOrderedDays(doc.settings.weekStartsOn, doc.settings.visibleDays);

  for (const day of ordered) {
    const dayBlocks = doc.blocks
      .filter((b) => b.days.includes(day))
      .sort((a, b) => a.startMinutes - b.startMinutes);

    for (const b of dayBlocks) {
      const cat = doc.categories.find((c) => c.id === b.categoryId)?.name || 'General';
      rows.push(
        [
          DAY_NAMES_FULL[day],
          formatMinutes(b.startMinutes, doc.settings.timeFormat),
          formatMinutes(b.endMinutes, doc.settings.timeFormat) + (b.endMinutes > 1440 ? ' (+1d)' : ''),
          formatDuration(b.endMinutes - b.startMinutes),
          b.title,
          cat,
          b.recurrence,
          b.notes || '',
        ]
          .map(escapeCsv)
          .join(',')
      );
    }
  }

  const blob = new Blob([rows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `${slugify(doc.settings.title)}.csv`);
}

function nextDateForDay(targetDay: DayIndex): Date {
  const now = new Date();
  const diff = (targetDay - now.getDay() + 7) % 7;
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff, 0, 0, 0, 0);
  return d;
}

function formatIcsDateTime(baseDate: Date, totalMinutes: number): string {
  const d = new Date(baseDate.getTime() + totalMinutes * 60 * 1000);
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(
    d.getMinutes()
  )}00`;
}

function escapeIcsText(str: string): string {
  return str.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

export function exportScheduleToIcs(doc: ScheduleDocument): void {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Schedule Builder//Free Online Schedule Maker//EN',
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${escapeIcsText(doc.settings.title || 'Schedule')}`,
  ];

  const stamp = formatIcsDateTime(new Date(), 0) + 'Z';

  for (const b of doc.blocks) {
    if (b.days.length === 0 && !b.specificDate) continue;
    const sortedDays = [...b.days].sort((a, b2) => a - b2);
    const firstDay = sortedDays[0] ?? (0 as DayIndex);
    const baseDate = b.specificDate ? parseIsoDate(b.specificDate) : nextDateForDay(firstDay);
    const dtStart = formatIcsDateTime(baseDate, b.startMinutes);
    const dtEnd = formatIcsDateTime(baseDate, b.endMinutes);
    const catName = doc.categories.find((c) => c.id === b.categoryId)?.name || 'Schedule';

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${b.id}@schedulebuilder.local`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART:${dtStart}`);
    lines.push(`DTEND:${dtEnd}`);
    lines.push(`SUMMARY:${escapeIcsText(b.title)}`);
    lines.push(`CATEGORIES:${escapeIcsText(catName)}`);
    if (b.notes) {
      lines.push(`DESCRIPTION:${escapeIcsText(b.notes)}`);
    }

    if (!b.specificDate) {
      if (b.recurrence === 'daily' || sortedDays.length === 7) {
        lines.push('RRULE:FREQ=DAILY');
      } else if (b.recurrence !== 'none' || sortedDays.length > 1) {
        const byDay = sortedDays.map((d) => DAY_ICS_BYDAY[d]).join(',');
        lines.push(`RRULE:FREQ=WEEKLY;BYDAY=${byDay}`);
      } else {
        lines.push(`RRULE:FREQ=WEEKLY;BYDAY=${DAY_ICS_BYDAY[firstDay]}`);
      }
    }

    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8;' });
  triggerDownload(blob, `${slugify(doc.settings.title)}.ics`);
}

export function exportScheduleToJson(doc: ScheduleDocument): void {
  const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' });
  triggerDownload(blob, `${slugify(doc.settings.title)}.json`);
}

export function printScheduleSheet(doc: ScheduleDocument): void {
  const { paperSize, paperOrientation } = doc.settings;
  const orient = paperSize === 'phone' ? 'portrait' : paperOrientation;
  const pageSizeCss =
    paperSize === 'phone' ? '108mm 192mm' : `${paperSize === 'a4' ? 'A4' : 'letter'} ${orient}`;

  let styleEl = document.getElementById('sb-print-page-size') as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'sb-print-page-size';
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = `@media print { @page { size: ${pageSizeCss}; margin: 8mm; } }`;
  window.print();
}
