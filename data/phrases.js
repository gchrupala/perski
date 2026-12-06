/*
 * The phrases of the app: colloquial Tehrani Persian (formal in proverbs and
 * the language of news), with Polish, at the levels A1 to B2.
 *
 * Written for this app from the Anki deck "Perski": its phrases and sentences
 * were kept (ids a<note id>, with "anki": the note id, so that their Anki
 * progress can move over), and each of its single words was put into a phrase
 * (ids w<note id>), each verb into a sentence (v<note id>). "words" lists the
 * Anki notes of words a phrase uses (data/words.js), shown under the card.
 * Not checked by a teacher.
 *
 * The transcription is that of the deck (persian.js): c for چ, ' for ʿeyn and
 * hamze inside or at the end of a word, the ezafe and "and" (o) joined to
 * their word (ketābe man, garmo narm).
 *
 * fa and tr have the same number of tokens (PERSIAN.tokens), matching one to
 * one: words separated by spaces, with half-spaces (U+200C) joining the parts
 * of a word, and a script word و (or va, in formal Persian) belonging to the
 * word before it, so that گرم و نرم matches garmo narm. gap: the token left out
 * on gap cards (i, from 0) and three wrong options [Persian, transcription].
 * Ids are kept in the progress: never change the id of a phrase, and never
 * reuse one.
 */
(function (root) {
  'use strict';
  const PHRASES = [
    {"id": "w1744532337120", "level": "A1", "theme": "body", "fa": "سرم درد می‌کنه.", "tr": "Saram dard mikone.", "pl": "Boli mnie głowa.", "emoji": "🤕", "words": [1744532337120], "gap": {"i": 2, "wrong": [["می‌کنم.", "mikonam."], ["کرد.", "kard."], ["بکنه.", "bokone."]]}},
    {"id": "w1744532337121", "level": "A1", "theme": "body", "fa": "دستامو شستم.", "tr": "Dastāmo šostam.", "pl": "Umyłem ręce.", "emoji": "🧼", "words": [1744532337121], "gap": {"i": 1, "wrong": [["می‌شورم.", "mišuram."], ["شستی.", "šosti."], ["بشورم.", "bešuram."]]}},
    {"id": "a1744532337100", "level": "A1", "theme": "home", "fa": "چراغ خاموش شد.", "tr": "Cerāq xāmuš šod.", "pl": "Światło zgasło.", "emoji": "💡", "words": [], "gap": {"i": 1, "wrong": [["روشن", "rowšan"], ["گرم", "garm"], ["سرد", "sard"]]}, "anki": 1744532337100},
    {"id": "w1744532337122", "level": "A1", "theme": "food", "fa": "یه لیوان آب لطفاً", "tr": "ye livān āb lotfan", "pl": "szklankę wody, proszę", "emoji": "🥛", "words": [1744532337122], "gap": {"i": 1, "wrong": [["بشقاب", "bošqāb"], ["کاسه", "kāse"], ["قاشق", "qāšoq"]]}},
    {"id": "w1744532337123", "level": "A1", "theme": "basics", "fa": "اسمت چیه؟", "tr": "Esmet ciye?", "pl": "Jak masz na imię?", "emoji": "👋", "words": [], "gap": {"i": 0, "wrong": [["اسمم", "esmam"], ["اسمش", "esmeš"], ["اسممون", "esmemun"]]}},
    {"id": "v1744532337124", "level": "A2", "theme": "city", "fa": "دیروز رفتم بازار.", "tr": "Diruz raftam bāzār.", "pl": "Wczoraj poszedłem na bazar.", "emoji": "🛍️", "words": [], "gap": {"i": 1, "wrong": [["میرم", "miram"], ["رفتی", "rafti"], ["برم", "beram"]]}},
    {"id": "w1744532337125", "level": "A2", "theme": "nature", "fa": "امروز هوا خیلی سرده.", "tr": "Emruz havā xeyli sarde.", "pl": "Dziś jest bardzo zimno.", "emoji": "🥶", "words": [], "gap": {"i": 3, "wrong": [["گرمه.", "garme."], ["سرد.", "sard."], ["سردی.", "sardi."]]}},
    {"id": "w1744532337126", "level": "A2", "theme": "food", "fa": "نون و پنیر", "tr": "nuno panir", "pl": "chleb z serem", "emoji": "🧀", "words": [], "gap": {"i": 1, "wrong": [["شیر", "šir"], ["کره", "kare"], ["تخم‌مرغ", "toxmemorq"]]}},
    {"id": "w1744532337127", "level": "B1", "theme": "feelings", "fa": "باید بهش بگم.", "tr": "Bāyad beheš begam.", "pl": "Muszę mu powiedzieć.", "emoji": "🗣️", "words": [], "gap": {"i": 2, "wrong": [["گفتم.", "goftam."], ["میگم.", "migam."], ["بگی.", "begi."]]}},
    {"id": "w1744532337128", "level": "B1", "theme": "work", "fa": "فردا جلسه داریم.", "tr": "Fardā jalase dārim.", "pl": "Jutro mamy zebranie.", "emoji": "📅", "words": [], "gap": {"i": 1, "wrong": [["کلاس", "kelās"], ["مهمونی", "mehmuni"], ["امتحان", "emtehān"]]}},
    {"id": "w1744532337129", "level": "B2", "theme": "proverbs", "fa": "جوجه را آخر پاییز می‌شمارند.", "tr": "Juje rā āxare pāyiz mišomārand.", "pl": "Nie dziel skóry na niedźwiedziu.", "emoji": "🐣", "words": [], "gap": {"i": 3, "wrong": [["بهار", "bahār"], ["تابستان", "tābestān"], ["زمستان", "zemestān"]]}},
    {"id": "w1744532337130", "level": "B2", "theme": "society", "fa": "دولت قیمت بنزین را افزایش داد.", "tr": "Dowlat qeymate benzin rā afzāyeš dād.", "pl": "Rząd podniósł cenę benzyny.", "emoji": "⛽", "words": [], "gap": {"i": 4, "wrong": [["کاهش", "kāheš"], ["تغییر", "taqyir"], ["اعلام", "e'lām"]]}},
  ];
  const api = { PHRASES };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PERSKI_PHRASES = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
