const { contextBridge, shell, ipcRenderer, clipboard } = require('electron');

contextBridge.exposeInMainWorld('api', {
  openExternal: (url) => shell.openExternal(url),
  minimize: () => ipcRenderer.invoke('app:minimize'),
  close: () => ipcRenderer.invoke('app:close'),
  copyText: (text) => {
    try {
      clipboard.writeText(String(text ?? ''));
      return true;
    } catch (e) {
      return false;
    }
  },
  setInteractive: (interactive) => ipcRenderer.send('overlay:setInteractive', !!interactive),

  // Persistent store (userData/data.json)
  storeFileExists: () => {
    try { return !!ipcRenderer.sendSync('store:fileExistsSync'); } catch (e) { return false; }
  },
  storeGet: (key) => {
    try { return ipcRenderer.sendSync('store:getSync', String(key ?? '')); } catch (e) { return null; }
  },
  storeSet: (key, value) => {
    try { return !!ipcRenderer.sendSync('store:setSync', String(key ?? ''), value); } catch (e) { return false; }
  }
});
