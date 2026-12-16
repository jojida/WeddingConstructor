'use client';
import { useEffect, useRef, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import { planPriceDue } from '@/lib/plans';
import { PLANS, LEGAL, ALL_TEMPLATES } from '@/lib/constants';
import { reachGoal, GOAL } from '@/lib/metrika';
import { ownPlace } from '@/lib/own-place';
import { forgetPromo, savedPromo } from '@/lib/promo-link';
import { Check, CreditCard, Gift, Heart } from 'lucide-react';
import styles from './page.module.css';
import card from '@/components/PlanCard.module.css';

function PaymentContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, loading: authLoading } = useAuthStore();
  const inviteId = searchParams.get('id') || '';
  /* Тестовый аккаунт владельца: касса не вызывается, тариф переключается
     сколько угодно раз — в том числе у уже опубликованного сайта. */
  const isFree = !!user?.free;

  const [selectedPlan, setSelectedPlan] = useState(PLANS.some(p => p.id === searchParams.get('plan')) ? searchParams.get('plan')! : 'premium');
  const [loading, setLoading] = useState(false);
  const [invite, setInvite] = useState<any>(null);
  const [place, setPlace] = useState<{ venue: string; address: string } | null>(null);
  const [placeError, setPlaceError] = useState(false);
  const [promoInput, setPromoInput] = useState('');
  const [promo, setPromo] = useState<{ code: string; percent: number } | null>(null);
  const [promoChecking, setPromoChecking] = useState(false);

  useEffect(() => {
    if (!inviteId || !user) return;
    let cancelled = false;
    api.get(`/api/invites/${inviteId}`)
      .then(res => {
        if (cancelled) return;
        setInvite(res.data);
        /* Бесплатный тариф прячет в редакторе блок «Место», поэтому при переходе
           на платный место и адрес часто пустые или остались из примера шаблона.
           Спрашиваем их здесь же: в редакторе блок откроется только после оплаты,
           а с примером гости увидели бы чужой адрес. Своё значение подставляем,
           пример — нет. Форма не сбрасывается, если приглашение загрузится заново. */
        const { venue, address } = ownPlace(res.data);
        if (!venue || !address) setPlace(prev => prev || { venue, address });
        if (!searchParams.get('plan') && (res.data.status === 'paid' || res.data.status === 'published')) {
          setSelectedPlan(res.data.plan === 'premium' || res.data.plan === 'maximum' ? 'maximum' : 'premium');
        }
      })
      .catch(() => { if (!cancelled) toast.error('Приглашение не найдено'); });
    return () => { cancelled = true; };
  }, [inviteId, searchParams, user]);

  /* Код из партнёрской ссылки ?promo= (lib/promo-link.ts) подставляем и проверяем
     сами, без всплывающих сообщений: о скидке скажет строка под полем промокода.
     Код, которого больше нет на сервере, забываем, чтобы не предлагать его снова. */
  const autoPromoRef = useRef(false);
  useEffect(() => {
    if (!user || isFree || autoPromoRef.current) return;
    autoPromoRef.current = true;
    const code = savedPromo();
    if (!code) return;
    setPromoInput(code);
    api.get(`/api/payment/promo/${encodeURIComponent(code)}`)
      .then(res => setPromo(res.data))
      .catch(err => {
        if (err.response?.status === 404) forgetPromo();
        setPromoInput(prev => (prev === code ? '' : prev));
      });
  }, [user, isFree]);

  const applyPromo = async () => {
    const code = promoInput.trim();
    if (!code) return;
    setPromoChecking(true);
    try {
      const res = await api.get(`/api/payment/promo/${encodeURIComponent(code)}`);
      setPromo(res.data);
      toast.success(`Промокод применён: −${res.data.percent}%`);
    } catch (err: any) {
      setPromo(null);
      toast.error(err.response?.data?.error || 'Промокод не найден');
    } finally {
      setPromoChecking(false);
    }
  };

  // Цена с учётом промокода — как её посчитает бэкенд
  const priceWithPromo = (price: number) =>
    promo ? Math.round(price * 100 * (100 - promo.percent) / 100) / 100 : price;

  const published = invite?.status === 'paid' || invite?.status === 'published';
  const currentPrice = published ? PLANS.find(p => p.id === invite?.plan)?.price ?? 0 : 0;
  const selectedPrice = PLANS.find(p => p.id === selectedPlan)?.price ?? 0;
  const due = isFree ? 0 : priceWithPromo(planPriceDue(selectedPlan, invite?.plan, published));
  const freePublication = selectedPlan === 'free' || isFree;
  const alreadyConnected = published && invite?.plan === selectedPlan && !isFree;
  const askPlace = !!place && !freePublication && !alreadyConnected;
  const placeMissing = !!place && (!place.venue.trim() || !place.address.trim());
  // Шаблон в целях тарифа — видно, с каким шаблоном выбирают «Бесплатный» и идут платить
  const templateName = ALL_TEMPLATES.find(t => t.id === invite?.templateId)?.name || invite?.templateId || '';
  /* Списка «что гости не увидят» при выборе «Бесплатного» здесь нет (был с 17.10.26):
     с ним публиковали вдвое реже — 22 из 30 вошедших за 10–17.10 против 6 из 16 за
     24–27.10, — а платить чаще не стали. Он остаётся на странице «Сайт опубликован»:
     там он предлагает доплатить и не мешает опубликовать. */

  // Выбор «Бесплатного» — шаг воронки: по умолчанию выбран «Премиум», так что
  // это осознанный выбор.
  const choosePlan = (id: string) => {
    if (id === 'free' && selectedPlan !== 'free') reachGoal(GOAL.planFree, { template: templateName });
    setSelectedPlan(id);
  };

  const handlePay = async () => {
    if (!inviteId) return;
    // Цель — само нажатие: попытку видно, даже если до кассы не дошли.
    // Бесплатная публикация — не оплата: своя цель засчитывается на странице
    // успеха, когда сайт действительно опубликован.
    if (!freePublication && !alreadyConnected) reachGoal(GOAL.paymentStart, { plan: selectedPlan, template: templateName });
    let placePatch: { venue: string; venueAddress: string } | null = null;
    if (askPlace && place) {
      const venue = place.venue.trim();
      const venueAddress = place.address.trim();
      if (!venue || !venueAddress) {
        setPlaceError(true);
        document.getElementById(venue ? 'pay-address' : 'pay-venue')?.focus();
        return;
      }
      if (venue !== (invite?.venue || '').trim() || venueAddress !== (invite?.venueAddress || '').trim()) {
        placePatch = { venue, venueAddress };
      }
    }
    setLoading(true);
    try {
      if (placePatch) {
        // Сохраняем до создания платежа: после оплаты сайт сразу открыт гостям.
        // Метку карты (customData.mapPoint) не трогаем — для другого адреса
        // карта её не берёт и ищет адрес сама (assets/venue-map.js).
        try {
          await api.put(`/api/invites/${inviteId}`, placePatch);
        } catch (err: any) {
          toast.error(err.response?.data?.error || 'Не удалось сохранить место. Попробуйте ещё раз.');
          return;
        }
        const saved = placePatch;
        setInvite((prev: any) => ({ ...prev, ...saved }));
      }
      const res = await api.post('/api/payment/create', {
        inviteId,
        plan: selectedPlan,
        ...(promo ? { promoCode: promo.code } : {}),
      });
      if (res.data.devMode || res.data.alreadyPaid || res.data.free) {
        if (res.data.message) toast.success(res.data.message);
        router.push(res.data.redirectUrl || `/payment/success?id=${inviteId}&plan=${selectedPlan}`);
      } else if (res.data.paymentUrl) {
        window.location.href = res.data.paymentUrl;
      } else {
        toast.error('Платёж не создан. Попробуйте ещё раз или обратитесь в поддержку.');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Ошибка оплаты');
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) return <div className={styles.center}>Загрузка…</div>;

  if (!user) return (
    <div className={styles.center}>
      <p>Необходима авторизация. <Link href="/auth">Войти</Link></p>
    </div>
  );

  return (
    <div className={styles.page}>
      <div className={styles.bg} />
      <div className={styles.container}>
        <Link href={inviteId ? `/editor?id=${inviteId}` : '/dashboard'} className={styles.back}>← Вернуться к редактору</Link>
        
        <div className={styles.header}>
          <div className={styles.logo}>✦ WeddingCraft</div>
          <h1 className={styles.title}>
            {PLANS.length > 1 ? <>Выберите <em className={styles.titleAccent}>тариф</em></> : 'Публикация сайта'}
          </h1>
          <p className={styles.subtitle}>
            {isFree
              ? 'Тестовый аккаунт: публикация без оплаты'
              : 'Публикуйте бесплатно или выберите тариф с дополнительными возможностями'}
          </p>
        </div>

        {invite && (
          <div className={styles.invitePreview}>
            <Heart className={styles.inviteIcon} size={16} strokeWidth={2} aria-hidden="true" />
            <span className={styles.inviteName}>
              {invite.groomName && invite.brideName
                ? `${invite.groomName} & ${invite.brideName}`
                : 'Ваше приглашение'}
            </span>
          </div>
        )}

        <div role="radiogroup" aria-label="Тариф сайта" className={`${styles.plans} ${PLANS.length === 1 ? styles.plansSingle : ''}`}>
          {/* Карточки — как в блоке цен на главной (components/PlanCard.module.css),
              вместо кнопки — отметка выбора */}
          {PLANS.map(plan => {
            const selected = selectedPlan === plan.id;
            const unavailable = published && !isFree && plan.price < currentPrice;
            // Платный тариф начинается со строки «Всё из …» — она становится заголовком списка
            const [first, ...rest] = plan.features;
            const inherits = first.startsWith('Всё из');
            return (
              <div
                key={plan.id}
                id={`plan-${plan.id}`}
                className={`${card.card} ${styles.plan} ${selected ? styles.planActive : ''} ${unavailable ? styles.planUnavailable : ''}`}
                data-tone={plan.price === 0 ? 'free' : plan.popular ? 'popular' : 'max'}
                role="radio" aria-checked={selected} aria-label={`Тариф «${plan.name}», ${plan.price} рублей`}
                aria-disabled={unavailable}
                tabIndex={unavailable ? -1 : 0}
                onKeyDown={e => { if ((e.key === 'Enter' || e.key === ' ') && !unavailable) { e.preventDefault(); choosePlan(plan.id); } }}
                onClick={() => { if (!unavailable) choosePlan(plan.id); }}
              >
                <div className={styles.planTop}>
                  <span className={card.planChip}>{plan.badge || 'Старт'}</span>
                  <span className={styles.radio} aria-hidden="true">
                    {selected && <Check size={15} strokeWidth={2.6} />}
                  </span>
                </div>
                <div className={card.planName}>{plan.name}</div>
                <div className={card.planPrice}>
                  {plan.price.toLocaleString('ru-RU')}<span className={card.planCurrency}>&nbsp;₽</span>
                </div>
                <div className={card.planPeriod}>{plan.period}</div>
                <div className={card.planIncl}>
                  <p className={card.planInclTitle}>{inherits ? `${first}, а также` : 'Что входит'}</p>
                  <ul className={card.planFeatures}>
                    {(inherits ? rest : plan.features).map(f => (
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

        {askPlace && place && (
          <div className={styles.place}>
            <div className={styles.placeTitle}>Где пройдёт свадьба?</div>
            <p className={styles.placeHint}>
              С платным тарифом в приглашении появятся место, адрес и карта. Потом их можно поменять в редакторе.
            </p>
            <div className={styles.placeFields}>
              <label className={styles.placeLabel} htmlFor="pay-venue">
                Место
                <input id="pay-venue" className="input-field" placeholder="Например, «Артурс Спа Отель»" maxLength={50}
                  value={place.venue} aria-invalid={placeError && !place.venue.trim()}
                  aria-describedby={placeError && placeMissing ? 'pay-place-error' : undefined}
                  onChange={e => setPlace({ ...place, venue: e.target.value })} />
              </label>
              <label className={styles.placeLabel} htmlFor="pay-address">
                Адрес
                <input id="pay-address" className="input-field" placeholder="Город, улица, дом" maxLength={90}
                  value={place.address} aria-invalid={placeError && !place.address.trim()}
                  aria-describedby={placeError && placeMissing ? 'pay-place-error' : undefined}
                  onChange={e => setPlace({ ...place, address: e.target.value })} />
              </label>
            </div>
            {placeError && placeMissing && (
              <p id="pay-place-error" role="alert" className={styles.placeError}>
                Укажите место и адрес — по ним гости найдут, куда ехать
              </p>
            )}
          </div>
        )}

        <div style={{ display: freePublication || alreadyConnected ? 'none' : 'flex', gap: 8, justifyContent: 'center', alignItems: 'center', margin: '18px 0 22px', flexWrap: 'wrap' }}>
          <input
            id="promo-input"
            className="input-field"
            type="text"
            placeholder="Промокод (если есть)"
            value={promoInput}
            onChange={e => { setPromoInput(e.target.value.toUpperCase()); if (promo) setPromo(null); }}
            style={{ maxWidth: 200 }}
          />
          <button
            type="button"
            onClick={applyPromo}
            disabled={promoChecking || !promoInput.trim()}
            className="btn-outline"
            style={{ padding: '0 20px', alignSelf: 'stretch', opacity: promoInput.trim() ? 1 : 0.5 }}
          >
            {promoChecking ? 'Проверка…' : promo ? `−${promo.percent}% ✓` : 'Применить'}
          </button>
        </div>

        <div className={styles.payBtn}>
          <button id="pay-button" className={`btn-primary ${styles.payButton}`} onClick={handlePay} disabled={loading || !invite || (published && !isFree && selectedPrice < currentPrice)}>
            {loading
              ? (freePublication ? 'Публикуем…' : 'Перенаправление...')
              : alreadyConnected ? 'Тариф уже подключён — открыть сайт'
              : freePublication
                ? 'Опубликовать бесплатно'
                : `${published ? 'Доплатить' : 'Оплатить'} ${due.toLocaleString('ru-RU')} ₽`}
          </button>
          {promo && !freePublication && !alreadyConnected && (
            <p className={styles.payNote} style={{ color: '#2e7d32' }}>
              Промокод {promo.code}: скидка {promo.percent}% применена
            </p>
          )}
          {freePublication ? (
            <>
              <p className={styles.payNote}>
                {isFree
                  ? <><Gift className={styles.noteIcon} size={14} aria-hidden="true" />Тестовый аккаунт: сайт публикуется сразу.</>
                  : 'Сайт публикуется бесплатно и работает бессрочно. Платные функции можно подключить позже.'}
              </p>
            </>
          ) : (
            <>
              <p className={styles.payNote}>
                <CreditCard className={styles.noteIcon} size={14} aria-hidden="true" />Оплата через ЮKassa: банковские карты, СБП, SberPay
              </p>
              <p className={styles.payNote} style={{ marginTop: 6 }}>
                Сайт публикуется сразу после оплаты и работает бессрочно — без продлений и подписок.
              </p>
              <p className={styles.payNote} style={{ marginTop: 4 }}>
                Правки после публикации бесплатны и не ограничены: меняйте дату, место, программу, тексты, фото
                и музыку — гости увидят их сразу, ссылка не меняется. Имена после публикации не меняются.
              </p>
            </>
          )}
          <p className={styles.payNote} style={{ marginTop: 4 }}>
            Вопросы? <a href="mailto:support@weddingcraft.ru" style={{ textDecoration: 'underline' }}>support@weddingcraft.ru</a> — отвечаем быстро
          </p>
          {!freePublication && !alreadyConnected && (
            <>
              <p className={styles.payNote} style={{ marginTop: 4 }}>
                Нажимая «Оплатить», вы принимаете <Link href="/oferta" style={{ textDecoration: 'underline' }}>условия оферты</Link> и{' '}
                <Link href="/privacy" style={{ textDecoration: 'underline' }}>политику конфиденциальности</Link>
              </p>
              {/* Покупатель должен видеть, кому платит, прямо на экране оплаты. */}
              <p className={styles.payNote} style={{ marginTop: 10 }}>
                Получатель платежа: {LEGAL.sellerStatus} {LEGAL.sellerName},{' '}
                ИНН {LEGAL.sellerInn}{LEGAL.sellerOgrnip ? `, ОГРНИП ${LEGAL.sellerOgrnip}` : ''}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function PaymentPage() {
  return (
    <Suspense fallback={<div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>Загрузка...</div>}>
      <PaymentContent />
    </Suspense>
  );
}
