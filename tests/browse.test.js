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
  assert.notEqual(B.print(d), B.print({ ...d, pl: d.pl + '!' }));
});
