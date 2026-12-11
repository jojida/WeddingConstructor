'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Camera, Check, Sparkles } from 'lucide-react';
import styles from './CharacterSection.module.css';

/* Раздел главной «Станьте героями своей игры»: как в шаблоне «Новый уровень» из вашего фото
   получаются персонажи. Живой показ в телефоне: фото → два варианта → обложка.
   Картинки — настоящие ассеты шаблона (invite/game/assets): готовая обложка preview.jpg и два
   образца персонажей; ничего не генерируется. Название игры-образца нигде не пишем (товарный знак).
   Показ сам листается каждые 4,3 с, пока раздел на экране; клик по шагу — выбор вручную. */
const G = '/invite/game/assets';
const STEP_MS = 4300;

const STEPS = [
  { title: 'Загрузите фото', text: 'Своё или вдвоём с половинкой — лучше в полный рост, при хорошем свете.' },
  { title: 'Выберите персонажей', text: 'Рисуем два варианта на выбор, фон убираем сами. Создаётся один раз, после оплаты.' },
  { title: 'Поставьте на обложку', text: 'Герои встречают гостей: рядом имена неоном, окно «Эмоции и отношения» и подсказки для гостей.' },
] as const;

export default function CharacterSection() {
  const [step, setStep] = useState(0);
  const [auto, setAuto] = useState(true);
  const [visible, setVisible] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!auto || !visible) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setTimeout(() => setStep(s => (s + 1) % STEPS.length), STEP_MS);
    return () => clearTimeout(t);
  }, [auto, visible, step]);

  const pick = (i: number) => { setAuto(false); setStep(i); };

  return (
    <section id="characters" className={styles.section} aria-labelledby="characters-title">
      <div className={styles.inner}>
        <div className={styles.grid} ref={rootRef}>
          <div className={styles.copy} data-animate>
            <span className={styles.chip}>Шаблон «Новый уровень»</span>
            <h2 id="characters-title" className={styles.title}>
              Станьте героями <em>своей игры</em>
            </h2>
            <p className={styles.lead}>
              Загрузите фото — и вы с&nbsp;половинкой превратитесь в&nbsp;персонажей как из&nbsp;любимой игры про симуляцию жизни.
              Они встретят гостей на&nbsp;обложке вашего приглашения.
            </p>

            <ol className={styles.steps}>
              {STEPS.map((s, i) => (
                <li key={s.title}>
                  <button type="button" className={styles.step} data-on={i === step} aria-current={i === step ? 'step' : undefined}
                    onClick={() => pick(i)}>
                    <span className={styles.num} aria-hidden="true">{i + 1}</span>
                    <span className={styles.stepBody}>
                      <span className={styles.stepTitle}>{s.title}</span>
                      <span className={styles.stepText}>{s.text}</span>
                      <span className={styles.bar} aria-hidden="true">
                        <span className={styles.barFill} data-run={auto && visible && i === step} />
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>

            <div className={styles.actions}>
              <Link href="/demo/game" target="_blank" className={styles.btn}>Посмотреть «Новый уровень»</Link>
              <Link href="/templates" className={styles.link}>Все шаблоны →</Link>
            </div>
          </div>

          <div className={styles.stage} data-animate data-delay="100" role="img"
            aria-label="Как это работает: загружаете фото, выбираете одного из двух персонажей, ставите на обложку приглашения «Новый уровень»">
            <img src={`${G}/plumbob.webp`} width={145} height={300} alt="" className={styles.gem} loading="lazy" decoding="async" />
            <span className={`${styles.float} ${styles.f1}`} aria-hidden="true">✨ Счастливы</span>
            <span className={`${styles.float} ${styles.f2}`} aria-hidden="true">💞 Влюблены</span>
            <span className={`${styles.float} ${styles.f3}`} aria-hidden="true">🥂 Молодожёны</span>

            <div className={styles.phone}>
              <div className={styles.screen}>
                {/* 1 — загрузка фото */}
                <div className={styles.layer} data-on={step === 0} aria-hidden="true">
                  <div className={styles.upload}>
                    <div className={styles.drop}>
                      <Camera size={34} strokeWidth={1.6} />
                      <b>Ваше фото</b>
                      <small>перетащите или выберите</small>
                    </div>
                    <div className={styles.make}><Sparkles size={15} strokeWidth={2} />Создать персонажей</div>
                    <div className={styles.paint}>Рисуем… <i /></div>
                  </div>
                </div>

                {/* 2 — два варианта */}
                <div className={styles.layer} data-on={step === 1} aria-hidden="true">
                  <div className={styles.pick}>
                    <p className={styles.pickHead}>Выберите персонажей</p>
                    <div className={styles.cards}>
                      <div className={`${styles.card} ${styles.cardSel}`}>
                        <img src={`${G}/couple-wedding.webp`} width={644} height={878} alt="" loading="lazy" decoding="async" />
                        <span className={styles.tick}><Check size={14} strokeWidth={3} /></span>
                        <em>Вариант 1</em>
                      </div>
                      <div className={styles.card}>
                        <img src={`${G}/intro-clean-portrait.webp`} width={810} height={1080} alt="" loading="lazy" decoding="async" />
                        <em>Вариант 2</em>
                      </div>
                    </div>
                    <div className={styles.make}>Поставить на обложку</div>
                  </div>
                </div>

                {/* 3 — готовая обложка шаблона */}
                <div className={styles.layer} data-on={step === 2} aria-hidden="true">
                  <img src={`${G}/preview-tall.jpg`} width={900} height={1950} alt="" className={styles.cover} loading="lazy" decoding="async" />
                  <span className={styles.flash} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
