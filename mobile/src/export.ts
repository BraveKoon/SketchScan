import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { toByteArray as decodeBase64 } from 'base64-js';
import * as jpeg from 'jpeg-js';
import { applyFilter } from './shared/filters';
import type { HwpHandle } from './HwpHost';
import { buildPdf, safeFileName } from './shared/pdf';
import type { ExportSettings, Quality, ScanPage } from './types';

/** Longest edge (px) and JPEG quality per quality level. Filtering runs in JS, so keep it moderate. */
const QUALITY: Record<Quality, { maxDim: number; jpeg: number }> = {
  small: { maxDim: 1200, jpeg: 0.6 },
  normal: { maxDim: 1700, jpeg: 0.75 },
  high: { maxDim: 2400, jpeg: 0.88 },
};

const tick = () => new Promise<void>((r) => setTimeout(r, 0));

async function renderPage(page: ScanPage, q: { maxDim: number; jpeg: number }) {
  const swap = page.rotation % 180 !== 0;
  const w = swap ? page.height : page.width;
  const h = swap ? page.width : page.height;
  const ctx = ImageManipulator.manipulate(page.uri);
  if (page.rotation) ctx.rotate(page.rotation);
  const longest = Math.max(w, h);
  if (longest > q.maxDim) {
    ctx.resize(w >= h ? { width: Math.round((w * q.maxDim) / longest) } : { height: q.maxDim });
  }
  const ref = await ctx.renderAsync();
  const out = await ref.saveAsync({ format: SaveFormat.JPEG, compress: q.jpeg, base64: true });
  let bytes = decodeBase64(out.base64 ?? '');
  if (page.filter !== 'original') {
    const raw = jpeg.decode(bytes, { useTArray: true, formatAsRGBA: true });
    applyFilter(page.filter, raw.data, raw.width, raw.height);
    bytes = new Uint8Array(jpeg.encode({ data: raw.data, width: raw.width, height: raw.height }, Math.round(q.jpeg * 100)).data);
    return { bytes, width: raw.width, height: raw.height };
  }
  return { bytes, width: out.width, height: out.height };
}

/** Renders every page (rotation + filter + resize) and assembles the PDF or HWP/HWPX bytes. */
export async function exportDoc(
  hwp: HwpHandle | null,
  pages: ScanPage[],
  settings: ExportSettings,
  onProgress: (done: number, total: number) => void,
): Promise<{ bytes: Uint8Array; fileName: string }> {
  const q = QUALITY[settings.quality];
  const rendered = [];
  for (let i = 0; i < pages.length; i++) {
    onProgress(i, pages.length);
    await tick(); // let React paint the progress before the next heavy step
    rendered.push({ ...(await renderPage(pages[i], q)), type: 'jpg' as const });
  }
  onProgress(pages.length, pages.length);
  const fileName = safeFileName(settings.name, settings.format);
  if (settings.format !== 'pdf') {
    if (!hwp) throw new Error('한글 엔진이 준비되지 않았어요');
    return { bytes: await hwp.build(rendered, { format: settings.format, size: settings.size, margin: settings.margin }), fileName };
  }
  const bytes = await buildPdf(rendered, { size: settings.size, margin: settings.margin, title: fileName.replace(/\.pdf$/i, '') });
  return { bytes, fileName };
}
