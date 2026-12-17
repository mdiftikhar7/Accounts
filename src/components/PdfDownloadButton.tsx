import React, { useState } from 'react';
import { FileDown, Loader2 } from 'lucide-react';
import { downloadElementAsPdf } from '../utils/pdfExport';

interface PdfDownloadButtonProps {
  targetRef: React.RefObject<HTMLElement | null>;
  fileName: string;
  orientation?: 'portrait' | 'landscape' | 'auto';
  label?: string;
  className?: string;
  title?: string;
  disabled?: boolean;
}

export const PdfDownloadButton: React.FC<PdfDownloadButtonProps> = ({
  targetRef,
  fileName,
  orientation = 'auto',
  label = 'Download PDF',
  className,
  title = 'Download as PDF file',
  disabled = false,
}) => {
  const [isExporting, setIsExporting] = useState(false);

  const handleDownloadPdf = async () => {
    if (isExporting || disabled) return;
    setIsExporting(true);
    try {
      await downloadElementAsPdf({
        element: targetRef.current,
        fileName,
        orientation,
      });
    } catch (err) {
      console.error('PDF export failed:', err);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleDownloadPdf}
      disabled={isExporting || disabled}
      title={title}
      className={
        className ||
        'h-9 inline-flex items-center space-x-1.5 px-3.5 bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer whitespace-nowrap shrink-0'
      }
    >
      {isExporting ? (
        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
      ) : (
        <FileDown className="w-4 h-4 shrink-0" />
      )}
      <span>{isExporting ? 'Generating...' : label}</span>
    </button>
  );
};
