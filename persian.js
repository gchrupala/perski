/*
 * Persian script and transcription.
 *
 * The transcription of the app is that of the Anki deck: the vowels
 * ā a e o i u (and ow, ey), the consonants b p t s j c h x d z r ž š q f k g
 * l m n v y (c is the sound of چ), and ' for ʿeyn and hamze inside or at the
 * end of a word, never at its start (ba'd, šoru', but asal). The ezafe and
 * "and" (o) are attached to their word (ketābe man, garmo narm).
 *
 * tokens() splits a phrase into the words that the cards match one to one;
 * a script word that is only و (and a transcription word va) belongs to the
 * word before it, so that گرم و نرم matches garmo narm.
 *
 * fold() turns a transcription typed in any usual way (sh, kh, gh, ch, č, aa,
 * apostrophes) into that system, so that answers can be compared. loose()
 * also drops what an answer may get wrong and still be nearly right: the
 * length of ā, doubled consonants, ow/o and ey/e.
 *
 * normalizeScript() does the same for Persian typed in script, and
 * looseScript() also drops the hamze and the madda (أ ؤ ئ ۀ آ written ا و ی
 * ه ا).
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
    const out = [];
    for (const t of text.trim().split(/\s+/)) {
      if (out.length && (t === 'و' || t.toLowerCase() === 'va')) out[out.length - 1] += ' ' + t;
      else out.push(t);
    }
    return out;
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
      .replace(/ch/g, 'c')
      .replace(/kh/g, 'x')
      .replace(/gh/g, 'q')
      .replace(/zh/g, 'ž')
      .replace(/č/g, 'c')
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
      .replace(/([bptsjchxdzržšqfkglmnvy])\1/g, '$1');
  }

  const HAMZE = { 'أ': 'ا', 'إ': 'ا', 'ٱ': 'ا', 'آ': 'ا', 'ؤ': 'و', 'ئ': 'ی', 'ۀ': 'ه' };

  function looseScript(text) {
    return normalizeScript(text)
      .replace(/[أإٱآؤئۀ]/g, (c) => HAMZE[c])
      .replace(/[ءٕٔ]/g, '');
  }

  const api = { ZWNJ, normalizeScript, looseScript, tokens, bareToken, fold, loose };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PERSIAN = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
