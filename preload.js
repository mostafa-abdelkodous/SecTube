'use strict';
const { contextBridge, ipcRenderer } = require('electron');

const call = (channel, ...args) =>
  ipcRenderer.invoke(channel, ...args).catch((err) => {
    // Electron wraps errors as "Error invoking remote method 'x': Error: msg"
    const msg = String((err && err.message) || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
    throw new Error(msg);
  });

contextBridge.exposeInMainWorld('api', {
  load: () => call('store:load'),
  saveLibrary: (lib) => call('store:saveLibrary', lib),
  saveCache: (cache) => call('store:saveCache', cache),
  resolveChannel: (input) => call('yt:resolve', input),
  channelVideos: (id) => call('yt:videos', id),
  resolveFeed: (input) => call('feed:resolve', input),
  channelPage: (id, token, name) => call('yt:page', id, token || null, name || null),
  searchYouTube: (query, token) => call('yt:search', query, token || null),
  videoDates: (ids) => call('yt:dates', ids),
  fetchFeed: (url) => call('feed:fetch', url),
  resolveSource: (input) => call('src:resolve', input),
  fetchSource: (src) => call('src:fetch', src),
  openExternal: (url) => call('open:external', url),
  openReader: (url) => call('open:reader', url),
  openDir: (which) => call('open:dir', which),
  readLinks: () => call('links:read'),
  writeLinks: (files) => call('links:write', files),
  setTheme: (t) => call('theme:set', t),
  exportData: (payload, baseName) => call('data:export', payload, baseName),
  openPip: (video, time) => call('pip:open', video, time),
  onPipExpand: (cb) => ipcRenderer.on('pip-expand', (_e, data) => cb(data)),
  importData: () => call('data:import'),
  importOldFolder: () => call('data:importOld'),
  reloadWindow: () => location.reload(),
});
