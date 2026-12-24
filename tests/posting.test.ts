import assert from 'node:assert/strict';
import { test } from 'node:test';

import { examine } from '../src/core/examine';
import { matchTerms, termsOf } from '../src/core/posting';
import { run, sourceOf } from './page';

const names = (posting: string) => termsOf(posting).map((term) => term.name);
const cv = (...lines: string[]) => examine(sourceOf(lines.map((line, index) => run(line, 40, 60 + index * 15))));
const state = (term: string, ...lines: string[]) => matchTerms(termsOf(term), cv(...lines))[0]?.state;

test('terms of a posting are known skills and names written like one, in the order they are asked for', () => {
  assert.deepEqual(names('You know Figma, design systems and WCAG 2.2. OpenAPI is a plus.'), [
    'Figma',
    'design system',
    'WCAG',
    'OpenAPI',
  ]);
});

test('every term is quoted with the exact words of the posting around it', () => {
  const posting = 'About us.\nWe look for strong interaction design, and patience.';
  const [{ asked }] = termsOf(posting);
  assert.equal(asked.before + asked.match + asked.after, 'We look for strong interaction design, and patience.');
  assert.equal(asked.match, 'interaction design');
});

test('everyday words are not taken for skills', () => {
  assert.deepEqual(names('A swift decision. Go to the rest of the team and express yourself. You excel.'), []);
  assert.deepEqual(names('Swift, Go and REST'), ['Swift', 'Go', 'REST']);
});

test('a term never matches inside another word', () => {
  assert.equal(state('Java', 'JavaScript for ten years'), 'missing');
  assert.equal(state('SQL', 'NoSQL stores'), 'missing');
  assert.equal(state('C++', 'Wrote C for years'), 'missing');
  assert.equal(state('C#', 'Wrote C++ for years'), 'missing');
  assert.equal(state('.NET', 'Net income doubled'), 'missing');
  assert.equal(state('المحاسبة', 'المحاسبون في الشركة'), 'missing');
});

test('capitals, accents, joining signs, a plural s and Arabic letter forms do not matter', () => {
  assert.equal(state('design system', 'Built DESIGN-SYSTEMS'), 'read');
  assert.equal(state('Node.js', 'Services in node.js'), 'read');
  assert.equal(state('CI/CD', 'Set up CI/CD'), 'read');
  assert.equal(state('تحليل البيانات', 'خبرة في تَحليل بيانات'), 'read');
  assert.equal(state('إدارة المشاريع', 'اداره المشاريع الكبيرة'), 'read');
});

test('a phrase ends at a comma or a full stop', () => {
  assert.equal(state('design system', 'Good at design. System administrator before'), 'missing');
});

test('a phrase that the file breaks is found on the page and reported as broken, with its words', () => {
  const main = [
    'Led research and interaction',
    'design for loans and cards',
    'over the course of four years',
    'and wrote it all down after',
  ];
  const items = [
    ...main.map((line, index) => run(line, 40, 100 + index * 15)),
    ...['Prototyping', 'Swift', 'Pottery'].map((line, index) => run(line, 400, 107 + index * 17)),
  ];
  const report = examine(sourceOf(items.sort((a, b) => a.y - b.y)));
  const [match] = matchTerms(termsOf('interaction design'), report);
  assert.equal(match.state, 'broken');
  assert.deepEqual(
    match.places[0].map((word) => word.stored),
    ['interaction', 'design'],
  );
});

test('every match names the words that prove it', () => {
  const [match] = matchTerms(termsOf('Figma'), cv('Figma every day', 'and Figma, again'));
  assert.deepEqual(
    match.places.map((place) => place.map((word) => word.stored)),
    [['Figma'], ['Figma,']],
  );
});

test('letters that Arabic attaches to a word do not hide it, whichever alphabet follows', () => {
  assert.deepEqual(names('خبرة في SQL وPython وAirflow، ومعرفة بتحليل البيانات وإدارة المشاريع'), [
    'SQL',
    'Python',
    'Airflow',
    'تحليل البيانات',
    'إدارة المشاريع',
  ]);
  assert.equal(state('Python', 'خبرة في SQL وPython'), 'read');
  assert.equal(state('تحليل البيانات', 'عملت بتحليل البيانات سنوات'), 'read');
  // The attached letter is only dropped when what remains is the word itself.
  assert.equal(state('التدريب', 'مدرب في مركز'), 'missing');
});

test('a letter or a word that belongs to a longer one is not a skill', () => {
  assert.deepEqual(names('Join our R&D team and own the Go-to-market plan and an X-Go-Y study.'), []);
  assert.equal(state('R', 'Led R&D for years'), 'missing');
  assert.equal(state('Go', 'Go-to-market lead'), 'missing');
});

test('a term that is no everyday word is found whatever is joined to it, in the posting and in the CV', () => {
  assert.deepEqual(names('AWS-certified, GDPR-compliant, English-speaking, SAP-FICO'), [
    'AWS',
    'GDPR',
    'English',
    'SAP',
    'FICO',
  ]);
  for (const [term, line] of [
    ['AWS', 'AWS-certified architect'],
    ['GDPR', 'GDPR-compliant payments'],
    ['English', 'English-speaking support'],
    ['SAP', 'SAP-FICO consultant'],
  ]) {
    assert.equal(state(term, line), 'read', term);
  }
});

test('a skill joined to an ending or to another skill is still asked for', () => {
  assert.deepEqual(names('A React-based, SQL-heavy product with UX-UI work'), ['React', 'SQL', 'UX', 'UI']);
  assert.deepEqual(names('We use R and Go.'), ['R', 'Go']);
});
