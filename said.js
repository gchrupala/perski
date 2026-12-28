/*
 * Whether two Persian sentences are the same but for the way they are put:
 * a phrase said from its Polish may be said in another way than on the card.
 *
 * same(heard, right) allows
 *   - formal for colloquial and back: خوشمزه است خوشمزه‌ست, می‌آیی میای,
 *     نان نون, کتاب را کتابو, مادرم مامانم, کتاب من کتابم;
 *   - a subject pronoun, said or not, that the verb shows (من ... میرم);
 *   - a word of time, or a preposition with its word, in another place
 *     (چرا پیش ما نمیای, چرا نمیای پیش ما).
 * Another word, person, tense or a missing word is not the same. What other
 * words a phrase may be said with is in content/variants.txt.
 *
 * Works in the browser (window.SAID) and in Node (require('./said.js')).
 */
(function (root) {
  'use strict';

  const P = typeof module === 'object' && module.exports ? require('./persian.js') : root.PERSIAN;
  const set = (s) => new Set(s.trim().split(/\s+/));

  // Formal (or another spelling) = colloquial; also with an ending after it.
  const STEMS = Object.entries({
    خانه: 'خونه', آشپزخانه: 'آشپزخونه', نان: 'نون', آن: 'اون', تهران: 'تهرون', باران: 'بارون', خیابان: 'خیابون',
    زبان: 'زبون', آسان: 'آسون', ارزان: 'ارزون', گران: 'گرون', مهربان: 'مهربون', جوان: 'جوون', آرام: 'آروم',
    تمام: 'تموم', فنجان: 'فنجون', شانه: 'شونه', میدان: 'میدون', زمستان: 'زمستون', تابستان: 'تابستون',
    مادربزرگ: 'مادربزرگ', پدربزرگ: 'پدربزرگ', مامان: 'مادر', بابا: 'پدر', بیمارستان: 'بیمارستون', ساختمان: 'ساختمون', مهمان: 'مهمون', قبرستان: 'قبرستون', گلویم: 'گلوم', خانوم: 'خانم', صدای: 'صدا', موهای: 'موها', پاهای: 'پاها',
  }).sort((a, b) => b[0].length - a[0].length);
  const ENDING = /^(و|رو|ا|ها|م|ت|ش|ی|ای|ه|ست|مون|تون|شون|مان|تان|شان|یم|ین|ن)*$/;
  const WORDS = {
    بابای: 'پدر', منتو: 'مانتو', او: 'اون', ایشان: 'ایشون', اگر: 'اگه', دیگر: 'دیگه', چه: 'چی', کمی: 'یکم', همدیگر: 'همدیگه', واسه: 'برای', برا: 'برای',
    در: 'تو', توی: 'تو', داخل: 'تو', الآن: 'الان', اکنون: 'الان', جمن: 'جمعا', واقعن: 'واقعا', لطفن: 'لطفا', حتمن: 'حتما', بعدن: 'بعدا', فعلن: 'فعلا',
    می‌آید: 'میاد', میاید: 'میاد', میآید: 'میاد', آمد: 'اومد', آمدم: 'اومدم', آمدی: 'اومدی', می‌آیی: 'میای', میایی: 'میای', نمیایی: 'نمیای', بیایی: 'بیای',
    چیست: 'چیه', کیست: 'کیه',
    برایم: 'برام', برایت: 'برات', برایش: 'براش', برایمان: 'برامون', برایتان: 'براتون', برایشان: 'براشون',
    بگویید: 'بگین', بگویم: 'بگم', بروم: 'برم', برویم: 'بریم', بروی: 'بری', بیایم: 'بیام', بیاییم: 'بیایم', بنشین: 'بشین', بنشینید: 'بشینین', بگذار: 'بذار', بشوم: 'بشم', بشوی: 'بشی', بشود: 'بشه',
    بدهم: 'بدم', بدهی: 'بدی', بدهید: 'بدین', بخواهی: 'بخوای', بخواهید: 'بخواین', بخواید: 'بخواین', میخواید: 'میخواین', نمیخواید: 'نمیخواین',
  };
  // Present stems: written = said.
  const PRESENT = {
    خواه: 'خوا', آی: 'ا', آ: 'ا', رو: 'ر', گوی: 'گ', گو: 'گ', شو: 'ش', ده: 'د', توان: 'تون', دان: 'دون', خوان: 'خون', مان: 'مون', گذار: 'ذار', نشین: 'شین',
  };
  // Whose third person is written with د. Not خور, آور, بر: می‌خورد also was
  // eating; nor in NOT_YOU those with a past in ید (می‌ترسید, was afraid).
  const THIRD = set('کن زن گیر بین دون خون مون ذار شین رس ترس پوش خند خواب فهم کش بند نویس شناس فروش ریز شنو پرس بار');
  const NOT_YOU = set('ترس پوش خند خواب فهم کش رس پرس دو چرخ رقص');

  function verb(w) {
    const m = /^(ن?می)(.+)$/.exec(w);
    if (!m) return w;
    const [, pre, rest] = m;
    for (const end of ['یم', 'ید', 'ین', 'ند', 'م', 'ی', 'د', 'ن', 'ه']) {
      if (!rest.endsWith(end)) continue;
      const written = rest.slice(0, -end.length);
      if (!Object.hasOwn(PRESENT, written)) continue;
      let stem = PRESENT[written];
      // خواه: می‌خواد; آ: میاد keep their d
      const e = end === 'د' && stem !== 'ا' && stem !== 'خوا' ? 'ه' : end;
      return pre + stem + (e === 'ید' ? 'ین' : e === 'ند' ? 'ن' : e);
    }
    if (rest.endsWith('د') && THIRD.has(rest.slice(0, -1))) return pre + rest.slice(0, -1) + 'ه';
    if (rest.endsWith('ند')) return pre + rest.slice(0, -1);
    if (rest.endsWith('ید') && THIRD.has(rest.slice(0, -2)) && !NOT_YOU.has(rest.slice(0, -2))) return pre + rest.slice(0, -1) + 'ن';
    return w;
  }

  const PAST_YOU = /^(ن?(?:کرد|رفت|بود|داشت|گفت|دید|گرفت|زد|شد|خواست|خورد|هست))(ید|ند)$/;

  function word(raw) {
    // the ending -ye of نتیجه‌ی is often not written
    // nor the ه of رشته‌م, heard as رشتم
    let w = P.normalizeScript(raw.replace(/ه\u200cی$/, 'ه').replace(/(..)ه\u200cا?(م|ت|ش|مون|تون|شون)$/, '$1$2'));
    if (Object.hasOwn(WORDS, w)) return WORDS[w];
    for (const [from, to] of STEMS) {
      if (w.startsWith(from) && ENDING.test(w.slice(from.length))) {
        w = to + w.slice(from.length);
        break;
      }
    }
    // plural: ها and ا (but not خسته‌ام)
    if (w.length > 3 && !/ه\u200cا(م|ی|یم|ین|ن|ند)$/.test(raw) && w !== 'تنها') w = w.replace(/های?(?=(م|ت|ش|رو|مون|تون|شون)$)|ها(?=ی?$)/, 'ا');
    const past = PAST_YOU.exec(w);
    if (past) return past[1] + (past[2] === 'ید' ? 'ین' : 'ن');
    if (/^(دارید|ندارید|باشید|هستید|بفرمایید)$/.test(w)) return w.slice(0, -1) + 'ن';
    if (/^(دارد|ندارد)$/.test(w)) return w.slice(0, -1) + 'ه';
    return verb(w);
  }

  const HAST = { هستم: ['م', 'ام'], هستی: ['ی', 'ای'], هستیم: ['یم', 'ایم'], هستین: ['ین', 'این'], هستن: ['ن', 'ان'] };

  // The words of a sentence, each in one form.
  function words(text) {
    const out = [];
    const raw = P.spoken(text).split(/\s+/).filter(Boolean);
    for (let i = 0; i < raw.length; i++) {
      const t = P.normalizeScript(raw[i]);
      // what the recognizer writes apart: می روم, کتاب ها
      if ((t === 'می' || t === 'نمی') && raw[i + 1]) {
        out.push(word(t + P.normalizeScript(raw[++i])));
        continue;
      }
      if (/^(ها|های|هام|هات|هاش|هارو)$/.test(t) && out.length) {
        out.push(word(P.normalizeScript(out.pop()) + t));
        continue;
      }
      const prev = out[out.length - 1];
      if (t === 'ی' && prev && /ه$/.test(prev)) continue;
      if (t === 'یک' && raw[i + 1] && P.normalizeScript(raw[i + 1]) === 'کم') {
        out.push('یکم');
        i++;
        continue;
      }
      if (t === 'هم' && prev === 'من') {
        out[out.length - 1] = 'منم';
        continue;
      }
      if ((t === 'است' || t === 'ست') && prev) {
        out[out.length - 1] = /[اه]$/.test(prev) ? prev + 'ست' : prev + 'ه';
        continue;
      }
      if ((t === 'ام' || t === 'هستم') && /..ه$/.test(prev || '') && !PRONOUNS[prev]) {
        out[out.length - 1] = prev.slice(0, -1) + 'م';
        continue;
      }
      if (/^(ام|ای|ایم|این|اند)$/.test(t) && prev && raw.length > 1 && /ه$/.test(prev)) {
        out[out.length - 1] = prev + (t === 'اند' ? 'ان' : t);
        continue;
      }
      const w = word(raw[i]);
      if (HAST[w] && prev && !PRONOUNS[prev]) {
        out[out.length - 1] = prev + HAST[w][/[اهی]$/.test(prev) ? 1 : 0];
        continue;
      }
      out.push(w);
    }
    // چه کار and چیکار
    return out.join(' ').replace(/(^| )چی کار/g, '$1چیکار').split(' ');
  }

  const PRONOUNS = { من: 'م', تو: 'ت', اون: 'ش', ما: 'مون', شما: 'تون', اونا: 'شون' };
  const PREPOSITIONS = set('به از با تا تو روی رو زیر پیش پشت برای کنار بدون');

  // کتاب من as کتابم. Not after a preposition or another small word.
  const NO_OWNER = set('به از با تا تو روی رو زیر برای بدون و یا که چرا کی چی کجا اگه این اون هم منم امروز فردا دیروز امشب الان همیشه یک آره نه خیلی');
  function owned(list) {
    const out = [];
    for (const w of list) {
      const prev = out[out.length - 1];
      if (PRONOUNS[w] && prev && !PRONOUNS[prev] && !NO_OWNER.has(prev) && !/^ن?می/.test(prev)) {
        out[out.length - 1] = prev.replace(/([اوه])ی$/, '$1') + PRONOUNS[w];
      } else out.push(w);
    }
    return out;
  }

  // Without the subject pronoun that starts the sentence, if the last word
  // has its person.
  const AGREES = { من: /[^ی]م$/, تو: /ی$/, ما: /یم$/, شما: /ین$/, اونا: /ن$/, اون: /^ن?می.*[هد]$/ };
  function subjectless(list) {
    const [first, ...rest] = list;
    const last = rest[rest.length - 1];
    return AGREES[first] && rest[0] !== 'هم' && AGREES[first].test(last) ? rest : list;
  }

  // The sentence with what may stand elsewhere taken out, and that apart.
  const TIME = set('امروز فردا دیروز امشب دیشب الان همیشه صبحا شبا بعدا هنوز امسال');
  function parts(list) {
    const fixed = [];
    const free = [];
    for (let i = 0; i < list.length; i++) {
      if (TIME.has(list[i])) free.push(list[i]);
      else if (PREPOSITIONS.has(list[i]) && i + 1 < list.length && !/^ن?می/.test(list[i + 1])) free.push(list[i] + ' ' + list[++i]);
      else fixed.push(list[i]);
    }
    return fixed.join(' ') + '|' + free.sort().join('|');
  }

  function forms(text) {
    const list = words(text);
    const out = new Set();
    for (const l of [list, owned(list)]) for (const m of [l, subjectless(l)]) out.add(parts(m).replace(/ /g, ''));
    return out;
  }

  function same(heard, right) {
    const a = forms(heard);
    if (a.has('|')) return false;
    for (const f of forms(right)) if (a.has(f)) return true;
    return false;
  }

  // Whether what was heard is only the beginning of a sentence: the
  // recognizer stops at a pause.
  function begins(heard, right) {
    const a = words(heard);
    const b = words(right);
    return a.length < b.length && a.join('').length > 1 && b.join('').startsWith(a.join(''));
  }

  const api = { same, words, begins };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SAID = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
