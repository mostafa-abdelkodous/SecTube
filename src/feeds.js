'use strict';
/**
 * Feed engine for SecTube.
 * - YouTube: resolves any channel link (@handle, /channel/UC…, /c/…, /user/…, a video link)
 *   to a channel ID, then reads the channel's public RSS feed. No API key, no login.
 * - Articles: finds the RSS/Atom feed behind any site link (Medium, Substack, blogs, news sites)
 *   and normalizes items into one shape.
 */
const { XMLParser } = require('fast-xml-parser');

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
// Skips YouTube's cookie-consent interstitial in regions where it is shown.
const YT_COOKIE = 'SOCS=CAI; CONSENT=YES+cb';

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true,
  textNodeName: '#text',
  parseTagValue: false,
  parseAttributeValue: false,
  htmlEntities: true,
  isArray: (name) => ['entry', 'item', 'link'].includes(name),
});

/* ---------------------------------------------------------------- helpers */

async function fetchText(url, { headers = {}, timeout = 20000 } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': UA,
        'Accept-Language': 'en-US,en;q=0.9',
        Accept: 'text/html,application/xhtml+xml,application/xml,application/rss+xml,application/atom+xml;q=0.9,*/*;q=0.8',
        ...headers,
      },
      redirect: 'follow',
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`Server answered ${res.status} for ${url}`);
    const text = await res.text();
    return { text, finalUrl: res.url || url, contentType: res.headers.get('content-type') || '' };
  } catch (err) {
    if (err.name === 'AbortError') throw new Error(`Timed out after ${timeout / 1000}s: ${url}`);
    const code = err.cause && err.cause.code;
    if (code) {
      const host = new URL(url).hostname;
      const why = {
        ENOTFOUND: 'no internet connection, or the site name is wrong',
        EAI_AGAIN: 'no internet connection or DNS problem',
        ECONNREFUSED: 'the site refused the connection',
        ECONNRESET: 'the connection was cut off',
        ETIMEDOUT: 'the connection timed out',
        CERT_HAS_EXPIRED: 'the site’s security certificate has expired',
      }[code] || code;
      throw new Error(`Could not reach ${host} (${why}).`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function txt(v) {
  if (v == null) return '';
  if (Array.isArray(v)) return txt(v[0]);
  if (typeof v === 'object') return v['#text'] != null ? String(v['#text']) : '';
  return String(v);
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' };
function decodeEntities(s) {
  return String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code) => {
    if (code[0] === '#') {
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[code.toLowerCase()] ?? m;
  });
}

function stripHtml(html) {
  return decodeEntities(
    String(html)
      .replace(/<(script|style|figure|figcaption)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
}

function clip(s, n) {
  if (s.length <= n) return s;
  const cut = s.slice(0, n);
  return cut.slice(0, cut.lastIndexOf(' ') > n * 0.6 ? cut.lastIndexOf(' ') : n).trim() + '…';
}

function toIso(v) {
  const s = txt(v).trim();
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function pickLink(links) {
  if (!links) return '';
  const arr = Array.isArray(links) ? links : [links];
  // RSS: <link>https://…</link>  — Atom: <link rel="alternate" href="…"/>
  for (const l of arr) if (typeof l === 'string' && l.trim()) return l.trim();
  const alt = arr.find((l) => l && typeof l === 'object' && l['@_href'] && (!l['@_rel'] || l['@_rel'] === 'alternate'));
  if (alt) return alt['@_href'];
  const any = arr.find((l) => l && typeof l === 'object' && (l['@_href'] || l['#text']));
  return any ? any['@_href'] || any['#text'] : '';
}

function absolutize(href, base) {
  try {
    return new URL(href, base).href;
  } catch {
    return null;
  }
}

function ensureUrl(input) {
  let s = String(input || '').trim();
  if (!s) throw new Error('Paste a link first.');
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
  try {
    return new URL(s);
  } catch {
    throw new Error(`"${input}" is not a valid link.`);
  }
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx], idx);
    }
  });
  await Promise.all(workers);
  return out;
}

/* ---------------------------------------------------------------- YouTube */

const CHANNEL_ID = /^UC[\w-]{22}$/;

function normalizeYouTubeInput(input) {
  let s = String(input || '').trim();
  if (CHANNEL_ID.test(s)) return { channelId: s, pageUrl: `https://www.youtube.com/channel/${s}`, isVideo: false };
  if (s.startsWith('@')) s = `https://www.youtube.com/${s}`;
  const u = ensureUrl(s);
  const host = u.hostname.toLowerCase();
  const isYt = host === 'youtube.com' || host.endsWith('.youtube.com') || host === 'youtu.be';
  if (!isYt) throw new Error('That is not a YouTube link. Use a channel link like youtube.com/@name.');

  if (host === 'youtu.be') {
    return { channelId: null, pageUrl: `https://www.youtube.com/watch?v=${u.pathname.slice(1)}`, isVideo: true };
  }
  const parts = u.pathname.split('/').filter(Boolean);
  if (parts[0] === 'watch' || parts[0] === 'shorts' || parts[0] === 'live') {
    const v = parts[0] === 'watch' ? u.searchParams.get('v') : parts[1];
    if (!v) throw new Error('This video link is missing its video ID.');
    return { channelId: null, pageUrl: `https://www.youtube.com/watch?v=${v}`, isVideo: true };
  }
  if (parts[0] === 'channel' && parts[1] && CHANNEL_ID.test(parts[1])) {
    return { channelId: parts[1], pageUrl: `https://www.youtube.com/channel/${parts[1]}`, isVideo: false };
  }
  if (parts[0] && parts[0].startsWith('@')) {
    return { channelId: null, pageUrl: `https://www.youtube.com/${parts[0]}`, isVideo: false };
  }
  if ((parts[0] === 'c' || parts[0] === 'user') && parts[1]) {
    return { channelId: null, pageUrl: `https://www.youtube.com/${parts[0]}/${parts[1]}`, isVideo: false };
  }
  if (parts.length === 1) {
    // legacy vanity URL: youtube.com/SomeName
    return { channelId: null, pageUrl: `https://www.youtube.com/${parts[0]}`, isVideo: false };
  }
  throw new Error('Could not read a channel from this link. Open the channel on YouTube and copy its address.');
}

function extractChannelInfo(html, isVideo) {
  const patterns = isVideo
    ? [/<meta itemprop="channelId" content="(UC[\w-]{22})"/, /"channelId":"(UC[\w-]{22})"/]
    : [
        /<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/,
        /"externalId":"(UC[\w-]{22})"/,
        /<meta itemprop="(?:identifier|channelId)" content="(UC[\w-]{22})"/,
        /"browseId":"(UC[\w-]{22})"/,
      ];
  let channelId = null;
  for (const re of patterns) {
    const m = html.match(re);
    if (m) {
      channelId = m[1];
      break;
    }
  }
  let avatar = null;
  let name = null;
  if (!isVideo) {
    const img = html.match(/<meta property="og:image" content="([^"]+)"/);
    if (img) avatar = decodeEntities(img[1]);
    const t = html.match(/<meta property="og:title" content="([^"]+)"/);
    if (t) name = decodeEntities(t[1]);
  }
  return { channelId, avatar, name };
}

function parseYouTubeFeed(xml) {
  const doc = parser.parse(xml);
  const feed = doc.feed;
  if (!feed) throw new Error('YouTube returned something that is not a channel feed.');
  const channelName = txt(feed.author && feed.author.name) || txt(feed.title).replace(/^Uploads from /, '');
  const channelId = txt(feed.channelId);
  const videos = (feed.entry || [])
    .map((e) => {
      const id = txt(e.videoId);
      if (!id) return null;
      const link = pickLink(e.link) || `https://www.youtube.com/watch?v=${id}`;
      const g = e.group || {};
      const stats = g.community && g.community.statistics;
      const views = stats ? Number(stats['@_views']) : NaN;
      return {
        type: 'video',
        id,
        title: txt(e.title) || txt(g.title),
        url: link,
        channelId: txt(e.channelId) || channelId,
        channelName: txt(e.author && e.author.name) || channelName,
        published: toIso(e.published) || toIso(e.updated),
        thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        views: Number.isFinite(views) ? views : null,
        description: txt(g.description),
        isShort: /\/shorts\//.test(link),
      };
    })
    .filter(Boolean);
  return { channelName, channelId, videos };
}

async function fetchChannelVideos(channelId) {
  if (!CHANNEL_ID.test(channelId)) throw new Error(`Invalid channel ID: ${channelId}`);
  const urls = [
    `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`,
    // Fallback: the channel's "uploads" playlist feed (UC… → UU…)
    `https://www.youtube.com/feeds/videos.xml?playlist_id=UU${channelId.slice(2)}`,
  ];
  let lastErr;
  for (const url of urls) {
    try {
      const { text } = await fetchText(url, { headers: { Cookie: YT_COOKIE } });
      return parseYouTubeFeed(text);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

async function resolveChannel(input) {
  const norm = normalizeYouTubeInput(input);
  let { channelId } = norm;
  let avatar = null;
  let name = null;
  try {
    const { text } = await fetchText(norm.pageUrl, { headers: { Cookie: YT_COOKIE } });
    const info = extractChannelInfo(text, norm.isVideo);
    channelId = channelId || info.channelId;
    avatar = info.avatar;
    name = info.name;
  } catch (err) {
    if (!channelId) throw new Error(`Could not open this channel page: ${err.message}`);
  }
  if (!channelId) throw new Error('Could not find the channel ID on that page. Try the link from the channel’s own page.');
  // If the link was a video, fetch the channel page too so we get the avatar.
  if (norm.isVideo) {
    try {
      const { text } = await fetchText(`https://www.youtube.com/channel/${channelId}`, { headers: { Cookie: YT_COOKIE } });
      const info = extractChannelInfo(text, false);
      avatar = info.avatar;
      name = info.name;
    } catch {
      /* avatar is optional */
    }
  }
  const feed = await fetchChannelVideos(channelId);
  return {
    channelId,
    name: feed.channelName || name || channelId,
    avatar,
    url: `https://www.youtube.com/channel/${channelId}`,
    videos: feed.videos,
  };
}

/* ---------------------------------------------------------------- Articles */

function looksLikeFeed(text, contentType) {
  const head = text.slice(0, 2000).trimStart();
  if (/^<!doctype html|^<html/i.test(head)) return false;
  if (/<(rss|feed|rdf:RDF)[\s>]/i.test(head)) return true;
  return /(rss|atom)\+xml/i.test(contentType);
}

function knownFeedUrl(u) {
  const host = u.hostname.toLowerCase();
  const parts = u.pathname.split('/').filter(Boolean);
  if (host === 'medium.com' || host === 'www.medium.com') {
    if (parts[0] === 'feed') return u.href;
    if (parts[0] === 'tag' && parts[1]) return `https://medium.com/feed/tag/${parts[1]}`;
    if (parts[0]) return `https://medium.com/feed/${parts[0]}`; // @user or publication
    return null;
  }
  if (host.endsWith('.medium.com')) return parts[0] === 'feed' ? u.href : `${u.origin}/feed`;
  if (host.endsWith('.substack.com')) return `${u.origin}/feed`;
  if (host === 'dev.to' && parts[0]) return parts[0] === 'feed' ? u.href : `https://dev.to/feed/${parts[0]}`;
  if (host.endsWith('.blogspot.com')) return `${u.origin}/feeds/posts/default`;
  if (host === 'github.com' && parts.length >= 2 && !parts[2]) return `https://github.com/${parts[0]}/${parts[1]}/releases.atom`;
  if (host === 'github.com' && parts.length === 1 && !/^(features|topics|explore|about|pricing|login)$/.test(parts[0])) return `https://github.com/${parts[0]}.atom`; // a user's public activity
  return null;
}

function discoverFeedLinks(html, base) {
  const out = [];
  const tags = html.match(/<link\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const rel = (tag.match(/\brel=["']?([^"'\s>]+)/i) || [])[1] || '';
    const type = (tag.match(/\btype=["']?([^"'\s>]+)/i) || [])[1] || '';
    const href = (tag.match(/\bhref=["']([^"']+)["']/i) || [])[1];
    if (!href || !/alternate/i.test(rel) || !/(rss|atom)\+xml/i.test(type)) continue;
    const abs = absolutize(decodeEntities(href), base);
    if (abs && !/comments/i.test(abs)) out.push(abs);
  }
  return [...new Set(out)];
}

function firstImage(html) {
  const m = String(html || '').match(/<img[^>]+src=["']([^"']+)["']/i);
  if (!m) return null;
  const src = decodeEntities(m[1]);
  // Medium inserts a 1×1 tracking pixel at the end, skip tiny stats images.
  if (/stat\?event|\/_\/stat|feeds\.feedburner|pixel/i.test(src)) return null;
  return /^https?:/i.test(src) ? src : null;
}

function mediaImage(item) {
  const cands = [];
  for (const key of ['thumbnail', 'content']) {
    const v = item[key];
    const arr = Array.isArray(v) ? v : v ? [v] : [];
    for (const m of arr) {
      if (m && typeof m === 'object' && m['@_url']) {
        const medium = m['@_medium'] || '';
        const type = m['@_type'] || '';
        if (key === 'thumbnail' || medium === 'image' || /^image\//.test(type)) cands.push(m['@_url']);
      }
    }
  }
  if (item.group && item.group.content) {
    const arr = Array.isArray(item.group.content) ? item.group.content : [item.group.content];
    for (const m of arr) if (m && m['@_url'] && /image/.test(m['@_medium'] || m['@_type'] || '')) cands.push(m['@_url']);
  }
  const enc = Array.isArray(item.enclosure) ? item.enclosure : item.enclosure ? [item.enclosure] : [];
  for (const e of enc) if (e['@_url'] && /^image\//.test(e['@_type'] || '')) cands.push(e['@_url']);
  return cands.find((c) => /^https?:/i.test(c)) || null;
}

function authorOf(item) {
  if (item.creator) return txt(item.creator);
  const a = item.author;
  if (!a) return '';
  if (Array.isArray(a)) return a.map((x) => (typeof x === 'object' ? txt(x.name) || txt(x) : txt(x))).filter(Boolean).join(', ');
  if (typeof a === 'object') return txt(a.name) || txt(a);
  // RSS <author> is often "email (Name)"
  const s = txt(a);
  const m = s.match(/\(([^)]+)\)/);
  return m ? m[1] : s;
}

function parseFeed(xml, feedUrl) {
  const doc = parser.parse(xml);
  let title = '';
  let siteUrl = '';
  let items = [];
  if (doc.rss && doc.rss.channel) {
    const ch = Array.isArray(doc.rss.channel) ? doc.rss.channel[0] : doc.rss.channel;
    title = txt(ch.title);
    siteUrl = pickLink(ch.link);
    items = ch.item || [];
  } else if (doc.feed) {
    title = txt(doc.feed.title);
    siteUrl = pickLink(doc.feed.link);
    items = doc.feed.entry || [];
  } else if (doc.RDF) {
    const ch = doc.RDF.channel || {};
    title = txt(ch.title);
    siteUrl = pickLink(ch.link);
    items = doc.RDF.item || [];
  } else {
    throw new Error('This address is not an RSS or Atom feed.');
  }
  const base = siteUrl || feedUrl;
  const articles = items
    .map((it) => {
      let link = pickLink(it.link);
      const guid = txt(it.guid) || txt(it.id);
      if (!link && /^https?:/.test(guid)) link = guid;
      link = link ? absolutize(link, base) : null;
      const html = txt(it.encoded) || (typeof it.content === 'string' || (it.content && it.content['#text']) ? txt(it.content) : '') || txt(it.description) || txt(it.summary);
      const summary = txt(it.description) || txt(it.summary) || html;
      const t = stripHtml(txt(it.title)) || '(untitled)';
      if (!link && !guid) return null;
      return {
        type: 'article',
        id: link || guid,
        title: t,
        url: link,
        author: stripHtml(authorOf(it)),
        published: toIso(it.pubDate) || toIso(it.published) || toIso(it.updated) || toIso(it.date),
        snippet: clip(stripHtml(summary), 260),
        image: mediaImage(it) || firstImage(html) || firstImage(summary),
      };
    })
    .filter(Boolean);
  return { title: stripHtml(title), siteUrl: siteUrl || null, articles };
}

async function fetchFeed(feedUrl) {
  const { text, finalUrl } = await fetchText(feedUrl);
  if (!looksLikeFeed(text, '')) throw new Error('The feed address now returns a web page instead of a feed.');
  return parseFeed(text, finalUrl);
}

async function resolveFeed(input) {
  const u = ensureUrl(input);
  const tried = new Set();
  const tryFeed = async (url) => {
    if (tried.has(url)) return null;
    tried.add(url);
    try {
      const { text, finalUrl, contentType } = await fetchText(url);
      if (looksLikeFeed(text, contentType)) {
        const parsed = parseFeed(text, finalUrl);
        return { feedUrl: url, ...parsed };
      }
      return { html: text, base: finalUrl };
    } catch (err) {
      return { error: err };
    }
  };

  const known = knownFeedUrl(u);
  if (known) {
    const r = await tryFeed(known);
    if (r && r.articles) return r;
  }
  const first = await tryFeed(u.href);
  if (first && first.articles) return first;
  if (first && first.html) {
    for (const link of discoverFeedLinks(first.html, first.base)) {
      const r = await tryFeed(link);
      if (r && r.articles) return r;
    }
  }
  for (const path of ['/feed', '/rss', '/feed.xml', '/rss.xml', '/atom.xml', '/index.xml', '/feed/', '/blog/feed', '/blog/rss.xml']) {
    const r = await tryFeed(u.origin + path);
    if (r && r.articles) return r;
  }
  if (first && first.error) throw new Error(`Could not open this site: ${first.error.message}`);
  throw new Error('No RSS or Atom feed found at this address. Paste the site’s feed link directly (often /feed or /rss).');
}

module.exports = {
  util: { fetchText, stripHtml, decodeEntities, clip, mapLimit },
  resolveChannel,
  fetchChannelVideos,
  resolveFeed,
  fetchFeed,
  mapLimit,
  // exported for tests
  _internal: { normalizeYouTubeInput, extractChannelInfo, parseYouTubeFeed, parseFeed, discoverFeedLinks, knownFeedUrl, looksLikeFeed, stripHtml },
};
