import { FILTERS, applyFilter } from '../shared/filters.js';
import { isHwpName } from '../shared/hwp.js';
import { makeHwp, readHwp } from './hwp-engine.js';
import { defaultName } from './pdf-name.js';

const $ = (id) => document.getElementById(id);
const QUALITY = { small: { maxDim: 1300, jpeg: 0.6 }, normal: { maxDim: 1900, jpeg: 0.78 }, high: { maxDim: 2800, jpeg: 0.9 } };

/**
 * `docId` is null until the first page arrives; from then on every change is autosaved under it.
 * @type {{docId:string|null, name:string, settings:object, pages: Array<{id:string,bitmap:ImageBitmap,bytes:ArrayBuffer,name:string,rotation:number,filter:string,stored:boolean}>, selected:number, shots:number}}
 */
const state = { docId: null, name: '', settings: {}, pages: [], selected: -1, shots: 0 };
const renderCache = new Map();
let lastSaved = null;

// ---------- helpers ----------
function toast(msg) {
  const el = $('toast');
  el.textContent = msg; el.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { el.hidden = true; }, 2600);
}
const selectedPage = () => state.pages[state.selected];
const modalOpen = () => !$('busy').hidden || document.querySelector('dialog[open]') !== null;

function busy(text) { $('busyText').textContent = text ?? ''; $('busy').hidden = !text; }
const toJpeg = (canvas, q) => new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('이미지를 만들지 못했어요'))), 'image/jpeg', q));

/** Draws a page (rotation + filter) onto a fresh canvas no larger than maxDim. */
function renderPage(page, maxDim) {
  const key = `${page.id}:${page.rotation}:${page.filter}:${maxDim}`;
  const hit = renderCache.get(key);
  if (hit) return hit;
  const { bitmap, rotation } = page;
  const swap = rotation % 180 !== 0;
  const rw = swap ? bitmap.height : bitmap.width, rh = swap ? bitmap.width : bitmap.height;
  const scale = Math.min(1, maxDim / Math.max(rw, rh));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(rw * scale));
  canvas.height = Math.max(1, Math.round(rh * scale));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.drawImage(bitmap, (-bitmap.width * scale) / 2, (-bitmap.height * scale) / 2, bitmap.width * scale, bitmap.height * scale);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (page.filter !== 'original') {
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    applyFilter(page.filter, img.data, canvas.width, canvas.height);
    ctx.putImageData(img, 0, 0);
  }
  if (maxDim <= 1400) {            // keep only small renders cached
    renderCache.set(key, canvas);
    if (renderCache.size > 400) renderCache.delete(renderCache.keys().next().value);
  }
  return canvas;
}

function blit(src, dst) {
  dst.width = src.width; dst.height = src.height;
  dst.getContext('2d').drawImage(src, 0, 0);
}

// ---------- autosave ----------
// One writer at a time; changes made while it runs trigger exactly one more pass.
const saver = { dirty: false, running: null };
function saveSoon() {
  saver.dirty = true;
  saver.running ??= (async () => {
    try {
      while (saver.dirty) { saver.dirty = false; await saveNow(); }
    } catch (err) {
      saver.dirty = false;
      toast(`자동 저장을 못 했어요: ${err?.message ?? err}`);
    } finally { saver.running = null; }
  })();
  return saver.running;
}
async function saveNow() {
  const { docId, name, settings } = state;
  if (!docId) return;
  const lib = window.sketchscan.library;
  if (!state.pages.length) { await lib.remove(docId); return; }
  const pages = [...state.pages];
  const meta = pages.map(({ id, name: n, rotation, filter }) => ({ id, name: n, rotation, filter }));
  const thumb = await (await toJpeg(renderPage(pages[0], 340), 0.8)).arrayBuffer();
  for (const p of pages) {
    if (p.stored) continue;
    await lib.savePage(docId, p.id, p.bytes);
    p.stored = true; p.bytes = null; // the file on disk is the copy from now on
  }
  await lib.saveDoc(docId, { name, settings, pages: meta, thumb });
}
const flush = () => saver.running ?? Promise.resolve();

// ---------- adding pages ----------
/** @param {Array<{blob: Blob, name: string}>} items */
async function addImages(items, docName) {
  const added = [];
  for (const { blob, name } of items) {
    try {
      const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
      added.push({ id: crypto.randomUUID(), bitmap, bytes: await blob.arrayBuffer(), name, rotation: 0, filter: 'original', stored: false });
    } catch { toast(`"${name}"을(를) 열 수 없어요`); }
  }
  if (!added.length) return;
  if (!state.docId) { state.docId = crypto.randomUUID(); state.name = docName || defaultName(); state.settings = {}; }
  state.pages.push(...added);
  state.selected = state.pages.length - 1;
  render(); saveSoon();
}

async function addFiles(fileList) {
  const files = [...fileList].filter((f) => f.type.startsWith('image/') || isHwpName(f.name));
  if (!files.length) { toast('이미지(JPG, PNG 등)나 한글(hwp, hwpx) 파일만 추가할 수 있어요'); return; }
  for (const f of files) {
    if (!isHwpName(f.name)) { await addImages([{ blob: f, name: f.name }]); continue; }
    const base = f.name.replace(/\.hwpx?$/i, '');
    try {
      busy(`"${f.name}" 여는 중…`);
      await new Promise((r) => setTimeout(r, 30)); // paint before the engine blocks the thread
      const items = [];
      await readHwp(new Uint8Array(await f.arrayBuffer()), async ({ canvas, index, total }) => {
        items.push({ blob: await toJpeg(canvas, 0.92), name: `${base} ${index + 1}쪽` });
        busy(`"${f.name}" 여는 중… ${index + 1}/${total}쪽`);
      });
      await addImages(items, base);
    } catch (err) { toast(err?.message ?? String(err)); } finally { busy(null); }
  }
}

// ---------- recent documents ----------
let thumbUrls = [];
const when = (t) => new Date(t).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
async function renderRecents() {
  let docs = [];
  try { docs = await window.sketchscan.library.list(); } catch { toast('최근 파일을 불러오지 못했어요'); }
  thumbUrls.forEach((u) => URL.revokeObjectURL(u)); thumbUrls = [];
  $('recents').hidden = !docs.length;
  $('empty').classList.toggle('has-recents', docs.length > 0);
  $('recentGrid').replaceChildren(...docs.map((d) => {
    const card = document.createElement('div'); card.className = 'recent';
    const open = document.createElement('button'); open.className = 'recent-open';
    const img = document.createElement('img'); img.className = 'recent-thumb'; img.alt = '';
    if (d.thumb) { const u = URL.createObjectURL(new Blob([d.thumb], { type: 'image/jpeg' })); thumbUrls.push(u); img.src = u; }
    const name = document.createElement('span'); name.className = 'recent-name'; name.textContent = d.name; name.title = d.name;
    const meta = document.createElement('span'); meta.className = 'recent-meta'; meta.textContent = `${d.pageCount}장 · ${when(d.updatedAt)}`;
    open.append(img, name, meta);
    open.addEventListener('click', () => openRecent(d.id));
    const del = document.createElement('button'); del.className = 'recent-del'; del.textContent = '✕';
    del.setAttribute('aria-label', `${d.name} 삭제`);
    del.addEventListener('click', () => askDelete(d));
    card.append(open, del);
    return card;
  }));
}
async function openRecent(id) {
  busy('불러오는 중…');
  try {
    const d = await window.sketchscan.library.load(id);
    const pages = [];
    let broken = d.missing;
    for (const { bytes, ...p } of d.pages) {
      try { pages.push({ ...p, bitmap: await createImageBitmap(new Blob([bytes]), { imageOrientation: 'from-image' }), bytes: null, stored: true }); }
      catch { broken++; }
    }
    if (!pages.length) { toast('이 문서의 이미지를 찾을 수 없어요'); return; }
    Object.assign(state, { docId: id, name: d.name, settings: d.settings ?? {}, pages, selected: 0 });
    if (broken) toast(`${broken}장은 불러오지 못했어요`);
    render();
  } catch { toast('문서를 열지 못했어요'); } finally { busy(null); }
}
let deleting = null;
function askDelete(d) {
  deleting = d.id;
  $('deleteInfo').textContent = `"${d.name}" ${d.pageCount}장이 이 컴퓨터의 최근 파일에서 지워져요. 이미 저장한 PDF·한글 파일은 그대로 있어요.`;
  $('deleteDialog').showModal();
}

// ---------- rendering the UI ----------
function render() {
  const has = state.pages.length > 0;
  $('empty').hidden = has;
  $('workspace').hidden = !has;
  $('topActions').hidden = !has;
  if (!has) return;
  $('count').textContent = `${state.pages.length}장`;
  if (state.selected >= state.pages.length) state.selected = state.pages.length - 1;
  renderGrid();
  renderEditor();
}

function renderGrid() {
  const grid = $('grid');
  grid.replaceChildren();
  state.pages.forEach((page, i) => {
    const tile = document.createElement('div');
    tile.className = 'tile' + (i === state.selected ? ' sel' : '');
    tile.tabIndex = 0; tile.draggable = true; tile.dataset.index = String(i);
    tile.setAttribute('role', 'button'); tile.setAttribute('aria-label', `${i + 1}페이지`);
    const canvas = document.createElement('canvas');
    blit(renderPage(page, 340), canvas);
    const num = document.createElement('span'); num.className = 'num'; num.textContent = String(i + 1);
    const label = document.createElement('span'); label.className = 'label'; label.textContent = page.name;
    tile.append(canvas, num, label);
    tile.addEventListener('click', () => { state.selected = i; render(); });
    tile.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); state.selected = i; render(); } });
    tile.addEventListener('dragstart', (e) => { e.dataTransfer.setData('application/x-sketchscan-index', String(i)); e.dataTransfer.effectAllowed = 'move'; tile.classList.add('dragging'); });
    tile.addEventListener('dragend', () => tile.classList.remove('dragging'));
    tile.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('application/x-sketchscan-index')) { e.preventDefault(); tile.classList.add('drop-before'); } });
    tile.addEventListener('dragleave', () => tile.classList.remove('drop-before'));
    tile.addEventListener('drop', (e) => {
      const from = Number(e.dataTransfer.getData('application/x-sketchscan-index'));
      if (Number.isNaN(from)) return;
      e.preventDefault(); e.stopPropagation();
      movePage(from, i);
    });
    grid.append(tile);
  });
  grid.querySelector('.tile.sel')?.scrollIntoView({ block: 'nearest' });
}

function renderEditor() {
  const page = selectedPage();
  if (!page) return;
  blit(renderPage(page, 1400), $('previewCanvas'));
  $('editorTitle').textContent = `${state.selected + 1}페이지 · ${page.name}`;
  const chips = $('filters');
  chips.replaceChildren();
  for (const f of FILTERS) {
    const b = document.createElement('button');
    b.className = 'chip'; b.textContent = f.label; b.title = f.hint;
    b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(page.filter === f.id));
    b.addEventListener('click', () => { page.filter = f.id; render(); saveSoon(); });
    chips.append(b);
  }
  $('btnPrev').disabled = state.selected === 0;
  $('btnNext').disabled = state.selected === state.pages.length - 1;
}

// ---------- page actions ----------
function movePage(from, to) {
  if (from === to || from < 0 || to < 0 || to >= state.pages.length) return;
  const [p] = state.pages.splice(from, 1);
  state.pages.splice(to, 0, p);
  state.selected = to;
  render(); saveSoon();
}
function rotate(delta) {
  const p = selectedPage(); if (!p) return;
  p.rotation = (p.rotation + delta + 360) % 360;
  render(); saveSoon();
}
function deleteSelected() {
  if (state.selected < 0) return;
  const [gone] = state.pages.splice(state.selected, 1);
  gone.bitmap.close?.();
  for (const k of [...renderCache.keys()]) if (k.startsWith(`${gone.id}:`)) renderCache.delete(k);
  state.selected = Math.min(state.selected, state.pages.length - 1);
  const emptied = !state.pages.length;
  const saved = saveSoon();
  if (emptied) saved.then(goHome); else render();
  toast('페이지를 삭제했어요');
}
/** Leaves the document (already autosaved) and shows the recent files. */
async function goHome() {
  await flush();
  state.pages.forEach((p) => p.bitmap.close?.());
  Object.assign(state, { docId: null, name: '', settings: {}, pages: [], selected: -1 });
  renderCache.clear(); lastSaved = null;
  render();
  await renderRecents();
}

// ---------- camera ----------
let stream = null;
let camShots = 0;
async function openCamera() {
  const dlg = $('camDialog');
  camShots = 0; $('camCount').textContent = '0장'; $('camMsg').textContent = '문서가 틀 안에 들어오게 맞춰 주세요';
  dlg.showModal();
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
    $('camVideo').srcObject = stream;
  } catch {
    $('camMsg').textContent = '카메라를 사용할 수 없어요. 카메라 연결과 접근 권한을 확인하거나, "사진 선택"을 이용해 주세요.';
  }
}
function closeCamera() {
  stream?.getTracks().forEach((t) => t.stop());
  stream = null; $('camVideo').srcObject = null;
  if ($('camDialog').open) $('camDialog').close();
}
async function shoot() {
  const v = $('camVideo');
  if (!stream || !v.videoWidth) return;
  const c = document.createElement('canvas');
  c.width = v.videoWidth; c.height = v.videoHeight;
  c.getContext('2d').drawImage(v, 0, 0);
  const blob = await toJpeg(c, 0.95);
  camShots++; state.shots++;
  $('camCount').textContent = `${camShots}장`;
  await addImages([{ blob, name: `카메라 ${state.shots}` }]);
}

// ---------- export ----------
const seg = (id) => $(id).querySelector('.on').dataset.v;
function bindSeg(id) {
  $(id).addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    setSeg(id, b.dataset.v);
  });
}
function setSeg(id, value) {
  $(id).querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.v === value));
  if (id === 'exFormat') $('exHwpHint').hidden = value === 'pdf';
}
['exFormat', 'exSize', 'exMargin', 'exQuality'].forEach(bindSeg);

async function exportDoc() {
  const status = $('exStatus'), go = $('exGo');
  const q = QUALITY[seg('exQuality')];
  const name = $('exName').value.trim() || defaultName();
  const format = seg('exFormat');
  const options = { size: seg('exSize'), margin: seg('exMargin') === '1' };
  state.name = name; state.settings = { ...options, format, quality: seg('exQuality') };
  saveSoon();
  go.disabled = true;
  try {
    const pages = [];
    for (let i = 0; i < state.pages.length; i++) {
      status.textContent = `페이지 처리 중… ${i + 1}/${state.pages.length}`;
      await new Promise((r) => setTimeout(r, 0));
      const canvas = renderPage(state.pages[i], q.maxDim);
      const blob = await toJpeg(canvas, q.jpeg);
      pages.push({ bytes: await blob.arrayBuffer(), width: canvas.width, height: canvas.height });
    }
    let bytes;
    if (format !== 'pdf') {
      status.textContent = '한글 문서 만드는 중…';
      await new Promise((r) => setTimeout(r, 30));
      bytes = await makeHwp(pages.map((p) => ({ ...p, bytes: new Uint8Array(p.bytes) })), { ...options, format });
    }
    status.textContent = '저장할 위치를 골라 주세요';
    const res = await window.sketchscan.exportDoc({ format, name, options, ...(bytes ? { bytes } : { pages }) });
    if (!res.saved) { status.textContent = '저장을 취소했어요'; return; }
    lastSaved = res;
    $('exportDialog').close();
    const mb = res.size / 1024 / 1024;
    $('doneInfo').textContent = `${state.pages.length}페이지 · ${mb >= 1 ? mb.toFixed(1) + ' MB' : Math.max(1, Math.round(res.size / 1024)) + ' KB'}`;
    $('doneDialog').showModal();
  } catch (err) {
    status.textContent = `파일을 만들지 못했어요: ${err?.message ?? err}`;
  } finally { go.disabled = false; }
}

// ---------- wiring ----------
const fileInput = $('fileInput');
const pick = () => fileInput.click();
$('btnPick').addEventListener('click', pick);
$('btnAdd').addEventListener('click', pick);
fileInput.addEventListener('change', async () => { const files = [...fileInput.files]; fileInput.value = ''; await addFiles(files); });
$('btnCam').addEventListener('click', openCamera);
$('btnCam2').addEventListener('click', openCamera);
$('camShot').addEventListener('click', shoot);
$('camDone').addEventListener('click', closeCamera);
$('camDialog').addEventListener('close', closeCamera);
$('btnRotL').addEventListener('click', () => rotate(-90));
$('btnRotR').addEventListener('click', () => rotate(90));
$('btnPrev').addEventListener('click', () => movePage(state.selected, state.selected - 1));
$('btnNext').addEventListener('click', () => movePage(state.selected, state.selected + 1));
$('btnDel').addEventListener('click', deleteSelected);
$('btnAll').addEventListener('click', () => {
  const p = selectedPage(); if (!p) return;
  state.pages.forEach((x) => { x.filter = p.filter; });
  render(); saveSoon(); toast('모든 페이지에 적용했어요');
});
$('btnExport').addEventListener('click', () => {
  const { format = 'pdf', size = 'a4', margin = true, quality = 'normal' } = state.settings;
  setSeg('exFormat', format); setSeg('exSize', size); setSeg('exMargin', margin ? '1' : '0'); setSeg('exQuality', quality);
  $('exName').value = state.name; $('exStatus').textContent = '';
  $('exportDialog').showModal(); $('exName').select();
});
$('exCancel').addEventListener('click', () => $('exportDialog').close());
$('exGo').addEventListener('click', exportDoc);
$('exName').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); exportDoc(); } });
$('doneOpen').addEventListener('click', () => lastSaved && window.sketchscan.openFile(lastSaved.path));
$('doneReveal').addEventListener('click', () => lastSaved && window.sketchscan.revealFile(lastSaved.path));
$('doneClose').addEventListener('click', () => $('doneDialog').close());
$('doneNew').addEventListener('click', () => { $('doneDialog').close(); goHome(); });
$('btnHome').addEventListener('click', goHome);
$('deleteNo').addEventListener('click', () => $('deleteDialog').close());
$('deleteYes').addEventListener('click', async () => {
  $('deleteDialog').close();
  try { await window.sketchscan.library.remove(deleting); } catch { toast('삭제하지 못했어요'); }
  await renderRecents();
});
window.sketchscan.onFlush(flush);

// drag & drop images anywhere
const zone = $('dropzone');
window.addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); zone.classList.add('over'); } });
window.addEventListener('dragleave', (e) => { if (e.relatedTarget === null) zone.classList.remove('over'); });
window.addEventListener('drop', (e) => {
  zone.classList.remove('over');
  if (e.dataTransfer?.files?.length) { e.preventDefault(); addFiles(e.dataTransfer.files); }
});

window.addEventListener('keydown', (e) => {
  if (modalOpen() || !state.pages.length || e.target.matches?.('input')) return;
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteSelected(); }
  else if (e.key === 'ArrowRight' && state.selected < state.pages.length - 1) { state.selected++; render(); }
  else if (e.key === 'ArrowLeft' && state.selected > 0) { state.selected--; render(); }
});

// test hook for automated UI checks (no effect for users)
window.__sketchscan = { addFiles, state, flush };
render();
renderRecents();
