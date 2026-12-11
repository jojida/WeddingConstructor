// Форма обратной связи на сайте → в Telegram владельцу (тот же чат, куда бот пересылает поддержку).
import { Router, Request, Response } from 'express';
import { rateLimit } from '../middleware/rateLimit';
import { supportChatId } from '../lib/supportChat';
import { telegramApi } from '../lib/telegram';
import { errName } from '../lib/planner/util';

const router = Router();

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

// POST /api/feedback { kind: help|idea|rating, name, contact, message, rating, website } — без входа; website — ловушка для ботов
router.post('/', rateLimit(10, 60 * 60_000), async (req: Request, res: Response) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  if (str(body.website, 100)) return res.json({ ok: true }); // бот заполнил скрытое поле: делаем вид, что приняли
  const kind = body.kind === 'idea' || body.kind === 'rating' ? body.kind : 'help';
  const name = str(body.name, 80);
  const contact = str(body.contact, 120);
  const message = str(body.message, 2000);
  const stars = Number(body.rating);
  if (kind === 'rating') {
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) return res.status(400).json({ error: 'Поставьте оценку от 1 до 5' });
  } else {
    if (message.length < 5) return res.status(400).json({ error: 'Напишите сообщение' });
    if (!contact) return res.status(400).json({ error: 'Укажите, как вам ответить: почту или Telegram' });
  }

  try {
    const chat = await supportChatId();
    if (!chat) return res.status(503).json({ error: 'Форма временно недоступна. Напишите нам на почту' });
    const text = kind === 'rating'
      ? `⭐ Оценка конструктора: ${stars} из 5`
      : `${kind === 'idea' ? '💡 Идея с сайта' : '📝 Сообщение с сайта'}\nИмя: ${name || '—'}\nКонтакт: ${contact}\n\n${message}`;
    const sent = await telegramApi('sendMessage', { chat_id: chat, text });
    if (!sent?.ok) return res.status(502).json({ error: 'Не удалось отправить. Напишите нам на почту' });
    return res.json({ ok: true });
  } catch (e) {
    console.error('Обратная связь: ошибка:', errName(e));
    return res.status(500).json({ error: 'Ошибка сервера' });
  }
});

export default router;
