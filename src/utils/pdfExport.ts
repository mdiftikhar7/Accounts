import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';

export interface PdfExportOptions {
  element: HTMLElement | null;
  fileName: string;
  orientation?: 'portrait' | 'landscape' | 'auto';
  marginMm?: number;
}

export interface RenderedPrintResult {
  pdf: jsPDF;
  fileName: string;
  orientation: 'portrait' | 'landscape';
  pageDataUrls: string[];
  save: () => void;
}

export function sanitizePdfFileName(rawName: string): string {
  const cleaned = rawName
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_+/g, '_');
  const base = cleaned || 'FinTrix_Document';
  return base.toLowerCase().endsWith('.pdf') ? base : `${base}.pdf`;
}

export async function renderElementToPdf({
  element,
  fileName,
  orientation = 'auto',
  marginMm = 10,
}: PdfExportOptions): Promise<RenderedPrintResult> {
  const target =
    element || (document.querySelector('.print-container') as HTMLElement | null);

  if (!target) {
    throw new Error('Printable content container was not found.');
  }

  // Wait for fonts to finish loading so text metrics and Bengali glyphs are sharp
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed cleanly if font readiness check fails
    }
  }

  // Determine optimal unclipped desktop width for capture
  const tableEl = target.querySelector('table');
  const intrinsicWidth = Math.max(
    target.scrollWidth,
    target.offsetWidth,
    tableEl ? tableEl.scrollWidth + 48 : 0,
    820
  );

  const resolvedOrientation: 'portrait' | 'landscape' =
    orientation === 'auto'
      ? intrinsicWidth > 980
        ? 'landscape'
        : 'portrait'
      : orientation;

  const captureWidth =
    resolvedOrientation === 'landscape'
      ? Math.max(intrinsicWidth, 1140)
      : Math.max(intrinsicWidth, 820);

  const captureScale = 2;
  let capturedRowBottomsCssPx: number[] = [];

  const canvas = await html2canvas(target, {
    scale: captureScale,
    useCORS: true,
    allowTaint: false,
    backgroundColor: '#ffffff',
    logging: false,
    width: captureWidth,
    windowWidth: Math.max(captureWidth + 80, 1280),
    ignoreElements: (el) => {
      if (!(el instanceof HTMLElement)) return false;
      return el.classList.contains('no-print');
    },
    onclone: (_clonedDoc, clonedEl) => {
      // Force clean print-paper styling on cloned root
      clonedEl.style.width = `${captureWidth}px`;
      clonedEl.style.maxWidth = 'none';
      clonedEl.style.margin = '0';
      clonedEl.style.boxShadow = 'none';
      clonedEl.style.border = 'none';
      clonedEl.style.borderRadius = '0';
      clonedEl.style.backgroundColor = '#ffffff';
      if (!clonedEl.style.padding) {
        clonedEl.style.padding = '16px';
      }

      // Remove modal centering/max-height constraints if any parent clips content
      if (clonedEl.parentElement) {
        clonedEl.parentElement.style.overflow = 'visible';
        clonedEl.parentElement.style.maxHeight = 'none';
      }

      // Reveal print-only elements inside the cloned subtree
      clonedEl.querySelectorAll<HTMLElement>('.print-only').forEach((el) => {
        el.style.display = 'block';
      });
      clonedEl.querySelectorAll<HTMLElement>('[class*="print:block"]').forEach((el) => {
        el.classList.remove('hidden');
        el.style.display = 'block';
      });

      // Unclip horizontal scroll containers so full tables render cleanly
      clonedEl.querySelectorAll<HTMLElement>('.overflow-x-auto, .overflow-auto').forEach((scrollBox) => {
        scrollBox.style.overflow = 'visible';
        scrollBox.style.maxWidth = 'none';
      });

      // Record row bottom coordinates relative to clonedEl for clean page breaks
      try {
        const rootRect = clonedEl.getBoundingClientRect();
        if (rootRect.height > 0) {
          const breakSet = new Set<number>();
          clonedEl.querySelectorAll<HTMLElement>('tr, .print-signatures').forEach((row) => {
            const r = row.getBoundingClientRect();
            const bottomRel = Math.round(r.bottom - rootRect.top);
            if (bottomRel > 0) {
              breakSet.add(bottomRel);
            }
          });
          capturedRowBottomsCssPx = Array.from(breakSet).sort((a, b) => a - b);
        }
      } catch {
        capturedRowBottomsCssPx = [];
      }
    },
  });

  if (!canvas || canvas.width === 0 || canvas.height === 0) {
    throw new Error('Failed to render printable document into PDF canvas.');
  }

  const pdf = new jsPDF({
    orientation: resolvedOrientation,
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidthMm = pdf.internal.pageSize.getWidth();
  const pageHeightMm = pdf.internal.pageSize.getHeight();
  const usableWidthMm = pageWidthMm - marginMm * 2;
  const usableHeightMm = pageHeightMm - marginMm * 2;

  const canvasScaleRatio = canvas.width / captureWidth;
  const safeBreakCanvasYs = capturedRowBottomsCssPx
    .map((cssY) => Math.round(cssY * canvasScaleRatio))
    .filter((y) => y > 0 && y < canvas.height);

  const maxSliceCanvasPx = Math.max(
    1,
    Math.floor((usableHeightMm / usableWidthMm) * canvas.width)
  );

  const pageDataUrls: string[] = [];
  let cursorY = 0;
  let pageIndex = 0;

  while (cursorY < canvas.height) {
    if (pageIndex > 0) {
      pdf.addPage();
    }

    const idealEndY = cursorY + maxSliceCanvasPx;
    let endY = Math.min(canvas.height, idealEndY);

    if (endY < canvas.height && safeBreakCanvasYs.length > 0) {
      const minAcceptableBreakY = cursorY + Math.floor(maxSliceCanvasPx * 0.4);
      let bestBreakY = -1;
      for (const candidateY of safeBreakCanvasYs) {
        if (candidateY >= minAcceptableBreakY && candidateY <= idealEndY) {
          bestBreakY = candidateY;
        } else if (candidateY > idealEndY) {
          break;
        }
      }
      if (bestBreakY > cursorY) {
        endY = bestBreakY;
      }
    }

    const sliceHeightPx = Math.max(1, endY - cursorY);

    const sliceCanvas = document.createElement('canvas');
    sliceCanvas.width = canvas.width;
    sliceCanvas.height = sliceHeightPx;

    const ctx = sliceCanvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context for PDF page slicing.');
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
    ctx.drawImage(
      canvas,
      0,
      cursorY,
      canvas.width,
      sliceHeightPx,
      0,
      0,
      canvas.width,
      sliceHeightPx
    );

    const sliceDataUrl = sliceCanvas.toDataURL('image/png');
    pageDataUrls.push(sliceDataUrl);

    const sliceHeightMm = (sliceHeightPx / canvas.width) * usableWidthMm;

    pdf.addImage(
      sliceDataUrl,
      'PNG',
      marginMm,
      marginMm,
      usableWidthMm,
      sliceHeightMm,
      undefined,
      'FAST'
    );

    cursorY = endY;
    pageIndex += 1;
  }

  const safeName = sanitizePdfFileName(fileName);

  return {
    pdf,
    fileName: safeName,
    orientation: resolvedOrientation,
    pageDataUrls,
    save: () => {
      pdf.save(safeName);
    },
  };
}

export async function downloadElementAsPdf(options: PdfExportOptions): Promise<void> {
  const result = await renderElementToPdf(options);
  result.save();
}
