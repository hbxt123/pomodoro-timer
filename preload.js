const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  updateTray: (tooltip) => ipcRenderer.send('update-tray', tooltip),
  sendNotification: (title, body) => ipcRenderer.send('send-notification', { title, body })
});
