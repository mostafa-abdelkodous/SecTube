'use strict';
/**
 * Reads YouTube's public web pages, the same data youtube.com loads in a browser,
 * so SecTube can go further back than the 15-video RSS feed and search all of
 * YouTube. No login and no API key.
 *
 * YouTube changes its page layout from time to time, so the parsing below does not
 * rely on fixed paths: it walks the page data and recognizes video entries in both
 * the classic ("videoRenderer") and the newer ("lockupViewModel") layouts.
 */

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const COOKIE = 'SOCS=CAI; CONSENT=YES+cb; PREF=hl=en&gl=US';
const FALLBACK_CLIENT_VERSION = '2.20250101.00.00';
const VIDEOS_TAB_PARAMS = 'EgZ2aWRlb3PyBgQKAjoA'; // the channel's "Videos" tab

let config = null; // { version, apiKey, visitorData } learned from the last page we loaded

/* ---------------------------------------------------------------- network */

async function request(url, { method = 'GET', body, headers = {}, timeout = 20000 } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(url, {
      method,
      body,
      redirect: 'follow',
      signal: ctrl.signal,
      headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9', Cookie: COOKIE, ...headers },
    });
    if (!res.ok) throw new Error(`YouTube answered ${res.status}`);
    return await res.text();
  } catch (err) {
    if (err.name === 'AbortError') throw new Error('YouTube took too long to answer.');
    const code = err.cause && err.cause.code;
    if (code) throw new Error(`Could not reach YouTube (${code === 'ENOTFOUND' || code === 'EAI_AGAIN' ? 'no internet connection' : code}).`);
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function readConfig(html) {
  const pick = (re) => (html.match(re) || [])[1] || null;
  const version = pick(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/);
  if (version) {
    config = {
      version,
      apiKey: pick(/"INNERTUBE_API_KEY":"([^"]+)"/),
      visitorData: pick(/"VISITOR_DATA":"([^"]+)"/),
    };
  }
}

function readInitialData(html) {
  const m =
    html.match(/var ytInitialData\s*=\s*(\{[\s\S]*?\});\s*<\/script>/) ||
    html.match(/window\["ytInitialData"\]\s*=\s*(\{[\s\S]*?\});\s*<\/script>/);
  if (!m) throw new Error('YouTube returned a page SecTube could not read. Try again later.');
  return JSON.parse(m[1]);
}

async function loadPage(url) {
  const html = await request(url);
  readConfig(html);
  return readInitialData(html);
}

async function ensureConfig() {
  if (config) return config;
  try {
    readConfig(await request('https://www.youtube.com/?hl=en&gl=US'));
  } catch {
    /* fall back below */
  }
  return config || { version: FALLBACK_CLIENT_VERSION, apiKey: null, visitorData: null };
}

async function innertube(endpoint, payload) {
  const cfg = await ensureConfig();
  const url = `https://www.youtube.com/youtubei/v1/${endpoint}?prettyPrint=false${cfg.apiKey ? `&key=${cfg.apiKey}` : ''}`;
  const headers = {
    'Content-Type': 'application/json',
    'X-YouTube-Client-Name': '1',
    'X-YouTube-Client-Version': cfg.version,
    Origin: 'https://www.youtube.com',
    Referer: 'https://www.youtube.com/',
  };
  if (cfg.visitorData) headers['X-Goog-Visitor-Id'] = cfg.visitorData;
  const body = JSON.stringify({
    context: { client: { clientName: 'WEB', clientVersion: cfg.version, hl: 'en', gl: 'US', visitorData: cfg.visitorData || undefined } },
    ...payload,
  });
  return JSON.parse(await request(url, { method: 'POST', body, headers }));
}

/* ---------------------------------------------------------------- parsing */

function text(v) {
  if (!v) return '';
  if (typeof v === 'string') return v;
  if (v.simpleText) return v.simpleText;
  if (Array.isArray(v.runs)) return v.runs.map((r) => r.text || '').join('');
  if (typeof v.content === 'string') return v.content;
  return '';
}

function parseCount(s) {
  if (!s) return null;
  if (/^no\s/i.test(s)) return 0;
  const m = String(s).replace(/,/g, '').match(/([\d.]+)\s*([KMB])?/i);
  if (!m) return null;
  const mult = { K: 1e3, M: 1e6, B: 1e9 }[(m[2] || '').toUpperCase()] || 1;
  return Math.round(parseFloat(m[1]) * mult);
}

const UNIT_MS = { second: 1e3, minute: 6e4, hour: 36e5, day: 864e5, week: 6048e5, month: 2592e6, year: 31536e6 };
// "3 days ago", "Streamed 2 weeks ago" → approximate ISO date
function parseRelative(s, now = Date.now()) {
  const m = String(s || '').match(/(\d+)\s+(second|minute|hour|day|week|month|year)s?\s+ago/i);
  if (!m) return null;
  return new Date(now - Number(m[1]) * UNIT_MS[m[2].toLowerCase()]).toISOString();
}

// Depth-first search for the first value a predicate accepts.
function find(obj, pred, depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 25) return undefined;
  if (pred(obj)) return obj;
  for (const v of Array.isArray(obj) ? obj : Object.values(obj)) {
    const r = find(v, pred, depth + 1);
    if (r !== undefined) return r;
  }
  return undefined;
}

// YouTube moves the "3 years ago" text around between layouts; look for it anywhere in an entry.
const AGO_RE = /\b\d+\s+(?:second|minute|hour|day|week|month|year)s?\s+ago\b/i;
function findRelative(node, depth = 0) {
  if (!node || depth > 30) return '';
  if (typeof node === 'string') return AGO_RE.test(node) ? node.match(AGO_RE)[0] : '';
  if (typeof node !== 'object') return '';
  for (const v of Array.isArray(node) ? node : Object.values(node)) {
    const r = findRelative(v, depth + 1);
    if (r) return r;
  }
  return '';
}

function bestThumb(thumbs) {
  if (!Array.isArray(thumbs) || !thumbs.length) return null;
  const url = thumbs[thumbs.length - 1].url;
  return url ? (url.startsWith('//') ? 'https:' + url : url) : null;
}

function fromVideoRenderer(r) {
  if (!r.videoId || r.upcomingEventData) return null;
  const owner = r.ownerText || r.longBylineText || r.shortBylineText;
  const ownerRun = owner && owner.runs && owner.runs[0];
  const browse = ownerRun && ownerRun.navigationEndpoint && ownerRun.navigationEndpoint.browseEndpoint;
  const live = (r.badges || []).some((b) => /LIVE/.test(JSON.stringify(b))) && !r.lengthText;
  const avatar = find(r.channelThumbnailSupportedRenderers, (o) => Array.isArray(o.thumbnails));
  const snippet = r.detailedMetadataSnippets && r.detailedMetadataSnippets[0] ? text(r.detailedMetadataSnippets[0].snippetText) : text(r.descriptionSnippet);
  return {
    id: r.videoId,
    title: text(r.title),
    channelName: text(owner) || null,
    channelId: browse && /^UC/.test(browse.browseId) ? browse.browseId : null,
    channelAvatar: avatar ? bestThumb(avatar.thumbnails) : null,
    publishedText: text(r.publishedTimeText) || findRelative(r) || (live ? 'live now' : ''),
    views: parseCount(text(r.viewCountText)),
    duration: text(r.lengthText) || (live ? 'LIVE' : null),
    description: snippet || '',
  };
}

function fromLockup(lv) {
  if (!lv.contentId || (lv.contentType && lv.contentType !== 'LOCKUP_CONTENT_TYPE_VIDEO')) return null;
  const md = (lv.metadata && lv.metadata.lockupMetadataViewModel) || {};
  const rows = (find(md, (o) => Array.isArray(o.metadataRows)) || {}).metadataRows || [];
  const parts = rows.flatMap((row) => (row.metadataParts || []).map((p) => text(p.text))).filter(Boolean);
  const viewsPart = parts.find((p) => /\bviews?\b|\bwatching\b/i.test(p));
  const timePart = parts.find((p) => /\bago\b/i.test(p));
  const channelName = parts.find((p) => p !== viewsPart && p !== timePart) || null;
  const badge = find(lv.contentImage, (o) => o.thumbnailBadgeViewModel && /^(\d+:)?\d+:\d\d$|^LIVE$/i.test(text(o.thumbnailBadgeViewModel.text)));
  const browse = find(md, (o) => o.browseEndpoint && /^UC/.test(o.browseEndpoint.browseId || ''));
  const avatarSrc = find(md.image, (o) => Array.isArray(o.sources) && o.sources[0] && o.sources[0].url);
  return {
    id: lv.contentId,
    title: text(md.title),
    channelName,
    channelId: browse ? browse.browseEndpoint.browseId : null,
    channelAvatar: avatarSrc ? avatarSrc.sources[0].url : null,
    publishedText: timePart || findRelative(lv),
    views: parseCount(viewsPart),
    duration: badge ? text(badge.thumbnailBadgeViewModel.text) : null,
    description: '',
  };
}

function fromChannelRenderer(r) {
  if (!r.channelId) return null;
  return {
    channelId: r.channelId,
    name: text(r.title),
    avatar: r.thumbnail ? bestThumb(r.thumbnail.thumbnails) : null,
    handle: text(r.subscriberCountText).startsWith('@') ? text(r.subscriberCountText) : null,
    subscribers: [text(r.subscriberCountText), text(r.videoCountText)].find((t) => /subscriber/i.test(t)) || '',
  };
}

// Sections of search results that are not real results (ads, Shorts shelves, "people also watched").
const SKIP_KEYS = new Set(['adSlotRenderer', 'reelShelfRenderer', 'shelfRenderer', 'horizontalCardListRenderer', 'shortsLockupViewModel', 'reelItemRenderer', 'promotedSparklesWebRenderer', 'searchPyvRenderer', 'secondarySearchContainerRenderer']);

/** Collect videos, channels and the "load more" token from YouTube page data, in page order. */
function collect(data) {
  const videos = [];
  const channels = [];
  let token = null;
  const seen = new Set();
  (function walk(node, depth) {
    if (!node || typeof node !== 'object' || depth > 60) return;
    if (Array.isArray(node)) {
      for (const n of node) walk(n, depth + 1);
      return;
    }
    for (const [k, v] of Object.entries(node)) {
      if (SKIP_KEYS.has(k)) continue;
      if (k === 'videoRenderer' || k === 'gridVideoRenderer') {
        const vid = fromVideoRenderer(v);
        if (vid && !seen.has(vid.id)) {
          seen.add(vid.id);
          videos.push(vid);
        }
        continue;
      }
      if (k === 'lockupViewModel') {
        const vid = fromLockup(v);
        if (vid && !seen.has(vid.id)) {
          seen.add(vid.id);
          videos.push(vid);
        }
        continue;
      }
      if (k === 'channelRenderer') {
        const ch = fromChannelRenderer(v);
        if (ch) channels.push(ch);
        continue;
      }
      if (k === 'continuationItemRenderer') {
        const cmd = find(v, (o) => o.continuationCommand && o.continuationCommand.token);
        if (cmd) token = cmd.continuationCommand.token;
        continue;
      }
      walk(v, depth + 1);
    }
  })(data, 0);
  return { videos, channels, token };
}

/** Turn parsed entries into SecTube video items, with dates that keep the page's newest-first order. */
function toItems(entries, { channelId, channelName, fromSearch = false, now = Date.now() } = {}) {
  let prev = Infinity;
  return entries.map((e) => {
    const approx = parseRelative(e.publishedText, now);
    if (fromSearch && !approx) {
      // Unknown upload time: leave it empty (the exact date is looked up afterwards).
      return { ...baseItem(e, { channelId, channelName }), published: null, approxDate: true, fromSearch: true };
    }
    let t = approx ? Date.parse(approx) : prev === Infinity ? now : prev - 6e4;
    if (!fromSearch && t >= prev) t = prev - 6e4; // a channel's list is newest first
    prev = t;
    return {
      type: 'video',
      id: e.id,
      title: e.title,
      url: `https://www.youtube.com/watch?v=${e.id}`,
      channelId: channelId || e.channelId,
      channelName: channelName || e.channelName || '',
      channelAvatar: e.channelAvatar || null,
      published: new Date(t).toISOString(),
      approxDate: true,
      thumb: `https://i.ytimg.com/vi/${e.id}/hqdefault.jpg`,
      views: e.views,
      duration: e.duration,
      description: e.description || '',
      isShort: false,
      ...(fromSearch ? { fromSearch: true } : {}),
    };
  });
}

function baseItem(e, { channelId, channelName } = {}) {
  return {
    type: 'video',
    id: e.id,
    title: e.title,
    url: `https://www.youtube.com/watch?v=${e.id}`,
    channelId: channelId || e.channelId,
    channelName: channelName || e.channelName || '',
    channelAvatar: e.channelAvatar || null,
    thumb: `https://i.ytimg.com/vi/${e.id}/hqdefault.jpg`,
    views: e.views,
    duration: e.duration,
    description: e.description || '',
    isShort: false,
  };
}

/* ---------------------------------------------------------------- exact upload dates */
// Reads the exact upload date from a video's page. Stops downloading as soon as the date
// appears, so each lookup transfers only part of the page.
const DATE_RES = [
  /"uploadDate":"([^"]+)"/,
  /"publishDate":"([^"]+)"/,
  /itemprop="(?:uploadDate|datePublished)"\s+content="([^"]+)"/,
];
async function uploadDate(id) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(`https://www.youtube.com/watch?v=${encodeURIComponent(id)}&hl=en&gl=US`, {
      signal: ctrl.signal,
      headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9', Cookie: COOKIE },
    });
    if (!res.ok || !res.body) return null;
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = '';
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      buf += dec.decode(value, { stream: true });
      for (const re of DATE_RES) {
        const m = buf.match(re);
        if (m && !Number.isNaN(Date.parse(m[1]))) {
          ctrl.abort();
          return new Date(m[1]).toISOString();
        }
      }
      if (buf.length > 4000) buf = buf.slice(-4000); // keep only the tail (a match can span chunks)
      if (total > 3e6) break;
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Exact upload dates for up to 50 videos: { id: isoDate } (videos that fail are left out). */
async function uploadDates(ids) {
  const list = [...new Set(ids)].filter((id) => /^[\w-]{11}$/.test(id)).slice(0, 50);
  const out = {};
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(5, list.length) }, async () => {
      while (i < list.length) {
        const id = list[i++];
        const d = await uploadDate(id);
        if (d) out[id] = d;
      }
    })
  );
  return out;
}

/* ---------------------------------------------------------------- public API */

/**
 * One page of a channel's uploads (about 30 videos), newest first.
 * Pass the token from the previous page to get the next, older page.
 */
async function channelVideosPage(channelId, token = null, channelName = null) {
  if (!/^UC[\w-]{22}$/.test(channelId)) throw new Error('Invalid channel ID.');
  let data;
  if (token) data = await innertube('browse', { continuation: token });
  else {
    try {
      data = await loadPage(`https://www.youtube.com/channel/${channelId}/videos?hl=en&gl=US`);
    } catch {
      data = await innertube('browse', { browseId: channelId, params: VIDEOS_TAB_PARAMS });
    }
  }
  const { videos, token: next } = collect(data);
  return { videos: toItems(videos, { channelId, channelName }), token: next };
}

/** Search all of YouTube. Pass the token from the previous call to get more results. */
async function search(query, token = null) {
  const q = String(query || '').trim();
  if (!q && !token) throw new Error('Type something to search for.');
  const data = token
    ? await innertube('search', { continuation: token })
    : await loadPage(`https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&hl=en&gl=US`);
  const { videos, channels, token: next } = collect(data);
  return { videos: toItems(videos, { fromSearch: true }), channels: token ? [] : channels, token: next };
}

module.exports = {
  channelVideosPage,
  search,
  uploadDates,
  _internal: { findRelative, collect, toItems, parseRelative, parseCount, readInitialData, fromLockup, fromVideoRenderer },
};
