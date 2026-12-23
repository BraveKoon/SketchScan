// Packs the HWP engine (@rhwp/core JS + gzipped WASM) into one offline HTML file for the iOS WebView.
// Runs on `npm install` / `npm ci`; the output (~15 MB) is not committed.
import { build } from 'esbuild';
import { gzipSync } from 'node:zlib';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = new URL('..', import.meta.url);
const { outputFiles } = await build({
  entryPoints: [fileURLToPath(new URL('hwp-engine/entry.js', root))],
  bundle: true, minify: true, write: false, format: 'iife', target: 'safari16',
  define: { 'import.meta.url': '"file:///"' }, legalComments: 'none',
});
const js = outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const wasm = await readFile(createRequire(import.meta.url).resolve('@rhwp/core/rhwp_bg.wasm'));
// the engine's licence texts travel with it into the app
const pkg = new URL('.', pathToFileURL(createRequire(import.meta.url).resolve('@rhwp/core/rhwp_bg.wasm')));
const notices = (await Promise.all(['LICENSE', 'notices/THIRD_PARTY_LICENSES.md'].map((f) => readFile(new URL(f, pkg), 'utf8'))))
  .join('\n\n').replace(/<\/script/gi, '<\\/script');
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"></head><body>
<script type="application/octet-stream" id="wasm">${gzipSync(wasm, { level: 9 }).toString('base64')}</script>
<script type="text/plain" id="licenses">${notices}</script>
<script>${js}</script></body></html>`;
await mkdir(new URL('assets/generated/', root), { recursive: true });
await writeFile(new URL('assets/generated/hwp-engine.html', root), html);
console.log(`hwp-engine.html ${(html.length / 1024 / 1024).toFixed(1)} MB`);
