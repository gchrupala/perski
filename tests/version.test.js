const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { VERSION } = require('../data/version.js');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('the version is a number and a date', () => {
  assert.ok(Number.isInteger(VERSION.number) && VERSION.number > 93);
  assert.match(VERSION.date, /^20\d\d-\d\d-\d\d$/);
});

test('every script of the page is kept for use without internet', () => {
  const kept = read('sw.js');
  const scripts = [...read('index.html').matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(scripts.includes('data/version.js'));
  for (const s of scripts) assert.ok(kept.includes(`'./${s}'`), s);
});
