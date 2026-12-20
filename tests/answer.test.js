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
