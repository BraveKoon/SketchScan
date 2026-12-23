// Runs inside the hidden WebView (see src/HwpHost.tsx). Hermes has no WebAssembly, WKWebView does.
// React Native calls window.hwp.* ; replies go back through ReactNativeWebView.postMessage.
import { gunzipSync } from 'fflate';
import init, { HwpDocument } from '@rhwp/core';
import { buildHwp, installTextMeasure, renderHwpPages } from '../src/shared/hwp.js';

const post = (msg) => window.ReactNativeWebView.postMessage(JSON.stringify(msg));

function fromBase64(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
const toBase64 = (blob) => new Promise((ok, no) => {
  const r = new FileReader();
  r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1));
  r.onerror = () => no(r.error);
  r.readAsDataURL(blob);
});
const guard = (fn) => async (...args) => {
  try { await fn(...args); } catch (e) { post({ type: 'error', message: String(e?.message ?? e) }); }
};

let chunks = [];
const pages = [];
const takeInput = () => { const b = fromBase64(chunks.join('')); chunks = []; return b; };

window.hwp = {
  chunk(b64) { chunks.push(b64); },
  /** Renders the received .hwp/.hwpx, one message per page. */
  render: guard(async () => {
    const total = await renderHwpPages(HwpDocument, takeInput(), async ({ canvas, index, total: n }) => {
      const { width, height } = canvas;
      const blob = await new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('쪽을 그리지 못했어요'))), 'image/jpeg', 0.92));
      post({ type: 'page', index, total: n, width, height, data: await toBase64(blob) });
    });
    post({ type: 'done', total });
  }),
  addPage: guard(async (width, height) => { pages.push({ bytes: takeInput(), width, height }); }),
  build: guard(async (options) => {
    const bytes = buildHwp(HwpDocument, pages.splice(0), options);
    post({ type: 'built', data: await toBase64(new Blob([bytes])) });
  }),
};

guard(async () => {
  installTextMeasure();
  const el = document.getElementById('wasm');
  const wasm = gunzipSync(fromBase64(el.textContent.trim()));
  el.remove();
  await init({ module_or_path: wasm });
  post({ type: 'ready' });
})();
