import assert from 'node:assert/strict';
import { test } from 'node:test';

import { headingOf, recognise } from '../src/core/facts';
import type { FactKind } from '../src/core/facts';
import { toWords } from '../src/core/words';
import { run, runToLeft } from './page';

function factsIn(line: string): string[] {
  const words = toWords([/[\u0600-\u06ff]/.test(line) ? runToLeft(line, 560, 100) : run(line, 40, 100)]);
  return recognise(words, (word) => word.seen).map((fact) => `${fact.kind}: ${fact.value}`);
}

const found: [FactKind, string, string][] = [
  ['date', 'Fairlight Payments 2021 – Present', '2021 - present'],
  ['date', 'Jan 2019 - Mar 2021', 'jan 2019 - mar 2021'],
  ['date', 'September 2020 to now', 'september 2020 to now'],
  ['date', '03/2018 – 11/2020', '03/2018 - 11/2020'],
  ['date', 'since 2016', 'since 2016'],
  ['date', 'BA Graphic Design, 2014', '2014'],
  ['date', 'Design award (2019), jury prize', '2019'],
  ['date', 'مدفوعات سنا ٢٠٢١ – الآن', '2021 - الان'],
  ['date', 'مارس ٢٠١٩ – يونيو ٢٠٢٢', 'مارس 2019 - يونيو 2022'],
  ['date', 'أغسطس 2020 حتى الآن', 'اغسطس 2020 حتي الان'],
  ['date', 'منذ ٢٠١٨', 'منذ 2018'],
  ['date', '١٤٤١هـ – ١٤٤٣هـ', '1441ه - 1443ه'],
  ['email', 'Write to mara@example.com.', 'mara@example.com'],
  ['email', 'البريد: noura.s@mail.example.com', 'noura.s@mail.example.com'],
  ['phone', '+1 (503) 555-0132', '+1 (503) 555-0132'],
  ['phone', 'Phone 503-555-0132', '503-555-0132'],
  ['phone', 'هاتف ٠١١ ٠٠٠ ٠١٣٢', '011 000 0132'],
  ['phone', '+966 11 000 0132', '+966 11 000 0132'],
  ['link', 'https://maraellison.example/work', 'https://maraellison.example/work'],
  ['link', 'linkedin.com/in/mara-ellison', 'linkedin.com/in/mara-ellison'],
  ['link', 'الموقع noura.sa', 'noura.sa'],
];

test('dates, e-mail, phone and links are recognised in English and Arabic', () => {
  for (const [kind, line, value] of found) assert.deepEqual(factsIn(line), [`${kind}: ${value}`], line);
});

test('things that only look like them are left alone', () => {
  const traps = [
    'Moved 2019 customers in one weekend',
    'Budget of $2020',
    'Ran tests with 140 people in 12 cities',
    'Cut drop-off from 38% to 21%',
    'Order 12345678',
    'Built with Node.js and Vue.js',
    'Services in ASP.NET and Socket.IO',
    'Reach me at mara (at) example',
    'Version 2.0.1, build 1.4',
    'خدمت ٢٠٢٠ عميلاً في سنة',
    '50000000+ users in two years',
  ];
  for (const line of traps) assert.deepEqual(factsIn(line), [], line);
});

test('a pair of years is a date and never a phone number', () => {
  assert.deepEqual(factsIn('2019 - 2023'), ['date: 2019 - 2023']);
  assert.deepEqual(factsIn('2019-2023'), ['date: 2019-2023']);
});

test('headings are recognised whatever their case, marks and letter forms', () => {
  const headings: [string, string][] = [
    ['EXPERIENCE', 'experience'],
    ['Work Experience:', 'experience'],
    ['Skills & Tools', 'skills'],
    ['Education', 'education'],
    ['الخبرة العملية', 'experience'],
    ['الخِبْرَات العمليّة', 'experience'],
    ['المؤهلات الاكاديميه', 'education'],
    ['المهـــارات', 'skills'],
    ['نبذة عنّي', 'profile'],
    ['اللغات :', 'languages'],
  ];
  for (const [line, section] of headings) assert.equal(headingOf(line), section, line);
  for (const line of ['Experience with Figma', 'Lead designer', 'خبرة في التصميم', ''])
    assert.equal(headingOf(line), null, line);
});

test('a heading is a line of its own, not a word in a sentence', () => {
  assert.deepEqual(factsIn('Experience'), ['section: experience']);
  assert.deepEqual(factsIn('Experience in education and training'), []);
});

test('words that do not follow each other in the file are not read as one fact', () => {
  const [plus, rest] = [run('+1 503', 40, 100), run('555 0132', 75, 100)];
  const phones = (items: ReturnType<typeof run>[]) =>
    recognise(toWords(items), (word) => word.seen).filter((fact) => fact.kind === 'phone').length;
  assert.equal(phones([plus, rest]), 1);
  assert.equal(phones([plus, run('Tools', 400, 100), rest]), 0);
});
