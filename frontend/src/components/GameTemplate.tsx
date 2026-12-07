'use client';
import { CSSProperties, useEffect, useMemo, useRef } from 'react';
import { InviteData } from './TemplatePreview';
import { introParams } from '@/lib/intro-choice';

interface Props {
  data: InviteData;
  apiBase: string;
  fullPage?: boolean;
  slug?: string;
  editing?: boolean;
}

/* Шрифты миниатюры — те же локальные файлы, что у шаблона: Sweet Mavka Script
   (имена неоном), PT Serif (подпись), Open Sans (цифры на бусинах). */
const F = '/invite/assets/fonts/';
const G = '/invite/assets/fonts/google/';
const CYR = 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116';
const LAT = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
const face = (family: string, weight: string, url: string, range: string) =>
  `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};font-display:swap;src:url('${url}') format('woff2');unicode-range:${range}}`;
const CARD_FONTS = [
  `@font-face{font-family:'Sweet Mavka Script';font-style:normal;font-weight:400;font-display:swap;src:url('${F}sweet-mavka-script.woff2') format('woff2')}`,
  face('PT Serif', '400', `${F}pt-serif-cyrillic.woff2`, CYR),
  face('PT Serif', '400', `${F}pt-serif-latin.woff2`, LAT),
  face('Open Sans', '300 800', `${G}2809606237a64bd9c146.woff2`, CYR),
  face('Open Sans', '300 800', `${G}d8e4fe0452aa2076429a.woff2`, LAT),
].join('');

const pad = (n: number) => (n < 10 ? '0' : '') + n;

/* ─────────────────────────────────────────────────────────
   «Новый уровень» (Canva-макет «Екатерина», 1.12.2026) — свадьба в стиле
   компьютерной игры: неоновые имена под наклоном, дата бусинами, кристаллы-
   и пара персонажами (главное фото). Гость и редактор → iframe
   реального дизайна; у гостя заставка — объёмный кристалл вращается и летит
   на место кристалла обложки (game/crystal.js), имена «зажигаются», бусины
   нанизываются, пара поднимается снизу (только на платных — intro=0 у
   бесплатного); в редакторе (editing=1) сразу финал, заставка — по кнопке
   на обложке. Данные: URL-параметры + postMessage('wc:data')
   без перезагрузки iframe. Превью-карточка → обложка из слоёв страницы
   (без iframe — её же печатает «Открытка с QR»).
───────────────────────────────────────────────────────── */
export default function GameTemplate({ data, apiBase, fullPage, slug, editing }: Props) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const dataRef = useRef(data);
  useEffect(() => { dataRef.current = data; }, [data]);

  const live = !!(fullPage || editing);

  const initialSrc = useMemo(() => {
    const p = new URLSearchParams();
    p.set('apiBase', apiBase || '');
    if (slug) p.set('slug', slug);
    if (editing) p.set('editing', '1');
    introParams(p, data);   // заставка: своя, общий конверт или никакой (бесплатный)
    if (data.groomName) p.set('groom', data.groomName);
    if (data.brideName) p.set('bride', data.brideName);
    if (data.weddingDate) p.set('date', data.weddingDate);
    if (data.weddingTime) p.set('time', data.weddingTime);
    return `/invite/game/index.html?${p.toString()}`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const postData = () => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    const d = dataRef.current;
    win.postMessage(
      {
        type: 'wc:data',
        payload: {
          enabledSections: dataRef.current.enabledSections || {},
          ...(d.customData || {}),
          apiBase,
          slug: slug || '',
          groomName: d.groomName,
          brideName: d.brideName,
          weddingDate: d.weddingDate,
          weddingTime: d.weddingTime,
          inviteText: d.inviteText,
          coverPhoto: d.coverPhoto,
          venue: d.venue,
          venueAddress: d.venueAddress,
          mapLink: d.mapLink,
          story: d.story,
          schedule: d.schedule,
          dressCodeColors: d.dressCodeColors,
          dressCodePhoto: d.dressCodePhoto,
          musicUrl: d.musicUrl,
        },
      },
      window.location.origin
    );
  };

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== iframeRef.current?.contentWindow) return;
      if (e.data && e.data.type === 'wc:ready') postData();
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiBase, slug]);

  useEffect(() => {
    postData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, apiBase, slug]);

  if (live) {
    if (editing) {
      return (
        <iframe
          ref={iframeRef}
          src={initialSrc}
          style={{ width: '100%', height: '100%', border: 'none', display: 'block', background: '#94b9ff' }}
          title="Превью «Новый уровень»"
          allow="autoplay"
        />
      );
    }
    return (
      <div style={{ width: '100%', minHeight: '100vh', background: '#94b9ff' }}>
        <iframe
          ref={iframeRef}
          src={initialSrc}
          style={{ width: '100%', height: '100vh', border: 'none', display: 'block' }}
          title="Новый уровень — свадебное приглашение"
          allow="autoplay"
        />
      </div>
    );
  }

  /* ── Карточка-превью: обложка из тех же слоёв, что на странице (координаты
     макета 1366px): небо, неоновые имена под наклоном, дата бусинами, кристаллы
     и пара. Единица — с запасом «на вылет»: обложка (2346) всегда заполняет
     карточку целиком, без полей — в высоком телефоне до самого низа, в открытке
     низ пары обрезается. */
  const A = '/invite/game/assets/';
  const u = (n: number) => `calc(${n} * var(--e))`;
  const abs = (x: number, y: number, extra: CSSProperties = {}): CSSProperties => ({ position: 'absolute', left: u(x), top: u(y), margin: 0, ...extra });
  const custom = data.customData || {};
  const groom = data.groomName || 'Максим';
  const bride = data.brideName || 'Алиса';
  // Как fitNames в script.js: строка не шире ~1040 (вторая — сдвиг 1,3 + «&» 0,67 + пробел 0,3,
  // у обеих хвост росчерка 0,32), буква Sweet Mavka ≈ 0,55 кегля
  const nfs = Math.min(140, 1040 / Math.max(bride.length * 0.55 + 0.32, groom.length * 0.55 + 2.6, 1));
  const [y, m, d] = (data.weddingDate || '').split('-').map(Number);
  const label = typeof custom.heroTitle === 'string' ? custom.heroTitle.trim() : 'Приглашаем на свадьбу';
  const photo = !data.coverPhoto ? `${A}couple-wedding.webp`
    : data.coverPhoto.startsWith('/uploads') ? `${apiBase}${data.coverPhoto}` : data.coverPhoto;
  const neon: CSSProperties = {
    display: 'block', whiteSpace: 'nowrap',
    fontFamily: "'Sweet Mavka Script', 'Great Vibes', cursive", color: '#eef7ff',
    WebkitTextStroke: `${u(1.6)} rgba(126,182,255,.85)`, paintOrder: 'stroke fill',
    textShadow: `0 0 ${u(6)} rgba(255,255,255,.9), 0 0 ${u(18)} rgba(84,160,255,.95), 0 0 ${u(42)} rgba(47,126,255,.7), 0 0 ${u(80)} rgba(47,126,255,.45)`,
  };
  // Росчерк под именем — как ::after у .cover__name в styles.css шаблона
  const swoosh: CSSProperties = {
    position: 'absolute', left: '-.06em', right: '-.32em', top: '1.12em', height: '.16em',
    background: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 24' preserveAspectRatio='none'%3E%3Cpath fill='%23fff' d='M4 15C120 11 260 7 396 3C262 12 124 19 8 22C4 21 3 18 4 15Z'/%3E%3C/svg%3E") center / 100% 100% no-repeat`,
    filter: 'drop-shadow(0 0 .03em rgba(255,255,255,.9)) drop-shadow(0 0 .1em rgba(84,160,255,.95)) drop-shadow(0 0 .26em rgba(47,126,255,.6))',
  };
  const bead = (ch: string, k: number) => (
    <i key={k} style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center', fontStyle: 'normal',
      width: ch === '.' ? u(42) : u(86), height: ch === '.' ? u(46) : u(92), borderRadius: '46%',
      background: 'radial-gradient(circle at 36% 30%, #fff 0 30%, #eef0f3 55%, #c7cbd3 85%, #a9aeb8 100%)',
      boxShadow: `inset ${u(-5)} ${u(-7)} ${u(12)} rgba(60,70,90,.22), 0 ${u(5)} ${u(10)} rgba(40,70,140,.22)`,
      fontFamily: "'Open Sans', Arial, sans-serif", fontWeight: 800, fontSize: ch === '.' ? 0 : u(56), lineHeight: 1, color: '#121212',
    }}>{ch}</i>
  );
  const row = (s: string) => <span style={{ display: 'flex', gap: u(4) }}>{s.split('').map(bead)}</span>;

  return (
    <div style={{
      position: 'relative', width: '100%', height: '100%', overflow: 'hidden',
      background: 'linear-gradient(180deg, #94b9ff 0%, #ccfed8 100%)',
      containerType: 'size', ['--e' as string]: 'max(100cqw / 1366, 100cqh / 2346)',
    } as CSSProperties}>
      <style>{CARD_FONTS}</style>
      <div style={{ position: 'absolute', left: '50%', top: 0, width: u(1366), height: u(2346), transform: 'translateX(-50%)' }}>
        {label ? (
          <p style={abs(0, 78, { width: u(1366), textAlign: 'center', fontFamily: "'PT Serif', Georgia, serif", fontSize: u(48), lineHeight: u(60), color: '#fff' })}>{label}</p>
        ) : null}
        <div style={abs(70, 280, {
          width: u(1150), fontSize: u(nfs), lineHeight: u(nfs * 1.3), transform: 'rotate(-7deg)',
          display: 'grid', justifyContent: 'center', justifyItems: 'start',
        })}>
          <span style={{ display: 'flex', alignItems: 'baseline' }}><span style={{ ...neon, position: 'relative' }}>{bride}<span style={swoosh} /></span></span>
          <span style={{ display: 'flex', alignItems: 'baseline', paddingLeft: '1.3em', marginTop: '.06em' }}>
            <span style={{ ...neon, marginRight: '.3em' }}>&amp;</span><span style={{ ...neon, position: 'relative' }}>{groom}<span style={swoosh} /></span>
          </span>
        </div>
        {y && m && d ? (
          <div style={abs(946, 760, { transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: u(14) })}>
            {row(`${pad(d)}.${pad(m)}`)}
            {row(String(y))}
          </div>
        ) : null}
        <img src={`${A}plumbob.webp`} alt="" style={abs(469, 896, { width: u(145), height: 'auto' })} />
        <img src={`${A}plumbob.webp`} alt="" style={abs(677, 982, { width: u(145), height: 'auto' })} />
        <img src={photo} alt="" style={abs(222, 1240, {
          width: u(909), height: u(1106), objectFit: 'contain', objectPosition: '50% 100%',
          WebkitMaskImage: 'linear-gradient(180deg, #000 86%, transparent 100%)', maskImage: 'linear-gradient(180deg, #000 86%, transparent 100%)',
        })} />
      </div>
    </div>
  );
}
