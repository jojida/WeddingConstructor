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

/* Шрифты миниатюры — те же файлы, что у шаблона: Montserrat (имена, дата),
   Open Sans (день недели), Great Vibes («&»). */
const G = '/invite/assets/fonts/google/';
const CYR = 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116';
const LAT = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
const face = (family: string, weight: string, url: string, range: string) =>
  `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};font-display:swap;src:url('${url}') format('woff2');unicode-range:${range}}`;
const CARD_FONTS = [
  face('Montserrat', '100 900', `${G}a187b077090fe8ae3fd2.woff2`, CYR),
  face('Montserrat', '100 900', `${G}06b16db7a969135d48d3.woff2`, LAT),
  face('Open Sans', '300 800', `${G}2809606237a64bd9c146.woff2`, CYR),
  face('Open Sans', '300 800', `${G}d8e4fe0452aa2076429a.woff2`, LAT),
  face('Great Vibes', '400', `${G}c59dc73d29daf142ef24.woff2`, LAT),
].join('');

const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const WEEKDAYS = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
const HEAD = "'Montserrat', 'Segoe UI', system-ui, sans-serif";

/* ─────────────────────────────────────────────────────────
   «Создание семьи» (04.12.2026) — видео-заставка владельца: пара в
   повседневной одежде в зелёном вихре превращается в жениха и невесту
   (assets/intro-*.mp4), дальше — небесно-мятный сайт с белыми «игровыми»
   окнами. Гость и редактор → iframe реального дизайна; у гостя ролик
   играет с первого кадра и растворяется в обложке — её фото по умолчанию
   и есть последний кадр (только на платных — intro=0 у бесплатного); в
   редакторе (editing=1) сразу обложка, ролик — по кнопке на ней. Данные:
   URL-параметры + postMessage('wc:data') без перезагрузки iframe.
   Превью-карточка → обложка без iframe (её же печатает «Открытка с QR»).
───────────────────────────────────────────────────────── */
export default function FamilyTemplate({ data, apiBase, fullPage, slug, editing }: Props) {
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
    return `/invite/family/index.html?${p.toString()}`;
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
          style={{ width: '100%', height: '100%', border: 'none', display: 'block', background: '#86b3d2' }}
          title="Превью «Создание семьи»"
          allow="autoplay"
        />
      );
    }
    return (
      <div className="wc-guest-page" style={{ width: '100%', minHeight: '100vh', background: '#93bfd7' }}>
        <iframe
          ref={iframeRef}
          src={initialSrc}
          className="wc-guest-frame" style={{ width: '100%', height: '100vh', border: 'none', display: 'block' }}
          title="Создание семьи — свадебное приглашение"
          allow="autoplay"
        />
      </div>
    );
  }

  /* ── Карточка-превью: обложка как на странице при ширине 480 (styles.css,
     раздел 1): фото на весь экран и белая карточка в нижней части (над
     полосой у края — там QR-код открытки) — значок с кольцами, надпись,
     имена, дата. Единица — от ширины и высоты: в
     телефоне масштаб страницы, в низкой открытке A6 карточка чуть мельче. */
  const u = (n: number) => `calc(${n} * var(--e))`;
  const custom = data.customData || {};
  const groom = data.groomName || 'Кирилл';
  const bride = data.brideName || 'Полина';
  // Как fitNames в script.js: строка (невеста или «& жених») не шире карточки
  // (390 при ширине 480); буква Montserrat 800 ≈ 0,66 кегля, «&» с отступом ≈ 1,15
  const nfs = Math.min(34, 390 / Math.max(bride.length * 0.66, groom.length * 0.66 + 1.15, 1));
  const [y, m, d] = (data.weddingDate || '').split('-').map(Number);
  // без времени страница пишет 15:00 (STATE в script.js) — так же
  const time = /^\d{1,2}:\d{2}/.test(data.weddingTime || '') ? data.weddingTime!.slice(0, 5).padStart(5, '0') : '15:00';
  const wd = y && m && d ? WEEKDAYS[new Date(y, m - 1, d).getDay()] : '';
  const label = typeof custom.heroTitle === 'string' ? custom.heroTitle.trim() : 'Приглашение на свадьбу';
  const A = '/invite/family/assets/';
  const photo = !data.coverPhoto ? `${A}cover.webp`
    : data.coverPhoto.startsWith('/uploads') ? `${apiBase}${data.coverPhoto}` : data.coverPhoto;
  const nowrap: CSSProperties = { whiteSpace: 'nowrap' };

  return (
    <div style={{
      position: 'relative', width: '100%', height: '100%', overflow: 'hidden',
      background: '#86b3d2',
      containerType: 'size', ['--e' as string]: 'min(100cqw / 480, 100cqh / 700)',
    } as CSSProperties}>
      <style>{CARD_FONTS}</style>
      <img src={photo} alt="" style={{
        position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block',
        objectFit: 'cover', objectPosition: '52% 50%',
      }} />
      <div style={{
        position: 'absolute', left: 0, right: 0, bottom: `max(${u(140)}, 16cqh)`, padding: `0 ${u(14)}`,
        display: 'flex', justifyContent: 'center',
      }}>
        <div style={{
          position: 'relative', width: '100%', maxWidth: u(430), padding: `${u(36)} ${u(20)} ${u(20)}`,
          textAlign: 'center', color: '#1d3b5c',
          background: 'rgba(255,255,255,.84)', WebkitBackdropFilter: 'blur(14px) saturate(1.3)', backdropFilter: 'blur(14px) saturate(1.3)',
          border: `${u(1.5)} solid rgba(255,255,255,.96)`, borderRadius: u(28),
          boxShadow: `0 ${u(22)} ${u(46)} ${u(-18)} rgba(16,48,88,.6)`,
        }}>
          <span style={{
            position: 'absolute', left: '50%', top: 0, width: u(58), height: u(58), transform: 'translate(-50%, -50%)',
            display: 'grid', placeItems: 'center', borderRadius: '50%', background: '#fff',
            boxShadow: `0 ${u(8)} ${u(18)} ${u(-6)} rgba(16,48,88,.45), 0 0 0 ${u(4)} rgba(143,226,125,.6)`,
          }}>
            <img src={`${A}ic-rings.svg`} alt="" style={{ width: u(38), height: u(38) }} />
          </span>
          {label ? (
            <p style={{
              margin: `0 0 ${u(6)}`, fontFamily: HEAD, fontWeight: 700, fontSize: u(12), lineHeight: 1.3,
              letterSpacing: '.16em', textTransform: 'uppercase', color: '#1f7a37',
            }}>{label}</p>
          ) : null}
          <p style={{ margin: 0, fontFamily: HEAD, fontWeight: 800, fontSize: u(nfs), lineHeight: 1.1, letterSpacing: '-.015em' }}>
            <span style={nowrap}>{bride}</span>{' '}
            <span style={nowrap}>
              <span style={{
                fontFamily: "'Great Vibes', cursive", fontWeight: 400, fontSize: '1.32em', lineHeight: 0.7,
                color: '#2f9e48', margin: '0 .28em 0 .04em', position: 'relative', top: '.08em',
              }}>&amp;</span>{groom}
            </span>
          </p>
          {y && m && d ? (
            <p style={{ margin: `${u(12)} 0 0`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: u(3) }}>
              <span style={{ fontFamily: HEAD, fontWeight: 800, fontSize: u(19), lineHeight: 1.2, letterSpacing: '.01em' }}>
                {d} {MONTHS[m - 1]} {y}
              </span>
              <span style={{ fontFamily: "'Open Sans', 'Segoe UI', sans-serif", fontWeight: 600, fontSize: u(14), lineHeight: 1.3, color: '#3a5674' }}>
                {wd}, {time}
              </span>
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
