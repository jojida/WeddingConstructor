'use client';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import axios from 'axios';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import styles from './page.module.css';

/* ИИ-персонажи из фото пары — «Новый уровень» (backend/src/lib/aiCharacter.ts).
   Нейросеть рисует пару 3D-персонажами игры, наш сервер убирает фон — пара встаёт
   на небо обложки. Один раз на сайт и только после оплаты; созданные варианты
   остаются у сайта, между ними можно переключаться сколько угодно. */

const SKY = 'linear-gradient(180deg, #94b9ff 0%, #ccfed8 100%)';

export default function AiCharacterEditor({ inviteId, paid, source, images, apiBase, onImages, onApply }: {
  /** Сайт сохранён на сервере (у черновика без входа его нет) */
  inviteId?: string;
  /** Оплачен «Премиум» или «Максимум» */
  paid: boolean;
  /** Текущее значение поля: своё фото пары — адрес /uploads/… */
  source: string;
  /** Уже созданные варианты */
  images: string[];
  apiBase: string;
  onImages: (images: string[]) => void;
  onApply: (url: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState('');
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const ownPhoto = /^\/uploads\/[^/?#]+\.(?:jpe?g|png|webp)$/i.test(source) && !images.includes(source);
  const full = (url: string) => (url.startsWith('/') ? apiBase + url : url);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape' && !busy) setOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); if (previous?.isConnected) previous.focus(); };
  }, [open, busy]);

  const start = async () => {
    if (!inviteId || !consent || busy) return;
    setBusy(true);
    try {
      const { data } = await api.post<{ images: string[] }>(`/api/invites/${inviteId}/ai-character`,
        { source, consent: true }, { timeout: 200_000 });
      onImages(data.images);
      setPicked(data.images[0] || '');
    } catch (error) {
      const response = axios.isAxiosError<{ error?: string; images?: string[] }>(error) ? error.response : undefined;
      if (response?.status === 409 && response.data?.images?.length) {
        // Персонажи уже созданы (например, в другой вкладке) — показываем их
        onImages(response.data.images);
        setPicked(response.data.images[0]);
      } else {
        toast.error(response?.data?.error || 'Не получилось создать персонажей. Попытка не списана — попробуйте ещё раз.', { duration: 7000 });
        setOpen(false);
      }
    } finally {
      setBusy(false);
    }
  };

  const apply = (url: string) => { onApply(url); setOpen(false); toast.success('Персонажи на обложке'); };

  return <>
    <div className={styles.aiBox}>
      <p className={styles.aiTitle}>✨ Персонажи из вашего фото</p>
      {images.length ? <>
        <p className={styles.aiNote}>Нажмите на вариант, чтобы поставить его на обложку.</p>
        <div className={styles.aiVariants}>
          {images.map((url, i) => (
            <button key={url} type="button" className={`${styles.aiVariant} ${source === url ? styles.aiVariantOn : ''}`}
              style={{ background: SKY }} onClick={() => onApply(url)} aria-pressed={source === url}
              aria-label={`Вариант ${i + 1}${source === url ? ' — на обложке' : ''}`}>
              <img src={full(url)} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      </> : <>
        <p className={styles.aiNote}>
          Нейросеть нарисует вас 3D-персонажами из игры и уберёт фон — вы встанете на небо обложки.
          Создать персонажей можно один раз, варианты останутся на выбор.
        </p>
        <button type="button" className={styles.aiButton} disabled={!paid || !inviteId || !ownPhoto}
          onClick={() => { setConsent(false); setPicked(''); setOpen(true); }}>
          ✨ Превратить фото в персонажей
        </button>
        {!paid || !inviteId
          ? <p className={styles.aiNote}>Откроется после оплаты сайта на тарифе «Премиум» или «Максимум».</p>
          : !ownPhoto && <p className={styles.aiNote}>Сначала загрузите своё фото пары — лучше вертикальное, где хорошо видны лица.</p>}
      </>}
    </div>

    {open && createPortal(<div className={styles.cutoutBackdrop} onClick={() => { if (!busy) setOpen(false); }}>
      <div ref={dialogRef} className={styles.cutoutDialog} role="dialog" aria-modal="true" aria-labelledby="ai-character-title"
        onClick={event => event.stopPropagation()}>
        <div className={styles.cutoutHeading}>
          <h2 id="ai-character-title">Персонажи из фото</h2>
          <button type="button" ref={closeRef} onClick={() => { if (!busy) setOpen(false); }} aria-label="Закрыть" disabled={busy}>×</button>
        </div>

        {busy ? (
          <div className={styles.cutoutPending} role="status">
            Рисуем персонажей…
            <span>Обычно это 30–60 секунд. Не закрывайте страницу.</span>
          </div>
        ) : images.length ? <>
          <div className={styles.cutoutComparison}>
            {images.map((url, i) => (
              <figure key={url}>
                <button type="button" className={`${styles.aiVariant} ${picked === url ? styles.aiVariantOn : ''}`}
                  style={{ background: SKY, width: '100%' }} onClick={() => setPicked(url)} aria-pressed={picked === url}>
                  <img src={full(url)} alt={`Вариант ${i + 1}`} />
                </button>
                <figcaption>Вариант {i + 1}</figcaption>
              </figure>
            ))}
          </div>
          <p className={styles.cutoutHint}>Выберите вариант для обложки. Остальные останутся под фото — их можно поставить позже.</p>
        </> : <>
          <div className={styles.aiIntro}>
            <img src={full(source)} alt="Ваше фото" />
            <div>
              <p>Нейросеть нарисует вас 3D-персонажами из игры: лица, причёски и одежда останутся вашими, фон уберём.</p>
              <p>Получится несколько вариантов на выбор. Создать персонажей можно <b>один раз</b>; если не получится — попытка не спишется.</p>
            </div>
          </div>
          <label className={styles.aiConsent}>
            <input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} />
            <span>
              Согласен(на), что фото будет передано для обработки нейросетью сервису ProxyAPI и компании Google (США).
              Подробнее — в <Link href="/privacy" target="_blank">политике конфиденциальности</Link>.
            </span>
          </label>
        </>}

        <div className={styles.cutoutFooter}>
          {busy ? null : images.length ? <>
            <button type="button" onClick={() => setOpen(false)}>Позже</button>
            <button type="button" onClick={() => apply(picked || images[0])}>Поставить на обложку</button>
          </> : <>
            <button type="button" onClick={() => setOpen(false)}>Отмена</button>
            <button type="button" onClick={start} disabled={!consent}>Создать персонажей</button>
          </>}
        </div>
      </div>
    </div>, document.body)}
  </>;
}
