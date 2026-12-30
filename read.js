/*
 * The texts to read ("Czytanki"): a file of its own, loaded in the app and
 * kept on the device and in the private repository of the sync
 * (<person>/perski-czytanki.json). This repository and its page are public,
 * and the texts may be private, so none is here.
 *
 * The file: { czytanki: 1, texts: [{ id, title, date, paras }] }; a paragraph
 * is a list of sentences { fa, tr, notes }, and a note [part, transcription,
 * explanation], the part as it is in the sentence; " … " in it stands for
 * words between that are not explained.
 *
 * Works in the browser (window.READ) and in Node (require('./read.js')).
 */
(function (root) {
  'use strict';

  const FILE = 'perski-czytanki.json';
  const str = (x) => typeof x === 'string' && x.trim() !== '';

  // The texts in a file, or null if it is not a file of texts.
  function readFile(text) {
    let file;
    try {
      file = JSON.parse(text);
    } catch (e) {
      return null;
    }
    if (!file || file.czytanki !== 1 || !Array.isArray(file.texts)) return null;
    const fine = file.texts.every((t) => t && str(t.id) && str(t.title) && Array.isArray(t.paras) &&
      t.paras.every((p) => Array.isArray(p) && p.every((s) => s && str(s.fa) && str(s.tr) &&
        (s.notes || []).every((n) => Array.isArray(n) && n.length === 3 && n.every(str)))));
    return fine ? file.texts : null;
  }

  // One text a line, for readable changes in the history of the repository.
  const fileText = (texts) => '{"czytanki": 1, "texts": [\n' + texts.map((t) => JSON.stringify(t)).join(',\n') + '\n]}\n';

  // The texts of both, in the order they came; of a text in both, that of `now`.
  function merge(before, now) {
    const own = new Map(now.map((t) => [t.id, t]));
    const old = new Set(before.map((t) => t.id));
    return before.map((t) => own.get(t.id) || t).concat(now.filter((t) => !old.has(t.id)));
  }

  // A sentence cut where its notes are: [{ text, note }], note the number of
  // the note or null. A part that is not found, or is inside another, is left
  // unmarked.
  function pieces(sentence) {
    const marks = [];
    (sentence.notes || []).forEach(([part], note) => {
      let from = 0;
      for (const p of part.split(' … ')) {
        const at = sentence.fa.indexOf(p, from);
        if (at < 0) return;
        marks.push({ at, end: at + p.length, note });
        from = at + p.length;
      }
    });
    marks.sort((a, b) => a.at - b.at || a.note - b.note);
    const out = [];
    let end = 0;
    for (const m of marks) {
      if (m.at < end) continue;
      if (m.at > end) out.push({ text: sentence.fa.slice(end, m.at), note: null });
      out.push({ text: sentence.fa.slice(m.at, m.end), note: m.note });
      end = m.end;
    }
    if (end < sentence.fa.length) out.push({ text: sentence.fa.slice(end), note: null });
    return out;
  }

  // One sync: the texts loaded here and not sent yet (unsent: their ids) are
  // added to those of the file; the rest is as in the file. Gives the texts.
  async function syncOnce({ remote, texts, unsent, now = Date.now() }) {
    const pulled = await remote.pull();
    const there = pulled ? readFile(pulled.text) : [];
    if (!there) throw Object.assign(new Error('badFile'), { kind: 'badFile' });
    const mine = texts.filter((t) => unsent.includes(t.id));
    if (!mine.length) return there;
    const all = merge(there, mine);
    if (fileText(all) !== fileText(there)) {
      await remote.checkRepo(); // never into a public one
      await remote.push(fileText(all), pulled && pulled.sha, 'Perski, czytanki: ' + new Date(now).toISOString());
    }
    return all;
  }

  const api = { FILE, readFile, fileText, merge, pieces, syncOnce };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.READ = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
