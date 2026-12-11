'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import api from '@/lib/api';
import styles from './SupportWidget.module.css';

/* Плавающая кнопка «Связаться с нами» слева внизу маркетинговых страниц (не на сайтах-приглашениях и не в редакторе).
   Всё уходит ботом владельцу в Telegram — backend/src/routes/feedback.ts (kind: help | idea | rating). */
const SHOW = (p: string) => p === '/' || p === '/contacts' || p === '/templates' || p.startsWith('/blog');
type View = 'menu' | 'help' | 'idea' | 'thanks';

function errorText(e: unknown): string {
  const t = (e as { response?: { data?: { error?: unknown } } })?.response?.data?.error;
  return typeof t === 'string' && t ? t : 'Не получилось отправить. Попробуйте ещё раз';
}

export default function SupportWidget() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>('menu');
  const [contact, setContact] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!SHOW(path || '')) return null;

  const toggle = () => { setOpen(!open); if (!open) { setView('menu'); setError(''); } };
  const post = async (body: Record<string, unknown>) => {
    setBusy(true); setError('');
    try {
      await api.post('/api/feedback', body);
      setView('thanks'); setMessage('');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    post({ kind: view, contact, message, website });
  };

  return (
    <>
      {open && (
        <div className={`${styles.panel} ${view === 'help' || view === 'idea' ? styles.panelChat : ''}`} role="dialog" aria-label="Связаться с нами">
          <button type="button" className={styles.close} aria-label="Закрыть" onClick={() => setOpen(false)}>×</button>
          {view === 'menu' && (
            <>
              <h2 className={styles.title}>Мы на связи и готовы ответить на любые вопросы.</h2>
              <button type="button" className={styles.help} onClick={() => setView('help')}>
                <span className={styles.helpIcon} aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3C6.5 3 2 6.6 2 11c0 2.4 1.3 4.5 3.4 6L4.5 21l4.2-2.2c1 .3 2.1.4 3.3.4 5.5 0 10-3.6 10-8s-4.5-8-10-8z"/></svg>
                </span>
                <span>
                  <span className={styles.helpTitle}>Нужна помощь</span>
                  <span className={styles.helpSub}>Ответим в Telegram или на почту</span>
                </span>
              </button>
              <button type="button" className={styles.idea} onClick={() => setView('idea')}>💡 Предложите новую идею</button>
              <p className={styles.rate}>Оцените наш конструктор</p>
              <div className={styles.stars}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" className={styles.star} aria-label={`${n} из 5`} disabled={busy} onClick={() => post({ kind: 'rating', rating: n })}>★</button>
                ))}
              </div>
              {error && <p className={styles.error} role="alert">{error}</p>}
            </>
          )}
          {(view === 'help' || view === 'idea') && (
            <form className={styles.chat} onSubmit={submit}>
              <div className={styles.chatHead}>
                <button type="button" className={styles.chatBack} aria-label="Назад" onClick={() => { setView('menu'); setError(''); }}>←</button>
                <div>
                  <div className={styles.chatTitle}>Поддержка</div>
                  <div className={styles.chatSub}>Ответим в Telegram или на почту</div>
                </div>
              </div>
              <div className={styles.chatBody}>
                <div className={styles.bubble}>
                  {view === 'help'
                    ? 'Здравствуйте! Рады помочь вам с WeddingCraft. Напишите ваш вопрос или просьбу и оставьте, куда ответить.'
                    : 'Здравствуйте! Расскажите, чего не хватает в конструкторе, — мы читаем каждую идею. Оставьте, куда ответить.'}
                </div>
              </div>
              <div className={styles.pills}>
                <button type="button" className={styles.pill} onClick={() => { setView('menu'); setError(''); }}>Оценить</button>
                <button type="button" className={styles.pill} onClick={() => setOpen(false)}>Завершить чат</button>
              </div>
              <div className={styles.chatFoot}>
                <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website}
                  onChange={(e) => setWebsite(e.target.value)} style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, opacity: 0 }} />
                {error && <p className={styles.error} role="alert">{error}</p>}
                <input className={styles.chatInput} value={contact} maxLength={120} required aria-label="Как вам ответить" placeholder="Почта или @telegram для ответа" onChange={(e) => setContact(e.target.value)} />
                <div className={styles.chatRow}>
                  <input className={styles.chatInput} value={message} maxLength={2000} required minLength={5} aria-label="Сообщение"
                    placeholder={view === 'idea' ? 'Новая идея:' : 'Ваш вопрос'} onChange={(e) => setMessage(e.target.value)} />
                  <button type="submit" className={styles.chatSend} disabled={busy} aria-label="Отправить">{busy ? '…' : '➜'}</button>
                </div>
              </div>
            </form>
          )}
          {view === 'thanks' && <p className={styles.thanks} role="status">Спасибо! Получили — ответим как можно скорее, если вы оставили контакт.</p>}
        </div>
      )}
      <button type="button" className={styles.fab} aria-label={open ? 'Закрыть окно связи' : 'Связаться с нами'} aria-expanded={open} onClick={toggle}>
        <span className={styles.face} aria-hidden="true">
          <svg viewBox="0 0 64 64">
            <circle cx="32" cy="9" r="8" fill="#f6b73c" stroke="#8a4b13" strokeWidth="1.6" />
            <ellipse cx="32" cy="38" rx="21" ry="20" fill="#ffe2cc" stroke="#8a4b13" strokeWidth="1.6" />
            <path d="M10.5 36C9 19 20 11 32 11s23 8 21.500 25C48 27.500 40 24 32 24s-16 3.500-21.500 12z" fill="#f6b73c" stroke="#8a4b13" strokeWidth="1.6" strokeLinejoin="round" />
            <ellipse cx="24" cy="40" rx="3.200" ry="4.200" fill="#3b1d12" />
            <ellipse cx="40" cy="40" rx="3.200" ry="4.200" fill="#3b1d12" />
            <circle cx="25.200" cy="38.400" r="1.200" fill="#fff" />
            <circle cx="41.200" cy="38.400" r="1.200" fill="#fff" />
            <ellipse cx="17" cy="46" rx="3.600" ry="2.200" fill="#ff8fa3" opacity=".7" />
            <ellipse cx="47" cy="46" rx="3.600" ry="2.200" fill="#ff8fa3" opacity=".7" />
            <path d="M28 48q4 4.500 8 0" fill="#c2455a" stroke="#8a4b13" strokeWidth="1.400" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M43 9l1.500 3 3 .5-2.200 2.200.5 3.100-2.800-1.500-2.800 1.500.5-3.100-2.200-2.200 3-.5z" fill="#ff8fa3" stroke="#8a4b13" strokeWidth="1" strokeLinejoin="round" />
          </svg>
        </span>
        <span className={styles.bubbleBadge} aria-hidden="true"><i /><i /><i /></span>
      </button>
    </>
  );
}
