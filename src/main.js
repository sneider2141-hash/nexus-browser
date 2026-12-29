const { app, BrowserWindow, BrowserView, ipcMain, session } = require('electron');
const path = require('node:path');

let win;
let activeView;
const views = new Map();
let nextTabId = 1;
const HEADER_HEIGHT = 82;
const HOME_URL = 'https://www.google.com';

function setViewBounds() {
  if (!win || !activeView) return;
  const [width, height] = win.getContentSize();
  activeView.setBounds({ x: 0, y: HEADER_HEIGHT, width, height: Math.max(0, height - HEADER_HEIGHT) });
}

function publishState() {
  if (!win || win.isDestroyed()) return;
  const wc = activeView?.webContents;
  win.webContents.send('browser:state', {
    url: wc?.getURL() || '',
    title: wc?.getTitle() || 'Nueva pestaña',
    canGoBack: !!wc?.navigationHistory?.canGoBack(),
    canGoForward: !!wc?.navigationHistory?.canGoForward(),
    loading: !!wc?.isLoading(),
    tabCount: views.size
  });
}

function attachView(view) {
  const wc = view.webContents;
  wc.setWindowOpenHandler(({ url }) => {
    createTab(url);
    return { action: 'deny' };
  });
  wc.on('did-navigate', publishState);
  wc.on('did-navigate-in-page', publishState);
  wc.on('page-title-updated', publishState);
  wc.on('did-start-loading', publishState);
  wc.on('did-stop-loading', publishState);
  wc.on('render-process-gone', () => publishState());
}

function createTab(url = HOME_URL) {
  const view = new BrowserView({
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true
    }
  });
  const id = nextTabId++;
  views.set(id, view);
  win.addBrowserView(view);
  if (activeView) win.removeBrowserView(activeView);
  activeView = view;
  attachView(view);
  setViewBounds();
  view.webContents.loadURL(normalizeUrl(url)).catch(() => {});
  publishState();
  return id;
}

function normalizeUrl(input) {
  const value = String(input || '').trim();
  if (!value) return HOME_URL;
  if (/^(https?|file):\/\//i.test(value)) return value;
  if (/^localhost(:\d+)?(\/.*)?$/i.test(value)) return 'http://' + value;
  if (/^[^\s]+\.[^\s]+$/.test(value) && !value.includes(' ')) return 'https://' + value;
  return 'https://www.google.com/search?q=' + encodeURIComponent(value);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1360,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#0b1020',
    title: 'NEXUS Browser',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  });
  win.loadFile(path.join(__dirname, 'index.html'));
  win.on('resize', setViewBounds);
  win.on('closed', () => {
    for (const view of views.values()) view.webContents.close();
    views.clear();
    win = null;
  });
  win.webContents.once('did-finish-load', () => createTab());
}

ipcMain.handle('browser:navigate', (_event, url) => {
  if (activeView) return activeView.webContents.loadURL(normalizeUrl(url));
});
ipcMain.handle('browser:back', () => {
  if (activeView?.webContents.navigationHistory.canGoBack()) activeView.webContents.navigationHistory.goBack();
});
ipcMain.handle('browser:forward', () => {
  if (activeView?.webContents.navigationHistory.canGoForward()) activeView.webContents.navigationHistory.goForward();
});
ipcMain.handle('browser:reload', () => activeView?.webContents.reload());
ipcMain.handle('browser:new-tab', (_event, url) => createTab(url || HOME_URL));
ipcMain.handle('browser:home', () => activeView?.webContents.loadURL(HOME_URL));

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    const allowed = new Set(['fullscreen']);
    callback(allowed.has(permission));
  });
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
