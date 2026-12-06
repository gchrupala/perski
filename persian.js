/*
 * Persian script and transcription.
 *
 * The transcription of the app writes the vowels ā a e o i u (and ow, ey),
 * the consonants b p t s j č h x d z r ž š q f k g l m n v y, and ʼ for
 * ʿeyn and hamze. The ezafe is attached to its word (ketābe man).
 *
 * fold() turns a transcription typed in any usual way (sh, kh, gh, ch, aa,
 * apostrophes) into that system, so that answers can be compared. loose()
 * also drops what an answer may get wrong and still be nearly right: the
 * length of ā, doubled consonants, ow/o and ey/e.
 *
 * misreadings() makes wrong readings of a transcription, from the mistakes
 * the script invites: letters that differ only in their dots, short vowels
 * (which the script does not write), and the readings of و and ی.
 *
 * Works in the browser (window.PERSIAN) and in Node (require('./persian.js')).
 */
(function (root) {
  'use strict';

  const ARABIC = { 'ي': 'ی', 'ى': 'ی', 'ك': 'ک', 'ة': 'ه' };
  const MARKS = /[ً-ْٰـ‎‏‪-‮⁦-⁩﻿]/g;
  const ZWNJ = '‌';

  // Persian text as it should be compared: Persian letters, no vowel marks,
  // and a half-space, a space or nothing between parts of a word all alike.
  function normalizeScript(text) {
    return text
      .replace(/[يىكة]/g, (c) => ARABIC[c])
      .replace(MARKS, '')
      .replace(/[‌\s]+/g, '')
      .replace(/[.،,؟?!؛;:«»"()…]/g, '');
  }

  function tokens(text) {
    return text.trim().split(/\s+/);
  }

  // The word of a token without the punctuation stuck to it.
  function bareToken(token) {
    return token.replace(/^[«"(]+|[.،,؟?!؛;:»")…]+$/g, '');
  }

  function fold(text) {
    return text
      .normalize('NFC')
      .toLowerCase()
      .replace(/[́̀]/g, '')
      .replace(/[áà]/g, 'a')
      .replace(/[éè]/g, 'e')
      .replace(/[íì]/g, 'i')
      .replace(/[úù]/g, 'u')
      .replace(/[óò]/g, 'o')
      .replace(/[âä]/g, 'ā')
      .replace(/sh/g, 'š')
      .replace(/ch/g, 'č')
      .replace(/kh/g, 'x')
      .replace(/gh/g, 'q')
      .replace(/zh/g, 'ž')
      .replace(/c/g, 'č')
      .replace(/aa/g, 'ā')
      .replace(/[ʼʻʿ'’‘`´]/g, '')
      .replace(/-/g, '')
      .replace(/[.,?!؟،;:"«»()…]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function loose(text) {
    return fold(text)
      .replace(/ā/g, 'a')
      .replace(/ow/g, 'o')
      .replace(/ey/g, 'e')
      .replace(/([bptsjčhxdzržšqfkglmnvy])\1/g, '$1');
  }

  // ---------- misreadings ----------

  // Letters that differ only in their dots: for a sound, the letter that
  // writes it and the sounds of the letters that look like it. A swap is made
  // only when the Persian word has that letter (s is س, not ص).
  const DOTS = {
    b: ['ب', ['p', 't', 'n']],
    p: ['پ', ['b', 't']],
    t: ['ت', ['b', 'p', 'n']],
    n: ['ن', ['t', 'b']],
    j: ['ج', ['č', 'x', 'h']],
    č: ['چ', ['j', 'x']],
    x: ['خ', ['j', 'h']],
    h: ['ح', ['x', 'j']],
    d: ['د', ['z']],
    r: ['ر', ['z']],
    z: ['زذ', ['r', 'ž', 'd']],
    ž: ['ژ', ['z', 'r']],
    s: ['س', ['š']],
    š: ['ش', ['s']],
    f: ['ف', ['q']],
    q: ['ق', ['f']],
    k: ['ک', ['g']],
    g: ['گ', ['k']],
  };
  const SHORT = ['a', 'e', 'o'];

  // All the ways to misread one token by one mistake. With the Persian of
  // the token, swaps of letters it does not have are left out.
  function tokenMistakes(token, script) {
    const out = new Set();
    const chars = [...token];
    const lower = chars.map((c) => c.toLowerCase());
    const put = (i, s, len = 1) => {
      let rep = s;
      if (chars[i] !== lower[i]) rep = s.charAt(0).toUpperCase() + s.slice(1);
      out.add(chars.slice(0, i).join('') + rep + chars.slice(i + len).join(''));
    };
    for (let i = 0; i < lower.length; i++) {
      const c = lower[i];
      const next = lower[i + 1];
      if (SHORT.includes(c)) {
        // a short vowel; not the o of ow or the e of ey
        if ((c === 'o' && next === 'w') || (c === 'e' && next === 'y')) continue;
        for (const v of SHORT) if (v !== c) put(i, v);
      } else if (c === 'u') {
        put(i, 'o');
        put(i, 'ow');
      } else if (c === 'i') {
        put(i, 'e');
        put(i, 'ey');
      } else if (DOTS[c] && i > 0) {
        // The first letter is left alone: a word misread there looks made up.
        const [letters, others] = DOTS[c];
        if (script && ![...letters].some((l) => script.includes(l))) continue;
        for (const d of others) {
          // z is ز (like ر and ژ) or ذ (like د)
          if (c === 'z' && (d === 'd' ? !script || !script.includes('ذ') : script && !script.includes('ز'))) continue;
          put(i, d);
        }
      }
    }
    out.delete(token);
    return [...out];
  }

  // Up to n different wrong readings of a whole transcription, each with one
  // token misread. Longer tokens are picked more often; the punctuation and
  // capital letter of the token are kept. script: the Persian, token by token
  // the same as the transcription.
  function misreadings(text, n = 3, rng = Math.random, script = null) {
    const toks = text.split(' ');
    const faToks = script ? script.split(' ') : [];
    const options = [];
    toks.forEach((t, i) => {
      const m = /^([^a-zA-ZāĀšŠžŽčČʼ]*)(.*?)([^a-zA-ZāĀšŠžŽčČʼ]*)$/.exec(t);
      for (const w of tokenMistakes(m[2], faToks[i])) options.push({ i, text: m[1] + w + m[3], weight: m[2].length });
    });
    const picked = [];
    const seen = new Set([fold(text)]);
    const usedTokens = new Map();
    while (picked.length < n && options.length) {
      // Prefer a token not misread yet, so the wrong answers differ in where
      // they are wrong and the learner has to read the whole line.
      const fresh = options.filter((o) => !usedTokens.has(o.i));
      const pool = fresh.length ? fresh : options;
      const total = pool.reduce((s, o) => s + o.weight, 0);
      let r = rng() * total;
      let k = 0;
      while (k < pool.length - 1 && (r -= pool[k].weight) > 0) k++;
      const o = pool[k];
      options.splice(options.indexOf(o), 1);
      const line = toks.slice();
      line[o.i] = o.text;
      const joined = line.join(' ');
      if (seen.has(fold(joined))) continue;
      seen.add(fold(joined));
      usedTokens.set(o.i, true);
      picked.push(joined);
    }
    return picked;
  }

  const api = { ZWNJ, normalizeScript, tokens, bareToken, fold, loose, tokenMistakes, misreadings };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PERSIAN = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
