const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../level.js');
const C = require('../cards.js');
const SYNC = require('../sync.js');
const { PHRASES } = require('../data/phrases.js');

const LEVEL_OF = new Map(PHRASES.map((p) => [p.id, p.level]));
const levelOf = (id) => LEVEL_OF.get(id);
const of = (level, n, from = 0) => PHRASES.filter((p) => p.level === level).slice(from, from + n);
// first answers to the meaning of phrases, one a minute
const firsts = (list, right, at = 1000) => list.map((p, i) => [0, at + i, right(i) ? 3 : 1, 0, 5000, p.id + '.m', '']);
const LEFT = { A1: 200, A2: 800, B1: 700, B2: 300 };
const mix = (log, place = null, on = L.LEVELS) => L.shares(L.estimate(log, place, levelOf), on, LEFT);
const est = (a1, a2, b1, b2) => ({ A1: { known: a1 }, A2: { known: a2 }, B1: { known: b1 }, B2: { known: b2 } });
const total = (s) => Object.values(s).reduce((a, x) => a + x, 0);

test('with nothing known yet, only the first level comes', () => {
  assert.deepEqual(mix([]), { A1: 1, A2: 0, B1: 0, B2: 0 });
  assert.deepEqual(mix([], null, ['A2', 'B1']), { A2: 1, B1: 0 });
  assert.deepEqual(mix([], null, []), {});
});

test('the more of a level is known at first sight, the more comes of the next', () => {
  const a1 = of('A1', 30);
  const some = mix(firsts(a1, (i) => i % 4 > 0));
  const all = mix(firsts(a1, () => true));
  const few = mix(firsts(a1, (i) => i % 2 > 0));
  assert.equal(few.A1, 1);
  assert.ok(some.A1 > 0.3 && some.A2 > 0 && some.A1 + some.A2 > 0.99, JSON.stringify(some));
  assert.ok(all.A1 > 0 && all.A1 < some.A1 && all.A2 > 0.5 && all.B1 > 0, JSON.stringify(all));
  for (const s of [some, all, few]) assert.ok(Math.abs(total(s) - 1) < 1e-9);
  // and it goes back when the next level proves hard
  const hard = mix(firsts(a1, () => true).concat(firsts(of('A2', 20), (i) => i % 3 === 0, 2000)));
  assert.ok(hard.A2 > 0.85 && hard.B1 === 0, JSON.stringify(hard));
});

test('levels known alike are shared by what is left of each', () => {
  const s = L.shares(est(0.9, 0.9, 0.9, 0.9), L.LEVELS, LEFT);
  for (const l of L.LEVELS) assert.ok(Math.abs(s[l] - LEFT[l] / 2000) < 1e-9, JSON.stringify(s));
  // one not known yet gets more for its size than one that is
  const b2 = L.shares(est(0.9, 0.9, 0.9, 0.5), L.LEVELS, LEFT);
  assert.ok(b2.B2 > s.B2 && b2.B2 < 2 * s.B2, JSON.stringify(b2));
  // a level used up gets nothing, and does not hold up the next one
  assert.deepEqual(L.shares(est(0.3, 0.3, 0, 0), L.LEVELS, { ...LEFT, A1: 0 }), { A1: 0, A2: 1, B1: 0, B2: 0 });
  assert.equal(total(L.shares(est(1, 1, 1, 1), L.LEVELS, { A1: 0, A2: 0, B1: 0, B2: 0 })), 1);
});

test('an estimate somewhat off does not send all the phrases to one level', () => {
  const at = [0.89, 0.85, 0.89, 0.92];
  const s = L.shares(est(...at), L.LEVELS, LEFT);
  for (let i = 0; i < 4; i++) {
    for (const off of [-0.1, 0.08]) {
      const e = L.shares(est(...at.map((x, j) => (i === j ? x + off : x))), L.LEVELS, LEFT);
      for (const l of L.LEVELS) assert.ok(Math.abs(e[l] - s[l]) < 0.2 && e[l] > 0.04, JSON.stringify([s, e]));
    }
  }
});

test('guessing one in four is not knowing', () => {
  const e = L.estimate(firsts(of('A1', 28), (i) => i % 4 === 0), null, levelOf);
  assert.ok(e.A1.known < 0.1, String(e.A1.known));
});

test('only the first answer to a phrase counts', () => {
  const log = firsts(of('A1', 10), () => true);
  const later = log.map((r) => [r[0], r[1] + 500, 1, 1, r[4], r[5], '']).concat(log.map((r) => [r[0], r[1] + 900, 1, 0, 5000, r[5].replace('.m', '.t'), '']));
  assert.deepEqual(L.estimate(log.concat(later), null, levelOf), L.estimate(log, null, levelOf));
});

function check(known, on = L.LEVELS) {
  const answers = [];
  for (let l; (l = L.checkNext(answers, on)); ) {
    answers.push({ level: l, value: known(l, answers.length) });
    assert.ok(answers.length <= 32);
  }
  return answers;
}

test('the check: short where it is clear, over at the first level that is too hard', () => {
  assert.equal(check(() => 0).length, 5);
  assert.equal(check(() => 1).length, 20);
  assert.equal(check((l, i) => (i % 3 ? 1 : 0)).length, 32);
  const a = check((l, i) => (l === 'A1' ? 1 : l === 'A2' ? i % 2 : 0));
  assert.deepEqual(L.checkResult(a, 7), { at: 7, r: { A1: [5, 5], A2: [4, 8], B1: [0, 5] } });
  assert.deepEqual([...new Set(check(() => 1, ['A2', 'B2']).map((x) => x.level))], ['A2', 'B2']);
});

test('the check sets the levels, and what came before it counts half', () => {
  const place = L.checkResult(check((l) => (l === 'A1' || l === 'A2' ? 1 : 0)), 5000);
  const s = mix([], place);
  assert.ok(s.A1 < 0.15 && s.A2 > 0.2 && s.B1 > 0.4 && s.B2 === 0, JSON.stringify(s));
  const known = (right) => L.estimate(firsts(of('A1', 20), right), place, levelOf).A1.known;
  assert.ok(known(() => true) > 0.9 && known(() => false) < 0.5, 'both the check and the phrases before it');
  const one = (log) => L.estimate(log, place, levelOf).B1.known;
  const wrong = () => false;
  assert.ok(one(firsts(of('B1', 4), wrong, 1000)) > one(firsts(of('B1', 4), wrong, 6000)));
  // the answers after it take over
  const after = mix(firsts(of('A2', 25), (i) => i % 3 === 0, 6000), place);
  assert.ok(after.A2 > 0.8, JSON.stringify(after));
});

test('new phrases come in the given shares, also as they are started', () => {
  const shares = { A1: 0.1, A2: 0.6, B1: 0.3, B2: 0 };
  const started = new Set();
  const n = { A1: 0, A2: 0, B1: 0, B2: 0 };
  for (let i = 0; i < 100; i++) {
    const o = C.newOrder(PHRASES, shares, 5, (p) => started.has(p.id));
    assert.equal(o.size, PHRASES.length);
    const p = PHRASES.filter((x) => !started.has(x.id)).reduce((a, b) => (o.get(a.id) < o.get(b.id) ? a : b));
    started.add(p.id);
    n[p.level] += 1;
  }
  assert.ok(Math.abs(n.A1 - 10) <= 2 && Math.abs(n.A2 - 60) <= 3 && Math.abs(n.B1 - 30) <= 3 && !n.B2, JSON.stringify(n));
});

test('a level used up gives its places to the nearest one; a level switched off stays away', () => {
  const o = C.newOrder(PHRASES, { A2: 1, B1: 0 }, 5, (p) => p.level === 'A2');
  const next = PHRASES.filter((p) => o.has(p.id) && p.level !== 'A2');
  assert.ok(next.length && next.every((p) => p.level === 'B1'));
  assert.ok(PHRASES.filter((p) => p.level === 'A1').every((p) => !o.has(p.id)));
  const q = C.queues(PHRASES, {}, { kinds: C.KINDS, newPhrases: 10, newExercises: 20, seed: 1, shares: { A2: 1 } }, { items: 0, exercises: 0 }, 1e12);
  assert.equal(q.fresh.length, 10);
  assert.ok(q.fresh.every((c) => levelOf(C.splitId(c.id).phrase) === 'A2'));
});

test('sync keeps the last check', () => {
  const s = (place, more = {}) => ({ cards: {}, log: [], settings: {}, day: {}, place, ...more });
  const a = { at: 1, r: {} };
  const b = { at: 2, r: {} };
  assert.equal(SYNC.mergeProgress(s(a), s(b)).place, b);
  assert.equal(SYNC.mergeProgress(s(b), s(null)).place, b);
  assert.equal(SYNC.mergeProgress(s(undefined), s(a)).place, a);
  // erased after it was made
  assert.equal(SYNC.mergeProgress(s(null, { gen: 'x', genAt: 5 }), s(b)).place, null);
});
