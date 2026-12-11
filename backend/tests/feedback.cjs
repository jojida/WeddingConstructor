// Форма обратной связи: сообщение уходит в чат поддержки; пустое и ловушка для ботов — нет. Telegram подменён.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'feedback-suite-secret-at-least-32-characters';
process.env.TELEGRAM_BOT_TOKEN = 'local-fixture-no-network';
process.env.TELEGRAM_SUPPORT_CHAT_ID = '777000';
const calls = [];
const realFetch = global.fetch;
global.fetch = async (url, options) => {
  if (String(url).startsWith('https://api.telegram.org/')) {
    calls.push(JSON.parse(options.body));
    return new Response(JSON.stringify({ ok: true }), { headers: { 'Content-Type': 'application/json' } });
  }
  return realFetch(url, options);
};
const app = express();
app.use(express.json());
app.use('/api/feedback', require('../dist/routes/feedback').default);
let server;
after(async () => { global.fetch = realFetch; await new Promise((r) => server.close(r)); });

test('обратная связь', async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const post = async (body) => {
    const res = await realFetch(`http://127.0.0.1:${server.address().port}/api/feedback`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return res.status;
  };
  assert.equal(await post({ name: 'Анна', contact: '@anna', message: 'Как поменять дату?' }), 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].chat_id, '777000');
  assert.match(calls[0].text, /Анна[\s\S]*@anna[\s\S]*Как поменять дату/);
  assert.equal(await post({ contact: '@anna', message: '' }), 400);
  assert.equal(await post({ message: 'Без контакта, но длинно' }), 200, 'контакт не обязателен');
  assert.match(calls[1].text, /не оставил/);
  calls.shift();
  assert.equal(await post({ contact: 'a@b.ru', message: 'Спам-бот пишет', website: 'http://spam' }), 200);
  assert.equal(calls.length, 1, 'ловушка не отправляет в Telegram');
  assert.equal(await post({ kind: 'idea', contact: 'a@b.ru', message: 'Добавьте тёмную тему' }), 200);
  assert.match(calls[1].text, /^💡/);
  assert.equal(await post({ kind: 'rating', rating: 5 }), 200);
  assert.match(calls[2].text, /5 из 5/);
  assert.equal(await post({ kind: 'rating', rating: 9 }), 400);
});
