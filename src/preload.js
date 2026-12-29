const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('nexus', {
  navigate: (url) => ipcRenderer.invoke('browser:navigate', url),
  back: () => ipcRenderer.invoke('browser:back'),
  forward: () => ipcRenderer.invoke('browser:forward'),
  reload: () => ipcRenderer.invoke('browser:reload'),
  home: () => ipcRenderer.invoke('browser:home'),
  newTab: () => ipcRenderer.invoke('browser:new-tab'),
  onState: (callback) => {
    if (typeof callback !== 'function') return;
    ipcRenderer.on('browser:state', (_event, state) => callback(state));
  }
});
