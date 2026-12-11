import { app, BrowserWindow, dialog, ipcMain, session, shell } from 'electron';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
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
  win.loadFile(path.join(here, 'renderer', 'index.html'));
}

// Only our own window may use the camera; nothing else is ever granted.
function lockDownPermissions() {
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => cb(permission === 'media'));
  session.defaultSession.setPermissionCheckHandler((wc, permission) => permission === 'media');
}

ipcMain.handle('pdf:save', async (event, { pages, options, name }) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  const bytes = await buildPdf(
    pages.map((p) => ({ bytes: new Uint8Array(p.bytes), width: p.width, height: p.height, type: 'jpg' })),
    { ...options, title: name },
  );
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: 'PDF 저장',
    defaultPath: path.join(app.getPath('documents'), safeFileName(name)),
    filters: [{ name: 'PDF', extensions: ['pdf'] }],
  });
  if (canceled || !filePath) return { saved: false };
  await writeFile(filePath, bytes);
  return { saved: true, path: filePath, size: bytes.length };
});

ipcMain.handle('file:reveal', (_e, filePath) => {
  if (typeof filePath === 'string') shell.showItemInFolder(filePath);
});
ipcMain.handle('file:open', async (_e, filePath) => {
  if (typeof filePath === 'string' && filePath.toLowerCase().endsWith('.pdf')) await shell.openPath(filePath);
});

app.whenReady().then(() => {
  lockDownPermissions();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
