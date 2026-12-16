const test = require('node:test');
const assert = require('node:assert/strict');

const { MAX_ANSWERS, appendAnswer, attendanceOf, cleanAnswers, parseAnswers, summarizeAnswers } = require('../dist/lib/rsvpDetails.js');

test('статус старых ответов берётся из attending', () => {
  assert.equal(attendanceOf({ attendance: '', attending: true }), 'yes');
  assert.equal(attendanceOf({ attendance: '', attending: false }), 'no');
  assert.equal(attendanceOf({ attendance: 'maybe', attending: false }), 'maybe');
  assert.equal(attendanceOf({ attendance: 'nonsense', attending: true }), 'yes');
});

test('ответы: пустые отбрасываются, мусор — отказ целиком', () => {
  assert.deepEqual(cleanAnswers(undefined), []);
  assert.deepEqual(
    cleanAnswers([{ id: 'menu', q: 'Горячее', a: ' Рыба ', t: 'one' }, { id: 'song', q: 'Песня', a: '   ' }]),
    [{ id: 'menu', q: 'Горячее', a: 'Рыба', t: 'one' }],
  );
  assert.equal(cleanAnswers({ id: 'menu' }), null);
  assert.equal(cleanAnswers([{ id: 'Bad Id!', q: 'x', a: 'y' }]), null);
  assert.equal(cleanAnswers([{ id: 'menu', q: 'x', a: 'y', t: 'radio' }]), null);
  assert.equal(cleanAnswers([{ id: 'menu', q: 'x', a: 'y'.repeat(1001) }]), null);
  const many = (length) => Array.from({ length }, (_, i) => ({ id: 'q' + i, q: 'x', a: 'y', t: 'text' }));
  assert.equal(cleanAnswers(many(MAX_ANSWERS)).length, MAX_ANSWERS);
  assert.equal(cleanAnswers(many(MAX_ANSWERS + 1)), null);
});

test('строка «Гости и блюда» помещается в самую длинную анкету и читается обратно', () => {
  const many = (length) => Array.from({ length }, (_, i) => ({ id: 'q' + i, q: 'x', a: 'y', t: 'text' }));
  const people = { id: 'people', q: 'Гости и блюда', a: 'Анна: Рыба', t: 'text' };
  const full = appendAnswer(many(15), people);
  assert.deepEqual(full.at(-1), people);
  assert.deepEqual(parseAnswers(JSON.stringify(full)), full);
  assert.deepEqual(appendAnswer([{ ...people, a: 'подделка' }], people), [people], 'присланная строка заменяется');
  assert.equal(parseAnswers(JSON.stringify(appendAnswer(many(MAX_ANSWERS), people))).length, MAX_ANSWERS, 'сверх предела ответы не теряются');
});

test('битый JSON в базе — пустой список', () => {
  assert.deepEqual(parseAnswers('{oops'), []);
  assert.deepEqual(parseAnswers(''), []);
});

test('сводка считает варианты, свободные ответы пропускает', () => {
  const summary = summarizeAnswers([
    [{ id: 'menu', q: 'Горячее', a: 'Рыба', t: 'one' }, { id: 'song', q: 'Песня', a: 'ABBA', t: 'text' }],
    [{ id: 'menu', q: 'Горячее', a: 'Рыба', t: 'one' }, { id: 'transfer', q: 'Трансфер', a: 'Туда, Обратно', t: 'many' }],
  ]);
  assert.deepEqual(summary.map(s => [s.id, { ...s.counts }]), [
    ['menu', { 'Рыба': 2 }],
    ['transfer', { 'Туда': 1, 'Обратно': 1 }],
  ]);
});
