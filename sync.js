/*
 * Sync of the progress with a JSON file in a private GitHub repository,
 * through the GitHub REST API and a fine-grained personal access token. Each
 * push is a commit, so the repository keeps the history of the progress.
 * The calls to GitHub follow Przepisy and Doczytania
 * (https://github.com/gchrupala/przepisy, js/sync.js).
 *
 * One repository can hold the data of several people and apps: each person
 * has a folder, and each app a file in it, such as
 * grzegorz-chrupała/perski.json next to przepisy.json. parsePerson turns a
 * name into the name of the folder, the same way in all the apps.
 *
 * A sync pulls the file, merges it with the progress of this device, keeps
 * the result here and pushes it when it differs from the file, so the
 * answers of several devices add up (mergeProgress).
 *
 * Works in the browser (window.SYNC) and in Node (require('./sync.js')).
 */
(function (root) {
  'use strict';

  const API = 'https://api.github.com';
  const FILE = 'perski.json';
  const DEFAULT_REPO = 'gchrupala/app-data';
  // Undone answers are remembered this long (ms), so that a copy of them on
  // another device does not come back.
  const UNDONE_KEEP = 90 * 86400000;

  // kind: 'auth' (bad or expired token), 'forbidden' (no write access),
  // 'notFound' (no such repository or no access to it), 'public' (the
  // repository is public), 'conflict' (the file changed meanwhile),
  // 'network' (offline or unreachable), 'badFile' (the file is not progress
  // of Perski), 'bad' (anything else).
  class SyncError extends Error {
    constructor(kind, status = 0) {
      super(kind);
      this.kind = kind;
      this.status = status;
    }
  }

  const KIND_BY_STATUS = { 401: 'auth', 403: 'forbidden', 404: 'notFound', 409: 'conflict', 422: 'conflict' };

  // "https://github.com/owner/name(.git)" or "owner/name" -> "owner/name", or
  // null when it is neither.
  function parseRepo(input) {
    const s = String(input == null ? '' : input)
      .trim()
      .replace(/^https?:\/\/github\.com\//i, '')
      .replace(/\/+$/, '')
      .replace(/\.git$/i, '');
    return /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/.test(s) ? s : null;
  }

  // A person's name -> the name of their folder: lower case, letters and
  // digits of any script, anything else as a single hyphen; null when
  // nothing is left. The same in every app that shares the repository.
  function parsePerson(input) {
    const s = String(input == null ? '' : input)
      .normalize('NFC')
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
      .replace(/^-+/, '')
      .slice(0, 40)
      .replace(/-+$/, '');
    return s || null;
  }

  // The progress file of a person (a name from parsePerson).
  const pathFor = (person) => person + '/' + FILE;

  // A path in the repository, for an address: each part encoded.
  const encodePath = (path) => path.split('/').map(encodeURIComponent).join('/');

  // UTF-8 text <-> base64, which the contents API uses.
  function toBase64(text) {
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(binary);
  }

  function fromBase64(b64) {
    const binary = atob(String(b64).replace(/\s/g, ''));
    return new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
  }

  function gitHubRemote({ repo, token, path, fetch: fetchFn = (...a) => root.fetch(...a) }) {
    const headers = {
      Authorization: 'Bearer ' + token,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    };
    const fileUrl = API + '/repos/' + repo + '/contents/' + encodePath(path);

    // no-store: a cached GET would return an old sha right after a push.
    async function call(url, options = {}) {
      try {
        return await fetchFn(url, { cache: 'no-store', ...options, headers: { ...headers, ...options.headers } });
      } catch (e) {
        throw new SyncError('network');
      }
    }
    const fail = (res) => {
      throw new SyncError(KIND_BY_STATUS[res.status] || 'bad', res.status);
    };

    return {
      // The repository must exist, be reachable with the token and be private.
      async checkRepo() {
        const res = await call(API + '/repos/' + repo);
        if (!res.ok) fail(res);
        const info = await res.json();
        if (!info.private) throw new SyncError('public');
      },

      // { text, sha } of the file, or null when there is none yet.
      async pull() {
        const res = await call(fileUrl);
        if (res.status === 404) return null;
        if (!res.ok) fail(res);
        const meta = await res.json();
        let text = meta.content ? fromBase64(meta.content) : null;
        if (text === null) {
          // Files over 1 MB come without content; fetch them raw.
          const raw = await call(fileUrl, { headers: { Accept: 'application/vnd.github.raw+json' } });
          if (!raw.ok) fail(raw);
          text = await raw.text();
        }
        return { text, sha: meta.sha };
      },

      // Writes the file; sha is the version it replaces (none for a new file).
      async push(text, sha, message) {
        const body = { message, content: toBase64(text) };
        if (sha) body.sha = sha;
        const res = await call(fileUrl, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        if (!res.ok) fail(res);
        const written = await res.json();
        return (written && written.content && written.content.sha) || null;
      },
    };
  }

  // ---------- merging ----------
  //
  // The progress (S in index.html) has:
  //   cards: { id: card }, card.last the time of its last answer;
  //   log: rows [number, time, rating, state, ms, card id, answer];
  //   variants: { card id: [answers that count] };
  //   flags: { recording: [version, time, on] }, recordings marked as bad;
  //   notes: { phrase: [time, text, on, kind, print] }, errors reported
  //     (browse.js);
  //   wishes: { id: [time, word, note, on] }, words asked for, and
  //   first: { phrase: [time, on] }, phrases to come first (browse.js);
  //   settings, with settingsAt, when they were last changed;
  //   day: today's counts of new cards;
  //   undone: ["<card id>@<time>"], answers taken back with "Cofnij";
  //   place: the last check of the level ({ at, r }, level.js);
  //   gen, genAt: set when the progress is erased or replaced from a file,
  //     so that the old progress of other devices does not come back.
  // offset (the clock moved for testing) belongs to the device.

  const rowKey = (r) => r[5] + '@' + r[1];
  const cardKey = (c) => c.id + '@' + c.last;
  const lastOf = (c) => (c && c.last) || 0;

  // Merges the progress of this device (here) with that of the file
  // (there). With the same gen, everything of both is kept: for each card the
  // one answered last, and every answer of the log. With different gens, the
  // progress erased or replaced last wins, and of the other only what was
  // answered after that. An undone answer is dropped from the log, and a card
  // whose last answer was undone gives way to the other copy, or goes.
  function mergeProgress(here, there) {
    const sameGen = (here.gen || null) === (there.gen || null);
    const hereWins = sameGen || (here.genAt || 0) >= (there.genAt || 0);
    const win = hereWins ? here : there;
    const lose = hereWins ? there : here;
    const cutoff = sameGen ? -Infinity : win.genAt || 0;
    const after = (time) => time > cutoff;

    const latest = Math.max(0, ...[here, there].map((s) => (s.log && s.log.length ? s.log[s.log.length - 1][1] : 0)));
    const undone = [...new Set([].concat(here.undone || [], there.undone || []))]
      .filter((k) => Number(k.slice(k.lastIndexOf('@') + 1)) > latest - UNDONE_KEEP);
    const gone = new Set(undone);

    const seen = new Set();
    const log = [];
    for (const [s, all] of [[win, true], [lose, false]]) {
      for (const r of s.log || []) {
        const k = rowKey(r);
        if ((all || after(r[1])) && !gone.has(k) && !seen.has(k)) {
          seen.add(k);
          log.push(r);
        }
      }
    }
    log.sort((a, b) => a[1] - b[1]);

    const cards = {};
    const ids = new Set(Object.keys(win.cards || {}).concat(Object.keys(lose.cards || {})));
    for (const id of ids) {
      const options = [win.cards && win.cards[id], lose.cards && lose.cards[id]]
        .filter((c, i) => c && (i === 0 || after(lastOf(c))) && !(c.last && gone.has(cardKey(c))));
      if (!options.length) continue;
      cards[id] = options.reduce((best, c) => (lastOf(c) > lastOf(best) ? c : best));
    }

    const variants = {};
    for (const s of sameGen ? [win, lose] : [win]) {
      for (const [id, list] of Object.entries(s.variants || {})) {
        variants[id] = [...new Set((variants[id] || []).concat(list))];
      }
    }

    // The mark of a recording changed last wins.
    const flags = { ...(lose.flags || {}) };
    for (const [key, f] of Object.entries(win.flags || {})) if (!flags[key] || f[1] >= flags[key][1]) flags[key] = f;

    // The report of a phrase changed last wins. Reports are about the phrases,
    // not the progress, so they stay when that is erased.
    // The same for the words asked for and the phrases to come first.
    const latestOf = (name) => {
      const all = { ...(lose[name] || {}) };
      for (const [id, x] of Object.entries(win[name] || {})) if (!all[id] || x[0] >= all[id][0]) all[id] = x;
      return all;
    };

    // The last check of the level; one from before the progress was erased is
    // dropped with it.
    const places = [win.place, lose.place].filter((p, i) => p && (i === 0 || after(p.at)));
    const place = places.reduce((best, p) => (!best || p.at > best.at ? p : best), null);

    const newerSettings = (there.settingsAt || 0) > (here.settingsAt || 0) ? there : here;
    const a = here.day || {};
    const b = there.day || {};
    let day;
    if (a.index === b.index) {
      day = { ...a };
      for (const k of Object.keys(b)) if (typeof b[k] === 'number') day[k] = Math.max(a[k] || 0, b[k]);
    } else {
      day = { ...((a.index || -1) > (b.index || -1) ? a : b) };
    }

    const merged = {
      ...there,
      ...here,
      cards,
      log,
      variants,
      flags,
      notes: latestOf('notes'),
      wishes: latestOf('wishes'),
      first: latestOf('first'),
      place,
      settings: { ...newerSettings.settings },
      settingsAt: newerSettings.settingsAt || 0,
      day,
      undone,
      offset: here.offset || 0,
    };
    if (win.gen) {
      merged.gen = win.gen;
      merged.genAt = win.genAt;
    } else {
      delete merged.gen;
      delete merged.genAt;
    }
    return merged;
  }

  // ---------- the file ----------

  // JSON with the keys of objects sorted, so that the same progress is
  // always written the same way, whatever the order it was built in.
  function stable(v) {
    if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
    if (v && typeof v === 'object') {
      return '{' + Object.keys(v).sort().filter((k) => v[k] !== undefined)
        .map((k) => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
    }
    return JSON.stringify(v === undefined ? null : v);
  }

  // The progress as written to the file: like "Zapisz postępy do pliku", so
  // the file can also be loaded by hand. One card and one answer a line, for
  // readable changes in the history of the repository. offset stays here.
  function fileText(progress, saved) {
    const data = { ...progress };
    delete data.offset;
    const lines = [];
    for (const k of Object.keys(data).sort()) {
      const v = data[k];
      if (v === undefined) continue;
      if (k === 'cards') {
        const cs = Object.keys(v).sort().map((id) => '   ' + JSON.stringify(id) + ': ' + stable(v[id]));
        lines.push('  "cards": {' + (cs.length ? '\n' + cs.join(',\n') + '\n  }' : '}'));
      } else if (k === 'log') {
        const rs = v.map((r) => '   ' + stable(r));
        lines.push('  "log": [' + (rs.length ? '\n' + rs.join(',\n') + '\n  ]' : ']'));
      } else {
        lines.push('  ' + JSON.stringify(k) + ': ' + stable(v));
      }
    }
    return '{"perski": 1, "saved": ' + saved + ', "data": {\n' + lines.join(',\n') + '\n}}\n';
  }

  // The progress in a file, or null if it is not a progress file of Perski.
  function readFile(text) {
    try {
      const file = JSON.parse(text);
      return file && file.perski === 1 && file.data && typeof file.data === 'object' && file.data.source !== 'anki'
        ? file.data : null;
    } catch (e) {
      return null;
    }
  }

  // Compares two progresses as they would be written.
  const same = (a, b) => fileText(a, 0) === fileText(b, 0);

  // One sync: pull the file, merge it with the progress here, keep the result
  // here (apply) and push it when it differs from the file. If the file
  // changed between pull and push, start again (up to three times).
  async function syncOnce({ remote, getLocal, apply, now = Date.now() }) {
    for (let attempt = 1; ; attempt++) {
      const pulled = await remote.pull();
      const there = pulled ? readFile(pulled.text) : null;
      if (pulled && !there) throw new SyncError('badFile');
      const local = getLocal();
      const merged = there ? mergeProgress(local, there) : local;
      if (!same(merged, local)) apply(merged);
      if (there && same(merged, there)) return { pushed: false };
      try {
        await remote.push(fileText(merged, now), pulled && pulled.sha, 'Perski: ' + new Date(now).toISOString());
        return { pushed: true };
      } catch (e) {
        if (e.kind !== 'conflict' || attempt >= 3) throw e;
      }
    }
  }

  const api = {
    FILE, DEFAULT_REPO, SyncError, parseRepo, parsePerson, pathFor, toBase64, fromBase64,
    gitHubRemote, mergeProgress, fileText, readFile, syncOnce,
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SYNC = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
