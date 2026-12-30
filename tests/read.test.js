const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../read.js');

const s = (fa, notes) => ({ fa, tr: 'x', ...(notes ? { notes } : {}) });
const text = (id, title = id) => ({ id, title, date: '', paras: [[s('سلام.')]] });

test('a file of texts is read as written, anything else refused', () => {
  const texts = [text('a'), { ...text('b'), paras: [[s('سلام بابا.', [['بابا', 'bābā', 'tata']]), s('خوبی؟')], [s('آره.')]] }];
  assert.deepEqual(R.readFile(R.fileText(texts)), texts);
  assert.deepEqual(R.readFile(R.fileText([])), []);
  for (const bad of ['', 'x', '{}', '{"perski":1,"data":{}}', '{"czytanki":1,"texts":[{"id":"a"}]}',
    JSON.stringify({ czytanki: 1, texts: [{ ...text('a'), paras: [[s('سلام', [['سلام', 'salām']])]] }] })]) assert.equal(R.readFile(bad), null, bad);
});

test('a text loaded again replaces the old one, new ones come last', () => {
  assert.deepEqual(R.merge([text('a'), text('b')], [text('c'), text('a', 'new')]).map((t) => t.title), ['new', 'b', 'c']);
});

test('a sentence is cut where its notes are, and nothing of it is lost', () => {
  const x = s('یک دو سه چهار پنج', [['چهار', 'c', 'c'], ['یک … سه', 'a', 'a'], ['دو سه', 'b', 'b'], ['شش', 'd', 'd']]);
  const p = R.pieces(x);
  assert.equal(p.map((y) => y.text).join(''), x.fa);
  assert.deepEqual(p.filter((y) => y.note !== null).map((y) => [y.text, y.note]), [['یک', 1], ['دو سه', 2], ['چهار', 0]]);
  assert.deepEqual(R.pieces(s('سلام.')), [{ text: 'سلام.', note: null }]);
});

function fake(content, isPublic) {
  const r = { content, sha: 1, pushes: 0 };
  r.pull = async () => (r.content === null ? null : { text: r.content, sha: r.sha });
  r.checkRepo = async () => { if (isPublic) throw Object.assign(new Error(), { kind: 'public' }); };
  r.push = async (t, sha) => { assert.equal(sha, r.content === null ? null : r.sha); r.content = t; r.sha += 1; r.pushes += 1; };
  return r;
}

test('sync: loaded texts go to the file, and those of the file come here', async () => {
  const r = fake(null);
  assert.deepEqual(await R.syncOnce({ remote: r, texts: [], unsent: [] }), []);
  assert.equal(r.pushes, 0);
  await R.syncOnce({ remote: r, texts: [text('a')], unsent: ['a'] });
  assert.deepEqual(R.readFile(r.content).map((t) => t.id), ['a']);
  // another device
  const all = await R.syncOnce({ remote: r, texts: [text('b')], unsent: ['b'] });
  assert.deepEqual(all.map((t) => t.id), ['a', 'b']);
  assert.deepEqual(await R.syncOnce({ remote: r, texts: [], unsent: [] }), all);
  await R.syncOnce({ remote: r, texts: all, unsent: ['b'] });
  assert.equal(r.pushes, 2);
});

test('sync: never into a public repository, nor over another file', async () => {
  const r = fake(null, true);
  await assert.rejects(R.syncOnce({ remote: r, texts: [text('a')], unsent: ['a'] }), { kind: 'public' });
  assert.equal(r.pushes, 0);
  await assert.rejects(R.syncOnce({ remote: fake('{}'), texts: [text('a')], unsent: ['a'] }), { kind: 'badFile' });
});
