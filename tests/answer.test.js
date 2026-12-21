const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../answer.js');

test('a typed transcription that is right', () => {
  assert.equal(A.check('saram dard mikone', ['Saram dard mikone.']), 'right');
  assert.equal(A.check('Saram dard mikone.', ['Saram dard mikone.']), 'right');
  assert.equal(A.check('cheshmash abiye', ['Cešmāš ābiye.']), 'nearly');
  assert.equal(A.check('cheshmaash aabiye', ['Cešmāš ābiye.']), 'right');
  assert.equal(A.check('češmāš ābiye', ['Cešmāš ābiye.']), 'right');
  assert.equal(A.check('maʼruf', ["ma'ruf"]), 'right');
  assert.equal(A.check('maruf', ["ma'ruf"]), 'right');
  assert.equal(A.check('ketab-e man', ['ketābe man']), 'nearly');
});

test('nearly right: ā, doubled consonants, ow and ey', () => {
  assert.equal(A.check('morabi', ['morabbi']), 'nearly');
  assert.equal(A.check('roshan', ['rowšan']), 'nearly');
  assert.equal(A.check('bazar', ['bāzār']), 'nearly');
});

test('wrong answers', () => {
  assert.equal(A.check('saram dard mikonam', ['Saram dard mikone.']), 'wrong');
  assert.equal(A.check('', ['salām']), 'wrong');
  assert.equal(A.check('dast', ['dars']), 'wrong');
});

test('answers counted as right before also count', () => {
  assert.equal(A.check('dandān', ['dandun']), 'wrong');
  assert.equal(A.check('dandān', ['dandun', 'dandān']), 'right');
});

test('a typed Persian script: spaces, half-spaces and punctuation do not count', () => {
  assert.equal(A.checkScript('سرم درد میکنه', ['سرم درد می‌کنه.']), 'right');
  assert.equal(A.checkScript('سرم درد می کنه؟', ['سرم درد می‌کنه.']), 'right');
  assert.equal(A.checkScript('كتاب', ['کتاب']), 'right');
  assert.equal(A.checkScript('کِتاب', ['کتاب']), 'right');
});

test('a typed Persian script: nearly right without the hamze or madda, wrong otherwise', () => {
  assert.equal(A.checkScript('اسان', ['آسان']), 'nearly');
  assert.equal(A.checkScript('مسیله', ['مسئله']), 'nearly');
  assert.equal(A.checkScript('صرد', ['سرد']), 'wrong');
  assert.equal(A.checkScript('سرت', ['سرم']), 'wrong');
  assert.equal(A.checkScript('', ['سلام']), 'wrong');
  assert.equal(A.checkScript('salām', ['سلام']), 'wrong');
  assert.equal(A.checkScript('دندان', ['دندون', 'دندان']), 'right');
});

test('said aloud: the whole phrase, numbers and the object marker as heard', () => {
  assert.equal(A.checkSaid('ساعت ۱۰ میام', ['ساعت ده میام.']), 'right');
  assert.equal(A.checkSaid('کتاب را خوندم', ['کتابو خوندم.']), 'right');
  assert.equal(A.checkSaid('خونه رو دیدم', ['خونه‌رو دیدم.']), 'right');
  assert.equal(A.checkSaid('اسونه', ['آسونه.']), 'nearly');
  assert.equal(A.checkSaid('سرم درد می کنه', ['سرم درد می‌کنه.']), 'right');
  assert.equal(A.checkSaid('سرم درد میکنم', ['سرم درد می‌کنه.']), 'wrong');
  assert.equal(A.checkSaid('', ['سرم درد می‌کنه.']), 'wrong');
});

test('a gap filled aloud: the whole sentence, the word, or the word with some of the sentence', () => {
  const s = 'ساعت ده میام.';
  assert.equal(A.checkGapSaid('ساعت ده میام', s, 'ده'), 'right');
  assert.equal(A.checkGapSaid('۱۰', s, 'ده'), 'right');
  assert.equal(A.checkGapSaid('ساعت ده', s, 'ده'), 'right');
  assert.equal(A.checkGapSaid('ساعت', s, 'ده'), 'wrong');
  assert.equal(A.checkGapSaid('ساعت نه میام', s, 'ده'), 'wrong');
  // the word, in a sentence that is not this one
  assert.equal(A.checkGapSaid('فردا ساعت ده میام', s, 'ده'), 'nearly');
});

test('a question answered aloud', () => {
  const q = 'کجات درد می‌کنه؟';
  assert.equal(A.checkAnswerSaid('سرم', q, ['سرم'], ['سرم درد می‌کنه.']), 'right');
  assert.equal(A.checkAnswerSaid('سرم درد می‌کنه', q, ['سرم'], ['سرم درد می‌کنه.']), 'right');
  assert.equal(A.checkAnswerSaid('کجات درد میکنه', q, ['سرم'], ['سرم درد می‌کنه.']), 'wrong');
  assert.equal(A.checkAnswerSaid('دستم', q, ['سرم'], ['سرم درد می‌کنه.']), 'wrong');
  // ways to say a word
  assert.equal(A.checkAnswerSaid('زمستان', 'کی برف میاد؟', ['زمستون/زمستان']), 'right');
  // a question with options: one option, and the right one
  const o = 'چایی داغه یا سرده؟';
  assert.equal(A.checkAnswerSaid('داغه', o, ['داغ', '!سرد']), 'right');
  assert.equal(A.checkAnswerSaid('سرده', o, ['داغ', '!سرد']), 'wrong');
  assert.equal(A.checkAnswerSaid('چایی داغه یا سرده', o, ['داغ', '!سرد']), 'wrong');
});
