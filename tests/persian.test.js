const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../persian.js');

test('fold: the usual ways of typing a letter', () => {
  assert.equal(P.fold('Cheshm'), 'cešm');
  assert.equal(P.fold('češm'), 'cešm');
  assert.equal(P.fold('khoob'), 'xoob');
  assert.equal(P.fold('ghaza'), 'qaza');
  assert.equal(P.fold('zhāle'), 'žāle');
  assert.equal(P.fold('baad'), 'bād');
  assert.equal(P.fold("ma'ruf"), 'maruf');
  assert.equal(P.fold('maʼruf'), 'maruf');
  assert.equal(P.fold('ketāb-e man'), 'ketābe man');
  assert.equal(P.fold('  Salām,  hālet cetore? '), 'salām hālet cetore');
  assert.equal(P.fold('xúbi'), 'xubi');
});

test('loose: what an answer may get wrong and be nearly right', () => {
  assert.equal(P.loose('morabbi'), P.loose('morabi'));
  assert.equal(P.loose('bāzār'), P.loose('bazar'));
  assert.equal(P.loose('rowšan'), P.loose('rošan'));
  assert.notEqual(P.loose('dast'), P.loose('dars'));
});

test('normalizeScript: Arabic letters, vowel marks and half-spaces', () => {
  assert.equal(P.normalizeScript('مي‌كنم'), P.normalizeScript('میکنم'));
  assert.equal(P.normalizeScript('می کنم'), P.normalizeScript('می‌کنم'));
  assert.equal(P.normalizeScript('کِتاب'), 'کتاب');
  assert.equal(P.normalizeScript('سلام!'), 'سلام');
});

test('bareToken keeps the word without its punctuation', () => {
  assert.equal(P.bareToken('شستم.'), 'شستم');
  assert.equal(P.bareToken('Ciye?'), 'Ciye');
  assert.equal(P.bareToken('سلام،'), 'سلام');
});

test('tokens: a word that is only "and" belongs to the word before', () => {
  assert.deepEqual(P.tokens('گرم و نرم'), ['گرم و', 'نرم']);
  assert.deepEqual(P.tokens('garmo narm'), ['garmo', 'narm']);
  assert.deepEqual(P.tokens('دولت و ملت'), ['دولت و', 'ملت']);
  assert.deepEqual(P.tokens('Dowlat va mellat'), ['Dowlat va', 'mellat']);
  assert.deepEqual(P.tokens('  سرم   درد می‌کنه. '), ['سرم', 'درد', 'می‌کنه.']);
});

test('misreadings: one token misread, never the right reading', () => {
  for (let k = 0; k < 50; k++) {
    const m = P.misreadings('Bāyad beheš begam.', 3, Math.random, 'باید بهش بگم.');
    assert.equal(m.length, 3);
    assert.equal(new Set(m.map(P.fold)).size, 3);
    for (const x of m) {
      assert.notEqual(P.fold(x), P.fold('Bāyad beheš begam.'));
      const diff = x.split(' ').filter((t, i) => t !== 'Bāyad beheš begam.'.split(' ')[i]);
      assert.equal(diff.length, 1, x);
      assert.ok(x.endsWith('.'));
      assert.ok(x.startsWith('B'));
    }
  }
});

test('misreadings follow the letters of the script', () => {
  // ه is not ح: no h swapped for x or j
  assert.ok(!P.tokenMistakes('beheš', 'بهش').some((m) => /[xj]/.test(m)));
  // ص is not س: no s swapped for š
  assert.ok(!P.tokenMistakes('sabr', 'صبر').includes('šabr'));
  assert.ok(P.tokenMistakes('pust', 'پوست').includes('pušt'));
  // short vowels, and و and ی read otherwise
  assert.ok(P.tokenMistakes('dast', 'دست').includes('dost'));
  assert.ok(P.tokenMistakes('pust', 'پوست').includes('post'));
  assert.ok(P.tokenMistakes('šir', 'شیر').includes('šer'));
  // the first letter stays
  assert.ok(P.tokenMistakes('bāzār', 'بازار').every((m) => m.startsWith('b')));
});
