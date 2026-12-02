import http from 'http';
import https from 'https';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import sharp from 'sharp';
import { removeBackground, BackgroundRemovalError } from './backgroundRemoval';
import { uploadsDir } from './storage';
import { tgSend } from './notify';
import { supportChatId } from './supportChat';

/* ── ИИ-персонажи из фото пары ────────────────────────────────────────────────

   Шаблон «Новый уровень» (game): пара нажимает «Превратить в персонажей» у главного
   фото → нейросеть рисует их 3D-персонажами игры-«симулятора жизни» → наше «Убрать фон»
   → пара встаёт на небо обложки. Один раз на сайт и только после оплаты (routes/invites).

   Модель — Google Nano Banana 2 (gemini-3.1-flash-image), выбрана владельцем 2.12.26 по
   пробам: «больше похоже на персонажа игры», чем реалистичная Nano Banana Pro. Ходим через
   ProxyAPI (api.proxyapi.ru): наш сервер в России, а Google запросы из России не принимает;
   ProxyAPI — российский посредник с оплатой в рублях. Ключ — PROXYAPI_KEY в backend/.env.
   Одна картинка ≈ 34 ₽ (2K, 3:4), вариантов за нажатие — AI_CHARACTER_VARIANTS (по умолчанию 2).

   Название игры в запросе не упоминаем (товарный знак) — стиль описан словами.          */

export const AI_CHARACTER_TEMPLATES = new Set(['game']);
const BASE = new URL(process.env.PROXYAPI_URL || 'https://api.proxyapi.ru');
const MODEL = process.env.AI_CHARACTER_MODEL || 'gemini-3.1-flash-image';
export const AI_CHARACTER_VARIANTS = Math.min(4, Math.max(1, Number(process.env.AI_CHARACTER_VARIANTS) || 2));
const CONNECT_MS = 8_000;          // первое соединение к ProxyAPI иногда зависает — переподключаемся
const RESPONSE_MS = 150_000;       // генерация 2K занимает 20–40 с
const CONNECT_TRIES = 3;

const PROMPT = [
  'Recreate this exact couple as stylized 3D video game characters, like high-quality custom characters',
  'from a modern life-simulation game. Semi-realistic 3D render: smooth airbrushed skin, soft subsurface shading,',
  'slightly idealized proportions, detailed glossy hair strands, expressive eyes, soft studio lighting.',
  'Keep each person clearly recognizable: the same face shape and facial features, hairstyle, hair color,',
  'skin tone, eye color, facial hair, glasses and accessories. Keep their clothing and how they stand together,',
  'framed from the waist up, both faces fully visible. Plain seamless light gray background.',
  'No text, no logos, no game interface, nothing above their heads.',
].join(' ');

export class AiCharacterError extends Error {
  constructor(message: string, public status = 503) { super(message); }
}

export function aiCharacterConfigured(): boolean {
  return !!(process.env.PROXYAPI_KEY || '').trim();
}

/** Сообщение владельцу сервиса в Telegram: кончились деньги, сервис недоступен и т.п.
    Одно и то же — не чаще раза в полчаса: пара может нажать кнопку несколько раз подряд. */
const alertedAt = new Map<string, number>();
async function alertOwner(text: string): Promise<void> {
  const kind = text.slice(0, 40);
  if (Date.now() - (alertedAt.get(kind) || 0) < 30 * 60_000) return;
  alertedAt.set(kind, Date.now());
  try { const chat = await supportChatId(); if (chat) await tgSend(chat, '⚠️ ИИ-персонажи: ' + text); } catch { /* не мешает ответу паре */ }
}

type Reply = { status: number; body: Buffer };

/* Один запрос. Отдельно ждём подключения (CONNECT_MS) и ответа (RESPONSE_MS):
   повторять можно только неудавшееся подключение — запрос, ушедший в сеть,
   мог уже запустить платную генерацию. */
function postOnce(pathname: string, body: string, key: string): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const lib = BASE.protocol === 'http:' ? http : https;
    let connected = false;
    const req = lib.request({
      method: 'POST', protocol: BASE.protocol, hostname: BASE.hostname, port: BASE.port || undefined,
      path: pathname, family: 4, agent: false,
      headers: { 'x-goog-api-key': key, 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) },
    }, res => {
      const chunks: Buffer[] = [];
      let size = 0;
      res.on('data', (c: Buffer) => {
        size += c.length;
        if (size > 60 * 1024 * 1024) { req.destroy(new Error('response too large')); return; }
        chunks.push(c);
      });
      res.on('end', () => resolve({ status: res.statusCode || 0, body: Buffer.concat(chunks) }));
      res.on('error', reject);
    });
    const fail = (code: string) => Object.assign(new Error(code), { code, connected });
    const connectTimer = setTimeout(() => { if (!connected) req.destroy(fail('ECONNTIMEOUT')); }, CONNECT_MS);
    const responseTimer = setTimeout(() => req.destroy(fail('ERESPONSETIMEOUT')), RESPONSE_MS);
    req.on('socket', socket => {
      const done = () => { connected = true; clearTimeout(connectTimer); };
      socket.once(BASE.protocol === 'http:' ? 'connect' : 'secureConnect', done);
    });
    req.on('error', error => {
      clearTimeout(connectTimer); clearTimeout(responseTimer);
      reject(Object.assign(error, { connected: (error as { connected?: boolean }).connected ?? connected }));
    });
    req.on('close', () => { clearTimeout(connectTimer); clearTimeout(responseTimer); });
    req.end(body);
  });
}

async function post(pathname: string, body: string, key: string): Promise<Reply> {
  let last: unknown;
  for (let attempt = 1; attempt <= CONNECT_TRIES; attempt++) {
    try { return await postOnce(pathname, body, key); }
    catch (error) {
      last = error;
      if ((error as { connected?: boolean }).connected) break;   // запрос ушёл — не повторяем
    }
  }
  throw last;
}

/** Одна картинка от нейросети (JPEG/PNG) по фото пары. */
async function generateOne(photo: Buffer, key: string): Promise<Buffer> {
  const body = JSON.stringify({
    contents: [{ role: 'user', parts: [{ text: PROMPT }, { inline_data: { mime_type: 'image/jpeg', data: photo.toString('base64') } }] }],
    // Ограничение ответа: без него ProxyAPI резервирует под запрос огромную сумму и
    // при небольшом балансе отвечает «недостаточно средств» (картинка 2K — ~1700 токенов)
    generationConfig: { responseModalities: ['IMAGE'], maxOutputTokens: 3000, imageConfig: { aspectRatio: '3:4', imageSize: '2K' } },
  });
  let reply: Reply;
  try {
    reply = await post(`/v1beta/models/${MODEL}:generateContent`, body, key);
  } catch (error) {
    const code = (error as { code?: string }).code || 'network';
    throw new AiCharacterError(code === 'ERESPONSETIMEOUT'
      ? 'Нейросеть отвечает слишком долго. Попытка не списана — попробуйте ещё раз через пару минут.'
      : 'Сервис генерации сейчас недоступен. Попытка не списана — попробуйте ещё раз через пару минут.', 503);
  }
  const text = reply.body.toString('utf8');
  if (reply.status === 402 || reply.status === 401 || reply.status === 403) {
    void alertOwner(`ProxyAPI ответил ${reply.status} (${reply.status === 402 ? 'на балансе нет денег' : 'ключ не принят'}). Пары не могут создать персонажей.`);
    throw new AiCharacterError('Сервис генерации временно недоступен. Попытка не списана — мы уже разбираемся, попробуйте позже.', 503);
  }
  if (reply.status === 429) throw new AiCharacterError('Сервис генерации сейчас перегружен. Попытка не списана — попробуйте через минуту.', 503);
  if (reply.status !== 200) {
    void alertOwner(`ProxyAPI ответил ${reply.status}: ${text.slice(0, 200)}`);
    throw new AiCharacterError('Не получилось создать персонажей. Попытка не списана — попробуйте ещё раз.', 502);
  }
  let json: any;
  try { json = JSON.parse(text); } catch { throw new AiCharacterError('Не получилось создать персонажей. Попытка не списана — попробуйте ещё раз.', 502); }
  const candidate = json?.candidates?.[0];
  for (const part of candidate?.content?.parts || []) {
    const data = part?.inlineData?.data || part?.inline_data?.data;
    if (typeof data === 'string' && data) return Buffer.from(data, 'base64');
  }
  // Картинки нет: фото отклонено фильтром нейросети (finishReason SAFETY, IMAGE_SAFETY…)
  console.warn('AI character: no image, finishReason', candidate?.finishReason || json?.promptFeedback?.blockReason || '—');
  throw new AiCharacterError('Нейросеть не смогла нарисовать персонажей по этому фото. Попытка не списана — попробуйте другое фото пары.', 422);
}

/** Удаление фона нашей моделью. Модель обрабатывает одно фото за раз: если сейчас
    занята чужим «Убрать фон», ждём и повторяем. Не вышло — оставляем картинку с фоном. */
async function cutout(image: Buffer): Promise<Buffer> {
  const temp = path.join(uploadsDir, '.incoming', crypto.randomUUID() + '.png');
  await fs.promises.mkdir(path.dirname(temp), { recursive: true });
  await fs.promises.writeFile(temp, await sharp(image).png().toBuffer());
  try {
    for (let attempt = 0; attempt < 6; attempt++) {
      try { return await removeBackground(temp); }
      catch (error) {
        if (!(error instanceof BackgroundRemovalError) || error.status !== 503 || attempt === 5) throw error;
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }
    throw new Error('unreachable');
  } catch {
    return sharp(image).webp({ quality: 92 }).toBuffer();
  } finally {
    await fs.promises.unlink(temp).catch(() => {});
  }
}

/** Персонажи по фото пары: AI_CHARACTER_VARIANTS вариантов без фона → адреса /uploads/….webp */
export async function createAiCharacters(photoPath: string, label: string): Promise<string[]> {
  const key = (process.env.PROXYAPI_KEY || '').trim();
  if (!key) throw new AiCharacterError('Создание персонажей временно недоступно.', 503);
  // Фото для нейросети: до 1536 px, JPEG, без прозрачности, поворот по EXIF
  let photo: Buffer;
  try {
    photo = await sharp(photoPath).rotate().resize(1536, 1536, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' }).jpeg({ quality: 88 }).toBuffer();
  } catch { throw new AiCharacterError('Не получилось прочитать фото. Загрузите другое фото пары.', 400); }

  const started = Date.now();
  const settled = await Promise.allSettled(Array.from({ length: AI_CHARACTER_VARIANTS }, () => generateOne(photo, key)));
  const images = settled.flatMap(r => (r.status === 'fulfilled' ? [r.value] : []));
  if (!images.length) {
    const first = settled.find((r): r is PromiseRejectedResult => r.status === 'rejected');
    throw first?.reason instanceof AiCharacterError ? first.reason : new AiCharacterError('Не получилось создать персонажей. Попытка не списана — попробуйте ещё раз.', 502);
  }
  const urls: string[] = [];
  for (const image of images) {
    const webp = await cutout(image);
    const filename = crypto.randomUUID() + '.webp';
    await fs.promises.writeFile(path.join(uploadsDir, filename), webp);
    urls.push(`/uploads/${filename}`);
  }
  console.log(`AI character ${label}: ${urls.length}/${AI_CHARACTER_VARIANTS} images in ${Math.round((Date.now() - started) / 1000)} s`);
  return urls;
}
