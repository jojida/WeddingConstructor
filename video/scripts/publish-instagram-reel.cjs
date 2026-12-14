const { createHash } = require('node:crypto');
const { createReadStream, openAsBlob } = require('node:fs');
const { mkdir, open, readFile, rename, stat, unlink, writeFile } = require('node:fs/promises');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { parseArgs } = require('node:util');

const username = 'weddingcraft.invite';
const version = 'v27.0';
const stateDir = path.resolve(__dirname, '../../output/social/reel-publications');
const usage = [
  'node video/scripts/publish-instagram-reel.cjs check',
  'node video/scripts/publish-instagram-reel.cjs audio [--query TEXT] [--type music|original_sound]',
  'node video/scripts/publish-instagram-reel.cjs prepare --video PATH --caption-file PATH --audio-id ID',
  'node video/scripts/publish-instagram-reel.cjs publish --video PATH --caption-file PATH --audio-id ID',
  'Reel options: --caption-index 01, --video-url HTTPS_URL, --trial, --ai-generated',
  'Provide WC_META_ACCESS_TOKEN and WC_META_IG_USER_ID in the environment.',
].join('\n');

function requireId(value, label) {
  if (!/^\d+$/.test(value ?? '')) throw new Error(`${label}: нужен числовой ID Meta.`);
  return value;
}

function print(result) {
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
}

function redact(message, token) {
  return token ? message.replaceAll(token, '[скрыто]') : message;
}

async function requestJson(url, label, options) {
  let response;
  try {
    response = await fetch(url, { redirect: 'error', ...options });
  } catch {
    throw new Error(`${label}: запрос Meta завершился сетевой ошибкой или истекло время ожидания.`);
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data || data.error || data.success === false || data.debug_info) {
    const meta = data?.error;
    const code = [meta?.code, meta?.error_subcode].filter((value) => value != null).join('/');
    const details = [`HTTP ${response.status}`, code, meta?.message].filter(Boolean).join(', ');
    throw new Error(`${label}: ${details}.`);
  }
  return data;
}

function makeGraph(token) {
  return (endpoint, query = {}, body) => {
    const url = new URL(`https://graph.facebook.com/${version}/${endpoint}`);
    url.search = new URLSearchParams(query);
    return requestJson(url, endpoint, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
  };
}

async function readCaption(filePath, index) {
  if (!filePath) throw new Error('Укажите --caption-file.');
  const text = (await readFile(filePath, 'utf8')).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim();
  const caption = index
    ? text.split(/(?=^\d{2} · )/m)
      .find((section) => section.startsWith(`${index} · `))?.replace(/^[^\n]*\n+/, '').trim()
    : text;
  if (!caption || caption.length > 2200) {
    throw new Error('Подпись должна содержать от 1 до 2200 символов. Для общей подборки укажите --caption-index.');
  }
  return caption;
}

async function fileDigest(filePath) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(filePath)) hash.update(chunk);
  return hash.digest('hex');
}

async function readState(statePath) {
  try {
    return JSON.parse(await readFile(statePath, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return null;
  }
}

async function saveState(statePath, record) {
  const tempPath = `${statePath}.tmp`;
  await writeFile(tempPath, `${JSON.stringify(record, null, 2)}\n`, 'utf8');
  await rename(tempPath, statePath);
}

async function uploadLocal(token, containerId, video, size) {
  const body = await openAsBlob(video, { type: 'application/octet-stream' });
  const response = await requestJson(`https://rupload.facebook.com/ig-api-upload/${version}/${containerId}`, 'Загрузка видео', {
    method: 'POST',
    headers: { Authorization: `OAuth ${token}`, offset: '0', file_size: String(size) },
    body,
    signal: AbortSignal.timeout(240_000),
  });
  if (response.success !== true) throw new Error('Meta не подтвердила загрузку видео.');
}

async function containerStatus(graph, containerId) {
  const { status_code: code, status } = await graph(containerId, { fields: 'status_code,status' });
  return { code, status };
}

async function waitForReel(graph, containerId) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const { code, status } = await containerStatus(graph, containerId);
    if (code === 'FINISHED' || code === 'PUBLISHED') return code;
    if (code !== 'IN_PROGRESS') {
      throw new Error(`${containerId}: Meta вернула статус ${code ?? 'неизвестен'}. ${status ?? ''}`);
    }
    if (attempt < 4) await delay(60_000);
  }
  throw new Error(`${containerId}: ролик ещё обрабатывается. Повторный запуск проверит тот же контейнер.`);
}

async function submitReel(graph, token, account, job, prepareOnly) {
  const { args, statePath, size, caption, videoUrl } = job;
  const previous = await readState(statePath);
  if (previous?.published) return previous;
  const previousStatus = previous ? await containerStatus(graph, previous.containerId) : null;
  let record = previousStatus?.code === 'EXPIRED' ? null : previous;
  const settings = { audioId: args['audio-id'], trial: args.trial, aiGenerated: args['ai-generated'], caption };
  if (record && Object.entries(settings).some(([key, value]) => record[key] !== value)) {
    throw new Error('Для этого видео уже создан контейнер с другими параметрами. Проверьте его перед изменением.');
  }
  if (!record) {
    const response = await graph(`${account.id}/media`, {}, {
      media_type: 'REELS',
      ...(videoUrl ? { video_url: videoUrl } : { upload_type: 'resumable' }),
      caption,
      share_to_feed: !args.trial,
      ...(args.trial ? { trial_params: { graduation_strategy: 'MANUAL' } } : {}),
      ...(args['ai-generated'] ? { is_ai_generated: true } : {}),
      audio_configuration: { audio_id: args['audio-id'], audio_volume: 100, video_volume: 0 },
    });
    record = {
      containerId: requireId(response.id, 'Контейнер'),
      ...settings,
      source: path.basename(args.video),
      uploaded: Boolean(videoUrl),
    };
    await saveState(statePath, record);
  }
  if (!record.uploaded) {
    const code = record === previous ? previousStatus.code : 'IN_PROGRESS';
    if (code === 'IN_PROGRESS') await uploadLocal(token, record.containerId, args.video, size);
    if (!['IN_PROGRESS', 'FINISHED', 'PUBLISHED'].includes(code)) {
      throw new Error(`${record.containerId}: загрузку остановил статус Meta ${code ?? 'неизвестен'}.`);
    }
    record.uploaded = true;
    await saveState(statePath, record);
  }
  const status = await waitForReel(graph, record.containerId);
  if (prepareOnly && status === 'FINISHED') return { ...record, ready: true, published: false };
  if (status === 'FINISHED') {
    const response = await graph(`${account.id}/media_publish`, {}, { creation_id: record.containerId });
    record.mediaId = requireId(response.id, 'Опубликованный ролик');
  }
  record.published = true;
  record.publishedAt = new Date().toISOString();
  await saveState(statePath, record);
  return record;
}

async function sendReel(graph, token, account, args, prepareOnly) {
  requireId(args['audio-id'], 'Аудиодорожка');
  if (!args.video || !/\.(mp4|mov)$/i.test(args.video)) throw new Error('Укажите MP4 или MOV через --video.');
  const video = await stat(args.video);
  if (!video.isFile() || !video.size || video.size > 1_000_000_000) {
    throw new Error('Для Reels нужен непустой видеофайл размером до 1 ГБ.');
  }
  const parsedUrl = args['video-url'] ? new URL(args['video-url']) : null;
  if (parsedUrl && (parsedUrl.protocol !== 'https:' || parsedUrl.username || parsedUrl.password)) {
    throw new Error('Для --video-url нужна HTTPS-ссылка на видео без имени пользователя и пароля.');
  }
  const caption = await readCaption(args['caption-file'], args['caption-index']);
  const digest = await fileDigest(args.video);
  await mkdir(stateDir, { recursive: true });
  const statePath = path.join(stateDir, `${account.id}-${digest}.json`);
  const lockPath = `${statePath}.lock`;
  const lock = await open(lockPath, 'wx').catch((error) => {
    if (error.code === 'EEXIST') throw new Error('Для этого ролика уже запущена публикация или осталась блокировка прерванного запуска.');
    throw error;
  });
  try {
    const job = { args, statePath, size: video.size, caption, videoUrl: parsedUrl?.href };
    const result = await submitReel(graph, token, account, job, prepareOnly);
    print({
      username: account.username,
      ready: result.ready,
      published: result.published,
      mediaId: result.mediaId,
      containerId: result.containerId,
      audioId: result.audioId,
    });
  } finally {
    await lock.close();
    await unlink(lockPath);
  }
}

async function main() {
  const { positionals, values: args } = parseArgs({
    args: process.argv.slice(2),
    allowPositionals: true,
    options: {
      help: { type: 'boolean', short: 'h' },
      query: { type: 'string' },
      type: { type: 'string', default: 'music' },
      video: { type: 'string' },
      'video-url': { type: 'string' },
      'caption-file': { type: 'string' },
      'caption-index': { type: 'string' },
      'audio-id': { type: 'string' },
      trial: { type: 'boolean', default: false },
      'ai-generated': { type: 'boolean', default: false },
    },
  });
  if (args.help || !positionals.length) {
    process.stdout.write(`${usage}\n`);
    return;
  }
  const [command] = positionals;
  if (positionals.length !== 1 || !['check', 'audio', 'prepare', 'publish'].includes(command)) {
    throw new Error(`Неизвестная команда.\n${usage}`);
  }
  const token = process.env.WC_META_ACCESS_TOKEN?.trim();
  if (!token) throw new Error('Доступ Meta ещё не настроен. Нужен WC_META_ACCESS_TOKEN.');
  const accountId = requireId(process.env.WC_META_IG_USER_ID?.trim(), 'WC_META_IG_USER_ID');
  const graph = makeGraph(token);
  const account = await graph(accountId, { fields: 'id,username,followers_count' });
  if (account.username !== username || account.id !== accountId) {
    throw new Error(`Доступ не соответствует @${username}.`);
  }
  if (command === 'check') {
    const quota = await graph(`${account.id}/content_publishing_limit`, { fields: 'config,quota_usage' });
    print({ account, quota: quota.data });
    return;
  }
  if (command === 'audio') {
    if (!['music', 'original_sound'].includes(args.type)) throw new Error('Выберите --type music или --type original_sound.');
    const result = await graph('ig_audio', {
      audio_type: args.type,
      user_id: account.id,
      ...(args.query?.trim() ? { search_query: args.query.trim() } : {}),
    });
    print((result.audio ?? []).map(({ audio_id, title, display_artist, duration_in_ms, ig_username }) => ({
      audio_id, title, display_artist, duration_in_ms, ig_username,
    })));
    return;
  }
  await sendReel(graph, token, account, args, command === 'prepare');
}

main().catch((error) => {
  process.stderr.write(`${redact(error.message, process.env.WC_META_ACCESS_TOKEN?.trim())}\n`);
  process.exitCode = 1;
});
