import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { applyFilter, FILTERS, previewFilterCss } from '../src/shared/filters.js';
import { buildPdf, defaultName, safeFileName } from '../src/shared/pdf.js';

// 1x1 white JPEG-free fixtures: a tiny valid PNG and JPEG.
const PNG = Uint8Array.from(Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'));

/** Paper with a left→right shadow gradient and dark "ink" strokes. */
function syntheticPage(w = 160, h = 120) {
  const data = new Uint8ClampedArray(w * h * 4);
  const ink = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const shade = 0.55 + 0.45 * (x / (w - 1)); // 55% → 100% lighting
    const isInk = y % 20 >= 8 && y % 20 < 11 && x > 10 && x < w - 10;
    const v = (isInk ? 45 : 215) * shade;
    const i = (y * w + x) * 4;
    data[i] = data[i + 1] = data[i + 2] = v; data[i + 3] = 255;
    ink.push(isInk);
  }
  return { data, w, h, ink };
}

test('filters list has the four expected ids', () => {
  assert.deepEqual(FILTERS.map((f) => f.id), ['original', 'enhance', 'gray', 'document']);
  assert.equal(previewFilterCss('original'), 'none');
});

test('original leaves pixels untouched', () => {
  const { data, w, h } = syntheticPage();
  const before = Uint8ClampedArray.from(data);
  applyFilter('original', data, w, h);
  assert.deepEqual(data, before);
});

test('document filter removes the shadow: paper → white, ink → black', () => {
  const { data, w, h, ink } = syntheticPage();
  applyFilter('document', data, w, h);
  let paperMin = 255, inkMax = 0, inkCount = 0;
  for (let p = 0; p < w * h; p++) {
    const v = data[p * 4];
    if (ink[p]) { inkMax = Math.max(inkMax, v); inkCount++; }
    else if (p % w > 12 && p % w < w - 12) paperMin = Math.min(paperMin, v);
  }
  assert.ok(inkCount > 0);
  assert.ok(inkMax <= 40, `ink should be near black, got ${inkMax}`);
  assert.ok(paperMin >= 235, `paper (even in shadow) should be near white, got ${paperMin}`);
});

test('gray filter yields equal RGB channels and stretches contrast', () => {
  const { data, w, h } = syntheticPage();
  applyFilter('gray', data, w, h);
  for (let i = 0; i < data.length; i += 4) assert.ok(data[i] === data[i + 1] && data[i + 1] === data[i + 2]);
  assert.ok(Math.max(...data.filter((_, i) => i % 4 === 0)) >= 250);
});

test('enhance keeps alpha opaque and rejects bad buffers', () => {
  const { data, w, h } = syntheticPage();
  applyFilter('enhance', data, w, h);
  assert.ok(data.every((v, i) => i % 4 !== 3 || v === 255));
  assert.throws(() => applyFilter('gray', new Uint8ClampedArray(10), w, h));
});

test('buildPdf makes one page per image with the right sizes', async () => {
  const bytes = await buildPdf([
    { bytes: PNG, type: 'png', width: 100, height: 200 },
    { bytes: PNG, type: 'png', width: 300, height: 100 },
  ], { size: 'a4', title: '테스트' });
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  assert.equal(doc.getPageCount(), 2);
  const [p1, p2] = doc.getPages().map((p) => p.getSize());
  assert.ok(Math.abs(p1.width - 595.28) < 0.01 && Math.abs(p1.height - 841.89) < 0.01, 'portrait A4');
  assert.ok(p2.width > p2.height, 'landscape image → landscape page');
  assert.equal(doc.getTitle(), '테스트');
  assert.equal(doc.getProducer(), 'SketchScan');
});

test('buildPdf "fit" matches the image aspect ratio; letter works; empty throws', async () => {
  const fit = await PDFDocument.load(await buildPdf([{ bytes: PNG, type: 'png', width: 100, height: 400 }], { size: 'fit' }));
  const s = fit.getPage(0).getSize();
  assert.ok(Math.abs(s.height / s.width - 4) < 0.001);
  const letter = await PDFDocument.load(await buildPdf([{ bytes: PNG, type: 'png', width: 100, height: 100 }], { size: 'letter', margin: false }));
  assert.deepEqual([letter.getPage(0).getWidth(), letter.getPage(0).getHeight()], [612, 792]);
  await assert.rejects(() => buildPdf([]));
});

test('file names are sanitized and always end in .pdf', () => {
  assert.equal(safeFileName('내 문서: 1/2?.pdf'), '내 문서_ 1_2_.pdf');
  assert.equal(safeFileName('공문.pdf', 'hwpx'), '공문.hwpx');
  assert.equal(safeFileName('공문.hwp', 'pdf'), '공문.pdf');
  assert.match(safeFileName('   '), /^스캔_\d{4}-\d{2}-\d{2}_\d{4}\.pdf$/);
  assert.equal(defaultName(new Date(2026, 11, 3, 9, 5)), '스캔_2026-12-03_0905');
});

test('renderer pdf-name helper matches shared defaultName', async () => {
  const { defaultName: rendererName } = await import('../src/renderer/pdf-name.js');
  const d = new Date(2026, 0, 9, 23, 59);
  assert.equal(rendererName(d), defaultName(d));
});
