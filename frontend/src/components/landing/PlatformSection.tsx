import type { CSSProperties } from 'react';
import { Armchair, ClipboardCheck, Printer, Smartphone } from 'lucide-react';
import styles from './PlatformSection.module.css';

/* Раздел «о платформе» на главной, перед шаблонами (10.12.26, по образцу владельца).
   Коллаж — настоящие материалы сервиса, не макеты: сайт и открытка шаблона «Пудра»
   (витрина TemplateShowcase) и печать планировщика в теме «Романтика» — её «Пудре»
   подбирает themeFor. Имена и дата везде одни: Дарья & Вадим, 30 августа 2027.
   Картинки — public/landing/platform; пересобрать: PDF из backend/src/lib/planner/print
   с выдуманными гостями → PNG → webp 0,86. Порядок — снизу вверх по слоям. */
const PIECES = [
  { id: 'poster', w: 600, h: 848 },
  { id: 'invite', w: 520, h: 732 },
  { id: 'menu', w: 300, h: 636 },
  { id: 'table', w: 460, h: 323 },
  { id: 'phone', w: 420, h: 807 },
  { id: 'card-1', w: 400, h: 256 },
  { id: 'card-2', w: 400, h: 256 },
] as const;

const POINTS = [
  { Icon: Smartphone, title: 'Сайт-приглашение', text: 'Фото, программа дня, карта и музыка в одной ссылке' },
  { Icon: ClipboardCheck, title: 'Анкета для гостей', text: 'Ответы и выбор блюд — в кабинете и в Telegram' },
  { Icon: Armchair, title: 'Рассадка и меню', text: 'Гости по столам перетаскиванием, сводка блюд для ресторана' },
  { Icon: Printer, title: 'Всё для печати', text: 'Открытка с QR, карточки гостей, номера столов, план рассадки и меню' },
];

export default function PlatformSection() {
  return (
    <section className={styles.section} aria-labelledby="platform-title">
      <div className={styles.inner}>
        <div className={styles.head} data-animate>
          <h2 id="platform-title" className={styles.title}>
            От приглашения <em>до&nbsp;карточки на&nbsp;столе</em>
          </h2>
          <p className={styles.lead}>
            Гости открывают приглашение по ссылке, отвечают в анкете и сами выбирают горячее.
            Вы рассаживаете их по столам, а карточки с именами, номера столов и план рассадки
            печатаются из тех же списков — ничего не нужно переписывать.
          </p>
        </div>

        <div className={styles.collage} data-animate data-delay="100" role="img"
          aria-label="Сайт-приглашение на телефоне, открытка, меню, план рассадки, номер стола и карточки гостей в одном стиле">
          {PIECES.map((p, i) => (
            <img key={p.id} src={`/landing/platform/${p.id}.webp`} width={p.w} height={p.h} alt=""
              loading="lazy" decoding="async" className={`${styles.piece} ${styles[p.id]}`}
              style={{ '--i': i } as CSSProperties} />
          ))}
        </div>

        <ul className={styles.points} data-animate data-delay="200">
          {POINTS.map(({ Icon, title, text }) => (
            <li key={title} className={styles.point}>
              <span className={styles.icon} aria-hidden="true"><Icon size={20} strokeWidth={1.6} /></span>
              <span><b className={styles.pointTitle}>{title}</b>{text}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
