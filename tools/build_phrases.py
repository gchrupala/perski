#!/usr/bin/env python3
"""
Builds data/phrases.js from the phrase sources in content/*.txt and the notes
of the deck (data/anki.json), and reports what is left to write.

  python3 tools/build_phrases.py            write data/phrases.js
  python3 tools/build_phrases.py todo [n]   list the next n notes (default
                                            60) that no phrase keeps or uses

A source line is one phrase, its fields separated by " | ":

  id | level | theme | gap | key: value | ...

  id      a<note id> keeps a note of the deck: its Persian, transcription,
          Polish and picture are taken from data/anki.json unless given.
          w<note id> or v<note id>: a phrase written for a word or a verb of
          the deck; fa, tr and pl must be given.
          n<number>: a phrase from the notes of the Persian lessons, not from
          the deck; fa, tr and pl must be given.
  level   A1, A2, B1 or B2.
  theme   one of the themes of tests/phrases.test.js.
  gap     the word left out on gap cards and three wrong options:
          "بازار: خیابون=xiyābun; مدرسه=madrese; پارک=pārk". The word is given
          in Persian, as in the phrase without its punctuation, or as its
          position from 0 ("2: ..."). The punctuation and capital letter of the
          word are added to the options. "-" for a phrase of one word.
  fa: tr: pl:  the Persian, transcription and Polish.
  em:     the picture (default: that of the note; "-" for none).
  w:      more words of the deck that the phrase uses, comma separated, as
          their Persian or note id. The note of a w or v phrase is one of its
          words; so is every word of the deck that is a word of the phrase.
  new:    for an n phrase, the words it brings that the deck lacks, as
          "Persian=transcription=Polish", separated by "; ". The k-th word
          (from 0) of phrase n<number> has the word id number * 10 + k. They
          count as words of the deck for the other phrases.

content/questions.txt holds questions answered aloud, each for a phrase that
answers it (the format is at its top); they become the "question" of their
phrase: { fa, tr, pl, answers, hint, wrong }. content/questions_wrong.txt holds
the wrong answers of the listening cards (wrong), content/variants.txt other
ways to say a phrase ("also" of the phrase), and content/audio.txt is for
tools/make_audio.py.

Lines starting with # are comments.
"""
import glob
import json
import os
import re
import sys
import unicodedata

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
LEVELS = ('A1', 'A2', 'B1', 'B2')
THEMES = ('basics people body food home clothes city time nature work shopping feelings '
          'leisure society proverbs').split()
LEAD = '«"('
TRAIL = '.،,؟?!؛;:»")…'
# Forms of more than one meaning, left out of the automatic match of words.
NO_AUTO = {'سر', 'تیر', 'شیر', 'سیر', 'شور', 'کت', 'شال', 'مو', 'پا', 'به', 'گل', 'دارم', 'درست', 'رشته',
           'حرف', 'بسته', 'دور', 'گوش', 'هم', 'درو', 'هل', 'در', 'پر', 'خاله', 'لب',
           'کره', 'راهنما', 'دسته', 'کنه', 'برق', 'گاز',
           'خوابم', 'چرت', 'جو', 'ماده', 'پیش', 'روشن',
           'مرد', 'شش', 'شرکت', 'برگ', 'پیچ', 'گرد', 'بین', 'شکر', 'دم', 'مرغ', 'گرم', 'راستی', 'ماهی', 'بره'}
# Words that start with می but are not verbs with the prefix می.
NOT_PREFIX = ('میگرن', 'مینا', 'میلادی', 'میوه')
# Whole words that start with می but are not verbs, where a prefix would
# also catch verbs (میز, but میزنه).
NOT_VERB = {'میز', 'میزه', 'میزو'}
END = {'.': '.', '?': '؟', '!': '!'}


def tokens(text):
    out = []
    for t in text.split():
        if out and (t == 'و' or t.lower() == 'va'):
            out[-1] += ' ' + t
        else:
            out.append(t)
    return out


def bare(token):
    return token.lstrip(LEAD).rstrip(TRAIL)


def fold(tr):
    t = unicodedata.normalize('NFC', tr).lower()
    t = re.sub("[ʼʻʿ'’‘`´-]", '', t)
    t = re.sub(r'[.,?!؟،;:"«»()…]', ' ', t)
    return ' '.join(t.split())


def norm_fa(text):
    return re.sub(r'[‌\s]+', '', bare(text))


def variants(fa):
    return [v.strip() for v in re.split('[،,/]', fa) if v.strip()]


class Error(Exception):
    pass


def load_notes():
    with open(os.path.join(ROOT, 'data/anki.json'), encoding='utf-8') as f:
        notes = json.load(f)
    notes += lesson_words()
    by_id = {n['id']: n for n in notes}
    # Words of the deck by their Persian, for "w:" and for finding the words
    # of a phrase. A Persian form of more than one note is left out of the
    # automatic match.
    by_fa = {}
    for n in notes:
        if n['kind'] == 'verb':
            continue
        for v in variants(n['fa']):
            by_fa.setdefault(norm_fa(v), []).append(n['id'])
    return notes, by_id, by_fa


def new_words(pid, text, where):
    """The words of a "new:" field, as notes."""
    if pid[0] != 'n':
        raise Error(f'{where}: new: is for n phrases')
    out = []
    for k, w in enumerate(text.split('; ')):
        parts = [x.strip() for x in w.split('=')]
        if len(parts) != 3 or not all(parts) or k > 9:
            raise Error(f'{where}: new word {w!r}')
        out.append({'id': int(pid[1:]) * 10 + k, 'fa': parts[0], 'tr': parts[1], 'pl': parts[2], 'kind': 'word'})
    return out


def lesson_words():
    """The words that the n phrases bring, as notes. Errors are left to
    build_phrase."""
    out = []
    for path in sorted(glob.glob(os.path.join(ROOT, 'content', '*.txt'))):
        if os.path.basename(path) in NOT_PHRASES:
            continue
        with open(path, encoding='utf-8') as f:
            for line in f:
                m = re.match(r'(n\d+) \| .* \| new: *([^|]+)', line)
                if m:
                    out += new_words(m.group(1), m.group(2).strip(), os.path.basename(path))
    return out


def fix_zwnj(fa, tr, by_fa, by_id):
    """Puts the half-space the deck often leaves out after the verb prefix
    می or نمی (میکنم → می‌کنم), where the transcription has mi or nemi and
    the word is not a word of the deck or in NOT_PREFIX or NOT_VERB."""
    fat, trt = fa.split(' '), tr.split(' ')
    if len(fat) != len(trt):
        return fa
    for i, (f, t) in enumerate(zip(fat, trt)):
        t = bare(t).lower()
        for pre, lat in (('نمی', 'nemi'), ('می', 'mi')):
            if f.startswith(pre) and len(f) > len(pre) + 1 and f[len(pre)] not in '\u200cا' and t.startswith(lat):
                if pre == 'می' and (any(by_id[n]['kind'] == 'word' for n in by_fa.get(norm_fa(f), []))
                                    or f.startswith(NOT_PREFIX) or bare(f) in NOT_VERB):
                    break
                fat[i] = pre + '\u200c' + f[len(pre):]
                break
    return ' '.join(fat)


def parse_line(line, where):
    fields = [f.strip() for f in line.split(' | ')]
    if len(fields) < 4:
        raise Error(f'{where}: fewer than 4 fields')
    pid, level, theme, gap = fields[:4]
    extra = {}
    for f in fields[4:]:
        m = re.match(r'(fa|tr|pl|em|w|new):\s*(.*)$', f, re.S)
        if not m:
            raise Error(f'{where}: field {f!r}')
        extra[m.group(1)] = m.group(2).strip()
    return pid, level, theme, gap, extra


def build_phrase(pid, level, theme, gap, extra, by_id, by_fa, where):
    if not re.match(r'^[awvn]\d+$', pid):
        raise Error(f'{where}: id {pid}')
    nid = int(pid[1:])
    note = {} if pid[0] == 'n' else by_id.get(nid)
    if note is None:
        raise Error(f'{where}: no note {nid}')
    if level not in LEVELS:
        raise Error(f'{where}: level {level}')
    if theme not in THEMES:
        raise Error(f'{where}: theme {theme}')
    if pid[0] == 'a':
        fa, tr, pl = extra.get('fa', note['fa']), extra.get('tr', note['tr']), extra.get('pl', note['pl'])
    else:
        if not all(k in extra for k in ('fa', 'tr', 'pl')):
            raise Error(f'{where}: fa, tr and pl needed')
        fa, tr, pl = extra['fa'], extra['tr'], extra['pl']
    if not pl:
        raise Error(f'{where}: no Polish')
    fa = fix_zwnj(fa, tr, by_fa, by_id)
    if tr[-1:] in END and fa[-1:] not in TRAIL:
        fa += END[tr[-1]]
    em = extra.get('em', note.get('img', ''))
    if em == '-':
        em = ''
    fat, trt = tokens(fa), tokens(tr)
    if len(fat) != len(trt):
        raise Error(f'{where}: {len(fat)} Persian and {len(trt)} transcription words: {fa} / {tr}')
    p = {'id': pid, 'level': level, 'theme': theme, 'fa': fa, 'tr': tr, 'pl': pl}
    if em:
        p['emoji'] = em
    words = [nid] if pid[0] in 'wv' else []
    if 'new' in extra:
        words += [n['id'] for n in new_words(pid, extra['new'], where)]
    for w in filter(None, (x.strip() for x in extra.get('w', '').split(','))):
        if w.isdigit():
            if int(w) not in by_id:
                raise Error(f'{where}: no note {w}')
            ids = [int(w)]
        else:
            ids = by_fa.get(norm_fa(w), [])
            if len(ids) != 1:
                raise Error(f'{where}: word {w}: {len(ids)} notes')
        if ids[0] not in words:
            words.append(ids[0])
    for t in fat:
        for form in {norm_fa(t), norm_fa(re.sub(' و$', '', t))}:
            ids = [] if form in NO_AUTO else by_fa.get(form, [])
            if len(ids) == 1 and ids[0] not in words and ids[0] != nid:
                words.append(ids[0])
    p['words'] = words
    if gap == '-':
        if len(fat) > 1:
            raise Error(f'{where}: no gap')
    else:
        m = re.match(r'^(.+?):\s*(.+)$', gap)
        if not m:
            raise Error(f'{where}: gap {gap!r}')
        word, opts = m.group(1).strip(), m.group(2)
        if word.isdigit():
            i = int(word)
        else:
            found = [k for k, t in enumerate(fat) if bare(t) == word]
            if len(found) != 1:
                raise Error(f'{where}: gap word {word!r} found {len(found)} times in {fa}')
            i = found[0]
        if not 0 <= i < len(fat):
            raise Error(f'{where}: gap {i}')
        rf, rt = fat[i], trt[i]
        f_lead, f_trail = rf[:len(rf) - len(rf.lstrip(LEAD))], rf[len(rf.rstrip(TRAIL)):]
        t_lead, t_trail = rt[:len(rt) - len(rt.lstrip(LEAD))], rt[len(rt.rstrip(TRAIL)):]
        cap = bare(rt)[:1].isupper()
        wrong = []
        for o in opts.split(';'):
            if '=' not in o:
                raise Error(f'{where}: option {o!r}')
            of, ot = (x.strip() for x in o.split('=', 1))
            if cap:
                ot = ot[:1].upper() + ot[1:]
            if len(tokens(of)) != 1 or len(tokens(ot)) != 1:
                raise Error(f'{where}: option {o!r} is not one word')
            wrong.append([f_lead + of + f_trail, t_lead + ot + t_trail])
        if len(wrong) != 3:
            raise Error(f'{where}: {len(wrong)} wrong options')
        allf = [bare(rf)] + [bare(w[0]) for w in wrong]
        allt = [fold(rt)] + [fold(w[1]) for w in wrong]
        if len(set(allf)) != 4 or len(set(allt)) != 4:
            raise Error(f'{where}: options not all different: {allf} {allt}')
        p['gap'] = {'i': i, 'wrong': wrong}
    if pid[0] == 'a':
        p['anki'] = nid
    return p


def read_sources(by_id, by_fa):
    phrases, errors = [], []
    for path in sorted(glob.glob(os.path.join(ROOT, 'content', '*.txt'))):
        if os.path.basename(path) in NOT_PHRASES:
            continue
        with open(path, encoding='utf-8') as f:
            for k, line in enumerate(f, 1):
                line = line.strip()
                if not line or line.startswith('#'):
                    continue
                where = f'{os.path.basename(path)}:{k}'
                try:
                    phrases.append(build_phrase(*parse_line(line, where), by_id, by_fa, where))
                except Error as e:
                    errors.append(str(e))
    seen = set()
    for p in phrases:
        if p['id'] in seen:
            errors.append('twice: ' + p['id'])
        seen.add(p['id'])
    return phrases, errors


QUESTIONS = 'questions.txt'
WRONG = 'questions_wrong.txt'
# The files of content/ that are not lines of phrases.
NOT_PHRASES = (QUESTIONS, WRONG, 'audio.txt', 'variants.txt')


def read_questions(phrases):
    """Adds the questions of content/questions.txt to their phrases."""
    by_pid = {p['id']: p for p in phrases}
    errors = []
    with open(os.path.join(ROOT, 'content', QUESTIONS), encoding='utf-8') as f:
        for k, line in enumerate(f, 1):
            line = line.strip()
            if not line or line.startswith('#'):
                continue
            where = f'{QUESTIONS}:{k}'
            fields = [x.strip() for x in line.split(' | ')]
            if len(fields) not in (5, 6):
                errors.append(f'{where}: {len(fields)} fields')
                continue
            pid, fa, tr, pl, answers = fields[:5]
            p = by_pid.get(pid)
            if p is None:
                errors.append(f'{where}: no phrase {pid}')
                continue
            if 'question' in p:
                errors.append(f'{where}: a second question for {pid}')
            fa = re.sub('[يى]', 'ی', fa).replace('ك', 'ک')
            if not fa.endswith('؟') or not tr.endswith('?') or not pl.endswith('?'):
                errors.append(f'{where}: not a question')
            if len(tokens(fa)) != len(tokens(tr)):
                errors.append(f'{where}: {len(tokens(fa))} Persian and {len(tokens(tr))} transcription words')
            ans = [re.sub('[يى]', 'ی', w.strip()).replace('ك', 'ک') for w in answers.split(',') if w.strip()]
            bare = lambda t: re.sub(r'[\s\u200c.,!?؟،]', '', t)
            if len({bare(w) for w in ans + [p['fa']]}) != len(ans) + 1:
                errors.append(f'{where}: an answer twice, or the phrase among the answers')
            if bare(fa) in {bare(w) for w in ans}:
                errors.append(f'{where}: the question among its answers')
            q = {'fa': fa, 'tr': tr, 'pl': pl, 'answers': ans}
            if len(fields) == 6 and fields[5]:
                q['hint'] = fields[5]
            p['question'] = q
    return errors


def read_wrong(phrases):
    """Adds the wrong answers of content/questions_wrong.txt to the questions."""
    asked = {p['id']: p for p in phrases if 'question' in p}
    bare = lambda t: re.sub(r'[\s\u200c.,!?؟،]', '', t)
    errors = []
    with open(os.path.join(ROOT, 'content', WRONG), encoding='utf-8') as f:
        for k, line in enumerate(f, 1):
            line = line.strip()
            if not line or line.startswith('#'):
                continue
            where = f'{WRONG}:{k}'
            pid, _, rest = line.partition(' | ')
            p = asked.get(pid)
            if p is None or 'wrong' in p['question']:
                errors.append(f'{where}: no question of {pid}, or its wrong answers twice')
                continue
            wrong = [[x.strip() for x in w.split(' = ')] for w in rest.split(';')]
            if len(wrong) != 3 or any(len(w) != 2 for w in wrong):
                errors.append(f'{where}: not three wrong answers')
                continue
            for fa, tr in wrong:
                if len(tokens(fa)) != len(tokens(tr)):
                    errors.append(f'{where}: {fa} / {tr}')
                if re.search('[يىك]', fa):
                    errors.append(f'{where}: Arabic letters in {fa}')
            right = {bare(a) for a in p['question']['answers'] + [p['fa']]}
            if len({bare(w[0]) for w in wrong} - right) != 3:
                errors.append(f'{where}: a wrong answer twice, or a right one among them')
            p['question']['wrong'] = wrong
    errors += [f'{WRONG}: nothing for {pid}' for pid, p in asked.items() if 'wrong' not in p['question']]
    return errors


def read_variants(phrases):
    """Adds the other ways to say a phrase of content/variants.txt."""
    by_pid = {p['id']: p for p in phrases}
    errors = []
    with open(os.path.join(ROOT, 'content', 'variants.txt'), encoding='utf-8') as f:
        for n, line in enumerate(f, 1):
            if not line.strip() or line.startswith('#'):
                continue
            pid, _, rest = (x.strip() for x in line.partition('|'))
            also = [x.strip() for x in rest.split(';') if x.strip()]
            if pid not in by_pid or 'also' in by_pid[pid] or not also or re.search('[يىك]', rest):
                errors.append(f'content/variants.txt:{n}: {line.strip()}')
            else:
                by_pid[pid]['also'] = also
    return errors


def covered(phrases):
    return {p['anki'] for p in phrases if 'anki' in p} | {w for p in phrases for w in p['words']}


def write_js(phrases):
    path = os.path.join(ROOT, 'data/phrases.js')
    text = open(path, encoding='utf-8').read()
    head = text[:text.index('  const PHRASES = [')]
    tail = text[text.index('  ];\n  const api'):]
    body = ''.join('    ' + json.dumps(p, ensure_ascii=False) + ',\n' for p in phrases)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(head + '  const PHRASES = [\n' + body + tail)


def main():
    notes, by_id, by_fa = load_notes()
    phrases, errors = read_sources(by_id, by_fa)
    done = covered(phrases)
    if len(sys.argv) > 1 and sys.argv[1] == 'todo':
        n = int(sys.argv[2]) if len(sys.argv) > 2 else 60
        left = [x for x in notes if x['id'] not in done]
        print(f'# {len(left)} notes left')
        for x in left[:n]:
            print(f"{x['id']} {x['kind'][0]} {x['fa']} | {x['tr']} | {x['pl']} | {x['img']}")
        return
    errors += read_questions(phrases)
    errors += read_wrong(phrases)
    errors += read_variants(phrases)
    if errors:
        sys.exit('\n'.join(errors))
    write_js(phrases)
    by_level = {l: sum(p['level'] == l for p in phrases) for l in LEVELS}
    questions = sum('question' in p for p in phrases)
    print(f'{len(phrases)} phrases {by_level}, {questions} with a question; {len(notes) - len(done & set(by_id))} notes left')


if __name__ == '__main__':
    main()
