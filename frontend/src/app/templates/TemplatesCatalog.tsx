'use client';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import TemplateShowcase from '@/components/TemplateShowcase';
import { LEGAL, TEMPLATES, templateSampleDate } from '@/lib/constants';
import { NAME_MAX, withPreviewNames } from '@/lib/preview-names';
import { usePreviewNames } from '@/lib/use-preview-names';
import { templateCardData } from '@/lib/template-card';
import { reachGoal, GOAL } from '@/lib/metrika';
import styles from './page.module.css';

// Дата свадьбы в превью — у каждой карточки своя, от sampleFrom (см. page.tsx)
const SAMPLE_DATA = {
  brideName: 'Дарья',
  groomName: 'Вадим',
  weddingTime: '16:00',
  venue: 'Усадьба «Белый сад»',
  venueAddress: 'Москва, ул. Крымский Вал, 9',
  inviteText: 'Приглашаем вас разделить с нами радость нашего свадебного дня.',
  story: 'Мы встретились пять лет назад и с тех пор не расставались. Наш путь был полон приключений и любви.',
  dressCode: 'White Tie',
  dressCodeColors: [],
  dressCodePhoto: '',
  coverPhoto: '',
  galleryPhotos: [],
  mapLink: '',
  schedule: [
    { time: '15:00', title: 'Торжественная регистрация', icon: '💍' },
    { time: '16:00', title: 'Фотосессия', icon: '📸' },
    { time: '17:00', title: 'Фуршет', icon: '🍾' },
    { time: '18:00', title: 'Банкет', icon: '🍽️' },
    { time: '22:00', title: 'Танцы', icon: '💃' },
  ],
};

/** sampleFrom — «сегодня» для примеров дат, общее у сервера и браузера (см. page.tsx). */
export default function TemplatesCatalog({ sampleFrom }: { sampleFrom: number }) {
  // Свои имена во всех превью (lib/use-preview-names.ts)
  const { groomRef, brideRef, shown, setName } = usePreviewNames('templates');

  return (
    <div className={styles.page}>
      <Navbar />

      <div className={styles.hero}>
        <div className={styles.heroBg} />
        <div className={styles.heroContent}>
          <h1 className={styles.title}>Шаблоны сайтов-приглашений <em>на&nbsp;свадьбу</em></h1>
          <p className={styles.subtitle}>
            {TEMPLATES.length} дизайнов для вашего дня. Откройте пример и найдите свой стиль.
          </p>
          <p className={styles.catalogNote}>
            Редактор доступен без регистрации. Ссылка на weddingcraft.ru входит в любой тариф.
            Свой домен можно купить отдельно.
          </p>
          <div className={styles.names}>
            <div className={styles.namesTitle} id="catalog-names-title">Посмотрите шаблоны со своими именами</div>
            <div className={styles.namesFields} role="group" aria-labelledby="catalog-names-title">
              <input ref={groomRef} className="input-field" aria-label="Имя жениха" placeholder="Имя жениха" autoComplete="off"
                maxLength={NAME_MAX} defaultValue="" onChange={e => setName('groom', e.target.value)} />
              <input ref={brideRef} className="input-field" aria-label="Имя невесты" placeholder="Имя невесты" autoComplete="off"
                maxLength={NAME_MAX} defaultValue="" onChange={e => setName('bride', e.target.value)} />
            </div>
          </div>
        </div>
      </div>

      <div className={styles.grid}>
        {TEMPLATES.map((tpl, i) => (
          <div
            key={tpl.id}
            data-animate
            className={styles.card}
          >
            {/* Слева открытка для печати, справа телефон — TemplateShowcase.
                Нажатие на шаблон — его просмотр (демо) в новой вкладке, как
                «Посмотреть» и карточки на главной (28.11.26). С 16.11 картинка
                вела в анкету редактора — туда по-прежнему ведёт «Выбрать». */}
            <Link href={`/demo/${tpl.id}`} target="_blank" className={styles.cardImageWrapper}
              aria-label={`Посмотреть шаблон «${tpl.name}»`}
              onClick={() => reachGoal(GOAL.templatePreview, { template: tpl.name, from: 'catalog' })}>
              <TemplateShowcase
                initialVisible={i < 4}
                data={withPreviewNames(templateCardData(SAMPLE_DATA, tpl, templateSampleDate(tpl, sampleFrom)), shown)}
                apiBase={process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}
              />
            </Link>

            <div className={styles.cardInfo}>
              <h2 className={styles.cardTitle}>{tpl.name}</h2>
              <p className={styles.cardTags}>{tpl.tags.slice(0, 3).join(' · ')}</p>
            </div>

            <div className={styles.cardActions}>
              {/* Какой шаблон смотрят и какой берут — прямо с карточки каталога */}
              <Link href={`/demo/${tpl.id}`} target="_blank" className={styles.actionBtnOutline}
                onClick={() => reachGoal(GOAL.templatePreview, { template: tpl.name, from: 'catalog' })}>
                Посмотреть
              </Link>
              <Link href={`/editor?template=${tpl.id}`} className={styles.actionBtnPrimary}
                onClick={() => reachGoal(GOAL.templateChoose, { template: tpl.name, from: 'catalog' })}>
                Выбрать
              </Link>
            </div>
          </div>
        ))}
      </div>

      <section className={styles.seoText}>
        <h2>Как выбрать шаблон свадебного приглашения</h2>
        <p>
          Ориентируйтесь на настроение свадьбы: уютный сад, морской бриз, нежные цветы или вечернее золото.
        </p>
        <p>
          Нажмите «Посмотреть», чтобы открыть пример. Понравился стиль — выбирайте и добавляйте свои тексты и фото.
        </p>
        <p>
          Не знаете, что написать? Возьмите готовый вариант из статьи{' '}
          <Link href="/blog/tekst-priglasheniya-na-svadbu">«Текст приглашения на свадьбу: 50 примеров»</Link>.
        </p>
      </section>

      <div className={styles.cta}>
        <h2 className={styles.ctaTitle}>Нет нужного <em>шаблона?</em></h2>
        <p className={styles.ctaText}>Расскажите о вашей свадьбе — обсудим индивидуальный дизайн.</p>
        <a href={`mailto:${LEGAL.contactEmail}?subject=${encodeURIComponent('Заявка на уникальный шаблон')}`} className="btn-primary">
          Обсудить дизайн
        </a>
      </div>
    </div>
  );
}
