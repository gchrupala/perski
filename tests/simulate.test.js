// Thirty days of practice with all the phrases, every answer right, and
// with some answers wrong: the daily limits hold, every kind comes, and
// nothing breaks.
const test = require('node:test');
const assert = require('node:assert/strict');
const SRS = require('../srs.js');
const C = require('../cards.js');
const { PHRASES } = require('../data/phrases.js');

const BY_ID = new Map(PHRASES.map((p) => [p.id, p]));
const START = new Date(2026, 11, 7, 9, 0).getTime();
const MIN = 60000;

function simulate(days, wrongEvery) {
  const settings = { shares: { A1: 0.1, A2: 0.5, B1: 0.3, B2: 0.1 }, kinds: C.KINDS, newPhrases: 10, newExercises: 20, seed: 5 };
  const cards = {};
  const seen = new Set();
  const perDay = [];
  let rng = C.seeded(9);
  let n = 0;
  for (let d = 0; d < days; d++) {
    let now = START + d * 86400000;
    const day = { items: 0, exercises: 0 };
    let last = null;
    let answered = 0;
    for (let k = 0; k < 400; k++) {
      const q = C.queues(PHRASES, cards, settings, day, now);
      const c = C.pickNext(q, last, rng);
      if (!c) break;
      const { phrase, kind } = C.splitId(c.id);
      const p = BY_ID.get(phrase);
      if ('mtgho'.includes(kind)) C.choices(kind, p, PHRASES, rng);
      if (kind === 'b' || kind === 'd') C.tiles(p, PHRASES, rng);
      const before = cards[c.id] || SRS.newCard(c.id);
      if (before.type === 'new') {
        if (c.start) day.items += 1;
        else day.exercises += 1;
      }
      n += 1;
      const outcome = wrongEvery && n % wrongEvery === 0 ? 'wrong' : 'right';
      cards[c.id] = C.answer(before, C.grade(kind, outcome, 4, before, C.tokenCount(p)), now, SRS.DEFAULTS, rng);
      seen.add(kind);
      last = phrase;
      answered += 1;
      now += (c.due > now ? c.due - now : 0) + 0.5 * MIN;
    }
    assert.ok(day.items <= 10 && day.exercises <= 20, `day ${d}: ${day.items} new, ${day.exercises} exercises`);
    perDay.push(answered);
  }
  return { seen, perDay, cards };
}

test('thirty days, every answer right', () => {
  const { seen, perDay, cards } = simulate(30, 0);
  assert.deepEqual([...seen].sort(), C.KINDS.filter((k) => !C.RETIRED.includes(k)).sort());
  assert.ok(perDay.every((x) => x < 400), String(perDay));
  // 10 new phrases a day: about 300 started
  const started = new Set(Object.keys(cards).map((id) => C.splitId(id).phrase));
  assert.ok(started.size >= Math.min(PHRASES.length, 250), String(started.size));
});

test('thirty days, one answer in five wrong', () => {
  const { seen } = simulate(30, 5);
  assert.deepEqual([...seen].sort(), C.KINDS.filter((k) => !C.RETIRED.includes(k)).sort());
});
