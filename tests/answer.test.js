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
