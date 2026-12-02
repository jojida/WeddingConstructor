// ИИ-персонажи (lib/aiCharacter.ts) без платных запросов: ProxyAPI подменён локальной заглушкой.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const sharp = require('sharp');

const root = path.resolve(__dirname, '..');
const photo = path.resolve(root, '../frontend/public/invite/game/assets/bride.jpg');
// «Ответ нейросети» — пара из макета на ровном сером фоне, как просит наш запрос
const rendered = path.resolve(root, '../frontend/public/invite/game/assets/couple.webp');

let server, mode = 'ok', calls = [];
const created = [];
let lib, uploadsDir;

before(async () => {
  const image = await sharp(rendered).flatten({ background: '#d8d8d8' }).png().toBuffer();
  server = http.createServer((req, res) => {
    let body = '';
    req.on('data', c => { body += c; });
    req.on('end', () => {
      calls.push({ url: req.url, key: req.headers['x-goog-api-key'], body: JSON.parse(body) });
      if (mode === 'nomoney') { res.writeHead(402, { 'content-type': 'application/json' }); return res.end('{"detail":"Insufficient balance to run this request."}'); }
      if (mode === 'blocked') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ candidates: [{ finishReason: 'IMAGE_SAFETY' }] })); }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: image.toString('base64') } }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 394, candidatesTokenCount: 1860 } }));
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  process.env.PROXYAPI_URL = `http://127.0.0.1:${server.address().port}`;
  process.env.PROXYAPI_KEY = 'test-key';
  process.env.AI_CHARACTER_VARIANTS = '2';
  lib = require('../dist/lib/aiCharacter');
  uploadsDir = require('../dist/lib/storage').uploadsDir;
});

after(async () => {
  for (const url of created) fs.rmSync(path.join(uploadsDir, path.basename(url)), { force: true });
  await new Promise(resolve => server.close(resolve));
});

test('two variants: request to the model, cut out, saved as WebP with transparency', async () => {
  mode = 'ok'; calls = [];
  const urls = await lib.createAiCharacters(photo, 'test');
  created.push(...urls);
  assert.equal(urls.length, 2);
  assert.equal(calls.length, 2);
  for (const call of calls) {
    assert.equal(call.url, '/v1beta/models/gemini-3.1-flash-image:generateContent');
    assert.equal(call.key, 'test-key');
    const parts = call.body.contents[0].parts;
    assert.match(parts[0].text, /life-simulation game/);
    assert.doesNotMatch(parts[0].text, /sims/i, 'название игры в запрос не попадает');
    assert.equal(parts[1].inline_data.mime_type, 'image/jpeg');
    assert.ok(parts[1].inline_data.data.length > 1000);
    assert.equal(call.body.generationConfig.maxOutputTokens, 3000);
    assert.deepEqual(call.body.generationConfig.imageConfig, { aspectRatio: '3:4', imageSize: '2K' });
  }
  for (const url of urls) {
    assert.match(url, /^\/uploads\/[0-9a-f-]{36}\.webp$/);
    const { data, info } = await sharp(path.join(uploadsDir, path.basename(url))).raw().toBuffer({ resolveWithObject: true });
    assert.equal(info.channels, 4, 'фон убран — есть прозрачность');
    assert.ok(data[3] < 10, 'угол картинки прозрачный');
  }
});

test('empty balance: clear message, the attempt is not spent', async () => {
  mode = 'nomoney'; calls = [];
  await assert.rejects(lib.createAiCharacters(photo, 'test'), error => {
    assert.ok(error instanceof lib.AiCharacterError);
    assert.equal(error.status, 503);
    assert.match(error.message, /не списана/);
    return true;
  });
});

test('model refused the photo: suggests another photo', async () => {
  mode = 'blocked'; calls = [];
  await assert.rejects(lib.createAiCharacters(photo, 'test'), error => {
    assert.equal(error.status, 422);
    assert.match(error.message, /другое фото/);
    return true;
  });
});
