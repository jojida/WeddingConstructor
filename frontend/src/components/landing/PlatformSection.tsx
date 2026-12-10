import type { CSSProperties } from 'react';
import Link from 'next/link';
import styles from './PlatformSection.module.css';

/* Раздел «о платформе» на главной, перед шаблонами. Раскладка — настоящие материалы
   сервиса в одном стиле, шаблон «Пудра», Дарья & Вадим, 30 августа 2027:
   открытка — витрина TemplateShowcase (QR — как в PrintCardTab, ведёт на демо «Пудры»),
   в телефоне витрины — живой сайт «Пудры» на «Программе дня» (обложку уже показывает
   открытка, повторять её не нужно), карточки гостей, номер стола, меню и план
   рассадки — PDF планировщика в теме «Пудра» (backend/src/lib/planner/print) → PNG → webp 0,86.
   Рисунки в печати пока есть только у «Пудры», поэтому подпись — «Пример — шаблон «Пудра»».
   Порядок — снизу вверх по слоям; телефон сверху, на нём держится взгляд.
   Карточка card-1 лежит под открыткой: QR в правом нижнем углу открытки не закрывать. */
const PIECES = [
  { id: 'poster', w: 680, h: 962 },
  { id: 'menu', w: 400, h: 849 },
  { id: 'card-1', w: 440, h: 283 },
  { id: 'invite', w: 560, h: 788 },
  { id: 'table', w: 600, h: 424 },
  { id: 'card-2', w: 440, h: 283 },
  { id: 'phone', w: 480, h: 923 },
] as const;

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
              <img key={p.id} src={`/landing/platform/${p.id}.webp`} width={p.w} height={p.h} alt=""
                loading="lazy" decoding="async" className={`${styles.piece} ${styles[p.id]}`}
                style={{ '--i': i } as CSSProperties} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
