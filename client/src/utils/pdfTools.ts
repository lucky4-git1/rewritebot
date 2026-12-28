import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export async function getPdfPageCount(file: File): Promise<number> {
  const bytes = await file.arrayBuffer();
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  return doc.getPageCount();
}

export async function mergePdfFiles(
  files: File[]
): Promise<{ blob: Blob; pageCount: number }> {
  if (files.length === 0) {
    throw new Error('Select at least one PDF file to merge.');
  }

  const merged = await PDFDocument.create();
  for (const file of files) {
    const bytes = await file.arrayBuffer();
    const src = await PDFDocument.load(bytes);
    const copied = await merged.copyPages(src, src.getPageIndices());
    copied.forEach((p) => merged.addPage(p));
  }

  const outBytes = await merged.save();
  const safeBuffer = new Uint8Array(outBytes);
  return {
    blob: new Blob([safeBuffer], { type: 'application/pdf' }),
    pageCount: merged.getPageCount(),
  };
}

export function parsePageRangeSpec(spec: string, totalPages: number): number[] {
  const indices = new Set<number>();
  const parts = spec
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  for (const part of parts) {
    const rangeMatch = /^(\d+)\s*-\s*(\d+)$/.exec(part);
    if (rangeMatch) {
      const start = Math.max(1, parseInt(rangeMatch[1], 10));
      const end = Math.min(totalPages, parseInt(rangeMatch[2], 10));
      if (start <= end) {
        for (let p = start; p <= end; p++) indices.add(p - 1);
      }
      continue;
    }
    const single = parseInt(part, 10);
    if (Number.isFinite(single) && single >= 1 && single <= totalPages) {
      indices.add(single - 1);
    }
  }

  return Array.from(indices).sort((a, b) => a - b);
}

export async function splitPdfFile(
  file: File,
  pageRangeSpec: string
): Promise<{ blob: Blob; extractedPages: number; totalPages: number }> {
  const bytes = await file.arrayBuffer();
  const src = await PDFDocument.load(bytes);
  const totalPages = src.getPageCount();
  const selectedIndices = parsePageRangeSpec(pageRangeSpec, totalPages);

  if (selectedIndices.length === 0) {
    throw new Error(`No valid pages matched "${pageRangeSpec}" (PDF has ${totalPages} pages).`);
  }

  const outDoc = await PDFDocument.create();
  const copied = await outDoc.copyPages(src, selectedIndices);
  copied.forEach((p) => outDoc.addPage(p));

  const outBytes = await outDoc.save();
  const safeBuffer = new Uint8Array(outBytes);
  return {
    blob: new Blob([safeBuffer], { type: 'application/pdf' }),
    extractedPages: selectedIndices.length,
    totalPages,
  };
}

export async function extractTextFromPdf(
  file: File
): Promise<{ text: string; pageCount: number }> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjsLib.getDocument({ data: bytes });
  const pdf = await loadingTask.promise;

  const pageTexts: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const lines = content.items
      .map((item: any) => (typeof item?.str === 'string' ? item.str : ''))
      .filter(Boolean)
      .join(' ')
      .replace(/\s{2,}/g, ' ')
      .trim();
    if (lines) {
      pageTexts.push(lines);
    }
  }

  return {
    text: pageTexts.join('\n\n'),
    pageCount: pdf.numPages,
  };
}

async function imageFileToPngBytes(file: File): Promise<Uint8Array> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Failed to encode image as PNG'))), 'image/png');
  });
  return new Uint8Array(await blob.arrayBuffer());
}

export async function imagesToPdf(
  files: File[],
  pageSize: 'fit' | 'a4' = 'fit'
): Promise<{ blob: Blob; pageCount: number }> {
  if (files.length === 0) {
    throw new Error('Select at least one image (PNG, JPG, WebP) to convert.');
  }

  const doc = await PDFDocument.create();
  const A4_W = 595.28;
  const A4_H = 841.89;
  const MARGIN = 28;

  for (const file of files) {
    const raw = new Uint8Array(await file.arrayBuffer());
    const lowerName = file.name.toLowerCase();
    const isJpg = file.type === 'image/jpeg' || lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg');
    const isPng = file.type === 'image/png' || lowerName.endsWith('.png');

    const img = isJpg
      ? await doc.embedJpg(raw)
      : isPng
      ? await doc.embedPng(raw)
      : await doc.embedPng(await imageFileToPngBytes(file));

    if (pageSize === 'fit') {
      const page = doc.addPage([img.width, img.height]);
      page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
    } else {
      const page = doc.addPage([A4_W, A4_H]);
      const maxW = A4_W - MARGIN * 2;
      const maxH = A4_H - MARGIN * 2;
      const scale = Math.min(maxW / img.width, maxH / img.height, 1);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      page.drawImage(img, {
        x: (A4_W - drawW) / 2,
        y: (A4_H - drawH) / 2,
        width: drawW,
        height: drawH,
      });
    }
  }

  const outBytes = await doc.save();
  return {
    blob: new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' }),
    pageCount: doc.getPageCount(),
  };
}
