const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { checkPreview } = require('./cloud-reel-audio.cjs');

const accountId = '17841443279117900';
const maxLag = 10 * 60000;

async function graph(endpoint, params) {
  const url = new URL(`https://graph.facebook.com/v27.0/${endpoint}`);
  url.search = new URLSearchParams(params);
  const response = await fetch(url, {
    redirect: 'error', signal: AbortSignal.timeout(20000),
    headers: { Authorization: `Bearer ${process.env.WC_META_ACCESS_TOKEN}` },
  });
  const result = await response.json();
  if (!response.ok || result.error) throw new Error(`Meta HTTP ${response.status}: ${result.error?.code || 'запрос не выполнен'}.`);
  return result;
}

async function findPublished(plan) {
  const result = await graph(`${accountId}/media`, { fields: 'id,caption,permalink,media_url,timestamp,media_product_type', limit: '25' });
  const earliest = new Date(plan.publishAt).getTime() - 3 * 3600000;
  return (result.data ?? []).find((post) => post.media_product_type === 'REELS'
    && post.caption?.trim() === plan.caption && Date.parse(post.timestamp) >= earliest);
}

function runPublisher(mode, plan, audio, folder) {
  const result = spawnSync(process.execPath, [
    path.join(__dirname, 'publish-instagram-reel.cjs'), mode,
    '--video', path.join(folder, `${plan.id}.mp4`),
    '--caption-file', path.join(folder, `${plan.id}-caption.txt`),
    '--audio-id', audio.audioId, '--ai-generated',
  ], { encoding: 'utf8', env: { ...process.env, WC_META_IG_USER_ID: accountId }, timeout: 480000 });
  if (result.status !== 0) throw new Error(result.stderr?.trim() || 'Не удалось подтвердить обработку контейнера Meta.');
}

async function writeReport(plan, audio, post, folder) {
  const href = post?.permalink;
  if (!href || !/^https:\/\/(?:www\.)?instagram\.com\/reel\/[\w-]+\/?$/.test(href)) {
    throw new Error('Instagram ещё не вернул ссылку. Проверьте ленту перед повтором.');
  }
  const artist = audio.artist ? ` — ${audio.artist}` : '';
  const date = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', dateStyle: 'short', timeStyle: 'short' }).format(new Date(post.timestamp));
  const video = path.join(folder, `${plan.id}.mp4`);
  const localProbe = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'json', video], { encoding: 'utf8' });
  const duration = Number(JSON.parse(localProbe.stdout || '{}').format?.duration);
  const audible = duration > 0 && await checkPreview(post.media_url, duration).catch(() => false);
  const sound = audible ? 'Громкость и отсутствие длинных пауз подтверждены по видео Instagram.'
    : 'В полученном видео Instagram итоговый звук подтвердить не удалось.';
  const note = `Опубликован ${date} мск, @weddingcraft.invite.\n\n${plan.template}. Музыка «${audio.title}»${artist}. [Открыть Reels](${href}).\n\nФайл и библиотечная дорожка проверены до отправки. ${sound}\n`;
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, note);
  console.log(`Публикация подтверждена: ${href}`);
  console.log(JSON.stringify({ kind: 'weddingcraft-published', reel: plan.template, link: href, publishedAt: post.timestamp, track: audio.title, artist: audio.artist, audioVerified: audible }));
}

async function main() {
  if (process.env.GITHUB_EVENT_NAME !== 'schedule' || !process.env.WC_OUTPUT_DIR || !process.env.WC_META_ACCESS_TOKEN) {
    throw new Error('Публикация разрешена только в запланированном облачном запуске.');
  }
  const folder = process.env.WC_OUTPUT_DIR;
  const plan = JSON.parse(fs.readFileSync(path.join(folder, 'plan.json'), 'utf8'));
  const audio = JSON.parse(fs.readFileSync(path.join(folder, 'audio.json'), 'utf8'));
  const scheduled = Date.parse(plan.publishAt);
  const remaining = scheduled - Date.now();
  if (!Number.isFinite(scheduled) || remaining > 25 * 60000 || remaining < -maxLag) {
    throw new Error('Слот публикации просрочен или выбран некорректно.');
  }
  const previous = await findPublished(plan);
  if (previous) {
    await writeReport(plan, audio, previous, folder);
    return;
  }
  runPublisher('prepare', plan, audio, folder);
  while (Date.now() < scheduled) await delay(Math.min(scheduled - Date.now(), 60000));
  if (Date.now() > scheduled + maxLag) throw new Error('Meta обработала ролик позже допустимого окна.');
  let post = await findPublished(plan);
  if (!post) {
    try {
      runPublisher('publish', plan, audio, folder);
    } catch (error) {
      console.warn('Ответ на публикацию не получен. Проверяю ленту без повторной отправки.');
    }
    for (let attempt = 0; attempt < 6 && !post; attempt++) {
      await delay(10000);
      post = await findPublished(plan);
    }
  }
  await writeReport(plan, audio, post, folder);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
