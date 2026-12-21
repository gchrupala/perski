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

test('looseScript: also without the hamze and the madda', () => {
  assert.equal(P.looseScript('آسان'), P.looseScript('اسان'));
  assert.equal(P.looseScript('مسئله'), P.looseScript('مسیله'));
  assert.equal(P.looseScript('مؤدب'), P.looseScript('مودب'));
  assert.notEqual(P.looseScript('سرد'), P.looseScript('صرد'));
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

test('numberWords: numbers as written in words', () => {
  assert.equal(P.numberWords(7), 'هفت');
  assert.equal(P.numberWords(10), 'ده');
  assert.equal(P.numberWords(15), 'پانزده');
  assert.equal(P.numberWords(24), 'بیست و چهار');
  assert.equal(P.numberWords(105), 'صد و پنج');
  assert.equal(P.numberWords(1400), 'هزار و چهارصد');
  assert.equal(P.numberWords(2026), 'دو هزار و بیست و شش');
});

test('spoken: digits, the object marker and colloquial numbers as the phrases write them', () => {
  const same = (heard, phrase) => assert.equal(P.normalizeScript(P.spoken(heard)), P.normalizeScript(P.spoken(phrase)), heard);
  same('ساعت ۱۰ می‌بینمت', 'ساعت ده می‌بینمت.');
  same('۲۴', 'بیست و چهار');
  same('ماشین رو شستی', 'ماشینو شستی؟');
  same('ماشین را شستی', 'ماشینو شستی؟');
  same('دیروز علی را دیدم', 'دیروز علی‌رو دیدم.');
  same('می‌خواد گربه رو بگیره', 'می‌خواد گربه‌رو بگیره.');
  same('چار تا', 'چهار تا');
  same('یه ساعت', 'یک ساعت');
  assert.notEqual(P.normalizeScript(P.spoken('ساعت ۱۱')), P.normalizeScript(P.spoken('ساعت ده')));
});
