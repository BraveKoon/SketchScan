// Loads the 30 MB HWP engine only when a Hangul document is actually opened or exported.
import { buildHwp, installTextMeasure, renderHwpPages } from '../shared/hwp.js';

let loading = null;
function engine() {
  loading ??= (async () => {
    const [rhwp, wasm] = await Promise.all([
      import('../../node_modules/@rhwp/core/rhwp.js'),
      window.sketchscan.hwpWasm(),
    ]);
    installTextMeasure();
    await rhwp.default({ module_or_path: wasm });
    return rhwp.HwpDocument;
  })();
  loading.catch(() => { loading = null; });
  return loading;
}

export const readHwp = async (bytes, onPage) => renderHwpPages(await engine(), bytes, onPage);
export const makeHwp = async (pages, options) => buildHwp(await engine(), pages, options);
