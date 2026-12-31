/*
 * The cards made from the phrases, what each waits for, the answers to pick
 * from, today's queues and the ratings.
 *
 * Each phrase (data/phrases.js) gives cards of up to seven kinds:
 *   m  meaning: the Persian; pick the Polish of 4          (every phrase)
 *   t  translation: the Polish; say or type the Persian, or, as a hint that
 *      lowers the rating, pick it of 4                      (every phrase)
 *   g  gap: the Polish and the Persian with a gap; pick the missing word
 *      of 4                                                 (phrases with a gap)
 *   b  building: the Polish; put the Persian words in order (3+ words)
 * if it has up to MAX_TYPED_TOKENS words, for some one card typed (typedKind:
 * the same for a phrase on every device):
 *   r  reading: the script alone; type the transcription
 *   z  spelling: the transcription and the Polish; type the script
 * if it has a question or up to MAX_SPOKEN_TOKENS words, one card said aloud
 * (spokenKind), checked by speech recognition:
 *   a  reading aloud: the script alone
 *   u  gap aloud: a short sentence with a gap; say the word or the sentence
 *   q  question: a question the phrase answers (content/questions.txt)
 * and one card heard (listenKind), its text hidden until it is answered:
 *   h  by ear: the recording of the phrase; pick the Polish of 4
 *   d  dictation: the recording; put the words heard in order
 *   o  answer: the recording of a question; pick what answers it of 4
 * A phrase with a question has o, unless it is one of "X or Y?" (EITHER); of the others of 3 to MAX_DICTATION_TOKENS
 * words, a third have d; the rest have h.
 * k (type the Persian of the Polish) and s (say it) no longer come: t asks
 * the same.
 *
 * A phrase starts with m, and the others wait until it is learned: at once if
 * it was right the first time, otherwise after its first-day steps. They come
 * one a day, those that ask most first: t, heard, spoken, typed, then b and g
 * (EXERCISE_ORDER).
 *
 * New phrases come from each level (A1, A2, B1, B2) in the shares given
 * (settings.shares, from level.js), in a random order within a level
 * (newOrder).
 *
 * Works in the browser (window.CARDS) and in Node (require('./cards.js')).
 */
(function (root) {
  'use strict';

  const isNode = typeof module === 'object' && module.exports;
  const SRS = isNode ? require('./srs.js') : root.SRS;
  const P = isNode ? require('./persian.js') : root.PERSIAN;

  // The letters stay those of the saved progress: r was a reading card with
  // four answers to pick from, and its progress goes on with the typed one.
  const KINDS = ['m', 't', 'r', 'g', 'b', 'k', 'z', 'a', 's', 'u', 'q', 'h', 'd', 'o'];
  const RETIRED = ['k', 's'];
  const BASE = Object.fromEntries(KINDS.map((k) => [k, k === 'm' ? null : 'm']));
  // The order the later cards of a phrase come in.
  const EXERCISE_ORDER = ['t', 'h', 'd', 'o', 'q', 'a', 'u', 'r', 'z', 'b', 'g'];
  const TYPED = ['r', 'z'];
  const SPOKEN = ['a', 'u', 'q'];
  const HEARD = ['h', 'd', 'o'];
  const LEVELS = ['A1', 'A2', 'B1', 'B2'];
  const MAX_TYPED_TOKENS = 3;
  const MAX_SPOKEN_TOKENS = 6;
  const MAX_SPOKEN_GAP_TOKENS = 5;
  // A longer phrase is not recalled from its Polish (t): said, some word of it
  // is misheard more often than not. Its Persian is picked among four.
  const MAX_RECALL_TOKENS = 6;
  const MAX_DICTATION_TOKENS = 8;
  const MASTERED_DAYS = 21;

  function tokenCount(phrase) {
    return P.tokens(phrase.fa).length;
  }

  // Whether the translation of a phrase is said or typed, not picked.
  const recalled = (phrase) => tokenCount(phrase) <= MAX_RECALL_TOKENS;

  // The one typed kind of a phrase, or null: typing is slow, so a phrase of
  // up to MAX_TYPED_TOKENS words has at most one typed card, and a longer one
  // none. The kind comes from the phrase id (FNV-1a): a third of the phrases
  // get spelling, and a third of the others reading (all of them did once: a
  // transcription typed so often was too much).
  function hash(text) {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0;
    return h;
  }

  const short = (phrase) => tokenCount(phrase) <= MAX_TYPED_TOKENS;
  const spelled = (phrase) => short(phrase) && hash(phrase.id) % 3 === 2;
  function typedKind(phrase) {
    if (spelled(phrase)) return 'z';
    return short(phrase) && hash('typed ' + phrase.id) % 3 === 1 ? 'r' : null;
  }

  // The one spoken kind of a phrase, or null if it is long: q if it has a
  // question; otherwise reading aloud or a gap aloud (a short sentence, said
  // whole or as its missing word), from the phrase id like typedKind. The
  // half that had a or u from the start keep it; the others, which had s or
  // none, have the gap where they can if they are short and not spelled.
  function spokenKind(phrase) {
    if (phrase.question) return 'q';
    const n = tokenCount(phrase);
    if (n > MAX_SPOKEN_TOKENS) return null;
    const h = hash('spoken ' + phrase.id);
    const gap = phrase.gap && n >= 2 && n <= MAX_SPOKEN_GAP_TOKENS;
    if (h % 2 === 0) {
      const old = (gap ? ['a', 's', 'u'] : ['a', 's'])[Math.floor(h / 2) % (gap ? 3 : 2)];
      if (old !== 's') return old;
    }
    return gap && ((short(phrase) && !spelled(phrase)) || Math.floor(h / 6) % 2) ? 'u' : 'a';
  }

  // A question "X or Y?" (یا) is only asked to be answered aloud: heard, its
  // answer would be the one of four sentences with one of its two words.
  const EITHER = /\sیا\s/;

  // The one heard kind of a phrase, from the phrase id like typedKind.
  function listenKind(phrase) {
    if (phrase.question && !EITHER.test(phrase.question.fa)) return 'o';
    const n = tokenCount(phrase);
    return n >= 3 && n <= MAX_DICTATION_TOKENS && hash('heard ' + phrase.id) % 3 === 0 ? 'd' : 'h';
  }

  // The kinds of a phrase, worked out once per phrase (queues asks for them
  // for every phrase, at every card).
  const kindsCache = new WeakMap();
  function kindsOf(phrase) {
    let kinds = kindsCache.get(phrase);
    if (kinds) return kinds;
    const n = tokenCount(phrase);
    const typed = typedKind(phrase);
    const spoken = spokenKind(phrase);
    const heard = listenKind(phrase);
    kinds = KINDS.filter((k) => {
      if (RETIRED.includes(k)) return false;
      if (k === 'g') return !!phrase.gap;
      if (k === 'b') return n >= 3;
      if (TYPED.includes(k)) return k === typed;
      if (SPOKEN.includes(k)) return k === spoken;
      if (HEARD.includes(k)) return k === heard;
      return true;
    });
    kindsCache.set(phrase, kinds);
    return kinds;
  }

  function cardId(phraseId, kind) {
    return phraseId + '.' + kind;
  }

  function splitId(id) {
    const dot = id.lastIndexOf('.');
    return { phrase: id.slice(0, dot), kind: id.slice(dot + 1) };
  }

  // The number of a card in the review log (the FSRS optimizer wants
  // numbers): the note id in the phrase id, times 100, plus the kind. (It
  // was times 10 while there were up to 10 kinds; the log is exported with
  // the numbers worked out again from the card ids.)
  function cardNumber(id) {
    const { phrase, kind } = splitId(id);
    return Number(phrase.replace(/\D/g, '')) * 100 + KINDS.indexOf(kind);
  }

  // A random number generator from a seed (mulberry32), so the order of new
  // phrases stays the same from day to day.
  function seeded(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(list, rng) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // The order of the phrases, by id, with the levels in the given shares
  // ({ level: share }); a level not in them is left out. The same on every
  // device (seed). started(phrase): whether it has begun; those come first here, which orders their new exercises. The
  // levels of the rest follow a fixed sequence that spreads each evenly
  // (steps of the golden ratio), from the number of phrases started, so that
  // it goes on where it was after each answer. A level used up gives its
  // places to the nearest one, the harder of two.
  function newOrder(phrases, shares, seed, started) {
    const order = new Map();
    const rng = seeded(seed);
    const on = LEVELS.filter((l) => l in shares);
    let n = 0;
    const left = on.map((level, i) => {
      const list = shuffle(phrases.filter((p) => p.level === level), rng);
      return list.filter((p, j) => {
        if (!started(p)) return true;
        order.set(p.id, -10 + i / 2 + j / list.length);
        n += 1;
        return false;
      }).reverse();
    });
    const total = left.reduce((a, l) => a + l.length, 0);
    for (let k = 0; k < total; k++) {
      let u = ((n + k + 1) * 0.6180339887498949) % 1;
      let i = on.findIndex((l) => (u -= shares[l]) < 0);
      if (i < 0) i = on.reduce((best, l, j) => (shares[l] > shares[on[best]] ? j : best), 0);
      if (!left[i].length) {
        i = on.map((l, j) => j).filter((j) => left[j].length)
          .sort((a, b) => Math.abs(a - i) - Math.abs(b - i) || b - a)[0];
      }
      order.set(left[i].pop().id, k);
    }
    return order;
  }

  function learned(card) {
    return !!card && (card.type === 'review' || card.type === 'relearning');
  }

  function mastered(card) {
    return !!card && card.type === 'review' && card.interval >= MASTERED_DAYS;
  }

  // ---------- today's queues ----------

  /*
   * cards: the saved cards by id; settings: { kinds, newPhrases,
   * newExercises, seed, shares, first, hide }, first being ids of phrases
   * that come before all others, also from a level switched off (optional),
   * and hide(phrase, kind) whether
   * a card is kept back now (optional); day: { items, exercises } answered today (new
   * phrases and new exercises). Returns the queues of srs.js (learningNow,
   * learningAhead, learningLater, review, fresh) with cards of srs.js, and
   * the counts of what is left.
   */
  function queues(phrases, cards, settings, day, now, cfg = SRS.DEFAULTS) {
    const today = SRS.dayIndex(now, cfg.rolloverHour);
    const order = newOrder(phrases, settings.shares, settings.seed, (p) => kindsOf(p).some((k) => {
      const c = cards[cardId(p.id, k)];
      return c && c.type !== 'new';
    }));
    (settings.first || []).forEach((id, i, all) => order.set(id, i - all.length - 100));
    const kindsOn = settings.kinds;
    const learning = [];
    const review = [];
    const newPhrases = [];
    // new exercises: recall, the others that ask much, and the easier ones
    const waiting = { t: [], hard: [], easy: [] };
    for (const p of phrases) {
      const kinds = kindsOf(p);
      const own = kinds.map((k) => cards[cardId(p.id, k)]);
      const answeredToday = own.some((c) => c && c.last != null && SRS.dayIndex(c.last, cfg.rolloverHour) === today);
      let started = false;
      let next = null; // the new exercise of the phrase that comes first
      kinds.forEach((k, i) => {
        const c = own[i];
        // A level or kind switched off hides its cards, started or not.
        if (!kindsOn.includes(k) || !order.has(p.id)) return;
        if (settings.hide && settings.hide(p, k)) return;
        if (c && c.type !== 'new') {
          if (SRS.isLearning(c)) learning.push(c);
          else if (SRS.dayIndex(c.due, cfg.rolloverHour) <= today) review.push(c);
          return;
        }
        if (answeredToday) return;
        // The card waits for its base kind; if that is switched off, for the
        // base of the base. A kind with no base switched on starts a phrase
        // (m, or t when m is off), one per phrase.
        let base = BASE[k];
        while (base && !kindsOn.includes(base)) base = BASE[base];
        if (base && !learned(cards[cardId(p.id, base)])) return;
        if (!base) {
          if (started) return;
          started = true;
        }
        const fresh = SRS.newCard(cardId(p.id, k));
        fresh.order = order.get(p.id);
        fresh.start = !base;
        if (!base) newPhrases.push(fresh);
        else if (!next || EXERCISE_ORDER.indexOf(k) < EXERCISE_ORDER.indexOf(next.kind)) next = { kind: k, fresh };
      });
      if (next) waiting[next.kind === 't' ? 't' : next.kind === 'b' || next.kind === 'g' ? 'easy' : 'hard'].push(next.fresh);
    }
    const byOrder = (a, b) => a.order - b.order;
    newPhrases.sort(byOrder);
    for (const list of Object.values(waiting)) list.sort(byOrder);
    // Of six new exercises, three are recall, two others that ask much and
    // one easier, so that none waits for all of another sort to be done.
    const newExercises = [];
    const lists = [waiting.t, waiting.hard, waiting.t, waiting.hard, waiting.t, waiting.easy];
    while (lists.some((l) => l.length)) for (const l of lists) if (l.length) newExercises.push(l.shift());
    const phrasesLeft = Math.max(0, settings.newPhrases - day.items);
    const exercisesLeft = Math.max(0, settings.newExercises - day.exercises);
    const aheadLimit = now + cfg.learnAheadMinutes * SRS.MINUTE;
    const byDue = (a, b) => a.due - b.due;
    learning.sort(byDue);
    review.sort(byDue);
    return {
      learningNow: learning.filter((c) => c.due <= now),
      learningAhead: learning.filter((c) => c.due > now && c.due <= aheadLimit),
      learningLater: learning.filter((c) => c.due > aheadLimit),
      review,
      fresh: newPhrases.slice(0, phrasesLeft).concat(newExercises.slice(0, exercisesLeft)),
      waiting: { phrases: newPhrases.length, exercises: newExercises.length },
    };
  }

  // The next card, never one of the phrase answered last unless nothing else
  // is left.
  function pickNext(q, lastPhrase, rng = Math.random) {
    const avoid = [];
    if (lastPhrase) {
      for (const list of [q.learningNow, q.learningAhead, q.review, q.fresh]) {
        for (const c of list) if (splitId(c.id).phrase === lastPhrase) avoid.push(c.id);
      }
    }
    return SRS.pickNext(q, avoid, rng);
  }

  // ---------- answers to pick from ----------

  function lengthScore(a, b) {
    const r = (a.length + 1) / (b.length + 1);
    return -Math.abs(Math.log(r));
  }

  // What a phrase is made of, for comparing phrases: its Persian words
  // (without punctuation and half-spaces) and the deck words it uses, each
  // weighted by how rare it is among the phrases (rarer words say more). The
  // weights are computed once per list of phrases.
  const featureCache = new WeakMap();
  function features(phrases) {
    let f = featureCache.get(phrases);
    if (f) return f;
    const keys = new Map();
    const df = new Map();
    for (const x of phrases) {
      const k = new Set(P.tokens(x.fa).map((t) => 'f' + P.bareToken(t).replace(/\u200c/g, '').replace(/ و$/, '')));
      for (const w of x.words || []) k.add('w' + w);
      keys.set(x, k);
      for (const key of k) df.set(key, (df.get(key) || 0) + 1);
    }
    const idf = new Map([...df].map(([key, n]) => [key, Math.log(phrases.length / n)]));
    f = { keys, idf };
    featureCache.set(phrases, f);
    return f;
  }

  // How much of what phrase is made of x shares: 0 to 1, by weight.
  function overlap(x, phrase, f) {
    const mine = f.keys.get(phrase);
    const theirs = f.keys.get(x);
    if (!mine || !theirs) return 0;
    let all = 0;
    let shared = 0;
    for (const key of mine) {
      const w = f.idf.get(key) || 0;
      all += w;
      if (theirs.has(key)) shared += w;
    }
    return all ? shared / all : 0;
  }

  // The form of a text that could give the right answer away: how it ends
  // (question, exclamation, sentence or none) and whether it starts with a
  // capital letter.
  function form(text) {
    const t = String(text).trim();
    const end = /[?؟]$/.test(t) ? '?' : /!$/.test(t) ? '!' : /[.…]$/.test(t) ? '.' : '';
    return end + (/^[«"(]?\p{Lu}/u.test(t) ? 'A' : 'a');
  }

  const plainPl = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

  // Other phrases as wrong answers. Preferred: phrases that share words with
  // the right one (so that knowing one word is not enough), of the same form
  // (a question among questions), the same theme and level and a similar
  // length. Never one that means the same: the same Persian, transcription,
  // or Polish apart from case and punctuation.
  function similarPhrases(phrase, phrases, field, n, rng) {
    const f = features(phrases);
    const pl = plainPl(phrase.pl);
    const same = (x) => x[field] === phrase[field] || P.fold(x.tr) === P.fold(phrase.tr) || plainPl(x.pl) === pl;
    const levelGap = (x) => Math.abs(LEVELS.indexOf(x.level) - LEVELS.indexOf(phrase.level));
    const shape = form(field === 'fa' ? phrase.tr : phrase[field]);
    const scored = phrases
      .filter((x) => x.id !== phrase.id && !same(x))
      .map((x) => ({
        x,
        score:
          4 * overlap(x, phrase, f) +
          (form(field === 'fa' ? x.tr : x[field]) === shape ? 1.5 : 0) +
          (x.theme === phrase.theme ? 1 : 0) -
          levelGap(x) * 0.5 +
          2 * lengthScore(x[field], phrase[field]) +
          rng() * 0.8,
      }))
      .sort((a, b) => b.score - a.score);
    const out = [];
    for (const { x } of scored) {
      if (out.some((o) => o[field] === x[field] || plainPl(o.pl) === plainPl(x.pl))) continue;
      out.push(x);
      if (out.length === n) break;
    }
    return out;
  }

  /*
   * The answers of a card with answers to pick from: { options, right }.
   * An option is { pl } for m and h, { fa, tr } for t, g and o.
   */
  function choices(kind, phrase, phrases, rng = Math.random) {
    let right;
    let wrong;
    if (kind === 'm' || kind === 'h') {
      right = { pl: phrase.pl };
      wrong = similarPhrases(phrase, phrases, 'pl', 3, rng).map((x) => ({ pl: x.pl }));
    } else if (kind === 't') {
      right = { fa: phrase.fa, tr: phrase.tr };
      wrong = similarPhrases(phrase, phrases, 'fa', 3, rng).map((x) => ({ fa: x.fa, tr: x.tr }));
    } else if (kind === 'g') {
      const toks = P.tokens(phrase.fa);
      const trs = P.tokens(phrase.tr);
      right = { fa: toks[phrase.gap.i], tr: trs[phrase.gap.i] };
      wrong = phrase.gap.wrong.map(([fa, tr]) => ({ fa, tr }));
    } else if (kind === 'o') {
      right = { fa: phrase.fa, tr: phrase.tr };
      wrong = phrase.question.wrong.map(([fa, tr]) => ({ fa, tr }));
    } else {
      throw new Error('no choices for ' + kind);
    }
    const options = shuffle([right].concat(wrong), rng);
    return { options, right: options.indexOf(right) };
  }

  // The tiles of a sentence to build: its words and two that do not belong,
  // in a random order, without punctuation or a capital letter that would
  // give away the first and last word. { tiles: [{ fa, tr }], answer: [index
  // of tile, ...] }
  function tiles(phrase, phrases, rng = Math.random) {
    const tile = (f, t) => ({ fa: P.bareToken(f), tr: P.bareToken(t).replace(/^./, (c) => c.toLowerCase()) });
    const fa = P.tokens(phrase.fa);
    const tr = P.tokens(phrase.tr);
    const words = fa.map((f, i) => tile(f, tr[i]));
    const extra = [];
    const has = (f) => words.concat(extra).some((w) => w.fa === P.bareToken(f));
    if (phrase.gap) {
      for (const [f, t] of phrase.gap.wrong) if (extra.length < 2 && !has(f)) extra.push(tile(f, t));
    }
    for (const x of similarPhrases(phrase, phrases, 'fa', 6, rng)) {
      if (extra.length >= 2) break;
      const xf = P.tokens(x.fa);
      const xt = P.tokens(x.tr);
      const k = Math.floor(rng() * xf.length);
      if (!has(xf[k])) extra.push(tile(xf[k], xt[k]));
    }
    const all = words.map((w, i) => ({ ...w, pos: i })).concat(extra.map((w) => ({ ...w, pos: -1 })));
    const mixed = shuffle(all, rng);
    const answer = words.map((_, i) => mixed.findIndex((t) => t.pos === i));
    return { tiles: mixed.map(({ fa: f, tr: t }) => ({ fa: f, tr: t })), answer };
  }

  // Whether tiles put in this order give the sentence: the same words in the
  // same order (two tiles with the same word are interchangeable).
  function tilesRight(t, picked, phrase) {
    const want = P.tokens(phrase.fa).map(P.bareToken);
    return picked.length === want.length && picked.every((k, i) => t.tiles[k].fa === want[i]);
  }

  // ---------- ratings ----------

  // Seconds within which a right answer is Easy, by kind and length. For a
  // typed card, to the first letter typed: reading the script takes a moment
  // more, and spelling the time to switch to a Persian keyboard. For a
  // spoken card, to the start of speaking; for a translation, whichever of
  // the two it is answered by. For a heard card the time runs from the end of
  // the recording.
  function easySeconds(kind, nTokens) {
    const extra = Math.max(0, nTokens - 2);
    if (kind === 'b' || kind === 'd') return 4 + 1.5 * nTokens;
    if (kind === 'r' || kind === 'q' || kind === 't') return 7;
    if (kind === 'z') return 8;
    if (kind === 'a' || kind === 'u') return 6;
    return 5 + 0.7 * extra;
  }

  /*
   * outcome: 'right', 'nearly', 'hint' (picked among four after asking for
   * them on a translation card), 'wrong', or 'override' (a typed or spoken
   * answer the learner counted as right: Good); seconds: the time to answer
   * (for a typed card, to the first letter typed; for a spoken one, to the
   * start of speaking). A new phrase whose meaning is right the first time,
   * and not slowly, is Easy: most of those are known. Any other right answer
   * picked among four the first time a card is seen is never Easy: it may be
   * a guess. Easy is also not given during the learning steps
   * (srs.autoGrade).
   */
  function grade(kind, outcome, seconds, card, nTokens) {
    if (outcome === 'wrong') return SRS.AGAIN;
    if (outcome === 'override') return SRS.GOOD;
    if (outcome === 'nearly' || outcome === 'hint') return SRS.HARD;
    // the translation of a long phrase is picked, like a gap
    const long = kind === 't' && nTokens > MAX_RECALL_TOKENS;
    const easy = easySeconds(long ? 'g' : kind, nTokens);
    const slow = (kind === 't' && !long) || TYPED.includes(kind) || SPOKEN.includes(kind) ? Infinity : easy * 3;
    if (seconds > slow) return SRS.HARD;
    if (kind === 'm' && card.type === 'new') return SRS.EASY;
    const picked = long || ['m', 'g', 'h', 'o'].includes(kind);
    const easyOk = card.type === 'review' || (card.type === 'new' && !picked);
    return seconds <= easy && easyOk ? SRS.EASY : SRS.GOOD;
  }

  // The card after an answer with this rating (SRS.answer). A new card
  // answered right (Good or Easy) skips the steps of its first day: it comes
  // back after some days, a phrase known already after a week or more.
  // Hard moves a card met before on to its next step, as Good does: in Anki it
  // repeats the step, so a phrase always rated Hard came back without end.
  function answer(card, rating, now, cfg = SRS.DEFAULTS, rng = Math.random) {
    if (rating === SRS.HARD && (card.type === 'learning' || card.type === 'relearning')) {
      const steps = card.type === 'relearning' ? cfg.relearningSteps : cfg.learningSteps;
      const step = card.step + 1;
      if (step >= steps.length) return SRS.answer(card, rating, now, { ...cfg, learningSteps: [], relearningSteps: [] }, rng);
      return { ...SRS.answer(card, rating, now, cfg, rng), step, due: now + steps[step] * SRS.MINUTE };
    }
    const skip = card.type === 'new' && rating >= SRS.GOOD;
    return SRS.answer(card, rating, now, skip ? { ...cfg, learningSteps: [] } : cfg, rng);
  }

  const api = {
    KINDS,
    RETIRED,
    BASE,
    EXERCISE_ORDER,
    TYPED,
    SPOKEN,
    HEARD,
    LEVELS,
    MAX_TYPED_TOKENS,
    MAX_SPOKEN_TOKENS,
    MAX_SPOKEN_GAP_TOKENS,
    recalled,
    MAX_DICTATION_TOKENS,
    MASTERED_DAYS,
    tokenCount,
    typedKind,
    spokenKind,
    listenKind,
    kindsOf,
    cardId,
    splitId,
    cardNumber,
    seeded,
    shuffle,
    newOrder,
    learned,
    mastered,
    queues,
    pickNext,
    choices,
    tiles,
    tilesRight,
    easySeconds,
    grade,
    answer,
  };
  if (isNode) module.exports = api;
  else root.CARDS = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
