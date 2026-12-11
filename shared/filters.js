// SketchScan scan filters — pure pixel math on RGBA buffers (no DOM / React Native deps).
// Source of truth lives in /shared; scripts/sync-shared.sh copies it into mobile/ and desktop/.

/** @type {ReadonlyArray<{id: 'original'|'enhance'|'gray'|'document', label: string, hint: string}>} */
export const FILTERS = [
  { id: 'original', label: '원본', hint: '찍은 그대로' },
  { id: 'enhance', label: '선명하게', hint: '밝기·대비 자동 보정' },
  { id: 'gray', label: '흑백', hint: '그레이스케일' },
  { id: 'document', label: '문서', hint: '그림자 제거, 글자 또렷하게' },
];

const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const luma = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;

/** Finds the value below which `fraction` of the luminance histogram lies. */
function percentile(hist, total, fraction) {
  const target = total * fraction;
  let acc = 0;
  for (let i = 0; i < 256; i++) {
    acc += hist[i];
    if (acc >= target) return i;
  }
  return 255;
}

function lumaHistogram(data) {
  const hist = new Uint32Array(256);
  for (let i = 0; i < data.length; i += 4) {
    hist[Math.round(luma(data[i], data[i + 1], data[i + 2]))]++;
  }
  return hist;
}

/** Stretches levels so the darkest 1% maps to 0 and the brightest 2% maps to 255. */
function autoLevelsLut(data) {
  const total = data.length / 4;
  const hist = lumaHistogram(data);
  let lo = percentile(hist, total, 0.01);
  let hi = percentile(hist, total, 0.98);
  if (hi - lo < 32) { lo = Math.max(0, lo - 16); hi = Math.min(255, hi + 16); }
  const lut = new Uint8ClampedArray(256);
  const span = Math.max(1, hi - lo);
  for (let i = 0; i < 256; i++) lut[i] = clamp(((i - lo) * 255) / span);
  return lut;
}

function enhance(data) {
  const lut = autoLevelsLut(data);
  for (let i = 0; i < data.length; i += 4) {
    const r = lut[data[i]], g = lut[data[i + 1]], b = lut[data[i + 2]];
    const y = luma(r, g, b);
    // mild saturation boost keeps colour pages (receipts, photos) lively
    data[i] = clamp(y + (r - y) * 1.15);
    data[i + 1] = clamp(y + (g - y) * 1.15);
    data[i + 2] = clamp(y + (b - y) * 1.15);
  }
}

function toGrayPlane(data, width, height) {
  const gray = new Uint8ClampedArray(width * height);
  for (let p = 0, i = 0; p < gray.length; p++, i += 4) gray[p] = luma(data[i], data[i + 1], data[i + 2]);
  return gray;
}

function writeGray(data, gray) {
  for (let p = 0, i = 0; p < gray.length; p++, i += 4) {
    data[i] = data[i + 1] = data[i + 2] = gray[p];
    data[i + 3] = 255;
  }
}

function grayscale(data, width, height) {
  const gray = toGrayPlane(data, width, height);
  const hist = new Uint32Array(256);
  for (let p = 0; p < gray.length; p++) hist[gray[p]]++;
  let lo = percentile(hist, gray.length, 0.01);
  let hi = percentile(hist, gray.length, 0.98);
  if (hi - lo < 32) { lo = Math.max(0, lo - 16); hi = Math.min(255, hi + 16); }
  const span = Math.max(1, hi - lo);
  for (let p = 0; p < gray.length; p++) gray[p] = clamp(((gray[p] - lo) * 255) / span);
  writeGray(data, gray);
}

/** Box-blurred local mean via an integral image (O(n), independent of radius). */
function localMean(gray, width, height, radius) {
  const w1 = width + 1;
  const integral = new Uint32Array(w1 * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      row += gray[y * width + x];
      integral[(y + 1) * w1 + (x + 1)] = integral[y * w1 + (x + 1)] + row;
    }
  }
  const mean = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - radius), y1 = Math.min(height, y + radius + 1);
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - radius), x1 = Math.min(width, x + radius + 1);
      const sum = integral[y1 * w1 + x1] - integral[y0 * w1 + x1] - integral[y1 * w1 + x0] + integral[y0 * w1 + x0];
      mean[y * width + x] = sum / ((x1 - x0) * (y1 - y0));
    }
  }
  return mean;
}

/**
 * "Document" mode: divides each pixel by its local background so uneven lighting and
 * shadows disappear, then pushes paper to white and ink to black.
 */
function document(data, width, height) {
  const gray = toGrayPlane(data, width, height);
  const radius = Math.max(6, Math.round(Math.min(width, height) / 20));
  const mean = localMean(gray, width, height, radius);
  for (let p = 0; p < gray.length; p++) {
    // clamp the background estimate so large dark areas stay dark instead of turning white
    const bg = Math.max(mean[p], 110);
    gray[p] = 255 * smoothstep(0.62, 0.92, gray[p] / bg);
  }
  writeGray(data, gray);
}

/**
 * Applies a filter in place and returns the same buffer.
 * @param {'original'|'enhance'|'gray'|'document'} id
 * @param {Uint8ClampedArray | Uint8Array} data RGBA pixels, length = width*height*4
 */
export function applyFilter(id, data, width, height) {
  if (data.length !== width * height * 4) throw new Error('pixel buffer does not match width*height*4');
  if (id === 'enhance') enhance(data);
  else if (id === 'gray') grayscale(data, width, height);
  else if (id === 'document') document(data, width, height);
  return data;
}

/**
 * Approximate CSS/React-Native `filter` string for instant previews
 * (the real pixel filter above runs only when exporting).
 */
export function previewFilterCss(id) {
  switch (id) {
    case 'enhance': return 'contrast(1.2) brightness(1.06) saturate(1.1)';
    case 'gray': return 'grayscale(1) contrast(1.15)';
    case 'document': return 'grayscale(1) contrast(1.9) brightness(1.12)';
    default: return 'none';
  }
}
