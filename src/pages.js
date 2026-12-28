'use strict';
/**
 * Articles from sites that have no RSS feed.
 *
 * - "page" sources: a page that lists articles (a blog index, /resources, an SPA's
 *   writeups list). SecTube reads the links on it and checks again on every refresh.
 *   Pages built with JavaScript are opened in a hidden browser window first.
 * - "single" sources: individual article links (for example LinkedIn articles), saved
 *   as they are, fetched once like a link preview. They are never watched for new posts.
 */
const feeds = require('./feeds');
const { fetchText, stripHtml, decodeEntities, clip, mapLimit } = feeds.util;

let renderer = null; // (url) => Promise<{ html, finalUrl }>, provided by the main process
function setRenderer(fn) {
  renderer = fn;
}

/* ---------------------------------------------------------------- URLs */

const TRACKING = /^(utm_|fbclid$|gclid$|mc_|ref$|ref_src$|source$|jwt_token$|trk|trackingid$|lipi$|_hs|igshid$|si$)/i;

function cleanUrl(input) {
  let s = String(input || '').trim();
  if (!s) throw new Error('Paste a link first.');
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
  let u;
  try {
    u = new URL(s);
  } catch {
    throw new Error(`"${input}" is not a valid link.`);
  }
  for (const k of [...u.searchParams.keys()]) if (TRACKING.test(k)) u.searchParams.delete(k);
  return u;
}

// Path used for grouping; understands "#/route" links of single-page apps.
function routePath(u) {
  const p = u.hash.startsWith('#/') ? u.hash.slice(1).split('?')[0] : u.pathname;
  return p.replace(/\/+$/, '') || '/';
}

// One id per article: no query string, no #anchor (but keep "#/route" of single-page apps).
function canonical(u) {
  const c = new URL(u.href);
  c.search = '';
  if (!c.hash.startsWith('#/')) c.hash = '';
  return c.href;
}

function parentUrl(u) {
  const segs = routePath(u).split('/').filter(Boolean);
  if (!segs.length) return null;
  const parent = '/' + segs.slice(0, -1).join('/');
  if (u.hash.startsWith('#/')) return `${u.origin}${u.pathname}#${parent}`;
  return u.origin + (parent === '/' ? '/' : parent);
}

// "uk-confirms-cyberattack-department-work-pensions-3erle" → "Uk confirms cyberattack department work pensions"
function slugTitle(u) {
  const segs = routePath(u).split('/').filter(Boolean);
  let slug = decodeURIComponent(segs[segs.length - 1] || u.hostname);
  slug = slug.replace(/\.(html?|php|aspx?|md)$/i, '').replace(/[-_]+/g, ' ').trim();
  const words = slug.split(' ');
  if (words.length > 2 && /\d/.test(words[words.length - 1]) && words[words.length - 1].length <= 8) words.pop(); // trailing id
  const t = words.join(' ');
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : u.hostname;
}

/* ---------------------------------------------------------------- page reading */

const MONTHS = 'jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec';
const DATE_RES = [
  new RegExp(`\\b(?:${MONTHS})[a-z]*\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?,?\\s+\\d{4}\\b`, 'i'),
  new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${MONTHS})[a-z]*\\.?,?\\s+\\d{4}\\b`, 'i'),
  /\b\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?\b/,
];
function findDate(text) {
  for (const re of DATE_RES) {
    const m = String(text || '').match(re);
    if (!m) continue;
    const d = new Date(m[0].replace(/(\d)(st|nd|rd|th)/i, '$1'));
    const y = d.getUTCFullYear();
    if (!Number.isNaN(d.getTime()) && y >= 1995 && y <= new Date().getUTCFullYear() + 1) return { iso: d.toISOString(), text: m[0] };
  }
  return null;
}

const attr = (tag, name) => {
  const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i'));
  return m ? decodeEntities(m[2] ?? m[3]) : null;
};

function metaContent(html, ...names) {
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const name of names) {
    for (const t of tags) {
      const key = attr(t, 'property') || attr(t, 'name') || attr(t, 'itemprop');
      if (key && key.toLowerCase() === name.toLowerCase()) {
        const c = attr(t, 'content');
        if (c && c.trim()) return c.trim();
      }
    }
  }
  return null;
}

function pageTitle(html) {
  const og = metaContent(html, 'og:site_name', 'application-name');
  if (og) return og;
  const t = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1];
  return t ? stripHtml(t).split(/\s[|·–—-]\s/).pop().trim() : null;
}

function extractAnchors(html, base) {
  const out = [];
  const re = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html))) {
    const href = attr(m[1], 'href');
    if (!href || /^(mailto:|tel:|javascript:|#$)/i.test(href)) continue;
    let u;
    try {
      u = new URL(href, base);
    } catch {
      continue;
    }
    const inner = m[2];
    const heading = (inner.match(/<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>/i) || [])[1];
    const para = (inner.match(/<p\b[^>]*>([\s\S]*?)<\/p>/i) || [])[1];
    const time = (inner.match(/<time\b[^>]*\bdatetime\s*=\s*["']([^"']+)["']/i) || [])[1];
    const img = (inner.match(/<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/i) || [])[1];
    out.push({ u, text: stripHtml(inner), heading: heading ? stripHtml(heading) : '', para: para ? stripHtml(para) : '', time, img: img ? decodeEntities(img) : null });
  }
  return out;
}

const NOT_ARTICLE = /^(tag|tags|category|categories|topics?|author|authors|page|search|login|signin|signup|register|subscribe|about|contact|privacy|terms|legal|careers|jobs|pricing|cart|account)$/i;

/** Find the list of article links on a page: the largest group of same-site links with real titles. */
function pickListing(html, pageUrl) {
  const page = new URL(pageUrl);
  const pagePath = routePath(page);
  const groups = new Map();
  for (const a of extractAnchors(html, pageUrl)) {
    if (a.u.host !== page.host) continue;
    const label = a.heading || a.text;
    if (label.length < 20) continue;
    const p = routePath(a.u);
    if (p === pagePath || p === '/') continue;
    const segs = p.split('/').filter(Boolean);
    if (segs.some((s) => NOT_ARTICLE.test(s))) continue;
    const parent = '/' + segs.slice(0, -1).join('/');
    const id = canonical(a.u);
    if (!groups.has(parent)) groups.set(parent, new Map());
    const g = groups.get(parent);
    const prev = g.get(id);
    g.set(id, prev ? mergeAnchor(prev, a) : { ...a, id });
  }
  let best = null;
  for (const [parent, g] of groups) {
    const under = parent === pagePath || parent.startsWith(pagePath === '/' ? '/' : pagePath + '/');
    const score = g.size + (under ? 0.5 : 0);
    if (g.size >= (under ? 2 : 3) && (!best || score > best.score)) best = { parent, g, score };
  }
  if (!best) return null;
  const items = [...best.g.values()].slice(0, 40).map((a) => {
    const date = a.time ? { iso: new Date(a.time).toISOString() } : findDate(a.text);
    let title = a.heading || a.text;
    if (!a.heading && date && date.text) title = title.replace(date.text, ' ');
    title = clip(title.replace(/\s*(read (more|article)|continue reading)\s*[→»]?\s*$/i, '').replace(/\s+/g, ' ').trim(), 160);
    const img = a.img && !/^data:|\.svg(\?|$)/i.test(a.img) ? new URL(a.img, pageUrl).href : null;
    return {
      type: 'article',
      id: a.id,
      url: a.id,
      title,
      author: '',
      published: date && !Number.isNaN(Date.parse(date.iso)) ? date.iso : null,
      snippet: a.para && a.para !== title ? clip(a.para, 260) : '',
      image: img,
    };
  });
  return { listPath: best.parent, items };
}

function mergeAnchor(a, b) {
  return {
    ...a,
    heading: a.heading || b.heading,
    para: a.para || b.para,
    time: a.time || b.time,
    img: a.img || b.img,
    text: (a.text.length >= b.text.length ? a.text : b.text),
  };
}

function looksLikeAppShell(html) {
  const body = (html.match(/<body\b[^>]*>([\s\S]*)<\/body>/i) || [])[1] || html;
  return stripHtml(body.replace(/<script[\s\S]*?<\/script>/gi, '')).length < 400 && /<script\b/i.test(html);
}

/** Title, summary, image and date of one article page. */
async function fetchMeta(url) {
  const { text: html } = await fetchText(url, { timeout: 15000 });
  const ld = (html.match(/"datePublished"\s*:\s*"([^"]+)"/) || [])[1];
  const time = (html.match(/<time\b[^>]*\bdatetime\s*=\s*["']([^"']+)["']/i) || [])[1];
  const pub = metaContent(html, 'article:published_time', 'og:published_time', 'datePublished', 'pubdate', 'date') || ld || time;
  const title = metaContent(html, 'og:title', 'twitter:title') || stripHtml((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '');
  return {
    title: title || null,
    snippet: clip(metaContent(html, 'og:description', 'twitter:description', 'description') || '', 260),
    image: metaContent(html, 'og:image', 'twitter:image'),
    published: pub && !Number.isNaN(Date.parse(pub)) ? new Date(pub).toISOString() : null,
    author: metaContent(html, 'author', 'article:author') || '',
    type: (metaContent(html, 'og:type') || '').toLowerCase(),
    siteName: metaContent(html, 'og:site_name'),
  };
}

// Article pages that hide behind a sign-in wall return the wall's title instead.
const WALL_TITLE = /^(linkedin|sign ?(in|up)|log ?in|join linkedin|access denied|just a moment|attention required)\b/i;

async function articleFromLink(u) {
  const url = canonical(u);
  let meta = {};
  if (!u.hash.startsWith('#/')) {
    try {
      meta = await fetchMeta(url);
    } catch {
      /* blocked or offline: fall back to the link itself */
    }
  }
  const usable = meta.title && !WALL_TITLE.test(meta.title) && meta.type !== 'website';
  return {
    type: 'article',
    id: url,
    url,
    title: usable ? clip(meta.title, 160) : slugTitle(u),
    author: usable ? meta.author : '',
    published: usable ? meta.published : null,
    snippet: usable ? meta.snippet : '',
    image: usable ? meta.image : null,
  };
}

// Articles with no date get the time SecTube first saw them, in page order, marked as such.
function stampUnknownDates(items) {
  const now = Date.now();
  items.forEach((it, i) => {
    if (!it.published) {
      it.published = new Date(now - i * 6e4).toISOString();
      it.dateUnknown = true;
    }
  });
  return items;
}

/** Read the article list of a page source. `known` = article ids already stored (not re-read). */
async function fetchListing(listUrl, { render = false, known = [] } = {}) {
  let html;
  if (render) {
    if (!renderer) throw new Error('This page needs a browser window to read.');
    html = (await renderer(listUrl)).html;
  } else html = (await fetchText(listUrl)).text;
  const found = pickListing(html, listUrl);
  if (!found) throw new Error('No list of articles was found on this page anymore.');
  const knownSet = new Set(known);
  if (!render) {
    const todo = found.items.filter((i) => !knownSet.has(i.id) && (!i.published || !i.image || !i.snippet)).slice(0, 15);
    await mapLimit(todo, 4, async (i) => {
      try {
        const m = await fetchMeta(i.url);
        if (!i.published) i.published = m.published;
        if (!i.image) i.image = m.image;
        if (!i.snippet) i.snippet = m.snippet;
        if (!i.author) i.author = m.author;
      } catch {
        /* keep what the list showed */
      }
    });
  }
  return { title: pageTitle(html), siteUrl: new URL(listUrl).origin, articles: stampUnknownDates(found.items) };
}

/* ---------------------------------------------------------------- adding a link */

/**
 * Work out what a pasted link is and return a source for it:
 *   { kind: 'rss' | 'page' | 'single', id, feedUrl, title, siteUrl, render, link, articles }
 */
async function resolveSource(input, { onProgress = () => {} } = {}) {
  const u = cleanUrl(input);
  const host = u.hostname.replace(/^www\./, '');
  const isArticleLink = routePath(u) !== '/';

  // LinkedIn has no feeds and forbids automated collection: save the article link only.
  if (/(^|\.)linkedin\.com$/.test(host)) {
    if (!/^\/(pulse|posts)\//.test(u.pathname)) {
      throw new Error(
        'LinkedIn newsletters, profiles and company pages can’t be followed: LinkedIn offers no feed for them and doesn’t allow automated collection. ' +
          'LinkedIn emails you new editions; to keep one in SecTube, paste that edition’s article link (linkedin.com/pulse/…).'
      );
    }
    return single(u, 'LinkedIn articles');
  }

  // 1. A real feed (also found from an article page, like a beehiiv or Medium post).
  if (!u.hash.startsWith('#/')) {
    try {
      onProgress('Looking for a feed');
      const r = await feeds.resolveFeed(u.href);
      const src = { kind: 'rss', id: r.feedUrl, feedUrl: r.feedUrl, title: r.title, siteUrl: r.siteUrl, render: false, link: canonical(u), articles: r.articles };
      await includeLinkedArticle(src, u, isArticleLink);
      return src;
    } catch {
      /* no feed: read the page instead */
    }
  }

  // 2. A page that lists articles: the link itself, its parent (e.g. /resources), or the site's blog pages.
  const candidates = [...new Set([u.href, parentUrl(u), `${u.origin}/blog`, `${u.origin}/articles`, `${u.origin}/posts`, `${u.origin}/archive`, `${u.origin}/`].filter(Boolean))];
  const appShells = [];
  for (const c of u.hash.startsWith('#/') ? [] : candidates) {
    onProgress('Reading the page');
    let html;
    try {
      html = (await fetchText(c, { timeout: 15000 })).text;
    } catch {
      continue;
    }
    if (looksLikeAppShell(html)) appShells.push(c);
    if (pickListing(html, c)) {
      const r = await fetchListing(c, {});
      const src = { kind: 'page', id: `page:${canonical(new URL(c))}`, feedUrl: c, title: r.title || host, siteUrl: r.siteUrl, render: false, link: canonical(u), articles: r.articles };
      await includeLinkedArticle(src, u, isArticleLink && canonical(u) !== canonical(new URL(c)));
      return src;
    }
  }

  // 3. Pages built with JavaScript (like many GitHub Pages portfolios): open them in a hidden window.
  if (renderer && (u.hash.startsWith('#/') || appShells.length)) {
    const toRender = [...new Set([u.href, parentUrl(u), `${u.origin}${u.pathname}`].filter(Boolean))];
    for (const c of toRender) {
      onProgress('Opening the page in a hidden window');
      try {
        const { html } = await renderer(c);
        if (!pickListing(html, c)) continue;
        const r = await fetchListing(c, { render: true });
        const src = { kind: 'page', id: `page:${canonical(new URL(c))}`, feedUrl: c, title: r.title || host, siteUrl: r.siteUrl, render: true, link: canonical(u), articles: r.articles };
        await includeLinkedArticle(src, u, isArticleLink && canonical(u) !== canonical(new URL(c)));
        return src;
      } catch {
        /* try the next one */
      }
    }
  }

  // 4. Nothing to follow: keep the article link itself.
  if (isArticleLink) return single(u, `${host} articles`);
  throw new Error('No feed or list of articles was found on this site. Paste the link of a page that lists its articles, or of one article to save it.');
}

async function single(u, title) {
  const article = await articleFromLink(u);
  stampUnknownDates([article]);
  const host = u.hostname.replace(/^www\./, '');
  return { kind: 'single', id: `single:${host}`, feedUrl: null, title, siteUrl: u.origin, render: false, link: article.id, articles: [article] };
}

// Make sure the article the user pasted is in the list, even if the feed or page no longer shows it.
async function includeLinkedArticle(src, u, isArticleLink) {
  if (!isArticleLink) return;
  const id = canonical(u);
  const norm = (s) => s.replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '');
  if (src.articles.some((a) => norm(a.id) === norm(id) || norm(a.url || '') === norm(id))) return;
  try {
    const a = await articleFromLink(u);
    stampUnknownDates([a]);
    src.articles.unshift(a);
  } catch {
    /* the source still works without it */
  }
}

/** Refresh any article source. */
async function fetchSource(src) {
  if (src.kind === 'page') return fetchListing(src.feedUrl, { render: !!src.render, known: src.known || [] });
  if (src.kind === 'single') return { articles: [] }; // saved links: nothing to check
  return feeds.fetchFeed(src.feedUrl);
}

module.exports = {
  resolveSource,
  fetchSource,
  setRenderer,
  _internal: { cleanUrl, routePath, canonical, parentUrl, slugTitle, findDate, pickListing, looksLikeAppShell, stampUnknownDates },
};
