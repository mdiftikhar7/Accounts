import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, FileDown, X, Loader2 } from 'lucide-react';
import { renderElementToPdf, RenderedPrintResult } from '../utils/pdfExport';

interface ReportPrintButtonProps {
  targetRef: React.RefObject<HTMLElement | null>;
  fileName: string;
  orientation?: 'portrait' | 'landscape' | 'auto';
  label?: string;
  className?: string;
  title?: string;
  isModal?: boolean;
  icon?: React.ReactNode;
}

export const ReportPrintButton: React.FC<ReportPrintButtonProps> = ({
  targetRef,
  fileName,
  orientation = 'auto',
  label = 'Print Report',
  className,
  title = 'Print document or preview print pages',
  isModal = false,
  icon,
}) => {
  const [isPreparing, setIsPreparing] = useState(false);
  const [previewResult, setPreviewResult] = useState<RenderedPrintResult | null>(null);

  const handlePrint = async () => {
    if (isPreparing) return;

    let beforePrintFired = false;
    const onBeforePrint = () => {
      beforePrintFired = true;
    };
    const cleanupModalClass = () => {
      document.body.classList.remove('has-print-modal');
      window.removeEventListener('beforeprint', onBeforePrint);
      window.removeEventListener('afterprint', cleanupModalClass);
    };

    if (isModal) {
      document.body.classList.add('has-print-modal');
    }
    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('afterprint', cleanupModalClass);

    const t0 = performance.now();
    try {
      window.print();
    } catch {
      // Blocked in restricted environment; fallback handled below
    }
    const elapsed = performance.now() - t0;

    if (beforePrintFired || elapsed > 120) {
      // Native browser print dialog opened cleanly
      setTimeout(cleanupModalClass, 1000);
      return;
    }

    // Native print was blocked (e.g. embedded preview iframe without allow-modals).
    // Render crisp A4 print pages in-app with one-click Print-Ready PDF download.
    cleanupModalClass();
    setIsPreparing(true);
    try {
      const rendered = await renderElementToPdf({
        element: targetRef.current,
        fileName,
        orientation,
      });
      setPreviewResult(rendered);
    } catch (err) {
      console.error('Print preview generation failed:', err);
    } finally {
      setIsPreparing(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handlePrint}
        disabled={isPreparing}
        title={title}
        className={
          className ||
          'h-9 inline-flex items-center space-x-1.5 px-3.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer whitespace-nowrap shrink-0'
        }
      >
        {isPreparing ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
        ) : (
          icon || <Printer className="w-4 h-4 shrink-0" />
        )}
        <span>{isPreparing ? 'Preparing...' : label}</span>
      </button>

      {previewResult &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[100] bg-slate-900/75 backdrop-blur-xs flex flex-col">
            {/* Top Preview Bar */}
            <div className="bg-white border-b border-slate-200 px-5 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-sm">
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Printer className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Print Preview ({previewResult.pageDataUrls.length} {previewResult.pageDataUrls.length === 1 ? 'Page' : 'Pages'} &bull; A4 {previewResult.orientation})</span>
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Direct browser printing is restricted inside this preview frame. Click Download PDF to save and print cleanly.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => previewResult.save()}
                  className="h-9 inline-flex items-center space-x-1.5 px-4 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer whitespace-nowrap"
                >
                  <FileDown className="w-4 h-4" />
                  <span>Download PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewResult(null)}
                  className="h-9 inline-flex items-center space-x-1 px-3 border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap"
                >
                  <X className="w-4 h-4" />
                  <span>Close</span>
                </button>
              </div>
            </div>

            {/* Rendered A4 Sheets */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-8 flex flex-col items-center gap-6">
              {previewResult.pageDataUrls.map((url, idx) => (
                <div
                  key={idx}
                  className={`bg-white shadow-2xl border border-slate-300 rounded-sm overflow-hidden ${
                    previewResult.orientation === 'landscape' ? 'max-w-5xl w-full' : 'max-w-3xl w-full'
                  }`}
                >
                  <div className="bg-slate-100 border-b border-slate-200 px-3 py-1 text-[10px] font-mono font-semibold text-slate-500 flex justify-between">
                    <span>{previewResult.fileName}</span>
                    <span>Page {idx + 1} of {previewResult.pageDataUrls.length}</span>
                  </div>
                  <div className="p-4 sm:p-6 bg-white">
                    <img
                      src={url}
                      alt={`Print Page ${idx + 1}`}
                      className="w-full h-auto block"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
