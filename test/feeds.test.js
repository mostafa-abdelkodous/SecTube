'use strict';
const assert = require('node:assert/strict');
const { _internal: F } = require('../src/feeds');

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('  ok  ', name);
  } catch (err) {
    console.error('  FAIL', name, '\n', err);
    process.exitCode = 1;
  }
}

const YT = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/" xmlns="http://www.w3.org/2005/Atom">
 <link rel="self" href="http://www.youtube.com/feeds/videos.xml?channel_id=UCa6eh7gCkpPo5XXUDfygQQA"/>
 <id>yt:channel:a6eh7gCkpPo5XXUDfygQQA</id>
 <yt:channelId>UCa6eh7gCkpPo5XXUDfygQQA</yt:channelId>
 <title>Example Sec Channel</title>
 <author><name>Example Sec Channel</name><uri>https://www.youtube.com/channel/UCa6eh7gCkpPo5XXUDfygQQA</uri></author>
 <published>2015-01-01T00:00:00+00:00</published>
 <entry>
  <id>yt:video:abcdefghijk</id>
  <yt:videoId>abcdefghijk</yt:videoId>
  <yt:channelId>UCa6eh7gCkpPo5XXUDfygQQA</yt:channelId>
  <title>Exploiting a heap overflow &amp; getting a shell</title>
  <link rel="alternate" href="https://www.youtube.com/watch?v=abcdefghijk"/>
  <author><name>Example Sec Channel</name><uri>https://www.youtube.com/channel/UCa6eh7gCkpPo5XXUDfygQQA</uri></author>
  <published>2026-10-30T15:00:06+00:00</published>
  <updated>2026-10-31T01:00:00+00:00</updated>
  <media:group>
   <media:title>Exploiting a heap overflow &amp; getting a shell</media:title>
   <media:content url="https://www.youtube.com/v/abcdefghijk?version=3" type="application/x-shockwave-flash" width="640" height="390"/>
   <media:thumbnail url="https://i2.ytimg.com/vi/abcdefghijk/hqdefault.jpg" width="480" height="360"/>
   <media:description>In this video we look at glibc malloc. https://example.com</media:description>
   <media:community>
    <media:starRating count="1234" average="5.00" min="1" max="5"/>
    <media:statistics views="45678"/>
   </media:community>
  </media:group>
 </entry>
 <entry>
  <id>yt:video:SHORTxxxxxx</id>
  <yt:videoId>SHORTxxxxxx</yt:videoId>
  <yt:channelId>UCa6eh7gCkpPo5XXUDfygQQA</yt:channelId>
  <title>1337</title>
  <link rel="alternate" href="https://www.youtube.com/shorts/SHORTxxxxxx"/>
  <author><name>Example Sec Channel</name></author>
  <published>2026-10-29T10:00:00+00:00</published>
  <media:group><media:title>1337</media:title><media:description></media:description>
   <media:community><media:statistics views="0"/></media:community></media:group>
 </entry>
</feed>`;

const MEDIUM = `<?xml version="1.0" encoding="UTF-8"?><rss xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:atom="http://www.w3.org/2005/Atom" version="2.0" xmlns:cc="http://cyber.law.harvard.edu/rss/creativeCommonsRssModule.html">
<channel><title><![CDATA[Stories by Jane Hacker on Medium]]></title><description><![CDATA[Stories by Jane on Medium]]></description><link>https://medium.com/@janehacker?source=rss</link>
<atom:link href="https://medium.com/@janehacker/feed" rel="self" type="application/rss+xml"/>
<item><title><![CDATA[How I found an SSRF in a cloud console]]></title><link>https://medium.com/@janehacker/ssrf-cloud-123?source=rss</link><guid isPermaLink="false">https://medium.com/p/123</guid>
<category><![CDATA[bug-bounty]]></category><dc:creator><![CDATA[Jane Hacker]]></dc:creator><pubDate>Sat, 31 Oct 2026 12:01:02 GMT</pubDate>
<content:encoded><![CDATA[<figure><img alt="" src="https://cdn-images-1.medium.com/max/1024/1*abc.png" /></figure><p>It started with a webhook field&nbsp;that accepted <b>any</b> URL&#8230;</p><img src="https://medium.com/_/stat?event=post.clientViewed" width="1" height="1">]]></content:encoded></item>
</channel></rss>`;

const ATOM = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom"><title type="text">Project Blog</title>
<link rel="alternate" type="text/html" href="https://blog.example.org/"/><link rel="self" href="https://blog.example.org/atom.xml"/>
<entry><title type="html">Patch Tuesday &lt;em&gt;notes&lt;/em&gt;</title><link rel="alternate" href="/2026/11/patch-notes"/><id>tag:blog.example.org,2026:1</id>
<published>2026-11-01T08:00:00Z</published><author><name>Sam</name></author><summary type="html">&lt;p&gt;Five CVEs worth your attention.&lt;/p&gt;</summary></entry>
</feed>`;

console.log('feeds');

test('parses a YouTube channel feed', () => {
  const r = F.parseYouTubeFeed(YT);
  assert.equal(r.channelName, 'Example Sec Channel');
  assert.equal(r.videos.length, 2);
  const v = r.videos[0];
  assert.equal(v.id, 'abcdefghijk');
  assert.equal(v.title, 'Exploiting a heap overflow & getting a shell');
  assert.equal(v.views, 45678);
  assert.equal(v.channelId, 'UCa6eh7gCkpPo5XXUDfygQQA');
  assert.equal(v.published, '2026-10-30T15:00:06.000Z');
  assert.equal(v.isShort, false);
  assert.equal(r.videos[1].isShort, true);
  assert.equal(r.videos[1].title, '1337', 'numeric titles stay strings');
});

test('parses a Medium RSS feed', () => {
  const r = F.parseFeed(MEDIUM, 'https://medium.com/feed/@janehacker');
  assert.equal(r.title, 'Stories by Jane Hacker on Medium');
  const a = r.articles[0];
  assert.equal(a.title, 'How I found an SSRF in a cloud console');
  assert.equal(a.author, 'Jane Hacker');
  assert.equal(a.image, 'https://cdn-images-1.medium.com/max/1024/1*abc.png');
  assert.match(a.snippet, /^It started with a webhook field that accepted any URL…$/);
  assert.equal(a.published, '2026-10-31T12:01:02.000Z');
});

test('parses an Atom feed with relative links', () => {
  const r = F.parseFeed(ATOM, 'https://blog.example.org/atom.xml');
  const a = r.articles[0];
  assert.equal(a.url, 'https://blog.example.org/2026/11/patch-notes');
  assert.equal(a.title, 'Patch Tuesday notes');
  assert.equal(a.author, 'Sam');
  assert.equal(a.snippet, 'Five CVEs worth your attention.');
});

test('normalizes YouTube links', () => {
  const n = F.normalizeYouTubeInput;
  assert.equal(n('@LiveOverflow').pageUrl, 'https://www.youtube.com/@LiveOverflow');
  assert.equal(n('https://www.youtube.com/@ippsec/videos').pageUrl, 'https://www.youtube.com/@ippsec');
  assert.equal(n('youtube.com/channel/UCa6eh7gCkpPo5XXUDfygQQA/featured').channelId, 'UCa6eh7gCkpPo5XXUDfygQQA');
  assert.equal(n('https://youtu.be/abcdefghijk').isVideo, true);
  assert.equal(n('https://www.youtube.com/watch?v=abcdefghijk&t=3').pageUrl, 'https://www.youtube.com/watch?v=abcdefghijk');
  assert.equal(n('https://m.youtube.com/c/SomeName').pageUrl, 'https://www.youtube.com/c/SomeName');
  assert.throws(() => n('https://vimeo.com/123'));
});

test('extracts channel ID from a channel page', () => {
  const html = '<html><link rel="canonical" href="https://www.youtube.com/channel/UCa6eh7gCkpPo5XXUDfygQQA"><meta property="og:image" content="https://yt3.googleusercontent.com/x=s900"><meta property="og:title" content="Sec &amp; Co"></html>';
  const r = F.extractChannelInfo(html, false);
  assert.equal(r.channelId, 'UCa6eh7gCkpPo5XXUDfygQQA');
  assert.equal(r.name, 'Sec & Co');
  assert.equal(r.avatar, 'https://yt3.googleusercontent.com/x=s900');
});

test('maps known sites to feed URLs', () => {
  const k = (s) => F.knownFeedUrl(new URL(s));
  assert.equal(k('https://medium.com/@janehacker'), 'https://medium.com/feed/@janehacker');
  assert.equal(k('https://medium.com/tag/cybersecurity/latest'), 'https://medium.com/feed/tag/cybersecurity');
  assert.equal(k('https://medium.com/bugbountywriteup'), 'https://medium.com/feed/bugbountywriteup');
  assert.equal(k('https://jane.medium.com/'), 'https://jane.medium.com/feed');
  assert.equal(k('https://risky.substack.com/p/x'), 'https://risky.substack.com/feed');
  assert.equal(k('https://example.com/'), null);
});

test('discovers feed links in HTML', () => {
  const html = `<head><link rel="alternate" type="application/rss+xml" title="Feed" href="/feed/">
  <link rel="alternate" type="application/rss+xml" title="Comments" href="/comments/feed/">
  <link rel='alternate' type='application/atom+xml' href='https://x.org/atom.xml'></head>`;
  assert.deepEqual(F.discoverFeedLinks(html, 'https://x.org/blog'), ['https://x.org/feed/', 'https://x.org/atom.xml']);
});

test('detects feeds vs pages', () => {
  assert.equal(F.looksLikeFeed(MEDIUM, 'text/xml'), true);
  assert.equal(F.looksLikeFeed('<!DOCTYPE html><html>', 'text/html'), false);
});

console.log(`\n${passed} passed`);
