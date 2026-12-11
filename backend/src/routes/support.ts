// Чат «Гули» на сайте: посетитель пишет (с входом или без), сообщение уходит ботом владельцу
// в Telegram, ответ владельца реплаем возвращается в окно чата (routes/telegram.ts → replyFromSupport).
// Цепочка живёт, пока посетитель сам не завершит чат после ответа.
import { Router, Response } from 'express';
import { optionalAuth, AuthRequest } from '../middleware/auth';
import { rateLimit } from '../middleware/rateLimit';
import prisma from '../lib/prisma';
import { supportChatId } from '../lib/supportChat';
import { telegramApi } from '../lib/telegram';
import { webThreadRoute } from '../lib/telegramSupport';
import { errName } from '../lib/planner/util';

const router = Router();
const ID = /^[0-9a-f-]{36}$/;
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

async function who(userId?: string): Promise<{ name: string; label: string }> {
  const user = userId ? await prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true } }) : null;
  if (!user) return { name: '', label: 'Гость сайта (не входил в аккаунт)' };
  const name = user.name?.trim() || user.email.split('@')[0];
  return { name, label: `${name} · ${user.email} (вошёл в аккаунт)` };
}

/** Цепочка посетителя: по id из его браузера, а для вошедшего — его последняя незавершённая. */
async function findThread(id: unknown, userId?: string) {
  const threadId = typeof id === 'string' && ID.test(id) ? id : '';
  let thread = threadId ? await prisma.supportThread.findUnique({ where: { id: threadId } }) : null;
  // Чужая цепочка вошедшего человека (общий компьютер) не показывается.
  if (thread?.userId && thread.userId !== userId) thread = null;
  if (!thread && userId) thread = await prisma.supportThread.findFirst({ where: { userId, closedAt: null }, orderBy: { updatedAt: 'desc' } });
  // Гость вошёл позже — переписка переходит к его аккаунту.
  if (thread && userId && !thread.userId) thread = await prisma.supportThread.update({ where: { id: thread.id }, data: { userId } });
  return thread;
}

async function view(threadId: string | null, res: Response) {
  const rows = threadId ? await prisma.supportMessage.findMany({ where: { threadId }, orderBy: { createdAt: 'asc' }, take: 200 }) : [];
  return res.json({ thread: threadId, messages: rows.map((m) => ({ id: m.id, fromOwner: m.fromOwner, text: m.text, at: m.createdAt })) });
}

// GET /api/support/thread?id=<id> — переписка (для опроса окна)
router.get('/thread', rateLimit(600, 60 * 60_000), optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const thread = await findThread(req.query.id, req.userId);
    if (thread?.closedAt) return view(null, res);
    return view(thread?.id ?? null, res);
  } catch (e) {
    console.error('Чат: ошибка чтения:', errName(e));
    return res.status(500).json({ error: 'Ошибка сервера' });
  }
});

// POST /api/support/messages { thread?, text, kind: help|idea, website }
router.post('/messages', rateLimit(30, 60 * 60_000), optionalAuth, async (req: AuthRequest, res: Response) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  if (str(body.website, 100)) return res.json({ ok: true, thread: null, messages: [] }); // бот заполнил скрытое поле
  const text = str(body.text, 2000);
  if (!text) return res.status(400).json({ error: 'Напишите сообщение' });
  const kind = body.kind === 'idea' ? 'idea' : 'help';
  try {
    const chat = await supportChatId();
    if (!chat) return res.status(503).json({ error: 'Чат временно недоступен. Напишите нам на почту' });
    const sender = await who(req.userId);
    let thread = await findThread(body.thread, req.userId);
    if (!thread) thread = await prisma.supportThread.create({ data: { userId: req.userId ?? null, name: sender.name } });
    const header = `${webThreadRoute(chat, thread.id)}\n${kind === 'idea' ? '💡 Идея' : '💬 Сообщение'} с сайта\n👤 ${sender.label}`;
    const sent = await telegramApi('sendMessage', { chat_id: chat, text: `${header}\n\n${text}` });
    if (!sent?.ok) return res.status(502).json({ error: 'Не удалось отправить. Попробуйте ещё раз' });
    await prisma.$transaction([
      prisma.supportMessage.create({ data: { threadId: thread.id, kind, text } }),
      prisma.supportThread.update({ where: { id: thread.id }, data: { closedAt: null } }),
    ]);
    return view(thread.id, res);
  } catch (e) {
    console.error('Чат: ошибка отправки:', errName(e));
    return res.status(500).json({ error: 'Ошибка сервера' });
  }
});

// POST /api/support/close { thread } — завершить чат; пока нет ответа, переписка остаётся
router.post('/close', rateLimit(60, 60 * 60_000), optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const thread = await findThread(req.body?.thread, req.userId);
    if (!thread) return res.json({ ok: true });
    const last = await prisma.supportMessage.findFirst({ where: { threadId: thread.id }, orderBy: { createdAt: 'desc' } });
    if (last?.fromOwner) await prisma.supportThread.update({ where: { id: thread.id }, data: { closedAt: new Date() } });
    return res.json({ ok: true, closed: !!last?.fromOwner });
  } catch (e) {
    console.error('Чат: ошибка закрытия:', errName(e));
    return res.status(500).json({ error: 'Ошибка сервера' });
  }
});

export default router;
