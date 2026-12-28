'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useAuthStore } from '@/store/auth';
import styles from './Navbar.module.css';

const navigation = [
  { href: '/templates', label: 'Шаблоны' },
  { href: '/print', label: 'Для печати' },
  { href: '/#how', label: 'Возможности' },
  { href: '/#rsvp', label: 'Анкета для гостей' },
  { href: '/blog', label: 'Статьи' },
  { href: '/#pricing', label: 'Цены' },
];

export default function Navbar() {
  const { user, logout } = useAuthStore();
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    router.push('/');
    setMenuOpen(false);
  };

  return (
    <header className={styles.navbar}>
      <div className={styles.inner}>
        <Link href="/" className={styles.logo}>
          <img src="/brand/logo-mark.svg" alt="" width="31" height="22" style={{ display: 'block' }} />
          WeddingCraft
        </Link>

        <nav className={styles.links} aria-label="Основное меню">
          {navigation.map(({ href, label }) => (
            <Link key={href} href={href} className={styles.link}
              aria-current={pathname === href || pathname.startsWith(href + '/') ? 'page' : undefined}>
              {label}
            </Link>
          ))}
        </nav>

        <div className={styles.actions}>
          {user ? (
            <>
              <Link href="/dashboard" className={styles.btnLogin}>Мои сайты</Link>
              <button onClick={handleLogout} className={styles.btnLogin}>Выйти</button>
            </>
          ) : (
            <>
              <Link href="/auth" className={styles.btnLogin}>Войти</Link>
              <Link href="/templates" className={styles.btnCreate}>Начать</Link>
            </>
          )}
        </div>

        <button className={styles.burger} onClick={() => setMenuOpen(!menuOpen)} aria-label="Меню" aria-expanded={menuOpen}>
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {menuOpen && (
        <nav className={styles.mobileMenu} aria-label="Основное меню">
          {navigation.map(({ href, label }) => (
            <Link key={href} href={href} className={styles.mobileLink} onClick={() => setMenuOpen(false)}>
              {label}
            </Link>
          ))}
          <div className={styles.mobileDivider} />
          {user ? (
            <>
              <Link href="/dashboard" className={styles.mobileLink} onClick={() => setMenuOpen(false)}>Мои сайты</Link>
              <button onClick={handleLogout} className={styles.mobileLink}>Выйти</button>
            </>
          ) : (
            <>
              <Link href="/auth" className={styles.mobileLink} onClick={() => setMenuOpen(false)}>Войти</Link>
              <Link href="/templates" className={styles.mobileBtnCreate} onClick={() => setMenuOpen(false)}>
                Начать создание
              </Link>
            </>
          )}
        </nav>
      )}
    </header>
  );
}
