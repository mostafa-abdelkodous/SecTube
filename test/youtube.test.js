'use strict';
const assert = require('node:assert/strict');
const { _internal: Y } = require('../src/youtube');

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
const NOW = Date.parse('2026-11-03T12:00:00Z');
const runs = (t) => ({ runs: [{ text: t }] });

// Search results page, classic layout, with an ad, a Shorts shelf and a channel result.
const SEARCH = {
  contents: { twoColumnSearchResultsRenderer: { primaryContents: { sectionListRenderer: { contents: [
    { itemSectionRenderer: { contents: [
      { adSlotRenderer: { videoRenderer: { videoId: 'AD_________' } } },
      { channelRenderer: { channelId: 'UCa6eh7gCkpPo5XXUDfygQQA', title: { simpleText: 'Example Sec' }, subscriberCountText: { simpleText: '@examplesec' }, videoCountText: { simpleText: '1.2M subscribers' }, thumbnail: { thumbnails: [{ url: '//yt3.ggpht.com/a=s88' }, { url: '//yt3.ggpht.com/a=s176' }] } } },
      { videoRenderer: {
        videoId: 'abcdefghijk', title: runs('Heap exploitation explained'),
        ownerText: { runs: [{ text: 'Example Sec', navigationEndpoint: { browseEndpoint: { browseId: 'UCa6eh7gCkpPo5XXUDfygQQA' } } }] },
        publishedTimeText: { simpleText: '3 days ago' }, viewCountText: { simpleText: '58,123 views' }, lengthText: { simpleText: '12:34' },
        detailedMetadataSnippets: [{ snippetText: runs('glibc malloc internals') }],
        channelThumbnailSupportedRenderers: { channelThumbnailWithLinkRenderer: { thumbnail: { thumbnails: [{ url: 'https://yt3.ggpht.com/av=s68' }] } } },
      } },
      { reelShelfRenderer: { items: [{ videoRenderer: { videoId: 'SHORT______' } }] } },
      { videoRenderer: { videoId: 'upcoming___', title: runs('Soon'), upcomingEventData: { startTime: '1' } } },
    ] } },
    { continuationItemRenderer: { continuationEndpoint: { continuationCommand: { token: 'NEXT_SEARCH' } } } },
  ] } } } },
};

// Channel "Videos" tab, newer lockup layout.
const lockup = (id, title, views, ago, dur) => ({ richItemRenderer: { content: { lockupViewModel: {
  contentId: id, contentType: 'LOCKUP_CONTENT_TYPE_VIDEO',
  contentImage: { thumbnailViewModel: { overlays: [{ thumbnailOverlayBadgeViewModel: { thumbnailBadges: [{ thumbnailBadgeViewModel: { text: dur } }] } }] } },
  metadata: { lockupMetadataViewModel: { title: { content: title }, metadata: { contentMetadataViewModel: { metadataRows: [{ metadataParts: [{ text: { content: views } }, { text: { content: ago } }] }] } } } },
} } } });
const CHANNEL = { contents: { twoColumnBrowseResultsRenderer: { tabs: [{ tabRenderer: { content: { richGridRenderer: { contents: [
  lockup('vid0000000a', 'Newest', '1.2K views', '2 days ago', '10:01'),
  lockup('vid0000000b', 'Same week A', '58K views', '1 week ago', '1:02:03'),
  lockup('vid0000000c', 'Same week B', '3M views', '1 week ago', '4:05'),
  { continuationItemRenderer: { continuationEndpoint: { continuationCommand: { token: 'NEXT_PAGE' } } } },
] } } } }] } } };

console.log('youtube');

test('reads search results and skips ads, Shorts and upcoming videos', () => {
  const r = Y.collect(SEARCH);
  assert.deepEqual(r.videos.map((v) => v.id), ['abcdefghijk']);
  assert.equal(r.token, 'NEXT_SEARCH');
  assert.equal(r.channels.length, 1);
  assert.equal(r.channels[0].name, 'Example Sec');
  assert.equal(r.channels[0].avatar, 'https://yt3.ggpht.com/a=s176');
  const v = r.videos[0];
  assert.equal(v.title, 'Heap exploitation explained');
  assert.equal(v.channelId, 'UCa6eh7gCkpPo5XXUDfygQQA');
  assert.equal(v.views, 58123);
  assert.equal(v.duration, '12:34');
  assert.equal(v.description, 'glibc malloc internals');
});

test('reads the newer channel layout and keeps newest-first order', () => {
  const r = Y.collect(CHANNEL);
  assert.equal(r.token, 'NEXT_PAGE');
  const items = Y.toItems(r.videos, { channelId: 'UCa6eh7gCkpPo5XXUDfygQQA', channelName: 'Example Sec', now: NOW });
  assert.deepEqual(items.map((v) => v.title), ['Newest', 'Same week A', 'Same week B']);
  assert.deepEqual(items.map((v) => v.views), [1200, 58000, 3000000]);
  assert.deepEqual(items.map((v) => v.duration), ['10:01', '1:02:03', '4:05']);
  assert.equal(items[0].published, '2026-11-01T12:00:00.000Z');
  assert.ok(Date.parse(items[2].published) < Date.parse(items[1].published), 'equal "1 week ago" stays ordered');
  assert.ok(items.every((v) => v.channelName === 'Example Sec' && v.approxDate));
});

test('parses relative dates and counts', () => {
  assert.equal(Y.parseRelative('Streamed 5 hours ago', NOW), '2026-11-03T07:00:00.000Z');
  assert.equal(Y.parseRelative('1 year ago', NOW), new Date(NOW - 31536e6).toISOString());
  assert.equal(Y.parseRelative('Premieres soon', NOW), null);
  assert.equal(Y.parseCount('No views'), 0);
  assert.equal(Y.parseCount('2.5B views'), 2500000000);
});

test('extracts page data from HTML', () => {
  const html = '<script>var ytInitialData = {"a":{"b":"};</x>"}};</script><script>var x=1;</script>';
  assert.deepEqual(Y.readInitialData(html), { a: { b: '};</x>' } });
});

console.log(`\n${passed} passed`);

console.log('youtube (dates)');
test('finds "ago" text anywhere and never invents search dates', () => {
  // A search entry whose time sits in an accessibility label instead of publishedTimeText.
  const entry = { videoRenderer: { videoId: 'abcdefghijk', title: { runs: [{ text: 'T' }] }, viewCountText: { simpleText: '5,000 views' },
    title2: { accessibility: { accessibilityData: { label: 'T by Gryae 5,000 views 3 years ago 50 seconds' } } } } };
  const r = Y.collect({ contents: [entry, { videoRenderer: { videoId: 'nodate00000', title: { runs: [{ text: 'U' }] } } }] });
  assert.equal(r.videos[0].publishedText, '3 years ago');
  const items = Y.toItems(r.videos, { fromSearch: true, now: NOW });
  assert.equal(items[0].published.slice(0, 4), '2023');
  assert.equal(items[1].published, null, 'no date instead of a fake "just now"');
});
console.log(`\n${passed} passed`);
