# Perski: a design

A browser app for an adult learning Persian from Polish. It works like [JęzykiMax](https://github.com/gchrupala/maxapki#językimax): the app shows a card, checks the answer by itself (four answers to pick from, or an answer typed), rates it and schedules the card with FSRS. Unlike JęzykiMax it has no coins, shop or rewards, and for now nothing is read aloud. Besides the kinds of card JęzykiMax has, it has the two the Anki deck practises: **reading Persian script** and **translation** between Persian and Polish.

The words and sentences come from the Anki deck "Perski" (2109 notes), and the progress made in Anki moves over with them.

This is the plan. The first version is built and differs from it; the [README](../README.md) describes it as it is:

- **Phrases, not words.** There are no cards of single words. The deck's phrases and sentences were kept, each single word was put into a short phrase that uses it, and each verb into a sentence with the verb conjugated; the words are shown under the card once it is answered.
- **Levels.** Every phrase has a level, A1 to B2, and new phrases come level by level, as in JęzykiMax. Changed since: they come from the levels that fit the learner (`level.js`).
- **Kinds.** Built: meaning (`m`), translation (`t`), gap (`g`, with written wrong options, the Polish shown), building (`b`), and three typed kinds, of which a phrase of up to 3 words has one and a longer phrase none: writing (`k`, transcription only), reading (`r`, typed, as `e` below; the reading picked of 4 was dropped) and spelling (`z`, typed in script, not picked). Answered aloud (Chrome's speech recognition, `fa-IR`), of which half the phrases of up to 6 words have one: reading aloud (`a`), speaking (`s`, from the Polish), the gap aloud (`u`, sentences of up to 5 words) and the question (`q`, the 65 phrases given a question in `content/questions.txt`, each with its few right answers listed; replaces the others). Not yet: `v` (the verbs are practised in the gaps of their sentences), `l`, `p`, `o`, `h`, and `q` picked of 4 as planned below (the question is answered aloud instead). Changed since, as the cards proved too easy (3% wrong): translation is recalled, not picked, and took in `k` and `s`; every phrase of up to 6 words has a spoken card; heard cards (`h`, `d`, `o`) were added; the kinds that ask most come first; and a new card answered right skips its first-day steps.
- **Content written anew** with a language model from the deck, script and transcription in one register (colloquial, formal for proverbs and news), not checked by a teacher.

[Open questions](#open-questions) lists what still needs a decision.

## The Anki deck

The deck exported on 6 December 2026 has one note type, *Synset*, with four fields, and three cards per note:

| Field | Example |
| --- | --- |
| Persian | دندون |
| Transcription | dandun |
| Polish | ząb |
| Image | 🦷 (in 849 notes) |

| Card | Front | Back | Reviews | Recall on reviews | Median time |
| --- | --- | --- | --- | --- | --- |
| fa-pl | Persian and transcription | Polish and image | 10,464 | 95% | 4.1 s |
| pl-fa | Polish and image | Persian and transcription | 16,280 | 88% | 5.3 s |
| Persian->Latin | Persian script only | transcription, Polish, image | 12,927 | 93% | 7.4 s |

- 39,671 reviews from April 2025 to December 2026. About 1500 notes are in review (median interval 275 to 434 days, depending on the card), about 600 are still new.
- The cards carry FSRS state (stability, difficulty, last review), and the deck options hold FSRS parameters fitted to these reviews, with a target recall of 90%.
- Producing Persian (pl-fa) is the hardest card, as expected. Reading is slow but secure.
- The content is colloquial Tehrani Persian in the transcription (*dandun*, *ostoxun*, *mikonan*), with the script sometimes formal.

What the notes hold:

| Kind | Notes | Example |
| --- | --- | --- |
| One word | ~1010 | سر – sar – głowa |
| Two words | ~410 | توت فرنگی – tut farangi – truskawka |
| Verb: infinitive / present | ~230 | آشپزی کردن / آشپزی میکنم – āšpazi kardan / āšpazi mikonam – gotować |
| Phrase or sentence (3+ words) | ~460 | همراهمون چتر داشتیم – Hamrāhemun catr dāštim. – Mieliśmy ze sobą parasole. |

313 notes give more than one Persian word (لپ، گونه – lop, gune), 260 more than one Polish meaning. The deck has no tags (other than 24 leeches), no themes and no levels. Problems to fix are listed under [Data to clean up](#data-to-clean-up).

## What comes from JęzykiMax, and what does not

Kept:

- FSRS-6 scheduling (`srs.js`), with learning steps of 1 and 10 minutes, a day that starts at 4 am, fuzz, and a target recall of 90%.
- The rating chosen by the app from the answer and its time: wrong or "Nie wiem" is Again, nearly right or slow is Hard, right is Good, right and fast is Easy. A right answer picked among four the first time is never Easy.
- Four answers to pick from, with wrong answers that do not give the right one away by their length.
- Cards answered in the learner's own words, which wait until the card with answers to pick from is learned.
- A new card that uses a word waits until that word is learned; cards of the same note wait for another day once one of them was answered today (as Anki buries siblings).
- What the card means is shown under it once it is answered.
- "Cofnij" (Back, Ctrl+Z), "Zatrzymaj"/"Dalej", the time limit, the next card after a set time.
- The progress view, the settings panel with folded explanations, the review log as CSV in the format of the FSRS optimizer.
- Saving progress to a file, loading it, the backup on GitHub, the offline web app.

Left out:

- Coins, the shop, the collection and gifts.
- Reading aloud, dictation, cards answered by voice and the microphone (until [phase 3](#phases)).
- The language switcher and the levels A1 to B2: there is one language, and the deck has no levels.
- The picture → word direction of JęzykiMax that shows a word and asks for its picture: with a Polish translation at hand, a picture is a worse answer than the Polish word.
- Article cards: Persian has no articles and no gender. The verb cards (`v`) take their place as the grammar card built on the words.

## Card kinds

Each kind has a letter, as in JęzykiMax. A note gives cards of several kinds; the gaps, questions and opposites are written separately and use the notes.

### From the Anki deck: translation and reading

| Kind | Shows | Answer | Notes | Built on |
| --- | --- | --- | --- | --- |
| `m` meaning | Persian (script and transcription) | pick the Polish of 4 | all (~2100) | – |
| `t` translation | Polish and its picture | pick the Persian of 4 | all | `m` |
| `r` reading | Persian script only | pick the transcription of 4 | all | `m` |

`m` and `t` are the Anki fa-pl and pl-fa cards, `r` is Persian->Latin. The difference from Anki is that the app checks the answer: the learner picks, instead of looking at the back and rating themselves.

The wrong answers of `r` are misreadings of the same script, not other words, so that the card tests reading and not recognising a word by its shape. They are made from the transcription by the mistakes the script invites:

- letters that differ only in their dots: ب پ ت ث ن ی (b p t s n y), ج چ ح خ (j c h x), د ذ (d z), ر ز ژ (r z ž), س ش (s š), ص ض, ط ظ, ع غ, ف ق (f q), ک گ (k g);
- short vowels, which the script leaves out: کرم *kerm*, *karam*, *kerem*, *korm*;
- و read as *u*, *o*, *ow* or *v*, and ی as *i*, *y*, *ey* or *e*.

At most one wrong answer may be a real word of the deck with a similar script.

### Written in the learner's own words

| Kind | Shows | Answer | Notes | Built on |
| --- | --- | --- | --- | --- |
| `k` translation, written | Polish and its picture | type the Persian, in transcription or script | words and short phrases (~1400) | `t` |
| `e` reading, written | Persian script only | type the transcription | words and short phrases | `r` |
| `b` sentence building | a Polish sentence | tap the Persian words in order, from tiles with 2 or 3 extra words | phrases and sentences of 3+ words (~460) | `t` |
| `v` verb | an infinitive (آشپزی کردن – āšpazi kardan) | the present 1st person (mikonam), picked of 4 at first, then typed | verbs (~230) | `t` |

`v` practises the present stems, which are the hard part of the Persian verb (*didan → mibinam*, *raftan → miram*, *goftan → migam*). The wrong answers to pick from are the forms the regular rule would wrongly make (*mididam*, *mirafam*).

`b` is how sentences are produced: typing a whole sentence in Persian is slow and hard to check, and Persian word order is close enough to fixed that the order of the deck can be the one that counts.

### Script

| Kind | Shows | Answer | Notes | Built on |
| --- | --- | --- | --- | --- |
| `z` spelling | transcription and Polish | pick the right spelling of 4 | words with a letter that sounds like another (~1000) | `r` |
| `l` letters | a letter in one of its forms, or a word with one letter marked | pick its sound of 4 | the 32 letters | – |

The wrong answers of `z` swap letters that sound the same: ت ط (t), س ص ث (s), ز ذ ض ظ (z), ه ح (h), ق غ (q), ا ع (vowel or '). None of them may be a real word. `l` is for a beginner and is switched off by default.

### From JęzykiMax, with new content

| Kind | Shows | Answer | Content |
| --- | --- | --- | --- |
| `p` picture | a picture alone | pick the Persian of 4 | notes whose picture is clear by itself (🍓 truskawka, not ⬜💤 poduszka) |
| `g` gap | a Persian sentence with a gap | pick the missing word of 4 | made from the deck's sentences, and written for grammar |
| `q` question | a Persian question | pick the answer that fits of 4 | written |
| `o` opposite | a word | pick its opposite of 4 | pairs of deck words (garm ↔ sard, rowšan ↔ xāmuš) |
| `h` gap with a hint | a sentence with a gap and the infinitive | type the form that fits | written: verb endings, the past, the subjunctive, negation |

Gaps from the deck: in about 230 of the deck's sentences one or more words are notes of their own (چتر in همراهمون چتر داشتیم). The gap leaves such a word out; the wrong answers are notes of the same kind and theme. Written gaps test what the deck cannot: personal endings (-am, -i, -e, -im, -in, -an), *mi-* and *be-*, *na-*, the ezafe, *rā*, prepositions. As in JęzykiMax, each lists the notes it uses, and waits for them.

These need content written for the app (with a language model, then checked, as `tasks.py` filled in the script). Like the JęzykiMax cards, they should say they have not been checked by a teacher until someone has.

### How many

With all the deck's notes: about 2100 each of `m`, `t` and `r`, 1400 of `k` and `e`, 460 of `b`, 230 of `v`, 1000 of `z`: nearly 11,000 cards. Since each kind waits for the one before, a word goes from recognising (`m`) to reading (`r`) and producing (`t`), then to writing (`k`, `e`, `z`) and using it (`b`, `g`).

## New cards

- New notes come in the order they were added to Anki (the deck was entered in themed batches, so this keeps topics together), first those with the fewest words. A setting can make it random.
- A note starts with `m`. Its other kinds come once the kind they are built on is learned (past its first-day steps), never on the same day as a sibling.
- Two daily limits instead of one: **new words** (default 5), the notes started, and **new exercises** (default 15), the later kinds of notes already started. With progress moved from Anki, about 1500 notes have their later kinds waiting; one limit would let them crowd out new words for months, or the reverse.
- Cards due in their learning steps come first; otherwise the next card is drawn at random from today's reviews and new cards, never two cards of one note in a row.

## Answers and ratings

| Answer | Easy within | Hard after | Time limit (default) |
| --- | --- | --- | --- |
| Pick of 4 (`m`, `t`, `p`, `g`, `q`, `o`, `z`, `l`, `v` at first) | 6 s | 15 s | 30 s |
| Reading, pick of 4 (`r`) | 8 s | 20 s | 30 s |
| Typed (`k`, `e`, `h`, `v`) | first letter within 6 s | – | 60 s |
| Tiles (`b`) | first tile within 8 s | – | 90 s |

The times are guesses, to be checked against the review log once there is one (the Anki times above are a start).

**Typed transcription.** The deck's transcription is one system (ā š ž x q, *c* for چ, ' for ʿeyn and hamze inside or at the end of a word), but keyboards and habits differ. Before comparing, both the answer and the deck are folded: *sh* = š, *ch* = *č* = c, *kh* = x, *gh* = q, *zh* = ž, *aa* = ā, apostrophes and stress marks dropped, case, punctuation and hyphens ignored. Then:

- the same after folding: right;
- different only in ā/a, a doubled consonant (*morabbi*/*morabi*), the ezafe (*-e*/*-ye*) or *ow*/*o*: nearly right, Hard (as an accent in JęzykiMax);
- otherwise wrong.

Any of the listed variants counts (*lop* or *gune*). A verb card says which form it asks.

**Typed script.** ي and ك count as ی and ک; vowel marks, tatweel and the choice between a half-space (ZWNJ), a space or nothing (میکنم, می کنم, می‌کنم) do not count. A letter swapped for one that sounds the same (طوت for توت) is nearly right in `k`, where the meaning is what is asked, and wrong in `z`, where spelling is.

**"Moja odpowiedź była dobra".** After an answer counted wrong or nearly right, a button lets the learner count it as right (Good). Colloquial and formal Persian both have right answers the deck does not list (*dandun* and *dandān*), so a strict check would be wrong too often. The answer is kept as a variant that counts from then on, and the review log marks it. JęzykiMax has no such button; an adult learner does not need protecting from it.

After a wrong answer the right one is shown, and for typed answers the learner types it to go on, as in JęzykiMax.

## Script and screen

- Persian text has `lang="fa" dir="rtl"` and is isolated from the Polish around it, so punctuation and numbers stay where they belong. It is set in Vazirmatn (already bundled in MaxApki, OFL), larger than the Polish.
- The transcription is shown with the script on `m` and `t`, as in Anki, and never on cards where it is the answer (`r`, `e`, `z`). The setting "Transkrypcja" shows it always, only after the answer, or never, for a learner who wants to read only the script.
- The picture is shown next to the Polish, as on the Anki pl-fa card.
- Once a card is answered, the whole note is shown under it: script, transcription, Polish, picture. After a right answer it stays at least 2 seconds (3.5 for a sentence), as translations do in JęzykiMax.
- Typing transcription: the letters ā š ž x q ' are buttons under the field. Typing script: an on-screen Persian keyboard (standard layout, with a half-space key), since a tablet may not have one installed; the device keyboard works too.

The screens are the JęzykiMax ones without the shop: the card, the progress view (a square per card, grouped by kind, with the counts of new, learning, learned and mastered), and the settings.

Settings: new words and new exercises a day, target recall, time limit, next card after, kinds of card on or off, transcription, typing in transcription or script, the order of new words, the FSRS parameters (default, or the ones fitted in Anki), progress to a file and back, the backup on GitHub, the review log, erasing the progress. The interface is in Polish; the text is kept in one file so that other languages can be added (the content is Polish only).

## Moving progress from Anki

A tool, `tools/anki_import.py`, reads the exported deck (`.apkg`: a zip with a zstd-compressed SQLite database) and writes two things:

1. `data/notes.js`, the notes, cleaned up (see below). It is committed. Each note keeps its Anki note id, so exporting the deck again later, with new notes added in Anki, keeps the progress of the old ones.
2. A progress file in the app's own format, loaded with "Wczytaj postępy z pliku". It is not committed: it is personal, and the repository is public.

| Anki card | App card | Moved |
| --- | --- | --- |
| fa-pl | `m` | stability, difficulty, last review, due date, state |
| pl-fa | `t` | the same |
| Persian->Latin | `r` | the same |

- The Anki cards were recalled freely, which is harder than picking of four, so the stability they bring is on the safe side: these cards will soon come back less often.
- The later kinds (`k`, `e`, `b`, `v`, `z`) start new, unlocked at once for notes past their first-day steps, and come under the limit of new exercises.
- The 39,671 reviews go into the review log, mapped to the new card numbers, so that FSRS can be fitted to the whole history.
- The FSRS parameters fitted in Anki can be used instead of the defaults. They were fitted to ratings the learner gave themselves, so the defaults are the default until the app's own log can be fitted.
- Leeches keep their tag, which the progress view shows.

After the move, reviews happen in the app. Anki can stay the place where new notes are typed in, exported now and then and imported again (see [Open questions](#open-questions)).

## Data to clean up

The import fixes what can be fixed mechanically; the rest is listed by the tool and fixed in Anki.

| Problem | Notes | At import |
| --- | --- | --- |
| HTML: `<br>` between two verbs, `<strong data-start=…>` pasted from a chat | 15 | `<br>` splits variants, other tags are removed |
| `&#x27;` for ' in the transcription (*ba&#x27;d az*) | 67 | decoded |
| Right-to-left marks (U+200F), non-breaking spaces | 315 | removed |
| Arabic ي and ك instead of Persian ی and ک | 17 | replaced |
| The same note twice (زبان – język, شیر – lew, دور – daleko) | 12 | merged, keeping the one with more reviews |
| The same Persian, the Polish worded differently (معمولا: zwykle, zazwyczaj) | 2 | merged, both Polish kept as variants |
| One script, two meanings (مه: mgła, maj; مشتری: Jowisz, klient; سبک, خودکار) | 4 | kept, marked as homographs so they are never each other's wrong answers |
| No Polish (گاوها روی علفزار چرا می‌کنن) | 1 | left out, listed |
| *č* for the sound written *c* elsewhere (*čāy*, *čangāl*; *c* in all the rest), ’ or ʼ for ', stress marks (*xúbi*) | a few | written *c* and ', stress marks removed |
| ʿeyn and hamze written in the script but not in the transcription (*davā*, *šer*, *motadel*), a hamze missing in the script (متاسفم, تاثیر), ' at the start of a word (*ʼerāq*) | 29 | fixed (`FIXES` in `tools/anki_import.py`); to be fixed in Anki too |
| Formal script with colloquial transcription (ترافیک افتضاح است – *Terāfik efezāhe*) | some | listed; such a note cannot be a reading card until script and transcription agree |
| Pictures that need the Polish next to them (⬜💤 poduszka, 骨 kość) | many of the 849 | `p` cards only for pictures marked clear by themselves |
| Slips in the Polish (*I'm większy dach*) | a few | listed |

The wrong answers need what the deck lacks: a **theme** for each note (body, clothes, food, weather…) and whether its picture is clear by itself. They are kept in a separate file, `data/extra.js`, by Anki note id, so that importing again does not lose them. They can be filled in once with a language model and checked; until then, the neighbours of a note in the order of the deck stand in for its theme.

Wrong answers are always of the same kind as the right one (word, verb, sentence), of similar length, never another meaning of the same Persian (homographs) and never a note with a Polish meaning in common (*strona* is both طرف and صفحه).

## Files

The app lives in this repository, apart from MaxApki: it has no rewards, one language, its own kinds of card, and content for adults; MaxApki's `index.html` has coins and the eight apps woven through it. The code is built the same way: one `index.html`, plain JavaScript, no build step, progress in `localStorage`.

| File | What |
| --- | --- |
| `index.html` | the page, styles and interface |
| `cards.js` | the cards made from the notes: kinds, ids, what each waits for, the wrong answers |
| `persian.js` | the script: normalising ی ک and half-spaces, vowel marks, letters by dots and by sound, words of a sentence |
| `said.js` | whether two sentences are the same but for formal or colloquial forms, the pronoun and the word order |
| `answer.js` | whether a typed answer, in transcription or script, is right, nearly right or wrong |
| `srs.js` | FSRS, copied unchanged from MaxApki, with its tests |
| `backup.js` | the backup on GitHub, copied from MaxApki (file `<person>/perski.json`) |
| `i18n.js` | the interface text |
| `data/notes.js` | the notes, made by `tools/anki_import.py`; not edited by hand |
| `data/extra.js` | themes and clear pictures, by note id |
| `data/gaps.js`, `data/questions.js`, `data/opposites.js` | written cards (phase 2) |
| `tools/anki_import.py` | the deck to `data/notes.js`, and the Anki progress to a progress file |
| `sw.js`, `manifest.webmanifest`, `icons/`, `fonts/` | the offline web app |
| `tests/` | `node --test`: FSRS against py-fsrs, answer checking, the cards (every note gives its kinds, four different answers, no homograph among the wrong ones, misreadings that differ from the right reading), the import |

Card ids are `<note id>.<kind>` (`1743928677056.r`). The review log needs a number, which is the note id × 100 plus the number of the kind.

`tasks.py` and the two `.tsv` files are the earlier start of this; once `tools/anki_import.py` reads the deck directly, they are no longer needed.

## Phases

1. **The deck.** The import and the clean-up; kinds `m`, `t`, `r`, `k`, `e`, `b`, `v`, `z`; scheduling, the two daily limits, Back; the progress view and settings; progress from Anki; progress to a file; the offline app.
2. **Written content.** Themes and clear pictures; `p`, `g` (from the deck, then written), `q`, `o`, `h`, `l`; the backup on GitHub.
3. **Sound.** Built: answers by voice (`a`, `s`, `u`, `q`), recordings of every phrase, and heard cards (`h` meaning by ear, `d` dictation with tiles, `o` a question heard). Few devices have a Persian voice for `speechSynthesis`, so the audio is generated and stored with the app; Chrome's speech recognition does know Persian (`fa-IR`).

## Open questions

1. **Where do new notes come from?** Anki, exported and imported again (as planned here), or a form in the app, or a file in the repository edited by hand.
2. **Colloquial or formal?** The deck mixes them. Should a note hold both (*dandun* / *dandān*, میکنن / میکنند), so that both count and reading cards stay right?
3. **Interface languages.** Polish only, or also English (the content stays Polish)?
4. **Name.** "Perski" for now.
