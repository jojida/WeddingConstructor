'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import api from '@/lib/api';
import { readAuthToken } from '@/lib/browser-storage';
import styles from './SupportWidget.module.css';

/* Плавающая кнопка-персонаж «Гули» слева внизу всех страниц сайта, кроме сайтов-приглашений, демо, редактора и студии.
   Оценка уходит ботом владельцу в Telegram (routes/feedback.ts). Вопросы — чат: routes/support.ts; сначала отвечает
   ИИ-гид Гули (lib/guide.ts), не справился или попросили человека — зовёт оператора, владелец отвечает в Telegram
   реплаем, ответ появляется здесь; идеи сразу уходят владельцу. Переписка хранится в базе, id цепочки — в localStorage
   (вошедшему — по аккаунту), пока посетитель не завершит чат после ответа.
   Картинка персонажа — public/support/mascot.webp (подменяется файлом того же имени). */
const SHOW_ON = new Set(['', 'auth', 'blog', 'contacts', 'dashboard', 'oferta', 'payment', 'privacy', 'rassadka-gostey-na-svadbu', 'review', 'templates']);
const SHOW = (p: string) => SHOW_ON.has(p.split('/')[1] || '');
const MASCOT = '/support/mascot.webp';
const NAME = 'Гули';
const THREAD_KEY = 'wc_support_thread';
const SEEN_KEY = 'wc_support_seen';
type View = 'menu' | 'chat' | 'thanks';
type Msg = { id: string; fromOwner: boolean; bot?: boolean; text: string; at: string };

const store = {
  get: (k: string) => { try { return window.localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string | null) => { try { if (v === null) window.localStorage.removeItem(k); else window.localStorage.setItem(k, v); } catch { /* приватный режим */ } },
};

function errorText(e: unknown): string {
  const t = (e as { response?: { data?: { error?: unknown } } })?.response?.data?.error;
  return typeof t === 'string' && t ? t : 'Не получилось отправить. Попробуйте ещё раз';
}

export default function SupportWidget() {
  const path = usePathname();
  const show = SHOW(path || '');
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>('menu');
  const [kind, setKind] = useState<'help' | 'idea'>('help');
  const [thread, setThread] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [human, setHuman] = useState(false);
  const [seen, setSeen] = useState(0);
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const bodyRef = useRef<HTMLDivElement>(null);

  const apply = useCallback((id: string | null, list: Msg[], withHuman = false) => {
    setThread(id); setMsgs(list); setHuman(withHuman); store.set(THREAD_KEY, id);
  }, []);
  const load = useCallback(async () => {
    const id = store.get(THREAD_KEY);
    if (!id && !readAuthToken()) return;
    try {
      const { data } = await api.get('/api/support/thread', { params: id ? { id } : {} });
      apply(data.thread ?? null, data.messages ?? [], !!data.human);
    } catch { /* сеть пропала — оставляем что есть */ }
  }, [apply]);

  useEffect(() => { setSeen(Number(store.get(SEEN_KEY)) || 0); }, []);
  useEffect(() => {
    if (!show) return;
    load();
    const t = setInterval(() => { if (!document.hidden) load(); }, open && view === 'chat' ? 10_000 : 60_000);
    return () => clearInterval(t);
  }, [show, open, view, load]);

  const last = msgs[msgs.length - 1];
  const lastAt = last ? Date.parse(last.at) : 0;
  const unread = !!last?.fromOwner && lastAt > seen && !(open && view === 'chat');
  useEffect(() => {
    if (open && view === 'chat' && lastAt > seen) { setSeen(lastAt); store.set(SEEN_KEY, String(lastAt)); }
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight });
  }, [open, view, lastAt, seen, msgs.length]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!show) return null;

  const go = (v: View, k: 'help' | 'idea' = 'help') => { setView(v); setKind(k); setError(''); };
  const toggle = () => { setOpen(!open); if (!open) go(msgs.length ? 'chat' : 'menu'); };
  const rate = async (stars: number) => {
    setBusy(true); setError('');
    try { await api.post('/api/feedback', { kind: 'rating', rating: stars }); setView('thanks'); }
    catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  };
  const send = async (text: string, operator = false) => {
    setBusy(true); setError('');
    try {
      const { data } = await api.post('/api/support/messages', { thread, text, kind, website, operator });
      apply(data.thread ?? null, data.messages ?? [], !!data.human); setMessage('');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };
  const submit = (e: React.FormEvent) => { e.preventDefault(); send(message); };
  // Без ответа переписка остаётся (посетитель вернётся — увидит ответ); после ответа чат закрывается совсем.
  const finish = async () => {
    try {
      const { data } = await api.post('/api/support/close', { thread });
      if (data.closed) { apply(null, [], false); go('menu'); }
    } catch { /* не страшно: чат просто останется */ }
    setOpen(false);
  };
  const waiting = !!last && !last.fromOwner; // ждёт человека: гид отвечает сразу

  return (
    <>
      {open && (
        <div className={`${styles.panel} ${view === 'chat' ? styles.panelChat : ''}`} role="dialog" aria-label={`Связаться с нами — ${NAME}`}>
          <button type="button" className={styles.close} aria-label="Закрыть" onClick={() => setOpen(false)}>×</button>

          {view === 'menu' && (
            <>
              <div className={styles.gHead}>
                <span className={styles.gAvatar}><img className={styles.avatar} src={MASCOT} alt="" /></span>
                <div>
                  <div className={styles.gName}>{NAME}</div>
                  <div className={styles.gRole}>Ваш помощник по приглашениям</div>
                </div>
              </div>
              <img className={styles.gHero} src={MASCOT} alt="" />
              <h2 className={styles.title}>Привет, я {NAME}!</h2>
              <p className={styles.gLead}>Мы на связи и готовы ответить на любые вопросы.</p>
              <button type="button" className={styles.help} onClick={() => go('chat', 'help')}>
                <span className={styles.helpIcon} aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3C6.5 3 2 6.6 2 11c0 2.4 1.3 4.5 3.4 6L4.5 21l4.2-2.2c1 .3 2.1.4 3.3.4 5.5 0 10-3.6 10-8s-4.5-8-10-8z" /></svg>
                </span>
                <span>
                  <span className={styles.helpTitle}>Нужна помощь</span>
                  <span className={styles.helpSub}>Спросите — отвечу сразу</span>
                </span>
              </button>
              <button type="button" className={styles.idea} onClick={() => go('chat', 'idea')}>💡 Предложите новую идею</button>
              <p className={styles.rate}>Оцените наш конструктор</p>
              <div className={styles.stars}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" className={styles.star} aria-label={`${n} из 5`} disabled={busy} onClick={() => rate(n)}>★</button>
                ))}
              </div>
              {error && <p className={styles.error} role="alert">{error}</p>}
            </>
          )}

          {view === 'chat' && (
            <form className={styles.chat} onSubmit={submit}>
              <div className={styles.chatHead}>
                <button type="button" className={styles.chatBack} aria-label="Назад" onClick={() => go('menu')}>←</button>
                <span className={styles.gAvatar}><img className={styles.avatar} src={MASCOT} alt="" /></span>
                <div>
                  <div className={styles.gName}>{NAME}</div>
                  <div className={styles.chatSub}>Отвечаем здесь, в чате</div>
                </div>
              </div>
              <div className={styles.chatBody} ref={bodyRef} aria-live="polite">
                <div className={styles.msg}>
                  <span className={styles.chatBodyAvatar}><img className={styles.avatar} src={MASCOT} alt="" /></span>
                  <div className={styles.bubble}>
                    {kind === 'idea'
                      ? 'Расскажите, чего не хватает в конструкторе, — мы читаем каждую идею.'
                      : `Здравствуйте! Это ${NAME}. Спросите что угодно о сайте — отвечу сразу, а если не смогу, позову оператора.`}
                  </div>
                </div>
                {msgs.map((m) => m.fromOwner ? (
                  <div className={styles.msg} key={m.id}>
                    <span className={styles.chatBodyAvatar}><img className={styles.avatar} src={MASCOT} alt="" /></span>
                    <div className={styles.bubble}>
                      {!m.bot && <span className={styles.who}>Оператор</span>}
                      {m.text}
                    </div>
                  </div>
                ) : (
                  <div className={`${styles.msg} ${styles.msgMine}`} key={m.id}><div className={styles.bubbleMine}>{m.text}</div></div>
                ))}
                {busy && (
                  <div className={styles.msg} aria-label="Гули печатает">
                    <span className={styles.chatBodyAvatar}><img className={styles.avatar} src={MASCOT} alt="" /></span>
                    <div className={`${styles.bubble} ${styles.typing}`}><i /><i /><i /></div>
                  </div>
                )}
                {waiting && !busy && <p className={styles.note}>Получили сообщение. Оператор ответит здесь: окно можно закрыть, переписка сохранится.</p>}
              </div>
              <div className={styles.pills}>
                <button type="button" className={styles.pill} onClick={() => go('menu')}>Оценить</button>
                {kind === 'help' && !human && msgs.length > 0 && <button type="button" className={styles.pill} disabled={busy} onClick={() => send(message, true)}>Позвать оператора</button>}
                <button type="button" className={styles.pill} onClick={finish}>Завершить чат</button>
              </div>
              <div className={styles.chatFoot}>
                <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website}
                  onChange={(e) => setWebsite(e.target.value)} style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, opacity: 0 }} />
                {error && <p className={styles.error} role="alert">{error}</p>}
                <div className={styles.chatRow}>
                  <input className={styles.chatInput} value={message} maxLength={2000} required disabled={busy} aria-label="Сообщение"
                    placeholder={kind === 'idea' ? 'Новая идея:' : 'Ваш вопрос'} onChange={(e) => setMessage(e.target.value)} />
                  <button type="submit" className={styles.chatSend} disabled={busy} aria-label="Отправить">{busy ? '…' : '➜'}</button>
                </div>
              </div>
            </form>
          )}

          {view === 'thanks' && <p className={styles.thanks} role="status">Спасибо за оценку!</p>}
        </div>
      )}
      <button type="button" className={styles.fab} aria-label={open ? 'Закрыть окно связи' : `Связаться с нами — ${NAME}`} aria-expanded={open} onClick={toggle}>
        <span className={styles.face} aria-hidden="true"><img src={MASCOT} alt="" /></span>
        <span className={styles.bubbleBadge} aria-hidden="true"><i /><i /><i /></span>
        {unread && <span className={styles.unread} role="status" aria-label="Есть ответ" />}
      </button>
    </>
  );
}
