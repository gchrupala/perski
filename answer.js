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

  // Whether text typed so far may still become the answer: used to type the
  // right answer after a wrong one.
  function startsRight(typed, answer) {
    return P.fold(answer).startsWith(P.fold(typed));
  }

  const api = { check, startsRight };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ANSWER = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
