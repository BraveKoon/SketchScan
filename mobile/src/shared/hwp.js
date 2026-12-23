// SketchScan HWP / HWPX support on top of the @rhwp/core WASM engine.
// Runs wherever there is a DOM canvas: the Electron renderer and the hidden WebView in the iOS app.
// Source of truth lives in /shared; scripts/sync-shared.sh copies it into mobile/ and desktop/.

const HU_PER_PT = 100; // HWPUNIT = 1/7200 inch
const PAPER_PT = { a4: [595.28, 841.89], letter: [612, 792] };
const MARGIN_PT = 24;

/** rhwp asks the host how wide text is; must be registered before the WASM is initialised. */
export function installTextMeasure(scope = globalThis) {
  let ctx = null, last = '';
  scope.measureTextWidth = (font, text) => {
    ctx ??= document.createElement('canvas').getContext('2d');
    if (font !== last) { ctx.font = font; last = font; }
    return ctx.measureText(text).width;
  };
}

export const isHwpName = (name) => /\.hwpx?$/i.test(String(name ?? ''));

function openDocument(HwpDocument, bytes) {
  try {
    return new HwpDocument(bytes);
  } catch (e) {
    const msg = String(e?.message ?? e);
    if (/password|암호|encrypt/i.test(msg)) throw new Error('암호가 걸린 한글 문서는 열 수 없어요. 한글에서 암호를 푼 뒤 다시 시도해 주세요');
    throw new Error('한글 문서를 읽을 수 없어요. 파일이 손상됐거나 지원하지 않는 형식이에요');
  }
}

/**
 * Renders every page of a .hwp/.hwpx file to an image.
 * @param {any} HwpDocument class from @rhwp/core (already initialised)
 * @param {Uint8Array} bytes
 * @param {(page: {canvas: HTMLCanvasElement, index: number, total: number}) => Promise<void>|void} onPage
 * @param {{longestPx?: number}} [options]
 * @returns {Promise<number>} number of pages
 */
export async function renderHwpPages(HwpDocument, bytes, onPage, { longestPx = 2200 } = {}) {
  const doc = openDocument(HwpDocument, bytes);
  try {
    const total = doc.pageCount();
    for (let index = 0; index < total; index++) {
      const info = JSON.parse(doc.getPageInfo(index));
      const scale = longestPx / Math.max(info.width, info.height);
      const canvas = document.createElement('canvas');
      doc.renderPageToCanvas(index, canvas, scale);
      await onPage({ canvas, index, total });
      canvas.width = canvas.height = 0; // free the backing store early (matters on iOS)
    }
    return total;
  } finally {
    doc.free();
  }
}

const must = (json) => {
  const r = JSON.parse(json);
  if (r.ok === false) throw new Error(r.error ?? r.message ?? '한글 문서를 만들지 못했어요');
  return r;
};

/**
 * Builds a .hwpx or .hwp document with one scanned image per page.
 * A document has a single paper orientation: landscape only when every page is landscape.
 * @param {any} HwpDocument
 * @param {Array<{bytes: Uint8Array, width: number, height: number}>} pages JPEG images
 * @param {{format?: 'hwpx'|'hwp', size?: 'a4'|'letter'|'fit', margin?: boolean}} [options]
 * @returns {Uint8Array}
 */
export function buildHwp(HwpDocument, pages, { format = 'hwpx', size = 'a4', margin = true } = {}) {
  if (!pages.length) throw new Error('페이지가 없어요');
  const doc = HwpDocument.createEmpty();
  try {
    doc.createBlankDocument();
    const landscape = pages.every((p) => p.width > p.height);
    const [short, long] = PAPER_PT[size] ?? PAPER_PT.a4;
    const pad = margin && size !== 'fit' ? MARGIN_PT : 0;
    const def = JSON.parse(doc.getPageDef(0));
    const hu = (pt) => Math.round(pt * HU_PER_PT);
    must(doc.setPageDef(0, JSON.stringify({
      ...def, width: hu(short), height: hu(long), landscape,
      marginLeft: hu(pad), marginRight: hu(pad), marginTop: hu(pad), marginBottom: hu(pad),
      marginHeader: 0, marginFooter: 0, marginGutter: 0,
    })));
    const boxW = (landscape ? long : short) - pad * 2;
    const boxH = (landscape ? short : long) - pad * 2;
    // One empty paragraph per page (each starting a new page) anchors one paper-centred picture.
    for (let i = 1; i < pages.length; i++) {
      must(doc.insertParagraph(0, i));
      must(doc.applyParaFormat(0, i, JSON.stringify({ pageBreakBefore: true })));
    }
    pages.forEach((p, i) => {
      const scale = Math.min(boxW / p.width, boxH / p.height);
      const { paraIdx, controlIdx } = must(doc.insertPicture(
        0, i, 0, '', p.bytes, hu(p.width * scale), hu(p.height * scale), p.width, p.height, 'jpg', `스캔 ${i + 1}쪽`));
      // "in front of text" so a full-page picture can never push its own paragraph onto another page
      must(doc.setPictureProperties(0, paraIdx, controlIdx, JSON.stringify({
        treatAsChar: false, textWrap: 'InFrontOfText',
        horzRelTo: 'Paper', vertRelTo: 'Paper', horzAlign: 'Center', vertAlign: 'Center', horzOffset: 0, vertOffset: 0,
      })));
    });
    return format === 'hwp' ? doc.exportHwp() : doc.exportHwpx();
  } finally {
    doc.free();
  }
}
