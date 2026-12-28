'use strict';
/* global api */

/* ================================================================ icons */
const ICONS = {
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  home: '<path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2z"/>',
  article: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  bookmark: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
  thumb: '<path d="M7 10v12"/><path d="M15 5.9 14 10h5.8a2 2 0 0 1 1.9 2.6l-2.3 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.8a2 2 0 0 0 1.8-1.1L12 2a3.1 3.1 0 0 1 3 3.9z"/>',
  history: '<path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5M12 7v5l3.5 2"/>',
  rss: '<path d="M4 11a9 9 0 0 1 9 9M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1.2"/>',
  settings: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  search: '<circle cx="11" cy="11" r="7.5"/><path d="m21 21-4.6-4.6"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  up: '<path d="m18 15-6-6-6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  pip: '<rect x="2" y="4" width="20" height="16" rx="2"/><rect x="12" y="11" width="7" height="6" rx="1"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
  external: '<path d="M15 3h6v6M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  tag: '<path d="M12 2H4a2 2 0 0 0-2 2v8l10 10 10-10z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  folder: '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8l-2-3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z"/>',
};
const icon = (name) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;

/* ================================================================ state */
const DEFAULT_SETTINGS = {
  theme: 'dark',
  hideShorts: true,
  refreshMinutes: 30,
  notify: true,
  topicOn: false,
  topicName: 'Cybersecurity',
  topicKeywords:
    'security, hacking, hacker, exploit, vulnerability, CVE, zero-day, 0day, malware, ransomware, phishing, pentest, penetration, red team, blue team, reverse engineering, CTF, OSINT, privacy, threat, forensics, bug bounty, crypto, defcon, black hat',
  articlesIn: 'app',
  homeShowsAll: true,
  saveSearches: true,
};
const CAP_VIDEOS_PER_CHANNEL = 2000;
const PAGE = 20; // videos shown per "See more"
const CAP_ARTICLES_PER_FEED = 300;
const CAP_HISTORY = 500;

const state = {
  lib: null,
  cache: { videos: {}, articles: {}, fetchedAt: null },
  appDir: '',
  linksDir: '',
  linksReady: false, // link files are written only after they have been read once
  prevSeen: null,
  view: 'home',
  source: null, // { kind: 'channel'|'feed', id }
  category: null, // category id when view === 'category'
  catTab: 'videos',
  addCategory: '', // category preselected in the add forms
  query: '',
  limit: PAGE, // how many items the current list shows
  viewKey: '',
  loadingMore: false,
  paging: {}, // per channel, this session: { token, exhausted, failed, lastTs }
  search: { query: '', tab: 'youtube', videos: [], channels: [], token: null, loading: false, error: null, addCategory: '' },
  range: 'all',
  sort: 'newest',
  refreshing: false,
  timer: null,
  index: new Map(),
};

function defaultLibrary() {
  return {
    version: 1,
    settings: { ...DEFAULT_SETTINGS },
    channels: [],
    feeds: [],
    categories: [],
    saved: [],
    liked: [],
    history: [],
    readIds: [],
    lastSeenAt: null,
  };
}

/* ================================================================ utils */
const $ = (sel, el = document) => el.querySelector(sel);
const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const keyOf = (item) => `${item.type}:${item.id}`;
const ts = (iso) => (iso ? Date.parse(iso) || 0 : 0);
const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

function ago(iso) {
  if (!iso) return '';
  const s = (Date.parse(iso) - Date.now()) / 1000;
  const units = [
    ['year', 31536000],
    ['month', 2592000],
    ['week', 604800],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ];
  for (const [u, sec] of units) if (Math.abs(s) >= sec) return rtf.format(Math.round(s / sec), u);
  return 'just now';
}
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const views = (n) => (n == null ? '' : `${compact.format(n)} views`);

function debounce(fn, ms) {
  let t;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
}

async function mapLimit(items, limit, fn) {
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      await fn(items[idx], idx);
    }
  });
  await Promise.all(workers);
}

function mergeItems(oldArr = [], newArr = [], cap) {
  const map = new Map(oldArr.map((i) => [i.id, i]));
  for (const n of newArr) {
    const o = map.get(n.id);
    if (!o) {
      map.set(n.id, n);
      continue;
    }
    const m = { ...o, ...n };
    // An exact date (from the RSS feed) beats one estimated from "3 days ago".
    const exactOld = o.published && !o.approxDate;
    const exactNew = n.published && !n.approxDate;
    if (n.dateUnknown && o.published) {
      m.published = o.published;
      m.dateUnknown = o.dateUnknown;
    }
    if (exactOld && !exactNew) {
      m.published = o.published;
      m.approxDate = false;
    } else if (exactNew) m.approxDate = false;
    for (const k of ['description', 'duration', 'views', 'channelAvatar']) if (n[k] == null || n[k] === '') m[k] = o[k];
    map.set(n.id, m);
  }
  return [...map.values()].sort((a, b) => ts(b.published) - ts(a.published)).slice(0, cap);
}

function splitInputs(text) {
  return [...new Set(String(text).split(/[\s,]+/).map((s) => s.trim()).filter(Boolean))];
}

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}
function faviconOf(url) {
  try {
    return new URL(url).origin + '/favicon.ico';
  } catch {
    return '';
  }
}

let toastTimer;
function toast(msg, ms = 3800) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), ms);
}

const saveLibrary = debounce(() => {
  if (state.frozen) return; // importing older data: don't overwrite the copied files
  api.saveLibrary(state.lib).catch((e) => toast(`Could not save: ${e.message}`));
  if (state.linksReady) api.writeLinks(buildLinkFiles()).catch((e) => toast(`Could not save the link files: ${e.message}`));
}, 250);
const saveCache = () => (state.frozen ? Promise.resolve() : api.saveCache(state.cache)).catch((e) => toast(`Could not save cache: ${e.message}`));

/* ================================================================ data access */
const S = () => state.lib.settings;
const channelById = (id) => state.lib.channels.find((c) => c.channelId === id);
const feedById = (id) => state.lib.feeds.find((f) => f.id === id);

/* ---------------------------------------------------------------- categories */
const CAT_COLORS = ['#f2a93b', '#5aa9e6', '#57c78f', '#e46a8e', '#a78bfa', '#f07f4f', '#4fd1c5', '#c0ca33', '#9aa5b1', '#ff8fab'];
const categoryById = (id) => (id ? state.lib.categories.find((c) => c.id === id) : null);
const catColor = (c) => CAT_COLORS[(c.colorIndex || 0) % CAT_COLORS.length];
const catDot = (c, cls = 'cat-dot') => `<span class="${cls}" style="background:${catColor(c)}" aria-hidden="true"></span>`;

// The one category an item belongs to: the category of the channel or site it came from.
function sourceCategory(item) {
  const src = item.type === 'video' ? channelById(item.channelId) : feedById(item.feedId);
  return src && categoryById(src.categoryId) ? src.categoryId : null;
}
function categoryOptions(selected, noneLabel = 'No category') {
  return (
    `<option value="">${noneLabel}</option>` +
    state.lib.categories.map((c) => `<option value="${esc(c.id)}"${selected === c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')
  );
}
// New videos a channel posted since you last opened that channel (and haven't watched).
// Only videos with exact dates from the channel's feed count, so "See more" doesn't light dots.
function unseenByChannel() {
  const watched = new Set(state.lib.history.filter((h) => h.type === 'video').map((h) => h.id));
  const out = {};
  for (const c of state.lib.channels) {
    const seen = ts(c.seenAt);
    out[c.channelId] = (state.cache.videos[c.channelId] || []).filter(
      (v) => !v.approxDate && !(S().hideShorts && v.isShort) && ts(v.published) > seen && !watched.has(v.id)
    ).length;
  }
  return out;
}

function newCountsByCategory(unseen) {
  const counts = {};
  for (const c of state.lib.channels) {
    if (categoryById(c.categoryId) && unseen[c.channelId]) counts[c.categoryId] = (counts[c.categoryId] || 0) + unseen[c.channelId];
  }
  if (state.prevSeen) {
    for (const a of allArticles()) {
      const c = isNew(a) && sourceCategory(a);
      if (c) counts[c] = (counts[c] || 0) + 1;
    }
  }
  return counts;
}

function markChannelSeen(channelId) {
  const c = channelById(channelId);
  if (c) {
    c.seenAt = new Date().toISOString();
    saveLibrary();
  }
}

function allVideos() {
  const out = [];
  for (const ch of state.lib.channels) for (const v of state.cache.videos[ch.channelId] || []) out.push(v);
  return out;
}
function allArticles() {
  const out = [];
  for (const f of state.lib.feeds) for (const a of state.cache.articles[f.id] || []) out.push(a);
  return out;
}

function keywords() {
  return S()
    .topicKeywords.split(',')
    .map((k) => k.trim().toLowerCase())
    .filter(Boolean);
}
function haystack(i) {
  return [i.title, i.description, i.snippet, i.channelName, i.source, i.author].filter(Boolean).join(' ').toLowerCase();
}

function applyFilters(items, { useSource = true, useRange = true, category, query = state.query } = {}) {
  let out = items;
  // category: undefined = any, null = only items without a category, id = only that category
  if (category !== undefined) out = out.filter((i) => sourceCategory(i) === category);
  if (S().hideShorts) out = out.filter((i) => !i.isShort);
  if (useSource && state.source) {
    out = out.filter((i) => (state.source.kind === 'channel' ? i.channelId === state.source.id : i.feedId === state.source.id));
  }
  if (useRange && state.range !== 'all') {
    const span = { day: 864e5, week: 7 * 864e5, month: 30 * 864e5 }[state.range];
    const now = Date.now();
    out = out.filter((i) => i.published && now - ts(i.published) <= span);
  }
  if (S().topicOn) {
    const kw = keywords();
    if (kw.length) out = out.filter((i) => kw.some((k) => haystack(i).includes(k)));
  }
  if (query) {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    out = out.filter((i) => {
      const h = haystack(i);
      return terms.every((t) => h.includes(t));
    });
  }
  const sorted = [...out];
  if (state.sort === 'oldest') sorted.sort((a, b) => ts(a.published) - ts(b.published));
  else if (state.sort === 'views') sorted.sort((a, b) => (b.views ?? -1) - (a.views ?? -1));
  else sorted.sort((a, b) => ts(b.published) - ts(a.published));
  return sorted;
}

const isNew = (i) => !i.fromSearch && state.prevSeen && ts(i.published) > ts(state.prevSeen);
const inList = (list, item) => state.lib[list].some((x) => keyOf(x) === keyOf(item));

function toggleList(list, item) {
  const k = keyOf(item);
  const arr = state.lib[list];
  const idx = arr.findIndex((x) => keyOf(x) === k);
  if (idx >= 0) arr.splice(idx, 1);
  else arr.unshift({ ...item, addedAt: new Date().toISOString() });
  saveLibrary();
  return idx < 0;
}

function addHistory(item) {
  const k = keyOf(item);
  state.lib.history = [{ ...item, watchedAt: new Date().toISOString() }, ...state.lib.history.filter((x) => keyOf(x) !== k)].slice(0, CAP_HISTORY);
  if (item.type === 'article' && !state.lib.readIds.includes(item.id)) {
    state.lib.readIds = [item.id, ...state.lib.readIds].slice(0, 3000);
  }
  saveLibrary();
}

/* ================================================================ rendering: pieces */
function avatarHtml(avatar, name, cls = 'avatar') {
  const letter = (name || '?').trim().charAt(0).toUpperCase();
  if (avatar) return `<img class="${cls}" src="${esc(avatar)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-letter="${esc(letter)}">`;
  return `<span class="${cls} letter" aria-hidden="true">${esc(letter)}</span>`;
}

function toolBtn(action, on, item) {
  const isArticle = item.type === 'article';
  const titles = {
    save: on ? 'Remove from saved' : isArticle ? 'Save for later' : 'Save to watch later',
    like: on ? 'Remove like' : 'Like',
  };
  return `<button class="tool${on ? ' on' : ''}" data-action="${action}" title="${titles[action]}" aria-label="${titles[action]}" aria-pressed="${on}">${icon(
    action === 'save' ? 'bookmark' : 'thumb'
  )}</button>`;
}

function videoCard(v, watchedIds) {
  const k = keyOf(v);
  state.index.set(k, v);
  const ch = channelById(v.channelId);
  const watched = watchedIds.has(v.id);
  const meta = [views(v.views), ago(v.published)].filter(Boolean).join(' • ');
  return `<article class="card${watched ? ' watched' : ''}" data-key="${esc(k)}">
    <button class="thumb" data-action="open" aria-label="Play ${esc(v.title)}">
      <img src="${esc(v.thumb)}" alt="" loading="lazy">
      ${isNew(v) ? '<span class="badge new">New</span>' : ''}
      ${watched ? '<span class="badge kind left">Watched</span>' : ''}
      ${v.duration ? `<span class="badge kind">${esc(v.duration)}</span>` : v.isShort ? '<span class="badge kind">Short</span>' : ''}
    </button>
    <div class="card-tools">${toolBtn('save', inList('saved', v), v)}${toolBtn('like', inList('liked', v), v)}</div>
    <div class="card-meta">
      ${avatarHtml((ch && ch.avatar) || v.channelAvatar, v.channelName)}
      <div class="card-text">
        <h3 class="card-title"><a href="#" class="title-link" data-action="open">${esc(v.title)}</a></h3>
        <p class="card-sub">${ch ? `<button class="linklike" data-action="source" data-kind="channel" data-id="${esc(v.channelId)}">${esc(v.channelName)}</button>` : esc(v.channelName)}</p>
        <p class="card-sub">${esc(meta)}</p>
      </div>
    </div>
  </article>`;
}

function articleRow(a) {
  const k = keyOf(a);
  state.index.set(k, a);
  const feed = feedById(a.feedId);
  const read = state.lib.readIds.includes(a.id);
  const foot = [a.author, a.dateUnknown ? `added ${ago(a.published)}` : ago(a.published)].filter(Boolean).join(' • ');
  const fav = faviconOf((feed && feed.siteUrl) || a.url);
  return `<article class="row${read ? ' read' : ''}${a.image ? '' : ' no-img'}" data-key="${esc(k)}">
    <div>
      <div class="row-source">
        ${fav ? `<img class="favicon" src="${esc(fav)}" alt="" loading="lazy">` : ''}
        <button class="linklike" data-action="source" data-kind="feed" data-id="${esc(a.feedId)}">${esc(a.source || hostOf(a.url))}</button>
        ${isNew(a) ? '<span class="badge new">New</span>' : ''}
      </div>
      <h3 class="row-title"><a href="#" class="title-link" data-action="open">${esc(a.title)}</a></h3>
      ${a.snippet ? `<p class="row-snippet">${esc(a.snippet)}</p>` : ''}
      <div class="row-foot">
        <span>${esc(foot)}</span><span class="grow"></span>
        ${toolBtn('save', inList('saved', a), a)}${toolBtn('like', inList('liked', a), a)}
        <button class="tool" data-action="external" title="Open in browser" aria-label="Open in browser">${icon('external')}</button>
      </div>
    </div>
    ${a.image ? `<img class="row-img" src="${esc(a.image)}" alt="" loading="lazy" data-action="open" referrerpolicy="no-referrer">` : ''}
  </article>`;
}

function videoGrid(items, withDivider) {
  const watchedIds = new Set(state.lib.history.filter((h) => h.type === 'video').map((h) => h.id));
  let html = '';
  let dividerPlaced = false;
  items.forEach((v, i) => {
    if (withDivider && !dividerPlaced && i > 0 && !isNew(v) && isNew(items[i - 1])) {
      html += '<div class="new-divider" role="separator">Older than your last visit</div>';
      dividerPlaced = true;
    }
    html += videoCard(v, watchedIds);
  });
  return `<section class="grid">${html}</section>`;
}

function articleList(items, withDivider) {
  let html = '';
  let dividerPlaced = false;
  items.forEach((a, i) => {
    if (withDivider && !dividerPlaced && i > 0 && !isNew(a) && isNew(items[i - 1])) {
      html += '<div class="new-divider" role="separator">Older than your last visit</div>';
      dividerPlaced = true;
    }
    html += articleRow(a);
  });
  return `<section class="list">${html}</section>`;
}

function filterBar(kind) {
  const ranges = [
    ['all', 'All time'],
    ['day', 'Today'],
    ['week', 'This week'],
    ['month', 'This month'],
  ];
  const inScope = (src) => (state.view === 'category' ? src.categoryId === state.category : true);
  const sources =
    kind === 'video'
      ? state.lib.channels.filter(inScope).map((c) => [c.channelId, c.name, 'channel'])
      : state.lib.feeds.filter(inScope).map((f) => [f.id, f.title, 'feed']);
  const current = state.source ? state.source.id : '';
  return `<div class="filters">
    <div class="chips" role="group" aria-label="Date range">
      ${ranges.map(([v, l]) => `<button class="chip${state.range === v ? ' on' : ''}" data-action="range" data-val="${v}" aria-pressed="${state.range === v}">${l}</button>`).join('')}
    </div>
    <select class="select" data-control="sort" aria-label="Sort">
      <option value="newest"${state.sort === 'newest' ? ' selected' : ''}>Newest first</option>
      <option value="oldest"${state.sort === 'oldest' ? ' selected' : ''}>Oldest first</option>
      ${kind === 'video' ? `<option value="views"${state.sort === 'views' ? ' selected' : ''}>Most viewed</option>` : ''}
    </select>
    <select class="select" data-control="source" data-kind="${kind === 'video' ? 'channel' : 'feed'}" aria-label="Source">
      <option value="">${kind === 'video' ? 'All channels' : 'All sources'}</option>
      ${sources.map(([id, name]) => `<option value="${esc(id)}"${current === id ? ' selected' : ''}>${esc(name)}</option>`).join('')}
    </select>
    <span class="spacer"></span>
    ${S().topicOn ? `<button class="topic-pill" data-action="topic-off" title="Turn off the topic filter">${esc(S().topicName || 'Topic')} only ${icon('x').replace('class="i"', 'class="i" style="width:15px;height:15px"')}</button>` : ''}
  </div>`;
}

function lastChecked() {
  return state.cache.fetchedAt ? `checked ${ago(state.cache.fetchedAt)}` : 'not checked yet';
}

/* ================================================================ rendering: views */
/* ================================================================ "See more" */
function viewKey() {
  return [state.view, state.category, state.catTab, state.source && state.source.id, state.range, state.sort, S().topicOn, S().hideShorts, state.search.query, state.search.tab].join('|');
}

// Channels whose videos can appear in the current list.
function scopeChannels() {
  const L = state.lib;
  if (state.source && state.source.kind === 'channel') return L.channels.filter((c) => c.channelId === state.source.id);
  if (state.view === 'category') return L.channels.filter((c) => c.categoryId === state.category);
  if (state.view === 'home') return S().homeShowsAll ? L.channels : L.channels.filter((c) => !categoryById(c.categoryId));
  return [];
}
function currentVideoItems() {
  if (state.view === 'home') return applyFilters(allVideos(), homeScope());
  if (state.view === 'category') return applyFilters(allVideos(), { category: state.category });
  return [];
}
function oldestKnown(channelId) {
  const vids = state.cache.videos[channelId] || [];
  return vids.length ? Math.min(...vids.map((v) => ts(v.published))) : null;
}
const pagingOf = (id) => (state.paging[id] ||= { token: null, exhausted: false, failed: false, lastTs: Infinity });
function canFetchOlder() {
  return state.sort === 'newest' && scopeChannels().some((c) => !pagingOf(c.channelId).exhausted && !pagingOf(c.channelId).failed);
}

// Keep a page's estimated dates in newest-first order, anchored to exact RSS dates.
function alignDates(page, known, p) {
  const exact = new Map(known.filter((v) => !v.approxDate).map((v) => [v.id, ts(v.published)]));
  let prev = p.lastTs;
  const out = page.map((v) => {
    const t = exact.has(v.id) ? exact.get(v.id) : Math.min(ts(v.published), prev - 6e4);
    prev = t;
    return { ...v, published: new Date(t).toISOString() };
  });
  p.lastTs = prev;
  return out;
}

// Load the next older page(s) of one channel, until something older than we had arrives.
async function loadOlder(c) {
  const p = pagingOf(c.channelId);
  const before = oldestKnown(c.channelId);
  for (let i = 0; i < 10; i++) {
    let r;
    try {
      r = await api.channelPage(c.channelId, p.token, c.name);
    } catch (err) {
      p.failed = true;
      p.error = err.message;
      return;
    }
    const known = state.cache.videos[c.channelId] || [];
    const page = alignDates(r.videos, known, p);
    state.cache.videos[c.channelId] = mergeItems(known, page, CAP_VIDEOS_PER_CHANNEL);
    p.token = r.token;
    if (!r.token) {
      p.exhausted = true;
      return;
    }
    if (page.length && (before === null || Math.min(...page.map((v) => ts(v.published))) < before)) return;
  }
}

// Make sure the first n videos of the current list are complete: fetch older pages for every
// channel that could still have videos newer than the n-th one.
async function fillVideosTo(n) {
  for (let round = 0; round < 6; round++) {
    const items = currentVideoItems();
    const cutoff = items.length >= n ? ts(items[n - 1].published) : -Infinity;
    const need = scopeChannels().filter((c) => {
      const p = pagingOf(c.channelId);
      if (p.exhausted || p.failed) return false;
      const oldest = oldestKnown(c.channelId);
      return oldest === null || oldest > cutoff;
    });
    if (!need.length) return;
    setStatus(`Loading older videos from ${plural(need.length, 'channel')}…`);
    await mapLimit(need, 4, loadOlder);
  }
}

async function seeMore() {
  if (state.loadingMore) return;
  if (state.view === 'search' && state.search.tab === 'youtube') return searchMore();
  const key = state.viewKey;
  const isVideoList = state.view === 'home' || (state.view === 'category' && state.catTab === 'videos');
  const listed = isVideoList
    ? currentVideoItems().length
    : (state.view === 'articles' ? applyFilters(allArticles(), homeScope()) : applyFilters(allArticles(), { category: state.category })).length;
  const target = Math.min(state.limit, listed) + PAGE; // 20 more than what is on screen now
  if (isVideoList && canFetchOlder()) {
    state.loadingMore = true;
    render({ keepScroll: true });
    const failedBefore = new Set(Object.keys(state.paging).filter((id) => state.paging[id].failed));
    try {
      await fillVideosTo(target);
    } finally {
      state.loadingMore = false;
      setStatus('');
    }
    await saveCache();
    const failed = Object.entries(state.paging).filter(([id, p]) => p.failed && !failedBefore.has(id));
    if (failed.length) {
      const names = failed.map(([id]) => (channelById(id) || {}).name).filter(Boolean);
      toast(`Could not load older videos from ${names.slice(0, 3).join(', ')}${names.length > 3 ? ` and ${names.length - 3} more` : ''}: ${failed[0][1].error}`, 6000);
    }
  }
  if (state.viewKey === key) state.limit = target;
  render({ keepScroll: true });
}

function moreRow(total, canFetch) {
  if (state.loadingMore) return `<div class="more-row"><button class="btn loading" disabled>${icon('refresh')}Loading…</button></div>`;
  const shown = Math.min(total, state.limit);
  if (total > state.limit || canFetch) {
    return `<div class="more-row"><button class="btn more-btn" data-action="see-more">See more</button>
      <span class="more-note">Showing ${shown} of ${total}${canFetch && total <= state.limit ? ' stored, more on YouTube' : ''}</span></div>`;
  }
  return total > PAGE ? `<div class="more-row"><span class="more-note">You’ve reached the end: all ${total} shown.</span></div>` : '';
}

function homeScope() {
  return state.source || S().homeShowsAll ? {} : { category: null };
}
function allCategorizedNote(kind) {
  return `<div class="empty"><h2>All your ${kind} are in categories</h2>
    <p>Open a category in the sidebar, or turn on “Show every category on Home and Articles” in Settings.</p>
    <button class="btn" data-nav="settings">Open settings</button></div>`;
}

function viewHome() {
  const all = allVideos();
  const items = applyFilters(all, homeScope());
  const ch = state.source && channelById(state.source.id);
  const newCount = items.filter(isNew).length;
  const title = ch ? ch.name : 'Latest videos';
  const summary = ch
    ? `${plural(items.length, 'video')}, ${lastChecked()}`
    : `${plural(items.length, 'video')} from ${plural(state.lib.channels.filter((c) => S().homeShowsAll || !categoryById(c.categoryId)).length, 'channel')}${newCount ? `, ${newCount} new since your last visit` : ''}, ${lastChecked()}`;

  if (!state.lib.channels.length) {
    return `<div class="empty"><h2>Add the channels you want to follow</h2>
      <p>Paste YouTube channel links and SecTube collects their newest videos here, sorted by date. No account or login needed.</p>
      <button class="btn primary" data-nav="sources">${icon('plus')}Add channels</button></div>`;
  }
  let body;
  if (all.length && !S().homeShowsAll && !state.source && !applyFilters(all, { category: null, useRange: false }).length) body = allCategorizedNote('channels');
  else if (!all.length) body = `<div class="empty"><h2>No videos yet</h2><p>Your channels haven’t been checked yet, or the check failed. Check now or open Sources to see errors.</p><button class="btn primary" data-action="refresh">${icon('refresh')}Check now</button></div>`;
  else if (!items.length) body = `<div class="empty"><h2>Nothing matches these filters</h2><p>Try a wider date range, another channel, or clear the search.</p><button class="btn" data-action="reset-filters">Clear filters</button></div>`;
  else body = videoGrid(items.slice(0, state.limit), state.sort === 'newest') + moreRow(items.length, canFetchOlder());
  return `<div class="view-head"><h1>${esc(title)}</h1><p>${esc(summary)}</p>
    ${ch ? `<button class="btn" data-action="external-url" data-url="${esc(ch.url)}">${icon('external')}Open on YouTube</button>` : ''}</div>
    ${filterBar('video')}${body}`;
}

function viewArticles() {
  const all = allArticles();
  const items = applyFilters(all, homeScope());
  const f = state.source && feedById(state.source.id);
  const newCount = items.filter(isNew).length;
  const summary = f
    ? `${plural(items.length, 'article')}, ${lastChecked()}`
    : `${plural(items.length, 'article')} from ${plural(state.lib.feeds.filter((f) => S().homeShowsAll || !categoryById(f.categoryId)).length, 'source')}${newCount ? `, ${newCount} new since your last visit` : ''}, ${lastChecked()}`;
  if (!state.lib.feeds.length) {
    return `<div class="empty"><h2>Add blogs, news sites and Medium writers</h2>
      <p>Paste any site, Medium profile, publication or tag. SecTube finds its feed and lists new articles here by date.</p>
      <button class="btn primary" data-nav="sources">${icon('plus')}Add article sources</button></div>`;
  }
  let body;
  if (all.length && !S().homeShowsAll && !state.source && !applyFilters(all, { category: null, useRange: false }).length) body = allCategorizedNote('article sources');
  else if (!all.length) body = `<div class="empty"><h2>No articles yet</h2><p>Your sources haven’t been checked yet, or the check failed.</p><button class="btn primary" data-action="refresh">${icon('refresh')}Check now</button></div>`;
  else if (!items.length) body = `<div class="empty"><h2>Nothing matches these filters</h2><p>Try a wider date range, another source, or clear the search.</p><button class="btn" data-action="reset-filters">Clear filters</button></div>`;
  else body = articleList(items.slice(0, state.limit), state.sort === 'newest') + moreRow(items.length, false);
  return `<div class="view-head"><h1>${esc(f ? f.title : 'Articles and reports')}</h1><p>${esc(summary)}</p></div>
    ${filterBar('article')}${body}`;
}

function viewCategory() {
  const cat = categoryById(state.category);
  if (!cat) {
    state.view = 'home';
    return viewHome();
  }
  const chs = state.lib.channels.filter((c) => c.categoryId === cat.id);
  const fds = state.lib.feeds.filter((f) => f.categoryId === cat.id);
  const head = `<div class="view-head"><h1>${catDot(cat, 'cat-dot big')}${esc(cat.name)}</h1>
    <p>${plural(chs.length, 'channel')}, ${plural(fds.length, 'article source')}, ${lastChecked()}</p>
    <button class="btn" data-action="add-to-category" data-id="${esc(cat.id)}">${icon('plus')}Add links</button></div>`;
  if (!chs.length && !fds.length) {
    return `${head}<div class="empty"><h2>${esc(cat.name)} is empty</h2>
      <p>Add YouTube channels or article sites and choose ${esc(cat.name)} as their category. Their videos and articles will show up here only.</p>
      <button class="btn primary" data-action="add-to-category" data-id="${esc(cat.id)}">${icon('plus')}Add links to ${esc(cat.name)}</button></div>`;
  }
  if (state.catTab === 'videos' && !chs.length) state.catTab = 'articles';
  if (state.catTab === 'articles' && !fds.length) state.catTab = 'videos';
  const vids = applyFilters(allVideos(), { category: cat.id });
  const arts = applyFilters(allArticles(), { category: cat.id });
  const tab = (id, label, n, has) =>
    has ? `<button class="tab${state.catTab === id ? ' on' : ''}" data-action="cat-tab" data-val="${id}" role="tab" aria-selected="${state.catTab === id}">${label}<span class="n">${n}</span></button>` : '';
  const tabs = `<div class="tabs" role="tablist">${tab('videos', 'Videos', vids.length, chs.length)}${tab('articles', 'Articles', arts.length, fds.length)}</div>`;
  const isVid = state.catTab === 'videos';
  const items = isVid ? vids : arts;
  const body = items.length
    ? isVid
      ? videoGrid(items.slice(0, state.limit), state.sort === 'newest') + moreRow(items.length, canFetchOlder())
      : articleList(items.slice(0, state.limit), state.sort === 'newest') + moreRow(items.length, false)
    : `<div class="empty"><h2>Nothing matches these filters</h2><p>Try a wider date range or clear the search. If you just added links, click refresh.</p><button class="btn" data-action="reset-filters">Clear filters</button></div>`;
  return `${head}${tabs}${filterBar(isVid ? 'video' : 'article')}${body}`;
}

function viewCollection(list, title, emptyText) {
  const items = applyFilters(state.lib[list], { useSource: false, useRange: false });
  const vids = items.filter((i) => i.type === 'video');
  const arts = items.filter((i) => i.type === 'article');
  const head = `<div class="view-head"><h1>${title}</h1><p>${plural(items.length, 'item')}</p>
    ${list === 'history' && items.length ? '<button class="btn danger" data-action="clear-history">Clear history</button>' : ''}</div>`;
  if (!items.length) return `${head}<div class="empty"><p>${emptyText}</p></div>`;
  return `${head}
    ${vids.length ? `${arts.length ? '<h2 class="sub-head">Videos</h2>' : ''}${videoGrid(vids, false)}` : ''}
    ${arts.length ? `${vids.length ? '<h2 class="sub-head">Articles</h2>' : ''}${articleList(arts, false)}` : ''}`;
}

function viewSearch() {
  const sr = state.search;
  const libVids = applyFilters(allVideos(), { useSource: false, useRange: false, query: sr.query });
  const libArts = applyFilters(allArticles(), { useSource: false, useRange: false, query: sr.query });
  const tab = (id, label, n) =>
    `<button class="tab${sr.tab === id ? ' on' : ''}" data-action="search-tab" data-val="${id}" role="tab" aria-selected="${sr.tab === id}">${label}${n != null ? `<span class="n">${n}</span>` : ''}</button>`;
  const head = `<div class="view-head"><h1>Results for “${esc(sr.query)}”</h1></div>
    <div class="tabs" role="tablist">${tab('youtube', 'All of YouTube', sr.loading && !sr.videos.length ? null : sr.videos.length)}${tab('library', 'In my library', libVids.length + libArts.length)}</div>`;

  if (sr.tab === 'library') {
    if (!libVids.length && !libArts.length) return `${head}<div class="empty"><p>Nothing in your channels or article sources matches. Try fewer words.</p></div>`;
    return `${head}
      ${libVids.length ? `<h2 class="sub-head">Videos</h2>${videoGrid(libVids, false)}` : ''}
      ${libArts.length ? `<h2 class="sub-head">Articles</h2>${articleList(libArts, false)}` : ''}`;
  }
  if (sr.loading && !sr.videos.length) return `${head}<div class="loading-block">${icon('refresh')}<span>Searching YouTube…</span></div>`;
  if (sr.error && !sr.videos.length) {
    return `${head}<div class="empty"><h2>YouTube search didn’t work</h2><p>${esc(sr.error)}</p><button class="btn primary" data-action="search-retry">${icon('refresh')}Try again</button></div>`;
  }
  if (!sr.videos.length && !sr.channels.length) return `${head}<div class="empty"><p>YouTube found no videos for this search.</p></div>`;

  let channels = '';
  if (sr.channels.length) {
    const cards = sr.channels
      .slice(0, 6)
      .map((c) => {
        const followed = channelById(c.channelId);
        return `<div class="ch-card">${avatarHtml(c.avatar, c.name, 'avatar big')}
          <div class="ch-info"><div class="ch-name">${esc(c.name)}</div><div class="ch-sub">${esc([c.handle, c.subscribers].filter(Boolean).join(' • '))}</div></div>
          ${followed ? '<span class="following">In your list</span>' : `<button class="btn small" data-action="follow-channel" data-id="${esc(c.channelId)}">${icon('plus')}Add</button>`}</div>`;
      })
      .join('');
    const catSel = state.lib.categories.length
      ? `<label class="field inline-field"><span>Add to</span><select class="select" data-control="search-cat">${categoryOptions(sr.addCategory)}</select></label>`
      : '';
    channels = `<div class="sub-head-row"><h2 class="sub-head">Channels</h2>${catSel}</div><div class="ch-results">${cards}</div><h2 class="sub-head">Videos</h2>`;
  }
  const more = state.loadingMore
    ? `<div class="more-row"><button class="btn loading" disabled>${icon('refresh')}Loading…</button></div>`
    : sr.token
      ? `<div class="more-row"><button class="btn more-btn" data-action="see-more">See more</button><span class="more-note">${plural(sr.videos.length, 'result')} so far</span></div>`
      : `<div class="more-row"><span class="more-note">End of results.</span></div>`;
  return `${head}${channels}${videoGrid(sr.videos, false)}${more}`;
}

function rememberSearch(q) {
  if (!S().saveSearches) return;
  const list = (state.lib.searchHistory || []).filter((x) => x.toLowerCase() !== q.toLowerCase());
  state.lib.searchHistory = [q, ...list].slice(0, 30);
  saveLibrary();
}

/* ---------------------------------------------------------------- exact upload dates */
// Search results and "See more" pages only say "3 years ago"; look up the real upload dates.
const exactDates = {};
function applyExactDates(videos) {
  let changed = false;
  for (const v of videos) {
    const d = exactDates[v.id];
    if (d && (v.approxDate || !v.published)) {
      v.published = d;
      v.approxDate = false;
      changed = true;
    }
  }
  return changed;
}
async function fillExactDates(videos, onDone) {
  const ids = videos.filter((v) => (v.approxDate || !v.published) && !(v.id in exactDates)).map((v) => v.id);
  if (!ids.length) return;
  for (const id of ids) exactDates[id] = exactDates[id] || null; // don't ask twice while loading
  try {
    Object.assign(exactDates, await api.videoDates(ids));
  } catch {
    return;
  }
  if (applyExactDates(videos) && onDone) onDone();
}

async function runSearch(q) {
  q = String(q || '').trim();
  if (!q) return;
  rememberSearch(q);
  hideSearchPop();
  const sr = { query: q, tab: 'youtube', videos: [], channels: [], token: null, loading: true, error: null, addCategory: state.search.addCategory || '' };
  state.search = sr;
  state.view = 'search';
  state.source = null;
  render();
  try {
    const r = await api.searchYouTube(q);
    sr.videos = r.videos;
    sr.channels = r.channels;
    sr.token = r.token;
    applyExactDates(sr.videos);
    fillExactDates(sr.videos, () => state.search === sr && state.view === 'search' && render({ keepScroll: true }));
  } catch (err) {
    sr.error = err.message;
  }
  sr.loading = false;
  if (state.search === sr && state.view === 'search') render({ keepScroll: true });
}

async function searchMore() {
  const sr = state.search;
  if (!sr.token || sr.loading) return;
  sr.loading = true;
  state.loadingMore = true;
  render({ keepScroll: true });
  try {
    const r = await api.searchYouTube(sr.query, sr.token);
    const ids = new Set(sr.videos.map((v) => v.id));
    const fresh = r.videos.filter((v) => !ids.has(v.id));
    sr.videos.push(...fresh);
    sr.token = r.token;
    applyExactDates(fresh);
    fillExactDates(fresh, () => state.search === sr && state.view === 'search' && render({ keepScroll: true }));
  } catch (err) {
    toast(`Could not load more results: ${err.message}`);
  } finally {
    sr.loading = false;
    state.loadingMore = false;
  }
  if (state.search === sr && state.view === 'search') render({ keepScroll: true });
}

async function followChannel(btn, channelId) {
  btn.disabled = true;
  btn.textContent = 'Adding…';
  try {
    const r = await api.resolveChannel(channelId);
    if (!channelById(r.channelId)) {
      const categoryId = categoryById(state.search.addCategory) ? state.search.addCategory : null;
      const now = new Date().toISOString();
      state.lib.channels.push({ channelId: r.channelId, name: r.name, avatar: r.avatar, url: r.url, inputUrl: r.url, categoryId, addedAt: now, lastFetched: now, seenAt: now, error: null });
      state.cache.videos[r.channelId] = mergeItems([], r.videos, CAP_VIDEOS_PER_CHANNEL);
      saveLibrary();
      await saveCache();
      toast(`Added ${r.name}${categoryId ? ` to ${categoryById(categoryId).name}` : ''}.`);
    }
  } catch (err) {
    toast(`Could not add this channel: ${err.message}`);
  }
  render({ keepScroll: true });
}

function moveSelect(kind, id, name, current) {
  if (!state.lib.categories.length) return '';
  return `<select class="select small" data-control="move" data-kind="${kind}" data-id="${esc(id)}" aria-label="Category for ${esc(name)}" title="Category">${categoryOptions(current || '')}</select>`;
}

function viewSources() {
  const cats = state.lib.categories;
  const chRows = state.lib.channels
    .map((c) => {
      const n = (state.cache.videos[c.channelId] || []).length;
      const detail = c.error ? `<div class="src-detail err">Last check failed: ${esc(c.error)}</div>` : `<div class="src-detail">${n} videos stored${c.lastFetched ? `, checked ${ago(c.lastFetched)}` : ''}</div>`;
      return `<li>${avatarHtml(c.avatar, c.name)}<div class="src-info"><div class="src-name">${esc(c.name)}</div>${detail}</div>
        ${moveSelect('channel', c.channelId, c.name, c.categoryId)}
        <button class="tool" data-action="external-url" data-url="${esc(c.url)}" title="Open on YouTube" aria-label="Open ${esc(c.name)} on YouTube">${icon('external')}</button>
        <button class="tool" data-action="remove-channel" data-id="${esc(c.channelId)}" title="Remove channel" aria-label="Remove ${esc(c.name)}">${icon('trash')}</button></li>`;
    })
    .join('');
  const feedRows = state.lib.feeds
    .map((f) => {
      const n = (state.cache.articles[f.id] || []).length;
      const how =
        f.kind === 'single'
          ? `${plural((f.links || []).length, 'saved article link')} (not checked for new posts)`
          : f.kind === 'page'
            ? `Reads the page ${f.feedUrl}${f.render ? ' in a hidden window' : ''}, ${plural(n, 'article')} stored`
            : `${f.feedUrl}, ${plural(n, 'article')} stored`;
      const detail = f.error ? `<div class="src-detail err">Last check failed: ${esc(f.error)}</div>` : `<div class="src-detail">${esc(how)}</div>`;
      return `<li><img class="favicon" src="${esc(faviconOf(f.siteUrl || f.feedUrl))}" alt=""><div class="src-info"><div class="src-name">${esc(f.title)}</div>${detail}</div>
        ${moveSelect('feed', f.id, f.title, f.categoryId)}
        <button class="tool" data-action="external-url" data-url="${esc(f.siteUrl || f.feedUrl)}" title="Open site" aria-label="Open ${esc(f.title)}">${icon('external')}</button>
        <button class="tool" data-action="remove-feed" data-id="${esc(f.id)}" title="Remove source" aria-label="Remove ${esc(f.title)}">${icon('trash')}</button></li>`;
    })
    .join('');
  const catRows = cats
    .map((c, idx) => {
      const nc = state.lib.channels.filter((x) => x.categoryId === c.id).length;
      const nf = state.lib.feeds.filter((x) => x.categoryId === c.id).length;
      return `<li>${catDot(c)}
        <input class="cat-name" data-control="rename-cat" data-id="${esc(c.id)}" value="${esc(c.name)}" maxlength="40" aria-label="Category name" title="Click to rename">
        <span class="src-detail">${plural(nc, 'channel')}, ${plural(nf, 'article source')}</span>
        <button class="tool" data-action="cat-up" data-id="${esc(c.id)}" title="Move up" aria-label="Move ${esc(c.name)} up"${idx === 0 ? ' disabled' : ''}>${icon('up')}</button>
        <button class="tool" data-action="cat-down" data-id="${esc(c.id)}" title="Move down" aria-label="Move ${esc(c.name)} down"${idx === cats.length - 1 ? ' disabled' : ''}>${icon('down')}</button>
        <button class="tool" data-action="category" data-id="${esc(c.id)}" title="Open category" aria-label="Open ${esc(c.name)}">${icon('external')}</button>
        <button class="tool" data-action="delete-category" data-id="${esc(c.id)}" title="Delete category" aria-label="Delete ${esc(c.name)}">${icon('trash')}</button></li>`;
    })
    .join('');
  const catField = cats.length
    ? `<label class="field"><span>Add to category</span><select class="select" name="category">${categoryOptions(state.addCategory)}</select></label>`
    : '';

  return `<div class="view-head"><h1>Sources</h1><p>Everything SecTube shows comes from this list.</p></div>
  <div class="panels">
    <section class="panel wide">
      <h2>Categories</h2>
      <p>Each channel and article source belongs to one category, and its videos and articles show up only in that category. Create a category, then choose it when you add links.</p>
      <div class="links-note">${icon('article')}<span>Your links are also saved as text files, one per category, in <button class="linklike path-link" data-action="open-dir" data-which="links" title="Open folder">${esc(state.linksDir)}</button></span>
        <button class="btn" data-action="reload-links" title="Apply changes you made to the text files">${icon('refresh')}Reload link files</button></div>
      <form class="add-form inline" data-form="category">
        <input class="text-input" name="name" placeholder="New category name, for example Malware analysis" maxlength="40" autocomplete="off">
        <button class="btn primary" type="submit">${icon('plus')}Create category</button>
        <span class="form-msg" aria-live="polite"></span>
      </form>
      ${catRows ? `<ul class="src-list cat-list">${catRows}</ul>` : ''}
    </section>
    <section class="panel">
      <h2>YouTube channels</h2>
      <p>Paste one or more channel links, one per line. Works with <code>youtube.com/@name</code>, <code>/channel/UC…</code>, <code>/c/name</code>, or any video link from the channel.</p>
      <form class="add-form" data-form="channels">
        ${catField}
        <textarea name="links" placeholder="https://www.youtube.com/@channel-name" spellcheck="false"></textarea>
        <div class="form-row"><button class="btn primary" type="submit">${icon('plus')}Add channels</button><span class="form-msg" aria-live="polite"></span></div>
      </form>
      ${chRows ? `<ul class="src-list">${chRows}</ul>` : ''}
    </section>
    <section class="panel">
      <h2>Article sources</h2>
      <p>Paste any site, blog, article or feed link: Medium, Substack, beehiiv, GitHub (profiles, repos, GitHub Pages), company blogs, and pages without a feed, such as <code>complystrike.com/resources</code>. SecTube finds the feed, or reads the page’s list of articles. Single article links (for example LinkedIn articles) are saved as they are.</p>
      <form class="add-form" data-form="feeds">
        ${catField}
        <textarea name="links" placeholder="https://medium.com/@writer" spellcheck="false"></textarea>
        <div class="form-row"><button class="btn primary" type="submit">${icon('plus')}Add sources</button><span class="form-msg" aria-live="polite"></span></div>
      </form>
      ${feedRows ? `<ul class="src-list">${feedRows}</ul>` : ''}
    </section>
  </div>`;
}

function sw(name, on) {
  return `<label class="switch"><input type="checkbox" data-setting="${name}"${on ? ' checked' : ''}><span></span></label>`;
}

function viewSettings() {
  const s = S();
  const opt = (v, cur, label) => `<option value="${v}"${String(cur) === String(v) ? ' selected' : ''}>${label}</option>`;
  return `<div class="view-head"><h1>Settings</h1></div>
  <div class="settings">
    <section class="panel">
      <h2>Topic filter</h2>
      <p>Keep only videos and articles that mention your topic. Useful when a channel also posts off-topic content.</p>
      <div class="setting"><div><div class="s-label">Only show items that match my topic</div><div class="s-help">Matches titles and descriptions against the keywords below.</div></div>${sw('topicOn', s.topicOn)}</div>
      <div class="setting"><div><div class="s-label">Topic name</div></div><input class="select" data-setting="topicName" value="${esc(s.topicName)}" style="width:220px"></div>
      <div class="setting stack"><div><div class="s-label">Keywords</div><div class="s-help">Separate with commas. Case does not matter.</div></div><textarea data-setting="topicKeywords" spellcheck="false">${esc(s.topicKeywords)}</textarea></div>
    </section>
    <section class="panel">
      <h2>Feed</h2>
      <div class="setting"><div><div class="s-label">Show every category on Home and Articles</div><div class="s-help">Turn off so Home and Articles only show sources without a category, and each video or article appears in exactly one place.</div></div>${sw('homeShowsAll', s.homeShowsAll)}</div>
      <div class="setting"><div><div class="s-label">Hide YouTube Shorts</div><div class="s-help">Show only regular videos and live streams.</div></div>${sw('hideShorts', s.hideShorts)}</div>
      <div class="setting"><div><div class="s-label">Check for new items</div></div>
        <select class="select" data-setting="refreshMinutes">${opt(0, s.refreshMinutes, 'Only when I click refresh')}${opt(15, s.refreshMinutes, 'Every 15 minutes')}${opt(30, s.refreshMinutes, 'Every 30 minutes')}${opt(60, s.refreshMinutes, 'Every hour')}${opt(180, s.refreshMinutes, 'Every 3 hours')}</select></div>
      <div class="setting"><div><div class="s-label">Desktop notifications</div><div class="s-help">Tell me when a channel posts a new video.</div></div>${sw('notify', s.notify)}</div>
      <div class="setting"><div><div class="s-label">Open articles in</div></div>
        <select class="select" data-setting="articlesIn" title="Medium members: sign in once inside the reader window and member-only articles open there.">${opt('app', s.articlesIn, 'A SecTube reader window')}${opt('browser', s.articlesIn, 'My default browser')}</select></div>
      <div class="setting"><div><div class="s-label">Theme</div></div>
        <select class="select" data-setting="theme">${opt('dark', s.theme, 'Dark')}${opt('light', s.theme, 'Light')}</select></div>
    </section>
    <section class="panel">
      <h2>Your data</h2>
      <p>SecTube saves everything inside its own folder. There is no account and nothing is uploaded.</p>
      <div class="setting"><div><div class="s-label">App folder</div><div class="path">${esc(state.appDir)}</div><div class="s-help">Holds the app’s data folder and the links folder.</div></div><button class="btn" data-action="open-dir" data-which="app">${icon('folder')}Open folder</button></div>
      <div class="setting"><div><div class="s-label">Link files</div><div class="path">${esc(state.linksDir)}</div><div class="s-help">One text file per category with the links you added. You can edit them too.</div></div><button class="btn" data-action="open-dir" data-which="links">${icon('folder')}Open folder</button></div>
      <div class="setting"><div><div class="s-label">Import from an older SecTube</div><div class="s-help">Choose the folder of an older SecTube (for example where your portable exe or <code>win-unpacked</code> folder was) to bring over its channels, categories and link files.</div></div>
        <button class="btn" data-action="import-old">${icon('upload')}Choose folder</button></div>
      <div class="setting"><div><div class="s-label">Categories and links</div><div class="s-help">Export your categories with all their channels and article links to one file, or import such a file, for example on another computer. Importing adds to what you have and puts each link in its category.</div></div>
        <div class="btns"><button class="btn" data-action="export-cats">${icon('download')}Export</button><button class="btn" data-action="import">${icon('upload')}Import</button></div></div>
      <div class="setting"><div><div class="s-label">Search history</div><div class="s-help">Remember your last 30 YouTube searches and show them when you click the search bar.</div></div>
        <div class="btns">${sw('saveSearches', S().saveSearches)}<button class="btn" data-action="clear-searches"${(state.lib.searchHistory || []).length ? '' : ' disabled'}>Clear</button></div></div>
      <div class="setting"><div><div class="s-label">Full backup</div><div class="s-help">Everything above plus your saved and liked items and settings. Bring it back with Import.</div></div>
        <div class="btns"><button class="btn" data-action="export">${icon('download')}Export</button></div></div>
      <div class="setting"><div><div class="s-label">Stored videos and articles</div><div class="s-help">SecTube keeps older items so your feed grows beyond what YouTube’s feed returns. Clearing removes them until the next check.</div></div>
        <button class="btn danger" data-action="clear-cache">Clear stored items</button></div>
    </section>
  </div>`;
}

/* ================================================================ rendering: shell */
const NAV = [
  ['home', 'home', 'Home'],
  ['articles', 'article', 'Articles'],
  ['saved', 'bookmark', 'Saved'],
  ['liked', 'thumb', 'Liked'],
  ['history', 'history', 'History'],
  ['sources', 'rss', 'Sources'],
  ['settings', 'settings', 'Settings'],
];

function renderNav() {
  $('#nav').innerHTML = NAV.map(([view, ic, label]) => {
    const active = state.view === view && !(state.source && (view === 'home' || view === 'articles'));
    const count = view === 'saved' && state.lib.saved.length ? `<span class="count">${state.lib.saved.length}</span>` : '';
    return `<button class="nav-item${active ? ' active' : ''}" data-nav="${view}" title="${label}">${icon(ic)}<span>${label}</span>${count}</button>`;
  }).join('');

  const L = state.lib;
  const byName = (a, b) => (a.name || a.title).localeCompare(b.name || b.title);
  const unseen = unseenByChannel();
  const channelItem = (c, withDot) => {
    const active = state.source && state.source.kind === 'channel' && state.source.id === c.channelId;
    const cat = withDot && categoryById(c.categoryId);
    const n = unseen[c.channelId];
    return `<li><button class="${active ? 'active' : ''}" data-action="source" data-kind="channel" data-id="${esc(c.channelId)}" title="${esc(c.name)}${n ? ` (${plural(n, 'new video')})` : ''}">${avatarHtml(c.avatar, c.name)}<span class="label">${esc(c.name)}</span>${n ? `<span class="new-dot" aria-label="${plural(n, 'new video')}"></span>` : ''}${cat ? catDot(cat, 'cat-dot sm') : ''}${c.error ? '<span class="warn" title="Last check failed">!</span>' : ''}</button></li>`;
  };
  const feedItem = (f, withDot) => {
    const active = state.source && state.source.kind === 'feed' && state.source.id === f.id;
    const cat = withDot && categoryById(f.categoryId);
    return `<li><button class="${active ? 'active' : ''}" data-action="source" data-kind="feed" data-id="${esc(f.id)}" title="${esc(f.title)}"><img class="favicon" src="${esc(faviconOf(f.siteUrl || f.feedUrl))}" alt=""><span class="label">${esc(f.title)}</span>${cat ? catDot(cat, 'cat-dot sm') : ''}${f.error ? '<span class="warn" title="Last check failed">!</span>' : ''}</button></li>`;
  };

  const newCounts = newCountsByCategory(unseen);
  const expanded = new Set(L.expandedCats || []);
  $('#categoryList').innerHTML = L.categories.length
    ? L.categories
        .map((c, idx, all) => {
          const active = state.view === 'category' && state.category === c.id && !state.source;
          const open = expanded.has(c.id);
          const n = newCounts[c.id];
          const chs = L.channels.filter((x) => x.categoryId === c.id).sort(byName);
          const fds = L.feeds.filter((x) => x.categoryId === c.id).sort(byName);
          const count = chs.length + fds.length;
          const sub = open
            ? `<ul class="side-list side-sub">${chs.map((x) => channelItem(x, false)).join('')}${fds.map((x) => feedItem(x, false)).join('') || ''}${count ? '' : '<li class="side-empty">No channels or sites yet</li>'}</ul>`
            : '';
          return `<li class="cat-item">
            <div class="cat-row">
              <button class="cat-open${active ? ' active' : ''}" data-action="category" data-id="${esc(c.id)}" title="${esc(c.name)}">${catDot(c)}<span class="label">${esc(c.name)}</span>${n ? `<span class="side-new" title="${plural(n, 'new item')}">${n > 99 ? '99+' : n}</span>` : ''}</button>
              <span class="cat-move">
                <button data-action="cat-up" data-id="${esc(c.id)}" title="Move ${esc(c.name)} up" aria-label="Move ${esc(c.name)} up"${idx === 0 ? ' disabled' : ''}>${icon('up')}</button>
                <button data-action="cat-down" data-id="${esc(c.id)}" title="Move ${esc(c.name)} down" aria-label="Move ${esc(c.name)} down"${idx === all.length - 1 ? ' disabled' : ''}>${icon('down')}</button>
              </span>
              <button class="cat-toggle${open ? ' open' : ''}" data-action="toggle-cat" data-id="${esc(c.id)}" aria-expanded="${open}" title="${open ? 'Hide' : 'Show'} the ${count} channels and sites in ${esc(c.name)}" aria-label="${open ? 'Hide' : 'Show'} channels in ${esc(c.name)}">${icon('chevron')}</button>
            </div>${sub}</li>`;
        })
        .join('')
    : '<li class="side-empty">No categories yet</li>';

  // With categories, the Channels and Article sources sections list only what has no category.
  const hasCats = L.categories.length > 0;
  const looseCh = L.channels.filter((c) => !hasCats || !categoryById(c.categoryId)).sort(byName);
  const looseFd = L.feeds.filter((f) => !hasCats || !categoryById(f.categoryId)).sort(byName);
  $('#channelHead').textContent = hasCats ? 'Other channels' : 'Channels';
  $('#feedHead').textContent = hasCats ? 'Other article sources' : 'Article sources';
  $('#channelSection').hidden = hasCats && !looseCh.length;
  $('#feedSection').hidden = hasCats && !looseFd.length;
  $('#channelList').innerHTML = looseCh.length ? looseCh.map((c) => channelItem(c, false)).join('') : '<li class="side-empty">No channels yet</li>';
  $('#feedList').innerHTML = looseFd.length ? looseFd.map((f) => feedItem(f, false)).join('') : '<li class="side-empty">No article sources yet</li>';
}

function render({ keepScroll = false } = {}) {
  const main = $('#main');
  const scroll = main.scrollTop;
  state.index.clear();
  renderNav();
  const key = viewKey();
  if (key !== state.viewKey) {
    state.viewKey = key;
    state.limit = PAGE;
  }
  const v = state.view;
  let html;
  if (v === 'home') html = viewHome();
  else if (v === 'articles') html = viewArticles();
  else if (v === 'saved') html = viewCollection('saved', 'Saved', 'Use the bookmark button on any video or article to keep it here.');
  else if (v === 'liked') html = viewCollection('liked', 'Liked', 'Videos and articles you like appear here.');
  else if (v === 'history') html = viewCollection('history', 'History', 'Videos you play and articles you open appear here.');
  else if (v === 'search') html = viewSearch();
  else if (v === 'category') html = viewCategory();
  else if (v === 'sources') html = viewSources();
  else html = viewSettings();
  main.innerHTML = html;
  main.scrollTop = keepScroll ? scroll : 0;
}

function navigate(view, { source = null } = {}) {
  state.view = view;
  state.source = source;
  if (!source) state.range = state.range; // keep range across views
  render();
}

/* ================================================================ player & reader */
function linkify(text) {
  return esc(text).replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g, '<a href="$1" data-ext>$1</a>');
}

let playerItem = null;
function renderPlayerActions() {
  const v = playerItem;
  const saved = inList('saved', v);
  const liked = inList('liked', v);
  $('#playerActions').innerHTML = `
    <button class="btn${saved ? ' on' : ''}" data-paction="save">${icon('bookmark')}${saved ? 'Saved' : 'Watch later'}</button>
    <button class="btn${liked ? ' on' : ''}" data-paction="like">${icon('thumb')}${liked ? 'Liked' : 'Like'}</button>
    <button class="btn" data-paction="pip" title="Keep watching in a small window that stays on top of other apps">${icon('pip')}Picture in picture</button>
    <button class="btn" data-paction="youtube">${icon('external')}Open on YouTube</button>`;
}

function openPlayer(v, start = 0) {
  playerItem = v;
  state.playerTime = start;
  addHistory(v);
  $('#playerFrame').innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.id)}?autoplay=1&rel=0&modestbranding=1&playsinline=1&enablejsapi=1&start=${Math.floor(start)}"
      title="${esc(v.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
  $('#playerTitle').textContent = v.title;
  if (v.approxDate || !v.published) {
    fillExactDates([v], () => {
      if (playerItem !== v) return;
      $('#playerSub').textContent = [v.channelName, views(v.views), new Date(v.published).toLocaleDateString(undefined, { dateStyle: 'medium' })].filter(Boolean).join(' • ');
      const stored = (state.cache.videos[v.channelId] || []).find((x) => x.id === v.id);
      if (stored) {
        stored.published = v.published;
        stored.approxDate = false;
        saveCache();
      }
    });
  }
  $('#playerSub').textContent = [v.channelName, views(v.views), v.published ? new Date(v.published).toLocaleDateString(undefined, { dateStyle: 'medium' }) : ''].filter(Boolean).join(' • ');
  $('#playerDesc').innerHTML = v.description ? linkify(v.description) : '';
  renderPlayerActions();
  const frame = $('#playerFrame iframe');
  frame.addEventListener('load', () => {
    // Ask the YouTube player to report its position (used for picture in picture).
    const listen = () => frame.contentWindow && frame.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*');
    listen();
    setTimeout(listen, 1500);
  });
  $('#player').hidden = false;
  $('#player [data-close].icon-btn').focus();
}

function closePlayer() {
  if ($('#player').hidden) return;
  $('#playerFrame').innerHTML = '';
  $('#player').hidden = true;
  playerItem = null;
  render({ keepScroll: true });
}

function openArticle(a) {
  addHistory(a);
  if (S().articlesIn === 'browser') api.openExternal(a.url);
  else api.openReader(a.url);
  render({ keepScroll: true });
}

/* ================================================================ fetching */
function setStatus(text) {
  $('#status').textContent = text;
}

async function refreshChannel(ch) {
  try {
    const r = await api.channelVideos(ch.channelId);
    state.cache.videos[ch.channelId] = mergeItems(state.cache.videos[ch.channelId], r.videos, CAP_VIDEOS_PER_CHANNEL);
    if (r.channelName) ch.name = r.channelName;
    ch.error = null;
    ch.lastFetched = new Date().toISOString();
  } catch (err) {
    ch.error = err.message;
  }
}

function tagArticles(feed, articles) {
  return articles.map((a) => ({ ...a, feedId: feed.id, source: feed.title }));
}

// Add a source found by api.resolveSource. Saved single links are grouped per site and category.
function addArticleSource(r, inputLink, categoryId) {
  const now = new Date().toISOString();
  const id = r.kind === 'single' ? `${r.id}:${categoryId || 'none'}` : r.id;
  let feed = feedById(id);
  let status;
  if (feed) {
    if (r.kind === 'single') {
      feed.links = feed.links || [];
      status = feed.links.some((l) => normLink(l) === normLink(r.link)) ? 'exists' : 'appended';
      if (status === 'appended') feed.links.push(r.link);
    } else if (categoryId && feed.categoryId !== categoryId) {
      feed.categoryId = categoryId;
      status = 'moved';
    } else status = 'exists';
  } else {
    feed = {
      id,
      kind: r.kind,
      feedUrl: r.feedUrl,
      render: !!r.render,
      title: r.title || hostOf(r.siteUrl || r.feedUrl || r.link),
      siteUrl: r.siteUrl || null,
      inputUrl: r.kind === 'single' ? null : r.kind === 'rss' ? inputLink : r.link || inputLink, // without tracking parts
      links: r.kind === 'single' ? [r.link] : undefined,
      categoryId,
      addedAt: now,
      lastFetched: now,
      error: null,
    };
    state.lib.feeds.push(feed);
    status = 'added';
  }
  state.cache.articles[feed.id] = mergeItems(state.cache.articles[feed.id] || [], tagArticles(feed, r.articles), CAP_ARTICLES_PER_FEED);
  return { status, feed, article: r.kind === 'single' ? r.articles[0] : null };
}

async function refreshFeed(feed) {
  if (feed.kind === 'single') {
    feed.error = null; // saved links: nothing to check
    return;
  }
  try {
    const known = (state.cache.articles[feed.id] || []).map((a) => a.id);
    const r = await api.fetchSource({ kind: feed.kind || 'rss', feedUrl: feed.feedUrl, render: !!feed.render, known });
    state.cache.articles[feed.id] = mergeItems(state.cache.articles[feed.id], tagArticles(feed, r.articles), CAP_ARTICLES_PER_FEED);
    if (r.siteUrl && !feed.siteUrl) feed.siteUrl = r.siteUrl;
    feed.error = null;
    feed.lastFetched = new Date().toISOString();
  } catch (err) {
    feed.error = err.message;
  }
}

async function refreshAll({ manual = false } = {}) {
  if (state.refreshing) return;
  const total = state.lib.channels.length + state.lib.feeds.length;
  if (!total) {
    if (manual) toast('Add a channel or article source first.');
    return;
  }
  state.refreshing = true;
  if (manual) for (const p of Object.values(state.paging)) p.failed = false;
  $('#refreshBtn').classList.add('spinning');
  const before = new Set(allVideos().map((v) => v.id));
  let done = 0;
  setStatus(`Checking 0 of ${total}`);
  const tasks = [...state.lib.channels.map((c) => () => refreshChannel(c)), ...state.lib.feeds.map((f) => () => refreshFeed(f))];
  await mapLimit(tasks, 5, async (t) => {
    await t();
    setStatus(`Checking ${++done} of ${total}`);
  });
  state.cache.fetchedAt = new Date().toISOString();
  await saveCache();
  saveLibrary();
  state.refreshing = false;
  $('#refreshBtn').classList.remove('spinning');
  setStatus('');
  if (!$('#player').hidden) renderNav();
  else render({ keepScroll: true });

  const failed = [...state.lib.channels, ...state.lib.feeds].filter((x) => x.error).length;
  if (failed) toast(`${failed} of ${total} sources could not be checked. Open Sources to see why.`);
  else if (manual) toast('Up to date.');

  if (S().notify && before.size > 0 && 'Notification' in window) {
    const fresh = allVideos().filter((v) => !before.has(v.id) && !(S().hideShorts && v.isShort) && Date.now() - ts(v.published) < 3 * 864e5);
    if (fresh.length) {
      const body = fresh.length === 1 ? `${fresh[0].channelName}: ${fresh[0].title}` : `${fresh.length} new videos from ${[...new Set(fresh.map((v) => v.channelName))].slice(0, 3).join(', ')}`;
      const n = new Notification('SecTube', { body, silent: false });
      n.onclick = () => navigate('home');
    }
  }
}

function scheduleRefresh() {
  clearInterval(state.timer);
  const m = Number(S().refreshMinutes);
  if (m > 0) state.timer = setInterval(() => refreshAll(), m * 60000);
}

/* ================================================================ sources: add / remove */
async function addChannels(form) {
  const btn = form.querySelector('button[type=submit]');
  const msg = form.querySelector('.form-msg');
  const inputs = splitInputs(form.links.value);
  const categoryId = (form.category && categoryById(form.category.value) && form.category.value) || null;
  state.addCategory = categoryId || '';
  if (!inputs.length) {
    msg.className = 'form-msg err';
    msg.textContent = 'Paste at least one channel link.';
    return;
  }
  btn.disabled = true;
  const added = [];
  const failed = [];
  for (let i = 0; i < inputs.length; i++) {
    msg.className = 'form-msg';
    msg.textContent = `Looking up ${i + 1} of ${inputs.length}…`;
    try {
      const r = await api.resolveChannel(inputs[i]);
      const existing = channelById(r.channelId);
      if (existing) {
        if (categoryId && existing.categoryId !== categoryId) {
          existing.categoryId = categoryId;
          added.push(`${existing.name} (moved to ${categoryById(categoryId).name})`);
        } else failed.push(`${r.name} is already in your list`);
        continue;
      }
      state.lib.channels.push({ channelId: r.channelId, name: r.name, avatar: r.avatar, url: r.url, inputUrl: inputs[i], categoryId, addedAt: new Date().toISOString(), lastFetched: new Date().toISOString(), seenAt: new Date().toISOString(), error: null });
      state.cache.videos[r.channelId] = mergeItems([], r.videos, CAP_VIDEOS_PER_CHANNEL);
      added.push(r.name);
    } catch (err) {
      failed.push(`${inputs[i]}: ${err.message}`);
    }
  }
  btn.disabled = false;
  saveLibrary();
  await saveCache();
  render({ keepScroll: true });
  const newMsg = $('[data-form="channels"] .form-msg');
  newMsg.className = `form-msg ${failed.length ? 'err' : 'ok'}`;
  newMsg.textContent = [added.length ? `Added ${added.join(', ')}${categoryId ? ` to ${categoryById(categoryId).name}` : ''}.` : '', ...failed].filter(Boolean).join('\n');
  if (failed.length) $('[data-form="channels"] textarea').value = failed.map((f) => f.split(': ')[0]).filter((f) => /\.|@/.test(f)).join('\n');
}

async function addFeeds(form) {
  const btn = form.querySelector('button[type=submit]');
  const msg = form.querySelector('.form-msg');
  const inputs = splitInputs(form.links.value);
  const categoryId = (form.category && categoryById(form.category.value) && form.category.value) || null;
  state.addCategory = categoryId || '';
  if (!inputs.length) {
    msg.className = 'form-msg err';
    msg.textContent = 'Paste at least one link.';
    return;
  }
  btn.disabled = true;
  const added = [];
  const failed = [];
  for (let i = 0; i < inputs.length; i++) {
    msg.className = 'form-msg';
    msg.textContent = `Finding articles for ${i + 1} of ${inputs.length}… (pages that need a browser take a few seconds)`;
    try {
      const r = await api.resolveSource(inputs[i]);
      const res = addArticleSource(r, inputs[i], categoryId);
      if (res.status === 'added') added.push(r.kind === 'single' ? `“${res.article.title}” (saved in ${res.feed.title})` : res.feed.title);
      else if (res.status === 'appended') added.push(`“${res.article.title}” (saved in ${res.feed.title})`);
      else if (res.status === 'moved') added.push(`${res.feed.title} (moved to ${categoryById(categoryId).name})`);
      else failed.push(`${r.kind === 'single' ? 'That article' : res.feed.title} is already in your list`);
    } catch (err) {
      failed.push(`${inputs[i]}: ${err.message}`);
    }
  }
  btn.disabled = false;
  saveLibrary();
  await saveCache();
  render({ keepScroll: true });
  const newMsg = $('[data-form="feeds"] .form-msg');
  newMsg.className = `form-msg ${failed.length ? 'err' : 'ok'}`;
  newMsg.textContent = [added.length ? `Added ${added.join(', ')}${categoryId ? ` to ${categoryById(categoryId).name}` : ''}.` : '', ...failed].filter(Boolean).join('\n');
}

/* ================================================================ link text files
 * <app folder>/links/<Category>.txt holds the links of one category, and
 * Uncategorized.txt the links without one. SecTube rewrites these files whenever
 * sources change, and reads them on start (or "Reload link files") so links added
 * or removed by editing the files are applied too. */
const UNCATEGORIZED = 'Uncategorized';

function newCategory(name) {
  const colorIndex = state.lib.categories.reduce((m, c) => Math.max(m, (c.colorIndex ?? -1) + 1), 0);
  const cat = { id: 'cat_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, colorIndex, createdAt: new Date().toISOString() };
  state.lib.categories.push(cat);
  return cat;
}

function safeFileName(name) {
  let n = String(name).replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/[. ]+$/, '').trim().slice(0, 80);
  if (!n) n = 'Category';
  if (/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(n)) n += '_'; // names Windows does not allow
  return n;
}

function normLink(u) {
  let s = String(u || '').trim();
  if (s.startsWith('@')) s = 'youtube.com/' + s;
  return s.toLowerCase().replace(/^https?:\/\//, '').replace(/^(www\.|m\.)/, '').replace(/\/+$/, '');
}
function isYouTubeLink(link) {
  return /^@/.test(link.trim()) || /^(https?:\/\/)?([\w-]+\.)?(youtube\.com|youtu\.be)\b/i.test(link.trim());
}
function findChannelByLink(link) {
  const m = link.match(/channel\/(UC[\w-]{22})/);
  if (m && channelById(m[1])) return channelById(m[1]);
  const n = normLink(link);
  return state.lib.channels.find((c) => normLink(c.inputUrl) === n || normLink(c.url) === n) || null;
}
function findFeedByLink(link) {
  const n = normLink(link);
  return state.lib.feeds.find((f) => [f.inputUrl, f.feedUrl, f.siteUrl, ...(f.links || [])].some((u) => u && normLink(u) === n)) || null;
}
const noteSafe = (s) => String(s || '').replace(/[\r\n]+/g, ' ').trim();

function buildLinkFiles() {
  const L = state.lib;
  const used = new Set();
  const fileName = (base) => {
    let n = base;
    for (let i = 2; used.has(n.toLowerCase()); i++) n = `${base} (${i})`;
    used.add(n.toLowerCase());
    return n + '.txt';
  };
  const catOf = (src) => (categoryById(src.categoryId) ? src.categoryId : null);
  const pending = L.pendingLinks || [];
  const groups = [{ id: null, name: UNCATEGORIZED }, ...L.categories.map((c) => ({ id: c.id, name: c.name }))];
  const files = [];
  for (const g of groups) {
    const chans = L.channels.filter((c) => catOf(c) === g.id);
    const fds = L.feeds.filter((f) => catOf(f) === g.id);
    const pend = pending.filter((p) => (categoryById(p.categoryId) ? p.categoryId : null) === g.id);
    if (g.id === null && !chans.length && !fds.length && !pend.length) continue;
    const line = (link, note) => (note ? `${link}   # ${noteSafe(note)}` : link);
    const lines = [
      `# Category: ${g.name}`,
      '#',
      '# SecTube reads this file. Put one link per line; text after " #" is just a note.',
      '# To add a link, write it on a new line. To remove one, delete its line.',
      '# Edit while SecTube is closed, or click "Reload link files" in Sources after saving.',
      '',
      '[YouTube channels]',
      ...chans.map((c) => line(c.inputUrl || c.url, c.name)),
      ...pend.filter((p) => p.kind === 'channel').map((p) => line(p.link, `not added yet: ${p.error}`)),
      '',
      '[Article sources]',
      ...fds.flatMap((f) => (f.kind === 'single' ? (f.links || []).map((l) => line(l, `saved in ${f.title}`)) : [line(f.inputUrl || f.feedUrl, f.title)])),
      ...pend.filter((p) => p.kind === 'feed').map((p) => line(p.link, `not added yet: ${p.error}`)),
      '',
    ];
    files.push({ name: fileName(g.id === null ? UNCATEGORIZED : safeFileName(g.name)), content: lines.join('\n') });
  }
  return files;
}

function parseLinkFile(file) {
  const lines = file.content.replace(/^\uFEFF/, '').split(/\r?\n/);
  let name = null;
  const links = [];
  for (const raw of lines) {
    const t = raw.trim();
    const cat = t.match(/^#\s*Category:\s*(.+)$/i);
    if (cat && name === null) name = cat[1].trim();
    if (!t || t.startsWith('#') || t.startsWith('[') || t.startsWith(';')) continue;
    const link = t.split(/\s+#/)[0].trim();
    if (link) links.push(link);
  }
  return { name: name || file.name.replace(/\.txt$/i, '').trim(), links };
}

async function addFromLinkFile(item) {
  const now = new Date().toISOString();
  if (item.kind === 'channel') {
    const r = await api.resolveChannel(item.link);
    const existing = channelById(r.channelId);
    if (existing) {
      existing.categoryId = item.categoryId;
      return false;
    }
    state.lib.channels.push({ channelId: r.channelId, name: r.name, avatar: r.avatar, url: r.url, inputUrl: item.link, categoryId: item.categoryId, addedAt: now, lastFetched: now, seenAt: now, error: null });
    state.cache.videos[r.channelId] = mergeItems([], r.videos, CAP_VIDEOS_PER_CHANNEL);
    return true;
  }
  const r = await api.resolveSource(item.link);
  const res = addArticleSource(r, item.link, item.categoryId);
  if (res.status === 'exists' && r.kind !== 'single') res.feed.categoryId = item.categoryId;
  return res.status === 'added' || res.status === 'appended';
}

async function syncFromLinkFiles({ manual = false } = {}) {
  const L = state.lib;
  let files;
  try {
    files = await api.readLinks();
  } catch (err) {
    toast(`Could not read the link files: ${err.message}`);
    state.linksReady = true;
    return;
  }
  // No files yet (first start, or the folder was deleted): write them from the library.
  if (!files.length) {
    L.linksInitialized = true;
    state.linksReady = true;
    saveLibrary();
    if (manual) toast('No link files found, so they were created from your current sources.');
    return;
  }

  const firstTime = !L.linksInitialized;
  const seenCh = new Set();
  const seenFd = new Set();
  const seenCats = new Set();
  const toAdd = [];
  let moved = 0;
  const seenLinks = new Map();
  for (const f of files) {
    const { name, links } = parseLinkFile(f);
    let categoryId = null;
    if (name.toLowerCase() !== UNCATEGORIZED.toLowerCase()) {
      const cat = L.categories.find((c) => c.name.toLowerCase() === name.toLowerCase()) || newCategory(name);
      categoryId = cat.id;
      seenCats.add(cat.id);
    }
    for (const link of links) {
      const src = isYouTubeLink(link) ? findChannelByLink(link) : findFeedByLink(link);
      if (src && src.kind === 'single') {
        // A saved article link: keep it where it is listed, or save it again in the new category.
        if ((categoryById(src.categoryId) ? src.categoryId : null) === categoryId) {
          if (!seenLinks.has(src.id)) seenLinks.set(src.id, new Set());
          seenLinks.get(src.id).add(normLink(link));
          seenFd.add(src.id);
        } else if (!toAdd.some((x) => normLink(x.link) === normLink(link))) {
          toAdd.push({ kind: 'feed', link, categoryId });
          moved++;
        }
        continue;
      }
      if (src) {
        if ((categoryById(src.categoryId) ? src.categoryId : null) !== categoryId) moved++;
        src.categoryId = categoryId;
        if (src.channelId) seenCh.add(src.channelId);
        else seenFd.add(src.id);
      } else if (!toAdd.some((x) => normLink(x.link) === normLink(link))) {
        toAdd.push({ kind: isYouTubeLink(link) ? 'channel' : 'feed', link, categoryId });
      }
    }
  }

  let removed = 0;
  if (!firstTime) {
    // Lines deleted from the files: remove those sources. Files deleted: remove those categories.
    for (const c of L.channels.filter((c) => !seenCh.has(c.channelId))) {
      delete state.cache.videos[c.channelId];
      removed++;
    }
    for (const f of L.feeds.filter((f) => f.kind === 'single' && seenFd.has(f.id))) {
      const keep = seenLinks.get(f.id) || new Set();
      const before = (f.links || []).length;
      f.links = (f.links || []).filter((l) => keep.has(normLink(l)));
      state.cache.articles[f.id] = (state.cache.articles[f.id] || []).filter((a) => keep.has(normLink(a.id)));
      removed += before - f.links.length;
      if (!f.links.length) seenFd.delete(f.id);
    }
    for (const f of L.feeds.filter((f) => !seenFd.has(f.id))) {
      delete state.cache.articles[f.id];
      removed++;
    }
    L.channels = L.channels.filter((c) => seenCh.has(c.channelId));
    L.feeds = L.feeds.filter((f) => seenFd.has(f.id));
    L.categories = L.categories.filter((c) => seenCats.has(c.id));
    if (state.view === 'category' && !categoryById(state.category)) state.view = 'home';
  }
  L.linksInitialized = true;
  L.pendingLinks = [];
  state.linksReady = true;
  saveLibrary();
  saveCache();
  render({ keepScroll: true });

  let added = 0;
  const failed = [];
  for (let i = 0; i < toAdd.length; i++) {
    setStatus(`Adding links from your files: ${i + 1} of ${toAdd.length}`);
    try {
      if (await addFromLinkFile(toAdd[i])) added++;
    } catch (err) {
      failed.push(toAdd[i].link);
      L.pendingLinks.push({ ...toAdd[i], error: err.message });
    }
  }
  setStatus('');
  saveLibrary();
  await saveCache();
  render({ keepScroll: true });

  const parts = [];
  if (added) parts.push(`added ${plural(added, 'link')}`);
  if (removed) parts.push(`removed ${plural(removed, 'source')}`);
  if (moved) parts.push(`moved ${plural(moved, 'source')}`);
  if (failed.length) parts.push(`could not add ${plural(failed.length, 'link')} (marked in the file)`);
  if (parts.length) toast(`From your link files: ${parts.join(', ')}.`, 6000);
  else if (manual) toast('Link files and SecTube already match.');
}

function createCategory(form) {
  const msg = form.querySelector('.form-msg');
  const name = form.name.value.trim().replace(/\s+/g, ' ');
  if (!name) {
    msg.className = 'form-msg err';
    msg.textContent = 'Type a name first.';
    return;
  }
  if (name.toLowerCase() === UNCATEGORIZED.toLowerCase()) {
    msg.className = 'form-msg err';
    msg.textContent = `${UNCATEGORIZED} is reserved for links without a category. Choose another name.`;
    return;
  }
  if (state.lib.categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
    msg.className = 'form-msg err';
    msg.textContent = `A category called ${name} already exists.`;
    return;
  }
  const cat = newCategory(name);
  state.addCategory = cat.id;
  saveLibrary();
  render({ keepScroll: true });
  toast(`Created ${name}. It is now selected in the add forms below.`);
}

function deleteCategory(id) {
  const c = categoryById(id);
  if (!c) return;
  const n = state.lib.channels.filter((x) => x.categoryId === id).length + state.lib.feeds.filter((x) => x.categoryId === id).length;
  if (!confirm(`Delete the category ${c.name}?${n ? ` Its ${plural(n, 'source')} stay${n === 1 ? 's' : ''} in your list without a category.` : ''}`)) return;
  for (const src of [...state.lib.channels, ...state.lib.feeds]) if (src.categoryId === id) src.categoryId = null;
  state.lib.categories = state.lib.categories.filter((x) => x.id !== id);
  if (state.addCategory === id) state.addCategory = '';
  if (state.view === 'category' && state.category === id) state.view = 'home';
  saveLibrary();
  render({ keepScroll: state.view === 'sources' });
}

function openCategory(id, { tab, source = null } = {}) {
  state.view = 'category';
  state.category = id;
  state.source = source;
  if (tab) state.catTab = tab;
  render();
}

function removeChannel(id) {
  const ch = channelById(id);
  if (!ch || !confirm(`Remove ${ch.name}? Its stored videos are removed too. Saved and liked videos stay.`)) return;
  state.lib.channels = state.lib.channels.filter((c) => c.channelId !== id);
  delete state.cache.videos[id];
  if (state.source && state.source.id === id) state.source = null;
  saveLibrary();
  saveCache();
  render({ keepScroll: true });
}

function removeFeed(id) {
  const f = feedById(id);
  if (!f || !confirm(`Remove ${f.title}? Its stored articles are removed too. Saved and liked articles stay.`)) return;
  state.lib.feeds = state.lib.feeds.filter((x) => x.id !== id);
  delete state.cache.articles[id];
  if (state.source && state.source.id === id) state.source = null;
  saveLibrary();
  saveCache();
  render({ keepScroll: true });
}

/* ================================================================ import / export */
async function exportData() {
  const L = state.lib;
  const ok = await api.exportData({
    app: 'SecTube',
    version: 1,
    exportedAt: new Date().toISOString(),
    categories: L.categories,
    channels: L.channels.map(({ channelId, name, avatar, url, categoryId }) => ({ channelId, name, avatar, url, categoryId })),
    feeds: L.feeds.map(({ id, feedUrl, title, siteUrl, categoryId }) => ({ id, feedUrl, title, siteUrl, categoryId })),
    saved: L.saved,
    liked: L.liked,
    settings: L.settings,
  });
  if (ok) toast('Exported.');
}

async function exportCategories() {
  const L = state.lib;
  const pack = (catId) => ({
    channels: L.channels.filter((c) => (categoryById(c.categoryId) ? c.categoryId : null) === catId).map((c) => ({ link: c.inputUrl || c.url, name: c.name, channelId: c.channelId })),
    articleSources: L.feeds.filter((f) => (categoryById(f.categoryId) ? f.categoryId : null) === catId).map((f) => ({ link: f.inputUrl || f.feedUrl, title: f.title, feedUrl: f.feedUrl, kind: f.kind || 'rss', render: !!f.render, links: f.links }))
      .map((x) => (x.kind === 'single' ? { kind: 'single', title: x.title, links: x.links || [] } : x)),
  });
  const ok = await api.exportData(
    {
      app: 'SecTube',
      kind: 'categories',
      version: 1,
      exportedAt: new Date().toISOString(),
      categories: L.categories.map((c) => ({ name: c.name, color: c.colorIndex || 0, ...pack(c.id) })),
      uncategorized: pack(null),
    },
    'sectube-categories'
  );
  if (ok) toast(`Exported ${plural(L.categories.length, 'category', 'categories')} with ${plural(L.channels.length, 'channel')} and ${plural(L.feeds.length, 'article source')}.`);
}

async function importCategories(data) {
  const L = state.lib;
  const now = new Date().toISOString();
  let added = 0;
  let moved = 0;
  const toResolve = [];
  const apply = (block, categoryId) => {
    for (const ch of (block && block.channels) || []) {
      const existing = ch.channelId ? channelById(ch.channelId) : findChannelByLink(ch.link || '');
      if (existing) {
        if ((existing.categoryId || null) !== categoryId) moved++;
        existing.categoryId = categoryId;
      } else if (ch.channelId && /^UC[\w-]{22}$/.test(ch.channelId)) {
        L.channels.push({ channelId: ch.channelId, name: ch.name || ch.channelId, avatar: null, url: `https://www.youtube.com/channel/${ch.channelId}`, inputUrl: ch.link || null, categoryId, addedAt: now, seenAt: now, error: null });
        added++;
      } else if (ch.link) toResolve.push({ kind: 'channel', link: ch.link, categoryId });
    }
    for (const f of (block && block.articleSources) || []) {
      if (f.kind === 'single') {
        for (const l of f.links || []) if (!findFeedByLink(l)) toResolve.push({ kind: 'feed', link: l, categoryId });
        continue;
      }
      const pageId = f.kind === 'page' && f.feedUrl ? `page:${f.feedUrl.replace(/\?.*$/, '')}` : null;
      const existing = (pageId && feedById(pageId)) || (f.feedUrl && feedById(f.feedUrl)) || findFeedByLink(f.link || '');
      if (existing) {
        if ((existing.categoryId || null) !== categoryId) moved++;
        existing.categoryId = categoryId;
      } else if (f.feedUrl) {
        L.feeds.push({ id: pageId || f.feedUrl, kind: f.kind || 'rss', render: !!f.render, feedUrl: f.feedUrl, title: f.title || hostOf(f.feedUrl), siteUrl: null, inputUrl: f.link || null, categoryId, addedAt: now, error: null });
        added++;
      } else if (f.link) toResolve.push({ kind: 'feed', link: f.link, categoryId });
    }
  };
  let newCats = 0;
  for (const c of data.categories || []) {
    const name = String(c.name || '').trim();
    if (!name || name.toLowerCase() === UNCATEGORIZED.toLowerCase()) continue;
    let cat = L.categories.find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (!cat) {
      cat = newCategory(name);
      newCats++;
    }
    apply(c, cat.id);
  }
  apply(data.uncategorized, null);
  saveLibrary();
  render();
  for (const item of toResolve) {
    try {
      if (await addFromLinkFile(item)) added++;
    } catch {
      /* reported in the link files on the next start */
    }
  }
  saveLibrary();
  await saveCache();
  render({ keepScroll: true });
  toast(`Imported: ${plural(newCats, 'new category', 'new categories')}, ${plural(added, 'new link')}, ${plural(moved, 'link')} moved. Checking for videos now.`, 6000);
  refreshAll();
}

async function importData() {
  let data;
  try {
    data = await api.importData();
  } catch (err) {
    toast(`Import failed: ${err.message}`);
    return;
  }
  if (!data) return;
  if (data.app !== 'SecTube') {
    toast('That file is not a SecTube export.');
    return;
  }
  if (data.kind === 'categories') return importCategories(data);
  let nc = 0;
  let nf = 0;
  // Categories: reuse one with the same name, otherwise add it. Map old ids to local ids.
  const catMap = {};
  for (const c of data.categories || []) {
    if (!c || !c.id || !c.name) continue;
    const same = state.lib.categories.find((x) => x.id === c.id || x.name.toLowerCase() === c.name.toLowerCase());
    if (same) catMap[c.id] = same.id;
    else {
      state.lib.categories.push({ ...c, colorIndex: state.lib.categories.length });
      catMap[c.id] = c.id;
    }
  }
  for (const c of data.channels || []) {
    if (c.channelId && !channelById(c.channelId)) {
      state.lib.channels.push({ ...c, categoryId: catMap[c.categoryId] || null, addedAt: new Date().toISOString(), error: null });
      nc++;
    }
  }
  for (const f of data.feeds || []) {
    if (f.feedUrl && !feedById(f.feedUrl)) {
      state.lib.feeds.push({ ...f, id: f.feedUrl, categoryId: catMap[f.categoryId] || null, addedAt: new Date().toISOString(), error: null });
      nf++;
    }
  }
  for (const list of ['saved', 'liked']) {
    for (const item of data[list] || []) if (item && item.type && item.id && !inList(list, item)) state.lib[list].push(item);
  }
  saveLibrary();
  render();
  toast(`Imported ${nc} channels and ${nf} article sources. Checking them now.`);
  refreshAll();
}

/* ================================================================ theme */
function applyTheme() {
  const t = S().theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = t;
  $('#themeBtn').innerHTML = icon(t === 'dark' ? 'sun' : 'moon');
  $('#themeBtn').title = t === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
  api.setTheme(t);
}

/* ================================================================ events */
function itemFromEvent(el) {
  const host = el.closest('[data-key]');
  return host ? state.index.get(host.dataset.key) : null;
}

document.addEventListener('click', (e) => {
  const ext = e.target.closest('a[data-ext]');
  if (ext) {
    e.preventDefault();
    api.openExternal(ext.href);
    return;
  }
  const nav = e.target.closest('[data-nav]');
  if (nav) {
    e.preventDefault();
    state.query = '';
    $('#searchInput').value = '';
    navigate(nav.dataset.nav);
    return;
  }
  const pa = e.target.closest('[data-paction]');
  if (pa && playerItem) {
    const a = pa.dataset.paction;
    if (a === 'save') toggleList('saved', playerItem);
    if (a === 'like') toggleList('liked', playerItem);
    if (a === 'youtube') {
      api.openExternal(playerItem.url);
      closePlayer();
      return;
    }
    if (a === 'pip') {
      const v = playerItem;
      api.openPip(JSON.parse(JSON.stringify(v)), state.playerTime || 0);
      closePlayer();
      return;
    }
    renderPlayerActions();
    return;
  }
  if (e.target.closest('[data-close]')) {
    closePlayer();
    return;
  }
  const act = e.target.closest('[data-action]');
  if (!act) return;
  if (act.tagName === 'A') e.preventDefault();
  const a = act.dataset.action;
  const item = itemFromEvent(act);

  switch (a) {
    case 'open':
      if (!item) return;
      if (item.type === 'video') openPlayer(item);
      else openArticle(item);
      break;
    case 'external':
      if (item) api.openExternal(item.url);
      break;
    case 'external-url':
      api.openExternal(act.dataset.url);
      break;
    case 'save':
    case 'like': {
      if (!item) return;
      const on = toggleList(a === 'save' ? 'saved' : 'liked', item);
      if (a === 'save') toast(on ? 'Saved.' : 'Removed from saved.', 1800);
      render({ keepScroll: true });
      break;
    }
    case 'source': {
      const kind = act.dataset.kind;
      const id = act.dataset.id;
      const src = kind === 'channel' ? channelById(id) : feedById(id);
      if (kind === 'channel') markChannelSeen(id);
      const catId = src && categoryById(src.categoryId) ? src.categoryId : null;
      state.query = '';
      $('#searchInput').value = '';
      // Stay inside the category when browsing one, or when items only live in their category.
      if (catId && ((state.view === 'category' && state.category === catId) || !S().homeShowsAll)) {
        openCategory(catId, { tab: kind === 'channel' ? 'videos' : 'articles', source: { kind, id } });
      } else navigate(kind === 'channel' ? 'home' : 'articles', { source: { kind, id } });
      break;
    }
    case 'category':
      state.query = '';
      $('#searchInput').value = '';
      openCategory(act.dataset.id);
      break;
    case 'see-more':
      seeMore();
      break;
    case 'search-tab':
      state.search.tab = act.dataset.val;
      render();
      break;
    case 'search-retry':
      runSearch(state.search.query);
      break;
    case 'follow-channel':
      followChannel(act, act.dataset.id);
      break;
    case 'cat-up':
    case 'cat-down': {
      const cats = state.lib.categories;
      const i = cats.findIndex((c) => c.id === act.dataset.id);
      const j = a === 'cat-up' ? i - 1 : i + 1;
      if (i < 0 || j < 0 || j >= cats.length) break;
      [cats[i], cats[j]] = [cats[j], cats[i]];
      saveLibrary();
      if (state.view === 'sources') render({ keepScroll: true });
      else renderNav();
      const again = document.querySelector(`#categoryList [data-action="${a}"][data-id="${CSS.escape(act.dataset.id)}"]:not([disabled])`);
      if (again && act.closest('#categoryList')) again.focus();
      break;
    }
    case 'export-cats':
      exportCategories();
      break;
    case 'clear-searches':
      state.lib.searchHistory = [];
      saveLibrary();
      render({ keepScroll: true });
      toast('Search history cleared.', 2000);
      break;
    case 'toggle-cat': {
      const id = act.dataset.id;
      const set = new Set(state.lib.expandedCats || []);
      if (set.has(id)) set.delete(id);
      else set.add(id);
      state.lib.expandedCats = [...set];
      saveLibrary();
      renderNav();
      break;
    }
    case 'cat-tab':
      state.catTab = act.dataset.val;
      state.source = null;
      render();
      break;
    case 'new-category':
      navigate('sources');
      $('[data-form="category"] input').focus();
      break;
    case 'add-to-category':
      state.addCategory = act.dataset.id;
      navigate('sources');
      $('[data-form="channels"] textarea').focus();
      break;
    case 'delete-category':
      deleteCategory(act.dataset.id);
      break;
    case 'range':
      state.range = act.dataset.val;
      render();
      break;
    case 'reset-filters':
      state.range = 'all';
      state.source = null;
      state.query = '';
      $('#searchInput').value = '';
      render();
      break;
    case 'topic-off':
      S().topicOn = false;
      saveLibrary();
      render({ keepScroll: true });
      break;
    case 'refresh':
      refreshAll({ manual: true });
      break;
    case 'remove-channel':
      removeChannel(act.dataset.id);
      break;
    case 'remove-feed':
      removeFeed(act.dataset.id);
      break;
    case 'clear-history':
      if (confirm('Clear your viewing and reading history?')) {
        state.lib.history = [];
        state.lib.readIds = [];
        saveLibrary();
        render();
      }
      break;
    case 'clear-cache':
      if (confirm('Remove all stored videos and articles? They are fetched again on the next check, but older items beyond each feed’s latest entries will be gone.')) {
        state.cache = { videos: {}, articles: {}, fetchedAt: null };
        saveCache();
        render({ keepScroll: true });
        toast('Stored items cleared.');
      }
      break;
    case 'open-dir':
      api.openDir(act.dataset.which);
      break;
    case 'reload-links':
      syncFromLinkFiles({ manual: true });
      break;
    case 'import-old':
      (async () => {
        state.frozen = true;
        let r;
        try {
          r = await api.importOldFolder();
        } catch (err) {
          r = { status: 'error', message: err.message };
        }
        if (r.status === 'ok') {
          location.reload();
          return;
        }
        state.frozen = false;
        if (r.status === 'notfound') toast('No SecTube data was found in that folder. Choose the folder that contains the "data" or "links" folder.', 6000);
        if (r.status === 'error') toast(`Import failed: ${r.message}`, 6000);
      })();
      break;
    case 'export':
      exportData();
      break;
    case 'import':
      importData();
      break;
  }
});

document.addEventListener('submit', (e) => {
  const form = e.target.closest('[data-form]');
  if (form) {
    e.preventDefault();
    if (form.dataset.form === 'channels') addChannels(form);
    else if (form.dataset.form === 'feeds') addFeeds(form);
    else createCategory(form);
  }
});

document.addEventListener('change', (e) => {
  const ctl = e.target.closest('[data-control]');
  if (ctl && ctl.dataset.control === 'search-cat') {
    state.search.addCategory = ctl.value;
    return;
  }
  if (ctl && ctl.dataset.control === 'move') {
    const src = ctl.dataset.kind === 'channel' ? channelById(ctl.dataset.id) : feedById(ctl.dataset.id);
    if (src) {
      src.categoryId = ctl.value || null;
      saveLibrary();
      renderNav();
      const c = categoryById(src.categoryId);
      toast(c ? `${src.name || src.title} now belongs to ${c.name}.` : `${src.name || src.title} no longer has a category.`, 2500);
    }
    return;
  }
  if (ctl && ctl.dataset.control === 'rename-cat') {
    const c = categoryById(ctl.dataset.id);
    const name = ctl.value.trim().replace(/\s+/g, ' ');
    if (!c) return;
    if (!name || name.toLowerCase() === UNCATEGORIZED.toLowerCase() || state.lib.categories.some((x) => x !== c && x.name.toLowerCase() === name.toLowerCase())) {
      ctl.value = c.name;
      toast(!name ? 'A category needs a name.' : name.toLowerCase() === UNCATEGORIZED.toLowerCase() ? `${UNCATEGORIZED} is reserved for links without a category.` : `A category called ${name} already exists.`);
      return;
    }
    c.name = name;
    saveLibrary();
    render({ keepScroll: true });
    return;
  }
  if (ctl) {
    if (ctl.dataset.control === 'sort') state.sort = ctl.value;
    if (ctl.dataset.control === 'source') state.source = ctl.value ? { kind: ctl.dataset.kind, id: ctl.value } : null;
    render();
    return;
  }
  if (e.target.name === 'category' && e.target.closest('.add-form')) {
    state.addCategory = e.target.value;
    document.querySelectorAll('.add-form select[name="category"]').forEach((sel) => (sel.value = e.target.value));
    return;
  }
  const set = e.target.closest('[data-setting]');
  if (set) {
    const name = set.dataset.setting;
    const s = S();
    if (set.type === 'checkbox') s[name] = set.checked;
    else if (name === 'refreshMinutes') s[name] = Number(set.value);
    else s[name] = set.value;
    saveLibrary();
    if (name === 'theme') applyTheme();
    if (name === 'refreshMinutes') scheduleRefresh();
    if (name === 'notify' && s.notify && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    renderNav();
  }
});

// Text settings save as you type.
document.addEventListener(
  'input',
  debounce((e) => {
    const set = e.target.closest('textarea[data-setting], input[data-setting]:not([type=checkbox])');
    if (set) {
      S()[set.dataset.setting] = set.value;
      saveLibrary();
    }
  }, 300)
);

// Broken images (missing favicon, deleted thumbnail): hide quietly. Inline onerror is blocked by the CSP.
document.addEventListener(
  'error',
  (e) => {
    const img = e.target;
    if (img.tagName !== 'IMG') return;
    if (img.classList.contains('row-img')) {
      img.closest('.row')?.classList.add('no-img');
      img.remove();
    } else if (img.dataset.letter) {
      const span = document.createElement('span');
      span.className = img.className + ' letter';
      span.textContent = img.dataset.letter;
      img.replaceWith(span);
    } else img.style.display = 'none';
  },
  true
);

$('#searchForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const q = $('#searchInput').value.trim();
  if (q) runSearch(q);
});

/* ---------------------------------------------------------------- search history dropdown */
let popIndex = -1;
function searchPopItems() {
  const q = $('#searchInput').value.trim().toLowerCase();
  const all = state.lib.searchHistory || [];
  return (q ? all.filter((x) => x.toLowerCase().includes(q) && x.toLowerCase() !== q) : all).slice(0, 8);
}
function showSearchPop() {
  const pop = $('#searchPop');
  const items = S().saveSearches ? searchPopItems() : [];
  if (!items.length) {
    hideSearchPop();
    return;
  }
  popIndex = Math.min(popIndex, items.length - 1);
  pop.innerHTML = `<ul role="listbox" aria-label="Recent searches">${items
    .map(
      (q, i) => `<li class="${i === popIndex ? 'on' : ''}" role="option" aria-selected="${i === popIndex}">
        <button type="button" class="sh-run" data-sh="${esc(q)}">${icon('history')}<span>${esc(q)}</span></button>
        <button type="button" class="sh-del" data-sh-del="${esc(q)}" title="Remove from history" aria-label="Remove ${esc(q)} from history">${icon('x')}</button></li>`
    )
    .join('')}</ul><button type="button" class="sh-clear" data-sh-clear>Clear search history</button>`;
  pop.hidden = false;
  $('#searchInput').setAttribute('aria-expanded', 'true');
}
function hideSearchPop() {
  $('#searchPop').hidden = true;
  popIndex = -1;
  $('#searchInput').setAttribute('aria-expanded', 'false');
}
$('#searchInput').addEventListener('focus', showSearchPop);
$('#searchInput').addEventListener('input', () => {
  popIndex = -1;
  showSearchPop();
});
$('#searchInput').addEventListener('blur', () => setTimeout(hideSearchPop, 150));
$('#searchInput').addEventListener('keydown', (e) => {
  const pop = $('#searchPop');
  if (pop.hidden) return;
  const items = searchPopItems();
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    popIndex = e.key === 'ArrowDown' ? Math.min(popIndex + 1, items.length - 1) : Math.max(popIndex - 1, -1);
    showSearchPop();
  } else if (e.key === 'Enter' && popIndex >= 0 && items[popIndex]) {
    e.preventDefault();
    $('#searchInput').value = items[popIndex];
    runSearch(items[popIndex]);
  } else if (e.key === 'Escape') hideSearchPop();
});
$('#searchPop').addEventListener('mousedown', (e) => e.preventDefault()); // keep focus in the box
$('#searchPop').addEventListener('click', (e) => {
  const run = e.target.closest('[data-sh]');
  const del = e.target.closest('[data-sh-del]');
  if (del) {
    state.lib.searchHistory = (state.lib.searchHistory || []).filter((x) => x !== del.dataset.shDel);
    saveLibrary();
    showSearchPop();
  } else if (run) {
    $('#searchInput').value = run.dataset.sh;
    runSearch(run.dataset.sh);
  } else if (e.target.closest('[data-sh-clear]')) {
    state.lib.searchHistory = [];
    saveLibrary();
    hideSearchPop();
  }
});

// The YouTube player reports its position; remember it for picture in picture.
window.addEventListener('message', (e) => {
  if (!/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(e.origin)) return;
  try {
    const d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
    if (d && d.info && typeof d.info.currentTime === 'number') state.playerTime = d.info.currentTime;
  } catch {
    /* not a player message */
  }
});
api.onPipExpand(({ video, time }) => {
  if (video) openPlayer(video, time || 0);
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('#player').hidden) closePlayer();
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
  if (e.key === '/' && !typing) {
    e.preventDefault();
    $('#searchInput').focus();
  }
  if ((e.key === 'F5' || (e.ctrlKey && e.key.toLowerCase() === 'r')) && !e.shiftKey) {
    e.preventDefault();
    refreshAll({ manual: true });
  }
});

$('#menuBtn').addEventListener('click', () => document.body.classList.toggle('side-collapsed'));
$('#refreshBtn').addEventListener('click', () => refreshAll({ manual: true }));
$('#themeBtn').addEventListener('click', () => {
  S().theme = S().theme === 'light' ? 'dark' : 'light';
  saveLibrary();
  applyTheme();
  if (state.view === 'settings') render({ keepScroll: true });
});

/* ================================================================ boot */
(async function boot() {
  $('#menuBtn').innerHTML = icon('menu');
  $('#refreshBtn').innerHTML = icon('refresh');
  $('.search-btn').innerHTML = icon('search');
  document.querySelectorAll('.mini-btn').forEach((b) => (b.innerHTML = icon('plus')));
  $('#player [data-close].icon-btn').innerHTML = icon('x');

  const data = await api.load();
  state.appDir = data.appDir;
  if (data.migratedFrom) setTimeout(() => toast(`Brought over your channels, categories and links from ${data.migratedFrom}.`, 7000), 800);
  state.linksDir = data.linksDir;
  const lib = data.library || defaultLibrary();
  lib.settings = { ...DEFAULT_SETTINGS, ...(lib.settings || {}) };
  for (const k of ['channels', 'feeds', 'categories', 'saved', 'liked', 'history', 'readIds', 'pendingLinks']) if (!Array.isArray(lib[k])) lib[k] = [];
  state.lib = lib;
  if (data.cache) state.cache = { videos: {}, articles: {}, fetchedAt: null, ...data.cache };

  state.prevSeen = lib.lastSeenAt;
  for (const c of lib.channels) if (!c.seenAt) c.seenAt = lib.lastSeenAt || new Date().toISOString();
  if (!Array.isArray(lib.searchHistory)) lib.searchHistory = [];
  lib.lastSeenAt = new Date().toISOString();
  saveLibrary();

  applyTheme();
  render();
  await syncFromLinkFiles();
  scheduleRefresh();
  refreshAll();
})();
