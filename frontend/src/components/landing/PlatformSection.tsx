import type { CSSProperties } from 'react';
import Link from 'next/link';
import styles from './PlatformSection.module.css';

/* Раздел «о платформе» на главной, перед шаблонами: весь набор в одном стиле, как в образце
   владельца (типографский набор: листы стоят внахлёст, от дальних к ближним).
   Всё — настоящие материалы сервиса, шаблон «Пудра», Дарья & Вадим, 30 августа 2027:
   открытка и телефон — витрина TemplateShowcase (QR — как в PrintCardTab, ведёт на демо «Пудры»),
   карточки гостей, номер стола, меню и план рассадки — PDF планировщика в теме «Пудра»
   (backend/src/lib/planner/print) → PNG → webp 0,86.
   Рисунки в печати пока есть только у «Пудры», поэтому подпись — «Пример — шаблон «Пудра»».
   Порядок — снизу вверх по слоям; телефон ближе всех. */
const PIECES = [
  { id: 'poster', w: 680, h: 962 },
  { id: 'menu', w: 400, h: 849 },
  { id: 'table', w: 600, h: 424 },
  { id: 'invite', w: 560, h: 788 },
  { id: 'card-2', w: 440, h: 283 },
  { id: 'card-1', w: 440, h: 283 },
  { id: 'phone', w: 480, h: 919 },
] as const;
/* Адреса картинок меняются вместе с ними: сайт отдаёт их с кэшем на час, иначе вернувшийся
   гость видит новую раскладку со старыми картинками. Перерисовали картинки — поднять число. */
const V = 3;

export default function PlatformSection() {
  return (
    <section className={styles.section} aria-labelledby="platform-title">
      <div className={styles.inner}>
        <div className={styles.stage}>
          <div className={styles.head}>
            <h2 id="platform-title" className={styles.title}>
              Вся свадьба <em>в&nbsp;одном стиле</em>
            </h2>
            <p className={styles.lead}>
              Сайт-приглашение, открытка с&nbsp;QR, карточки гостей, номера столов, меню и&nbsp;план рассадки.
            </p>
            <Link href="/demo/powder" target="_blank" className={styles.credit}
              aria-label="Пример — шаблон «Пудра» (откроется в новой вкладке)">
              <span className={styles.creditText}>Пример — шаблон «Пудра»</span>
              <span className={styles.arrow} aria-hidden="true">→</span>
            </Link>
          </div>

          <div className={styles.set} data-animate role="img"
            aria-label="Сайт-приглашение на телефоне, открытка с QR-кодом, план рассадки, меню, номер стола и карточки гостей в одном стиле — шаблон «Пудра»">
            {PIECES.map((p, i) => (
              <img key={p.id} src={`/landing/platform/${p.id}.webp?v=${V}`} width={p.w} height={p.h} alt=""
                loading="lazy" decoding="async" className={`${styles.piece} ${styles[p.id]}`}
                style={{ '--i': i } as CSSProperties} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
