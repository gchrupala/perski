const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PHRASES } = require('../data/phrases.js');
const { WORDS } = require('../data/words.js');
const C = require('../cards.js');
const P = require('../persian.js');
const A = require('../answer.js');

const THEMES = 'basics people body food home clothes city time nature work shopping feelings leisure society proverbs'.split(' ');
// A word of the transcription: ' (ʿeyn, hamze) never at its start.
const TR_TOKEN = /^[«"(]?[a-zA-ZāĀšŠžŽ][a-zA-ZāĀšŠžŽ'-]*[.,?!…»")]*$/;
// The letters of ʿeyn and hamze, and how many of them a Persian text has
// where the transcription writes ' (inside or at the end of a word).
const GLOTTAL = /[عءأئؤ]/;
const glottalLetters = (fa) => fa.split(/[\s/]+/).reduce((n, w) => n + [...w.replace(/^[«"(]+/, '')].slice(1).filter((c) => GLOTTAL.test(c)).length, 0);
// What the transcription must not have: č for c, other apostrophes than ',
// ' at the start of a word, and "and" not joined. (sh, zh and the like are
// real pairs of letters: eshāl, mazhab, saghā.)
const FOREIGN = /[čČʼ’‘ʻ]|(^|[\s/])'|(^|\s)o(\s|$)/;
const PERSIAN = /[؀-ۿ]/;
const words = new Map(WORDS.map((w) => [Number(w[0]), w]));

test('every phrase has an id, a level, a theme and its texts', () => {
  const ids = new Set();
  for (const p of PHRASES) {
    assert.match(p.id, /^[awvn]\d+$/, p.id);
    assert.ok(!ids.has(p.id), 'twice: ' + p.id);
    ids.add(p.id);
    assert.ok(C.LEVELS.includes(p.level), p.id);
    assert.ok(THEMES.includes(p.theme), p.id + ' ' + p.theme);
    assert.ok(p.fa && p.tr && p.pl, p.id);
    if (p.id.startsWith('a')) assert.equal(String(p.anki), p.id.slice(1));
    else assert.equal(p.anki, undefined, p.id);
  }
});

test('Persian, transcription and Polish are in their scripts', () => {
  for (const p of PHRASES) {
    assert.ok(PERSIAN.test(p.fa), p.id);
    assert.ok(!/[a-zA-Z]/.test(p.fa), p.id + ': Latin letters in ' + p.fa);
    assert.ok(!/[يك]/.test(p.fa), p.id + ': Arabic letters in ' + p.fa);
    assert.ok(!PERSIAN.test(p.tr) && !PERSIAN.test(p.pl), p.id);
    assert.ok(!FOREIGN.test(p.tr.toLowerCase()), p.id + ': ' + p.tr);
  }
});

test('Persian and transcription have the same tokens, one to one', () => {
  for (const p of PHRASES) {
    const fa = P.tokens(p.fa);
    const tr = P.tokens(p.tr);
    assert.equal(fa.length, tr.length, `${p.id}: ${p.fa} / ${p.tr}`);
    assert.ok(!/\s\s|^\s|\s$/.test(p.fa + p.tr), p.id + ': extra space');
    for (const t of p.tr.split(' ')) assert.match(t, TR_TOKEN, `${p.id}: ${t}`);
  }
});

test('gaps: a token of the phrase and three different wrong options', () => {
  for (const p of PHRASES) {
    if (P.tokens(p.fa).length < 2) continue;
    assert.ok(p.gap, p.id + ' has no gap');
    const fa = P.tokens(p.fa);
    const tr = P.tokens(p.tr);
    assert.ok(Number.isInteger(p.gap.i) && p.gap.i >= 0 && p.gap.i < fa.length, p.id);
    assert.equal(p.gap.wrong.length, 3, p.id);
    const opts = [[fa[p.gap.i], tr[p.gap.i]]].concat(p.gap.wrong);
    assert.equal(new Set(opts.map((o) => o[0])).size, 4, p.id + ': ' + opts.map((o) => o[0]));
    assert.equal(new Set(opts.map((o) => P.fold(o[1]))).size, 4, p.id + ': ' + opts.map((o) => o[1]));
    for (const [f, t] of p.gap.wrong) {
      assert.ok(PERSIAN.test(f) && !PERSIAN.test(t), p.id);
      assert.equal(P.tokens(f).length, P.tokens(t).length, `${p.id}: ${f} / ${t}`);
      assert.ok(!FOREIGN.test(t.toLowerCase()), `${p.id}: ${t}`);
    }
  }
});

test('ʿeyn and hamze inside a word are written \' in the transcription', () => {
  // ' may also stand for a glottal stop the script does not write
  // (vazife'i, bel'axare), so the transcription may have more.
  for (const p of PHRASES) {
    assert.ok((p.tr.match(/'/g) || []).length >= glottalLetters(p.fa), `${p.id}: ${p.fa} / ${p.tr}`);
  }
});

test('the notes of the deck follow the same transcription', () => {
  const anki = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/anki.json'), 'utf8'));
  for (const n of anki) {
    assert.ok(!FOREIGN.test(n.tr.toLowerCase()), `${n.id}: ${n.tr}`);
    assert.ok((n.tr.match(/'/g) || []).length >= glottalLetters(n.fa), `${n.id}: ${n.fa} / ${n.tr}`);
  }
});

test('the words of a phrase are words of the deck', () => {
  for (const p of PHRASES) for (const w of p.words) assert.ok(words.has(w), `${p.id}: word ${w}`);
});

test('every word and verb of the Anki deck is in a phrase', () => {
  const anki = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/anki.json'), 'utf8'));
  const used = new Set(PHRASES.flatMap((p) => p.words));
  const kept = new Set(PHRASES.filter((p) => p.anki).map((p) => p.anki));
  const missing = anki.filter((n) => (n.kind === 'word' || n.kind === 'verb') && !used.has(n.id));
  assert.deepEqual(missing.map((n) => `${n.id} ${n.tr}`), []);
  const lost = anki.filter((n) => n.kind === 'phrase' && !kept.has(n.id) && !used.has(n.id));
  assert.deepEqual(lost.map((n) => `${n.id} ${n.tr}`), []);
});

test('every level has phrases of many themes', () => {
  for (const l of C.LEVELS) {
    const ps = PHRASES.filter((p) => p.level === l);
    assert.ok(ps.length >= 50, l + ': ' + ps.length);
    assert.ok(new Set(ps.map((p) => p.theme)).size >= 8, l);
  }
});

test('every card with answers to pick from has four different answers', () => {
  for (const p of PHRASES) {
    for (const kind of C.kindsOf(p).filter((k) => 'mtgho'.includes(k))) {
      const { options, right } = C.choices(kind, p, PHRASES);
      const text = options.map((o) => (o.pl || o.fa || o.tr));
      assert.equal(new Set(text).size, 4, `${p.id}.${kind}: ${text}`);
      assert.ok(right >= 0);
    }
  }
});

test('typed cards: at most one for each phrase of up to three words, none for longer', () => {
  const n = { k: 0, r: 0, z: 0 };
  let cards = 0;
  for (const p of PHRASES) {
    const kinds = C.kindsOf(p);
    cards += kinds.length;
    const typed = kinds.filter((k) => C.TYPED.includes(k));
    assert.ok(typed.length <= (C.tokenCount(p) <= C.MAX_TYPED_TOKENS ? 1 : 0), p.id);
    for (const k of typed) n[k] += 1;
  }
  for (const k of C.TYPED) assert.ok(n[k] > 200, JSON.stringify(n));
  // typing stays rare: under one card in twenty
  assert.ok((n.k + n.r + n.z) / cards < 1 / 20, JSON.stringify(n) + ' of ' + cards);
});

test('spelling cards: the Persian of the phrase is right typed as it is, and without its half-spaces', () => {
  for (const p of PHRASES.filter((x) => C.kindsOf(x).includes('z'))) {
    assert.equal(A.checkScript(p.fa, [p.fa]), 'right', p.id);
    assert.equal(A.checkScript(p.fa.replace(/\u200c/g, ' '), [p.fa]), 'right', p.id);
  }
});

test('spoken cards: at most one for a phrase, a question always, every phrase short enough', () => {
  const n = { a: 0, u: 0, q: 0 };
  for (const p of PHRASES) {
    const kinds = C.kindsOf(p);
    const spoken = kinds.filter((k) => C.SPOKEN.includes(k));
    assert.ok(spoken.length <= 1, p.id);
    if (p.question) assert.deepEqual(spoken, ['q'], p.id);
    else if (C.tokenCount(p) > C.MAX_SPOKEN_TOKENS) assert.deepEqual(spoken, [], p.id);
    else assert.equal(spoken.length, 1, p.id);
    if (spoken[0] === 'u') assert.ok(p.gap && C.tokenCount(p) <= C.MAX_SPOKEN_GAP_TOKENS, p.id);
    for (const k of spoken) n[k] += 1;
  }
  for (const k of ['a', 'u']) assert.ok(n[k] > 700, JSON.stringify(n));
});

test('a phrase said aloud is right, with or without its punctuation and half-spaces', () => {
  for (const p of PHRASES.filter((x) => C.kindsOf(x).includes('a'))) {
    assert.equal(A.checkSaid(p.fa.replace(/[.!?؟،]/g, ''), [p.fa]), 'right', p.id);
    assert.equal(A.checkSaid(p.fa.replace(/\u200c/g, ' '), [p.fa]), 'right', p.id);
  }
});

test('a gap filled aloud: the sentence and the missing word are right, a wrong option is not', () => {
  for (const p of PHRASES.filter((x) => C.kindsOf(x).includes('u'))) {
    const word = P.bareToken(P.tokens(p.fa)[p.gap.i]);
    assert.equal(A.checkGapSaid(p.fa, p.fa, word), 'right', p.id);
    assert.equal(A.checkGapSaid(word, p.fa, word), 'right', p.id);
    const wrong = P.tokens(p.fa).map((t, i) => (i === p.gap.i ? p.gap.wrong[0][0] : t)).join(' ');
    assert.notEqual(A.checkGapSaid(wrong, p.fa, word), 'right', p.id);
  }
});

test('questions: a few right answers, the question said back not one of them', () => {
  const asked = PHRASES.filter((p) => p.question);
  assert.ok(asked.length >= 60, String(asked.length));
  for (const p of asked) {
    const q = p.question;
    assert.ok(q.fa && q.tr && q.pl && Array.isArray(q.answers) && q.answers.length <= 5, p.id);
    const right = [p.fa].concat(q.answers);
    for (const a of right) assert.equal(A.checkSaid(a, right), 'right', p.id + ' ' + a);
    assert.equal(A.checkSaid(q.fa, right), 'wrong', p.id);
    // an answer with a word added is not one of them
    assert.equal(A.checkSaid(right[right.length - 1] + ' نه', right), 'wrong', p.id);
    assert.equal(A.checkSpoken(q.fa, right), 'wrong', p.id);
  }
});

test('the wrong answers of a question heard: three, in their scripts, word for word', () => {
  for (const p of PHRASES.filter((x) => x.question)) {
    const { wrong, answers } = p.question;
    assert.equal(wrong.length, 3, p.id);
    for (const [fa, tr] of wrong) {
      assert.ok(PERSIAN.test(fa) && !PERSIAN.test(tr) && !FOREIGN.test(tr.toLowerCase()), `${p.id}: ${fa} / ${tr}`);
      assert.equal(P.tokens(fa).length, P.tokens(tr).length, `${p.id}: ${fa} / ${tr}`);
      for (const t of tr.split(' ')) assert.match(t, TR_TOKEN, `${p.id}: ${t}`);
      assert.ok((tr.match(/'/g) || []).length >= glottalLetters(fa), `${p.id}: ${fa} / ${tr}`);
      assert.equal(A.checkSaid(fa, [p.fa].concat(answers)), 'wrong', `${p.id}: ${fa}`);
      assert.equal(A.checkSpoken(fa, [p.fa].concat(answers)), 'wrong', `${p.id}: ${fa}`);
    }
  }
});

test('every phrase and question has a recording of its text as it is now', () => {
  const { AUDIO } = require('../data/audio.js');
  const other = new Map();
  for (const line of fs.readFileSync(path.join(__dirname, '../content/audio.txt'), 'utf8').split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    const [key, model, take, text] = line.split('|').map((x) => x.trim());
    other.set(key, [model, take, text]);
  }
  const want = {};
  for (const p of PHRASES) {
    for (const [key, fa] of [[p.id, p.fa]].concat(p.question ? [['q-' + p.id, p.question.fa]] : [])) {
      const [model, take, text] = other.get(key) || ['v3', '1', ''];
      // the version, as tools/make_audio.py works it out
      want[key] = require('node:crypto').createHash('sha1').update([model, take, text || fa].join('|')).digest('hex').slice(0, 8);
      assert.ok(fs.existsSync(path.join(__dirname, `../audio/${key}.mp3`)), key);
    }
  }
  assert.deepEqual(AUDIO, want);
});

test('words written alike but of another meaning are not shown under a phrase', () => {
  const words = (id) => PHRASES.find((p) => p.id === id).words;
  const FISH = 1744532378449;
  assert.ok(!words('n66').includes(FISH)); // māhi, a month
  assert.ok(words('a1744532378703').includes(FISH)); // māhi dudi, smoked fish
  assert.deepEqual(words('n125'), []); // bere, not barre
});

test('a phrase put in another way is not a phrase with another word or a word missing', () => {
  const SAID = require('../said.js');
  const PRONOUN = /^(من|تو|ما|شما|او|اون|اونا|اونها)$/;
  for (const p of PHRASES) {
    const t = P.tokens(p.fa);
    assert.ok(SAID.same(p.fa, p.fa), p.id);
    if (p.gap) {
      for (const [w] of p.gap.wrong) {
        const other = t.map((x, i) => (i === p.gap.i ? w : x)).join(' ');
        assert.ok(!SAID.same(other, p.fa), `${p.id}: ${other}`);
      }
    }
    if (t.length > 1) {
      t.forEach((x, i) => {
        if (i || !PRONOUN.test(x)) assert.ok(!SAID.same(t.filter((_, k) => k !== i).join(' '), p.fa), `${p.id} without ${x}`);
      });
    }
    // what is listed besides is needed
    for (const a of p.also || []) assert.ok(!SAID.same(a, p.fa), `${p.id}: ${a}`);
  }
});
