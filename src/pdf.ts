import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { PageText } from './compare';

GlobalWorkerOptions.workerSrc = workerUrl;
export const maxBytes = 10 * 1024 * 1024;
const maxPages = 30;
const maxChars = 100_000;

export async function readPdf(file: File): Promise<PageText[]> {
  if (!file.size || file.size > maxBytes) throw new Error('Choose a non-empty PDF no larger than 10 MB.');
  const raw = await file.arrayBuffer();
  if (!new TextDecoder().decode(raw.slice(0, 1024)).includes('%PDF-')) throw new Error('This file does not have a PDF header.');
  const task = getDocument({
    data: raw, stopAtErrors: true,
    disableFontFace: true, useSystemFonts: false, useWasm: false,
    isOffscreenCanvasSupported: false, isImageDecoderSupported: false,
  });
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Text extraction took too long. Try a smaller PDF.')), 12_000);
  });
  const extract = async () => {
    const pdf = await task.promise;
    if (pdf.numPages > maxPages) throw new Error('This demo supports up to 30 pages.');
    const pages: PageText[] = [];
    let total = 0;
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const content = await page.getTextContent({ disableNormalization: true });
      const lines: string[] = [];
      let line = '';
      let baseline: number | undefined;
      for (const item of content.items) {
        if (!('str' in item)) continue;
        total += item.str.length + 1;
        if (total > maxChars) throw new Error('The extracted text exceeds the 100,000-character limit.');
        const [a, b, c, , , y] = item.transform;
        const horizontal = Math.abs(b) < 0.01 && Math.abs(c) < 0.01;
        if (item.str && line && horizontal && baseline !== undefined &&
            Math.abs(y - baseline) > Math.max(2, Math.abs(a) * 0.45)) {
          lines.push(line);
          line = '';
        }
        line += item.str;
        if (item.str) baseline = horizontal ? y : undefined;
        if (item.hasEOL) {
          lines.push(line);
          line = '';
          baseline = undefined;
        }
      }
      if (line) lines.push(line);
      pages.push({ page: n, lines });
      page.cleanup();
    }
    return pages;
  };
  try {
    return await Promise.race([extract(), timeout]);
  } finally {
    clearTimeout(timer!);
    await task.destroy().catch(() => undefined);
  }
}
