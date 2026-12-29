const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../answer.js');

test('a typed transcription that is right', () => {
  assert.equal(A.check('saram dard mikone', ['Saram dard mikone.']), 'right');
  assert.equal(A.check('Saram dard mikone.', ['Saram dard mikone.']), 'right');
  assert.equal(A.check('cheshmash abiye', ['Cešmāš ābiye.']), 'nearly');
  assert.equal(A.check('cheshmaash aabiye', ['Cešmāš ābiye.']), 'right');
  assert.equal(A.check('češmāš ābiye', ['Cešmāš ābiye.']), 'right');
  assert.equal(A.check('maʼruf', ["ma'ruf"]), 'right');
  assert.equal(A.check('maruf', ["ma'ruf"]), 'right');
  assert.equal(A.check('ketab-e man', ['ketābe man']), 'nearly');
});

test('nearly right: ā, doubled consonants, ow and ey', () => {
  assert.equal(A.check('morabi', ['morabbi']), 'nearly');
  assert.equal(A.check('roshan', ['rowšan']), 'nearly');
  assert.equal(A.check('bazar', ['bāzār']), 'nearly');
});

test('wrong answers', () => {
  assert.equal(A.check('saram dard mikonam', ['Saram dard mikone.']), 'wrong');
  assert.equal(A.check('', ['salām']), 'wrong');
  assert.equal(A.check('dast', ['dars']), 'wrong');
});

test('answers counted as right before also count', () => {
  assert.equal(A.check('dandān', ['dandun']), 'wrong');
  assert.equal(A.check('dandān', ['dandun', 'dandān']), 'right');
});

test('a typed Persian script: spaces, half-spaces and punctuation do not count', () => {
  assert.equal(A.checkScript('سرم درد میکنه', ['سرم درد می‌کنه.']), 'right');
  assert.equal(A.checkScript('سرم درد می کنه؟', ['سرم درد می‌کنه.']), 'right');
  assert.equal(A.checkScript('كتاب', ['کتاب']), 'right');
  assert.equal(A.checkScript('کِتاب', ['کتاب']), 'right');
});

test('a typed Persian script: nearly right without the hamze or madda, wrong otherwise', () => {
  assert.equal(A.checkScript('اسان', ['آسان']), 'nearly');
  assert.equal(A.checkScript('مسیله', ['مسئله']), 'nearly');
  assert.equal(A.checkScript('صرد', ['سرد']), 'wrong');
  assert.equal(A.checkScript('سرت', ['سرم']), 'wrong');
  assert.equal(A.checkScript('', ['سلام']), 'wrong');
  assert.equal(A.checkScript('salām', ['سلام']), 'wrong');
  assert.equal(A.checkScript('دندان', ['دندون', 'دندان']), 'right');
});

test('said aloud: the whole phrase, numbers and the object marker as heard', () => {
  assert.equal(A.checkSaid('ساعت ۱۰ میام', ['ساعت ده میام.']), 'right');
  assert.equal(A.checkSaid('کتاب را خوندم', ['کتابو خوندم.']), 'right');
  assert.equal(A.checkSaid('خونه رو دیدم', ['خونه‌رو دیدم.']), 'right');
  // the hamze and the madda are not heard, and the recognizer leaves them out
  assert.equal(A.checkSaid('اسونه', ['آسونه.']), 'right');
  assert.equal(A.checkSpoken('موسسه تحقیقاتی', ['مؤسسه تحقیقاتی']), 'right');
  assert.equal(A.checkSaid('سرم درد می کنه', ['سرم درد می‌کنه.']), 'right');
  assert.equal(A.checkSaid('سرم درد میکنم', ['سرم درد می‌کنه.']), 'wrong');
  assert.equal(A.checkSaid('', ['سرم درد می‌کنه.']), 'wrong');
});

test('a gap filled aloud: the whole sentence, the word, or the word with some of the sentence', () => {
  const s = 'ساعت ده میام.';
  assert.equal(A.checkGapSaid('ساعت ده میام', s, 'ده'), 'right');
  assert.equal(A.checkGapSaid('۱۰', s, 'ده'), 'right');
  assert.equal(A.checkGapSaid('ساعت ده', s, 'ده'), 'right');
  assert.equal(A.checkGapSaid('ساعت', s, 'ده'), 'wrong');
  assert.equal(A.checkGapSaid('ساعت نه میام', s, 'ده'), 'wrong');
  // the word, in a sentence that is not this one
  assert.equal(A.checkGapSaid('فردا ساعت ده میام', s, 'ده'), 'nearly');
});

test('a question answered aloud: one of its answers, whole', () => {
  const right = ['سرم درد می‌کنه.', 'سرم'];
  assert.equal(A.checkSaid('سرم', right), 'right');
  assert.equal(A.checkSaid('سرم درد میکنه', right), 'right');
  // the answer word in another sentence does not count
  assert.equal(A.checkSaid('سرم درد نمی‌کنه', right), 'wrong');
  assert.equal(A.checkSaid('سرم و دستم', right), 'wrong');
  assert.equal(A.checkSaid('کجات درد میکنه', right), 'wrong');
  const tea = ['چای بدون شکر لطفاً.', 'نه', 'بدون شکر', 'نه بدون شکر'];
  assert.equal(A.checkSaid('نه، بدون شکر', tea), 'right');
  assert.equal(A.checkSaid('آره', tea), 'wrong');
});

test('spaces do not count in a transcription', () => {
  assert.equal(A.check('befarmāyid nušejān', ['Befarmāyid, nuše jān!']), 'right');
  assert.equal(A.check('befarmayid nušejān', ['Befarmāyid, nuše jān!']), 'nearly');
  assert.equal(A.check('nušjān', ['nuše jān']), 'wrong');
});

test('a phrase heard twice over counts once', () => {
  assert.equal(A.checkGapSaid('شوخی می‌کنی شوخی می‌کنی', 'شوخی می‌کنی؟', 'شوخی'), 'right');
  assert.equal(A.checkSaid('لطف کردی لطف کردی', ['لطف کردی.']), 'right');
  assert.equal(A.checkSaid('لطف کردم لطف کردم', ['لطف کردی.']), 'wrong');
  // a phrase that repeats a word itself
  assert.equal(A.checkSaid('یواش یواش', ['یواش یواش!']), 'right');
  assert.equal(A.checkSaid('یواش', ['یواش یواش!']), 'wrong');
});

test('a phrase recalled: typed in script or in transcription', () => {
  const r = (x, v) => A.checkRecall(x, 'بیا با هم بریم.', 'Biyā bā ham berim.', v);
  assert.equal(r('بیا باهم بریم'), 'right');
  assert.equal(r('biyaa baa ham berim'), 'right');
  assert.equal(r('biya ba ham berim'), 'nearly');
  assert.equal(r('بیا بریم'), 'wrong');
  assert.equal(r('بیا بریم', ['بیا بریم']), 'right');
  assert.equal(r('biyā berim', ['بیا بریم']), 'wrong');
});

test('a phrase said from its Polish may be put in another way', () => {
  const right = [
    ['من اهل لهستان هستم', 'من اهل لهستانم.'],
    ['مادرم پرستار است', 'مامانم پرستاره.'],
    ['بابای من ریش داره', 'بابام ریش داره.'],
    ['چرا پیش ما نمی‌آیی', 'چرا نمیای پیش ما؟'],
    ['کمی بیشتر بخور', 'یه کم بیشتر بخور.'],
    ['همیشه دیر میایی', 'همیشه دیر میای!'],
    ['نتیجه امتحانو گرفتی', 'نتیجه‌ی امتحانو گرفتی؟'],
    ['همسایمون خیلی مهربونه', 'همسایه‌مون خیلی مهربونه.'],
    ['رشتم مردم شناسیه', 'رشته‌م مردم‌شناسیه.'],
    ['من خسته هستم', 'خسته‌م.'],
    ['می‌خواهید نقدی پرداخت کنید یا با کارت', 'می‌خواید نقدی پرداخت کنید یا با کارت؟'],
    ['نتیجه ی امتحانو گرفتی', 'نتیجه‌ی امتحانو گرفتی؟'],
    ['توی ایران خانوما بیرون منتو می‌پوشند', 'توی ایران خانما بیرون مانتو می‌پوشن.'],
    ['بشقاب‌ها رو بشور', 'بشقابارو بشور.'],
    ['او در بیمارستان کار می کند', 'توی بیمارستان کار می‌کنه.'],
    ['من خسته هستم', 'خسته‌ام.'],
    ['من فردا به شما زنگ می زنم', 'فردا به شما زنگ می‌زنم.'],
  ];
  for (const [said, fa] of right) {
    assert.equal(A.checkSpoken(said, [fa]), 'right', said);
    assert.equal(A.checkRecall(said, fa, '-'), 'right', said);
  }
  assert.equal(A.checkSpoken('با موتور با موتور سیکلت رفت سر کار', ['با موتورسیکلت رفت سر کار.']), 'right');
  assert.equal(A.checkSpoken('این سنت قدیمی این یه سنت قدیمی ایرانیه', ['این یه سنت قدیمی ایرانیه.']), 'right');
  const wrong = [
    ['خونه‌هام بزرگه', 'خونه‌م بزرگه.'],
    ['نتیجه امتحان گرفتی', 'نتیجه‌ی امتحانو گرفتی؟'],
    ['بهش بپرس', 'ازش بپرس.'],
    ['خیلی خوشمزه است', 'واقعاً خوشمزه‌ست!'],
    ['بیشتر بخور', 'یه کم بیشتر بخور.'],
    ['همیشه دیر میاد', 'همیشه دیر میای!'],
    ['دیروز خونه بود', 'دیروز خونه بودم.'],
    ['مادرت پرستاره', 'مامانم پرستاره.'],
    ['من از تو بزرگترم', 'تو از من بزرگتری.'],
    ['می‌شه برم', 'می‌شد برم.'],
    ['قهوه می‌خوره', 'قهوه می‌خورد.'],
    ['کتاب', 'کتاب من'],
    ['', 'کتاب من'],
  ];
  for (const [said, fa] of wrong) assert.equal(A.checkSpoken(said, [fa]), 'wrong', said);
  assert.equal(A.checkSpoken('همیشه دیر می کنی', ['همیشه دیر میای!'], ['همیشه دیر می‌کنی']), 'right');
  // read aloud, the words of the card count
  assert.equal(A.checkSaid('مادرم پرستار است', ['مامانم پرستاره.']), 'wrong');
});

test('the beginning of a sentence, where the recognizer stopped at a pause', () => {
  const { begins } = require('../said.js');
  const fa = 'می‌خواید نقدی پرداخت کنید یا با کارت؟';
  for (const x of ['می‌خواهید', 'می‌خواهید نقد', 'می خواهید نقدی پرداخت']) assert.ok(begins(x, fa), x);
  for (const x of ['', 'نقدی', 'می‌خواهید مردی', fa, fa + ' نه']) assert.ok(!begins(x, fa), x);
});
