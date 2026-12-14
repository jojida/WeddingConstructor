const { spawnSync } = require('node:child_process');
const { readFileSync, writeFileSync } = require('node:fs');

const allowedHost = /(?:^|\.)(?:fbcdn\.net|cdninstagram\.com|fbsbx\.com)$/i;
const account = '17841443279117900';
const trackSearches = [
  { query: 'ты в моих мыслях навсегда', match: /ты в моих мыслях навсегда/i },
  { query: 'JONY Комета', match: /комета/i },
  { query: 'A Thousand Years Christina Perri', match: /a thousand years/i },
  { query: 'A Sky Full of Stars Coldplay', match: /a sky full of stars/i },
];

async function callGraph(endpoint, params) {
  const url = new URL(`https://graph.facebook.com/v27.0/${endpoint}`);
  url.search = new URLSearchParams(params);
  const response = await fetch(url, {
    redirect: 'error', signal: AbortSignal.timeout(20000),
    headers: { Authorization: `Bearer ${process.env.WC_META_ACCESS_TOKEN}` },
  });
  const payload = await response.json();
  if (!response.ok || payload.error) {
    throw new Error(`Meta вернула HTTP ${response.status}${payload.error?.code ? `, код ${payload.error.code}` : ''}.`);
  }
  return payload;
}

async function checkPreview(address, duration) {
  if (!address) return false;
  const url = new URL(address);
  if (url.protocol !== 'https:' || !allowedHost.test(url.hostname)) return false;
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(25000) });
  if (!response.ok || !response.body) return false;
  const chunks = [];
  let total = 0;
  for await (const chunk of response.body) {
    total += chunk.length;
    if (total > 16_000_000) return false;
    chunks.push(chunk);
  }
  const probe = spawnSync('ffmpeg', [
    '-v', 'info', '-nostdin', '-xerror', '-i', 'pipe:0', '-vn', '-t', String(duration),
    '-af', 'silencedetect=n=-38dB:d=2,volumedetect', '-progress', 'pipe:1', '-f', 'null', '-',
  ], { input: Buffer.concat(chunks), encoding: 'utf8', timeout: 25000 });
  const signalEnd = Number(Array.from(probe.stdout?.matchAll(/^out_time_us=(\d+)$/gm) ?? []).at(-1)?.[1]) / 1e6;
  const mean = Number(/mean_volume:\s*(-?[\d.]+) dB/.exec(probe.stderr ?? '')?.[1]);
  const longSilence = /silence_start:/.test(probe.stderr ?? '');
  return probe.status === 0 && signalEnd >= duration - 0.3 && mean >= -29 && !longSilence;
}

async function main() {
  const rawDuration = JSON.parse(readFileSync(0, 'utf8')).format.duration;
  const duration = Number(rawDuration);
  if (!process.env.WC_META_ACCESS_TOKEN || !process.argv[2] || !Number.isFinite(duration) || duration < 3) {
    throw new Error('Для проверки нужен токен Meta, длительность ролика и путь для результата.');
  }
  const { username, id } = await callGraph(account, { fields: 'id,username' });
  if (username !== 'weddingcraft.invite' || id !== account) throw new Error('Meta вернула другой аккаунт.');
  const seen = new Set();
  for (const search of trackSearches) {
    for (const audioType of ['music', 'original_sound']) {
      const result = await callGraph('ig_audio', { audio_type: audioType, user_id: account, search_query: search.query });
      for (const track of result.audio ?? []) {
        if (!search.match.test(track.title) || !/^\d+$/.test(track.audio_id ?? '')
            || seen.has(track.audio_id) || track.duration_in_ms < duration * 1000) continue;
        seen.add(track.audio_id);
        try {
          if (!await checkPreview(track.download_url, duration)) continue;
        } catch {
          continue;
        }
        const verified = { audioId: track.audio_id, title: track.title, artist: track.display_artist || track.ig_username || null };
        writeFileSync(process.argv[2], `${JSON.stringify(verified, null, 2)}\n`);
        console.log('Каталожная музыка покрывает весь ролик, уровень и паузы проверены.');
        return;
      }
    }
  }
  throw new Error('В каталоге Weddingcraft нет подходящего трека с проверяемым аудио на всю длину ролика.');
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { checkPreview };
