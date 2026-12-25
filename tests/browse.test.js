const test = require('node:test');
const assert = require('node:assert/strict');
const B = require('../browse.js');
const { PHRASES } = require('../data/phrases.js');

const BY_ID = new Map(PHRASES.map((p) => [p.id, p]));
const ids = (q) => B.find(PHRASES, q).map((p) => p.id);

test('a phrase is found by its Persian, transcription or Polish, however typed', () => {
  const nurse = 'w1744532378919'; // مامانم پرستاره. Māmānam parastāre. Moja mama jest pielęgniarką.
  for (const q of ['پرستار', 'مامانم پرستاره', 'parastar', 'Parastāre.', 'pielęgniarką', 'PIELEGNIARKA', 'چیکاره']) {
    assert.ok(ids(q).includes(nurse), q);
  }
  assert.ok(ids('آسونه').length > 0 && ids('اسونه').length === ids('آسونه').length);
  assert.deepEqual(ids('qqqq'), []);
  assert.equal(ids('').length, PHRASES.length);
  assert.equal(ids(' . ').length, PHRASES.length);
  assert.ok(ids('zolty').length > 0, 'żółty');
});

test('reports: those that stand, newest first, with whether the phrase has changed', () => {
  const [a, b, c, d] = PHRASES;
  const notes = {
    [a.id]: [10, 'x', true, 'm', B.print(a)],
    [b.id]: [30, 'y', true, '', 'old'],
    [c.id]: [20, 'z', false, '', B.print(c)],
    gone: [40, 'w', true, '', ''],
  };
  assert.deepEqual(B.reports(notes, BY_ID).map((r) => [r.phrase.id, r.text, r.changed]), [[b.id, 'y', true], [a.id, 'x', false]]);
  assert.deepEqual(B.reports(undefined, BY_ID), []);
  // dealt with: that report goes, a later one stands
  const left = (time) => B.reports(notes, BY_ID, { [b.id]: time }).map((r) => r.phrase.id);
  assert.deepEqual([left(29), left(30), left(31)], [[b.id, a.id], [a.id], [a.id]]);
  assert.notEqual(B.print(d), B.print({ ...d, pl: d.pl + '!' }));
});

test('the errors dealt with are of phrases there are, with a time', () => {
  const { FIXED } = require('../data/fixed.js');
  for (const [id, time] of Object.entries(FIXED)) assert.ok(BY_ID.has(id) && time > Date.parse('2026-12-01'), id);
});

test('words asked for: listed until they are added, their phrases then come first', () => {
  const wishes = { w1: [10, 'čatr', '', true], w2: [30, 'šir', 'lew', true], w3: [20, 'x', '', false] };
  const added = { w1: ['p1', 'p2'], w3: ['p3'] };
  assert.deepEqual(B.wanted(wishes, {}).map((w) => w.id), ['w2', 'w1']);
  assert.deepEqual(B.wanted(wishes, added), [{ id: 'w2', at: 30, word: 'šir', note: 'lew' }]);
  assert.deepEqual(B.firstOnes({ p9: [5, true], p8: [6, false] }, wishes, added), ['p9', 'p1', 'p2']);
  assert.deepEqual([B.wanted(undefined), B.firstOnes(undefined, undefined)], [[], []]);
  for (const ids of Object.values(require('../data/fixed.js').ADDED)) for (const id of ids) assert.ok(BY_ID.has(id), id);
});
