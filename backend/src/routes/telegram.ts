import { Router, Request, Response } from 'express';
import prisma from '../lib/prisma';
import { tgSend } from '../lib/notify';
import { telegramWebhookSecret } from '../lib/security';
import { messageGate, supportRecipient, supportRoute, webThreadId } from '../lib/telegramSupport';
import { telegramApi as tg } from '../lib/telegram';
import { resetSupportChat, supportChatId } from '../lib/supportChat';
import { handleReviewCallback } from '../lib/reviews';
import { handleReminderCallback, handleReminderStart } from '../lib/reminders';

import { hasNotifications } from '../lib/plans';
import { errName } from '../lib/planner/util';

const router = Router();

/* Бот один на весь сервис и делает три вещи:
   1. /start <token> — подключает паре уведомления об ответах гостей
      (/start r_<token> — гостю напоминание о свадьбе, lib/reminders.ts);
   2. меню (/start без токена, /help, кнопки) — шаблоны, тарифы, вопросы;
   3. поддержка — любое другое сообщение уходит владельцу в личку, а его
      ответ реплаем возвращается человеку от имени бота.

   Куда идёт поддержка: TELEGRAM_SUPPORT_CHAT_ID из env, а если его нет —
   чат, где владелец сервиса подключил уведомления (промо-аккаунты не подходят)
   своего приглашения. Так ничего не нужно настраивать на сервере. */

const SITE = (process.env.FRONTEND_URL || 'https://weddingcraft.ru').replace(/\/$/, '');
const utm = (path: string, content: string) =>
  `${SITE}${path}?utm_source=telegram&utm_medium=bot&utm_campaign=${content}`;

// ─── Меню ────────────────────────────────────────
const BTN = {
  templates: '🎨 Шаблоны',
  prices:    '💳 Тарифы',
  faq:       '❓ Частые вопросы',
  notify:    '🔔 Уведомления о гостях',
  support:   '✉️ Поддержка',
} as const;

const KEYBOARD = {
  keyboard: [
    [{ text: BTN.templates }, { text: BTN.prices }],
    [{ text: BTN.faq }, { text: BTN.notify }],
    [{ text: BTN.support }],
  ],
  resize_keyboard: true,
  is_persistent: true,
};

const linkButton = (text: string, url: string) => ({ inline_keyboard: [[{ text, url }]] });

const TEXT = {
  welcome:
    'Здравствуйте! Это WeddingCraft — свадебные сайты-приглашения.\n\n' +
    'Здесь можно посмотреть шаблоны и тарифы, найти ответы на частые вопросы ' +
    'или написать нам — ответим прямо в этом чате.',
  templates:
    'Больше десяти шаблонов: с конвертом, живой обложкой, витражными дверями, ' +
    'акварелью и минимализмом. Любой можно открыть и посмотреть целиком.',
  prices:
    '• Бесплатный — 0 ₽: любой шаблон, имена, дата, тексты, фото, музыка, ссылка для гостей.\n\n' +
    '• Премиум — 2 490 ₽: анимация открытия, анкета для гостей, карта, программа дня и дресс-код, ' +
    'статистика ответов, уведомления в Telegram и на почту, список гостей и персональные ссылки.\n\n' +
    '• Максимум — 3 990 ₽: всё из «Премиум» + рассадка гостей по столам, меню и выбор блюд, ' +
    'печатные материалы, напоминание гостям за неделю до свадьбы.\n\n' +
    'Оплата разовая, без подписки. Сайт и бесплатные правки — без срока действия. Имена пары фиксируются при публикации.',
  faq:
    '❔ Как гости получат приглашение?\n' +
    'Отправьте ссылку в мессенджере, по SMS или на почту. Приложения и регистрация гостям не нужны.\n\n' +
    '❔ Можно ли опубликовать сайт бесплатно?\n' +
    'Да: имена, дата, фото и музыка входят в бесплатный тариф. Анкета, карта и программа дня — в платных.\n\n' +
    '❔ Можно ли править сайт после оплаты?\n' +
    'Да, бесплатно и сколько угодно. В кабинете нажмите «Редактировать»: можно менять всё, кроме имён пары. ' +
    'Ссылка останется прежней. Опечатку в именах исправит поддержка.\n\n' +
    '❔ Что умеет анкета?\n' +
    'Собирает ответы гостей: придут ли, с кем, есть ли дети, что пьют. Ответы видны в кабинете и приходят сюда.\n\n' +
    '❔ Можно свой домен?\n' +
    'Да, в любом тарифе — инструкция в кабинете.\n\n' +
    'Не нашли ответ — нажмите «Поддержка» и напишите вопрос.',
  notify:
    'Чтобы ответы гостей приходили в этот чат:\n' +
    '1. Откройте кабинет на сайте.\n' +
    '2. В карточке приглашения нажмите «Подключить Telegram».\n' +
    '3. Telegram откроет этот бот — нажмите «Старт».\n\n' +
    'Уведомления доступны в тарифах «Премиум» и «Максимум».',
  support:
    'Напишите вопрос одним сообщением — можно со скриншотом. Мы ответим здесь же, ' +
    'обычно в течение дня.',
  received: '✅ Спасибо! Передали ваш вопрос — ответим в этом чате.',
};

async function sendMenu(chatId: number, text: string = TEXT.welcome) {
  await tg('sendMessage', { chat_id: chatId, text, reply_markup: KEYBOARD });
}

/** Ответ на кнопку меню или команду; false — это не пункт меню. */
async function handleMenu(chatId: number, text: string): Promise<boolean> {
  const t = text.trim();
  if (/^\/(start|help|menu)(@\w+)?$/.test(t)) { await sendMenu(chatId); return true; }
  if (t === BTN.templates || /^\/templates/.test(t)) {
    await tg('sendMessage', { chat_id: chatId, text: TEXT.templates,
      reply_markup: linkButton('Открыть шаблоны', utm('/templates', 'templates')) });
    return true;
  }
  if (t === BTN.prices || /^\/prices/.test(t)) {
    await tg('sendMessage', { chat_id: chatId, text: TEXT.prices,
      reply_markup: linkButton('Создать приглашение', utm('/templates', 'prices')) });
    return true;
  }
  if (t === BTN.faq || /^\/faq/.test(t)) { await tg('sendMessage', { chat_id: chatId, text: TEXT.faq }); return true; }
  if (t === BTN.notify) {
    await tg('sendMessage', { chat_id: chatId, text: TEXT.notify,
      reply_markup: linkButton('Открыть кабинет', utm('/dashboard', 'notify')) });
    return true;
  }
  if (t === BTN.support || /^\/support(@\w+)?$/.test(t)) { await tg('sendMessage', { chat_id: chatId, text: TEXT.support }); return true; }
  return false;
}

// ─── Поддержка ───────────────────────────────────
// Чат владельца — lib/supportChat.ts (туда же приходят отзывы пар).

// Защита от потока сообщений: не больше 20 обращений в час от одного человека,
// и «спасибо, передали» — не чаще раза в 10 минут.
const allow = messageGate(20, 3600_000, 10 * 60_000);
const allowUpdate = messageGate(30, 60_000);

async function forwardToSupport(msg: any, support: string): Promise<boolean> {
  const from = msg.from || {};
  const plain = (value: unknown) => typeof value === 'string' ? value.replace(/[\x00-\x1f\x7f]/g, ' ').slice(0, 64) : '';
  const name = [plain(from.first_name), plain(from.last_name)].filter(Boolean).join(' ') || 'Без имени';
  const username = plain(from.username);
  const header = `${supportRoute(support, msg.chat.id, msg.message_id)}\n✉️ ${name}${username ? ' @' + username : ''}`;
  if (typeof msg.text === 'string') {
    const room = 4096 - header.length - 2;
    const body = msg.text.slice(0, 4096);
    for (let at = 0; at < body.length; at += room) {
      const result = await tg('sendMessage', { chat_id: support, text: `${header}\n\n${body.slice(at, at + room)}` });
      if (!result?.ok) return false;
    }
    return body.length > 0;
  } else {
    // Фото, файл, голосовое: подписанная шапка, а копия получает её же
    // в подпись — тогда реплай можно делать и на саму картинку.
    // (Telegram не передаёт вложенные реплаи, поэтому номер должен быть
    // в том сообщении, на которое отвечают.)
    const sent = await tg('sendMessage', { chat_id: support, text: header });
    if (!sent?.ok) return false;
    const caption = [header, typeof msg.caption === 'string' ? msg.caption : ''].filter(Boolean).join('\n\n').slice(0, 1024);
    const copied = await tg('copyMessage', { chat_id: support, from_chat_id: msg.chat.id, message_id: msg.message_id, caption });
    return copied?.ok === true;
  }
}

/** Владелец ответил реплаем на обращение — отправляем ответ человеку. */
async function replyFromSupport(msg: any): Promise<void> {
  // Реплай на обращение из окна «Гули» на сайте: ответ ложится в переписку посетителя.
  const threadId = webThreadId(String(msg.chat.id), msg.reply_to_message);
  if (threadId) {
    const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, 2000) : '';
    if (!text) { await tgSend(msg.chat.id, 'На сайт можно ответить только текстом.'); return; }
    const thread = await prisma.supportThread.findUnique({ where: { id: threadId }, select: { id: true } });
    if (!thread) { await tgSend(msg.chat.id, '⚠️ Переписка уже удалена.'); return; }
    await prisma.$transaction([
      prisma.supportMessage.create({ data: { threadId, fromOwner: true, text } }),
      prisma.supportThread.update({ where: { id: threadId }, data: { closedAt: null, humanAt: new Date() } }),
    ]);
    await tgSend(msg.chat.id, '✅ Ответ появится у посетителя в окне чата');
    return;
  }
  const recipient = supportRecipient(String(msg.chat.id), msg.reply_to_message);
  if (!recipient) {
    await tgSend(msg.chat.id, 'Для ответа сделайте реплай на новое обращение, пересланное этим ботом. Старое обращение попросите прислать повторно.');
    return;
  }
  const res = await tg('copyMessage', { chat_id: recipient, from_chat_id: msg.chat.id, message_id: msg.message_id });
  await tgSend(msg.chat.id, res?.ok ? '✅ Отправлено' : '⚠️ Не доставлено — возможно, человек остановил бота.');
}

// ─── Команды в меню Telegram (кнопка «/» у поля ввода) ──
let commandsSet = false;
async function ensureCommands() {
  if (commandsSet) return;
  commandsSet = true;
  await tg('setMyCommands', { commands: [
    { command: 'start',   description: 'Меню' },
    { command: 'prices',  description: 'Тарифы' },
    { command: 'faq',     description: 'Частые вопросы' },
    { command: 'support', description: 'Написать в поддержку' },
  ] });
}

// POST /api/telegram/webhook — приём апдейтов от Telegram.
// Подключение пары: deep-link https://t.me/<bot>?start=<telegramConnectToken>.
// На /start <token> находим приглашение и сохраняем chat_id владельца.
router.post('/webhook', async (req: Request, res: Response) => {
  if (!process.env.TELEGRAM_BOT_TOKEN || req.get('X-Telegram-Bot-Api-Secret-Token') !== telegramWebhookSecret()) {
    return res.status(403).send('Forbidden');
  }
  try {
    // Кнопки: «Буду / Не смогу» под напоминанием гостю, «Опубликовать / Скрыть» под отзывом
    const cb = req.body?.callback_query;
    if (cb) {
      if (typeof cb.data === 'string' && cb.data.startsWith('rm:')) {
        if (Number.isSafeInteger(cb.from?.id) && allowUpdate(cb.from.id).ok) await handleReminderCallback(cb);
      } else {
        await handleReviewCallback(cb);
      }
      return res.status(200).send('OK');
    }
    const msg = req.body?.message;
    const text: string = typeof msg?.text === 'string' ? msg.text : '';
    const chatId = msg?.chat?.id;
    if (!Number.isSafeInteger(chatId) || chatId <= 0 || msg.chat.type !== 'private' ||
        !Number.isSafeInteger(msg.message_id) || msg.message_id <= 0 || msg.from?.id !== chatId || msg.from?.is_bot !== false) return res.status(200).send('OK');
    // Apply the budget before commands too: menu requests also send paid API work.
    if (!allowUpdate(chatId).ok) return res.status(200).send('OK');
    void ensureCommands();

    const token = /^\/start(?:@\w+)?\s+(\S+)/.exec(text)?.[1] || '';
    // Гость из анкеты: «Напомнить в Telegram» (r_<токен напоминания>)
    const remind = /^r_([A-Za-z0-9]{10,24})$/.exec(token);
    if (remind) {
      await handleReminderStart({ channel: 'telegram', id: String(chatId) }, remind[1]);
      return res.status(200).send('OK');
    }
    if (token) {
      if (!/^[a-zA-Z0-9_-]{20,64}$/.test(token)) { await sendMenu(chatId); return res.status(200).send('OK'); }
      const invite = await prisma.invitation.findFirst({ where: { telegramConnectToken: token, telegramConnectExpiresAt: { gt: new Date() } } });
      if (invite && !hasNotifications(invite.plan)) {
        await tgSend(chatId, 'Telegram доступен в тарифах «Премиум» и «Максимум».');
        return res.status(200).send('OK');
      }
      if (invite) {
        const connected = await prisma.invitation.updateMany({
          where: { id: invite.id, telegramConnectToken: token, telegramConnectExpiresAt: { gt: new Date() } },
          data: { notifyTelegramChatId: String(chatId), notifyChannel: 'telegram', telegramConnectToken: '', telegramConnectExpiresAt: null },
        });
        if (!connected.count) return res.status(200).send('OK');
        resetSupportChat();   // вдруг это владелец подключил свой чат
        await tg('sendMessage', { chat_id: chatId, text: '✅ Уведомления подключены! Ответы гостей будут приходить сюда.', reply_markup: KEYBOARD });
      } else {
        await tgSend(chatId, 'Ссылка устарела. Сгенерируйте новую в кабинете WeddingCraft.');
      }
      return res.status(200).send('OK');
    }

    const support = await supportChatId();
    const fromSupport = !!support && String(chatId) === support;

    if (fromSupport && msg.reply_to_message) { await replyFromSupport(msg); return res.status(200).send('OK'); }
    if (await handleMenu(chatId, text)) return res.status(200).send('OK');
    if (fromSupport) {
      await tgSend(chatId, 'Это чат поддержки: обращения людей приходят сюда. Отвечайте реплаем на обращение, пересланное ботом.');
      return res.status(200).send('OK');
    }

    // Всё остальное — обращение в поддержку.
    const gate = allow(chatId);
    if (!gate.ok) return res.status(200).send('OK');
    if (support) {
      const delivered = await forwardToSupport(msg, support);
      if (gate.ack) await tgSend(chatId, delivered ? TEXT.received : 'Не удалось передать обращение. Повторите позже или напишите на почту, указанную на сайте.');
    } else {
      console.error('Telegram support: чат поддержки не найден — обращение не переслано');
      if (gate.ack) await tgSend(chatId, 'Поддержка временно недоступна. Напишите, пожалуйста, на почту, указанную на сайте.');
    }
    return res.status(200).send('OK');
  } catch (e) {
    console.error('Telegram webhook error:', errName(e));
    return res.status(200).send('OK');
  }
});

export default router;
