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
 * checkSaid and checkGapSaid do the same for Persian said
 * aloud, as speech recognition wrote it (see "said aloud" below).
 *
 * Works in the browser (window.ANSWER) and in Node (require('./answer.js')).
 */
(function (root) {
  'use strict';

  const P = typeof module === 'object' && module.exports ? require('./persian.js') : root.PERSIAN;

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

  // The whole phrase said: right, nearly (only the hamze or madda differ)
  // or wrong. accepted: the phrase and the answers counted as right before;
  // for a question, also its answers (each one whole: nothing else counts).
  function checkSaid(heard, accepted) {
    return best(heard, (x) => checkOnce(x, accepted));
  }

  // The recognizer sometimes writes what was said once twice over: then one
  // half of it counts, if that is better.
  function best(heard, f) {
    const whole = f(heard);
    const words = String(heard).trim().split(/\s+/);
    const half = words.length / 2;
    const first = words.slice(0, half).join(' ');
    if (whole === 'right' || !first || words.length % 2 || first !== words.slice(half).join(' ')) return whole;
    const once = f(first);
    return once === 'wrong' ? whole : once;
  }

  function checkOnce(heard, accepted) {
    const h = said(heard);
    if (!h) return 'wrong';
    if (accepted.some((a) => said(a) === h)) return 'right';
    const l = saidLoose(heard);
    if (accepted.some((a) => saidLoose(a) === l)) return 'nearly';
    return 'wrong';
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
    if (part(said)) return 'right';
    if (part(saidLoose) || hasWord(heard, word) || hasWord(heard, word, saidLoose)) return 'nearly';
    return whole;
  }

  // A phrase recalled from its Polish and typed, in script or transcription.
  const SCRIPT = /[\u0600-\u06ff]/;
  function checkRecall(typed, fa, tr, variants = []) {
    return SCRIPT.test(typed)
      ? checkScript(typed, [fa].concat(variants.filter((v) => SCRIPT.test(v))))
      : check(typed, [tr].concat(variants.filter((v) => !SCRIPT.test(v))));
  }

  const api = { checkRecall, check, checkScript, startsRight, checkSaid, checkGapSaid };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ANSWER = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
