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
 * spoken() makes Persian heard by speech recognition and the Persian of a
 * phrase alike where the recognizer writes what was said otherwise: numbers
 * in digits (۱۰ for ده), the object marker apart and formal (ماشین را for
 * ماشینو), and the colloquial forms of some numbers and of یک.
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

  // ---------- spoken ----------

  const ONES = ['', 'یک', 'دو', 'سه', 'چهار', 'پنج', 'شش', 'هفت', 'هشت', 'نه'];
  const TEENS = ['ده', 'یازده', 'دوازده', 'سیزده', 'چهارده', 'پانزده', 'شانزده', 'هفده', 'هجده', 'نوزده'];
  const TENS = ['', '', 'بیست', 'سی', 'چهل', 'پنجاه', 'شصت', 'هفتاد', 'هشتاد', 'نود'];
  const HUNDREDS = ['', 'صد', 'دویست', 'سیصد', 'چهارصد', 'پانصد', 'ششصد', 'هفتصد', 'هشتصد', 'نهصد'];

  // A number in words, as written: 24 بیست و چهار, 1400 هزار و چهارصد.
  function numberWords(n) {
    if (n === 0) return 'صفر';
    if (n >= 1e6) return String(n);
    const parts = [];
    if (n >= 1000) {
      const k = Math.floor(n / 1000);
      parts.push((k > 1 ? numberWords(k) + ' ' : '') + 'هزار');
      n %= 1000;
    }
    if (n >= 100) {
      parts.push(HUNDREDS[Math.floor(n / 100)]);
      n %= 100;
    }
    if (n >= 20) {
      parts.push(TENS[Math.floor(n / 10)]);
      n %= 10;
    } else if (n >= 10) {
      parts.push(TEENS[n - 10]);
      n = 0;
    }
    if (n) parts.push(ONES[n]);
    return parts.join(' و ');
  }

  // Words said in two ways, as one: colloquial numbers, یه and یک, را and رو.
  const SAME = { 'یه': 'یک', 'چار': 'چهار', 'شیش': 'شش', 'پونزده': 'پانزده', 'شونزده': 'شانزده', 'هیفده': 'هفده', 'هیجده': 'هجده', 'را': 'رو' };

  function spoken(text) {
    const words = text
      .replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 0x6f0)
      .replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660)
      .replace(/\d+/g, (d) => ' ' + numberWords(Number(d)) + ' ')
      .replace(/[.،,؟?!؛;:«»"()…]/g, ' ')
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => SAME[w] || w);
    // The object marker, apart (رو, را) or joined (-o after a consonant,
    // ‌رو after a vowel), written one way: joined.
    const out = [];
    for (const w of words) {
      const prev = out[out.length - 1];
      if (w === 'رو' && prev && !/[اوهی]$/.test(prev)) out[out.length - 1] = prev + 'و';
      else if (w === 'رو' && prev) out[out.length - 1] = prev + ZWNJ + 'رو';
      else out.push(w);
    }
    return out.join(' ');
  }

  const api = { ZWNJ, normalizeScript, looseScript, tokens, bareToken, fold, loose, numberWords, spoken };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PERSIAN = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
