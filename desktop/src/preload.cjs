const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('sketchscan', {
  savePdf: (payload) => ipcRenderer.invoke('pdf:save', payload),
  revealFile: (p) => ipcRenderer.invoke('file:reveal', p),
  openFile: (p) => ipcRenderer.invoke('file:open', p),
});
