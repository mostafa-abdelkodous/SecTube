'use strict';
const { app, BrowserWindow, ipcMain, shell, dialog, session, nativeTheme, screen } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const feeds = require('./src/feeds');
const youtube = require('./src/youtube');
const pages = require('./src/pages');

const APP_ID = 'app.sectube.desktop'; // must match "appId" in package.json (taskbar pinning)

/* ======================================================================
 * Everything SecTube saves lives in the folder the app runs from:
 *   <app folder>/links/   one text file of links per category
 *   <app folder>/data/    library, cache, and Chromium's own browser data
 * ==================================================================== */
function resolveAppDir() {
  if (process.env.SECTUBE_DATA_DIR) return process.env.SECTUBE_DATA_DIR; // tests / custom setups
  if (!app.isPackaged) return __dirname; // `npm start`: the project folder
  if (process.env.PORTABLE_EXECUTABLE_DIR) return process.env.PORTABLE_EXECUTABLE_DIR; // Windows portable .exe
  if (process.env.APPIMAGE) return path.dirname(process.env.APPIMAGE); // Linux AppImage
  return path.dirname(process.execPath); // Windows installer, Linux tar.gz
}

const APP_DIR = resolveAppDir();
const DATA_DIR = path.join(APP_DIR, 'data');
const LINKS_DIR = path.join(APP_DIR, 'links');
const LIBRARY_FILE = path.join(DATA_DIR, 'library.json');
const CACHE_FILE = path.join(DATA_DIR, 'cache.json');

function canWrite(dir) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    const probe = path.join(dir, '.write-test');
    fs.writeFileSync(probe, 'ok');
    fs.unlinkSync(probe);
    return true;
  } catch {
    return false;
  }
}

const writable = canWrite(DATA_DIR) && canWrite(LINKS_DIR);
if (writable) {
  // Redirect every place Electron/Chromium would normally write into ~/.config or %APPDATA%.
  const set = (name, sub) => {
    try {
      const p = path.join(DATA_DIR, sub);
      fs.mkdirSync(p, { recursive: true });
      app.setPath(name, p);
    } catch {
      /* not supported on this platform */
    }
  };
  app.setPath('userData', DATA_DIR);
  if (process.platform === 'linux') {
    // System libraries (GPU shader cache, GTK settings cache) write to XDG_CACHE_HOME,
    // which defaults to ~/.cache. Chromium starts helper processes before this code runs,
    // so SecTube restarts itself once with the variable pointing into the app folder.
    const cacheDir = path.join(DATA_DIR, 'cache');
    if (process.env.SECTUBE_CACHE_SET !== '1') {
      process.env.SECTUBE_ORIG_XDG_CACHE_HOME = process.env.XDG_CACHE_HOME || '';
      process.env.XDG_CACHE_HOME = cacheDir;
      process.env.SECTUBE_CACHE_SET = '1';
      fs.mkdirSync(cacheDir, { recursive: true });
      const { spawn } = require('node:child_process');
      const exe = process.env.APPIMAGE || process.execPath;
      spawn(exe, process.argv.slice(1), { detached: true, stdio: 'ignore', env: process.env }).unref();
      app.exit(0);
    }
  }
  set('sessionData', 'browser');
  set('crashDumps', 'crashes');
  set('logs', 'logs');
  set('temp', 'tmp');
}

if (process.platform === 'win32') app.setAppUserModelId(APP_ID);

const gotLock = writable && app.requestSingleInstanceLock();
if (writable && !gotLock) app.quit();

/* ---------------------------------------------------------------- helpers */
function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

// Atomic write: never leaves a half-written file if the app is closed mid-save.
function writeFileAtomic(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
}
const writeJson = (file, data) => writeFileAtomic(file, JSON.stringify(data));

function isHttpUrl(u) {
  try {
    const p = new URL(u);
    return p.protocol === 'http:' || p.protocol === 'https:';
  } catch {
    return false;
  }
}

// Only plain "<name>.txt" inside the links folder, never a path.
function safeLinkFile(name) {
  if (typeof name !== 'string' || !name.endsWith('.txt') || /[\\/]|\.\./.test(name) || name.length > 120) return null;
  return path.join(LINKS_DIR, name);
}

function iconFile(ext) {
  return path.join(__dirname, 'build', ext === 'ico' ? 'icon.ico' : 'icon.png');
}

/* ---------------------------------------------------------------- data from older versions */
// Copies sources, settings and link files from an older SecTube into this one.
function hasLinkFiles(dir) {
  try {
    return fs.readdirSync(dir).some((n) => n.toLowerCase().endsWith('.txt'));
  } catch {
    return false;
  }
}

// Find an older SecTube's data inside a folder the user points to (or a known location).
function findOldData(folder) {
  const candidates = [
    { lib: path.join(folder, 'data', 'library.json'), links: path.join(folder, 'links') }, // 1.2+: app folder
    { lib: path.join(folder, 'library.json'), links: path.join(folder, '..', 'links') }, // 1.2+: its data folder
    { lib: path.join(folder, 'library.json'), links: path.join(folder, 'links') }, // 1.0 and 1.1
  ];
  for (const c of candidates) {
    const libOk = fs.existsSync(c.lib);
    const linksOk = hasLinkFiles(c.links);
    if (libOk || linksOk) return { libFile: libOk ? c.lib : null, linksDir: linksOk ? c.links : null };
  }
  return null;
}

function copyOldData(found) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(LINKS_DIR, { recursive: true });
  if (found.libFile && path.resolve(found.libFile) !== path.resolve(LIBRARY_FILE)) {
    fs.copyFileSync(found.libFile, LIBRARY_FILE);
    const cache = path.join(path.dirname(found.libFile), 'cache.json');
    if (fs.existsSync(cache)) fs.copyFileSync(cache, CACHE_FILE);
  }
  if (found.linksDir && path.resolve(found.linksDir) !== path.resolve(LINKS_DIR)) {
    for (const n of fs.readdirSync(LINKS_DIR)) if (n.toLowerCase().endsWith('.txt')) fs.unlinkSync(path.join(LINKS_DIR, n));
    for (const n of fs.readdirSync(found.linksDir)) {
      if (n.toLowerCase().endsWith('.txt')) fs.copyFileSync(path.join(found.linksDir, n), path.join(LINKS_DIR, n));
    }
  }
}

// On the first start of this copy (no library yet), pick up data from earlier installs automatically.
function migrateOnFirstStart() {
  if (fs.existsSync(LIBRARY_FILE) || hasLinkFiles(LINKS_DIR)) return null;
  const places = [];
  if (process.platform === 'win32' && process.env.LOCALAPPDATA) places.push(path.join(process.env.LOCALAPPDATA, 'Programs', 'SecTube')); // installed 1.2+
  const appData = app.getPath('appData');
  places.push(path.join(appData, 'SecTube'), path.join(appData, 'sectube')); // 1.0 and 1.1
  for (const place of places) {
    if (path.resolve(place) === path.resolve(APP_DIR)) continue;
    const found = findOldData(place);
    if (found) {
      try {
        copyOldData(found);
        return place;
      } catch (err) {
        console.error('Could not copy older data:', err.message);
      }
    }
  }
  return null;
}

/* ---------------------------------------------------------------- Linux app menu */
// Windows gets its Start menu entry from the installer. On Linux, AppImage and tar.gz
// builds add themselves to the app menu on launch, so SecTube is searchable and can be
// pinned to the dock. The icon is kept in the app's own data folder.
function integrateLinuxMenu() {
  if (process.platform !== 'linux' || !app.isPackaged) return;
  try {
    const iconPath = path.join(DATA_DIR, 'sectube-icon.png');
    const iconBytes = fs.readFileSync(iconFile('png'));
    if (!fs.existsSync(iconPath) || !fs.readFileSync(iconPath).equals(iconBytes)) fs.writeFileSync(iconPath, iconBytes);

    const exec = process.env.APPIMAGE || process.execPath;
    const quote = (s) => `"${s.replace(/(["`$\\])/g, '\\$1')}"`;
    const desktop = [
      '[Desktop Entry]',
      'Type=Application',
      'Name=SecTube',
      'GenericName=Video and article reader',
      'Comment=Your YouTube channels and articles, sorted by category',
      `Exec=${quote(exec)}${process.argv.includes('--no-sandbox') ? ' --no-sandbox' : ''} %U`,
      `Icon=${iconPath}`,
      'Terminal=false',
      'Categories=Network;AudioVideo;Video;',
      'Keywords=youtube;video;articles;rss;sectube;',
      'StartupWMClass=sectube', // the window class Electron uses: the executable name
      'StartupNotify=true',
      '',
    ].join('\n');
    const appsDir = path.join(process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share'), 'applications');
    const file = path.join(appsDir, 'sectube.desktop');
    if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== desktop) {
      fs.mkdirSync(appsDir, { recursive: true });
      fs.writeFileSync(file, desktop, { mode: 0o755 });
    }
  } catch (err) {
    console.error('Could not add SecTube to the app menu:', err.message);
  }
}

// Programs SecTube opens for you (your web browser, file manager) get your normal settings.
function restoreUserEnv() {
  if (process.env.SECTUBE_ORIG_XDG_CACHE_HOME === undefined) return;
  if (process.env.SECTUBE_ORIG_XDG_CACHE_HOME) process.env.XDG_CACHE_HOME = process.env.SECTUBE_ORIG_XDG_CACHE_HOME;
  else delete process.env.XDG_CACHE_HOME;
  delete process.env.SECTUBE_ORIG_XDG_CACHE_HOME;
  delete process.env.SECTUBE_CACHE_SET;
}

/* ---------------------------------------------------------------- windows */
let mainWindow = null;

function createWindow() {
  const lib = readJson(LIBRARY_FILE, {});
  const dark = !lib.settings || lib.settings.theme !== 'light';
  nativeTheme.themeSource = dark ? 'dark' : 'light';

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 760,
    minHeight: 520,
    title: 'SecTube',
    backgroundColor: dark ? '#0f1419' : '#f5f6f8',
    autoHideMenuBar: true,
    icon: iconFile(process.platform === 'win32' ? 'ico' : 'png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  mainWindow.webContents.once('did-finish-load', restoreUserEnv);
  mainWindow.on('closed', () => {
    mainWindow = null;
    if (pipWindow && !pipWindow.isDestroyed()) pipWindow.close();
  });

  // Any link that tries to open a new window goes to the system browser instead.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isHttpUrl(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file://')) {
      e.preventDefault();
      if (isHttpUrl(url)) shell.openExternal(url);
    }
  });
}

function openReader(url) {
  const reader = new BrowserWindow({
    width: 1100,
    height: 860,
    title: 'Reader',
    autoHideMenuBar: true,
    icon: iconFile(process.platform === 'win32' ? 'ico' : 'png'),
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#0f1419' : '#ffffff',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  reader.webContents.setWindowOpenHandler(({ url: u }) => {
    // Sign-in popups (Medium, Google, Apple, X, Facebook) stay in the app so the login
    // lands in SecTube's own session and member-only articles open here.
    if (isSignInUrl(u)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: { width: 520, height: 720, autoHideMenuBar: true, webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true } },
      };
    }
    if (isHttpUrl(u)) shell.openExternal(u);
    return { action: 'deny' };
  });
  reader.loadURL(url);
}

function isSignInUrl(u) {
  try {
    const h = new URL(u).hostname;
    return /(^|\.)(medium\.com|accounts\.google\.com|appleid\.apple\.com|facebook\.com|twitter\.com|x\.com)$/.test(h);
  } catch {
    return false;
  }
}

/* ---------------------------------------------------------------- reading JavaScript-built pages */
// Some sites (single-page apps such as many GitHub Pages portfolios) only show their
// article list after JavaScript runs. They are opened in a hidden window with a
// throwaway in-memory session (nothing is saved), images and media blocked.
let scanSession = null;
let scanQueue = Promise.resolve();
function renderPage(url, { settle = 3500, timeout = 25000 } = {}) {
  const job = scanQueue.then(async () => {
    if (!scanSession) {
      scanSession = session.fromPartition('sectube-page-scan'); // no "persist:" = memory only
      scanSession.webRequest.onBeforeRequest({ urls: ['*://*/*'] }, (d, cb) => cb({ cancel: ['image', 'media', 'font'].includes(d.resourceType) }));
      scanSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
    }
    const win = new BrowserWindow({
      show: false,
      width: 1280,
      height: 900,
      webPreferences: { session: scanSession, sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
    });
    win.webContents.setAudioMuted(true);
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    try {
      await Promise.race([win.loadURL(url), new Promise((_, rej) => setTimeout(() => rej(new Error('The page took too long to load.')), timeout))]);
      await new Promise((r) => setTimeout(r, settle)); // let the app draw its list
      const html = await win.webContents.executeJavaScript('document.documentElement.outerHTML');
      return { html, finalUrl: win.webContents.getURL() };
    } finally {
      if (!win.isDestroyed()) win.destroy();
    }
  });
  scanQueue = job.catch(() => {});
  return job;
}
pages.setRenderer((url) => renderPage(url));

/* ---------------------------------------------------------------- picture in picture */
// A small always-on-top player window that floats over other apps.
let pipWindow = null;
function openPip(video, time) {
  const area = screen.getDisplayMatching(mainWindow ? mainWindow.getBounds() : { x: 0, y: 0, width: 1, height: 1 }).workArea;
  const w = 480;
  const h = 270;
  if (!pipWindow || pipWindow.isDestroyed()) {
    pipWindow = new BrowserWindow({
      width: w,
      height: h,
      x: area.x + area.width - w - 24,
      y: area.y + area.height - h - 24,
      minWidth: 256,
      minHeight: 144,
      frame: false,
      alwaysOnTop: true,
      fullscreenable: false,
      title: `SecTube: ${video.title || 'Video'}`,
      backgroundColor: '#000000',
      icon: iconFile(process.platform === 'win32' ? 'ico' : 'png'),
      webPreferences: { preload: path.join(__dirname, 'pip-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
    });
    pipWindow.setAspectRatio(16 / 9);
    pipWindow.setAlwaysOnTop(true, 'floating');
    pipWindow.webContents.setWindowOpenHandler(({ url }) => {
      if (isHttpUrl(url)) shell.openExternal(url);
      return { action: 'deny' };
    });
  }
  pipWindow.pipVideo = video;
  pipWindow.loadFile(path.join(__dirname, 'renderer', 'pip.html'), {
    query: { v: video.id, t: String(Math.max(0, Math.floor(time || 0))), title: video.title || '' },
  });
  pipWindow.showInactive();
}

/* ---------------------------------------------------------------- startup */
app.whenReady().then(() => {
  if (!writable) {
    dialog.showErrorBox(
      'SecTube cannot save its data',
      `SecTube keeps all its data in its own folder, but it is not allowed to write to:\n\n${APP_DIR}\n\n` +
        'Install or move SecTube to a folder you own (for example inside your user folder) and start it again.'
    );
    app.quit();
    return;
  }

  integrateLinuxMenu();
  const migratedFrom = migrateOnFirstStart();

  // YouTube's embedded player refuses to play (error 153) when the page sends no
  // Referer, which is the case for apps loaded from file://. Add one when missing.
  session.defaultSession.webRequest.onBeforeSendHeaders(
    { urls: ['https://www.youtube-nocookie.com/*', 'https://www.youtube.com/*'] },
    (details, callback) => {
      const h = details.requestHeaders;
      if (!h.Referer && !h.referer) h.Referer = 'https://www.youtube-nocookie.com/';
      callback({ requestHeaders: h });
    }
  );

  /* ---- storage ---- */
  ipcMain.handle('store:load', () => ({
    library: readJson(LIBRARY_FILE, null),
    cache: readJson(CACHE_FILE, null),
    appDir: APP_DIR,
    dataDir: DATA_DIR,
    migratedFrom,
    linksDir: LINKS_DIR,
  }));
  ipcMain.handle('store:saveLibrary', (_e, lib) => writeJson(LIBRARY_FILE, lib));
  ipcMain.handle('store:saveCache', (_e, cache) => writeJson(CACHE_FILE, cache));

  /* ---- link text files (one per category) ---- */
  ipcMain.handle('links:read', () => {
    fs.mkdirSync(LINKS_DIR, { recursive: true });
    return fs
      .readdirSync(LINKS_DIR)
      .filter((n) => n.toLowerCase().endsWith('.txt'))
      .map((name) => ({ name, content: fs.readFileSync(path.join(LINKS_DIR, name), 'utf8') }));
  });
  ipcMain.handle('links:write', (_e, files) => {
    fs.mkdirSync(LINKS_DIR, { recursive: true });
    const keep = new Set();
    for (const f of files) {
      const file = safeLinkFile(f.name);
      if (!file) continue;
      keep.add(f.name.toLowerCase());
      let current = null;
      try {
        current = fs.readFileSync(file, 'utf8');
      } catch {
        /* new file */
      }
      if (current !== f.content) writeFileAtomic(file, f.content);
    }
    // Remove files of categories that were renamed or deleted.
    for (const n of fs.readdirSync(LINKS_DIR)) {
      if (n.toLowerCase().endsWith('.txt') && !keep.has(n.toLowerCase())) fs.unlinkSync(path.join(LINKS_DIR, n));
    }
  });

  /* ---- sources ---- */
  ipcMain.handle('yt:resolve', (_e, input) => feeds.resolveChannel(input));
  ipcMain.handle('yt:videos', (_e, channelId) => feeds.fetchChannelVideos(channelId));
  ipcMain.handle('feed:resolve', (_e, input) => feeds.resolveFeed(input));
  ipcMain.handle('yt:page', (_e, channelId, token, name) => youtube.channelVideosPage(channelId, token, name));
  ipcMain.handle('yt:search', (_e, query, token) => youtube.search(query, token));
  ipcMain.handle('yt:dates', (_e, ids) => youtube.uploadDates(Array.isArray(ids) ? ids : []));
  ipcMain.handle('feed:fetch', (_e, feedUrl) => feeds.fetchFeed(feedUrl));
  ipcMain.handle('src:resolve', (_e, input) => pages.resolveSource(input));
  ipcMain.handle('src:fetch', (_e, src) => pages.fetchSource(src));

  /* ---- shell ---- */
  ipcMain.handle('open:external', (_e, url) => {
    if (isHttpUrl(url)) return shell.openExternal(url);
  });
  ipcMain.handle('open:reader', (_e, url) => {
    if (isHttpUrl(url)) openReader(url);
  });
  ipcMain.handle('pip:open', (_e, video, time) => {
    if (video && /^[\w-]{11}$/.test(video.id)) openPip(video, time);
  });
  ipcMain.handle('pip:expand', (_e, time) => {
    if (!pipWindow || pipWindow.isDestroyed()) return;
    const video = pipWindow.pipVideo;
    pipWindow.close();
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
      mainWindow.webContents.send('pip-expand', { video, time });
    }
  });
  ipcMain.handle('pip:close', () => {
    if (pipWindow && !pipWindow.isDestroyed()) pipWindow.close();
  });
  ipcMain.handle('open:dir', (_e, which) => shell.openPath(which === 'links' ? LINKS_DIR : APP_DIR));
  ipcMain.handle('theme:set', (_e, theme) => {
    nativeTheme.themeSource = theme === 'light' ? 'light' : 'dark';
  });

  /* ---- import / export (the user picks where) ---- */
  ipcMain.handle('data:export', async (_e, payload, baseName = 'sectube-sources') => {
    const safeBase = String(baseName).replace(/[^\w-]/g, '') || 'sectube-export';
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Export',
      defaultPath: path.join(APP_DIR, `${safeBase}-${new Date().toISOString().slice(0, 10)}.json`),
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (canceled || !filePath) return false;
    fs.writeFileSync(filePath, JSON.stringify(payload, null, 2));
    return true;
  });
  ipcMain.handle('data:importOld', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Choose the folder of your older SecTube',
      properties: ['openDirectory'],
    });
    if (canceled || !filePaths[0]) return { status: 'canceled' };
    const found = findOldData(filePaths[0]);
    if (!found) return { status: 'notfound', folder: filePaths[0] };
    const { response } = await dialog.showMessageBox(mainWindow, {
      type: 'question',
      buttons: ['Replace my current sources', 'Cancel'],
      defaultId: 0,
      cancelId: 1,
      title: 'Import from older SecTube',
      message: 'Use the channels, categories and links from this folder?',
      detail: `${filePaths[0]}\n\nThey replace the sources SecTube has now. SecTube restarts its window afterwards.`,
    });
    if (response !== 0) return { status: 'canceled' };
    copyOldData(found);
    return { status: 'ok' };
  });
  ipcMain.handle('data:import', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Import',
      defaultPath: APP_DIR,
      properties: ['openFile'],
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (canceled || !filePaths[0]) return null;
    return JSON.parse(fs.readFileSync(filePaths[0], 'utf8'));
  });

  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
