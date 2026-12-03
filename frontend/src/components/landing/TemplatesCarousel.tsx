'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import TemplateShowcase from '@/components/TemplateShowcase';
import type { InviteData } from '@/components/TemplatePreview';
import { reachGoal, GOAL } from '@/lib/metrika';
import styles from './TemplatesCarousel.module.css';

export type CarouselTemplate = { id: string; name: string; data: InviteData };

const slidesOf = (track: HTMLElement | null) => Array.from(track?.children ?? []) as HTMLElement[];

/* Шаблоны на главной — лента по одной карточке (03.12.26, владелец: «спрячь все
   шаблоны, оставь только 1 видимую и возможность мотать вправо штук 5 и кнопка
   все шаблоны»). Видна одна карточка; дальше — свайпом и тачпадом (нативная
   прокрутка с прилипанием, по карточке за жест), мышью — перетаскиванием,
   стрелками и точками. Весь список — в каталоге, кнопка «Все шаблоны» на главной.

   Нажатие на карточку — просмотр шаблона (демо) в новой вкладке, как
   «Посмотреть» в каталоге; оттуда «Выбрать этот шаблон» ведёт в редактор. */
export default function TemplatesCarousel({ items, apiBase }: { items: CarouselTemplate[]; apiBase: string }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);
  const [near, setNear] = useState(false);
  const drag = useRef<{ x: number; left: number; from: number; moved: boolean } | null>(null);
  const dragged = useRef(false);
  const last = items.length - 1;

  // Миниатюры соседних карточек монтируем все сразу, как только лента подошла
  // к экрану (тот же запас 600px, что у LazyMount). Свой LazyMount у них не
  // сработает: карточку прячет прокрутка ленты, и наблюдатель считает её
  // невидимой — шаблон проявлялся бы уже после свайпа, на глазах.
  useEffect(() => {
    const el = trackRef.current;
    if (!el || near) return;
    if (typeof IntersectionObserver === 'undefined') { setNear(true); return; }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setNear(true); io.disconnect(); }
    }, { rootMargin: '600px' });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);

  // Сменилась ширина (поворот телефона, окно) — остаёмся на той же карточке
  useEffect(() => {
    const el = trackRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let width = el.clientWidth;
    const ro = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      const s = slidesOf(el)[indexRef.current];
      if (s) el.scrollLeft = s.offsetLeft;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Текущая карточка — та, чей левый край ближе всего к прокрутке ленты
  const onScroll = () => {
    const el = trackRef.current;
    if (!el) return;
    let best = 0;
    slidesOf(el).forEach((s, i, all) => {
      if (Math.abs(s.offsetLeft - el.scrollLeft) < Math.abs(all[best].offsetLeft - el.scrollLeft)) best = i;
    });
    indexRef.current = best;
    setIndex(best);
  };

  const go = (i: number) => {
    const el = trackRef.current;
    const to = slidesOf(el)[Math.max(0, Math.min(last, i))];
    if (!el || !to) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ left: to.offsetLeft, behavior: still ? 'auto' : 'smooth' });
  };

  // Мышь: перетаскивание ленты. Палец и тачпад листают нативной прокруткой.
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragged.current = false;
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    drag.current = { x: e.clientX, left: e.currentTarget.scrollLeft, from: indexRef.current, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current, el = e.currentTarget;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!d.moved) {
      if (Math.abs(dx) < 6) return;
      d.moved = true;
      el.setPointerCapture(e.pointerId);
      el.classList.add(styles.dragging); // без прилипания, пока тянут
    }
    el.scrollLeft = d.left - dx;
  };
  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current, el = e.currentTarget;
    drag.current = null;
    if (!d?.moved) return;
    dragged.current = true; // click после перетаскивания — не нажатие на карточку
    // Отмена (у неё нет координат) — назад на ту карточку, с которой начали
    const dx = e.type === 'pointercancel' ? 0 : e.clientX - d.x;
    // Потянули на восьмую часть карточки — уже следующая, как свайп пальцем
    go(d.from + (Math.abs(dx) > el.clientWidth / 8 ? (dx < 0 ? 1 : -1) : 0));
    // Прилипание возвращаем, когда лента доехала до карточки
    const done = () => { el.classList.remove(styles.dragging); el.removeEventListener('scrollend', done); };
    el.addEventListener('scrollend', done);
    window.setTimeout(done, 700);
  };
  const onClickCapture = (e: React.MouseEvent) => {
    if (!dragged.current) return;
    dragged.current = false;
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div className={styles.carousel} role="region" aria-roledescription="карусель" aria-label="Шаблоны приглашений">
      <div ref={trackRef} className={styles.track} onScroll={onScroll}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag}
        onClickCapture={onClickCapture} onDragStart={(e) => e.preventDefault()}>
        {items.map((tpl, i) => (
          <Link key={tpl.id} href={`/demo/${tpl.id}`} target="_blank" className={styles.slide} draggable={false}
            onClick={() => reachGoal(GOAL.templatePreview, { template: tpl.name, from: 'home' })}>
            {/* Слева открытка для печати, справа телефон — TemplateShowcase.
                Первая карточка грузится своим LazyMount, остальные — по near (см. выше) */}
            <TemplateShowcase key={i > 0 && near ? 'eager' : 'lazy'} initialVisible={i > 0 && near}
              data={tpl.data} apiBase={apiBase} />
            <h3 className={styles.name}>{tpl.name}</h3>
          </Link>
        ))}
      </div>

      <div className={styles.controls}>
        <button type="button" className={styles.arrow} onClick={() => go(index - 1)} disabled={index === 0}
          aria-label="Предыдущий шаблон">
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <div className={styles.dots}>
          {items.map((tpl, i) => (
            <button key={tpl.id} type="button" tabIndex={-1} onClick={() => go(i)}
              className={`${styles.dot} ${i === index ? styles.dotOn : ''}`}
              aria-label={`${tpl.name}, ${i + 1} из ${items.length}`} aria-current={i === index ? 'true' : undefined} />
          ))}
        </div>
        <button type="button" className={styles.arrow} onClick={() => go(index + 1)} disabled={index === last}
          aria-label="Следующий шаблон">
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
        </button>
      </div>
    </div>
  );
}
