// Чат «Гули»: сообщение → Telegram владельцу (с именем или «гость»), ответ реплаем → в окно посетителя,
// переписка живёт до завершения после ответа. База и Telegram подменены.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'support-chat-fixture-secret-at-least-32-chars';
process.env.TELEGRAM_BOT_TOKEN = '123456:offline-test-fixture';
process.env.TELEGRAM_SUPPORT_CHAT_ID = '90001';
process.env.PROXYAPI_KEY = ''; // первый тест — без ИИ: сообщения идут владельцу напрямую

const prisma = require('../dist/lib/prisma').default;
const threads = [], messages = [];
let seq = 0;
const stamp = () => new Date(Date.now() + ++seq);
prisma.user = { findUnique: async ({ where }) => (where.id === 'u1' ? { name: 'Анна', email: 'anna@example.test' } : null) };
prisma.supportThread = {
  findUnique: async ({ where }) => threads.find((t) => t.id === where.id) || null,
  findFirst: async ({ where }) => threads.filter((t) => t.userId === where.userId && !t.closedAt).pop() || null,
  create: async ({ data }) => { const t = { id: require('crypto').randomUUID(), closedAt: null, userId: null, ...data }; threads.push(t); return t; },
  update: async ({ where, data }) => Object.assign(threads.find((t) => t.id === where.id), data),
};
prisma.supportMessage = {
  findMany: async ({ where }) => messages.filter((m) => m.threadId === where.threadId),
  findFirst: async ({ where }) => messages.filter((m) => m.threadId === where.threadId).pop() || null,
  create: async ({ data }) => { const m = { id: String(++seq), createdAt: stamp(), fromOwner: false, bot: false, ...data }; messages.push(m); return m; },
};
prisma.$transaction = (ops) => Promise.all(ops);

const sent = [];
const asked = [];
const realFetch = global.fetch;
global.fetch = async (url, options) => {
  if (String(url).includes('/openai/v1/chat/completions')) {
    const msgs = JSON.parse(options.body).messages;
    asked.push(msgs);
    const q = msgs.at(-1).content;
    const content = /цен|стоит/.test(q) ? 'Премиум стоит 2 490 ₽, оплата разовая.' : /сломал|вернуть/.test(q) ? 'Передаю ваш вопрос человеку. [[ОПЕРАТОР]]' : 'ПУСТО-ОШИБКА';
    return q.includes('УПАЛО') ? new Response('{}', { status: 500 }) : new Response(JSON.stringify({ choices: [{ message: { content } }] }), { headers: { 'Content-Type': 'application/json' } });
  }
  if (String(url).startsWith('https://api.telegram.org/')) {
    sent.push({ method: String(url).split('/').pop(), body: JSON.parse(options.body) });
    return new Response(JSON.stringify({ ok: true, result: { message_id: sent.length } }), { headers: { 'Content-Type': 'application/json' } });
  }
  return realFetch(url, options);
};
const { telegramWebhookSecret } = require('../dist/lib/security');
const app = express();
app.use(express.json());
app.use('/api/support', require('../dist/routes/support').default);
app.use('/tg', require('../dist/routes/telegram').default);
let server;
after(async () => { global.fetch = realFetch; await new Promise((r) => server.close(r)); });

test('чат с поддержкой', async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (path, method = 'GET', body, token) => {
    const res = await realFetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
    return { status: res.status, json: await res.json() };
  };
  const owner = (text, replied) => realFetch(`${base}/tg/webhook`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': telegramWebhookSecret() },
    body: JSON.stringify({ message: { message_id: 900 + ++seq, chat: { id: 90001, type: 'private' }, from: { id: 90001, is_bot: false, first_name: 'Owner' }, text, reply_to_message: { from: { id: 123456, is_bot: true }, text: replied } } }) });

  // гость пишет без входа
  let r = await call('/api/support/messages', 'POST', { text: 'Как поменять дату?' });
  assert.equal(r.status, 200);
  const thread = r.json.thread;
  assert.ok(thread);
  const toOwner = sent.at(-1).body;
  assert.equal(String(toOwner.chat_id), '90001');
  assert.match(toOwner.text, /^#wt1_[0-9a-f-]{36}\./);
  assert.match(toOwner.text, /Гость сайта[\s\S]*Как поменять дату/);

  // ответа нет — завершить нельзя, переписка остаётся
  assert.equal((await call('/api/support/close', 'POST', { thread })).json.closed, false);
  assert.equal((await call(`/api/support/thread?id=${thread}`)).json.messages.length, 1);

  // владелец отвечает реплаем — ответ у посетителя
  assert.equal((await owner('Дату можно менять в кабинете', toOwner.text)).status, 200);
  r = await call(`/api/support/thread?id=${thread}`);
  assert.deepEqual(r.json.messages.map((m) => [m.fromOwner, m.text]), [[false, 'Как поменять дату?'], [true, 'Дату можно менять в кабинете']]);

  // подделанная подпись не пишет в чужую цепочку
  const before = messages.length;
  await owner('Взлом', toOwner.text.replace(/\.[A-Za-z0-9_-]{43}/, '.' + 'A'.repeat(43)));
  assert.equal(messages.length, before);

  // после ответа чат можно завершить: новая цепочка начнётся с чистого листа
  assert.equal((await call('/api/support/close', 'POST', { thread })).json.closed, true);
  assert.equal((await call(`/api/support/thread?id=${thread}`)).json.thread, null);

  // вошедший: имя и почта в Telegram, цепочка находится по аккаунту без id
  const token = jwt.sign({ userId: 'u1' }, process.env.JWT_SECRET, { algorithm: 'HS256' });
  r = await call('/api/support/messages', 'POST', { text: 'Оплатила, но нет доступа' }, token);
  assert.match(sent.at(-1).body.text, /Анна · anna@example\.test \(вошёл в аккаунт\)/);
  assert.equal((await call('/api/support/thread', 'GET', undefined, token)).json.messages.length, 1);
  // чужой вошедший по тому же id ничего не видит
  const other = jwt.sign({ userId: 'u2' }, process.env.JWT_SECRET, { algorithm: 'HS256' });
  assert.equal((await call(`/api/support/thread?id=${r.json.thread}`, 'GET', undefined, other)).json.messages.length, 0);

  // пустое и ловушка
  assert.equal((await call('/api/support/messages', 'POST', { text: '  ' })).status, 400);
  const n = sent.length;
  await call('/api/support/messages', 'POST', { text: 'спам', website: 'x' });
  assert.equal(sent.length, n);
});

test('ИИ-гид Гули: отвечает сам, зовёт оператора, дальше пишет владелец', async () => {
  process.env.PROXYAPI_KEY = 'test-key';
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (path, method = 'GET', body) => {
    const res = await realFetch(base + path, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
    return { status: res.status, json: await res.json() };
  };
  const tgBefore = sent.length;
  // вопрос по базе знаний: отвечает гид, владельцу ничего не уходит
  let r = await call('/api/support/messages', 'POST', { text: 'Сколько стоит Премиум?' });
  const thread = r.json.thread;
  assert.equal(sent.length, tgBefore, 'владельцу не пишем, пока гид справляется');
  assert.deepEqual(r.json.messages.map((m) => [m.fromOwner, m.bot, m.text]), [[false, false, 'Сколько стоит Премиум?'], [true, true, 'Премиум стоит 2 490 ₽, оплата разовая.']]);
  assert.equal(r.json.human, false);
  assert.match(asked[0][0].content, /Премиум, 2 490/, 'в промпт попала база знаний');
  // ответ был — чат можно завершить, но пока продолжим
  // нет ответа в базе: зовёт оператора, владельцу уходит переписка целиком
  r = await call('/api/support/messages', 'POST', { thread, text: 'У меня всё сломалось' });
  assert.equal(r.json.human, true);
  const last = r.json.messages.at(-1);
  assert.match(last.text, /Передаю ваш вопрос человеку\.\n\nПозвала оператора/);
  assert.doesNotMatch(last.text, /\[\[ОПЕРАТОР/);
  const toOwner = sent.at(-1).body.text;
  assert.match(toOwner, /^#wt1_[\s\S]*Гуля зовёт оператора[\s\S]*Сколько стоит Премиум[\s\S]*Премиум стоит 2 490[\s\S]*У меня всё сломалось/);
  // оператор позван, ответа ещё нет: завершить нельзя
  assert.equal((await call('/api/support/close', 'POST', { thread })).json.closed, false);
  // дальше сообщения идут владельцу напрямую, без ИИ
  const askedBefore = asked.length;
  r = await call('/api/support/messages', 'POST', { thread, text: 'Вы тут?' });
  assert.equal(asked.length, askedBefore);
  assert.match(sent.at(-1).body.text, /Сообщение с сайта[\s\S]*Вы тут\?/);
  // ответ владельца реплаем
  const owner = await realFetch(`${base}/tg/webhook`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': telegramWebhookSecret() },
    body: JSON.stringify({ message: { message_id: 7000, chat: { id: 90001, type: 'private' }, from: { id: 90001, is_bot: false, first_name: 'Owner' }, text: 'Уже смотрю', reply_to_message: { from: { id: 123456, is_bot: true }, text: sent.at(-1).body.text } } }) });
  assert.equal(owner.status, 200);
  r = await call(`/api/support/thread?id=${thread}`);
  assert.deepEqual([r.json.messages.at(-1).fromOwner, r.json.messages.at(-1).bot, r.json.messages.at(-1).text], [true, false, 'Уже смотрю']);
  assert.equal((await call('/api/support/close', 'POST', { thread })).json.closed, true);

  // просьба позвать человека без вопроса к ИИ
  const q = asked.length;
  r = await call('/api/support/messages', 'POST', { operator: true, text: '' });
  assert.equal(asked.length, q);
  assert.equal(r.json.human, true);
  assert.match(sent.at(-1).body.text, /зовёт оператора/);

  // ИИ упал: вопрос не теряется, уходит оператору
  r = await call('/api/support/messages', 'POST', { text: 'УПАЛО вопрос' });
  assert.equal(r.json.human, true);
  assert.match(sent.at(-1).body.text, /УПАЛО вопрос/);
  // идея всегда напрямую владельцу
  r = await call('/api/support/messages', 'POST', { kind: 'idea', text: 'Добавьте тёмную тему' });
  assert.match(sent.at(-1).body.text, /Идея[\s\S]*тёмную тему/);
  process.env.PROXYAPI_KEY = '';
});
