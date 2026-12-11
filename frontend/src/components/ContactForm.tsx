'use client';
import { useState } from 'react';
import api from '@/lib/api';
import styles from './ReviewCard.module.css';

/* Форма «Написать нам» на /contacts: сообщение уходит ботом владельцу в Telegram (backend/src/routes/feedback.ts).
   Поле website скрыто от людей — ловушка для ботов. Стили общие с карточкой отзыва. */
export default function ContactForm() {
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.post('/api/feedback', { name, contact, message, website });
      setSent(true);
    } catch (err) {
      const text = (err as { response?: { data?: { error?: unknown } } })?.response?.data?.error;
      setError(typeof text === 'string' && text ? text : 'Не получилось отправить. Попробуйте ещё раз');
    } finally {
      setBusy(false);
    }
  };

  if (sent) return <p role="status">Спасибо! Сообщение отправлено, ответим как можно скорее.</p>;

  return (
    <form className={styles.form} onSubmit={submit}>
      <label className={styles.field}>Имя
        <input className={styles.input} value={name} maxLength={80} autoComplete="name" onChange={(e) => setName(e.target.value)} />
      </label>
      <label className={styles.field}>Как вам ответить: почта или Telegram
        <input className={styles.input} value={contact} maxLength={120} required placeholder="you@mail.ru или @username" onChange={(e) => setContact(e.target.value)} />
      </label>
      <label className={styles.field}>Сообщение
        <textarea className={styles.input} value={message} maxLength={2000} rows={5} required minLength={5} onChange={(e) => setMessage(e.target.value)} />
      </label>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website}
        onChange={(e) => setWebsite(e.target.value)} style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, opacity: 0 }} />
      {error && <p role="alert" style={{ color: '#a03030', margin: 0 }}>{error}</p>}
      <div className={styles.actions}>
        <button type="submit" className={styles.primary} disabled={busy}>{busy ? 'Отправляем…' : 'Отправить'}</button>
      </div>
    </form>
  );
}
