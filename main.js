const { app, BrowserWindow, session, shell, ipcMain, Tray, Menu, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWin;
let tray;

function createOverlay() {
  mainWin = new BrowserWindow({
    width: 560,
    height: 900,
    x: 30,
    y: 30,
    frame: false,
    transparent: true,
    hasShadow: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  // Never open popups inside Electron
  mainWin.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWin.loadFile(path.join(__dirname, 'renderer', 'mini.html'));
}

function createTray() {
  const iconPath = path.join(__dirname, 'build', 'icon.ico');
  const icon = nativeImage.createFromPath(iconPath);
  tray = new Tray(icon);
  tray.setToolTip('Copiloto Pro');

  const toggleWindow = () => {
    if (!mainWin) return;
    if (mainWin.isVisible()) {
      mainWin.hide();
    } else {
      mainWin.show();
      mainWin.focus();
    }
  };

  tray.on('click', toggleWindow);

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Mostrar/Ocultar',
      click: toggleWindow
    },
    { type: 'separator' },
    {
      label: 'Fechar Copiloto Pro',
      click: () => {
        app.quit();
      }
    }
  ]);

  tray.setContextMenu(contextMenu);
}


// ===== Persistent store (userData/data.json) =====
function getDataPath() {
  return path.join(app.getPath('userData'), 'data.json');
}

function readStoreFile() {
  try {
    const fp = getDataPath();
    if (!fs.existsSync(fp)) return {};
    const raw = fs.readFileSync(fp, 'utf8');
    if (!raw) return {};
    const obj = JSON.parse(raw);
    return (obj && typeof obj === 'object') ? obj : {};
  } catch (e) {
    return {};
  }
}

function writeStoreFile(obj) {
  try {
    const fp = getDataPath();
    const tmp = fp + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(obj ?? {}), 'utf8');
    fs.renameSync(tmp, fp);
    return true;
  } catch (e) {
    try {
      const fp = getDataPath();
      const tmp = fp + '.tmp';
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    } catch {}
    return false;
  }
}

// Sync IPC (keeps renderer behavior identical to localStorage)
ipcMain.on('store:fileExistsSync', (e) => {
  try {
    e.returnValue = fs.existsSync(getDataPath());
  } catch (err) {
    e.returnValue = false;
  }
});

ipcMain.on('store:getSync', (e, key) => {
  try {
    const data = readStoreFile();
    e.returnValue = Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
  } catch (err) {
    e.returnValue = null;
  }
});

ipcMain.on('store:setSync', (e, key, value) => {
  try {
    const data = readStoreFile();
    data[key] = value;
    e.returnValue = writeStoreFile(data);
  } catch (err) {
    e.returnValue = false;
  }
});

// Window controls (renderer -> main)
ipcMain.handle('app:minimize', () => {
  if (mainWin) mainWin.minimize();
});
ipcMain.handle('app:close', () => {
  if (mainWin) mainWin.close();
});

// Overlay click-through handling (interactive only over UI)
ipcMain.on('overlay:setInteractive', (e, interactive) => {
  if (!mainWin) return;
  const isInteractive = !!interactive;
  if (isInteractive) {
    mainWin.setIgnoreMouseEvents(false);
  } else {
    mainWin.setIgnoreMouseEvents(true, { forward: true });
  }
});

app.whenReady().then(() => {
  // Mic permission
  session.defaultSession.setPermissionRequestHandler((wc, permission, callback) => {
    callback(permission === 'media');
  });

  createOverlay();
  createTray();
});

app.on('window-all-closed', () => {
  // Keep behavior standard on Windows: quit when closed
  app.quit();
});
