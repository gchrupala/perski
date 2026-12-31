/*
 * The learner's level: how much of each level (A1 to B2) is known already,
 * from the level check and from the phrases seen for the first time, and
 * from that, and from what is left of each level, how the new phrases are
 * divided among them.
 *
 * Works in the browser (window.LEVEL) and in Node (require('./level.js')).
 */
(function (root) {
  const LEVELS = ['A1', 'A2', 'B1', 'B2'];

  // The estimate of a level looks at its last WINDOW phrases seen for the
  // first time. It starts from the level before less STEP (the first level
  // from FIRST), which counts as much as PRIOR phrases.
  const WINDOW = 30;
  const PRIOR = 4;
  const FIRST = 0.5;
  const STEP = 0.25;
  // An answer of the check counts for this many answers picked among four,
  // less and less as FADE new phrases of the level come after it.
  const CHECK_WEIGHT = 2;
  const FADE = 20;
  // Phrases first seen before the check count for this much of one.
  const BEFORE_CHECK = 0.5;
  // From TOO_HARD known, a level starts to open the next one, and from
  // TOO_EASY the next one is fully open (shares).
  const TOO_HARD = 0.6;
  const TOO_EASY = 0.85;
  const KNOWN_LESS = 0.5;

  /*
   * log: the review log (rows [number, time, rating, state, ms, card id]);
   * place: the last check ({ at, r: { level: [known, asked] } }) or null;
   * levelOf(phraseId): the level of a phrase, or undefined.
   * Gives { level: { known: 0..1, n: phrases it rests on } }.
   */
  function estimate(log, place, levelOf) {
    const since = place ? place.at : -Infinity;
    const seen = new Set();
    const after = Object.fromEntries(LEVELS.map((l) => [l, 0])); // since the check
    const firsts = Object.fromEntries(LEVELS.map((l) => [l, []]));
    for (const r of log) {
      const id = String(r[5]);
      const dot = id.lastIndexOf('.');
      const phrase = id.slice(0, dot);
      if (seen.has(phrase)) continue;
      seen.add(phrase);
      const level = levelOf(phrase);
      if (r[3] !== 0 || !firsts[level]) continue;
      // The meaning is picked among four: a wrong answer also takes away the
      // third of a right one that guessing gives for each.
      const right = r[2] > 1 ? 1 : id.slice(dot + 1) === 'm' ? -1 / 3 : 0;
      const late = r[1] > since;
      if (late) after[level] += 1;
      firsts[level].push([right, late ? 1 : BEFORE_CHECK]);
    }
    const out = {};
    let prior = FIRST;
    for (const l of LEVELS) {
      const list = firsts[l].slice(-WINDOW);
      const [right, asked] = (place && place.r && place.r[l]) || [0, 0];
      const w = CHECK_WEIGHT * Math.max(0, 1 - after[l] / FADE);
      const sum = list.reduce((a, [x, weight]) => a + x * weight, 0) + w * right + PRIOR * prior;
      const known = Math.min(1, Math.max(0, sum / (list.reduce((a, [, weight]) => a + weight, 0) + w * asked + PRIOR)));
      out[l] = { known, n: list.length + asked };
      prior = Math.max(0, known - STEP);
    }
    return out;
  }

  // How the new phrases are divided: { level: share }, of the levels
  // switched on, adding up to 1. left: { level: phrases not started yet }.
  //
  // The levels that are open share them by what is left of each, so that all
  // of them are learned side by side: what is known is only guessed from a
  // few answers, and must not send all the phrases to one level. It decides
  // two things. A level opens as the one before it gets known, gradually from
  // TOO_HARD to TOO_EASY; and one that is known itself gets up to KNOWN_LESS
  // less for its size.
  function shares(est, levelsOn, left) {
    const on = LEVELS.filter((l) => levelsOn.includes(l));
    const out = {};
    let open = 1;
    for (const l of on) {
      const pass = Math.min(1, Math.max(0, (est[l].known - TOO_HARD) / (TOO_EASY - TOO_HARD)));
      out[l] = left[l] * open * (1 - KNOWN_LESS * pass);
      // a level with nothing left does not hold up the next one
      if (left[l]) open *= pass;
    }
    const sum = on.reduce((a, l) => a + out[l], 0);
    for (const l of on) out[l] = sum ? out[l] / sum : l === on[0] ? 1 : 0;
    return out;
  }

  // ---------- the check ----------

  const CHECK_MIN = 5;
  const CHECK_MAX = 8;
  const CHECK_STOP = 0.4;

  // The level the check asks next, or null when it is over. answers:
  // [{ level, value }], value 1 known, 0.5 nearly, 0 not. A level takes 5
  // phrases if they are all known or hardly any is, otherwise 8; one of
  // which less than 40% is known is the last.
  function checkNext(answers, levelsOn) {
    for (const l of LEVELS.filter((x) => levelsOn.includes(x))) {
      const list = answers.filter((a) => a.level === l);
      const sum = list.reduce((s, a) => s + a.value, 0);
      const clear = list.length >= CHECK_MIN && (sum === list.length || sum <= 1);
      if (list.length < CHECK_MAX && !clear) return l;
      if (sum / list.length < CHECK_STOP) return null;
    }
    return null;
  }

  function checkResult(answers, at) {
    const r = {};
    for (const a of answers) {
      const x = (r[a.level] = r[a.level] || [0, 0]);
      x[0] += a.value;
      x[1] += 1;
    }
    return { at, r };
  }

  const api = { LEVELS, CHECK_MAX, estimate, shares, checkNext, checkResult };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LEVEL = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
