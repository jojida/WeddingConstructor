'use client';
import Link from 'next/link';
import { useState, useEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import { useAuthStore } from '@/store/auth';
import api from '@/lib/api';
import { TEMPLATES, ALL_TEMPLATES, SITE_URL, VK_URL, YANDEX_REVIEWS_URL, LEGAL, PLANS, sampleWeddingDate, templateSampleDate } from '@/lib/constants';
import { templateCardData } from '@/lib/template-card';
import TemplateShowcase from '@/components/TemplateShowcase';
import PrintInvitationsTeaser from '@/components/PrintInvitationsTeaser';
import HeroPhone from '@/components/landing/HeroPhone';
import FeatureDemo from '@/components/landing/FeatureDemo';
import PlatformSection from '@/components/landing/PlatformSection';
import { NAME_MAX, withPreviewNames } from '@/lib/preview-names';
import { usePreviewNames } from '@/lib/use-preview-names';
import { reachGoal, GOAL } from '@/lib/metrika';
import styles from './page.module.css';
import card from '@/components/PlanCard.module.css';

// ─── Header ───────────────────────────────────────────────────────────────────
function Header() {
  const { user, logout } = useAuthStore();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={`${styles.header} ${scrolled ? styles.headerScrolled : ''}`}>
      <div className={styles.headerInner}>
        <Link href="/" className={styles.logo}>
          <img src="/brand/logo-mark.svg" alt="" width="31" height="22" style={{ display: 'block' }} />
          WeddingCraft
        </Link>

        <nav className={styles.nav}>
          <Link href="/templates" className={styles.navLink}>Шаблоны</Link>
          <Link href="/print" className={styles.navLink}>Для печати</Link>
          <a href="#how" className={styles.navLink}>Возможности</a>
          <a href="#rsvp" className={styles.navLink}>Управление</a>
          <Link href="/blog" className={styles.navLink}>Статьи</Link>
          <a href="#pricing" className={styles.navLink}>Цены</a>
        </nav>

        <div className={styles.headerActions}>
          {user ? (
            <>
              <Link href="/dashboard" className={styles.btnLogin}>Мои сайты</Link>
              <button onClick={logout} className={styles.btnLogin}>Выйти</button>
            </>
          ) : (
            <>
              <Link href="/auth" className={styles.btnLogin}>Войти</Link>
              <Link href="/templates" className={styles.btnStart}>Начать</Link>
            </>
          )}
        </div>

        <button className={styles.burger} onClick={() => setMenuOpen(!menuOpen)} aria-label="Меню">
          <span className={styles.burgerLine} />
          <span className={styles.burgerLine} />
          <span className={styles.burgerLine} />
        </button>
      </div>

      {menuOpen && (
        <div className={styles.mobileMenu}>
          <Link href="/templates" className={styles.mobileLink} onClick={() => setMenuOpen(false)}>Шаблоны</Link>
          <Link href="/print" className={styles.mobileLink} onClick={() => setMenuOpen(false)}>Печатные приглашения · 290 ₽</Link>
          <a href="#how" className={styles.mobileLink} onClick={() => setMenuOpen(false)}>Возможности</a>
          <a href="#rsvp" className={styles.mobileLink} onClick={() => setMenuOpen(false)}>Управление</a>
          <Link href="/blog" className={styles.mobileLink} onClick={() => setMenuOpen(false)}>Статьи</Link>
          <a href="#pricing" className={styles.mobileLink} onClick={() => setMenuOpen(false)}>Цены</a>
          <div className={styles.mobileDivider} />
          {user ? (
            <>
              <Link href="/dashboard" className={styles.mobileLink} onClick={() => setMenuOpen(false)}>Мои сайты</Link>
              <button onClick={() => { logout(); setMenuOpen(false); }} className={styles.mobileLink}>Выйти</button>
            </>
          ) : (
            <>
              <Link href="/auth" className={styles.mobileLink} onClick={() => setMenuOpen(false)}>Войти</Link>
              <Link href="/templates" className={styles.mobileCta} onClick={() => setMenuOpen(false)}>Начать создание</Link>
            </>
          )}
        </div>
      )}
    </header>
  );
}

// ─── Hero ─────────────────────────────────────────────────────────────────────
/* Первый экран: слева обещание и кнопка, справа телефон с живым приглашением
   и плавающими акварельными предметами (components/landing/HeroPhone). */
function Hero() {
  return (
    <section className={styles.hero}>
      <div className={styles.heroBg}>
        <div className={styles.heroBgOverlay} />
      </div>

      <div className={styles.heroGrid}>
        {/* Без data-animate: первый экран виден сразу, появление — чистым CSS (heroIn) */}
        <div className={styles.heroText}>
          <div className={styles.heroBadge}>
            <span className={styles.heroBadgeDot} />
            <span>Сезон 2027</span>
          </div>

          <h1 className={styles.heroHeadline}>
            <span className={styles.nowrap}>Сайт-приглашение</span> на свадьбу —{' '}
            <em className={styles.heroItalic}>готов за один вечер</em>
          </h1>

          {/* «Приглашение на свадьбу онлайн» — главный запрос (он же в title): в видимом
              тексте фраза стоит 3 раза — здесь, в заголовке «Как это работает» и в FAQ.
              Больше не добавлять: Яндекс понижает тексты, написанные для роботов. */}
          <p className={styles.heroSubtitle}>
            Сделайте приглашение на свадьбу онлайн: ваши фото и музыка в одной красивой ссылке для всех гостей.
            Начните бесплатно, а карту и программу дня добавьте, когда будете готовы.
          </p>

          <div className={styles.heroCtas}>
            <Link href="/templates" className={styles.heroCtaPrimary}>Создать бесплатно</Link>
            <a href="#how" className={styles.heroCtaLink}>Как это работает ↓</a>
          </div>
          <div className={styles.heroNote}>Редактор без регистрации · Разовая оплата, без подписки</div>

          <ul className={styles.heroPerks}>
            <li><span aria-hidden="true">✉</span>Конверт и живая обложка</li>
            <li><span aria-hidden="true">✓</span>Анкета для гостей</li>
            <li><span aria-hidden="true">✈</span>Ответы в Telegram</li>
          </ul>
        </div>

        <div className={styles.heroDevice}>
          <HeroPhone />
        </div>
      </div>
    </section>
  );
}

// ─── Templates Section ────────────────────────────────────────────────────────
const SAMPLE_DATA = {
  brideName: 'Дарья',
  groomName: 'Вадим',
  weddingDate: sampleWeddingDate(),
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

/* Сначала видно 6 шаблонов (первые по CATALOG_ORDER), остальные — по «Показать все
   шаблоны» прямо здесь, а не в каталоге: имена из полей сразу на всех карточках, и человек
   не уходит с главной (10.12.26; 03.12.26 владелец так же вернул раскрытие вместо ссылки).
   Скрытые карточки есть в разметке — ссылки на демо видны поисковикам, — но их миниатюры
   не грузятся, пока карточку не покажут (LazyMount). Число 6 — и в page.module.css (n+7). */
const HOME_TEMPLATES = 6;

function TemplatesSection() {
  // Свои имена во всех превью — те же поля и хранение, что в каталоге (lib/use-preview-names.ts)
  const { groomRef, brideRef, shown, setName } = usePreviewNames('home');
  const [showAll, setShowAll] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const expand = () => {
    setShowAll(true);
    // Кнопка исчезает — фокус на первую открывшуюся карточку, без прокрутки
    requestAnimationFrame(() =>
      (gridRef.current?.children[HOME_TEMPLATES] as HTMLElement | undefined)?.focus({ preventScroll: true }));
  };

  return (
    <section id="examples" className={styles.templatesSection}>
      <div className={styles.sectionInner}>
        <div className={styles.sectionHeader} data-animate>
          <div>
            <span className={styles.sectionLabel}>Избранные стили</span>
            <h2 className={styles.sectionTitle}>Шаблоны сайтов-приглашений на свадьбу</h2>
          </div>
          <Link href="/templates" className={styles.seeAllBtn}>
            Смотреть все <span className={styles.arrowIcon}>→</span>
          </Link>
        </div>

        <div className={styles.homeNames} data-animate data-delay="100">
          <div className={styles.homeNamesTitle} id="home-names-title">Посмотрите шаблоны со своими именами</div>
          <div className={styles.homeNamesFields} role="group" aria-labelledby="home-names-title">
            <input ref={groomRef} className="input-field" aria-label="Имя жениха" placeholder="Имя жениха" autoComplete="off"
              maxLength={NAME_MAX} defaultValue="" onChange={e => setName('groom', e.target.value)} />
            <input ref={brideRef} className="input-field" aria-label="Имя невесты" placeholder="Имя невесты" autoComplete="off"
              maxLength={NAME_MAX} defaultValue="" onChange={e => setName('bride', e.target.value)} />
          </div>
        </div>

        {/* Раскрытие — атрибутом data-all, не className: при смене className React
            стирает класс is-visible, который ставит AnimationObserver, и сетка пропадает */}
        <div ref={gridRef} id="home-templates" className={styles.templatesScroll}
          data-animate data-delay="150" data-all={showAll ? '' : undefined}>
          {TEMPLATES.map((tpl) => (
            // Нажатие на шаблон — его просмотр (демо) в новой вкладке, как «Посмотреть»
            // в каталоге; оттуда «Выбрать этот шаблон» ведёт в редактор. С 16.11.26
            // карточка вела сразу в анкету редактора — владелец вернул просмотр 27.11.26
            <Link key={tpl.id} href={`/demo/${tpl.id}`} target="_blank" className={styles.templateScrollItem}
              onClick={() => reachGoal(GOAL.templatePreview, { template: tpl.name, from: 'home' })}>
              {/* Слева открытка для печати, справа телефон — TemplateShowcase */}
              <TemplateShowcase
                data={withPreviewNames(templateCardData(SAMPLE_DATA, tpl, templateSampleDate(tpl)), shown)}
                apiBase={process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}
              />
              <h3 className={styles.mosaicTitle}>{tpl.name}</h3>
            </Link>
          ))}
        </div>

        <div className={styles.templatesCta}>
          {showAll || TEMPLATES.length <= HOME_TEMPLATES
            ? <Link href="/templates" className="btn-primary">Выбрать шаблон</Link>
            : <button type="button" className="btn-primary" onClick={expand} aria-controls="home-templates" aria-expanded="false">
                Показать все шаблоны
              </button>}
        </div>
      </div>
    </section>
  );
}

// ─── Pricing ──────────────────────────────────────────────────────────────────
/* Тарифы берём из constants — там же их читают страница оплаты и бэкенд.
   Своя копия на лендинге уже приводила к расхождению текстов. */

function Pricing() {
  return (
    <section id="pricing" className={styles.pricingSection}>
      <div className={styles.sectionInner}>
        <div className={styles.howHeader} data-animate>
          <h2 className={styles.sectionTitle}>Простые и <em className={styles.pricingAccent}>честные</em> цены</h2>
          <p className={styles.howSubtitle}>
            Есть бесплатный тариф. Платные — без подписок и продлений.
          </p>
        </div>

        <div className={`${styles.pricingGrid} ${PLANS.length === 1 ? styles.pricingGridSingle : ''}`}>
          {PLANS.map((plan, i) => {
            // Платный тариф начинается со строки «Всё из …» — она становится заголовком списка
            const [first, ...rest] = plan.features;
            const inherits = first.startsWith('Всё из');
            const tone = plan.price === 0 ? 'free' : plan.popular ? 'popular' : 'max';
            return (
              <div key={plan.id} className={card.card} data-tone={tone} data-animate data-delay={String(i * 100)}>
                <span className={card.planChip}>{plan.badge || 'Старт'}</span>
                <h3 className={card.planName}>{plan.name}</h3>
                <p className={card.planPrice}>
                  {plan.price.toLocaleString('ru-RU')}<span className={card.planCurrency}>&nbsp;₽</span>
                </p>
                <p className={card.planPeriod}>{plan.period}</p>
                <Link href="/templates" className={card.planBtn}>
                  {plan.price === 0 ? 'Начать бесплатно' : 'Создать приглашение'}
                </Link>
                <div className={card.planIncl}>
                  <p className={card.planInclTitle}>{inherits ? `${first}, а также` : 'Что входит'}</p>
                  <ul className={card.planFeatures}>
                    {(inherits ? rest : plan.features).map((f) => (
                      <li key={f} className={card.planFeature}>
                        <Check className={card.planCheck} size={16} strokeWidth={2.2} aria-hidden="true" />
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })}
        </div>

        <p className={styles.pricingNote} data-animate>
          Ссылка на WeddingCraft входит в тариф. Свой домен можно купить отдельно и подключить в кабинете.
        </p>
      </div>
    </section>
  );
}

// ─── CTA ──────────────────────────────────────────────────────────────────────
function Cta() {
  return (
    <section className={styles.ctaSection}>
      <div className={styles.sectionInner}>
        <div className={styles.ctaBox} data-animate>
          <div className={styles.ctaOrb1} />
          <div className={styles.ctaOrb2} />
          <div className={styles.ctaContent}>
            <h2 className={styles.ctaTitle}>Нет нужного шаблона?</h2>
            <p className={styles.ctaText}>
              Расскажите о вашей свадьбе — обсудим индивидуальный дизайн.
            </p>
            <a href={`mailto:${LEGAL.contactEmail}?subject=${encodeURIComponent('Заявка на уникальный шаблон')}`} className={styles.ctaBtn}>
              Обсудить дизайн
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── Footer ───────────────────────────────────────────────────────────────────
function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.sectionInner}>
        <div className={styles.footerGrid}>
          <div>
            <div className={styles.footerLogo}>WeddingCraft</div>
            <p className={styles.footerDesc}>
              © 2026 WeddingCraft — сайты-приглашения на свадьбу.
            </p>
            {/* Реквизиты продавца должны быть видны на сайте, а не только
                внутри оферты — это проверяет модерация платёжного провайдера. */}
            <p className={styles.footerRequisites}>
              {LEGAL.sellerStatus} {LEGAL.sellerName}<br />
              ИНН {LEGAL.sellerInn}{LEGAL.sellerOgrnip ? ` · ОГРНИП ${LEGAL.sellerOgrnip}` : ''}
            </p>
          </div>
          <div>
            <h5 className={styles.footerHeading}>Продукты</h5>
            <ul className={styles.footerLinks}>
              <li><Link href="/templates" className={styles.footerLink}>Шаблоны приглашений</Link></li>
              <li><Link href="/print" className={styles.footerLink}>Печатные приглашения · 290 ₽</Link></li>
              <li><a href="#rsvp" className={styles.footerLink}>Управление</a></li>
              <li><Link href="/rassadka-gostey-na-svadbu" className={styles.footerLink}>Рассадка гостей</Link></li>
            </ul>
          </div>
          {/* Ссылки на статьи с главной — поисковики считают такие страницы важнее
              (две статьи до 31.10.26 были «просканированы, но не проиндексированы») */}
          <div>
            <h5 className={styles.footerHeading}>Статьи</h5>
            <ul className={styles.footerLinks}>
              <li><Link href="/blog/kak-sdelat-elektronnoe-priglashenie-na-svadbu" className={styles.footerLink}>Как сделать электронное приглашение</Link></li>
              <li><Link href="/blog/tekst-priglasheniya-na-svadbu" className={styles.footerLink}>Тексты приглашений</Link></li>
              <li><Link href="/blog/anketa-dlya-gostey-na-svadbu" className={styles.footerLink}>Анкета для гостей</Link></li>
              <li><Link href="/blog/priglashenie-na-venchanie" className={styles.footerLink}>Приглашение на венчание</Link></li>
              <li><Link href="/blog" className={styles.footerLink}>Все статьи</Link></li>
            </ul>
          </div>
          <div>
            <h5 className={styles.footerHeading}>Компания</h5>
            <ul className={styles.footerLinks}>
              <li><Link href="/dashboard" className={styles.footerLink}>Личный кабинет</Link></li>
              <li><a href="#how" className={styles.footerLink}>Возможности</a></li>
              <li><Link href="/auth" className={styles.footerLink}>Войти</Link></li>
              {/* Отзывы — в карточке Яндекс Бизнеса (онлайн-компания: на Картах адреса нет,
                  жилое помещение Яндекс на Картах не публикует). Как у weddingpost — ссылкой, без своей формы */}
              <li><a href={YANDEX_REVIEWS_URL} target="_blank" rel="noopener noreferrer" className={styles.footerLink}>Оставить отзыв</a></li>
            </ul>
          </div>
          <div>
            <h5 className={styles.footerHeading}>Поддержка</h5>
            <ul className={styles.footerLinks}>
              <li><Link href="/privacy" className={styles.footerLink}>Политика конфиденциальности</Link></li>
              <li><Link href="/oferta" className={styles.footerLink}>Публичная оферта</Link></li>
              <li><Link href="/contacts" className={styles.footerLink}>Контакты</Link></li>
              <li><Link href="/editor" className={styles.footerLink}>Открыть редактор</Link></li>
              <li><a href="mailto:support@weddingcraft.ru" className={styles.footerLink}>Написать в поддержку</a></li>
            </ul>
          </div>
        </div>

        <div className={styles.footerBottom}>
          {/* Только существующие аккаунты: мёртвые ссылки «#» подрывают доверие */}
          <div className={styles.footerSocials}>
            <a href={VK_URL} className={`${styles.footerSocial} ${styles.footerSocialText}`} target="_blank" rel="noopener noreferrer" aria-label="WeddingCraft ВКонтакте">
              VK
            </a>
            <a href="mailto:support@weddingcraft.ru" className={styles.footerSocial} aria-label="Написать в поддержку">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ width: 18, height: 18 }}>
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                <polyline points="22,6 12,13 2,6"/>
              </svg>
            </a>
          </div>
          <div className={styles.footerCopy}>СОЗДАНО С ОСОБЫМ СМЫСЛОМ.</div>
        </div>
      </div>
    </footer>
  );
}

// ─── RSVP / управление гостями ──────────────────────────────────────────────
/* С 16.11.26 сюда слит блок «Всё, что нужно в приглашении»: его пункты повторяли
   соседей — ответы есть в этом блоке, карта и правки после рассылки — в «Как
   пригласить гостей?». От него остался подзаголовок «Ответы без обзвона». Заголовок
   «Анкета для гостей на свадьбу» — поисковый запрос, его не менять. */
function RsvpSection() {
  const simple = [
    'Участие и напитки — в одной анкете',
    'Уведомления в Telegram или на почту',
    'Все ответы — в вашем кабинете',
  ];
  const advanced = [
    'Составьте список приглашённых',
    'Отправьте каждому ссылку с личным обращением',
    'Посмотрите, кто уже ответил',
  ];
  const card: React.CSSProperties = {
    background: '#fff', border: '1px solid rgba(206,197,186,0.5)', borderRadius: 18,
    padding: '28px 26px', flex: '1 1 320px',
  };
  const item: React.CSSProperties = { display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 15, color: '#5b554c', lineHeight: 1.5, marginBottom: 12 };
  const check = <span style={{ color: '#c9a96e', fontWeight: 700, flexShrink: 0 }}>✓</span>;

  return (
    <section id="rsvp" className={styles.featuresSection}>
      <div className={styles.sectionInner}>
        <div className={styles.howHeader} data-animate>
          <h2 className={styles.sectionTitle}>Анкета для гостей на свадьбу</h2>
          <p className={styles.howSubtitle}>Ответы без обзвона и лишних переписок</p>
        </div>

        <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', maxWidth: 920, margin: '0 auto' }} data-animate>
          <div style={card}>
            <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#6b8f5c', marginBottom: 6 }}>Ответы гостей</div>
            <h3 style={{ fontFamily: 'var(--font-playfair, Georgia), serif', fontSize: 22, color: '#0e1d26', margin: '0 0 16px' }}>Анкета + уведомления</h3>
            {simple.map(t => <div key={t} style={item}>{check}<span>{t}</span></div>)}
          </div>
          <div style={{ ...card, borderColor: 'rgba(201,169,110,0.55)', boxShadow: '0 10px 40px rgba(201,169,110,0.12)' }}>
            <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#c9a96e', marginBottom: 6 }}>Именные приглашения</div>
            <h3 style={{ fontFamily: 'var(--font-playfair, Georgia), serif', fontSize: 22, color: '#0e1d26', margin: '0 0 16px' }}>Каждому — своё приглашение</h3>
            {advanced.map(t => <div key={t} style={item}>{check}<span>{t}</span></div>)}
          </div>
        </div>

        <div style={{ textAlign: 'center', marginTop: 28 }} data-animate>
          <Link href="/templates" className={styles.ctaBtn} style={{ display: 'inline-block' }}>
            Создать приглашение с анкетой
          </Link>
        </div>
      </div>
    </section>
  );
}

// ─── Сравнение с бумажными приглашениями ─────────────────────────────────────
function CompareSection() {
  const card: React.CSSProperties = {
    background: '#fff', border: '1px solid rgba(206,197,186,0.5)', borderRadius: 18,
    padding: '28px 26px', flex: '1 1 320px',
  };
  const item: React.CSSProperties = { display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 15, color: '#5b554c', lineHeight: 1.5, marginBottom: 12 };
  const yes = <span style={{ color: '#c9a96e', fontWeight: 700, flexShrink: 0 }}>✓</span>;

  const paper = [
    'Открытка на память о вашем дне',
    'Готовый макет в PDF — 290 ₽',
    'Печать дома или в типографии',
    'Ответы гостей собираете сами',
  ];
  const site = [
    'Приглашение открывается на телефоне',
    'Публикация от 0 ₽',
    'Анкета для гостей и карта проезда',
    'Тексты и фото можно менять после публикации',
  ];

  return (
    <section className={styles.featuresSection}>
      <div className={styles.sectionInner}>
        <div className={styles.howHeader} data-animate>
          <h2 className={styles.sectionTitle}>Как пригласить гостей?</h2>
          <p className={styles.howSubtitle}>Выберите удобный формат или сочетайте оба</p>
        </div>

        <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', maxWidth: 920, margin: '0 auto' }} data-animate>
          <div style={card}>
            <h3 style={{ fontFamily: 'var(--font-playfair, Georgia), serif', fontSize: 22, color: '#8a8378', margin: '0 0 16px' }}>Бумажные пригласительные</h3>
            {paper.map(t => <div key={t} style={item}>{yes}<span>{t}</span></div>)}
          </div>
          <div style={{ ...card, borderColor: 'rgba(201,169,110,0.55)', boxShadow: '0 10px 40px rgba(201,169,110,0.12)' }}>
            <h3 style={{ fontFamily: 'var(--font-playfair, Georgia), serif', fontSize: 22, color: '#0e1d26', margin: '0 0 16px' }}>Сайт-приглашение WeddingCraft</h3>
            {site.map(t => <div key={t} style={item}>{yes}<span>{t}</span></div>)}
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── Отзывы ──────────────────────────────────────────────────────────────────
/* Только настоящие отзывы: пара пишет его в кабинете своего сайта, на главную он попадает с её
   согласия и после проверки (backend/src/lib/reviews.ts). Пока одобренных нет — секции нет:
   выдуманные отзывы вводят покупателя в заблуждение. */
interface PublicReview { names: string; text: string; rating: number; templateId: string }

function ReviewsSection() {
  const [reviews, setReviews] = useState<PublicReview[]>([]);
  useEffect(() => {
    let live = true;
    api.get<{ reviews: PublicReview[] }>('/api/reviews/public')
      .then((res) => { if (live && Array.isArray(res.data?.reviews)) setReviews(res.data.reviews.slice(0, 6)); })
      .catch(() => { /* нет отзывов — нет секции */ });
    return () => { live = false; };
  }, []);
  // Ссылка «/#reviews» из кабинета: секции ещё не было, когда браузер искал якорь
  useEffect(() => {
    if (reviews.length && window.location.hash === '#reviews') document.getElementById('reviews')?.scrollIntoView();
  }, [reviews.length]);
  // Опубликованных отзывов нет (или сервер не ответил) — секции нет. Блок «Оставить
  // отзыв» с пустыми звёздами (13–16.11.26) говорил новым посетителям «здесь ещё никого
  // не было»; отзыв просим там, где есть клиенты: кабинет, письма, ссылка в подвале.
  if (reviews.length === 0) return null;
  const card: React.CSSProperties = {
    background: '#fff', border: '1px solid rgba(206,197,186,0.5)', borderRadius: 18,
    padding: '26px 24px', flex: '1 1 280px', maxWidth: 360,
  };
  return (
    // Без data-animate: секция появляется после загрузки, когда AnimationObserver уже
    // разметил страницу, — помеченный блок так и остался бы прозрачным.
    <section id="reviews" className={styles.featuresSection}>
      <div className={styles.sectionInner}>
        <div className={styles.howHeader}>
          <h2 className={styles.sectionTitle}>Пары о WeddingCraft</h2>
          <p className={styles.howSubtitle}>Что пишут нам пары после свадьбы</p>
        </div>

        <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', justifyContent: 'center' }}>
          {reviews.map((r, i) => {
            const template = ALL_TEMPLATES.find(t => t.id === r.templateId)?.name;
            return (
              <div key={`${r.names}-${i}`} style={card}>
                <div style={{ color: '#c9a96e', fontSize: 15, letterSpacing: 2, marginBottom: 10 }} aria-label={`Оценка ${r.rating} из 5`}>
                  {'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}
                </div>
                <p style={{ fontSize: 15, color: '#5b554c', lineHeight: 1.6, margin: '0 0 16px', whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{r.text}</p>
                <div style={{ fontWeight: 600, color: '#0e1d26', fontSize: 15, overflowWrap: 'anywhere' }}>{r.names}</div>
                {template && <div style={{ fontSize: 13, color: '#8a8378', marginTop: 2 }}>шаблон «{template}»</div>}
              </div>
            );
          })}
        </div>
        <p style={{ textAlign: 'center', margin: '28px 0 0', fontSize: 15 }}>
          <a href={YANDEX_REVIEWS_URL} target="_blank" rel="noopener noreferrer" style={{ color: '#7a6a55', textDecoration: 'underline', textUnderlineOffset: 3 }}>
            Отзывы на Яндексе — и оставить свой
          </a>
        </p>
      </div>
    </section>
  );
}

// ─── Коротко о сервисе ──────────────────────────────────────────────────────
/* Здесь слова, которыми пары ищут сервис и которых не было в остальных блоках главной:
   «пригласительные на свадьбу» (19,9 тыс. запросов в месяц — Вордстат, 09–10.2026),
   «конструктор», «свадебный сайт», «в электронном виде». Каждое — один-два раза, обычным
   текстом. Фразу «приглашение на свадьбу онлайн» сюда не добавлять: её место — в Hero. */
const INVITE_PARTS = [
  'Обложка с именами и датой',
  'Приглашение и история пары',
  'Место праздника и карта проезда',
  'Программа дня',
  'Дресс-код и палитра',
  'Анкета для гостей',
  'Фотографии и музыка',
  'Конверт или двери при открытии — у части шаблонов',
];

function AboutSection() {
  const p: React.CSSProperties = { fontSize: 16, color: '#5b554c', lineHeight: 1.7, margin: '0 0 16px' };
  const link: React.CSSProperties = { color: '#9c7a3c' };
  return (
    <section id="about" className={styles.featuresSection}>
      <div className={styles.sectionInner}>
        <div className={styles.howHeader} data-animate>
          <h2 className={styles.sectionTitle}>Электронные пригласительные на свадьбу — в&nbsp;одной ссылке</h2>
        </div>
        <div style={{ maxWidth: 760, margin: '0 auto' }} data-animate>
          <p style={p}>
            WeddingCraft — конструктор свадебных приглашений. Выберите шаблон, впишите имена и дату,
            добавьте фото и музыку — получится свадебный сайт, который гости открывают по ссылке с телефона.
            Дизайнер и программист не нужны: всё уже нарисовано и настроено.
          </p>
          <h3 style={{ fontFamily: 'var(--font-playfair, Georgia), serif', fontWeight: 400, fontSize: 22, color: '#0e1d26', margin: '28px 0 12px' }}>
            Из чего состоит сайт-приглашение
          </h3>
          {/* Общий сброс стилей убирает маркеры списков — задаём явно */}
          <ul style={{ ...p, listStyle: 'disc', paddingLeft: 20, columns: '2 240px', columnGap: 36 }}>
            {INVITE_PARTS.map(part => <li key={part} style={{ breakInside: 'avoid' }}>{part}</li>)}
          </ul>
          <p style={p}>
            Пригласительные в электронном виде не нужно печатать и развозить: ссылку отправляют в мессенджере,
            а тексты и фото можно поправить и после рассылки — гости увидят новую версию. Приглашение всегда
            под рукой: его откроют перед поездкой и вернутся к деталям праздника. Сайт подойдёт и для{' '}
            <Link href="/blog/priglashenie-na-venchanie" style={link}>венчания</Link>, и для{' '}
            <Link href="/blog/priglashenie-na-nikah" style={link}>никаха</Link>.
          </p>
          <p style={{ ...p, margin: 0 }}>
            Начните с{' '}
            <Link href="/templates" style={{ color: '#9c7a3c' }}>шаблона сайта</Link> или выберите{' '}
            <Link href="/print" style={{ color: '#9c7a3c' }}>приглашение для печати</Link>.
          </p>
        </div>
      </div>
    </section>
  );
}

// ─── FAQ ─────────────────────────────────────────────────────────────────────
// a — обычный текст: он же уходит в разметку FAQPage; ссылка на статью — отдельным полем
const FAQ_ITEMS: { q: string; a: string; more?: { href: string; text: string } }[] = [
  {
    q: 'Как сделать электронное приглашение на свадьбу?',
    a: 'Приглашение на свадьбу онлайн делается прямо в браузере: выберите шаблон, впишите имена и дату, добавьте место, программу и фото — результат сразу виден в редакторе.',
    more: { href: '/blog/kak-sdelat-elektronnoe-priglashenie-na-svadbu', text: 'Пошаговая инструкция' },
  },
  {
    q: 'Нужно ли уметь программировать или разбираться в Тильде?',
    a: 'Нет. Это конструктор с готовыми свадебными шаблонами: страницу не собирают из блоков. Вы меняете имена, тексты и фото в редакторе, остальное уже сделано.',
  },
  {
    q: 'Чем сайт-приглашение отличается от электронной открытки?',
    a: 'Открытка — это картинка: текст в ней после отправки не поменять, а ответы гостей приходится собирать в переписке. Сайт-приглашение открывается по ссылке: в нём карта проезда, программа дня и анкета, а правки гости видят сразу.',
  },
  {
    q: 'Как гости получат приглашение?',
    a: 'Отправьте ссылку в мессенджере, по SMS или на почту. Гостям не нужны приложения и регистрация.',
  },
  {
    q: 'Когда отправлять приглашения гостям?',
    a: 'Обычно за 6–8 недель до свадьбы, а ответ просят дать за 3–4 недели: тогда остаётся время назвать ресторану точное число гостей.',
    more: { href: '/blog/kak-otpravit-priglashenie-na-svadbu', text: 'Сроки и тексты сообщений' },
  },
  {
    q: 'Сколько это стоит? Есть ли подписка?',
    a: `${PLANS.map(p => `«${p.name}» — ${p.price.toLocaleString('ru-RU')} ₽`).join(', ')}. Оплата разовая, без подписки, срок действия не ограничен.`,
  },
  {
    q: 'Можно ли опубликовать сайт бесплатно?',
    a: 'Да: любой шаблон, имена, дата, тексты, фото и музыка входят в бесплатный тариф. Анкета тоже работает — в кабинете видно первые 5 ответов. Карта проезда, программа дня и анимация открытия — в платных.',
  },
  {
    q: 'Можно ли редактировать сайт после оплаты?',
    a: 'Да, бесплатно. Откройте редактор из кабинета и сохраните изменения — ссылка останется прежней.',
  },
  {
    q: 'Что умеет анкета для гостей?',
    a: 'Собирает подтверждения участия и выбор напитков. Ответы видны в кабинете; уведомления можно получать в Telegram или на почту.',
  },
  {
    q: 'Есть ли печатные приглашения на свадьбу?',
    a: 'Да. Выберите дизайн бумажного пригласительного, добавьте данные и скачайте PDF за 290 ₽. Печатайте дома или в типографии.',
  },
  {
    q: 'Можно ли подключить свой домен?',
    a: 'Да, в любом тарифе. Купите домен у регистратора и подключите по инструкции в кабинете.',
  },
];

function FaqSection() {
  return (
    <section id="faq" className={styles.featuresSection}>
      <div className={styles.sectionInner}>
        <div className={styles.howHeader} data-animate>
          <h2 className={styles.sectionTitle}>Частые вопросы</h2>
        </div>
        <div style={{ maxWidth: 760, margin: '0 auto' }} data-animate>
          {FAQ_ITEMS.map(item => (
            <details
              key={item.q}
              style={{
                background: '#fff', border: '1px solid rgba(206,197,186,0.5)', borderRadius: 14,
                padding: '16px 20px', marginBottom: 12,
              }}
            >
              <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: 16, color: '#0e1d26', listStyle: 'none' }}>
                {item.q}
              </summary>
              <p style={{ fontSize: 15, color: '#5b554c', lineHeight: 1.6, margin: '12px 0 0' }}>
                {item.a}
                {item.more && <>{' '}<Link href={item.more.href} style={{ color: 'var(--primary)', textDecoration: 'underline', textUnderlineOffset: 3 }}>{item.more.text} →</Link></>}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── SEO: структурированные данные (Schema.org) ──────────────────────────────
function JsonLd() {
  const data = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: 'WeddingCraft',
        // Русское написание: по «веддингкрафт» поисковики нас с сайтом не связывали (29.10.26)
        alternateName: ['ВеддингКрафт', 'Веддинг Крафт', 'Wedding Craft'],
        url: SITE_URL,
        logo: `${SITE_URL}/brand/avatar.png`,
        email: LEGAL.contactEmail,
        sameAs: [VK_URL, YANDEX_REVIEWS_URL],
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        name: 'WeddingCraft — электронные свадебные приглашения',
        alternateName: ['WeddingCraft', 'ВеддингКрафт'],
        url: SITE_URL,
        publisher: { '@id': `${SITE_URL}/#organization` },
        inLanguage: 'ru-RU',
      },
      {
        '@type': 'Product',
        name: 'Сайт-приглашение на свадьбу',
        description:
          'Электронное свадебное приглашение: готовые шаблоны, анкета для гостей, уведомления в Telegram и на Email, персональные ссылки и привязка своего домена.',
        // image обязателен для расширенного сниппета Product (валидатор Яндекса —
        // критичная ошибка без него): обложка с пары + превью шаблонов.
        image: [
          `${SITE_URL}/invite/calla/assets/couple-photo.jpg`,
          ...TEMPLATES.map((tpl) => `${SITE_URL}${tpl.preview}`),
        ],
        url: SITE_URL,
        // Brand, а не ссылка на Organization: Search Console отмечал «Недопустимый тип
        // объекта в поле brand» (14.11.26)
        brand: { '@type': 'Brand', name: 'WeddingCraft' },
        offers: PLANS.map((plan) => ({
          '@type': 'Offer',
          name: `Тариф «${plan.name}»`,
          price: String(plan.price),
          priceCurrency: 'RUB',
          url: `${SITE_URL}/#pricing`,
          availability: 'https://schema.org/InStock',
        })),
      },
      {
        '@type': 'FAQPage',
        mainEntity: FAQ_ITEMS.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: item.a },
        })),
      },
    ],
  };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function HomePage() {
  return (
    // Загрузки «бесконечность → кольца» на главной больше нет (24.11.26, по просьбе
    // владельца): страница показывается сразу. В окне сайта редактора она осталась.
    <div className={styles.page}>
      <JsonLd />
      <Header />
      <Hero />
      <PlatformSection />
      <TemplatesSection />
      {/* Старые ссылки «/#features» (закладки, поиск) — к «Как это работает» */}
      <span id="features" className={styles.anchor} aria-hidden="true" />
      <FeatureDemo />
      <PrintInvitationsTeaser />
      <CompareSection />
      <RsvpSection />
      <ReviewsSection />
      <Pricing />
      <AboutSection />
      <FaqSection />
      <Cta />
      <Footer />
    </div>
  );
}
