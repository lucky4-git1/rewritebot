import React, { useEffect, useRef, useState } from 'react';
import { saveAs } from 'file-saver';
import { Document, Packer, Paragraph, TextRun } from 'docx';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Download,
  FileUp,
  Image as ImageIcon,
  Scissors,
  Trash2,
} from 'lucide-react';
import {
  extractTextFromPdf,
  getPdfPageCount,
  imagesToPdf,
  mergePdfFiles,
  splitPdfFile,
} from '../../utils/pdfTools';

interface PdfItem {
  id: string;
  file: File;
  pages: number | null;
}

export const PdfMergeSplitTool: React.FC = () => {
  const [mode, setMode] = useState<'merge' | 'split'>('merge');
  const [mergeList, setMergeList] = useState<PdfItem[]>([]);
  const [splitFileTarget, setSplitFileTarget] = useState<PdfItem | null>(null);
  const [pageRange, setPageRange] = useState('1-2');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const handleAddMergeFiles = async (fileList: FileList | null) => {
    if (!fileList) return;
    setStatus(null);
    const items: PdfItem[] = [];
    for (const file of Array.from(fileList)) {
      if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) continue;
      const pages = await getPdfPageCount(file).catch(() => null);
      items.push({ id: `${file.name}_${Date.now()}_${Math.random()}`, file, pages });
    }
    setMergeList((prev) => [...prev, ...items]);
  };

  const handleSelectSplitFile = async (fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file) return;
    setStatus(null);
    const pages = await getPdfPageCount(file).catch(() => null);
    setSplitFileTarget({ id: file.name, file, pages });
    if (pages && pages > 1) setPageRange(`1-${Math.min(2, pages)}`);
    else setPageRange('1');
  };

  const moveItem = (idx: number, dir: -1 | 1) => {
    const next = [...mergeList];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setMergeList(next);
  };

  const runMerge = async () => {
    if (mergeList.length < 2) {
      setStatus({ type: 'err', msg: 'Add at least 2 PDF files to merge.' });
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      const res = await mergePdfFiles(mergeList.map((m) => m.file));
      saveAs(res.blob, `rewritebot-merged-${res.pageCount}p.pdf`);
      setStatus({
        type: 'ok',
        msg: `Merged ${mergeList.length} files into 1 PDF (${res.pageCount} pages total).`,
      });
    } catch (e: any) {
      setStatus({ type: 'err', msg: e?.message || 'Failed to merge PDFs.' });
    } finally {
      setBusy(false);
    }
  };

  const runSplit = async () => {
    if (!splitFileTarget) return;
    setBusy(true);
    setStatus(null);
    try {
      const res = await splitPdfFile(splitFileTarget.file, pageRange);
      saveAs(res.blob, `extracted-${res.extractedPages}pages.pdf`);
      setStatus({
        type: 'ok',
        msg: `Extracted ${res.extractedPages} of ${res.totalPages} pages locally.`,
      });
    } catch (e: any) {
      setStatus({ type: 'err', msg: e?.message || 'Failed to extract pages.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {(['merge', 'split'] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setMode(m);
              setStatus(null);
            }}
            style={{
              padding: '8px 16px',
              borderRadius: '10px',
              border: mode === m ? '1px solid #670626' : '1px solid var(--rb-border)',
              background: mode === m ? '#670626' : 'var(--rb-surface-cream)',
              color: mode === m ? '#FAF6EF' : 'var(--rb-text)',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {m === 'merge' ? 'Merge Multiple PDFs' : 'Split / Extract Pages'}
          </button>
        ))}
      </div>

      {mode === 'merge' ? (
        <>
          <label
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              padding: '28px 20px',
              borderRadius: '14px',
              border: '2px dashed var(--rb-border)',
              background: 'var(--rb-surface-cream)',
              cursor: 'pointer',
              textAlign: 'center',
            }}
          >
            <FileUp size={24} color="#670626" />
            <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--rb-text)' }}>
              Click to select PDF files to merge
            </div>
            <div style={{ fontSize: '12px', color: 'var(--rb-text-muted)' }}>
              100% private — PDFs are combined right inside your browser
            </div>
            <input
              type="file"
              accept=".pdf,application/pdf"
              multiple
              onChange={(e) => handleAddMergeFiles(e.target.files)}
              style={{ display: 'none' }}
            />
          </label>

          {mergeList.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {mergeList.map((item, idx) => (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    padding: '10px 14px',
                    borderRadius: '10px',
                    border: '1px solid var(--rb-border)',
                    background: 'var(--rb-surface)',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: '13.5px',
                        fontWeight: 600,
                        color: 'var(--rb-text)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {idx + 1}. {item.file.name}
                    </div>
                    <div style={{ fontSize: '11.5px', color: 'var(--rb-text-muted)' }}>
                      {item.pages ?? '?'} pages • {(item.file.size / 1024).toFixed(1)} KB
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                    <button
                      type="button"
                      onClick={() => moveItem(idx, -1)}
                      disabled={idx === 0}
                      title="Move up"
                      style={{
                        padding: '6px',
                        borderRadius: '6px',
                        border: '1px solid var(--rb-border)',
                        background: 'var(--rb-surface-cream)',
                        color: 'var(--rb-text)',
                        cursor: idx === 0 ? 'not-allowed' : 'pointer',
                      }}
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveItem(idx, 1)}
                      disabled={idx === mergeList.length - 1}
                      title="Move down"
                      style={{
                        padding: '6px',
                        borderRadius: '6px',
                        border: '1px solid var(--rb-border)',
                        background: 'var(--rb-surface-cream)',
                        color: 'var(--rb-text)',
                        cursor: idx === mergeList.length - 1 ? 'not-allowed' : 'pointer',
                      }}
                    >
                      <ArrowDown size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setMergeList((prev) => prev.filter((x) => x.id !== item.id))}
                      title="Remove file"
                      style={{
                        padding: '6px',
                        borderRadius: '6px',
                        border: '1px solid var(--rb-border)',
                        background: 'transparent',
                        color: '#dc2626',
                        cursor: 'pointer',
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}

              <button
                type="button"
                disabled={busy || mergeList.length < 2}
                onClick={runMerge}
                style={{
                  alignSelf: 'flex-start',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '10px 20px',
                  borderRadius: '10px',
                  border: 'none',
                  background: '#670626',
                  color: '#FAF6EF',
                  fontSize: '13.5px',
                  fontWeight: 700,
                  cursor: busy || mergeList.length < 2 ? 'not-allowed' : 'pointer',
                }}
              >
                <Download size={15} />
                <span>{busy ? 'Merging PDFs…' : `Merge ${mergeList.length} PDFs & Download`}</span>
              </button>
            </div>
          )}
        </>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <label
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              padding: '24px 20px',
              borderRadius: '14px',
              border: '2px dashed var(--rb-border)',
              background: 'var(--rb-surface-cream)',
              cursor: 'pointer',
              textAlign: 'center',
            }}
          >
            <Scissors size={22} color="#670626" />
            <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--rb-text)' }}>
              {splitFileTarget
                ? `${splitFileTarget.file.name} (${splitFileTarget.pages ?? '?'} pages)`
                : 'Select a PDF to split or extract pages'}
            </div>
            <input
              type="file"
              accept=".pdf,application/pdf"
              onChange={(e) => handleSelectSplitFile(e.target.files)}
              style={{ display: 'none' }}
            />
          </label>

          {splitFileTarget && (
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: '12px' }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: '1 1 220px' }}>
                <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--rb-text)' }}>
                  Pages or Ranges (e.g. <code>1-3, 5, 7-9</code>)
                </span>
                <input
                  type="text"
                  value={pageRange}
                  onChange={(e) => setPageRange(e.target.value)}
                  style={{
                    padding: '9px 12px',
                    borderRadius: '8px',
                    border: '1px solid var(--rb-border)',
                    background: 'var(--rb-surface)',
                    color: 'var(--rb-text)',
                    fontSize: '13.5px',
                  }}
                />
              </label>

              <button
                type="button"
                disabled={busy || !pageRange.trim()}
                onClick={runSplit}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '10px 18px',
                  borderRadius: '10px',
                  border: 'none',
                  background: '#670626',
                  color: '#FAF6EF',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: busy ? 'wait' : 'pointer',
                }}
              >
                <Download size={14} />
                <span>{busy ? 'Extracting…' : 'Extract Pages PDF'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {status && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: '10px',
            fontSize: '13px',
            fontWeight: 600,
            background: status.type === 'ok' ? 'rgba(22, 163, 74, 0.12)' : 'rgba(220, 38, 38, 0.12)',
            color: status.type === 'ok' ? '#15803d' : '#dc2626',
            border: `1px solid ${status.type === 'ok' ? 'rgba(22, 163, 74, 0.35)' : 'rgba(220, 38, 38, 0.35)'}`,
          }}
        >
          {status.msg}
        </div>
      )}
    </div>
  );
};

export const PdfConverterTool: React.FC<{ onSendToStudio: (text: string) => void }> = ({
  onSendToStudio,
}) => {
  const [extractedText, setExtractedText] = useState('');
  const [meta, setMeta] = useState<{ fileName: string; pages: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setLoading(true);
    setError('');
    try {
      const res = await extractTextFromPdf(file);
      if (!res.text.trim()) {
        setError('This PDF appears to be scanned images with no selectable text layer.');
      }
      setExtractedText(res.text);
      setMeta({ fileName: file.name.replace(/\.pdf$/i, ''), pages: res.pageCount });
    } catch (e: any) {
      setError(e?.message || 'Unable to parse PDF file.');
    } finally {
      setLoading(false);
    }
  };

  const downloadDocx = async () => {
    if (!extractedText.trim()) return;
    const paragraphs = extractedText.split('\n').map(
      (line) =>
        new Paragraph({
          children: [new TextRun({ text: line || ' ', size: 24 })],
          spacing: { after: 180 },
        })
    );
    const doc = new Document({ sections: [{ properties: {}, children: paragraphs }] });
    const blob = await Packer.toBlob(doc);
    saveAs(blob, `${meta?.fileName || 'extracted'}.docx`);
  };

  const downloadTxt = () => {
    if (!extractedText.trim()) return;
    saveAs(
      new Blob([extractedText], { type: 'text/plain;charset=utf-8' }),
      `${meta?.fileName || 'extracted'}.txt`
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <label
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
          padding: '26px 20px',
          borderRadius: '14px',
          border: '2px dashed var(--rb-border)',
          background: 'var(--rb-surface-cream)',
          cursor: 'pointer',
          textAlign: 'center',
        }}
      >
        <FileUp size={24} color="#2563eb" />
        <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--rb-text)' }}>
          {loading ? 'Extracting text from PDF…' : meta ? `${meta.fileName}.pdf (${meta.pages} pages)` : 'Choose a PDF to convert to Word (.docx) or Text'}
        </div>
        <div style={{ fontSize: '12px', color: 'var(--rb-text-muted)' }}>
          Runs locally using WebAssembly/JS — your PDF never leaves your browser
        </div>
        <input
          type="file"
          accept=".pdf,application/pdf"
          onChange={(e) => handleFile(e.target.files?.[0])}
          style={{ display: 'none' }}
        />
      </label>

      {error && (
        <div style={{ padding: '10px 14px', borderRadius: '10px', background: 'rgba(220,38,38,0.1)', color: '#dc2626', fontSize: '13px' }}>
          {error}
        </div>
      )}

      {extractedText && (
        <>
          <textarea
            value={extractedText}
            onChange={(e) => setExtractedText(e.target.value)}
            rows={11}
            style={{
              width: '100%',
              padding: '14px',
              borderRadius: '12px',
              border: '1px solid var(--rb-border)',
              background: 'var(--rb-surface)',
              color: 'var(--rb-text)',
              fontSize: '13.5px',
              lineHeight: 1.6,
              resize: 'vertical',
              fontFamily: 'inherit',
            }}
          />

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
            <button
              type="button"
              onClick={downloadDocx}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '9px 16px',
                borderRadius: '9px',
                border: 'none',
                background: '#2563eb',
                color: '#fff',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <Download size={14} /> Download Word (.docx)
            </button>
            <button
              type="button"
              onClick={downloadTxt}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '9px 16px',
                borderRadius: '9px',
                border: '1px solid var(--rb-border)',
                background: 'var(--rb-surface-cream)',
                color: 'var(--rb-text)',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Download size={14} /> Download .txt
            </button>
            <button
              type="button"
              onClick={() => onSendToStudio(extractedText)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '9px 16px',
                borderRadius: '9px',
                border: 'none',
                background: '#670626',
                color: '#FAF6EF',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <span>Paraphrase / Summarize in Studio</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </>
      )}
    </div>
  );
};

interface ImageItem {
  id: string;
  file: File;
  previewUrl: string;
}

export const ImageToPdfTool: React.FC = () => {
  const [images, setImages] = useState<ImageItem[]>([]);
  const [pageSize, setPageSize] = useState<'fit' | 'a4'>('a4');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const urlsRef = useRef<string[]>([]);

  useEffect(() => {
    return () => {
      urlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const handleAddImages = (fileList: FileList | null) => {
    if (!fileList) return;
    const added: ImageItem[] = [];
    for (const file of Array.from(fileList)) {
      if (!file.type.startsWith('image/')) continue;
      const previewUrl = URL.createObjectURL(file);
      urlsRef.current.push(previewUrl);
      added.push({
        id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl,
      });
    }
    if (added.length === 0) {
      setStatus({ type: 'err', msg: 'Please choose PNG, JPG, or WebP images.' });
      return;
    }
    setImages((prev) => [...prev, ...added]);
    setStatus(null);
  };

  const moveImage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= images.length) return;
    const next = [...images];
    [next[idx], next[target]] = [next[target], next[idx]];
    setImages(next);
  };

  const removeImage = (id: string) => {
    setImages((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((i) => i.id !== id);
    });
  };

  const buildPdf = async () => {
    if (images.length === 0) return;
    setBusy(true);
    setStatus(null);
    try {
      const { blob, pageCount } = await imagesToPdf(
        images.map((i) => i.file),
        pageSize
      );
      saveAs(blob, `rewritebot-images-${Date.now()}.pdf`);
      setStatus({
        type: 'ok',
        msg: `Converted ${pageCount} image(s) into a single ${pageSize === 'a4' ? 'A4' : 'original-size'} PDF!`,
      });
    } catch (e: any) {
      setStatus({ type: 'err', msg: e?.message || 'Failed to build PDF from images.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <label
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
          padding: '24px 16px',
          borderRadius: '14px',
          border: '2px dashed var(--rb-border-strong)',
          background: 'var(--rb-surface-cream)',
          cursor: 'pointer',
          textAlign: 'center',
        }}
      >
        <ImageIcon size={24} color="#2563eb" />
        <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--rb-text)' }}>
          Click to upload PNG, JPG, or WebP screenshots & scans
        </div>
        <div style={{ fontSize: '12px', color: 'var(--rb-text-muted)' }}>
          Reorder pages below and download one combined PDF — processed locally in your browser.
        </div>
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp,image/*"
          multiple
          onChange={(e) => handleAddImages(e.target.files)}
          style={{ display: 'none' }}
        />
      </label>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}>
        <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--rb-text-secondary)' }}>
          Page Size:
        </span>
        {([
          ['a4', 'A4 Portrait (Fit with Margin)'],
          ['fit', 'Exact Image Dimensions'],
        ] as const).map(([key, label]) => {
          const active = pageSize === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setPageSize(key)}
              style={{
                padding: '6px 12px',
                borderRadius: '8px',
                border: active ? '1px solid #670626' : '1px solid var(--rb-border)',
                background: active ? '#670626' : 'var(--rb-surface)',
                color: active ? '#FAF6EF' : 'var(--rb-text)',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {label}
            </button>
          );
        })}
      </div>

      {images.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {images.map((item, idx) => (
            <div
              key={item.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                padding: '8px 12px',
                borderRadius: '10px',
                border: '1px solid var(--rb-border)',
                background: 'var(--rb-surface)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                <img
                  src={item.previewUrl}
                  alt={item.file.name}
                  style={{
                    width: '40px',
                    height: '40px',
                    objectFit: 'cover',
                    borderRadius: '6px',
                    border: '1px solid var(--rb-border)',
                    flexShrink: 0,
                  }}
                />
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: '13px',
                      fontWeight: 600,
                      color: 'var(--rb-text)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {idx + 1}. {item.file.name}
                  </div>
                  <div style={{ fontSize: '11.5px', color: 'var(--rb-text-muted)' }}>
                    {Math.round(item.file.size / 1024)} KB
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                <button
                  type="button"
                  onClick={() => moveImage(idx, -1)}
                  disabled={idx === 0}
                  title="Move up"
                  style={{
                    padding: '6px',
                    borderRadius: '6px',
                    border: '1px solid var(--rb-border)',
                    background: 'var(--rb-surface-cream)',
                    color: 'var(--rb-text)',
                    cursor: idx === 0 ? 'not-allowed' : 'pointer',
                    opacity: idx === 0 ? 0.45 : 1,
                  }}
                >
                  <ArrowUp size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => moveImage(idx, 1)}
                  disabled={idx === images.length - 1}
                  title="Move down"
                  style={{
                    padding: '6px',
                    borderRadius: '6px',
                    border: '1px solid var(--rb-border)',
                    background: 'var(--rb-surface-cream)',
                    color: 'var(--rb-text)',
                    cursor: idx === images.length - 1 ? 'not-allowed' : 'pointer',
                    opacity: idx === images.length - 1 ? 0.45 : 1,
                  }}
                >
                  <ArrowDown size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => removeImage(item.id)}
                  title="Remove"
                  style={{
                    padding: '6px',
                    borderRadius: '6px',
                    border: '1px solid var(--rb-border)',
                    background: 'var(--rb-surface-cream)',
                    color: '#dc2626',
                    cursor: 'pointer',
                  }}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}

          <div>
            <button
              type="button"
              disabled={busy}
              onClick={buildPdf}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 18px',
                borderRadius: '10px',
                border: 'none',
                background: '#670626',
                color: '#FAF6EF',
                fontSize: '13px',
                fontWeight: 700,
                cursor: busy ? 'wait' : 'pointer',
              }}
            >
              <Download size={14} />
              <span>{busy ? 'Generating PDF…' : `Convert ${images.length} Image(s) to PDF`}</span>
            </button>
          </div>
        </div>
      )}

      {status && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: '10px',
            fontSize: '13px',
            fontWeight: 600,
            background: status.type === 'ok' ? 'rgba(22, 163, 74, 0.12)' : 'rgba(220, 38, 38, 0.12)',
            color: status.type === 'ok' ? '#15803d' : '#dc2626',
            border: `1px solid ${status.type === 'ok' ? 'rgba(22, 163, 74, 0.35)' : 'rgba(220, 38, 38, 0.35)'}`,
          }}
        >
          {status.msg}
        </div>
      )}
    </div>
  );
};
