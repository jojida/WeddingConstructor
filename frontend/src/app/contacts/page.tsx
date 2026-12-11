import type { Metadata } from 'next';
import Link from 'next/link';
import { LEGAL, SITE_URL } from '@/lib/constants';
import { socialMeta } from '@/lib/social-meta';
import ContactForm from '@/components/ContactForm';
import styles from '../legal.module.css';

const DESCRIPTION = 'Контакты сервиса WeddingCraft: Москва, работаем по России и странам СНГ. Поддержка по email, реквизиты ИП.';

export const metadata: Metadata = {
  title: 'Контакты',
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/contacts` },
  ...socialMeta('/contacts', 'Контакты — WeddingCraft', DESCRIPTION),
};

export default function ContactsPage() {
  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <Link href="/" className={styles.back}>← На главную</Link>
        <h1 className={styles.title}>Контакты</h1>

        <p>
          Поможем с приглашением, оплатой и настройками сайта. Напишите нам на почту.
        </p>

        <h2>Где мы работаем</h2>
        <p>Мы в Москве. Сервис доступен онлайн по России и странам СНГ.</p>

        <h2>Поддержка</h2>
        <p>
          E-mail: <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>
        </p>

        <h2 id="feedback">Написать нам</h2>
        <ContactForm />

        <div className={styles.requisites}>
          <p><strong>Реквизиты</strong></p>
          <p>{LEGAL.sellerName}</p>
          <p>Статус: {LEGAL.sellerStatus}</p>
          <p>ИНН: {LEGAL.sellerInn}</p>
          {LEGAL.sellerOgrnip && <p>ОГРНИП: {LEGAL.sellerOgrnip}</p>}
          <p>Регион регистрации: г. Москва</p>
          <p>Сайт: {SITE_URL}</p>
        </div>

        <p>
          <Link href="/oferta">Публичная оферта</Link> · <Link href="/privacy">Политика конфиденциальности</Link>
        </p>
      </div>
    </div>
  );
}
