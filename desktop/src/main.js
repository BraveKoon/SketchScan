import { app, BrowserWindow, dialog, ipcMain, session, shell } from 'electron';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLibrary } from './library.js';
import { buildPdf, safeFileName } from './shared/pdf.js';

const here = path.dirname(fileURLToPath(import.meta.url));

function createWindow() {
  const win = new BrowserWindow({
    width: 1180,
    height: 800,
    minWidth: 860,
    minHeight: 600,
    backgroundColor: '#F4F1EA',
    title: 'SketchScan',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(here, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  // Let the renderer finish autosaving before the window goes away (but never hang on it).
  let flushed = false;
  win.on('close', (e) => {
    if (flushed || win.webContents.isCrashed()) return;
    e.preventDefault();
    const finish = () => { if (!flushed) { flushed = true; win.close(); } };
    const timer = setTimeout(finish, 5000);
    ipcMain.once(`flushed:${win.webContents.id}`, () => { clearTimeout(timer); finish(); });
    win.webContents.send('flush');
  });
  win.loadFile(path.join(here, 'renderer', 'index.html'));
}

// Only our own window may use the camera; nothing else is ever granted.
function lockDownPermissions() {
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => cb(permission === 'media'));
  session.defaultSession.setPermissionCheckHandler((wc, permission) => permission === 'media');
}

const FORMATS = {
  pdf: { name: 'PDF', extensions: ['pdf'] },
  hwpx: { name: '한글 문서 (HWPX)', extensions: ['hwpx'] },
  hwp: { name: '한글 문서 (HWP)', extensions: ['hwp'] },
};

// PDFs are assembled here; HWP/HWPX arrive finished because their engine needs a DOM canvas.
ipcMain.handle('doc:export', async (event, { format, pages, bytes, options, name }) => {
  const filter = FORMATS[format];
  if (!filter) throw new Error('지원하지 않는 형식이에요');
  const win = BrowserWindow.fromWebContents(event.sender);
  const data = format === 'pdf'
    ? await buildPdf(
      pages.map((p) => ({ bytes: new Uint8Array(p.bytes), width: p.width, height: p.height, type: 'jpg' })),
      { ...options, title: name },
    )
    : new Uint8Array(bytes);
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: `${filter.name} 저장`,
    defaultPath: path.join(app.getPath('documents'), safeFileName(name, format)),
    filters: [filter],
  });
  if (canceled || !filePath) return { saved: false };
  await writeFile(filePath, data);
  return { saved: true, path: filePath, size: data.length };
});

const library = createLibrary(path.join(app.getPath('userData'), 'scans'));
ipcMain.handle('library:list', () => library.list());
ipcMain.handle('library:load', (_e, id) => library.load(id));
ipcMain.handle('library:savePage', (_e, id, pageId, bytes) => library.savePage(id, pageId, new Uint8Array(bytes)));
ipcMain.handle('library:saveDoc', (_e, id, doc) => library.saveDoc(id, { ...doc, thumb: doc.thumb && new Uint8Array(doc.thumb) }));
ipcMain.handle('library:remove', (_e, id) => library.remove(id));
ipcMain.on('flushed', (e) => ipcMain.emit(`flushed:${e.sender.id}`));

ipcMain.handle('hwp:wasm', () => readFile(createRequire(import.meta.url).resolve('@rhwp/core/rhwp_bg.wasm')));

ipcMain.handle('file:reveal', (_e, filePath) => {
  if (typeof filePath === 'string') shell.showItemInFolder(filePath);
});
ipcMain.handle('file:open', async (_e, filePath) => {
  if (typeof filePath === 'string' && /\.(pdf|hwpx?)$/i.test(filePath)) await shell.openPath(filePath);
});

app.whenReady().then(() => {
  lockDownPermissions();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
