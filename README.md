# Perski

A browser app for an adult learning colloquial (Tehrani) Persian from Polish. It works like [JęzykiMax](https://github.com/gchrupala/maxapki#językimax): it shows a card, checks the answer by itself, rates it and schedules the card with FSRS. It has no coins or rewards, and for now nothing is read aloud. The cards are phrases and sentences, not single words, at the levels A1 to B2.

The plan is in [docs/design.md](docs/design.md); this file describes what is built.

## Running it

Open `index.html` in a browser. There is no build step and no server is needed.

Run the tests with Node 18 or later:

```
npm test
```

To install it on a tablet or phone, the files need an https address, such as GitHub Pages (repository Settings → Pages → Deploy from a branch). Then, in Safari, Share → "Add to Home Screen", or in Chrome, ⋮ → "Install app". It then opens full screen and works without internet (`sw.js` keeps a copy and checks for a new one at each start). Progress is stored on the device, and can be synced through a private GitHub repository (see [Sync](#sync)) or moved as a file.

## Content

`data/phrases.js` holds 2122 phrases, written for this app from the Anki deck "Perski" (1902) and from the notes of Persian lessons and words asked for in the app (220):

| Level | Phrases |
| --- | --- |
| A1 | 291 |
| A2 | 772 |
| B1 | 732 |
| B2 | 281 |

- The phrases and sentences of the deck were kept, corrected where needed (ids `a<Anki note id>`).
- Each single word of the deck was put into a short phrase or sentence where it is used as people use it (*Saram dard mikone.* for سر, head), with the id `w<note id>`. Several words may share one phrase.
- Each verb of the deck ("infinitive / present") was put into a sentence with the verb conjugated, in various persons and tenses (`v<note id>`).
- The most useful words and turns of speech of the lesson notes that the deck lacked were put into phrases in the same way (`n<number>`, in `content/017.txt` and `018.txt`), with the spelling, transcription and translations of the notes corrected. The words they bring (135) are written with them (`new:`) and count as words of the deck.
- Each phrase has a level (A1 to B2, judged by its words, grammar and topic), a theme (food, city, feelings and so on), the Anki words it uses (shown under the card once it is answered, from `data/words.js`), and a gap: the token left out on gap cards, with three wrong options.
- Script and transcription are in the same register: colloquial (اون – *un*, می‌رم – *miram*, خونه – *xune*), except proverbs and the language of news at B2, which are formal in both.
- The transcription is that of the Anki deck. It writes ā a e o i u, ow, ey, b p t s j c h x d z r ž š q f k g l m n v y, with *c* for چ (*Cerāq*, *cešm*). It writes ' for ʿeyn and hamze inside a word or at its end (*ba'd*, *sā'at*, *šoru'*), and nothing at its start (*asal*, *aks*). The ezafe is joined to its word (*ketābe man*, *xuneye mā*), and so is "and" (*garmo narm*, *mano to*, *šasto panj*).
- The object marker را is joined in colloquial phrases, as *-o* after a consonant and *-ro* after a vowel (کتابو – *ketābo*, خونه‌رو – *xunaro*). The indefinite *-i* after a vowel is written *-yi* (*bacceyi*).
- The script and the transcription of a phrase match word for word (`PERSIAN.tokens`), for gap and building cards. A script word that is only و belongs to the word before it, so گرم و نرم matches *garmo narm*. In formal Persian, *va* is written apart and belongs to the word before it in the same way. A compound is written with a half-space (ZWNJ) and is one word in both (کیسه‌خواب – *kisexāb*).

The phrases are written in `content/*.txt`, one line each, and `tools/build_phrases.py` makes `data/phrases.js` from them and the notes of `data/anki.json`:

```
python3 tools/build_phrases.py          # write data/phrases.js
python3 tools/build_phrases.py todo 20  # the next 20 notes no phrase keeps or uses
```

A line gives the id, level, theme and gap of a phrase, and its Persian, transcription, Polish and picture where they differ from the note (the format is at the top of the tool). `content/questions.txt` gives 65 A1 statements a question they answer. Each question has only a few right answers, all listed: an option of the question (… یا …), yes or no, a fact (موز چه رنگیه؟), or what a Polish hint names (کجات درد می‌کنه؟ – głowa: سرم); the format is at the top of the file. The tool finds the Anki words of a phrase by their Persian, except forms with more than one meaning (`NO_AUTO`), which a line names with `w:`. It also puts the half-space the deck often leaves out after the verb prefix می or نمی (میکنم → می‌کنم), but not in words such as میز or میوه (`NOT_PREFIX`, `NOT_VERB`).

The content has not been checked by a teacher.

## Cards

Each phrase gives cards of up to seven kinds: four that every phrase (or every phrase long enough) has, one typed card, one spoken card and one heard card.

| Kind | Shows | Answer | Phrases |
| --- | --- | --- | --- |
| Znaczenie (meaning) | the Persian, with its transcription | pick the Polish of 4 | all |
| Tłumaczenie (translation) | the Polish, with its picture | say or type the Persian; picking it of 4 is a hint (of a phrase of more than 6 words, pick it of 4) | all |
| Luka (gap) | the Polish, and the Persian with a gap | pick the missing word of 4 | 2+ words |
| Układanie zdań (building) | the Polish | tap the Persian words in order | 3+ words |
| Czytanie (reading) | the Persian script alone | type the transcription | typed |
| Pisownia (spelling) | the transcription and the Polish | type the Persian script | typed |
| Czytanie na głos (reading aloud) | the Persian script alone | say it | spoken, see below |
| Luka na głos (gap aloud) | the Polish, and the Persian with a gap | say the missing word, or the whole sentence | spoken, 2 to 5 words with a gap |
| Pytanie (question) | a question in Persian, its Polish and a hint | answer it aloud | the 65 phrases with a question |
| Ze słuchu (by ear) | the recording of the phrase alone | pick the Polish of 4 | heard, see below |
| Dyktando (dictation) | the recording alone | tap the Persian words heard, in order | heard, 3 to 8 words |
| Pytanie ze słuchu (question heard) | the recording of a question alone | pick the sentence that answers it of 4 | the 53 of them that do not ask "X or Y?" |

- **Typed cards.** Typing is slow, so they are kept rare: of the phrases of up to 3 words a third have spelling and two ninths reading, the others and the longer ones none (`CARDS.typedKind`). It comes from the phrase id, so it is the same on every device: 220 reading and 342 spelling cards. Reading cards started before there were so few stay in the progress but do not come.
- **Spoken cards.** Every phrase of up to 6 words has one, reading aloud or the gap aloud, also chosen by the phrase id (`CARDS.spokenKind`); a phrase with a question has the question instead. That makes 845 reading aloud, 1175 gap and 65 question cards. See [Spoken answers](#spoken-answers).
- **Heard cards.** Every phrase has one (`CARDS.listenKind`): a phrase with a question has the question (but not "X or Y?", whose answer is given away by its words), a third of the others of 3 to 8 words dictation, and the rest their meaning by ear, chosen by the phrase id. See [Recordings](#recordings).
- **Translation.** The Persian is recalled: said (🎤), or typed in script or transcription. "Podpowiedź" shows four answers to pick from; the right one then counts as Hard. A phrase of more than 6 words is not recalled, since speech recognition gets some word of it wrong too often: its four answers are there at once, and are rated like those of a gap (`CARDS.recalled`). Where speech is not recognised, or is put away, it is typed.
- **The wrong answers** of meaning and translation are other phrases that share words with the right one (Persian words and deck words, rare ones counting more), so that knowing one word is not enough. They have the same form where possible (a question among questions, a phrase without a capital among others like it), and are of the same theme and level and of a similar length. A phrase whose Polish is the same apart from case and punctuation is never one of them.
- **Building.** The tiles are the words of the sentence and two that do not belong (wrong options of its gap, or a word of a similar phrase), without punctuation or capital letters, which would give away the first and last word. Tapping a placed tile takes it back. The sentence is checked once all its words are placed; only the order of the phrase counts.
- **Reading, spelling.** See [Typed answers](#typed-answers). Spelling needs a Persian keyboard on the device (on Android, add Persian in the keyboard's languages); it can be switched off in the settings.

A phrase starts with its meaning card. The others wait until the meaning is learned: at once if it was right the first time, otherwise past its first-day steps. They then come one a day, those that ask most first: translation, heard, spoken, typed, building, gap (`CARDS.EXERCISE_ORDER`); no new card of a phrase comes on a day when another card of it was answered (as Anki buries siblings). Of six new exercises, three are translations, two heard, spoken or typed, and one building or gap, while there are any. With meaning switched off, a phrase starts with its other cards.

Writing (`k`) and speaking (`s`) from the Polish were kinds of their own before the translation asked the same. Their cards no longer come, but stay in the progress and the review log.

### New cards

- Two daily limits: **new phrases** (10 by default), started with their meaning card, and **new exercises** (20), the later kinds of phrases already started. When both are used up, "+5 nowych wyrażeń" and "+10 nowych ćwiczeń" add more for the day.
- New phrases come from the levels that fit the learner, at random within a level. `level.js` estimates how much of each level is known at first sight, from the last 30 phrases of the level seen for the first time (less what guessing among four gives) and the last level check; a level with no answers yet is taken to be 25 points harder than the one before. A level opens as the one before it gets known, gradually from 60% to 85%. The open levels then share the new phrases by how many phrases each has left, so that they are learned side by side and all come to an end at about the same time; a level that is known itself gets up to half less for its size. What is known is only a guess from a few answers picked among four, so it moves the shares but does not send all the phrases to one level. Levels can be switched off in the settings; started cards of a level switched off do not come either.
- **Level check** ("Sprawdź" in the settings, offered at the first start): phrases not started yet, from A1 up. The learner recalls the meaning, uncovers it and says "Znam", "Prawie" or "Nie znam". A level takes 5 phrases if all or hardly any are known, otherwise 8, and the check ends with a level of which less than 40% is known, so it takes 5 to 32. It changes no cards. Its answers count twice as much as the first sight of a phrase, and fade as 20 new phrases of the level come after it; phrases first seen before it count half. The present mix is shown in the settings and in "Postępy".
- Cards due in their learning steps come first; otherwise the next card is drawn at random from today's reviews and new cards, never one of the phrase answered just before unless nothing else is left.

### Scheduling and ratings

`srs.js` is the FSRS-6 scheduler of MaxApki, unchanged: learning steps of 1 and 10 minutes, a relearning step of 10 minutes, a day that starts at 4 am, fuzz, and a target recall of 90% (80% to 95% in the settings). A new card answered right (Good or Easy) skips the learning steps (`CARDS.answer`): it does not come back that day, and a phrase whose meaning was right the first time comes back after a week or more. The app chooses the rating:

| Answer | Rating |
| --- | --- |
| Wrong, "Nie wiem", or the time limit | Again |
| Nearly right (typed, or the word of a gap said in another sentence), picked after "Podpowiedź", or right but slow (over 3 times the Easy time) | Hard |
| Right | Good |
| Right within the Easy time, or the meaning of a new phrase right the first time and not slow | Easy |

The Easy time is 5 seconds for meaning and gap cards (0.7 s more for each word past two), 4 seconds plus 1.5 a word for building, the first letter within 7 seconds for reading and 8 for spelling (the time to switch keyboards), and speaking within 6 seconds of the card for reading aloud and the gap, 7 for the question and, said or typed, the translation. The time of a heard card runs from the end of its recording, with the Easy times of meaning and building. A typed or spoken answer is never Hard for being slow. Any other right answer picked among four the first time a card is seen is never Easy, since it may be a guess; nor is any answer during the learning steps. These times are guesses, to be checked against the review log.

After a wrong pick the right answer is marked, and tapping it goes on. After a wrong sentence the right one is shown.

### Typed answers

Reading cards are answered in transcription, translations in transcription or script (`ANSWER.checkRecall`). Before comparing (`ANSWER.check`), both the answer and the phrase are folded: case, spaces, punctuation, hyphens and apostrophes do not count, and letters may be typed the usual ways: *sh* for š, *ch* or *č* for c, *kh* for x, *gh* for q, *zh* for ž, *aa* for ā. Then:

- the same: right;
- different only in ā/a, a doubled consonant (*morabbi*/*morabi*), *ow*/*o* or *ey*/*e*: nearly right, rated Hard;
- otherwise wrong. The right answer is shown and is typed out to go on.

Hard moves a card on to its next step on the first day, as Good does (in Anki it repeats the step, so a card always rated Hard would come back without end).

After a wrong or nearly right answer, "Moja odpowiedź była dobra" counts it as right (Good) and keeps it as an answer that counts for that card from then on: colloquial and formal Persian both have right answers the phrase does not list. The review log marks such answers "(uznana)".

The buttons under the field type ā š ž x q ', for keyboards without them.

Spelling cards are answered in Persian script (`ANSWER.checkScript`). Spaces, half-spaces, punctuation, vowel marks and the Arabic forms ي ك do not count, so می‌کنم, می کنم and میکنم are all right. Different only in the hamze or the madda (اسان for آسان, مسیله for مسئله): nearly right, rated Hard. Otherwise wrong, and as above the right answer is typed out to go on, and "Moja odpowiedź była dobra" keeps an answer.

### Spoken answers

A spoken card says what to do in a band at its top: read aloud, say it in Persian, fill the gap, answer the question. 🎤 (or Space) starts listening; the browser's speech recognition (`fa-IR`) stops by itself when the speaking stops (after a pause in the middle of a translation or of reading aloud it listens on: `SAID.begins`), and what it heard is checked (`ANSWER.checkSaid`, `checkGapSaid`). Numbers it writes in digits are read as words, and the object marker it writes apart or formal (کتاب را, کتاب رو) counts as joined (کتابو), as do a few spellings of the same word (یه, یک); spaces, half-spaces and punctuation do not count. Of the recognizer's guesses, the best counts. A phrase it writes twice over counts once. A phrase said from its Polish, and the answer to a question, may also be put in another way: formal or colloquial (مادرم پرستار است for مامانم پرستاره), with or without the subject pronoun, with a word of time or a preposition in another place (`said.js`), or with the other words listed in `content/variants.txt`.

- Reading aloud and translation: the whole phrase. The hamze and the madda do not count: they are not heard, and the recognizer often leaves them out.
- The gap: the whole sentence, the missing word alone, or the word with words of the sentence around it (ساعت ده) are right; the word in another sentence is nearly right.
- The question: the phrase, or one of the answers listed for it (سرم or سرم درد می‌کنه for کجات درد می‌کنه؟ – głowa), whole; nothing else counts. A wrong answer shows them.

A wrong answer shows what was heard and the right answer; "Moja odpowiedź była dobra" counts it as Good and keeps it, as for typed answers, and "Dalej" goes on. Nothing heard: 🎤 can be tapped again. The time limit does not apply.

"Nie mogę teraz mówić" puts the spoken cards away for an hour: this card goes back unanswered, and the header shows "🎤 od <time>", which brings them back when tapped. They do not come either when the browser has no speech recognition (Firefox) or the device is offline, since Chrome's recognition runs on Google's servers. The recognition needs the permission for the microphone.

### Recordings

Every phrase and question has a recording (`audio/`), read by an AI voice: ElevenLabs Eleven v3, voice Sarah, chosen by ear among three voices on 20 phrases. It reads Persian without vowel marks, so some words came out wrong. All were checked by a model that writes down what it hears, and about 90 were recorded again with vowel marks (`content/audio.txt`); such a check finds only some of the mistakes.

- 🔊 in the header is a switch that stays on until it is tapped off (🔇), and is kept with the settings. While it is on, each recording plays by itself once a card: at once on heard cards, on meaning cards, and for the question of a Pytanie card; after the answer on the others, where it would give the answer away. While it is off, recordings play only when tapped. 🐢 plays slower. The next card waits for the recording to end.
- A heard card shows no text until it is answered. Space or 🔊 plays it again. The time limit does not apply. "Nie mogę teraz słuchać" puts the heard cards away for an hour and stops recordings playing by themselves; "🎧 od <time>" in the header brings them back.
- "Złe nagranie?" marks a recording as bad, after the answer or, once "Cofnij" has brought the card back, before it. On cards that play before the answer it is always there, and marking a heard card then skips it unanswered. A marked recording no longer plays by itself, and its heard card does not come until there is a new take. "Kopiuj listę złych nagrań" in the settings copies the marked ones, to be recorded again. The marks are synced.
- A recording is kept on the device once played (`sound.js`); "Pobierz wszystkie" in the settings fetches them all (25 MB). Offline, only the heard cards whose recording is on the device come.

`tools/make_audio.py` makes the recordings of new and changed phrases, through OpenRouter (the key in `OPEN_ROUTER_TOKEN`; $0.08 for 1000 characters, $3.33 for all of them). Without `--spend` it only says what it would cost. To record a bad one again, give it in `content/audio.txt` another take, or its text with vowel marks (گِل), or a word of it in IPA (with v4: `"/næqˈdiː/"`), or the other model.

The recordings are AI-generated. Under the [terms of ElevenLabs](https://elevenlabs.io/use-policy) they may not be used to train or improve AI models (`audio/README.md`).

## The screen

- Persian is set in Vazirmatn, right to left; the interface and the transcription in Lexend.
- "Transkrypcja": shown with the script ("zawsze", by default), or only once a card is answered ("po odpowiedzi"). On reading and reading-aloud cards it is the answer, so it never shows before; on spelling cards it is the question, so it always shows.
- Once a card is answered, the phrase is shown under it in full (script, transcription, Polish, picture), with the Anki words it uses and when the card comes back. The next card comes after 4 seconds ("Następna karta po": at once, 2, 4 or 8 seconds, or on "Dalej"); "Zatrzymaj" keeps the card on the screen.
- "Cofnij" (or Ctrl+Z, ⌘Z) takes back the last answer and asks the card again with the same answers, through all the answers given since the app was opened that day.
- "⚐ Zgłoś błąd" on a card, in the list of phrases and in "Postępy" writes down a note of what is wrong with a phrase. Before the answer the phrase itself is not shown there. The notes change nothing in the phrases: they are kept and synced with the progress (`notes`), and stay when that is erased. A note goes by itself once it is dealt with: its phrase and time are then written in `data/fixed.js` (a later note about the phrase stands). A phrase that has changed without that is marked so in the list.
- 🔍 lists all the phrases: search in Persian, transcription or Polish, filters by level, theme, and started, reported or with a bad recording. A phrase opens to all that its cards show: recordings, words, the gap and its wrong options, the question and its answers. "zgłoszone" also has a button that copies the reports.
- "+ Dodaj wyrażenie" under 🔍 keeps a word to be added, with a note (`wishes` in the progress, synced; "czekają na dodanie" lists and copies them). The app makes no cards from it: phrases are written in `content/`, and the id of the wish goes with their ids into `ADDED` in `data/fixed.js`, which takes it off the list and lets its phrases come before the other new ones, only for the one who asked.
- 📖 lists texts to read ("Czytanki", `read.js`). Underlined words show an explanation when tapped, a sentence its transcription; "Transkrypcja" shows that of all the sentences. The texts may be private and this repository is public, so none is here: they are loaded from a file ("Wczytaj z pliku"; its format is at the top of `read.js`) and kept on the device and, with the sync on, in `<person>/perski-czytanki.json` of the private repository, from where they come to the other devices when 📖 is opened.
- "Ucz się teraz" on a phrase not started yet, under 🔍, asks it at once, besides the new phrases of the day and also from a level switched off; its other cards then come before those of the rest (`first` in the progress).
- Keys: 1 to 4 pick an answer, Enter or Space go on, Enter checks a typed answer, Space starts listening on a spoken card.
- The header counts the cards still to be answered today: reviews, cards in their learning steps that come back today, and the new cards the daily limits leave (each card once, though a card in its learning steps comes back until learned). While spoken cards are put away, it shows until when; tapping it brings them back.
- A time limit for an answer can be set (30, 60 or 90 seconds; none by default). It pauses while a panel is open or the app is hidden.

## Progress

"Postępy" shows the answers of the day (and the share right), the phrases started and learned; for each level, a bar of its phrases by stage (in their steps, some cards learned, learned: all their cards past the first-day steps, mastered: all their cards with an interval of 21 days or more, not started), which opens a square for each phrase, coloured by the same stages, that shows the phrase and the state of its cards when tapped; and two column charts, the answers of each day of the last 14 to 30 days and the cards due in each of the next 14 days. The stages are one teal ramp, darker as a phrase is known better.

The settings save the progress to a file (`Perski-<date>.json`) and load it again, on this or another device; loading replaces the progress (the app warns when this device has newer answers). They also copy the review log as CSV, whose first five columns are the input of the [FSRS optimizer](https://github.com/open-spaced-repetition/fsrs-optimizer) (a card's number is the digits of its phrase id × 100 plus the place of its kind in `CARDS.KINDS`); move the clock a day ahead, to see reviews come back; and erase the progress (two taps; the settings stay).

### Sync

The progress can be synced with `<person>/perski.json` in a private GitHub repository, such as `gchrupala/app-data`, next to the data of Przepisy, Doczytania and Myo. In the settings, under "Synchronizacja przez GitHub", enter the repository, a name and a fine-grained personal access token with "Contents: Read and write" for that repository only, then tap "Połącz". If Przepisy, Doczytania or Myo is already connected in the same browser (they are on the same site), its connection is filled in.

A sync pulls the file, merges it with the progress of the device, and pushes the result when it differs (`sync.js`). It runs a minute after an answer or a change of settings, when the app is opened, left or brought back, and when the device gets back online; "Synchronizuj teraz" runs it at once. The merge keeps, for each card, the copy answered last, and every answer of both logs, so several devices add up. An answer taken back with "Cofnij" is remembered for 90 days, so its copy on another device does not come back. Erasing the progress or loading it from a file starts it anew, and other devices then keep only what they answered after that. The newer settings win; the clock moved for testing stays on its device. Each push is a commit, so the history of the file keeps every earlier version. The file has the format of a saved progress file, one card and one answer a line.

The connection is stored on the device only (`perski:sync`), not in progress files or the repository. "Odłącz" removes it; the progress and the file stay. A failed sync shows "⚠ Synchronizacja" in the header; being offline does not count as failing.

### Progress from Anki

The phrases kept from the deck (`a` ids) can take their Anki progress along:

```
pip install zstandard
python3 tools/anki_import.py progress Perski.apkg data/phrases.js > anki-progress.json
```

Loading `anki-progress.json` in the settings adds the Anki cards fa-pl, pl-fa and Persian->Latin of those phrases as their meaning, translation and reading cards (a reading card comes only for a phrase whose typed card is reading), with their FSRS stability, difficulty, last review and due date, and their reviews in the review log. Cards already started in the app are kept. The other kinds of those phrases then come as new exercises, and the phrases written for single words start new. The file is personal: do not commit it (the repository is public).

## Files

- `index.html`: the page, styles and interface.
- `cards.js`: the cards of a phrase, what each waits for, today's queues, the answers to pick from, the tiles and the ratings.
- `persian.js`: the script and the transcription: comparing and folding, and Persian heard by speech recognition (`spoken`).
- `level.js`: how much of each level is known, the shares of the levels in the new phrases (from that and what is left of each), and the level check.
- `browse.js`: finding phrases, and the errors reported in them.
- `said.js`: whether two Persian sentences are the same but for the way they are put.
- `answer.js`: whether a typed answer (transcription or script) or an answer said aloud is right, nearly right or wrong.
- `srs.js`: FSRS, from MaxApki.
- `sound.js`: fetching, keeping and playing the recordings.
- `read.js`: the texts to read: their file, its sync, and where the explained words are.
- `sync.js`: the sync with GitHub and the merge of two progresses.
- `data/phrases.js`: the phrases.
- `data/words.js`: the words of the deck and of the lessons that the phrases use; made by `tools/anki_import.py words data/anki.json data/phrases.js`.
- `data/version.js`: the number and date of the version, shown at the end of the settings; `node tools/version.js` raises it before each merge into `master`.
- `audio/`, `data/audio.js`: the recordings and the list of their versions; made by `tools/make_audio.py`.
- `data/anki.json`: the notes of the Anki deck, cleaned up; made by `tools/anki_import.py notes Perski.apkg` (HTML and invisible marks removed, Arabic ي ك replaced, the few *č* and *ʼ* of the deck written *c* and ', duplicates merged, and 129 notes corrected: typing mistakes, compounds joined with a half-space, and the ʿeyn and hamze made to agree between script and transcription (`FIXES` in the tool).
- `content/*.txt`: the phrases, as written, `content/questions.txt` the questions, `content/questions_wrong.txt` the wrong answers to them when heard, `content/variants.txt` other ways to say a phrase, and `content/audio.txt` the recordings made in another way; see [Content](#content).
- `tools/build_phrases.py`: makes `data/phrases.js` from `content/` and lists the notes left.
- `tools/make_audio.py`: records the phrases; see [Recordings](#recordings).
- `tools/anki_import.py`: reads the Anki deck (notes, words, progress).
- `tools/make_icons.js`, `icons/icon.html`: the app icon, a pomegranate, and how the PNG files are made. Its outline follows the proportions of ["Pomegranate icon black 01"](https://commons.wikimedia.org/wiki/File:Pomegranate_icon_black_01.svg) by Mushki Brichta (CC BY-SA 4.0).
- `manifest.webmanifest`, `sw.js`, `icons/`, `fonts/`: the installable, offline app. Lexend and Vazirmatn are under the SIL Open Font License.
- `docs/design.md`: the plan.
- `speech.html`: the test of speech recognition in Persian made before the spoken cards: translation, reading aloud, gaps and questions; each card says plainly whether to read aloud or to answer. It shows what the browser heard and whether it matches (numbers in digits and the object marker apart or formal are matched with `PERSIAN.spoken`), and the attempts can be copied as TSV.
- `tests/`: FSRS against py-fsrs (from MaxApki), the script and transcription, typed answers, the cards and queues, and the content (ids, levels, themes, matching tokens, gaps, every Anki word in a phrase, four different answers on every card, one typed card for each short phrase, at most one spoken card, every question answered by its phrase and its word and not by itself said back or its wrong answers, a recording of the present text of every phrase), answers said aloud, and the sync (merging, the file, the calls to GitHub).
- `perski.tsv`, `perski_fixed.tsv`, `tasks.py`: the earlier start, from before the deck was read directly.

## Limitations

- The recordings have mistakes: see [Recordings](#recordings). The spoken cards need Chrome (or another browser with speech recognition) and a connection.
- There is no on-screen Persian keyboard: spelling cards need one on the device.
- The default FSRS parameters were fitted on Anki users in general; the Anki deck's own parameters are not used.
- The sync merges cards and answers; today's counts of new cards add up as the larger of the two, so an answer undone on one device is still counted there for the day on the other.
