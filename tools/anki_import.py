#!/usr/bin/env python3
"""
Reads the Anki deck "Perski" (an .apkg export) and writes:

  notes   tools/anki_import.py notes deck.apkg > data/anki.json
          the notes of the deck, cleaned up, as JSON: one record per note
          with its Anki note id, Persian, transcription, Polish, picture and
          kind (word, verb or phrase). The content of the app (data/phrases.js)
          was written from these; data/words.js is made from them.

  words   tools/anki_import.py words data/anki.json data/phrases.js > data/words.js
          the words of the deck that the phrases use, shown under a card
          once it is answered.

  progress  tools/anki_import.py progress deck.apkg data/phrases.js > progress.json
          the Anki progress of the notes kept as phrases, as a progress file
          to load in the app ("Wczytaj postępy z pliku"). It is personal: do
          not commit it.

Needs the zstandard package (pip install zstandard): Anki 23.10 and later
compress the database inside an .apkg with zstd.
"""
import html
import json
import os
import re
import sqlite3
import sys
import tempfile
import time
import zipfile

ARABIC_TO_PERSIAN = str.maketrans({'ي': 'ی', 'ك': 'ک', 'ى': 'ی'})
INVISIBLE = re.compile('[‎‏‪-‮⁦-⁩﻿]')
HARAKAT = re.compile('[ً-ْٰـ]')


def open_collection(apkg):
    """Returns an sqlite3 connection to the collection inside an .apkg."""
    z = zipfile.ZipFile(apkg)
    names = z.namelist()
    tmp = tempfile.NamedTemporaryFile(suffix='.db', delete=False)
    if 'collection.anki21b' in names:
        import zstandard
        raw = z.read('collection.anki21b')
        tmp.write(zstandard.ZstdDecompressor().decompressobj().decompress(raw))
    else:
        tmp.write(z.read('collection.anki21' if 'collection.anki21' in names else 'collection.anki2'))
    tmp.close()
    con = sqlite3.connect(tmp.name)
    # Anki's own collation, needed by some of its indexes.
    con.create_collation('unicase', lambda a, b: (a.lower() > b.lower()) - (a.lower() < b.lower()))
    return con


def strip_html(text):
    text = re.sub(r'<br\s*/?>', ' / ', text, flags=re.I)
    text = re.sub(r'<[^>]+>', '', text)
    text = html.unescape(text)
    text = INVISIBLE.sub('', text).replace('\xa0', ' ')
    return re.sub(r'\s+', ' ', text).strip(' /').strip()


def clean_persian(text):
    text = strip_html(text).translate(ARABIC_TO_PERSIAN)
    return HARAKAT.sub('', text).strip()


def clean_transcription(text):
    text = strip_html(text)
    # The deck writes ' for ʿeyn and hamze (ba'd, šoru') and c for the sound
    # of چ (Cerāq, cešm), with a few ’ ʼ and č among them.
    text = re.sub('[’‘ʼʻ]', "'", text)
    text = text.replace('č', 'c').replace('Č', 'C')
    # Stress marks (xúbi) are not part of the transcription.
    text = text.replace('́', '')
    for a, b in (('á', 'a'), ('é', 'e'), ('í', 'i'), ('ú', 'u'), ('ó', 'o')):
        text = text.replace(a, b)
    return text.replace('ɡ', 'g').strip()


def kind_of(fa, tr):
    if '/' in tr and re.search(r'\bmi', tr):
        return 'verb'
    return 'word' if len(tr.split()) == 1 else 'phrase'


def read_notes(con):
    reviews = dict(con.execute(
        'select n.id, count(r.id) from notes n join cards c on c.nid = n.id '
        'left join revlog r on r.cid = c.id group by n.id'))
    notes = []
    for nid, flds, tags in con.execute('select id, flds, tags from notes order by id'):
        f = flds.split('\x1f')
        fa, tr, pl, img = clean_persian(f[0]), clean_transcription(f[1]), strip_html(f[2]), strip_html(f[3])
        fix = FIXES.get(nid, {})
        fa, tr, pl = fix.get('fa', fa), fix.get('tr', tr), fix.get('pl', pl)
        notes.append({'id': nid, 'fa': fa, 'tr': tr, 'pl': pl, 'img': img,
                      'kind': kind_of(fa, tr), 'leech': 'leech' in tags.split(),
                      'reviews': reviews.get(nid, 0)})
    return merge_duplicates(notes)


def merge_duplicates(notes):
    """Merges notes with the same Persian and the same meaning. Notes with the
    same Persian and another meaning (شیر, مه) are homographs and stay."""
    by_fa = {}
    out = []
    for n in notes:
        same = by_fa.get(n['fa'], [])
        twin = next((m for m in same if m['pl'] == n['pl'] or n['id'] in MERGE.get(m['id'], ())), None)
        if twin is None:
            by_fa.setdefault(n['fa'], []).append(n)
            out.append(n)
            continue
        keep, drop = (twin, n) if twin['reviews'] >= n['reviews'] else (n, twin)
        if keep is n:
            out[out.index(twin)] = n
            same[same.index(twin)] = n
        if drop['pl'] != keep['pl']:
            keep['pl'] = keep['pl'] + ', ' + drop['pl']
        keep.setdefault('merged', []).append(drop['id'])
        keep['reviews'] += drop['reviews']
        keep['img'] = keep['img'] or drop['img']
    return out


# Notes with the same Persian whose Polish is worded differently but means the
# same, by the id of the earlier note. Filled in from the deck of 6 Dec 2026.
MERGE = {
    1744532378654: (1744532379179,),  # مطمئن نیستم: Nie jestem pewien / pewna
    1744532378660: (1744532379182,),  # معمولا: zwykle / zazwyczaj
}


# Corrections of notes, by note id: the Persian, transcription or Polish as
# the app has them. Most are of ʿeyn and hamze: the transcription writes ' for
# every ʿeyn and hamze inside or at the end of a word, and none at its start.
# Filled in from the deck of 6 Dec 2026.
FIXES = {
    1744532378484: {'tr': 'cāqu, kārd'},
    1744532378486: {'pl': 'czereśnia'},
    1744532378544: {'fa': 'جیغ زدن / جیغ می‌زنم'},
    1744532378630: {'fa': 'شلوغ'},
    1744532378675: {'fa': 'سوغاتی'},
    1744532378709: {'tr': 'āyine'},
    1744532378748: {'fa': 'لاغر'},
    1744532378750: {'fa': 'پر'},
    1744532378814: {'fa': 'قاپیدن / می\u200cقاپم', 'tr': 'qāpidan / miqāpam'},
    1744532378815: {'tr': "vāqe'an"},
    1744532378880: {'tr': "ba'dan"},
    1744532379032: {'tr': 'naqqāš'},
    1744532379060: {'fa': 'فارغ\u200cالتحصیل'},
    1744532379124: {'fa': 'طوطی'},
    1744532379325: {'tr': 'xiyābān'},
    1756016899223: {'fa': 'بهارنارنج', 'tr': 'bahārnārenj'},
    1758178447605: {'fa': 'واقع\u200cگرا هستم'},
    1758178807293: {'fa': 'گونه\u200cی جانوری'},
    1758783159319: {'fa': 'اون فعال نیست'},
    1758783288538: {'fa': 'شما شماره\u200cتو بذار'},
    1760248544656: {'fa': 'رشته\u200cش اقتصاده'},
    1760248955933: {'fa': 'چمدونو بذار روی ترازو'},
    1760249443755: {'fa': 'کتونی'},
    1763193686979: {'pl': 'Pomyłka, zły numer.'},
    1763801651094: {'tr': 'Gāvhā ruye alafzār carā mikonan.', 'pl': 'Krowy pasą się na łące.'},
    1763972634792: {'tr': 'jensiyate esmhā'},
    1764835077552: {'fa': 'ایالات متحده آمریکا', 'tr': 'Eyālāte Mottahedeye Āmrikā'},
    1766512548737: {'fa': 'دلش بستنی خواست.'},
    1766849939958: {'fa': 'سیر شدم'},
    1768377486999: {'fa': 'این شلوار پاره\u200cرو نپوش'},
    1770111440908: {'tr': 'Man mivehā rā dust dāram, beviže sib.'},
    1770111958712: {'fa': 'من باید دست\u200cکم هشت ساعت بخوابم', 'tr': "Man bāyad dastekam hašt sā'at bexābam."},
    1770112117469: {'tr': 'Haddeaqal bāyad dah safhe bexunam.'},
    1771323790299: {'fa': 'اندازه\u200cی توئه؟', 'tr': "Andāzeye to'e?"},
    1772621561378: {'tr': 'Sepāhe Pāsdārāne Enqelābe Eslāmi'},
    1773395703514: {'fa': 'هم\u200cخونه', 'tr': 'hamxune'},
    1775545954088: {'tr': "Baccehā ba'd az šenidane xabare mosibat, sokut kardand."},
    1775548376265: {'fa': 'چند روز یکبار ازشون خبر می\u200cگیریم.'},
    1775897594889: {'fa': 'ترافیک افتضاحه.', 'tr': 'Terāfik eftezāhe.'},
    1775897978343: {'fa': 'یه کنگره برگزار می\u200cکنن', 'tr': 'Ye kongere bargozār mikonan.'},
    1778217651033: {'fa': 'همایشی که من هماهنگ\u200cکننده\u200cش هستم', 'tr': 'Hamāyeši ke man hamāhangkonandeš hastam.'},
    1779865961131: {'fa': 'هرکه بامش بیش برفش بیشتر', 'pl': 'Im większy dach, tym więcej śniegu.'},
    1792220501448: {'tr': 'bāšgāhe ketābxāni'},
    1744532380317: {'fa': 'چشم\u200cپزشک'},
    1744532380319: {'fa': 'عینک\u200cفروش', 'tr': 'eynakforuš'},
    1745743252006: {'fa': 'قلم\u200cمو', 'tr': 'qalammu'},
    1744532380185: {'fa': 'جغد'},
    1744532380188: {'fa': 'غاز'},
    1744532380189: {'fa': 'تیغ'},
    1744532380190: {'fa': 'لاک\u200cپشت'},
    1744532380192: {'fa': 'غار'},
    1744532380194: {'fa': 'غایب'},
    1744532380211: {'fa': 'بی\u200cادب', 'tr': 'biadab'},
    1744532380212: {'fa': 'باادب', 'tr': 'bāadab'},
    1744532380221: {'tr': 'rāhāhan'},
    1744532380234: {'pl': 'w dół, z górki'},
    1744532380251: {'fa': 'ترجیحاً'},
    1744532380261: {'fa': 'مردم\u200cشناسی', 'tr': 'mardomšenāsi'},
    1744532380018: {'fa': 'گل\u200cکلم'},
    1744532380024: {'fa': 'تعریف کردن / تعریف میکنم', 'tr': "ta'rif kardan / ta'rif mikonam"},
    1744532380052: {'fa': 'نژادپرست', 'tr': 'nežādparast'},
    1744532380054: {'fa': 'تحصیل\u200cکرده', 'tr': 'tahsilkarde'},
    1744532380105: {'tr': 'āftābgardān'},
    1744532380135: {'fa': 'پیچ\u200cگوشتی'},
    1744532379893: {'fa': 'غش کردن / غش میکنم'},
    1744532379915: {'fa': 'صندوق عقب', 'tr': 'sanduqe aqab'},
    1744532379916: {'tr': 'kāqazbāzi'},
    1744532379947: {'fa': 'علفزار', 'tr': 'alafzār'},
    1744532379997: {'tr': "ja'beye kebrit"},
    1744532379747: {'fa': 'نخارون!'},
    1744532379749: {'fa': 'پشه\u200cبند', 'tr': 'pašeband'},
    1744532379765: {'tr': 'musiqidān'},
    1744532379775: {'pl': 'pigwa'},
    1744532379778: {'fa': 'طالبی'},
    1744532379789: {'fa': 'هل دادن / هل میدم'},
    1744532379795: {'fa': 'چسبوندن / می\u200cچسبونم'},
    1744532379806: {'fa': 'لیز خوردن / لیز می\u200cخورم', 'tr': 'liz xordan / liz mixoram'},
    1744532379809: {'fa': 'تا کردن / تا می\u200cکنم'},
    1744532379656: {'tr': 'ettefāq'},
    1744532379657: {'tr': 'ravānšenās'},
    1744532379667: {'fa': 'غرق شد.'},
    1744532379681: {'tr': 'jow', 'pl': 'jęczmień'},
    1744532379698: {'fa': 'خوابگاه'},
    1744532379699: {'tr': 'ketābxāne'},
    1744532379700: {'tr': 'pāyānnāme'},
    1744532379732: {'tr': 'baccedār'},
    1744532379724: {'fa': 'شونه کردن / شونه می\u200cکنم'},
    1744532379512: {'tr': 'nuše jān'},
    1744532379569: {'fa': 'دوست\u200cدختر'},
    1744532379570: {'fa': 'دوست\u200cپسر'},
    1744532379571: {'fa': 'دخترخاله'},
    1744532379572: {'fa': 'دخترعمو', 'tr': "doxtar'amu"},
    1744532379594: {'fa': 'خوش\u200cتیپ'},
    1744532379599: {'fa': 'جمع کردن / جمع می\u200cکنم', 'tr': "jam' kardan / jam' mikonam"},
    1744532379337: {'tr': 'meydān'},
    1744532379432: {'fa': 'اذیت کردن / اذیت میکنم'},
    1744532379451: {'tr': 'xorāki'},
    1744532379457: {'fa': 'سخت\u200cگیر', 'tr': 'saxtgir'},
    1744532379412: {'tr': "hamma'ni"},
    1744532379373: {'tr': "Mote'assefam."},
    1744532379118: {'tr': 'Šorteto avaz kon.', 'pl': 'Zmień majtki.'},
    1744532378897: {'tr': "da'vā kardan / da'vā mikonam"},
    1744532379034: {'tr': "šo'bade-bāz"},
    1744532379093: {'tr': "In kalame ya'ni ci? In kalame be ma'ni ciye?"},
    1744532379215: {'tr': "resānehāye ejtemā'i"},
    1744532379373: {'fa': 'متأسفم'},
    1744532379434: {'tr': "ra'dobarq"},
    1744532379564: {'tr': "Šam'hāro fut kon."},
    1744532379625: {'tr': "kārte e'tebāri"},
    1744532379661: {'tr': "now'"},
    1744532379663: {'tr': "In now' qazā."},
    1744532379828: {'tr': "Jeddi? Vāqe'an?"},
    1744532379867: {'tr': "saršār az porote'in"},
    1744532379875: {'tr': "qal'e"},
    1744532379942: {'fa': 'تأثیر میذاره.'},
    1744532379951: {'tr': "ābo havāye mo'tadel"},
    1744532379972: {'tr': "hafto rob'"},
    1744532379975: {'tr': "ye rob' be davāzdah"},
    1744532380064: {'fa': 'اوضاع چطوره؟', 'tr': "Owzā' cetore?"},  # was ازا
    1744532380162: {'tr': "še'r"},
    1744532380199: {'tr': "Dar ru'yām toro didam."},
    1744532380265: {'tr': "Un mo'alleme fizike."},
    1744532380281: {'tr': 'safire kešvare hamsāye Erāq'},
    1744532380304: {'fa': 'ارائه اطلاعات'},
    1744532380324: {'tr': "Un māro mo'arrefi kard."},
    1744532380329: {'tr': "por jam'iyatarin šahre Irān"},
    1744532380330: {'tr': "bāzigare ma'ruf"},
    1744532380336: {'tr': "Servate ziyādi jam' karde"},
    1764834949619: {'tr': "Jam'iyate šahri ke tuš zendegi mikoni ceqadre?"},
    1775898152261: {'tr': "Agar barq qat' beše..."},
}


def load_js_array(path, name):
    """Reads `const NAME = [...]` from a data file of the app."""
    text = open(path, encoding='utf-8').read()
    start = text.index('[', text.index(name))
    depth = 0
    for i in range(start, len(text)):
        if text[i] == '[':
            depth += 1
        elif text[i] == ']':
            depth -= 1
            if depth == 0:
                return json.loads(re.sub(r',\s*\]', ']', text[start:i + 1]))
    raise ValueError(name)


def cmd_notes(apkg):
    con = open_collection(apkg)
    notes = read_notes(con)
    for n in notes:
        del n['reviews']
    json.dump(notes, sys.stdout, ensure_ascii=False, indent=1)
    print()


def cmd_words(anki_json, phrases_js):
    from build_phrases import lesson_words
    notes = {n['id']: n for n in json.load(open(anki_json, encoding='utf-8')) + lesson_words()}
    phrases = load_js_array(phrases_js, 'PHRASES')
    used = sorted({w for p in phrases for w in p.get('words', [])})
    rows = []
    for nid in used:
        n = notes.get(nid)
        if n is None:
            continue
        rows.append([str(nid), n['fa'], n['tr'], n['pl']])
    print('/*\n * The words of the Anki deck and of the lesson notes that the phrases use\n'
          ' * (data/phrases.js), shown under a card once it is answered: id (that of the\n'
          ' * Anki note, or a small number for a word of the lessons), Persian,\n'
          ' * transcription, Polish. Made by tools/anki_import.py words; do not edit by hand.\n */')
    print('(function (root) {\n  \'use strict\';\n  const WORDS = [')
    for r in rows:
        print('    ' + json.dumps(r, ensure_ascii=False) + ',')
    print('  ];\n  const api = { WORDS };\n'
          '  if (typeof module === \'object\' && module.exports) module.exports = api;\n'
          '  else root.PERSKI_WORDS = api;\n'
          '})(typeof globalThis !== \'undefined\' ? globalThis : this);')


# The Anki cards of a note, by template number, and the kind of card of the
# app they become (cards.js: KINDS).
TEMPLATE_KIND = {0: 'm', 1: 't', 2: 'r'}
KINDS = 'mtrgbkzasuq'
# Anki's review types and the review states of the FSRS optimizer.
REVIEW_STATE = {0: 1, 1: 2, 2: 3, 3: 2}


def card_number(card_id):
    phrase, kind = card_id.rsplit('.', 1)
    return int(re.sub(r'\D', '', phrase)) * 100 + KINDS.index(kind)


def cmd_progress(apkg, phrases_js):
    con = open_collection(apkg)
    crt = con.execute('select crt from col').fetchone()[0]
    phrases = load_js_array(phrases_js, 'PHRASES')
    by_note = {p['anki']: p['id'] for p in phrases if p.get('anki')}
    now_ms = int(time.time() * 1000)
    cards, log, number = {}, [], {}
    for cid, nid, ord_, ctype, due, ivl, reps, lapses, data in con.execute(
            'select id, nid, ord, type, due, ivl, reps, lapses, data from cards'):
        pid = by_note.get(nid)
        kind = TEMPLATE_KIND.get(ord_)
        if pid is None or kind is None:
            continue
        card_id = pid + '.' + kind
        number[cid] = card_id
        state = json.loads(data or '{}')
        if ctype == 0 or 's' not in state:
            continue
        if ctype == 2:
            # due: the day of the next review, counted from the collection's creation
            due_ms = (crt + due * 86400) * 1000
            name = 'review'
        else:
            due_ms = now_ms
            name = 'relearning' if ctype == 3 else 'learning'
        cards[card_id] = {'id': card_id, 'type': name, 'step': 0, 'due': int(due_ms),
                          'last': int(state.get('lrt', 0) * 1000), 'stability': state['s'],
                          'difficulty': state['d'], 'interval': ivl if ctype == 2 else 0,
                          'reps': reps, 'lapses': lapses}
    seen = set()
    for rid, cid, ease, rtype, ms in con.execute('select id, cid, ease, type, time from revlog order by id'):
        card_id = number.get(cid)
        if card_id is None or rtype not in REVIEW_STATE or ease == 0:
            continue
        state = 0 if card_id not in seen else REVIEW_STATE[rtype]
        seen.add(card_id)
        log.append([card_number(card_id), rid, ease, state, ms, card_id, 'anki'])
    out = {'perski': 1, 'saved': now_ms, 'data': {'source': 'anki', 'cards': cards, 'log': log}}
    json.dump(out, sys.stdout, ensure_ascii=False)
    print()


if __name__ == '__main__':
    if len(sys.argv) < 3 or sys.argv[1] not in ('notes', 'words', 'progress'):
        sys.exit(__doc__)
    {'notes': cmd_notes, 'words': cmd_words, 'progress': cmd_progress}[sys.argv[1]](*sys.argv[2:])
