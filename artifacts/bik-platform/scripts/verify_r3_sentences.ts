import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Paragraph, splitSentences } from '../src/components/SentenceText';

const cases: [string, string[]][] = [
  ['', ['']],
  ['جملة كاملة.', ['جملة كاملة.']],
  ['السطر الأول. السطر التالي.', ['السطر الأول. ', 'السطر التالي.']],
  ['لا. تبقى البيانات هنا.', ['لا. ', 'تبقى البيانات هنا.']],
  ['الأول.  الثاني. الثالث.', ['الأول.  ', 'الثاني. ', 'الثالث.']],
  ['الأول.\nالثاني', ['الأول.\n', 'الثاني']],
  ['الأول.الثاني', ['الأول.الثاني']],
  ['نتيجة 4.5 دقيقة. جملة تالية.', ['نتيجة 4.5 دقيقة. ', 'جملة تالية.']],
  ['هذا 5.000 بالضبط. وتتبعه جملة.', ['هذا 5.000 بالضبط. ', 'وتتبعه جملة.']],
  ['مع د. أحمد. ثم نتابع.', ['مع د. أحمد. ', 'ثم نتابع.']],
  ['السيد م. علي. وبعدها اللقاء.', ['السيد م. علي. ', 'وبعدها اللقاء.']],
  ['أ. أحمد ا. منزل. هذا مثال.', ['أ. أحمد ا. منزل. ', 'هذا مثال.']],
  ['سعرها 5 ج.م. تقريباً.', ['سعرها 5 ج.م. تقريباً.']],
  ['مثال (الأول. الثاني). متابعة.', ['مثال (الأول. الثاني). ', 'متابعة.']],
  ['ذكر [الأول (داخل. قوس). والثاني] ثم توقف. ثم استأنف.', ['ذكر [الأول (داخل. قوس). والثاني] ثم توقف. ', 'ثم استأنف.']],
  ['قال «الأول. الثاني». وانصرف.', ['قال «الأول. الثاني». ', 'وانصرف.']],
  ['قول “First. Second”. Next.', ['قول “First. Second”. ', 'Next.']],
  ["Don't split 'one. two'. Then continue.", ["Don't split 'one. two'. ", 'Then continue.']],
  ['Dr. Smith arrived. Next sentence.', ['Dr. Smith arrived. ', 'Next sentence.']],
  ['قبل... الآن. ثم نتابع.', ['قبل... الآن. ', 'ثم نتابع.']],
  ['قال «أول. ثانٍ»، ثم انتهى. لاحقاً نتابع.', ['قال «أول. ثانٍ»، ثم انتهى. ', 'لاحقاً نتابع.']],
];
for (const [input, expected] of cases) {
  const result = splitSentences(input);
  assert.deepEqual(result, expected, input);
  assert.equal(result.join(''), input);
}

const markup = renderToStaticMarkup(React.createElement(Paragraph, null,
  'القيمة ', React.createElement('bdi', { dir: 'ltr' }, '4.5'), ' دقيقة. ثم متابعة.'));
assert.match(markup, /<span class="block">القيمة <bdi dir="ltr">4\.5<\/bdi> دقيقة\. <\/span><span class="block">ثم متابعة\.<\/span>/u);
console.log(`R3 SENTENCES: PASS (${cases.length} unit cases and inline markup)`);
