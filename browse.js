/*
 * Finding phrases, and the errors reported in them.
 *
 * find(phrases, query) gives the phrases that have the query in their
 * Persian, transcription or Polish (or in those of their question). Case,
 * Polish and Persian marks, half-spaces and the way a transcription is typed
 * (sh for š, a for ā) do not count.
 *
 * A report is notes[phrase id] = [time, text, on, kind, print]: when it was
 * written, the note, whether it stands (false: taken back), the kind of the
 * card it was reported from ('' from the list) and the print of the phrase as
 * it was then, so that a phrase changed since can be told. A report that is
 * dealt with (data/fixed.js) no longer stands.
 *
 * A word asked for is wishes[id] = [time, word, note, on]; phrases to come
 * before the others are first[phrase id] = [time, on].
 *
 * Works in the browser (window.BROWSE) and in Node (require('./browse.js')).
 */
(function (root) {
  'use strict';

  const P = typeof module === 'object' && module.exports ? require('./persian.js') : root.PERSIAN;

  const { FIXED, ADDED } = typeof module === 'object' && module.exports ? require('./data/fixed.js') : root.PERSKI_FIXED;

  const plain = (s) => s.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,?!;:"„”«»()…]/g, ' ').replace(/\s+/g, ' ').trim();
  const script = (s) => P.looseScript(s);

  const indexed = new Map(); // phrase -> its texts as they are compared
  function texts(p) {
    let t = indexed.get(p);
    if (!t) {
      const all = [p].concat(p.question || []);
      t = { fa: all.map((x) => script(x.fa)), tr: all.map((x) => P.loose(x.tr)), pl: all.map((x) => plain(x.pl)) };
      indexed.set(p, t);
    }
    return t;
  }

  function find(phrases, query) {
    if (/[\u0600-\u06ff]/.test(query)) {
      const q = script(query);
      return q ? phrases.filter((p) => texts(p).fa.some((x) => x.includes(q))) : phrases;
    }
    const tr = P.loose(query);
    const pl = plain(query);
    if (!tr && !pl) return phrases;
    return phrases.filter((p) => (tr && texts(p).tr.some((x) => x.includes(tr))) || (pl && texts(p).pl.some((x) => x.includes(pl))));
  }

  // A short print of all that a phrase holds (FNV-1a).
  function print(p) {
    let h = 0x811c9dc5;
    for (const c of JSON.stringify(p)) h = Math.imul(h ^ c.codePointAt(0), 0x01000193) >>> 0;
    return h.toString(36);
  }

  const stands = (id, note, fixed = FIXED) => !!note && note[2] && !(note[0] <= fixed[id]);

  // The reports that stand, newest first: [{ phrase, at, text, kind, changed }].
  // Those of phrases no longer in the app are left out.
  function reports(notes, byId, fixed = FIXED) {
    return Object.entries(notes || {})
      .filter(([id, n]) => stands(id, n, fixed) && byId.has(id))
      .map(([id, [at, text, , kind, was]]) => ({ phrase: byId.get(id), at, text, kind, changed: was !== print(byId.get(id)) }))
      .sort((a, b) => b.at - a.at);
  }

  // The words asked for that are not in the app yet, newest first.
  function wanted(wishes, added = ADDED) {
    return Object.entries(wishes || {})
      .filter(([id, w]) => w[3] && !Object.hasOwn(added, id))
      .map(([id, [at, word, note]]) => ({ id, at, word, note }))
      .sort((a, b) => b.at - a.at);
  }

  // The phrases that come before the others, in this order: those picked and
  // those added on request, oldest first.
  function firstOnes(first, wishes, added = ADDED) {
    const at = new Map();
    for (const [id, w] of Object.entries(wishes || {})) if (w[3]) for (const p of added[id] || []) at.set(p, w[0]);
    for (const [id, [time, on]] of Object.entries(first || {})) if (on) at.set(id, time);
    return [...at].sort((a, b) => a[1] - b[1]).map(([id]) => id);
  }

  const api = { wanted, firstOnes, find, print, stands, reports };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BROWSE = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
