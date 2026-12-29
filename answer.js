/*
 * Whether a typed answer is right.
 *
 * check(typed, accepted) compares a transcription typed by the learner with
 * the right one and any other answers that count (accepted[0] is the right
 * answer of the phrase, the others are answers the learner counted as right
 * before with "Moja odpowiedź była dobra"). Case, punctuation, hyphens,
 * apostrophes and the way a letter is typed (sh for š, kh for x, gh for q,
 * ch or č for c, aa for ā) do not count. Returns
 *   'right'   the same after folding (PERSIAN.fold),
 *   'nearly'  different only in the length of ā, a doubled consonant, ow/o
 *             or ey/e (PERSIAN.loose): rated Hard,
 *   'wrong'   otherwise.
 *
 * checkSpoken: said from the Polish, so also right in other forms (said.js).
 * checkSaid and checkGapSaid do the same for Persian said
 * aloud, as speech recognition wrote it (see "said aloud" below).
 *
 * Works in the browser (window.ANSWER) and in Node (require('./answer.js')).
 */
(function (root) {
  'use strict';

  const P = typeof module === 'object' && module.exports ? require('./persian.js') : root.PERSIAN;
  const SAID = typeof module === 'object' && module.exports ? require('./said.js') : root.SAID;

  // Spaces do not count (nušejān for nuše jān).
  const joined = (s) => s.replace(/\s+/g, '');

  function check(typed, accepted) {
    const t = joined(P.fold(typed));
    if (!t) return 'wrong';
    if (accepted.some((a) => joined(P.fold(a)) === t)) return 'right';
    const l = joined(P.loose(typed));
    if (accepted.some((a) => joined(P.loose(a)) === l)) return 'nearly';
    return 'wrong';
  }

  /*
   * The same for an answer typed in Persian script (accepted: the Persian of
   * the phrase and the answers counted as right before). Spaces, half-spaces,
   * punctuation, vowel marks and Arabic forms of letters (ي ك) do not count.
   *   'right'   the same after PERSIAN.normalizeScript,
   *   'nearly'  different only in the hamze or the madda (اسان for آسان,
   *             مسئله written مسیله): rated Hard,
   *   'wrong'   otherwise.
   */
  function checkScript(typed, accepted) {
    const t = P.normalizeScript(typed);
    if (!t) return 'wrong';
    if (accepted.some((a) => P.normalizeScript(a) === t)) return 'right';
    const l = P.looseScript(typed);
    if (accepted.some((a) => P.looseScript(a) === l)) return 'nearly';
    return 'wrong';
  }

  // Whether text typed so far may still become the answer: used to type the
  // right answer after a wrong one.
  function startsRight(typed, answer) {
    return P.fold(answer).startsWith(P.fold(typed));
  }

  // ---------- said aloud ----------

  // What speech recognition heard, compared as script typed is, after
  // PERSIAN.spoken (numbers in digits as words, the object marker joined).
  const said = (s) => P.normalizeScript(P.spoken(s));
  const saidLoose = (s) => P.looseScript(P.spoken(s));
  const saidWords = (s) => P.spoken(s).split(/\s+/).filter(Boolean);

  // Whether a word was said: as a word if it is short (two letters are in
  // many words), anywhere if longer (the recognizer may join or split at
  // half-spaces, or add an ending: سفیده for سفید).
  function hasWord(heard, word, f = said) {
    const w = f(word);
    if (!w) return false;
    if (w.length >= 3) return f(heard).includes(w);
    return saidWords(heard).some((h) => f(h) === w);
  }

  // The whole phrase said: right or wrong. The hamze and the madda do not
  // count: the recognizer often leaves them out (موسسه), and they are not heard. accepted: the phrase and the answers counted as right before;
  // for a question, also its answers (each one whole: nothing else counts).
  function checkSaid(heard, accepted) {
    return best(heard, (x) => checkOnce(x, accepted));
  }

  // A phrase said from its Polish: also right if only put in another way
  // (said.js). also: other ways to say it, from content/variants.txt.
  function checkSpoken(heard, accepted, also = []) {
    const all = accepted.concat(also);
    const strict = checkSaid(heard, all);
    if (strict === 'right') return strict;
    return best(heard, (x) => (all.some((a) => SAID.same(x, a)) ? 'right' : strict));
  }

  // The recognizer sometimes writes what was said once twice over, and a
  // sentence may be begun again (با موتور با موتورسیکلت): words said twice in
  // a row count once, if that is better; or only what comes from the word it
  // began with on (این سنت، این یه سنت قدیمی ایرانیه).
  function best(heard, f) {
    const whole = f(heard);
    const words = String(heard).trim().split(/\s+/);
    if (whole === 'right') return whole;
    for (let n = Math.floor(words.length / 2); n > 0; n--) {
      for (let i = 0; i + 2 * n <= words.length; i++) {
        if (words.slice(i, i + n).join(' ') !== words.slice(i + n, i + 2 * n).join(' ')) continue;
        const once = f(words.slice(0, i).concat(words.slice(i + n)).join(' '));
        if (once !== 'wrong') return once;
      }
    }
    for (let i = 1; i < words.length - 1; i++) {
      if (words[i] === words[0] && f(words.slice(i).join(' ')) === 'right') return 'right';
    }
    return whole;
  }

  function checkOnce(heard, accepted) {
    const h = said(heard);
    if (!h) return 'wrong';
    if (accepted.some((a) => said(a) === h)) return 'right';
    const l = saidLoose(heard);
    return accepted.some((a) => saidLoose(a) === l) ? 'right' : 'wrong';
  }

  // A gap filled aloud: right as the whole sentence, or as the missing word
  // alone or with words of the sentence around it (ساعت ده); nearly right
  // with the word in a sentence otherwise wrong.
  function checkGapSaid(heard, sentence, word) {
    return best(heard, (x) => checkGapOnce(x, sentence, word));
  }

  function checkGapOnce(heard, sentence, word) {
    const whole = checkSaid(heard, [sentence]);
    if (whole === 'right' || !said(heard)) return whole;
    const part = (f) => f(sentence).includes(f(heard)) && hasWord(heard, word, f);
    if (part(said) || part(saidLoose)) return 'right';
    if (hasWord(heard, word) || hasWord(heard, word, saidLoose)) return 'nearly';
    return whole;
  }

  // A phrase recalled from its Polish and typed, in script or transcription.
  const SCRIPT = /[\u0600-\u06ff]/;
  function checkRecall(typed, fa, tr, variants = [], also = []) {
    return SCRIPT.test(typed)
      ? checkRecallScript(typed, [fa].concat(variants.filter((v) => SCRIPT.test(v))), also)
      : check(typed, [tr].concat(variants.filter((v) => !SCRIPT.test(v))));
  }

  function checkRecallScript(typed, right, also) {
    const o = checkScript(typed, right);
    return o === 'right' ? o : checkSpoken(typed, right, also) === 'right' ? 'right' : o;
  }

  const api = { checkRecall, checkSpoken, check, checkScript, startsRight, checkSaid, checkGapSaid };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ANSWER = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
