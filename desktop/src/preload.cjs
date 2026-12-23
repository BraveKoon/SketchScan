const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('sketchscan', {
  exportDoc: (payload) => ipcRenderer.invoke('doc:export', payload),
  revealFile: (p) => ipcRenderer.invoke('file:reveal', p),
  openFile: (p) => ipcRenderer.invoke('file:open', p),
  hwpWasm: () => ipcRenderer.invoke('hwp:wasm'),
  library: {
    list: () => ipcRenderer.invoke('library:list'),
    load: (id) => ipcRenderer.invoke('library:load', id),
    savePage: (id, pageId, bytes) => ipcRenderer.invoke('library:savePage', id, pageId, bytes),
    saveDoc: (id, doc) => ipcRenderer.invoke('library:saveDoc', id, doc),
    remove: (id) => ipcRenderer.invoke('library:remove', id),
  },
  onFlush: (save) => ipcRenderer.on('flush', async () => {
    try { await save(); } finally { ipcRenderer.send('flushed'); }
  }),
});
