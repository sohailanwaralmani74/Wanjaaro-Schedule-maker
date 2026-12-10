import React, { useState } from 'react';
import {
  CalendarPlus,
  Check,
  Download,
  FileJson,
  FileSpreadsheet,
  Image as ImageIcon,
  Link2,
  Printer,
} from 'lucide-react';
import { useScheduleStore } from '../store/ScheduleContext';
import {
  exportScheduleToCsv,
  exportScheduleToIcs,
  exportScheduleToJson,
  exportScheduleToPdf,
  exportScheduleToPng,
  printScheduleSheet,
} from '../utils/exporters';
import { encodeScheduleToShareUrl } from '../utils/storage';

interface ExportBarProps {
  sheetRef: React.RefObject<HTMLDivElement | null>;
}

export const ExportBar: React.FC<ExportBarProps> = ({ sheetRef }) => {
  const { activeSchedule, notifyToast } = useScheduleStore();
  const [busyAction, setBusyAction] = useState<'pdf' | 'png' | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const handlePdf = async () => {
    setBusyAction('pdf');
    try {
      await exportScheduleToPdf(activeSchedule);
      notifyToast('PDF downloaded');
    } catch {
      notifyToast('Could not generate PDF');
    } finally {
      setBusyAction(null);
    }
  };

  const handlePng = async () => {
    if (!sheetRef.current) return;
    setBusyAction('png');
    try {
      await exportScheduleToPng(sheetRef.current, activeSchedule);
      notifyToast('2x PNG image downloaded');
    } catch {
      notifyToast('Could not capture PNG image');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyShareLink = async () => {
    try {
      const url = encodeScheduleToShareUrl(activeSchedule);
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      notifyToast('Share link copied to clipboard');
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      notifyToast('Could not copy share link');
    }
  };

  return (
    <section
      aria-label="Export and share schedule"
      className="no-print bg-white border border-slate-200 rounded-xl px-4 py-3 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3"
    >
      <div>
        <h2 className="text-sm font-bold text-slate-900">Export &amp; Share Your Schedule</h2>
        <p className="text-xs text-slate-500">
          Matches your selected paper size ({activeSchedule.settings.paperSize.toUpperCase()}) and theme.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handlePdf}
          disabled={busyAction === 'pdf'}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          {busyAction === 'pdf' ? 'Generating PDF...' : 'Download PDF'}
        </button>

        <button
          type="button"
          onClick={handlePng}
          disabled={busyAction === 'png'}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ImageIcon className="w-3.5 h-3.5" />
          {busyAction === 'png' ? 'Rendering PNG...' : 'PNG (2x)'}
        </button>

        <button
          type="button"
          onClick={() => printScheduleSheet(activeSchedule)}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" />
          Print
        </button>

        <button
          type="button"
          onClick={() => {
            exportScheduleToCsv(activeSchedule);
            notifyToast('CSV downloaded');
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          CSV
        </button>

        <button
          type="button"
          onClick={() => {
            exportScheduleToIcs(activeSchedule);
            notifyToast('Calendar (.ics) downloaded');
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <CalendarPlus className="w-3.5 h-3.5" />
          ICS
        </button>

        <button
          type="button"
          onClick={handleCopyShareLink}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Link2 className="w-3.5 h-3.5" />}
          {copiedLink ? 'Link Copied' : 'Copy Share Link'}
        </button>

        <button
          type="button"
          onClick={() => {
            exportScheduleToJson(activeSchedule);
            notifyToast('JSON backup saved');
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FileJson className="w-3.5 h-3.5" />
          Save JSON
        </button>
      </div>
    </section>
  );
};
