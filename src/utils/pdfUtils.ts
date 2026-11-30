import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfPagePreview {
  pageNumber: number;
  thumbnailUrl: string;
  width: number;
  height: number;
}

export interface LoadedPdfHandle {
  fileName: string;
  numPages: number;
  doc: pdfjsLib.PDFDocumentProxy;
  previews: PdfPagePreview[];
}

export async function loadPdfDocument(file: File): Promise<LoadedPdfHandle> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const doc = await loadingTask.promise;
  const previews: PdfPagePreview[] = [];

  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const viewport = page.getViewport({ scale: 0.35 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;

    const baseViewport = page.getViewport({ scale: 1 });
    previews.push({
      pageNumber: i,
      thumbnailUrl: canvas.toDataURL('image/jpeg', 0.8),
      width: Math.round(baseViewport.width),
      height: Math.round(baseViewport.height),
    });
  }

  return {
    fileName: file.name,
    numPages: doc.numPages,
    doc,
    previews,
  };
}

export async function renderPdfPageHighRes(
  doc: pdfjsLib.PDFDocumentProxy,
  pageNumber: number,
  targetWidth = 760
): Promise<{ dataUrl: string; width: number; height: number }> {
  const page = await doc.getPage(pageNumber);
  const baseViewport = page.getViewport({ scale: 1 });
  // Render at crisp 2x scale for sharp math text on Retina displays
  const renderScale = Math.min(2.4, Math.max(1.5, (targetWidth * 1.6) / baseViewport.width));
  const viewport = page.getViewport({ scale: renderScale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({ canvasContext: ctx, viewport, canvas }).promise;

  const displayWidth = targetWidth;
  const displayHeight = Math.round((baseViewport.height / baseViewport.width) * displayWidth);

  return {
    dataUrl: canvas.toDataURL('image/png'),
    width: displayWidth,
    height: displayHeight,
  };
}
