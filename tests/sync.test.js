const test = require('node:test');
const assert = require('node:assert/strict');
const SYNC = require('../sync.js');

const card = (id, last, reps = 1) => ({ id, type: 'review', last, due: last + 86400000, reps });
const row = (id, time, answer = '') => [1, time, 3, 2, 1000, id, answer];
const progress = (extra = {}) => ({
  v: 1, cards: {}, log: [], settings: { newPhrases: 10 }, settingsAt: 0,
  day: { index: 100, items: 0, exercises: 0, extraPhrases: 0, extraExercises: 0 },
  variants: {}, undone: [], offset: 0, ...extra,
});

test('names: repository and person folder', () => {
  assert.equal(SYNC.parseRepo('https://github.com/gchrupala/app-data.git'), 'gchrupala/app-data');
  assert.equal(SYNC.parseRepo('nonsense'), null);
  assert.equal(SYNC.parsePerson('Grzegorz Chrupała'), 'grzegorz-chrupała');
  assert.equal(SYNC.pathFor('zosia'), 'zosia/perski.json');
});

test('merge: the card answered last, and every answer of both', () => {
  const here = progress({ cards: { 'a1.m': card('a1.m', 200), 'a2.m': card('a2.m', 100) }, log: [row('a2.m', 100), row('a1.m', 200)] });
  const there = progress({ cards: { 'a1.m': card('a1.m', 150), 'a3.t': card('a3.t', 300) }, log: [row('a1.m', 150), row('a3.t', 300)] });
  const m = SYNC.mergeProgress(here, there);
  assert.deepEqual(Object.keys(m.cards).sort(), ['a1.m', 'a2.m', 'a3.t']);
  assert.equal(m.cards['a1.m'].last, 200);
  assert.deepEqual(m.log.map((r) => r[1]), [100, 150, 200, 300]);
  assert.deepEqual(SYNC.mergeProgress(m, there).log, m.log, 'merging again adds nothing');
});

test('merge: an undone answer does not come back from the other device', () => {
  // Answered here at 200 and synced; then undone here: the card goes back.
  const there = progress({ cards: { 'a1.m': card('a1.m', 200, 2) }, log: [row('a1.m', 100), row('a1.m', 200)] });
  const here = progress({ cards: { 'a1.m': card('a1.m', 100, 1) }, log: [row('a1.m', 100)], undone: ['a1.m@200'] });
  const m = SYNC.mergeProgress(here, there);
  assert.equal(m.cards['a1.m'].last, 100);
  assert.deepEqual(m.log.map((r) => r[1]), [100]);
  // A first answer undone: the card goes.
  const m2 = SYNC.mergeProgress(progress({ undone: ['a1.m@200'] }), progress({ cards: { 'a1.m': card('a1.m', 200) }, log: [row('a1.m', 200)] }));
  assert.deepEqual(m2.cards, {});
  assert.deepEqual(m2.log, []);
  assert.deepEqual(m2.undone, ['a1.m@200']);
});

test('merge: erased progress wins over the old progress of another device', () => {
  const there = progress({ cards: { 'a1.m': card('a1.m', 100), 'a2.m': card('a2.m', 500) }, log: [row('a1.m', 100), row('a2.m', 500)] });
  const here = progress({ gen: 'x', genAt: 400 });
  const m = SYNC.mergeProgress(here, there);
  assert.deepEqual(Object.keys(m.cards), ['a2.m'], 'only what was answered after the erase');
  assert.deepEqual(m.log.map((r) => r[1]), [500]);
  assert.equal(m.gen, 'x');
  // and the other way round: the device with the old progress gets the erase
  const m2 = SYNC.mergeProgress(there, here);
  assert.deepEqual(Object.keys(m2.cards), ['a2.m']);
  assert.equal(m2.gen, 'x');
});

test('merge: a recording marked as bad, the mark changed last wins', () => {
  const here = progress({ flags: { a1: ['v', 10, true], w2: ['v', 10, true] } });
  const there = progress({ flags: { a1: ['v', 20, false], w3: ['v', 5, true] } });
  const flags = { a1: ['v', 20, false], w2: ['v', 10, true], w3: ['v', 5, true] };
  assert.deepEqual(SYNC.mergeProgress(here, there).flags, flags);
  assert.deepEqual(SYNC.mergeProgress(there, here).flags, flags);
});

test('merge: reported errors, the one changed last wins, also after an erase', () => {
  const here = progress({ notes: { a1: [10, 'x', true, '', 'p'], w2: [10, 'y', true, 'm', 'p'] } });
  const there = progress({ gen: 'x', genAt: 400, notes: { a1: [20, 'x', false, '', 'p'] } });
  const notes = { a1: [20, 'x', false, '', 'p'], w2: [10, 'y', true, 'm', 'p'] };
  assert.deepEqual(SYNC.mergeProgress(here, there).notes, notes);
  assert.deepEqual(SYNC.mergeProgress(there, here).notes, notes);
});

test('merge: newer settings, today\'s counts, variants, own clock', () => {
  const here = progress({ settings: { newPhrases: 5 }, settingsAt: 10, day: { index: 100, items: 3, exercises: 1 }, variants: { 'a1.k': ['x'] }, offset: 86400000 });
  const there = progress({ settings: { newPhrases: 20 }, settingsAt: 20, day: { index: 100, items: 2, exercises: 4 }, variants: { 'a1.k': ['y'] } });
  const m = SYNC.mergeProgress(here, there);
  assert.equal(m.settings.newPhrases, 20);
  assert.equal(m.day.items, 3);
  assert.equal(m.day.exercises, 4);
  assert.deepEqual(m.variants['a1.k'], ['x', 'y']);
  assert.equal(m.offset, 86400000);
  assert.equal(SYNC.mergeProgress(here, progress({ day: { index: 99, items: 9 } })).day.items, 3, 'an older day does not count');
});

test('the file: readable as a progress file, without the clock of the device', () => {
  const p = progress({ cards: { 'a1.m': card('a1.m', 100) }, log: [row('a1.m', 100, 'uznana, "x"')], offset: 5 });
  const text = SYNC.fileText(p, 1234);
  const file = JSON.parse(text);
  assert.equal(file.perski, 1);
  assert.equal(file.saved, 1234);
  assert.equal(file.data.offset, undefined);
  assert.deepEqual(file.data.cards, p.cards);
  assert.deepEqual(SYNC.readFile(text).log, p.log);
  assert.equal(text.split('\n').filter((l) => l.includes('a1.m')).length, 2, 'a card and an answer a line');
  assert.equal(SYNC.readFile('{"perski": 1, "data": {"source": "anki"}}'), null);
  assert.equal(SYNC.readFile('nonsense'), null);
});

// A repository in memory, with the API of gitHubRemote.
function fakeRemote(text = null) {
  let file = text === null ? null : { text, sha: 's0' };
  let n = 0;
  return {
    pushes: 0,
    get text() { return file && file.text; },
    async pull() { return file && { ...file }; },
    async push(t, sha) {
      if ((file && file.sha) !== (sha || null) && !(file === null && !sha)) throw new SYNC.SyncError('conflict');
      this.pushes += 1;
      file = { text: t, sha: 's' + ++n };
      return file.sha;
    },
  };
}

test('sync: two devices add up through the file', async () => {
  const remote = fakeRemote();
  let phone = progress({ cards: { 'a1.m': card('a1.m', 100) }, log: [row('a1.m', 100)] });
  let laptop = progress({ cards: { 'a2.m': card('a2.m', 200) }, log: [row('a2.m', 200)] });
  const run = (get, set) => SYNC.syncOnce({ remote, getLocal: get, apply: set, now: 1 });
  assert.deepEqual(await run(() => phone, (m) => { phone = m; }), { pushed: true });
  assert.deepEqual(await run(() => laptop, (m) => { laptop = m; }), { pushed: true });
  assert.deepEqual(Object.keys(laptop.cards).sort(), ['a1.m', 'a2.m']);
  assert.deepEqual(await run(() => phone, (m) => { phone = m; }), { pushed: false });
  assert.deepEqual(Object.keys(phone.cards).sort(), ['a1.m', 'a2.m']);
  assert.equal(remote.pushes, 2);
});

test('sync: a file that is not progress is left alone', async () => {
  const remote = fakeRemote('{"something": "else"}');
  await assert.rejects(SYNC.syncOnce({ remote, getLocal: () => progress(), apply: () => {} }), (e) => e.kind === 'badFile');
  assert.equal(remote.text, '{"something": "else"}');
});

test('sync: a write that crosses another one starts again', async () => {
  const remote = fakeRemote(SYNC.fileText(progress(), 0));
  const push = remote.push.bind(remote);
  let first = true;
  remote.push = async (t, sha, m) => {
    if (first) {
      first = false;
      throw new SYNC.SyncError('conflict');
    }
    return push(t, sha, m);
  };
  const r = await SYNC.syncOnce({ remote, getLocal: () => progress({ log: [row('a1.m', 5)] }), apply: () => {} });
  assert.deepEqual(r, { pushed: true });
});

test('gitHubRemote: calls and errors', async () => {
  const calls = [];
  const fetch = async (url, opts) => {
    calls.push([opts.method || 'GET', url]);
    if (opts.method === 'PUT') return { ok: true, status: 200, json: async () => ({ content: { sha: 'new' } }) };
    if (url.endsWith('/contents/grzegorz-chrupa%C5%82a/perski.json')) {
      return { ok: true, status: 200, json: async () => ({ sha: 'old', content: SYNC.toBase64('{"ż": 1}') }) };
    }
    return { ok: false, status: 401, json: async () => ({}) };
  };
  const r = SYNC.gitHubRemote({ repo: 'o/app-data', token: 't', path: SYNC.pathFor('grzegorz-chrupała'), fetch });
  assert.deepEqual(await r.pull(), { text: '{"ż": 1}', sha: 'old' });
  assert.equal(await r.push('x', 'old', 'm'), 'new');
  await assert.rejects(r.checkRepo(), (e) => e.kind === 'auth');
  const offline = SYNC.gitHubRemote({ repo: 'o/r', token: 't', path: 'p/perski.json', fetch: async () => { throw new TypeError('offline'); } });
  await assert.rejects(offline.pull(), (e) => e.kind === 'network');
});

test('merge: words asked for and phrases to come first, the one changed last wins', () => {
  const here = progress({ wishes: { a: [10, 'x', '', true] }, first: { p: [10, true] } });
  const there = progress({ wishes: { a: [20, 'x', '', false], b: [5, 'y', '', true] } });
  for (const m of [SYNC.mergeProgress(here, there), SYNC.mergeProgress(there, here)]) {
    assert.deepEqual(m.wishes, { a: [20, 'x', '', false], b: [5, 'y', '', true] });
    assert.deepEqual(m.first, { p: [10, true] });
  }
});
