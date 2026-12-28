'use strict';
const assert = require('node:assert/strict');
const { _internal: P } = require('../src/pages');
let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  ', name); } catch (err) { console.error('  FAIL', name, '\n', err); process.exitCode = 1; }
}

// Shaped like complystrike.com/resources: nav links, card links with date, title, excerpt.
const LISTING = `<html><head><title>Resources — research papers · Comply Strike</title><meta property="og:site_name" content="Comply Strike"></head><body>
<nav><a href="/what-we-do">What we do</a><a href="/resources">Resources</a><a href="/contact">Contact</a></nav>
<ul>
<li><a href="/resources/artex-ai-assisted-penetration-testing"><span>AI Security</span><span>November 24, 2026</span><h3>ARTEX and the Future of AI-Assisted Penetration Testing</h3><p>AI-assisted security testing is changing how teams discover weaknesses.</p><span>Read article</span></a></li>
<li><a href="/resources/nginx2root-nginx-vulnerabilities-response-guide?utm_source=x"><span>Cyber Security</span><span>November 19, 2026</span><h3>NGINX2Root Explained: What It Means for NGINX Operators</h3><p>Five critical NGINX vulnerabilities.</p></a></li>
<li><a href="/resources/php2shell-php-rce-vulnerabilities-impact-mitigation"><span>October 22, 2026</span><h3>PHP2Shell Explained: Critical PHP RCE Vulnerabilities</h3><img src="/img/php.png"></a></li>
</ul>
<footer><a href="/resources/papers">Research papers</a><a href="/privacy">Privacy policy for our website</a></footer></body></html>`;

// Shaped like a rendered single-page app with "#/writeups/..." links.
const SPA = `<div id="root"><a href="#/">Home</a><section>
<a href="#/writeups/sso-account-takeover-otp-bypass"><h2>SSO Account Takeover via OTP Bypass</h2><time datetime="2026-09-14">Sep 14</time></a>
<a href="#/writeups/stepup-otp-path-bypass"><h2>Step-up OTP Path Bypass leads to ATO</h2></a>
<a href="#/writeups/Syndicate_Infrastructure_DNS_Reconnaissance"><h2>Syndicate Infrastructure DNS Reconnaissance</h2></a>
</section></div>`;

console.log('pages');

test('reads an article list from a page without a feed', () => {
  const r = P.pickListing(LISTING, 'https://www.complystrike.com/resources');
  assert.equal(r.listPath, '/resources');
  assert.deepEqual(r.items.map((i) => i.url), [
    'https://www.complystrike.com/resources/artex-ai-assisted-penetration-testing',
    'https://www.complystrike.com/resources/nginx2root-nginx-vulnerabilities-response-guide',
    'https://www.complystrike.com/resources/php2shell-php-rce-vulnerabilities-impact-mitigation',
  ]);
  assert.equal(r.items[0].title, 'ARTEX and the Future of AI-Assisted Penetration Testing');
  assert.equal(r.items[0].published.slice(0, 10), '2026-11-24');
  assert.match(r.items[0].snippet, /AI-assisted security testing/);
  assert.equal(r.items[2].image, 'https://www.complystrike.com/img/php.png');
});

test('reads "#/route" links of a single-page app', () => {
  const r = P.pickListing(SPA, 'https://0xamino.github.io/#/writeups');
  assert.equal(r.listPath, '/writeups');
  assert.equal(r.items.length, 3);
  assert.equal(r.items[0].url, 'https://0xamino.github.io/#/writeups/sso-account-takeover-otp-bypass');
  assert.equal(r.items[0].published.slice(0, 10), '2026-09-14');
  assert.equal(r.items[1].published, null);
  const stamped = P.stampUnknownDates(r.items.slice(1));
  assert.ok(stamped.every((i) => i.dateUnknown && i.published));
});

test('cleans links and finds parents', () => {
  assert.equal(P.cleanUrl('https://executiveoffense.beehiiv.com/p/spikestrip?jwt_token=').href, 'https://executiveoffense.beehiiv.com/p/spikestrip');
  assert.equal(P.parentUrl(new URL('https://www.complystrike.com/resources/php2shell')), 'https://www.complystrike.com/resources');
  assert.equal(P.parentUrl(new URL('https://0xamino.github.io/#/writeups/sso-x')), 'https://0xamino.github.io/#/writeups');
  assert.equal(P.canonical(new URL('https://a.com/x?y=1#top')), 'https://a.com/x');
});

test('makes titles from links when a page is blocked', () => {
  assert.equal(P.slugTitle(new URL('https://www.linkedin.com/pulse/uk-confirms-cyberattack-department-work-pensions-3erle/')), 'Uk confirms cyberattack department work pensions');
  assert.equal(P.slugTitle(new URL('https://www.linkedin.com/pulse/crowdstrike-zscaler-deal-can-unified-security-platforms-improve-i7ntf/')), 'Crowdstrike zscaler deal can unified security platforms improve');
});

test('detects pages that need JavaScript', () => {
  assert.equal(P.looksLikeAppShell('<html><body><div id="root"></div><script type="module" src="/assets/i.js"></script></body></html>'), true);
  assert.equal(P.looksLikeAppShell(LISTING), false);
});

console.log(`\n${passed} passed`);
