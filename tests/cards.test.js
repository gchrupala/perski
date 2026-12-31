const test = require('node:test');
const assert = require('node:assert/strict');
const SRS = require('../srs.js');
const C = require('../cards.js');

const P = [
  { id: 'a1', level: 'A1', theme: 'body', fa: 'دستامو شستم.', tr: 'Dastāmo šostam.', pl: 'Umyłem ręce.', words: [],
    gap: { i: 1, wrong: [['می‌شورم.', 'mišuram.'], ['شستی.', 'šosti.'], ['بشورم.', 'bešuram.']] } },
  { id: 'w2', level: 'A1', theme: 'body', fa: 'سرم درد می‌کنه.', tr: 'Saram dard mikone.', pl: 'Boli mnie głowa.', words: [],
    gap: { i: 2, wrong: [['می‌کنم.', 'mikonam.'], ['کرد.', 'kard.'], ['بکنه.', 'bokone.']] } },
  { id: 'w3', level: 'A2', theme: 'food', fa: 'یه لیوان آب لطفاً', tr: 'ye livān āb lotfan', pl: 'szklankę wody, proszę', words: [],
    gap: { i: 1, wrong: [['بشقاب', 'bošqāb'], ['کاسه', 'kāse'], ['قاشق', 'qāšoq']] } },
  { id: 'w4', level: 'A1', theme: 'food', fa: 'نون و پنیر', tr: 'nun o panir', pl: 'chleb z serem', words: [],
    gap: { i: 2, wrong: [['شیر', 'šir'], ['کره', 'kare'], ['تخم‌مرغ', 'toxmemorq']] } },
  { id: 'w5', level: 'B1', theme: 'feelings', fa: 'باید بهش بگم.', tr: 'Bāyad beheš begam.', pl: 'Muszę mu powiedzieć.', words: [],
    gap: { i: 2, wrong: [['گفتم.', 'goftam.'], ['میگم.', 'migam.'], ['بگی.', 'begi.']] } },
];
const SETTINGS = { shares: { A1: 0.4, A2: 0.3, B1: 0.3 }, kinds: C.KINDS, newPhrases: 10, newExercises: 20, seed: 7 };
const DAY0 = { items: 0, exercises: 0 };
const NOW = new Date(2026, 11, 6, 10, 0).getTime();
const DAY = 86400000;

test('kinds of card of a phrase', () => {
  assert.deepEqual(C.kindsOf(P[0]), ['m', 't', 'g', 'u', 'h']);
  assert.ok(C.kindsOf(P[3]).includes('r'));
  // four words: no typed card
  assert.ok(!C.kindsOf(P[2]).some((k) => C.TYPED.includes(k)));
  const long = { ...P[2], fa: 'a b c d e f g', tr: 'a b c d e f g', gap: null };
  assert.deepEqual(C.kindsOf(long), ['m', 't', 'b', 'h']);
  // writing and speaking from the Polish are now the translation
  for (const p of P) assert.ok(!C.kindsOf(p).some((k) => C.RETIRED.includes(k)), p.id);
  // a phrase with a question: answering it aloud, instead of the other
  // spoken cards
  const asked = { ...P[3], id: 'w9', question: { fa: 'چی می‌خوری؟', words: ['نون'] } };
  assert.deepEqual(C.kindsOf(asked).filter((k) => C.SPOKEN.includes(k)), ['q']);
});

test('a spoken card for every phrase of up to six words', () => {
  const n = { a: 0, u: 0 };
  const gap = { i: 1 };
  for (let i = 0; i < 3000; i++) n[C.spokenKind({ id: 'w' + (1744532337110 + i * 7), fa: 'a b c', gap })] += 1;
  assert.equal(n.a + n.u, 3000);
  assert.ok(n.a > 700 && n.u > 700, JSON.stringify(n));
  // no gap card aloud for a sentence longer than five words
  for (let i = 0; i < 300; i++) assert.equal(C.spokenKind({ id: 'x' + i, fa: 'a b c d e f', gap }), 'a');
  for (let i = 0; i < 300; i++) assert.equal(C.spokenKind({ id: 'x' + i, fa: 'a b c d e f g', gap }), null);
  // the same on every device
  assert.equal(C.spokenKind(P[0]), 'u');
  assert.equal(C.spokenKind({ ...P[1], gap: null }), 'a');
});

test('at most one typed card, for a phrase of up to three words: a third spelling, fewer reading', () => {
  const n = { r: 0, z: 0, null: 0 };
  for (let i = 0; i < 3000; i++) n[C.typedKind({ id: 'w' + (1744532337110 + i * 7), fa: 'a b c' })] += 1;
  assert.ok(n.z > 900 && n.z < 1100 && n.r > 580 && n.r < 750, JSON.stringify(n));
  assert.equal(C.typedKind({ id: 'a1', fa: 'a b c d' }), null);
  // the same on every device
  assert.equal(C.typedKind({ id: 'a1', fa: 'a' }), null);
  assert.equal(C.typedKind({ id: 'w4', fa: 'a' }), 'r');
  assert.equal(C.typedKind({ id: 'w5', fa: 'a' }), 'z');
});

test('one heard card for every phrase: its question, a dictation or its meaning', () => {
  const n = { h: 0, d: 0 };
  for (let i = 0; i < 3000; i++) n[C.listenKind({ id: 'w' + (1744532337110 + i * 7), fa: 'a b c' })] += 1;
  assert.ok(n.d > 900 && n.d < 1100, JSON.stringify(n));
  for (let i = 0; i < 300; i++) {
    assert.equal(C.listenKind({ id: 'x' + i, fa: 'a b' }), 'h');
    assert.equal(C.listenKind({ id: 'x' + i, fa: 'a b c d e f g h i' }), 'h');
    assert.equal(C.listenKind({ id: 'x' + i, fa: 'a b c', question: {} }), 'o');
    assert.notEqual(C.listenKind({ id: 'x' + i, fa: 'a b c', question: { fa: 'چای شیرینه یا تلخ؟' } }), 'o');
  }
});

test('a heard card kept back does not come, new or due', () => {
  const cards = {};
  for (const k of ['m', 't']) cards['w4.' + k] = SRS.answer(SRS.newCard('w4.' + k), SRS.EASY, NOW - 2 * DAY, SRS.DEFAULTS);
  cards['w3.h'] = { ...SRS.answer(SRS.newCard('w3.h'), SRS.EASY, NOW - 90 * DAY, SRS.DEFAULTS) };
  const ids = (hide) => {
    const q = C.queues(P, cards, { ...SETTINGS, hide }, DAY0, NOW);
    return q.fresh.concat(q.review).map((c) => c.id).filter((id) => id.endsWith('.h'));
  };
  assert.deepEqual(ids(undefined).sort(), ['w3.h', 'w4.h']);
  assert.deepEqual(ids((p, k) => k === 'h'), []);
});

test('the answers to a question heard: the phrase and its three wrong ones', () => {
  const wrong = [['x', 'ks'], ['y', 'igrek'], ['z', 'zet']];
  const { options, right } = C.choices('o', { ...P[0], question: { wrong } }, P);
  assert.equal(options.length, 4);
  assert.deepEqual(options[right], { fa: P[0].fa, tr: P[0].tr });
});

test('card numbers for the review log', () => {
  assert.equal(C.cardNumber('a1744532337110.m'), 174453233711000);
  assert.equal(C.cardNumber('w1744532337110.k'), 174453233711005);
  assert.equal(C.cardNumber('w1744532337110.z'), 174453233711006);
  assert.equal(C.cardNumber('w1744532337110.q'), 174453233711010);
  assert.equal(C.cardNumber('w1744532337110.o'), 174453233711013);
});

test('a phrase starts with m; the others follow one a day, those that ask most first', () => {
  let q = C.queues(P, {}, SETTINGS, DAY0, NOW);
  assert.deepEqual(q.fresh.map((c) => c.id.split('.')[1]), ['m', 'm', 'm', 'm', 'm']);
  assert.ok(q.fresh.every((c) => c.start));
  const orderOf = (id) => {
    const cards = { [id + '.m']: C.answer(SRS.newCard(id + '.m'), SRS.EASY, NOW - DAY) };
    const order = [];
    for (let d = 0; d < 9; d++) {
      const t = NOW + d * DAY;
      const next = () => C.queues(P, cards, SETTINGS, DAY0, t).fresh.filter((c) => c.id.startsWith(id + '.'));
      const now = next();
      if (!now.length) break;
      assert.equal(now.length, 1);
      assert.ok(!now[0].start);
      order.push(now[0].id.split('.')[1]);
      cards[now[0].id] = C.answer(SRS.newCard(now[0].id), SRS.GOOD, t);
      // no other card of the phrase the same day
      assert.deepEqual(next(), []);
    }
    return order.join('');
  };
  assert.equal(orderOf('a1'), 'thug');
  assert.equal(orderOf('w4'), 'thurg');
});

test('new exercises mix: recall, others that ask much, and easier ones', () => {
  const Q = Array.from({ length: 30 }, (_, i) => ({ ...P[1], id: 'y' + i }));
  const done = (id, kinds) => kinds.map((k) => [id + '.' + k, C.answer(SRS.newCard(id + '.' + k), SRS.EASY, NOW - DAY)]);
  // ten phrases wait for each: t, h, and b
  const cards = Object.fromEntries(Q.flatMap((p, i) =>
    done(p.id, i < 10 ? ['m'] : i < 20 ? ['m', 't'] : C.kindsOf(p).filter((k) => k !== 'b' && k !== 'g'))));
  const six = C.queues(Q, cards, { ...SETTINGS, newExercises: 6 }, DAY0, NOW).fresh.map((c) => c.id.split('.')[1]);
  assert.deepEqual(six.map((k) => (C.HEARD.includes(k) ? 'heard' : k)).sort(), ['b', 'heard', 'heard', 't', 't', 't']);
});

test('a new card answered right skips the steps of its first day', () => {
  const mid = () => 0.5;
  const known = C.answer(SRS.newCard('a1.m'), C.grade('m', 'right', 4, SRS.newCard('a1.m'), 2), NOW, SRS.DEFAULTS, mid);
  assert.equal(known.type, 'review');
  assert.ok(known.interval >= 7, String(known.interval));
  assert.equal(C.answer(SRS.newCard('a1.t'), SRS.GOOD, NOW).type, 'review');
  assert.equal(C.answer(SRS.newCard('a1.m'), SRS.AGAIN, NOW).type, 'learning');
  assert.equal(C.answer(SRS.newCard('a1.t'), SRS.HARD, NOW).type, 'learning');
  // a card already in its steps goes on with them
  const step = C.answer(SRS.newCard('a1.m'), SRS.AGAIN, NOW);
  assert.equal(C.answer(step, SRS.GOOD, NOW + 60000).type, 'learning');
});

test('a card always rated Hard leaves its steps', () => {
  let c = C.answer(SRS.newCard('a1.t'), SRS.HARD, NOW);
  let t = c.due;
  let n = 1;
  for (; c.type === 'learning' && n < 10; n++) {
    c = C.answer(c, SRS.HARD, t);
    assert.ok(c.due > t);
    t = c.due;
  }
  assert.equal(n, 3);
  assert.equal(c.type, 'review');
  assert.ok(c.interval >= 1);
  const lapsed = C.answer({ ...c }, SRS.AGAIN, t);
  assert.equal(lapsed.type, 'relearning');
  assert.equal(C.answer(lapsed, SRS.HARD, lapsed.due).type, 'review');
});

test('two daily limits: new phrases and new exercises', () => {
  const cards = {};
  for (const p of P) cards[p.id + '.m'] = SRS.answer(SRS.newCard(p.id + '.m'), SRS.EASY, NOW - DAY, SRS.DEFAULTS);
  const q = C.queues(P, cards, { ...SETTINGS, newExercises: 4 }, { items: 0, exercises: 1 }, NOW);
  assert.equal(q.fresh.length, 3);
  // one for each phrase started
  assert.equal(q.waiting.exercises, 5);
});

test('a kind switched off: its cards do not come, and the next one waits for the base of its base', () => {
  const q = C.queues(P, {}, { ...SETTINGS, kinds: ['t', 'r'] }, DAY0, NOW);
  // m off: each phrase starts with t, r waits for it
  assert.deepEqual(q.fresh.map((c) => c.id.split('.')[1]), ['t', 't', 't', 't', 't']);
});

test('answers to pick from: four different, one right', () => {
  for (const kind of ['m', 't', 'g']) {
    for (const p of P) {
      const { options, right } = C.choices(kind, p, P);
      assert.equal(options.length, 4, kind + ' ' + p.id);
      const text = options.map((o) => o.pl || o.fa || o.tr);
      assert.equal(new Set(text).size, 4, kind + ' ' + text);
      if (kind === 'm') assert.equal(options[right].pl, p.pl);
      if (kind === 't') assert.equal(options[right].fa, p.fa);
    }
  }
});

test('tiles: the words of the sentence and two more, no punctuation or capital', () => {
  const t = C.tiles(P[1], P);
  assert.equal(t.tiles.length, 5);
  assert.ok(t.tiles.every((x) => !/[.؟?!]$/.test(x.fa) && x.tr === x.tr.toLowerCase()));
  assert.ok(C.tilesRight(t, t.answer, P[1]));
  assert.ok(!C.tilesRight(t, t.answer.slice().reverse(), P[1]));
});

test('ratings', () => {
  const fresh = SRS.newCard('x');
  const review = { ...fresh, type: 'review' };
  assert.equal(C.grade('m', 'wrong', 2, review, 3), SRS.AGAIN);
  assert.equal(C.grade('t', 'nearly', 2, review, 3), SRS.HARD);
  assert.equal(C.grade('m', 'right', 2, review, 3), SRS.EASY);
  // the meaning right the first time: known, unless it took long
  assert.equal(C.grade('m', 'right', 12, fresh, 3), SRS.EASY);
  assert.equal(C.grade('m', 'right', 40, fresh, 3), SRS.HARD);
  // others picked right the first time: may be a guess, never Easy
  assert.equal(C.grade('g', 'right', 2, fresh, 3), SRS.GOOD);
  // recalled, or picked after asking for the hint
  assert.equal(C.grade('t', 'right', 2, fresh, 3), SRS.EASY);
  assert.equal(C.grade('t', 'right', 60, review, 3), SRS.GOOD);
  assert.equal(C.grade('t', 'hint', 2, review, 3), SRS.HARD);
  // the translation of a long phrase is picked
  assert.ok(C.recalled({ fa: 'a b c d e f' }) && !C.recalled({ fa: 'a b c d e f g' }));
  assert.equal(C.grade('t', 'right', 2, fresh, 7), SRS.GOOD);
  assert.equal(C.grade('t', 'right', 2, review, 7), SRS.EASY);
  assert.equal(C.grade('t', 'right', 60, review, 7), SRS.HARD);
  assert.equal(C.grade('m', 'right', 40, review, 3), SRS.HARD);
  assert.equal(C.grade('t', 'override', 2, review, 3), SRS.GOOD);
  // typed: the time to the first letter, never Hard for being slow
  assert.equal(C.grade('r', 'right', 6, fresh, 2), SRS.EASY);
  assert.equal(C.grade('z', 'right', 7.5, review, 2), SRS.EASY);
  assert.equal(C.grade('r', 'right', 60, review, 2), SRS.GOOD);
  assert.equal(C.grade('z', 'nearly', 2, review, 2), SRS.HARD);
  // spoken: the time until speaking starts, never Hard for being slow
  assert.equal(C.grade('a', 'right', 5, fresh, 3), SRS.EASY);
  assert.equal(C.grade('q', 'right', 30, review, 3), SRS.GOOD);
  assert.equal(C.grade('u', 'nearly', 2, review, 3), SRS.HARD);
  assert.equal(C.grade('a', 'override', 2, review, 3), SRS.GOOD);
  assert.throws(() => C.choices('r', P[0], P));
});

test('phrases to come first: before the other new ones, also from a level switched off', () => {
  const { PHRASES } = require('../data/phrases.js');
  const b2 = PHRASES.find((p) => p.level === 'B2').id;
  const a1 = PHRASES.filter((p) => p.level === 'A1').pop().id;
  const q = C.queues(PHRASES, {}, { ...SETTINGS, first: [b2, a1] }, { items: 0, exercises: 0 }, 1e12);
  assert.deepEqual(q.fresh.slice(0, 2).map((c) => C.splitId(c.id).phrase), [b2, a1]);
  assert.equal(q.fresh.length, SETTINGS.newPhrases);
});
