'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('pip', {
  expand: (time) => ipcRenderer.invoke('pip:expand', time),
  close: () => ipcRenderer.invoke('pip:close'),
});
