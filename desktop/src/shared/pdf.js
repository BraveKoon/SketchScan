// SketchScan PDF assembly — turns already-processed page images into one PDF.
// Source of truth lives in /shared; scripts/sync-shared.sh copies it into mobile/ and desktop/.
import { PDFDocument } from 'pdf-lib';

/** Page sizes in PDF points (1/72 inch), portrait. */
export const PAGE_SIZES = {
  a4: [595.28, 841.89],
  letter: [612, 792],
};

const MARGIN_PT = 24;

/**
 * @param {Array<{bytes: Uint8Array, width: number, height: number, type?: 'jpg'|'png'}>} pages
 * @param {{size?: 'a4'|'letter'|'fit', margin?: boolean, title?: string}} [options]
 * @returns {Promise<Uint8Array>}
 */
export async function buildPdf(pages, options = {}) {
  if (!pages.length) throw new Error('페이지가 없어요');
  const { size = 'a4', margin = true, title } = options;
  const doc = await PDFDocument.create();
  doc.setProducer('SketchScan');
  doc.setCreator('SketchScan');
  if (title) doc.setTitle(title);

  for (const p of pages) {
    const image = p.type === 'png' ? await doc.embedPng(p.bytes) : await doc.embedJpg(p.bytes);
    const landscape = p.width > p.height;
    let pageW, pageH;
    if (size === 'fit') {
      pageW = 595.28;
      pageH = (595.28 * p.height) / p.width;
    } else {
      const [w, h] = PAGE_SIZES[size] ?? PAGE_SIZES.a4;
      [pageW, pageH] = landscape ? [h, w] : [w, h];
    }
    const pad = size === 'fit' ? 0 : margin ? MARGIN_PT : 0;
    const scale = Math.min((pageW - pad * 2) / p.width, (pageH - pad * 2) / p.height);
    const w = p.width * scale, h = p.height * scale;
    const page = doc.addPage([pageW, pageH]);
    page.drawImage(image, { x: (pageW - w) / 2, y: (pageH - h) / 2, width: w, height: h });
  }
  return doc.save();
}

const pad2 = (n) => String(n).padStart(2, '0');

/** "스캔_2026-12-11_1430" */
export function defaultName(date = new Date()) {
  return `스캔_${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}_${pad2(date.getHours())}${pad2(date.getMinutes())}`;
}

/** Makes a user-typed name safe as a file name and guarantees the wanted extension. */
export function safeFileName(name, ext = 'pdf') {
  const base = String(name ?? '').replace(/\.(pdf|hwpx?)$/i, '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim().slice(0, 80);
  return `${base || defaultName()}.${ext}`;
}
