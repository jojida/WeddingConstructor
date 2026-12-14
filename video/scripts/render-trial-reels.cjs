const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '../..');
const bundledPlaywright = path.join(
  os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright',
);
const playwrightPath = process.env.WC_PLAYWRIGHT_PATH ||
  (fs.existsSync(bundledPlaywright) ? bundledPlaywright : 'playwright');
const { chromium } = require(playwrightPath);
const windowsChrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const executablePath = process.env.WC_CHROME_PATH ||
  (process.platform === 'win32' && fs.existsSync(windowsChrome) ? windowsChrome : undefined);
const out = process.env.WC_OUTPUT_DIR
  ? path.resolve(process.env.WC_OUTPUT_DIR)
  : path.join(root, 'output/social/trial-reels');
const publicRoot = path.join(root, 'frontend/public');
const photoRoot = path.join(root, 'video/public/trial-photos');
const viewport = { width: 1080, height: 1920 };
const origin = 'http://weddingcraft-render.local';
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const photos = {
  linen: '/trial-photos/linen.webp',
  cherry: '/trial-photos/cherry.webp',
  garden: '/trial-photos/garden.webp',
};

const templates = {
  tenderness: {
    label: 'Нежность', open: '.wc-slide', overlay: '.wc-slide', color: '#6e5141', backdrop: photos.linen,
    scrollAfter: { selector: '.cover__name--b', progress: 0.5 },
  },
  photobooth: {
    label: 'Фотобудка', open: '#introBtn', overlay: '.intro-on #intro', color: '#4f302a', backdrop: photos.cherry,
  },
  'garden-evening': {
    label: 'Вечер в саду', open: '#envelope', overlay: '#envelope', color: '#5d4c30', backdrop: photos.garden,
    scrollAfter: { selector: '.hero__names', progress: 0.75 },
  },
};

const reels = {
  '01-guests-eye': {
    theme: 'linen',
    cover: '/trial-photos/couple-linen.webp',
    headline: ['Свадебное приглашение', 'открывается в телефоне', 'как письмо'],
    scenes: ['tenderness'],
  },
  '02-envelope-or-photobooth': {
    theme: 'cherry',
    cover: '/trial-photos/couple-cherry.webp',
    headline: ['Конверт', 'или', 'фотобудка?'],
    scenes: ['tenderness', 'photobooth'],
  },
  '03-inside-invitation': {
    theme: 'garden',
    cover: '/trial-photos/couple-garden.webp',
    headline: ['Что внутри', 'свадебного сайта?'],
    scenes: ['garden-evening'],
  },
  '04-photobooth': {
    theme: 'cherry',
    cover: '/trial-photos/couple-cherry.webp',
    headline: ['Свадебное', 'приглашение в стиле', 'фотобудки'],
    scenes: ['photobooth'],
  },
  '05-garden-guest-details': {
    theme: 'garden',
    cover: '/trial-photos/couple-garden.webp',
    headline: ['Во сколько свадьба?', 'Программа и дресс-код', 'в одном приглашении'],
    scenes: ['garden-evening'],
  },
};

const types = {
  '.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.woff2':'font/woff2',
  '.jpg':'image/jpeg', '.webp':'image/webp', '.png':'image/png', '.svg':'image/svg+xml',
  '.mp4':'video/mp4', '.mp3':'audio/mpeg', '.json':'application/json',
};

async function serveAsset(route, reel) {
  const request = route.request();
  const url = new URL(request.url());
  if (url.origin !== origin) return route.abort();
  if (url.pathname === '/reel') {
    return route.fulfill({ contentType: 'text/html; charset=utf-8', body: stage(reel) });
  }
  const fonts = path.join(root, 'video/public/fonts');
  const isFont = url.pathname.startsWith('/fonts/');
  const isPhoto = url.pathname.startsWith('/trial-photos/');
  const base = isFont ? fonts : isPhoto ? photoRoot : publicRoot;
  const relative = isFont || isPhoto ? url.pathname.split('/').slice(2).join('/') : url.pathname.slice(1);
  let file = path.resolve(base, decodeURIComponent(relative));
  if (!file.startsWith(base + path.sep)) {
    return route.fulfill({ status: 404 });
  }
  if (file.endsWith(path.sep) || fs.statSync(file, { throwIfNoEntry: false })?.isDirectory()) {
    file = path.join(file, 'index.html');
  }
  const info = fs.statSync(file, { throwIfNoEntry: false });
  if (!info?.isFile()) {
    return route.fulfill({ status: 404 });
  }
  const contentType = types[path.extname(file)] || 'application/octet-stream';
  const match = /^bytes=(\d+)-(\d*)$/.exec(request.headers().range || '');
  if (!match) return route.fulfill({ contentType, path: file });
  const start = Number(match[1]);
  const end = match[2] ? Math.min(Number(match[2]), info.size - 1) : info.size - 1;
  if (start > end) return route.fulfill({ status: 416, headers: { 'Content-Range': `bytes */${info.size}` } });
  return route.fulfill({
    status: 206, contentType, body: fs.readFileSync(file).subarray(start, end + 1),
    headers: { 'Content-Range': `bytes ${start}-${end}/${info.size}`, 'Accept-Ranges': 'bytes' },
  });
}

function stage(reel) {
  const escape = (text) => text.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
  return `<!doctype html><html lang="ru"><meta charset="utf-8">
  <style>
    @font-face{font-family:Playfair;src:url('/fonts/playfair-display-cyrillic-wght-normal.woff2');font-weight:100 900;unicode-range:U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116}
    @font-face{font-family:Playfair;src:url('/fonts/playfair-display-latin-wght-normal.woff2');font-weight:100 900}
    @font-face{font-family:Raleway;src:url('/fonts/raleway-cyrillic-wght-normal.woff2');font-weight:100 900;unicode-range:U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116}
    @font-face{font-family:Raleway;src:url('/fonts/raleway-latin-wght-normal.woff2');font-weight:100 900}
    *{box-sizing:border-box} html,body{margin:0;width:1080px;height:1920px;overflow:hidden}
    body{color:#fff7e7;background:#241a16;font-family:"Segoe UI",sans-serif}
    .intro,.decks{position:absolute;inset:0;transition:opacity .36s ease}
    .intro{isolation:isolate;overflow:hidden}
    .cover-photo,.cover-shade{position:absolute;inset:0;width:100%;height:100%}
    .cover-photo{object-fit:cover;transform:scale(1.012)}
    .active .cover-photo{animation:cover-push 2s ease-out both}
    @keyframes cover-push{from{transform:scale(1.012)}to{transform:scale(1.045)}}
    .intro-copy{position:absolute;left:50%;top:50%;width:840px;transform:translate(-50%,-50%);text-align:center;
      color:#fff9ef;text-shadow:0 2px 6px #100a07b8,0 5px 25px #100a078f}
    h1{margin:0}
    h1 span{display:block}
    .cover-shade{background:radial-gradient(ellipse at center,#1d18176e 3%,#22161042 37%,transparent 73%)}
    .linen .cover-photo{object-position:center 53%}
    .linen .intro-copy{width:900px}
    .linen h1{font:650 76px/1.03 Playfair,Georgia,serif;letter-spacing:-.038em}
    .linen h1 span+span{font:400 57px/1.09 Georgia,serif;letter-spacing:-.035em;margin-top:11px}
    .linen h1 span:last-child{font-style:italic;font-size:67px;margin-top:0}
    .cherry .cover-photo{object-position:49% 58%}
    .cherry .cover-shade{background:radial-gradient(ellipse at center,#200e16a6 0%,#2b111c52 41%,transparent 73%)}
    .cherry h1{font:900 106px/.9 Raleway,Arial,sans-serif;text-transform:uppercase;letter-spacing:-.052em}
    .cherry h1 span:nth-child(2){font:750 28px/1.3 Raleway,Arial,sans-serif;letter-spacing:.16em;margin:19px auto 22px}
    .garden .cover-photo{object-position:54% center}
    .garden .cover-shade{background:radial-gradient(ellipse at center,#08101684 0%,#121a224f 37%,transparent 72%)}
    .garden h1{font:italic 400 112px/.98 Georgia,serif;letter-spacing:-.042em}
    .garden h1 span+span{font:400 65px/1.12 Georgia,serif;letter-spacing:-.025em;margin-top:19px}
    .decks{opacity:0}
    .show .intro{opacity:0}
    .show .decks{opacity:1}
    .deck{position:absolute;inset:0;display:none;overflow:hidden;background:var(--tone)}
    .deck.current{display:block}
    .deck::before{content:'';position:absolute;inset:0;background:
      linear-gradient(180deg,#100b09b5 0%,#1c130e40 20%,#2c1d152b 53%,#23160f99 100%),
      var(--backdrop) center/cover no-repeat}
    .deck.current::before{animation:move-backdrop 20s linear both}
    @keyframes move-backdrop{from{transform:scale(1.015)}to{transform:scale(1.055)}}
    .deck h2{position:absolute;top:163px;left:105px;width:810px;margin:0;text-align:center;font:500 39px/1.1 Playfair,Georgia,serif;letter-spacing:.03em;text-shadow:0 2px 8px #170e08}
    .phone{position:absolute;left:173px;top:234px;width:674px;height:1330px;padding:8px;
      border:3px solid #b8a693;border-radius:88px;background:linear-gradient(140deg,#685c4f,#211d1e 24%,#140f10 78%,#8a7763);
      box-shadow:0 27px 77px #110909b0,0 0 0 1px #fff3da55}
    .screen{position:relative;height:100%;border-radius:76px;overflow:hidden;background:#ece0d1;isolation:isolate}
    iframe{width:466px;height:930px;border:0;transform-origin:top left;transform:scale(1.405);display:block}
    .deck p{position:absolute;top:1585px;left:105px;width:810px;text-align:center;margin:0;font-size:23px;letter-spacing:.22em;text-transform:uppercase;color:#fff4df}
  </style>
  <body class="${reel.theme}"><div class="intro">
  <img class="cover-photo" src="${reel.cover}" alt=""><div class="cover-shade"></div>
  <div class="intro-copy"><h1>${reel.headline.map((line) => `<span>${escape(line)}</span>`).join('')}</h1></div>
  </div>
  <div class="decks">${reel.scenes.map((id) => `<section class="deck" id="${id}" style="--tone:${templates[id].color};--backdrop:url('${templates[id].backdrop}')">
     <h2>«${templates[id].label}»</h2><div class="phone"><div class="screen"><iframe src="/invite/${id}/index.html"></iframe></div></div><p>weddingcraft.ru</p>
   </section>`).join('')}</div>
  </body></html>`;
}

async function scrollToEnd(frame) {
  return frame.evaluate(() => new Promise((resolve) => {
    const doc = document.scrollingElement;
    const max = () => doc.scrollHeight - window.innerHeight;
    const ms = Math.max(13000, max() / window.innerHeight * 2800);
    const from = performance.now();
    function advance(now) {
      const progress = Math.min(1, (now - from) / ms);
      const eased = progress - Math.sin(2 * Math.PI * progress) * 0.2 / (2 * Math.PI);
      window.scrollTo({ top: max() * eased, behavior: 'instant' });
      if (progress < 1) requestAnimationFrame(advance);
      else resolve({ top: doc.scrollTop, end: max() });
    }
    requestAnimationFrame(advance);
  }));
}

async function waitForInvitation(frame, { overlay, scrollAfter }) {
  await frame.waitForFunction((selector) => {
    const root = document.documentElement;
    return root.classList.contains('hero-go') && !document.querySelector(selector);
  }, overlay, { timeout: 20_000 });

  if (scrollAfter) {
    await frame.waitForFunction(({ selector, progress }) => {
      const name = document.querySelector(selector);
      return name && name.getAnimations().every((animation) =>
        animation.playState === 'finished' ||
        (animation.effect?.getComputedTiming().progress ?? 0) >= progress,
      );
    }, scrollAfter, { timeout: 20_000 });
    return;
  }

  await frame.evaluate(async () => {
    await document.fonts.ready;
    const hero = document.getElementById('hero');
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const animations = hero.getAnimations({ subtree: true })
      .filter((animation) => Number.isFinite(animation.effect?.getComputedTiming().endTime));
    await Promise.allSettled(animations.map((animation) => animation.finished));
  });
}

async function capture(browser, slug, reel) {
  const context = await browser.newContext({ viewport, locale: 'ru-RU' });
  const page = await context.newPage();
  const frames = [];
  const invitations = new Map();
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'wc-reel-'));
  try {
    await context.route('**/*', (route) => serveAsset(route, reel));
    await page.goto(`${origin}/reel`);
    await page.evaluate(async (backgrounds) => {
      await document.fonts.ready;
      await Promise.all(backgrounds.map((src) => {
        const image = new Image();
        image.src = src;
        return image.decode();
      }));
    }, [reel.cover, ...reel.scenes.map((id) => templates[id].backdrop)]);
    for (const id of reel.scenes) {
      // Give the iframe its real layout while the phone stage is still hidden.
      await page.locator(`#${id}`).evaluate((deck) => deck.classList.add('current'));
      const iframe = await page.locator(`#${id} iframe`).elementHandle();
      const frame = await iframe.contentFrame();
      await frame.waitForLoadState('load');
      await frame.evaluate(async () => {
        await document.fonts.ready;
        const images = [...document.images].filter((image) => image.getAttribute('src'));
        const backgroundUrls = new Set([document.body, ...document.body.querySelectorAll('*')]
          .flatMap((element) => [...getComputedStyle(element).backgroundImage.matchAll(/url\("([^"]+)"\)/g)]
            .map((match) => match[1]))
          .filter((src) => new URL(src, location.href).origin === location.origin));
        await Promise.all([...new Set([...images.map((image) => image.currentSrc || image.src), ...backgroundUrls])].map((src) => {
          const image = new Image();
          image.src = src;
          return image;
        }).map(async (image) => {

          try {
            await image.decode();
          } catch {
            throw new Error(`Не загрузилось изображение ${image.currentSrc || image.src}`);
          }
        }));
      });
      invitations.set(id, frame);
      await page.locator(`#${id}`).evaluate((deck) => deck.classList.remove('current'));
    }
    await page.screenshot({path: path.join(out, `${slug}-cover.jpg`), quality: 92});
    const cdp = await context.newCDPSession(page);
    const captureStart = Date.now() / 1000;
    cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
      const file = path.join(work, `frame-${frames.length}.jpg`);
      fs.writeFileSync(file, Buffer.from(data, 'base64'));
      frames.push({ file, time: metadata.timestamp || Date.now() / 1000 });
      void cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 93, maxWidth: 1080, maxHeight: 1920 });
    await page.evaluate(() => document.body.classList.add('active'));
    await wait(1650);
    for (const id of reel.scenes) {
      await page.evaluate((name) => {
        document.body.classList.add('show');
        document.querySelector('.current')?.classList.remove('current');
        document.getElementById(name).classList.add('current');
      }, id);
      const frame = invitations.get(id);
      const template = templates[id];
      await wait(620);
      await frame.locator(template.open).click({ force: true, timeout: 8000 });
      await waitForInvitation(frame, template);
      if (!template.scrollAfter) await wait(650);
      const bottom = await scrollToEnd(frame);
      if (bottom.end < 1300 || Math.abs(bottom.top - bottom.end) > 3) {
        throw new Error(`${id}: прокрутка дошла до ${bottom.top} из ${bottom.end}`);
      }
      await wait(900);
      console.log(`${slug}: ${id} прокручен до конца (${bottom.end}px)`);
    }
    await cdp.send('Page.stopScreencast');
    const endTime = Date.now() / 1000;
    const duration = endTime - captureStart;
    if (frames.length < duration * 8) throw new Error(`Мало кадров для ${slug}: ${frames.length}`);
    const quoted = (file) => file.replace(/\\/g, '/').replace(/'/g, "'\\''");
    const lines = frames.map(({ file, time }, index) => {
      const from = index === 0 ? captureStart : time;
      const end = frames[index + 1]?.time ?? endTime;
      return `file '${quoted(file)}'\nduration ${Math.max(.001, end - from).toFixed(4)}`;
    });
    lines.push(`file '${quoted(frames.at(-1).file)}'`);
    const concat = path.join(work, 'frames.txt');
    fs.writeFileSync(concat, lines.join('\n') + '\n');
    const staged = path.join(work, 'render.mp4');
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', concat,
      '-vf', 'fps=30,scale=in_range=pc:out_range=tv,format=yuv420p',
      '-an', '-c:v', 'libx264', '-preset', 'fast', '-crf', '19', '-color_range', 'tv',
      '-movflags', '+faststart', staged], { stdio: 'inherit' });
    fs.copyFileSync(staged, path.join(out, `${slug}.mp4`));
    console.log(`${slug}: ${frames.length} кадров, ${duration.toFixed(1)} сек.`);
  } finally {
    await context.close();
    for (const file of fs.readdirSync(work)) fs.unlinkSync(path.join(work, file));
    fs.rmdirSync(work);
  }
}

async function main() {
  const planPath = process.env.WC_REEL_PLAN;
  const selected = process.argv.slice(2);
  const jobs = planPath ? [readPlan(planPath)]
    : selected.length ? selected.map((slug) => [slug, reels[slug]]) : Object.entries(reels);
  if (jobs.some(([, reel]) => !reel)) throw new Error('Неизвестный ролик');
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ executablePath });
  try {
    for (const [slug, reel] of jobs) await capture(browser, slug, reel);
  } finally {
    await browser.close();
  }
}

function readPlan(planPath) {
  const { id, theme, headline, scenes } = JSON.parse(fs.readFileSync(planPath, 'utf8'));
  const covers = { linen: 'couple-linen', cherry: 'couple-cherry', garden: 'couple-garden' };
  if (typeof id !== 'string' || !/^[a-z0-9-]{1,70}$/.test(id) || !Object.hasOwn(covers, theme)
      || !Array.isArray(headline) || headline.length < 2 || headline.length > 3
      || headline.some((line) => typeof line !== 'string' || line.length < 2 || line.length > 42)
      || !Array.isArray(scenes) || scenes.length !== 1 || !Object.hasOwn(templates, scenes[0])) {
    throw new Error('Некорректный план облачного ролика.');
  }
  return [id, { theme, cover: `/trial-photos/${covers[theme]}.webp`, headline, scenes }];
}

main().catch((error) => { console.error(error); process.exitCode = 1; });

