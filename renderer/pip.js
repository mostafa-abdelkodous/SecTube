'use strict';
/* global pip */
const q = new URLSearchParams(location.search);
const id = q.get('v');
const start = Math.max(0, Number(q.get('t')) || 0);
document.title = q.get('title') || 'SecTube';
document.getElementById('title').textContent = q.get('title') || '';

const frame = document.createElement('iframe');
frame.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0&modestbranding=1&playsinline=1&enablejsapi=1&start=${Math.floor(start)}`;
frame.allow = 'autoplay; encrypted-media; picture-in-picture';
frame.referrerPolicy = 'strict-origin-when-cross-origin';
document.body.prepend(frame);

// The YouTube player reports its position once we ask it to.
let current = start;
window.addEventListener('message', (e) => {
  if (!/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(e.origin)) return;
  try {
    const d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
    if (d && d.info && typeof d.info.currentTime === 'number') current = d.info.currentTime;
  } catch {
    /* not a player message */
  }
});
frame.addEventListener('load', () => {
  const listen = () => frame.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*');
  listen();
  setTimeout(listen, 1500);
});

document.getElementById('expand').addEventListener('click', () => pip.expand(current));
document.getElementById('close').addEventListener('click', () => pip.close());
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') pip.close();
});
setTimeout(() => document.getElementById('bar').classList.remove('show'), 3000);
