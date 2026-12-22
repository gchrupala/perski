/*
 * The recordings (audio/<key>.mp3, listed in data/audio.js): fetching,
 * keeping and playing them. A key is a phrase id, or q-<phrase id> for the
 * question of a phrase.
 *
 * A recording is fetched when first needed and then kept on the device, in
 * its own Cache Storage, under an address with its version, so a new take
 * replaces the old one. The page does this itself, not the service worker:
 * an <audio> element asks for parts of a file (Range), which Safari does not
 * accept from a stored whole.
 */
(function (root) {
  'use strict';

  const FILES = root.PERSKI_AUDIO.AUDIO;
  const CACHE = 'perski-audio'; // sw.js leaves the cache of this name alone
  const IN_MEMORY = 40;
  const SLOW = 0.7;
  // A moment of silence, played at a tap until a recording has played: Safari then lets the element
  // play without one.
  const SILENCE = 'data:audio/wav;base64,UklGRjQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YRAAAACAgICAgICAgICAgICAgICA';

  const el = new Audio();
  const kept = new Set(); // addresses kept on the device
  const loaded = new Map(); // address -> promise of a blob: address
  let turn = 0; // goes up with each play and stop, so an old one can tell
  let onEnd = null;
  let allowed = false; // the element has played, so the browser lets it

  const address = (key) => new URL(`audio/${key}.mp3?v=${FILES[key]}`, root.location.href).href;
  const store = async () => (root.caches ? root.caches.open(CACHE) : null);

  const ready = store()
    .then((c) => (c ? c.keys() : []))
    .then((list) => list.forEach((r) => kept.add(r.url)))
    .catch(() => {});

  async function blob(url) {
    const cache = await store().catch(() => null);
    const old = cache && (await cache.match(url));
    if (old) return old.blob();
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    if (cache) {
      try {
        await cache.delete(url, { ignoreSearch: true });
        await cache.put(url, res.clone());
        kept.add(url);
      } catch (e) {
        // no room left: played, not kept
      }
    }
    return res.blob();
  }

  function load(key) {
    const url = address(key);
    let p = loaded.get(url);
    if (!p) {
      p = blob(url).then((b) => URL.createObjectURL(b));
      loaded.set(url, p);
      p.catch(() => loaded.delete(url));
      if (loaded.size > IN_MEMORY) {
        const [first, old] = loaded.entries().next().value;
        loaded.delete(first);
        old.then((u) => URL.revokeObjectURL(u), () => {});
      }
    }
    return p;
  }

  // Plays a recording; resolves, once it plays, with the seconds it takes,
  // or null when something else was played or it was stopped meanwhile.
  // ended() is called when it has been heard to the end.
  async function play(key, { slow = false, ended = null } = {}) {
    stop();
    const mine = ++turn;
    const src = await load(key);
    if (mine !== turn) return null;
    const rate = slow ? SLOW : 1;
    el.src = src;
    el.defaultPlaybackRate = el.playbackRate = rate;
    onEnd = ended;
    try {
      await el.play();
    } catch (e) {
      if (mine !== turn) return null;
      throw e;
    }
    allowed = true;
    return mine === turn ? (el.duration || 0) / rate : null;
  }

  function stop() {
    turn += 1;
    onEnd = null;
    el.pause();
  }

  el.addEventListener('ended', () => {
    const f = onEnd;
    onEnd = null;
    if (f) f();
  });

  root.document.addEventListener('click', () => {
    if (allowed) return;
    el.src = SILENCE;
    el.play().catch(() => {});
  }, { capture: true });

  // Keeps every recording on the device. progress(done, all) after each;
  // resolves with the number that failed.
  async function keepAll(progress) {
    await ready;
    if (!root.caches) throw new Error('no Cache Storage');
    if (root.navigator.storage && root.navigator.storage.persist) root.navigator.storage.persist().catch(() => {});
    const urls = Object.keys(FILES).map(address);
    const todo = urls.filter((u) => !kept.has(u));
    let done = urls.length - todo.length;
    let failed = 0;
    const worker = async () => {
      while (todo.length) {
        const url = todo.pop();
        await blob(url).catch(() => {});
        if (kept.has(url)) done += 1;
        else failed += 1;
        // offline or full: the rest would fail too
        if (failed > 10) todo.length = 0;
        progress(done, urls.length);
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
    return urls.length - done;
  }

  root.SOUND = {
    ready,
    load,
    play,
    stop,
    keepAll,
    version: (key) => FILES[key],
    has: (key) => key in FILES,
    // Whether it can be played now, as far as one can tell.
    available: (key) => key in FILES && (root.navigator.onLine || kept.has(address(key))),
    count: () => ({ kept: Object.keys(FILES).filter((k) => kept.has(address(k))).length, all: Object.keys(FILES).length }),
  };
})(window);
