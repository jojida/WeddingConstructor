'use client';
import type { ComponentProps } from 'react';
import StudioTemplate from './StudioTemplate';

const base = '/invite/lace-heart/';
const assets = base + 'assets/';

export default function LaceHeartTemplate(props: ComponentProps<typeof StudioTemplate>) {
  const { data, fullPage, editing } = props;
  if (fullPage || editing) {
    return <StudioTemplate {...props} />;
  }

  const groom = data.groomName || 'Евгений';
  const bride = data.brideName || 'Надежда';
  const shape = data.customData?.laceShape;
  const shapeClass = shape === 'square' || shape === 'oval' ? ' lace-' + shape : '';
  const nameStyle = (name: string) => ({ fontSize: Math.min(12, (shape === 'square' ? 108 : 88) / name.length) + 'cqw' });
  const title = typeof data.customData?.heroTitle === 'string' ? data.customData.heroTitle : 'Приглашение на свадьбу';
  const [year, month, day] = (data.weddingDate || '').split('-');
  const artwork = (id: string) => <use href={assets + 'cover.svg#' + id} />;
  return (
    <div className={'lace-cover' + shapeClass} style={{ height: '100%', background: '#630819' }}>
      <link rel="stylesheet" href={base + 'cover.css'} precedence="default" />
      <div className="lace-front" role="img" aria-label={[title, groom, 'и', bride, data.weddingDate].join(' ')}>
        <div className="lace-plaque" />
        {/* eslint-disable @next/next/no-img-element */}
        <img className="lace-rose-a" src={assets + 'rose.webp'} alt="" />
        <img className="lace-rose-b" src={assets + 'rose.webp'} alt="" />
        <img className="lace-petals-a" src={assets + 'petals.webp'} alt="" />
        <img className="lace-petals-b" src={assets + 'petals.webp'} alt="" />
        {/* eslint-enable @next/next/no-img-element */}
        <svg viewBox="0 0 1024 1970" aria-hidden="true">
          {title === 'Приглашение на свадьбу' && artwork('title')}
          {groom === 'Евгений' && artwork('groom')}
          {artwork('and')}
          {bride === 'Надежда' && artwork('bride')}
          {!day && artwork('date')}
        </svg>
        {title !== 'Приглашение на свадьбу' && <span className="lace-caption" style={{ fontSize: Math.min(4.1, 100 / Math.max(1, title.length)) + 'cqw' }}>{title}</span>}
        {groom !== 'Евгений' && <span className="lace-name lace-groom" style={nameStyle(groom)}>{groom}</span>}
        {bride !== 'Надежда' && <span className="lace-name lace-bride" style={nameStyle(bride)}>{bride}</span>}
        {day && <span className="lace-date">{day} | {month} | {year.slice(-2)}</span>}
      </div>
    </div>
  );
}
