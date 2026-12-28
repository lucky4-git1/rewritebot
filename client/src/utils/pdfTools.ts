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
