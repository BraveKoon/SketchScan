import { FILTERS, applyFilter } from '../shared/filters.js';
import { defaultName } from './pdf-name.js';

const $ = (id) => document.getElementById(id);
const QUALITY = { small: { maxDim: 1300, jpeg: 0.6 }, normal: { maxDim: 1900, jpeg: 0.78 }, high: { maxDim: 2800, jpeg: 0.9 } };

/** @type {{pages: Array<{id:number,bitmap:ImageBitmap,name:string,rotation:number,filter:string}>, selected:number, nextId:number}} */
const state = { pages: [], selected: -1, nextId: 1 };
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
const modalOpen = () => document.querySelector('dialog[open]') !== null;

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

// ---------- adding pages ----------
async function addBitmaps(items) {
  for (const { bitmap, name } of items) {
    state.pages.push({ id: state.nextId++, bitmap, name, rotation: 0, filter: 'original' });
  }
  if (items.length) {
    state.selected = state.pages.length - 1;
    render();
  }
}

async function addFiles(fileList) {
  const files = [...fileList].filter((f) => f.type.startsWith('image/'));
  if (!files.length) { toast('이미지 파일(JPG, PNG 등)만 추가할 수 있어요'); return; }
  const items = [];
  for (const f of files) {
    try { items.push({ bitmap: await createImageBitmap(f, { imageOrientation: 'from-image' }), name: f.name }); }
    catch { toast(`"${f.name}"을(를) 열 수 없어요`); }
  }
  await addBitmaps(items);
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
    b.addEventListener('click', () => { page.filter = f.id; render(); });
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
  render();
}
function rotate(delta) {
  const p = selectedPage(); if (!p) return;
  p.rotation = (p.rotation + delta + 360) % 360;
  render();
}
function deleteSelected() {
  if (state.selected < 0) return;
  const [gone] = state.pages.splice(state.selected, 1);
  gone.bitmap.close?.();
  for (const k of [...renderCache.keys()]) if (k.startsWith(`${gone.id}:`)) renderCache.delete(k);
  state.selected = Math.min(state.selected, state.pages.length - 1);
  render();
  toast('페이지를 삭제했어요');
}
function reset() {
  state.pages.forEach((p) => p.bitmap.close?.());
  state.pages = []; state.selected = -1; renderCache.clear(); lastSaved = null;
  render();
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
  camShots++;
  $('camCount').textContent = `${camShots}장`;
  await addBitmaps([{ bitmap: await createImageBitmap(c), name: `카메라 ${state.nextId}` }]);
}

// ---------- export ----------
const seg = (id) => $(id).querySelector('.on').dataset.v;
function bindSeg(id) {
  $(id).addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    $(id).querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
  });
}
['exSize', 'exMargin', 'exQuality'].forEach(bindSeg);

async function exportPdf() {
  const status = $('exStatus'), go = $('exGo');
  const q = QUALITY[seg('exQuality')];
  const name = $('exName').value.trim() || defaultName();
  go.disabled = true;
  try {
    const pages = [];
    for (let i = 0; i < state.pages.length; i++) {
      status.textContent = `페이지 처리 중… ${i + 1}/${state.pages.length}`;
      await new Promise((r) => setTimeout(r, 0));
      const canvas = renderPage(state.pages[i], q.maxDim);
      const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', q.jpeg));
      pages.push({ bytes: await blob.arrayBuffer(), width: canvas.width, height: canvas.height });
    }
    status.textContent = '저장할 위치를 골라 주세요';
    const res = await window.sketchscan.savePdf({ pages, name, options: { size: seg('exSize'), margin: seg('exMargin') === '1' } });
    if (!res.saved) { status.textContent = '저장을 취소했어요'; return; }
    lastSaved = res;
    $('exportDialog').close();
    const mb = res.size / 1024 / 1024;
    $('doneInfo').textContent = `${state.pages.length}페이지 · ${mb >= 1 ? mb.toFixed(1) + ' MB' : Math.max(1, Math.round(res.size / 1024)) + ' KB'}`;
    $('doneDialog').showModal();
  } catch (err) {
    status.textContent = `PDF를 만들지 못했어요: ${err?.message ?? err}`;
  } finally { go.disabled = false; }
}

// ---------- wiring ----------
const fileInput = $('fileInput');
const pick = () => fileInput.click();
$('btnPick').addEventListener('click', pick);
$('btnAdd').addEventListener('click', pick);
fileInput.addEventListener('change', async () => { await addFiles(fileInput.files); fileInput.value = ''; });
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
  render(); toast('모든 페이지에 적용했어요');
});
$('btnExport').addEventListener('click', () => {
  $('exName').value = defaultName(); $('exStatus').textContent = '';
  $('exportDialog').showModal(); $('exName').select();
});
$('exCancel').addEventListener('click', () => $('exportDialog').close());
$('exGo').addEventListener('click', exportPdf);
$('exName').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); exportPdf(); } });
$('doneOpen').addEventListener('click', () => lastSaved && window.sketchscan.openFile(lastSaved.path));
$('doneReveal').addEventListener('click', () => lastSaved && window.sketchscan.revealFile(lastSaved.path));
$('doneClose').addEventListener('click', () => $('doneDialog').close());
$('doneNew').addEventListener('click', () => { $('doneDialog').close(); reset(); });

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
window.__sketchscan = { addBitmaps, state };
render();
