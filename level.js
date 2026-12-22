/*
 * The learner's level: how much of each level (A1 to B2) is known already,
 * from the level check and from the phrases seen for the first time, and
 * from that how the new phrases are divided among the levels.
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
  // With this share known a level is left behind; below the other, the next
  // one does not come yet; in between the two mix.
  const TOO_HARD = 0.6;
  const TOO_EASY = 0.85;
  // The part of the new phrases that still comes from the level below.
  const BELOW = 0.1;

  /*
   * log: the review log (rows [number, time, rating, state, ms, card id]);
   * place: the last check ({ at, r: { level: [known, asked] } }) or null;
   * levelOf(phraseId): the level of a phrase, or undefined.
   * Gives { level: { known: 0..1, n: phrases it rests on } }.
   */
  function estimate(log, place, levelOf) {
    const since = place ? place.at : -Infinity;
    const seen = new Set();
    const firsts = Object.fromEntries(LEVELS.map((l) => [l, []]));
    for (const r of log) {
      const id = String(r[5]);
      const dot = id.lastIndexOf('.');
      const phrase = id.slice(0, dot);
      if (seen.has(phrase)) continue;
      seen.add(phrase);
      const level = levelOf(phrase);
      if (r[3] !== 0 || r[1] <= since || !firsts[level]) continue;
      // The meaning is picked among four: a wrong answer also takes away the
      // third of a right one that guessing gives for each.
      firsts[level].push(r[2] > 1 ? 1 : id.slice(dot + 1) === 'm' ? -1 / 3 : 0);
    }
    const out = {};
    let prior = FIRST;
    for (const l of LEVELS) {
      const list = firsts[l].slice(-WINDOW);
      const [right, asked] = (place && place.r && place.r[l]) || [0, 0];
      const w = CHECK_WEIGHT * Math.max(0, 1 - firsts[l].length / FADE);
      const sum = list.reduce((a, x) => a + x, 0) + w * right + PRIOR * prior;
      const known = Math.min(1, Math.max(0, sum / (list.length + w * asked + PRIOR)));
      out[l] = { known, n: list.length + asked };
      prior = Math.max(0, known - STEP);
    }
    return out;
  }

  // How the new phrases are divided: { level: share }, of the levels
  // switched on, adding up to 1.
  function shares(est, levelsOn) {
    const on = LEVELS.filter((l) => levelsOn.includes(l));
    const out = Object.fromEntries(on.map((l) => [l, 0]));
    if (!on.length) return out;
    // the place between the levels: 1.3 is the second and a bit of the third
    let at = 0;
    let passed = 1;
    for (const l of on.slice(0, -1)) {
      passed *= Math.min(1, Math.max(0, (est[l].known - TOO_HARD) / (TOO_EASY - TOO_HARD)));
      at += passed;
    }
    const i = Math.floor(at + 1e-9);
    const f = Math.max(0, at - i);
    const rest = i > 0 ? 1 - BELOW : 1;
    out[on[i]] = rest * (1 - f);
    if (f > 0) out[on[i + 1]] = rest * f;
    if (i > 0) out[on[i - 1]] = BELOW;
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
