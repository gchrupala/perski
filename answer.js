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
 * checkSaid, checkGapSaid and checkAnswerSaid do the same for Persian said
 * aloud, as speech recognition wrote it (see "said aloud" below).
 *
 * Works in the browser (window.ANSWER) and in Node (require('./answer.js')).
 */
(function (root) {
  'use strict';

  const P = typeof module === 'object' && module.exports ? require('./persian.js') : root.PERSIAN;

  function check(typed, accepted) {
    const t = P.fold(typed);
    if (!t) return 'wrong';
    if (accepted.some((a) => P.fold(a) === t)) return 'right';
    const l = P.loose(typed);
    if (accepted.some((a) => P.loose(a) === l)) return 'nearly';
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
  const RANK = { right: 2, nearly: 1, wrong: 0 };
  const better = (a, b) => (RANK[a] >= RANK[b] ? a : b);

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
  // or wrong. accepted: the phrase and the answers counted as right before.
  function checkSaid(heard, accepted) {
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
    const whole = checkSaid(heard, [sentence]);
    if (whole === 'right' || !said(heard)) return whole;
    const part = (f) => f(sentence).includes(f(heard)) && hasWord(heard, word, f);
    if (part(said)) return 'right';
    if (part(saidLoose) || hasWord(heard, word) || hasWord(heard, word, saidLoose)) return 'nearly';
    return whole;
  }

  /*
   * A question answered aloud. words: what a right answer has in it, one of
   * them (ways to say one word written a/b); answers: whole answers that are
   * right (the phrase the question is for). The words of the question said
   * back are no answer. A question with options (it has یا, "or") needs one
   * option only, and a right one; a wrong option starts with !.
   */
  function checkAnswerSaid(heard, question, words, answers = []) {
    const whole = answers.length ? checkSaid(heard, answers) : 'wrong';
    if (whole === 'right') return 'right';
    const options = words.map((w) => ({ right: !w.startsWith('!'), ways: w.replace(/^!/, '').split('/') }));
    let ok;
    if (saidWords(question).includes('یا')) {
      ok = (f) => {
        const heardOptions = options.filter((o) => o.ways.some((w) => hasWord(heard, w, f)));
        return heardOptions.length === 1 && heardOptions[0].right;
      };
    } else {
      const asked = new Set(saidWords(question).map(said));
      const rest = saidWords(heard)
        .filter((w) => !asked.has(said(w)))
        .join(' ');
      ok = (f) => options.some((o) => o.right && o.ways.some((w) => hasWord(rest, w, f)));
    }
    if (ok(said)) return 'right';
    return better(ok(saidLoose) ? 'nearly' : 'wrong', whole);
  }

  const api = { check, checkScript, startsRight, checkSaid, checkGapSaid, checkAnswerSaid };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ANSWER = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
