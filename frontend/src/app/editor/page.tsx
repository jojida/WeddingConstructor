'use client';
import { useEffect, useLayoutEffect, useMemo, useState, useRef, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';
import {
  Save, Eye, Share2, Copy, Type, Sparkles, LayoutGrid, Plus, X, ArrowUp, ArrowDown,
  Mail, DoorOpen, ImageIcon, PenLine, CalendarDays, MapPin, MapIcon, Camera, UtensilsCrossed, Clock,
  Hourglass, Shirt, Heart, ClipboardList, Gem, Music, Users, Landmark, Phone,
  MessageCircle, Baby, Crown, BookOpen,
} from 'lucide-react';
import api from '@/lib/api';
import { readAuthToken, readStorage, writeStorage } from '@/lib/browser-storage';
import { canResumeDraft, readGuestDraft } from '@/lib/editor-draft';
import { isPlanSectionLocked, rsvpVisibleLimit } from '@/lib/plans';
import { isSectionEnabled } from '@/lib/section-visibility';
import { withSketchDemoPhotos } from '@/lib/sketch-demo-photos';
import { withSketchLocation } from '@/lib/sketch-location';
import { withGameDefaults } from '@/lib/game-defaults';
import { useAuthStore } from '@/store/auth';
import { TEMPLATES, ALL_TEMPLATES, templateForNewSite, TEMPLATE_FIELDS, TEMPLATE_DEFAULTS, ICON_SETS, BUILTIN_GALLERY, RSVP_QUESTIONS, PLANS, TemplateField, TemplateSection, ScheduleItem, DrinkOption, ChatMessage, RsvpCustomQ, RSVP_CUSTOM_MAX, templateCustomDefaults, templateMusic, musicLibraryFor, musicTrackByUrl } from '@/lib/constants';
import TemplatePreview from '@/components/TemplatePreview';
import { reachGoal, GOAL } from '@/lib/metrika';
import { ownPlace, quotePlace } from '@/lib/own-place';
import dynamic from 'next/dynamic';
import type { PhotoFrame, PhotoSlot } from './PhotoFrameEditor';
import type { PhotoCutout } from './BackgroundRemovalEditor';
import { DEVICE_OPTIONS, DeviceSwitch, FullPreview, useMediaQuery, useStoredDevice, type FullPreviewMode, type PreviewDevice } from './PreviewDevice';
import SitePreview from './SitePreview';
import EditorBoot, { useEditorBoot } from './EditorBoot';
import TextVariants from './TextVariants';
import SetupStep from './SetupStep';
import { demoInviteData } from '@/lib/demo-invite';
import type { InviteData as PreviewData } from '@/components/TemplatePreview';
import { isUpperCaseText, textVariantsFor } from '@/lib/text-variants';
import styles from './page.module.css';

const AuthModal = dynamic(() => import('@/components/AuthModal'));
const PhotoFrameEditor = dynamic(() => import('./PhotoFrameEditor'));
const BackgroundRemovalEditor = dynamic(() => import('./BackgroundRemovalEditor'));
const AiCharacterEditor = dynamic(() => import('./AiCharacterEditor'));

// ─── Types ───────────────────────────────────────────────────────────────────
export interface InviteData {
  id: string;
  templateId: string;
  groomName: string;
  brideName: string;
  weddingDate: string;
  weddingTime: string;
  venue: string;
  venueAddress: string;
  mapLink: string;
  story: string;
  inviteText: string;
  dressCode: string;
  dressCodeColors: string[];
  dressCodePhoto: string;
  schedule: { time: string; title: string; icon: string }[];
  coverPhoto: string;
  galleryPhotos: string[];
  colorScheme: string;
  musicUrl: string;
  slug: string;
  status: string;
  plan?: string;
  enabledSections: Record<string, boolean>;
  customData: Record<string, any>;
  /** ИИ-персонажи из фото пары — уже созданные варианты («Новый уровень») */
  aiCharacterImages?: string[];
}

const EMPTY: InviteData = {
  id: '', templateId: 'vadimdarya',
  groomName: '', brideName: '',
  weddingDate: '', weddingTime: '15:00',
  venue: '', venueAddress: '', mapLink: '',
  story: '',
  inviteText: 'Приглашаем вас разделить с нами радость нашего свадебного дня!',
  dressCode: 'Пастельные тона',
  dressCodeColors: [], dressCodePhoto: '',
  schedule: [],
  coverPhoto: '', galleryPhotos: [],
  colorScheme: 'warm', musicUrl: '', slug: '', status: 'draft',
  enabledSections: { couple: true, event: true, schedule: true, style: true, gallery: true },
  customData: {},
};

const GUEST_DRAFT_KEY = 'wc_guest_draft';

const PASTEL_COLORS = [
  { name: 'Пудровая роза',   hex: '#e8c4b8' },
  { name: 'Топлёное молоко', hex: '#f5ede0' },
  { name: 'Шалфей',          hex: '#b2c4b2' },
  { name: 'Лаванда',         hex: '#c9b8d8' },
  { name: 'Айвори',          hex: '#f0e8d0' },
  { name: 'Лимонный',        hex: '#f0e8a0' },
  { name: 'Голубой',         hex: '#a8c4d4' },
  { name: 'Персик. св.',     hex: '#f4d4b8' },
  { name: 'Мятный',          hex: '#a8d4c4' },
  { name: 'Розовый',         hex: '#d4a8b8' },
  { name: 'С-голубой',       hex: '#a0b4c4' },
  { name: 'Карамель',        hex: '#d4b490' },
  { name: 'Шоколадный',      hex: '#8c6448' },
  { name: 'Оливковый',       hex: '#909870' },
  { name: 'Персиковый',      hex: '#f0b898' },
];

const PRESET_SCHEDULE = [
  { time: '14:00', title: 'Сбор гостей', icon: '🥂' },
  { time: '15:00', title: 'Сбор гостей',      icon: '👋' },
  { time: '16:00', title: 'Церемония',    icon: '💍' },
  { time: '17:00', title: 'Банкет',       icon: '🍽️' },
  { time: '19:00', title: 'Торт',         icon: '🎂' },
  { time: '21:00', title: 'Танцы',        icon: '💃' },
  { time: '23:00', title: 'Финал',        icon: '✨' },
];

// ─── Значки разделов ──────────────────────────────────────────────────────────
/* В схемах шаблонов значок раздела — эмодзи (TemplateSection.icon). В списке
   разделов эмодзи разного стиля выглядели набором «из коробки», поэтому здесь
   они превращаются в тонкие линейные значки одного вида и цвета текста.
   Незнакомый эмодзи (новый шаблон) — значок-звёздочка, а не пустое место. */
const SECTION_ICONS: Record<string, typeof Mail> = {
  '✉': Mail, '🚪': DoorOpen, '🖼': ImageIcon, '✍': PenLine, '📅': CalendarDays,
  '📍': MapPin, '🗺': MapIcon, '📸': Camera, '📷': Camera, '✨': Sparkles,
  '🍽': UtensilsCrossed, '⏱': Clock, '⏳': Hourglass, '👗': Shirt, '💌': Heart,
  '📝': ClipboardList, '💍': Gem, '🎵': Music, '💑': Users, '🏛': Landmark, '📞': Phone,
  '💬': MessageCircle, '🧸': Baby, '👑': Crown, '📖': BookOpen,
};

function SectionIcon({ icon, size }: { icon?: string; size: number }) {
  const Icon = SECTION_ICONS[(icon || '').replace(/\uFE0F/g, '')] || Sparkles;
  return <Icon size={size} strokeWidth={1.6} aria-hidden />;
}

// ─── Main Editor ──────────────────────────────────────────────────────────────
/* «Готово» до входа: после кода из письма ведём дальше сами, к выбору тарифа.
   Раньше окно входа просто закрывалось, человек оставался в редакторе и должен был
   догадаться нажать «Готово» ещё раз — из 10 вошедших 20–23.10.26 до кассы не дошёл никто.
   Отметка живёт вне компонента: при входе EditorContent пересоздаётся (key с id аккаунта
   в EditorForSelection). 10 минут — чтобы дождаться письма с кодом; закрыли окно — сброс. */
const SHARE_AFTER_AUTH_MS = 10 * 60_000;
let shareAfterAuthUntil = 0;

function EditorContent() {
  const searchParams  = useSearchParams();
  const router        = useRouter();
  const { user, loading: authLoading } = useAuthStore();

  // Скрытый шаблон (HIDDEN_TEMPLATES) новому сайту не достаётся — его преемник
  const templateIdFromUrl = templateForNewSite(searchParams.get('template') || 'vadimdarya');
  const idFromUrl         = searchParams.get('id');

  const [step,          setStep]          = useState<'setup' | 'editor'>(idFromUrl ? 'editor' : 'setup');
  // Пока не заглянули в гостевой черновик, не показываем ни анкету, ни редактор
  const [draftChecked,  setDraftChecked]  = useState(!!idFromUrl);
  const [activeSection, setActiveSection] = useState<string>('couple');
  const [data,          setData]          = useState<InviteData>({ ...EMPTY, templateId: templateIdFromUrl });
  const [guestDraftReady, setGuestDraftReady] = useState(false);
  const [saving,        setSaving]        = useState(false);
  const [uploading,     setUploading]     = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showPreview,   setShowPreview]   = useState(false);
  // Анкету «Расскажите о вашей свадьбе» открыли из редактора («Имена и дата»):
  // крестик возвращает в редактор, а не к шаблонам
  const [setupFromEditor, setSetupFromEditor] = useState(false);

  // Загрузка на всё окно (EditorBoot.tsx): новый экран — анкета или редактор —
  // закрыт ею, пока сайт в окне слева не готов. Редактор, построенный заново
  // (вход в аккаунт, другой шаблон в адресе), — тоже новый экран.
  const boot = useEditorBoot();
  const bootEnter = boot?.enter;
  const bootHold = boot?.hold;
  useLayoutEffect(() => { bootEnter?.(); }, [bootEnter]);
  const goStep = (next: 'setup' | 'editor') => { bootEnter?.(); setStep(next); };

  const [newColorHex, setNewColorHex] = useState('#000000');

  const coverInputRef      = useRef<HTMLInputElement>(null);
  const galleryInputRef    = useRef<HTMLInputElement>(null);
  const dressPhotoRef      = useRef<HTMLInputElement>(null);
  const pendingSetupRef    = useRef<Partial<InviteData> | null>(null);

  const template = ALL_TEMPLATES.find(t => t.id === data.templateId) || TEMPLATES[0];
  const apiBase  = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
  // Опубликованный сайт правится как обычно — разница только в том, что
  // изменения тут же видят гости, о чём предупреждает полоса над редактором.
  const isPublished = data.status === 'paid' || data.status === 'published';
  // Бесплатный тариф прячет от гостей место, адрес и карту, а пара своё место
  // указала (на первом шаге) — гости не видят, куда ехать. Говорим об этом
  // словами самой пары: самый личный повод перейти на платный тариф.
  // Пример из шаблона за место пары не считаем. Полосу можно скрыть на 3 дня.
  const freePlace = data.plan === 'free' ? ownPlace(data) : null;
  const hiddenPlace = freePlace ? freePlace.venue || freePlace.address : '';
  const premiumPrice = (PLANS.find(p => p.id === 'premium')?.price ?? 0).toLocaleString('ru-RU');
  const [placeNudgeOff, setPlaceNudgeOff] = useState(true);   // до чтения localStorage — скрыта (без мигания)
  useEffect(() => {
    if (!data.id) return;
    const hiddenAt = Number(readStorage('localStorage', `wc_place_nudge:${data.id}`));
    setPlaceNudgeOff(!!hiddenAt && Date.now() - hiddenAt < 3 * 24 * 3600_000);
  }, [data.id]);
  const hidePlaceNudge = () => {
    setPlaceNudgeOff(true);
    writeStorage('localStorage', `wc_place_nudge:${data.id}`, String(Date.now()));
  };
  // Схема полей для шаблона (если есть — рендерим движок полей, иначе старый сайдбар)
  const sections = TEMPLATE_FIELDS[data.templateId];

  // Разделы: список и один открытый (сначала «Обложка»). Раньше все поля шли
  // одной простынёй на несколько экранов, потом — узким аккордеоном.
  // Не первый по порядку раздел: у части шаблонов первым идёт «Конверт» —
  // анимация открытия, которой на бесплатном тарифе у гостей нет.
  const [openTitle, setOpenTitle] = useState<string>();
  const shownSection = sections?.find(s => s.title === openTitle)
    ?? sections?.find(s => s.id === 'cover') ?? sections?.[0];
  const detailRef = useRef<HTMLElement>(null);

  // Телефон: превью занимает весь первый экран, а поля лежат под ним — их не
  // находили. Пока лента разделов не видна, внизу висит кнопка «Изменить тексты
  // и фото». Лента липкая: долистали до неё — кнопка уходит и не мешает.
  const [navInView, setNavInView] = useState(true);
  const navObserverRef = useRef<IntersectionObserver | null>(null);
  const navRef = useCallback((el: HTMLElement | null) => {
    navObserverRef.current?.disconnect();
    navObserverRef.current = null;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    // Нижняя четверть экрана не в счёт: лента выглядывает у самого края на
    // несколько пикселей — её там не замечают, кнопка должна остаться
    const io = new IntersectionObserver(([entry]) => setNavInView(entry.isIntersecting), { rootMargin: '0px 0px -25% 0px' });
    io.observe(el);
    navObserverRef.current = io;
  }, []);

  // Превью листается к блоку, который сейчас правят (раздел открыли или
  // перешли в поле) — scrollPreviewTo
  const previewRef = useRef<HTMLDivElement>(null);
  const revealInPreview = (ids: string[]) => scrollPreviewTo(previewRef.current?.querySelector('iframe'), ids);
  const selectSection = (s: TemplateSection) => {
    setOpenTitle(s.title);
    // Какие разделы открывают и до какого доходят по «Далее» — там и ищем, где уходят
    funnelGoal(GOAL.editorSection, `section:${s.title}`, { template: template.name, section: s.title });
    revealInPreview([`section:${s.id}`, ...(s.previewFields || []), ...s.fields.map(f => f.id)]);
    // Новый раздел — с начала: в широкой панели карточка листается сама, в
    // узкой (и на телефоне) листается панель или страница — если шапка
    // раздела ушла вверх или лежит ниже экрана, возвращаем к ней
    requestAnimationFrame(() => {
      const el = detailRef.current;
      if (!el) return;
      el.scrollTop = 0;
      const top = el.getBoundingClientRect().top;
      if (top < 120 || top > window.innerHeight * 0.6) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
    });
  };

  const setSectionEnabled = (section: TemplateSection, enabled: boolean) => {
    if (!section.id || section.required) return;
    setData(prev => ({ ...prev, enabledSections: { ...prev.enabledSections, [section.id!]: enabled } }));
  };

  const sectionState = (section: TemplateSection) => {
    const locked = isPlanSectionLocked(data.plan, section.id);
    const enabled = !locked && isSectionEnabled(section, data.enabledSections, data.customData?.showMap);
    const note = locked
      ? (section.id === 'menu' ? 'Доступен в тарифе «Максимум»'
        : section.id === 'venue' && hiddenPlace ? `Гости не видят ${quotePlace(hiddenPlace)}` : 'Доступен с тарифа «Премиум»')
      : !enabled ? 'Убран с сайта' : section.required ? 'Обязательный блок'
        : section.id === 'rsvp' && rsvpVisibleLimit(data.plan) ? `Бесплатно в кабинете видно ${rsvpVisibleLimit(data.plan)} ответов` : '';
    return { locked, enabled, note };
  };

  const sectionSwitch = (section: TemplateSection, s: ReturnType<typeof sectionState>, className: string) =>
    section.id && <button type="button" role="switch" aria-checked={s.enabled}
      aria-label={`${section.title}: показывать на сайте`} disabled={section.required || s.locked}
      title={s.locked ? 'Улучшите тариф, чтобы включить блок' : section.required ? 'Этот блок всегда остаётся на сайте' : s.enabled ? 'Убрать блок с сайта' : 'Вернуть блок на сайт'}
      className={`${styles.sectionSwitch} ${className}`} onClick={() => setSectionEnabled(section, !s.enabled)}>
      <span aria-hidden="true" />
    </button>;

  // Выбранный «Конверт» остаётся видимым всё время правки, включая смену
  // печати и повтор анимации. После перезагрузки iframe повторяем выбор.
  const envelopeSelected = shownSection?.id === 'envelope' && sectionState(shownSection).enabled;
  useEffect(() => {
    if (step !== 'editor') return;
    const postSelection = () => previewRef.current?.querySelector('iframe')?.contentWindow?.postMessage(
      { type: 'wc:editor-section', section: envelopeSelected ? 'envelope' : '' }, window.location.origin
    );
    const onReady = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== previewRef.current?.querySelector('iframe')?.contentWindow) return;
      if (e.data?.type === 'wc:ready') postSelection();
    };
    window.addEventListener('message', onReady);
    postSelection();
    return () => window.removeEventListener('message', onReady);
  }, [envelopeSelected, step, draftChecked]);

  // Превью (SitePreview.tsx): «Окно» — сайт без рамки, как в демо (колонка до
  // 500 px во всю высоту), «Телефон» и «Планшет» — в рамке, «Компьютер» — окно
  // 1440×900, уменьшенное под место. На телефоне — только «Окно» во всю ширину.
  // Пока вид не выбирали, анкета и редактор открываются «Телефоном» (24.11.26);
  // выбранный вручную помнится и общий для обоих.
  const [device, setDevice] = useStoredDevice();
  const phoneScreen = useMediaQuery('(max-width: 768px)');
  const shownDevice: PreviewDevice = phoneScreen ? 'window' : device;
  const [fullMode, setFullMode] = useState<FullPreviewMode>('window');

  // Вход в редактор — вторая ступень воронки после галереи шаблонов.
  // Реф защищает от двойного вызова: в разработке StrictMode прогоняет
  // эффекты дважды, и цель улетала бы два раза за один визит.
  // Параметр template — название шаблона: по каждому видно «смотрели демо → начали
  // делать». Уже созданное приглашение (?id=) — отдельно: это не выбор в каталоге,
  // а шаблон в адресе тогда не указан.
  const goalSentRef = useRef(false);
  useEffect(() => {
    if (goalSentRef.current) return;
    goalSentRef.current = true;
    reachGoal(GOAL.editorOpen, {
      template: idFromUrl ? 'уже созданное приглашение'
        : ALL_TEMPLATES.find(t => t.id === templateIdFromUrl)?.name || templateIdFromUrl,
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Следующие шаги воронки внутри редактора — тоже по разу за визит страницы:
  // из открывших редактор почту вводит лишь каждый четвёртый, и без этих шагов
  // не видно, где уходят — на анкете с именами, в самом редакторе или на окне входа.
  // С названием шаблона — чтобы видеть, на каком шаблоне уходят; key — для целей,
  // которые за визит считаются по разу на что-то своё (раздел редактора).
  const funnelSentRef = useRef<Set<string>>(new Set());
  const funnelGoal = (goal: string, key = goal, params: Record<string, string> = { template: template.name }) => {
    if (funnelSentRef.current.has(key)) return;
    funnelSentRef.current.add(key);
    reachGoal(goal, params);
  };
  const previewGoal = () => funnelGoal(GOAL.editorPreview);
  // Другое устройство — превью грузится заново и стоит в начале приглашения.
  // Когда шаблон готов, возвращаем его к открытому разделу: смотрят, как
  // на планшете выглядит именно то, что сейчас правят.
  const revealOnReadyRef = useRef(false);
  const chooseDevice = (d: PreviewDevice) => {
    if (d === device) return;
    revealOnReadyRef.current = true;
    setDevice(d);
  };
  // Во весь экран — на том же устройстве, что и превью рядом с полями; выбор
  // устройства там переносится и сюда («Компьютер» во весь экран — без рамки, на всю ширину окна)
  const openPreview = () => { setFullMode(shownDevice); setShowPreview(true); previewGoal(); };
  const chooseFullMode = (m: FullPreviewMode) => { setFullMode(m); chooseDevice(m); };
  const closePreview = useCallback(() => setShowPreview(false), []);
  useEffect(() => {
    if (!shownSection) return;
    const ids = [`section:${shownSection.id}`, ...(shownSection.previewFields || []), ...shownSection.fields.map(f => f.id)];
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onReady = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.data?.type !== 'wc:ready' || !revealOnReadyRef.current) return;
      if (e.source !== previewRef.current?.querySelector('iframe')?.contentWindow) return;
      revealOnReadyRef.current = false;
      // Блоки шаблона раскладываются ещё мгновение после wc:ready
      timer = setTimeout(() => { lastReveal = { key: '', at: 0 }; revealInPreview(ids); }, 700);
    };
    window.addEventListener('message', onReady);
    return () => { window.removeEventListener('message', onReady); clearTimeout(timer); };
  }, [shownSection]);

  // Анкета «Расскажите о вашей свадьбе» на экране. «Открыл редактор» засчитывается и тем,
  // кто её не видит (готовое приглашение из кабинета, возврат к черновику), — без этой
  // ступени уход с анкеты не отличить от ухода из самого редактора.
  useEffect(() => {
    if (draftChecked && step === 'setup') funnelGoal(GOAL.editorForm);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftChecked, step]);

  // Анкета и редактор — разные экраны: при переходе между ними страница
  // начинается сверху. На телефоне анкета лежит под сайтом, и редактор
  // открывался прокрученным туда, где была кнопка «Продолжить», — мимо превью.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);

  // Рамки фото в превью: пропорции и исходное положение (шлёт photo-frame.js
  // шаблона) — по ним рисуется окно кадрирования у каждого поля с фото.
  const [photoSlots, setPhotoSlots] = useState<Record<string, PhotoSlot>>({});
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== previewRef.current?.querySelector('iframe')?.contentWindow) return;
      const m = e.data;
      if (m && m.type === 'wc:photo-slots' && m.slots && typeof m.slots === 'object') setPhotoSlots(m.slots);
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  // Координаты адреса для карты (public/invite/assets/venue-map.js). В маленьком
  // окне виджет Яндекса, найдя адрес сам, не ставит метку — поэтому ищем точку
  // один раз, когда адрес перестали набирать (OpenStreetMap, без ключа), и
  // храним в customData.mapPoint вместе с адресом. Берём только найденный дом
  // или место; улица/посёлок целиком — не метка, тогда карта ищет адрес сама.
  const mapAddress = (data.venueAddress || '').trim();
  const mapPointFor = data.customData?.mapPoint?.q;
  useEffect(() => {
    if (step !== 'editor' || !mapAddress || mapPointFor === mapAddress) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      let point: { q: string; lat?: number; lon?: number } = { q: mapAddress };
      try {
        const res = await fetch(
          'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=ru&q=' + encodeURIComponent(mapAddress),
          { signal: ctrl.signal },
        );
        const [hit] = await res.json();
        if (hit && hit.place_rank >= 30 && isFinite(+hit.lat) && isFinite(+hit.lon)) {
          point = { q: mapAddress, lat: +hit.lat, lon: +hit.lon };
        }
      } catch {
        return;   // нет сети — карта пока ищет адрес сама, попробуем при следующей правке
      }
      setData(prev => ((prev.venueAddress || '').trim() !== mapAddress ? prev
        : { ...prev, customData: { ...(prev.customData || {}), mapPoint: point } }));
    }, 1200);
    return () => { clearTimeout(timer); ctrl.abort(); };
  }, [step, mapAddress, mapPointFor]);

  // ── Возврат к черновику без аккаунта ────────────────────────────────────────
  // Черновик гостя живёт в localStorage, но раньше при возврате снова
  // открывалась пустая анкета «Расскажите о вашей свадьбе» — казалось, что
  // вся работа пропала. Есть имена и дата — сразу в редактор (данные подтянет
  // «Load draft» ниже, шаблон берётся из URL).
  // Решаем в эффекте, а не в useState(): в dev редактор рендерится и на
  // сервере, где localStorage нет, — иначе расхождение при гидратации.
  // До решения показываем спиннер (draftChecked), так что лишнего кадра нет.
  useEffect(() => {
    if (draftChecked) return;
    try {
      const saved = JSON.parse(readStorage('localStorage', GUEST_DRAFT_KEY) || 'null');
      if (canResumeDraft(saved, templateIdFromUrl) && saved.groomName && saved.brideName && saved.weddingDate) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- разовое решение после монтирования, см. выше
        setStep('editor');
        toast.success('Черновик восстановлен', { id: 'draft-restored' });
      }
    } catch {}
    setDraftChecked(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Load draft ──────────────────────────────────────────────────────────────
  // Один раз на пользователя: повторный запуск (новый объект user после повторного
  // /auth/me, двойной эффект в dev, возврат из «Имена и дата») создавал второй черновик
  // и затирал данные первого шага и несохранённые правки ответом сервера.
  const draftLoadedFor = useRef<string | null>(null);
  // Готовое приглашение (?id=) пришло с сервера или не пришло вовсе
  const [inviteLoaded, setInviteLoaded] = useState(false);
  // Данные на месте — загрузке на всё окно можно складывать кольца: черновик
  // проверен, вход выяснен (с входом редактор строится заново), приглашение из
  // кабинета загружено — до этого в окне шаблон по умолчанию, он ещё сменится
  const dataReady = draftChecked && !authLoading && (!idFromUrl || !user || inviteLoaded);
  useLayoutEffect(() => { bootHold?.(!dataReady); }, [bootHold, dataReady]);
  useEffect(() => {
    if (step !== 'editor' || authLoading || (idFromUrl && !user)) return;
    const loadKey = user?.id ?? 'guest';
    if (draftLoadedFor.current === loadKey) return;
    draftLoadedFor.current = loadKey;
    const setup = pendingSetupRef.current;
    pendingSetupRef.current = null;

    if (idFromUrl && user) {
      api.get(`/api/invites/${idFromUrl}`)
        .then(res => {
          setData(prev => ({ ...prev, ...res.data, ...(setup || {}), dressCodeColors: Array.isArray(res.data.dressCodeColors) ? res.data.dressCodeColors : [], schedule: Array.isArray(res.data.schedule) ? res.data.schedule : [], galleryPhotos: Array.isArray(res.data.galleryPhotos) ? res.data.galleryPhotos : [], customData: res.data.customData || {} }));
          writeStorage('sessionStorage', 'wc_draft_id', idFromUrl);
        })
        .catch(() => toast.error('Не удалось загрузить приглашение'))
        .finally(() => setInviteLoaded(true));
      return;
    }
    if (user) {
      const savedId  = readStorage('sessionStorage', 'wc_draft_id');
      const guestRaw = readStorage('localStorage', GUEST_DRAFT_KEY);
      const guestData = readGuestDraft<InviteData>(guestRaw, templateIdFromUrl);
      const mergedGuest = { ...guestData, ...(setup || {}) };
      if (savedId) {
        api.get(`/api/invites/${savedId}`)
          .then(res => {
            if (!canResumeDraft(res.data, templateIdFromUrl)) {
              return createDraft(templateIdFromUrl, mergedGuest);
            }
            setData(prev => ({ ...prev, ...res.data, ...(setup || {}), dressCodeColors: Array.isArray(res.data.dressCodeColors) ? res.data.dressCodeColors : [], schedule: Array.isArray(res.data.schedule) ? res.data.schedule : [], galleryPhotos: Array.isArray(res.data.galleryPhotos) ? res.data.galleryPhotos : [], customData: res.data.customData || {} }));
          })
          .catch(() => { writeStorage('sessionStorage', 'wc_draft_id', null); createDraft(templateIdFromUrl, mergedGuest); });
      } else {
        createDraft(templateIdFromUrl, mergedGuest);
      }
    } else {
      const raw = readStorage('localStorage', GUEST_DRAFT_KEY);
      const saved = readGuestDraft<InviteData>(raw, templateIdFromUrl);
      setGuestDraftReady(true);
      setData(prev => ({ ...prev, ...saved, ...(setup || {}), templateId: templateIdFromUrl, dressCodeColors: (setup?.dressCodeColors || saved.dressCodeColors || []) }));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, user, authLoading]);

  useEffect(() => {
    if (!authLoading && !user && !idFromUrl && guestDraftReady && step === 'editor') writeStorage('localStorage', GUEST_DRAFT_KEY, JSON.stringify(data));
  }, [data, user, step, authLoading, idFromUrl, guestDraftReady]);

  // ── Заполнение полей значениями по умолчанию (= содержимое дизайна) ──────────
  // Делает редактор сразу заполненным реальным текстом/фото без изменения вида.
  // Помечается, для какого шаблона выполнено (__seededTemplate). При смене шаблона
  // специфичные поля сбрасываются на дефолты нового шаблона (данные другого шаблона
  // не должны попадать в чужой дизайн).
  useEffect(() => {
    if (step !== 'editor') return;
    const defs = TEMPLATE_DEFAULTS[data.templateId];
    if (!defs) return;
    setData(prev => {
      const currentCd = (prev.customData || {}) as any;
      // Мелодия шаблона ставится один раз (__musicSeeded): удалённая парой не
      // возвращается. Опубликованным сайтам музыку сами не добавляем.
      const published = prev.status === 'paid' || prev.status === 'published';
      const cd = prev.templateId === 'sketch' && !published ? withSketchDemoPhotos(currentCd) : currentCd;
      // «Скетч»: место из первого шага — в поле «Место проведения», а не внутри текста.
      // «Новый уровень»: прежние тексты по умолчанию — на новые (сайт их уже показывает)
      const fixLegacy = (d: InviteData) => (prev.templateId === 'sketch' && !published ? withSketchLocation(d)
        : prev.templateId === 'game' ? withGameDefaults(d) : d);
      const seedMusic = () => prev.musicUrl || (published ? '' : templateMusic(prev.templateId));
      if (cd.__seededTemplate === prev.templateId) {
        let next = cd === currentCd ? prev : { ...prev, customData: cd };
        // Уже засеяно, но «Программа дня» не должна оставаться пустой
        // (битые/старые данные в БД) — добираем дефолты дизайна шаблона.
        if ((!Array.isArray(prev.schedule) || prev.schedule.length === 0) && defs.schedule?.length) {
          next = { ...next, schedule: defs.schedule };
        }
        // Черновики, засеянные до появления готовых мелодий
        if (!cd.__musicSeeded) {
          next = { ...next, musicUrl: seedMusic(), customData: { ...cd, __musicSeeded: true } };
        }
        return fixLegacy(next);
      }
      // wasOther — данные пришли от ДРУГОГО шаблона → сбрасываем на дефолты текущего
      const wasOther = !!cd.__seededTemplate && cd.__seededTemplate !== prev.templateId;
      const keepStr = (cur: string, def?: string) =>
        wasOther ? (def ?? cur) : (cur && cur.trim() ? cur : (def ?? cur));
      const keepArr = <T,>(cur: T[], def?: T[]) =>
        wasOther ? (def ?? cur) : (cur && cur.length ? cur : (def ?? cur));
      // Место и адрес — данные пары, а не дизайна: при смене шаблона введённые
      // парой переносим, а демо-значение прошлого шаблона меняем на демо нового.
      // Раньше название места всегда затиралось примером нового шаблона.
      const oldDefs = wasOther ? TEMPLATE_DEFAULTS[cd.__seededTemplate] : undefined;
      const ownOr = (cur: string, oldDef: string | undefined, def: string | undefined) =>
        (cur && cur.trim() && !(wasOther && cur === oldDef)) ? cur : (def ?? cur);
      // Настройки анкеты (rsvp*) от дизайна не зависят — при смене шаблона остаются
      const keepRsvp = Object.fromEntries(Object.entries(cd).filter(([k]) => k.startsWith('rsvp')));
      const seededCustom = {
        // Дедлайн RSVP считается от даты свадьбы пары, а не берётся зашитой датой.
        ...templateCustomDefaults(prev.templateId, prev.weddingDate),
        ...(wasOther ? keepRsvp : cd), // в рамках того же/нового пустого — сохранённое имеет приоритет
        __seededTemplate: prev.templateId,
        __musicSeeded: true,
      };
      // Мелодия прошлого шаблона меняется на мелодию нового; выбранная из
      // списка или своя остаётся, удалённая — не возвращается
      const musicUrl = !cd.__musicSeeded ? seedMusic()
        : (wasOther && prev.musicUrl === templateMusic(cd.__seededTemplate)) ? templateMusic(prev.templateId)
          : prev.musicUrl;
      return fixLegacy({
        ...prev,
        musicUrl,
        inviteText: (!wasOther && prev.inviteText && prev.inviteText !== EMPTY.inviteText)
          ? prev.inviteText : (defs.inviteText ?? prev.inviteText),
        venue: ownOr(prev.venue, oldDefs?.venue, defs.venue),
        venueAddress: ownOr(prev.venueAddress, oldDefs?.venueAddress, defs.venueAddress),
        story: keepStr(prev.story, defs.story),
        schedule: keepArr(prev.schedule, defs.schedule),
        dressCodeColors: keepArr(prev.dressCodeColors, defs.dressCodeColors),
        dressCodePhoto: wasOther
          ? (defs.dressCodePhoto ?? prev.dressCodePhoto)
          : (prev.dressCodePhoto || defs.dressCodePhoto || prev.dressCodePhoto),
        customData: seededCustom,
      });
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, data.templateId, data.id]);

  const createDraft = useCallback(async (templateId: string, guestData: Partial<InviteData> = {}) => {
    try {
      const res    = await api.post('/api/invites', { templateId });
      const newId  = res.data.id;
      writeStorage('sessionStorage', 'wc_draft_id', newId);
      const merged = { ...EMPTY, ...res.data, ...guestData, id: newId, templateId, status: res.data.status, slug: res.data.slug, dressCodeColors: guestData.dressCodeColors || [] };
      if (Object.keys(guestData).length > 0) {
        await api.put(`/api/invites/${newId}`, merged);
        writeStorage('localStorage', GUEST_DRAFT_KEY, null);
      }
      setData(merged);
    } catch {
      setData(prev => ({ ...prev, ...guestData, templateId, dressCodeColors: guestData.dressCodeColors || [] }));
      toast.error('Не удалось создать черновик. Проверьте соединение и повторите сохранение.');
    }
  }, []);

  const set = <K extends keyof InviteData>(field: K, value: InviteData[K]) =>
    setData(prev => ({ ...prev, [field]: value }));

  // Запись поля, специфичного для шаблона (хранится в customData[id])
  const setCustom = (id: string, value: any) =>
    setData(prev => ({ ...prev, customData: { ...(prev.customData || {}), [id]: value } }));

  // Универсальная запись поля верхнего уровня по строковому ключу (для движка схемы)
  const setAny = (key: string, value: any) =>
    setData(prev => ({ ...prev, [key]: value }));

  // Кадр фото в рамке: customData.photoFrames[id поля] = { x, y, z }; null — как в шаблоне
  const setPhotoFrame = (id: string, frame: PhotoFrame | null) =>
    setData(prev => {
      const cd = prev.customData || {};
      const frames = { ...(cd.photoFrames || {}) };
      if (frame) frames[id] = frame; else delete frames[id];
      return { ...prev, customData: { ...cd, photoFrames: frames } };
    });

  const setPhotoCutout = (id: string, photo: PhotoCutout | null, value: string) =>
    setData(prev => {
      const cd = prev.customData || {};
      const photos = { ...(cd.photoCutouts || {}) };
      if (photo) photos[id] = photo; else delete photos[id];
      return { ...prev, customData: { ...cd, photoCutouts: photos, [id]: value } };
    });

  // Загрузка картинки, возвращает URL (для ImagePicker)
  const uploadImage = async (file: File): Promise<string | null> => {
    setUploading(true);
    try {
      const fd = new FormData(); fd.append('image', file);
      const res = await api.post('/api/upload/image', fd);
      return res.data.url as string;
    } catch { toast.error('Ошибка загрузки'); return null; }
    finally { setUploading(false); }
  };

  // Загрузка фоновой мелодии, возвращает URL (для AudioPicker)
  const uploadAudio = async (file: File): Promise<string | null> => {
    setUploading(true);
    try {
      const fd = new FormData(); fd.append('audio', file);
      const res = await api.post('/api/upload/audio', fd);
      return res.data.url as string;
    } catch (e: any) {
      toast.error(e?.response?.data?.error || 'Не удалось загрузить мелодию');
      return null;
    } finally { setUploading(false); }
  };

  // Автосохранение (ниже): последние данные и то, что сейчас лежит на сервере
  const dataRef = useRef(data);
  useEffect(() => { dataRef.current = data; }, [data]);
  const savedJsonRef = useRef<string | null>(null);
  const autosavingRef = useRef(false);
  const [autoSaveState, setAutoSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  const saveToServer = async (): Promise<boolean> => {
    if (!data.id) { toast.error('Черновик ещё не создан. Обновите страницу и проверьте соединение.'); return false; }
    setSaving(true);
    try {
      const sent = data;
      const res = await api.put(`/api/invites/${sent.id}`, sent);
      savedJsonRef.current = JSON.stringify(sent);
      setData(prev => ({ ...prev, slug: res.data.slug }));
      return true;
    } catch { toast.error('Ошибка сохранения'); return false; }
    finally { setSaving(false); }
  };

  /* Автосохранение черновика: через 2,5 с после правки, без всплывающих сообщений.
     Раньше после входа правки записывались только кнопками «Сохранить» и «Готово» —
     закрыл вкладку, и они пропали. Опубликованный сайт так не сохраняем: там правки
     сразу видят гости, поэтому только вручную. Гость без входа хранит черновик в
     браузере (GUEST_DRAFT_KEY), как раньше. data.id появляется только вместе с
     данными с сервера (загрузка или createDraft), так что пустой EMPTY не уйдёт. */
  const canAutosave = !!user && !!data.id && !isPublished && step === 'editor';
  // Новый черновик (загрузили или создали) — точка отсчёта, его не пересохраняем
  useEffect(() => { savedJsonRef.current = data.id ? JSON.stringify(dataRef.current) : null; }, [data.id]);
  const autosaveNow = useCallback(async () => {
    if (autosavingRef.current) return;   // идущее сохранение само доберёт свежие правки
    autosavingRef.current = true;
    try {
      // Пока шёл запрос, могли напечатать ещё — досохраняем (не больше трёх раз подряд)
      for (let i = 0; i < 3; i++) {
        const current = dataRef.current;
        const body = JSON.stringify(current);
        if (!current.id || body === savedJsonRef.current) break;
        setAutoSaveState('saving');
        await api.put(`/api/invites/${current.id}`, current);
        savedJsonRef.current = body;
        setAutoSaveState('saved');
      }
    } catch { setAutoSaveState('error'); }
    finally { autosavingRef.current = false; }
  }, []);
  useEffect(() => {
    if (!canAutosave || JSON.stringify(data) === savedJsonRef.current) return;
    const timer = setTimeout(() => { void autosaveNow(); }, 2500);
    return () => clearTimeout(timer);
  }, [data, canAutosave, autosaveNow]);
  // Закрывают вкладку раньше, чем прошли 2,5 с, — отправляем последнее с keepalive
  useEffect(() => {
    if (!canAutosave) return;
    const flush = () => {
      const current = dataRef.current;
      const body = JSON.stringify(current);
      const token = readAuthToken();
      // keepalive ограничен 64 КБ на запрос; фото — ссылки, обычный черновик меньше
      if (!current.id || !token || body === savedJsonRef.current || body.length > 60_000) return;
      fetch(`${apiBase}/api/invites/${current.id}`, {
        method: 'PUT', keepalive: true, body,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      }).then(res => { if (res.ok) savedJsonRef.current = body; }).catch(() => { /* вкладка уже закрыта */ });
    };
    const onVisibility = () => { if (document.visibilityState === 'hidden') flush(); };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => { window.removeEventListener('pagehide', flush); document.removeEventListener('visibilitychange', onVisibility); };
  }, [canAutosave, apiBase]);

  const handleSave = async () => {
    if (!user) { setShowAuthModal(true); return; }
    if (await saveToServer()) {
      toast.success(isPublished ? 'Сохранено — гости уже видят изменения' : 'Сохранено!');
    }
  };

  const handleShare = async () => {
    if (isPublished) { router.push('/dashboard'); return; }
    if (!data.brideName && !data.groomName) { toast.error('Введите имена'); return; }
    funnelGoal(GOAL.editorDone);
    // Тариф выбирается на следующем шаге
    if (!user) { shareAfterAuthUntil = Date.now() + SHARE_AFTER_AUTH_MS; setShowAuthModal(true); return; }
    if (await saveToServer()) router.push(`/payment?id=${data.id}`);
  };
  // После входа из «Готово» — дальше, к выбору тарифа. Черновик гостя попадает
  // на сервер уже после входа (createDraft), поэтому ждём data.id
  useEffect(() => {
    if (Date.now() > shareAfterAuthUntil || !user || !data.id) return;
    shareAfterAuthUntil = 0;
    void (async () => { if (await saveToServer()) router.push(`/payment?id=${data.id}`); })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, data.id]);

  const upload = async (file: File, field: 'coverPhoto' | 'dressCodePhoto') => {
    // allow anonymous upload for coverPhoto, but dressCodePhoto might still require user, let's just make both public for ease
    setUploading(true);
    try {
      const fd = new FormData(); fd.append('image', file);
      const res = await api.post('/api/upload/image', fd);
      set(field, res.data.url); toast.success('Загружено!');
    } catch { toast.error('Ошибка загрузки'); }
    finally { setUploading(false); }
  };

  const uploadGallery = async (files: FileList) => {
    if (!user) { setShowAuthModal(true); return; }
    setUploading(true);
    try {
      const fd = new FormData(); Array.from(files).forEach(f => fd.append('images', f));
      const res = await api.post('/api/upload/gallery', fd);
      set('galleryPhotos', [...data.galleryPhotos, ...res.data.urls]);
      toast.success(`Загружено ${res.data.urls.length} фото`);
    } catch { toast.error('Ошибка загрузки'); }
    finally { setUploading(false); }
  };

  const handleAddColor = () => {
    const cur = data.dressCodeColors || [];
    if (!cur.includes(newColorHex)) {
      set('dressCodeColors', [...cur, newColorHex]);
    }
  };

  // Шаблон слева от анкеты: в новом приглашении — пример шаблона, как в демо;
  // открыли из редактора — уже начатое приглашение. Пока анкета на экране,
  // основа не меняется: поверх неё анкета сама подставляет введённое.
  const setupPreviewBase = useMemo<PreviewData>(
    () => (data.id || data.customData?.__seededTemplate ? data : demoInviteData(data.templateId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [step, data.templateId, data.id],
  );
  const openSetup = () => { setSetupFromEditor(true); goStep('setup'); };

  const handleSetupComplete = (setupData: Partial<InviteData>) => {
    funnelGoal(GOAL.editorSetup);
    pendingSetupRef.current = setupData;
    setData(prev => ({ ...prev, ...setupData }));
    goStep('editor');
  };

  if (!draftChecked) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <div style={{ width: 36, height: 36, border: '2px solid rgba(206,197,186,0.4)', borderTopColor: '#685d4a', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
      </div>
    );
  }

  if (step === 'setup') {
    return (
      <SetupStep templateId={data.templateId} initialData={data} previewBase={setupPreviewBase} apiBase={apiBase}
        device={device} onDevice={setDevice}
        lockNames={isPublished}
        onComplete={handleSetupComplete} onClose={setupFromEditor ? () => goStep('editor') : undefined} />
    );
  }

  // Открытый раздел: состояние, его поля и соседи для кнопок «назад / далее»
  const st = shownSection && sectionState(shownSection);
  const ids = shownSection?.fields.map(f => f.id) ?? [];
  const at = sections && shownSection ? sections.indexOf(shownSection) : -1;
  const prev = sections?.[at - 1];
  const next = sections?.[at + 1];

  const coupleLabel = (data.groomName || data.brideName)
    ? `${data.groomName}${data.groomName && data.brideName ? ' & ' : ''}${data.brideName}`
    : 'Новое приглашение';

  return (
    <>
      {/* ── FULL PREVIEW OVERLAY ──────────────────────────────────────────── */}
      {showPreview && (
        <FullPreview mode={fullMode} onMode={chooseFullMode} onClose={closePreview}>
          {/* Другое устройство — шаблон грузится заново под его ширину */}
          <TemplatePreview key={fullMode} data={data} apiBase={apiBase} fullPage />
        </FullPreview>
      )}

      <div className={styles.page}>

        {/* ── TOP BAR ─────────────────────────────────────────────────────── */}
        <header className={styles.topBar}>
          <div className={styles.topBarLeft}>
            <Link href="/" className={styles.topBarTitle}>
              <img src="/brand/logo-mark.svg" alt="WeddingCraft" width={31} height={22} className={styles.logoMark} />
              <span className={styles.logoText}>WeddingCraft</span>
            </Link>
            <div className={styles.topBarBreadcrumb}>
              <span className={styles.topBarSep}>›</span>
              <span>Шаблоны</span>
              <span className={styles.topBarSep}>›</span>
              <Link href="/templates">Коллекция {template.name}</Link>
              <span className={styles.topBarSep}>›</span>
              <span className={styles.topBarBreadcrumbCurrent}>{coupleLabel}</span>
            </div>
          </div>
          <div className={styles.topBarRight}>
            <button className={styles.topBarBtnOutline} onClick={openSetup}>
              <span className={styles.phoneHidden}>{isPublished ? 'Дата и место' : 'Имена и дата'}</span>
              <span className={styles.phoneOnly}>{isPublished ? 'Дата' : 'Имена'}</span>
            </button>
            {canAutosave && autoSaveState !== 'idle' && (
              <span className={`${styles.autoSaveNote} ${autoSaveState === 'error' ? styles.autoSaveError : ''} ${styles.phoneHidden}`} aria-live="polite">
                {autoSaveState === 'saving' ? 'Сохраняю…' : autoSaveState === 'saved' ? 'Черновик сохранён' : 'Не сохранилось — нажмите «Сохранить»'}
              </span>
            )}
            <button className={styles.topBarIconBtn} onClick={handleSave} disabled={saving} title="Сохранить">
              <Save size={18} />
            </button>
            <button className={styles.topBarBtnSoft} onClick={openPreview}>
              Предпросмотр
            </button>
            {/* Гостю без входа кабинет показывать незачем: ссылка вела бы на вход
                и уводила из редактора мимо «Завершить дизайн». */}
            {user && (
              <Link href="/dashboard" className={`${styles.topBarBtnOutline} ${styles.phoneHidden}`}>
                Личный кабинет
              </Link>
            )}
            <button className={styles.topBarBtnPrimary} onClick={handleShare}>
              <span className={styles.phoneHidden}>Завершить дизайн</span>
              <span className={styles.phoneOnly}>Готово</span>
            </button>
          </div>
        </header>

        {isPublished && (
          <div style={{ background: '#f6efe2', borderBottom: '1px solid #e3d5b8', color: '#6b5b35', padding: '10px 20px', textAlign: 'center', fontSize: 14 }}>
            Сайт опубликован — правьте что угодно, кроме имён: гости увидят изменения сразу после сохранения.
            Ссылка для гостей и ответы — в{' '}
            <Link href="/dashboard" style={{ textDecoration: 'underline', color: 'inherit' }}>личном кабинете</Link>.
          </div>
        )}

        {hiddenPlace && data.id && !placeNudgeOff && (
          <div className={styles.placeNudge} role="note">
            <span>
              Вы указали {freePlace?.venue ? 'место' : 'адрес'} — {quotePlace(hiddenPlace)}, но гости его не видят:
              на бесплатном тарифе место, адрес и карта скрыты.
            </span>
            <Link href={`/payment?id=${data.id}&plan=premium`} className={styles.placeNudgeBtn}
              onClick={() => reachGoal(GOAL.upgradeClick, { from: 'editor_place' })}>
              Показать гостям · {premiumPrice} ₽
            </Link>
            <button type="button" className={styles.placeNudgeClose} onClick={hidePlaceNudge}
              aria-label="Скрыть напоминание" title="Скрыть на 3 дня">×</button>
          </div>
        )}

        <div className={styles.editorBody}>

          {/* ── CANVAS (LEFT) ─────────────────────────────────────────────── */}
          <main className={styles.canvas}>
            {/* На телефоне сайт не ловит касания (иначе свайп листал бы
                приглашение вместо страницы), зато нажатие на него открывает
                полноэкранный просмотр. */}
            <SitePreview device={shownDevice} template={data.templateId} innerRef={previewRef} onTap={openPreview}>
              {/* Другое устройство — шаблон грузится заново под его ширину:
                  часть шаблонов раскладывает блоки скриптом один раз */}
              <TemplatePreview key={shownDevice} data={data} apiBase={apiBase} editing />
            </SitePreview>
          </main>

          {sections && !navInView && (
            <button type="button" className={styles.toFields}
              onClick={() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
              Изменить тексты и фото <ArrowDown size={16} aria-hidden />
            </button>
          )}

          {/* ── RIGHT SIDEBAR ─────────────────────────────────────────────── */}
          {/* Панель — половина экрана, как у конфигураторов: слева список
              разделов с переключателями, справа крупная карточка открытого
              раздела. Узкая панель (планшет, телефон) — список становится
              лентой вкладок над карточкой (контейнерный запрос в CSS). */}
          <aside className={styles.rightSidebar}>
            <div className={styles.sidebarBranding}>
              <div>
                <div className={styles.sidebarTitle}>Редактор</div>
                <div className={styles.sidebarSubtitle}>{template.name}</div>
              </div>
              {/* Как смотреть превью слева: окно (без рамки), телефон, планшет или компьютер */}
              <DeviceSwitch value={device} options={DEVICE_OPTIONS} onChange={chooseDevice}
                className={styles.deviceSwitch} />
            </div>

            <div className={styles.sidebarContent}>

              {sections && shownSection && st ? (
                  <div className={styles.panelGrid}>
                    <nav className={styles.sectionNav} aria-label="Разделы приглашения" ref={navRef}>
                      {/* Подсказка про переключатели — над списком (в шапке справа теперь выбор устройства) */}
                      {sections.some(s => s.id) && <p className={styles.navHint}>
                        Уберите ненужные блоки переключателем — их можно вернуть в любой момент.
                      </p>}
                      {sections.map(section => {
                        const s = sectionState(section);
                        const current = section === shownSection;
                        return (
                          <div key={section.title}
                            className={`${styles.navItem} ${current ? styles.navItemActive : ''} ${!s.enabled ? styles.navItemOff : ''}`}>
                            <button type="button" className={styles.navBtn} aria-current={current ? 'true' : undefined}
                              onClick={() => selectSection(section)}>
                              <span className={styles.navIcon} aria-hidden="true"><SectionIcon icon={section.icon} size={18} /></span>
                              <span className={styles.navText}>
                                <span>{section.title}</span>
                                {s.note && <small>{s.note}</small>}
                              </span>
                            </button>
                            {sectionSwitch(section, s, styles.navSwitch)}
                          </div>
                        );
                      })}
                    </nav>

                    <section className={styles.detail} ref={detailRef} aria-labelledby="editor-section-title"
                      // Перешли в поле — превью к его блоку (а если у поля блока нет — к разделу)
                      onFocusCapture={e => {
                        const id = (e.target as HTMLElement).closest('[data-field]')?.getAttribute('data-field');
                        if (id) revealInPreview([id, ...ids.filter(x => x !== id)]);
                      }}>
                      <header className={styles.detailHead}>
                        <span className={styles.detailIcon} aria-hidden="true"><SectionIcon icon={shownSection.icon} size={22} /></span>
                        <div className={styles.detailHeading}>
                          <h2 id="editor-section-title" className={styles.detailTitle}>{shownSection.title}</h2>
                          <p className={styles.detailNote}>{st.note || (shownSection.id ? 'Показывается на сайте' : 'Раздел приглашения')}</p>
                        </div>
                        {sectionSwitch(shownSection, st, styles.detailSwitch)}
                      </header>

                      {st.locked ? (
                        <div className={styles.detailEmpty}>
                          <p>{shownSection.id === 'venue' && hiddenPlace
                            ? 'На бесплатном тарифе гости не видят место, адрес и карту.'
                            : 'Этот блок появится на сайте после перехода на платный тариф.'}</p>
                          <Link href={`/payment?id=${data.id}`} className={styles.detailCta}
                            onClick={() => reachGoal(GOAL.upgradeClick, { from: 'editor_section', section: shownSection.id })}>
                            {shownSection.id === 'venue' && hiddenPlace ? 'Показать место гостям →' : 'Улучшить тариф →'}
                          </Link>
                        </div>
                      ) : !st.enabled ? (
                        <div className={styles.detailEmpty}>
                          <p>Блок убран с сайта — гости его не увидят.</p>
                          <button type="button" className={styles.detailCta} onClick={() => setSectionEnabled(shownSection, true)}>
                            Вернуть на сайт
                          </button>
                        </div>
                      ) : (
                        <div className={styles.sectionBody}>
                          {shownSection.fields.length === 0 && (shownSection.required
                            ? <>
                                <p className={styles.sectionsHint}>{isPublished ? 'Здесь дата и место свадьбы. Имена после публикации не меняются.' : 'Здесь ваши имена и дата свадьбы — их задают на первом шаге.'}</p>
                                <button type="button" className={styles.sectionSetup} onClick={openSetup}>{isPublished ? 'Изменить дату и место' : 'Изменить имена и дату'}</button>
                              </>
                            : <p className={styles.sectionsHint}>Настраивать здесь нечего — блок можно убрать и вернуть переключателем.</p>)}
                          {/* Поле с условием (showIf) — только когда оно к месту: цвет печати — у конвертов */}
                          {shownSection.fields.filter(f => !f.showIf || f.showIf(data.customData || {})).map(f => (
                            <div key={f.id} data-field={f.id}>
                              <SchemaFieldRenderer
                                field={f}
                                fallback={f.defaultValue?.(data.customData || {})}
                                value={f.scope === 'data' ? (data as any)[f.id] : (data.customData || {})[f.id]}
                                onChange={(v: any) => (f.scope === 'data' ? setAny(f.id, v) : setCustom(f.id, v))}
                                apiBase={apiBase}
                                templateId={data.templateId}
                                weddingDate={data.weddingDate}
                                uploadImage={uploadImage}
                                uploadAudio={uploadAudio}
                                frame={(data.customData?.photoFrames || {})[f.id] ?? null}
                                slot={photoSlots[f.id]}
                                onFrame={fr => setPhotoFrame(f.id, fr)}
                                photoCutout={data.customData?.photoCutouts?.[f.id]}
                                onPhotoCutout={(photo, value) => setPhotoCutout(f.id, photo, value)}
                                ai={f.aiCharacter ? {
                                  inviteId: data.id,
                                  paid: (data.status === 'paid' || data.status === 'published') && ['premium', 'maximum', 'pro'].includes(data.plan || ''),
                                  images: Array.isArray(data.aiCharacterImages) ? data.aiCharacterImages : [],
                                  onImages: images => setData(prev => ({ ...prev, aiCharacterImages: images })),
                                } : undefined}
                                customIcons={data.customData?.scheduleIcons}
                                onCustomIcons={icons => setCustom('scheduleIcons', icons)}
                              />
                            </div>
                          ))}
                        </div>
                      )}

                      <footer className={styles.detailNav}>
                        {prev
                          ? <button type="button" className={styles.detailBack} onClick={() => selectSection(prev)}>← {prev.title}</button>
                          : <span />}
                        {next
                          ? <button type="button" className={styles.detailNext} onClick={() => selectSection(next)}>Далее: {next.title} →</button>
                          : <button type="button" className={styles.detailNext} onClick={handleShare}>Завершить дизайн ✓</button>}
                      </footer>
                    </section>
                  </div>
              ) : (<>

              <div className={styles.fields}>
                <div className={styles.panelTitle}>Локация</div>

                <Field label="Название места">
                  <input className="input-field" placeholder="«Артурс Спа Отель»" value={data.venue} onChange={e => set('venue', e.target.value)} />
                </Field>
                <Field label="Адрес">
                  <input className="input-field" placeholder="Московская обл., Мытищи..." value={data.venueAddress} onChange={e => set('venueAddress', e.target.value)} />
                </Field>
                <Field label="Ссылка на карту">
                  <input className="input-field" placeholder="https://yandex.ru/maps/..." value={data.mapLink} onChange={e => set('mapLink', e.target.value)} />
                </Field>

                <div className={styles.panelTitle}>Текст и Фото</div>
                
                <div style={{ marginBottom: 14 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#7d766c', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 7, fontFamily: 'var(--font-inter)' }}>Главное фото (фон)</div>
                  <input ref={coverInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={e => e.target.files?.[0] && upload(e.target.files[0], 'coverPhoto')} />
                  <div className={styles.dropzone}
                    onClick={() => coverInputRef.current?.click()}
                    style={data.coverPhoto ? { backgroundImage: `url(${apiBase}${data.coverPhoto})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}}>
                    {!data.coverPhoto && (
                      <div className={styles.dropzoneInner}>
                        <span className={styles.dropzoneIcon}>📷</span>
                        <span>Загрузить фото</span>
                        <span className={styles.dropzoneHint}>JPG, PNG до 10 MB</span>
                      </div>
                    )}
                    {data.coverPhoto && <div className={styles.dropzoneOverlay}>Изменить</div>}
                  </div>
                  {data.coverPhoto && (
                    <button style={{ marginTop: 6, width: '100%', padding: 6, border: '1px solid rgba(231,76,60,0.3)', borderRadius: 8, background: 'transparent', fontSize: 11, color: '#e74c3c', cursor: 'pointer' }}
                      onClick={() => set('coverPhoto', '')}>Удалить</button>
                  )}
                </div>

                <Field label="Текст приглашения">
                  <textarea className="input-field" rows={4} value={data.inviteText} onChange={e => set('inviteText', e.target.value)} />
                </Field>
                <Field label="Пожелания и детали">
                  <textarea className="input-field" rows={5} placeholder="Например: Просим не дарить цветы..." value={data.story} onChange={e => set('story', e.target.value)} />
                </Field>
              </div>

              <div className={styles.fields}>
                <div className={styles.panelTitle}>⏱ Программа дня</div>
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#7d766c', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 7, fontFamily: 'var(--font-inter)' }}>Быстрое добавление</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {PRESET_SCHEDULE.map(p => {
                      const active = data.schedule.some(s => s.title === p.title);
                      return (
                        <button key={p.title}
                          style={{ padding: '4px 10px', border: '1px solid rgba(206,197,186,0.6)', borderRadius: 50, background: active ? '#685d4a' : 'transparent', color: active ? '#fff' : '#4b463d', fontSize: 12, cursor: 'pointer', fontFamily: 'var(--font-inter)', transition: 'all 0.15s' }}
                          onClick={() => {
                            if (active) set('schedule', data.schedule.filter(s => s.title !== p.title));
                            else set('schedule', [...data.schedule, p].sort((a, b) => a.time.localeCompare(b.time)));
                          }}>
                          {p.icon} {p.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {data.schedule.map((item, i) => (
                    <div key={i} style={{ display: 'grid', gridTemplateColumns: '68px 32px 1fr 26px', gap: 5, alignItems: 'center', padding: '7px 9px', background: '#f5faff', border: '1px solid rgba(206,197,186,0.35)', borderRadius: 10 }}>
                      <input className="input-field" style={{ padding: '4px 2px', fontSize: 12, textAlign: 'center' }} placeholder="15:00" type="time" value={item.time} onChange={e => { const s = [...data.schedule]; s[i] = { ...s[i], time: e.target.value }; set('schedule', s); }} />
                      <input className="input-field" style={{ padding: '4px 2px', fontSize: 15, textAlign: 'center' }} value={item.icon} onChange={e => { const s = [...data.schedule]; s[i] = { ...s[i], icon: e.target.value }; set('schedule', s); }} />
                      <input className="input-field" style={{ padding: '4px 6px', fontSize: 12 }} placeholder="Событие" value={item.title} onChange={e => { const s = [...data.schedule]; s[i] = { ...s[i], title: e.target.value }; set('schedule', s); }} />
                      <button onClick={() => set('schedule', data.schedule.filter((_, j) => j !== i))} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#e74c3c', fontSize: 18, padding: 0, lineHeight: 1 }}>×</button>
                    </div>
                  ))}
                </div>
                <button style={{ width: '100%', padding: 9, border: '1.5px dashed rgba(206,197,186,0.7)', borderRadius: 10, background: 'transparent', fontSize: 12, color: '#685d4a', cursor: 'pointer', fontFamily: 'var(--font-inter)', fontWeight: 600, marginTop: 8 }}
                  onClick={() => set('schedule', [...data.schedule, { time: '', title: '', icon: '✦' }])}>
                  + Добавить вручную
                </button>
              </div>

              <div className={styles.fields}>
                <div className={styles.panelTitle}>ДРЕСС-КОД</div>
                <Field label="Подпись дресс-кода">
                  <input className="input-field" placeholder="Пастельные тона" value={data.dressCode} onChange={e => set('dressCode', e.target.value)} />
                </Field>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#7d766c', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 7, fontFamily: 'var(--font-inter)' }}>Цвета палитры</div>
                <div style={{ marginBottom: 14 }}>
                  <div className={styles.colorSwatches} style={{ flexWrap: 'wrap', marginBottom: 12 }}>
                    {(data.dressCodeColors || []).map(hex => (
                      <div key={hex} title={hex}
                        className={`${styles.swatch} ${styles.swatchActive}`}
                        style={{ background: hex, position: 'relative' }}
                        onClick={() => {
                          set('dressCodeColors', data.dressCodeColors.filter(x => x !== hex));
                        }}
                      >
                         <div style={{ position: 'absolute', top: -5, right: -5, background: '#e74c3c', color: 'white', borderRadius: '50%', width: 14, height: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, cursor: 'pointer' }}>×</div>
                      </div>
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input type="color" value={newColorHex} onChange={e => setNewColorHex(e.target.value)} style={{ width: 40, height: 40, padding: 0, border: 'none', borderRadius: 8, cursor: 'pointer' }} />
                    <input type="text" className="input-field" value={newColorHex} onChange={e => setNewColorHex(e.target.value)} style={{ flex: 1, fontFamily: 'monospace' }} />
                    <button onClick={handleAddColor} style={{ padding: '10px 16px', background: '#685d4a', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>Добавить</button>
                  </div>
                </div>

                <div style={{ marginBottom: 14 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#7d766c', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 7, fontFamily: 'var(--font-inter)' }}>Фото образа</div>
                  <input ref={dressPhotoRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={e => e.target.files?.[0] && upload(e.target.files[0], 'dressCodePhoto')} />
                  <div className={styles.dropzone}
                    onClick={() => dressPhotoRef.current?.click()}
                    style={data.dressCodePhoto ? { backgroundImage: `url(${apiBase}${data.dressCodePhoto})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}}>
                    {!data.dressCodePhoto && (
                      <div className={styles.dropzoneInner}>
                        <span className={styles.dropzoneIcon}>👗</span>
                        <span>Пример образа</span>
                        <span className={styles.dropzoneHint}>JPG, PNG до 10 MB</span>
                      </div>
                    )}
                    {data.dressCodePhoto && <div className={styles.dropzoneOverlay}>Изменить</div>}
                  </div>
                  {data.dressCodePhoto && (
                    <button style={{ marginTop: 6, width: '100%', padding: 6, border: '1px solid rgba(231,76,60,0.3)', borderRadius: 8, background: 'transparent', fontSize: 11, color: '#e74c3c', cursor: 'pointer' }}
                      onClick={() => set('dressCodePhoto', '')}>Удалить фото</button>
                  )}
                </div>
              </div>
              </>)}
            </div>

            {/* У разделов по схеме «Завершить» — в конце последнего раздела */}
            {!sections && <div className={styles.sidebarFooter}>
              <button className={styles.finishBtn} onClick={handleShare}>
                ЗАВЕРШИТЬ ДИЗАЙН ✓
              </button>
            </div>}
          </aside>
        </div>
      </div>

      {showAuthModal && (
        <AuthModal onSuccess={() => { setShowAuthModal(false); }} onClose={() => { shareAfterAuthUntil = 0; setShowAuthModal(false); }} />
      )}
    </>
  );
}

// ─── Движок полей по схеме шаблона ─────────────────────────────────────────────
const iconBtn = (disabled: boolean): React.CSSProperties => ({
  width: 34, height: 34, border: '1px solid rgba(206,197,186,0.6)', borderRadius: 10,
  // Значок — векторный и по центру: текстовые «×» и «↑» у шрифта сидят ниже середины
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  background: '#fff', cursor: disabled ? 'default' : 'pointer', fontSize: 14, lineHeight: 1,
  color: disabled ? '#ccc' : '#685d4a', padding: 0,
});

function CharCounter({ value, max }: { value: string; max: number }) {
  const len = (value || '').length;
  return (
    <div className={`${styles.charCounter} ${len >= max ? styles.charCounterFull : ''}`}>
      {len} / {max}
    </div>
  );
}

function SchemaFieldRenderer({ field, value, fallback, onChange, apiBase, templateId, weddingDate, uploadImage, uploadAudio, frame, slot, onFrame, photoCutout, onPhotoCutout, ai, customIcons, onCustomIcons }: {
  field: TemplateField;
  /** choice: что считается выбранным, пока пара не выбирала (field.defaultValue) */
  fallback?: string;
  templateId?: string;
  weddingDate?: string;   // срок ответа в готовых текстах анкеты
  value: any;
  onChange: (v: any) => void;
  apiBase: string;
  uploadImage: (f: File) => Promise<string | null>;
  uploadAudio: (f: File) => Promise<string | null>;
  frame: PhotoFrame | null;
  slot?: PhotoSlot;
  onFrame: (f: PhotoFrame | null) => void;
  photoCutout?: PhotoCutout;
  onPhotoCutout?: (photo: PhotoCutout | null, value: string) => void;
  /** ИИ-персонажи из фото (поле с aiCharacter, «Новый уровень») */
  ai?: AiCharacterProps;
  customIcons?: string[];
  onCustomIcons?: (icons: string[]) => void;
}) {
  // Лимиты символов, чтобы длинный текст не ломал вёрстку шаблона.
  // Явный field.maxLength имеет приоритет; ссылки (URL) без лимита.
  const isLink = /link$/i.test(field.id);
  const textMax = field.maxLength ?? (isLink ? undefined : 70);
  const areaMax = field.maxLength ?? 300;
  // Подпись над полем привязана к нему: нажатие по ней ставит курсор в поле
  const inputId = `field-${field.id}`;
  switch (field.type) {
    case 'text':
      return (
        <Field label={field.label} htmlFor={inputId}>
          <input id={inputId} className="input-field" placeholder={field.hint || ''} maxLength={textMax}
            value={value || ''} onChange={e => onChange(e.target.value)} />
          {textMax ? <CharCounter value={value} max={textMax} /> : null}
        </Field>
      );
    case 'textarea': {
      // Готовые тексты — заглавными, если так набран текст шаблона («Флоральный»)
      const defs = TEMPLATE_DEFAULTS[templateId || ''];
      const def = field.scope === 'data' ? (defs as Record<string, unknown> | undefined)?.[field.id] : defs?.custom?.[field.id];
      const variants = textVariantsFor(field.id, { maxLength: areaMax, weddingDate, upperCase: isUpperCaseText(typeof def === 'string' ? def : '') });
      return (
        <Field label={field.label} htmlFor={inputId}>
          <textarea id={inputId} className="input-field" rows={5} placeholder={field.hint || ''} maxLength={areaMax}
            value={value || ''} onChange={e => onChange(e.target.value)} />
          <CharCounter value={value} max={areaMax} />
          {variants.length > 0 && <TextVariants label={field.label} variants={variants} value={value || ''} onPick={onChange} />}
        </Field>
      );
    }
    case 'image':
      return (
        <Field label={field.label}>
          <ImagePicker
            value={value || ''}
            // Новое фото — старый кадр к нему не подходит, начинаем с положения по умолчанию
            onChange={v => {
              if (v !== (value || '') && frame) onFrame(null);
              if (field.removeBackground && onPhotoCutout) onPhotoCutout(null, v); else onChange(v);
            }}
            apiBase={apiBase} uploadImage={uploadImage}
            frame={frame} slot={slot} onFrame={onFrame}
            removeBackground={field.removeBackground}
            ai={ai}
            photoCutout={photoCutout?.resultUrl === value ? photoCutout : undefined}
            onPhotoCutout={photo => {
              if (frame) onFrame(null);
              onPhotoCutout?.(photo, photo?.resultUrl ?? photoCutout?.originalUrl ?? '');
            }}
          />
        </Field>
      );
    case 'audio':
      return (
        <Field label={field.label}>
          <AudioPicker value={value || ''} onChange={onChange} apiBase={apiBase} templateId={templateId} uploadAudio={uploadAudio} hint={field.hint} />
        </Field>
      );
    case 'colorList':
      return (
        <Field label={field.label}>
          <ColorListEditor value={value || []} onChange={onChange} />
        </Field>
      );
    case 'schedule':
      return <ScheduleEditor value={value || []} onChange={onChange} iconSet={field.iconSet} withDesc={field.withDesc} noIcon={field.noIcon}
        apiBase={apiBase} uploadImage={uploadImage} customIcons={customIcons} onCustomIcons={onCustomIcons} />;
    case 'drinks':
      return <DrinksEditor value={value || []} onChange={onChange} />;
    case 'chat':
      return (
        <Field label={field.label}>
          <ChatEditor value={Array.isArray(value) ? value : []} onChange={onChange} hint={field.hint} />
        </Field>
      );
    case 'toggle': {
      // Не задано — включено: так поле работает и у пар, созданных до его появления.
      // defaultOff — наоборот: новая возможность сама не включается у готовых сайтов.
      const on = field.defaultOff ? value === true : value !== false;
      return (
        <label className={styles.toggleRow}>
          <span>{field.label}</span>
          <input type="checkbox" role="switch" checked={on} onChange={e => onChange(e.target.checked)} className={styles.toggleInput} />
        </label>
      );
    }
    case 'choice': {
      // Не задано — вариант по умолчанию (fallback, напр. родной цвет печати выбранного
      // конверта) или первый: так поле работает и у сайтов, созданных до его появления.
      const opts = field.options || [];
      const cur = opts.some(o => o.value === value) ? value
        : opts.some(o => o.value === fallback) ? fallback : opts[0]?.value;
      return (
        <Field label={field.label}>
          {/* Плитки, как образцы цвета в конфигураторах */}
          <div role="radiogroup" aria-label={field.label} className={styles.choiceGrid}>
            {opts.map(o => {
              const on = o.value === cur;
              return (
                <button key={o.value} type="button" role="radio" aria-checked={on} title={o.label} onClick={() => onChange(o.value)}
                  className={styles.choiceTile}>
                  <span className={styles.choiceSwatch}
                    style={o.image && o.fit === 'contain'
                      // значок с прозрачным фоном — целиком, с полями, на светлой плитке
                      ? { background: `url("${o.image}") center / contain no-repeat content-box, ${o.color || '#f6f2ec'}`, padding: 10, boxSizing: 'border-box' }
                      : { background: o.image ? `center / cover no-repeat url("${o.image}")` : o.color || '#ccc' }} />
                  {o.label}
                </button>
              );
            })}
          </div>
          {field.hint ? <div style={{ fontSize: 13, lineHeight: 1.45, color: '#8a8378', marginTop: 10, fontFamily: 'var(--font-inter)' }}>{field.hint}</div> : null}
        </Field>
      );
    }
    case 'rsvpQuestions':
      return (
        <Field label={field.label}>
          <RsvpQuestionsPicker value={Array.isArray(value) ? value : []} onChange={onChange} />
        </Field>
      );
    case 'customQuestions':
      return (
        <Field label={field.label}>
          <CustomQuestionsEditor value={Array.isArray(value) ? value : []} onChange={onChange} hint={field.hint} />
        </Field>
      );
    default:
      return null;
  }
}

/* Свои вопросы анкеты (до RSVP_CUSTOM_MAX): текст, тип ответа и, у выбора, варианты —
   по одному в строке. Гость видит их в конце анкеты (общий модуль rsvp-count.js). */
function CustomQuestionsEditor({ value, onChange, hint }: {
  value: RsvpCustomQ[]; onChange: (v: RsvpCustomQ[]) => void; hint?: string;
}) {
  const items = value;
  const set = (i: number, patch: Partial<RsvpCustomQ>) => onChange(items.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  const remove = (i: number) => onChange(items.filter((_, j) => j !== i));
  const add = () => onChange([...items, { q: '', t: 'text' }]);
  return (
    <div style={{ marginBottom: 4 }}>
      {hint ? <div style={{ fontSize: 13, lineHeight: 1.45, color: '#8a8378', margin: '0 0 10px', fontFamily: 'var(--font-inter)' }}>{hint}</div> : null}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {items.map((it, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 10, borderRadius: 14, background: '#f6f2ec' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, alignItems: 'center' }}>
              <input className="input-field" style={{ minHeight: 48, padding: '0 14px' }} maxLength={120} placeholder="Вопрос гостям"
                value={it.q} onChange={e => set(i, { q: e.target.value })} aria-label={`Вопрос ${i + 1}`} />
              <button type="button" onClick={() => remove(i)} aria-label="Удалить вопрос" style={{ ...iconBtn(false), color: '#e74c3c' }}><X size={15} strokeWidth={2.2} aria-hidden /></button>
            </div>
            <select className="input-field" style={{ minHeight: 48, padding: '0 14px' }} value={it.t} aria-label={`Тип ответа на вопрос ${i + 1}`}
              onChange={e => set(i, { t: e.target.value as RsvpCustomQ['t'] })}>
              <option value="text">Гость пишет ответ сам</option>
              <option value="one">Выбор одного варианта</option>
              <option value="many">Выбор нескольких вариантов</option>
            </select>
            {it.t !== 'text' ? (
              <textarea className="input-field" rows={3} style={{ padding: '12px 14px', resize: 'vertical' }}
                placeholder={'Варианты — по одному в строке\nНужно минимум два'}
                value={(it.options || []).join('\n')} aria-label={`Варианты ответа на вопрос ${i + 1}`}
                onChange={e => set(i, { options: e.target.value.split('\n').slice(0, 8) })} />
            ) : null}
          </div>
        ))}
      </div>
      {items.length < RSVP_CUSTOM_MAX ? (
        <button type="button" onClick={add} className={styles.addRowBtn}>+ Добавить вопрос</button>
      ) : null}
    </div>
  );
}

/* Готовые вопросы анкеты: галочка — вопрос появится у гостя. Текст вопросов и
   порядок в анкете задаёт общий модуль шаблонов (rsvp-count.js), здесь
   хранится только список включённых. */
function RsvpQuestionsPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter(x => x !== id) : [...value, id]);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {RSVP_QUESTIONS.map(q => {
        const on = value.includes(q.id);
        return (
          <label key={q.id} style={{
            display: 'flex', gap: 12, alignItems: 'flex-start', padding: '12px 14px', borderRadius: 14, cursor: 'pointer',
            border: `1.5px solid ${on ? '#c9a96e' : 'transparent'}`, background: on ? '#fbf5ea' : '#f6f2ec',
            fontFamily: 'var(--font-inter)',
          }}>
            <input type="checkbox" checked={on} onChange={() => toggle(q.id)}
              style={{ width: 18, height: 18, margin: '2px 0 0', flexShrink: 0, accentColor: '#1f1c19', cursor: 'pointer' }} />
            <span>
              <span style={{ display: 'block', fontSize: 15, fontWeight: 600, color: '#2b2925' }}>{q.label}</span>
              <span style={{ display: 'block', fontSize: 13, color: '#8a8378', marginTop: 2 }}>{q.hint}</span>
            </span>
          </label>
        );
      })}
    </div>
  );
}

/* ─── Превью следует за правкой ────────────────────────────────────────────
   Превью — iframe шаблона с того же сайта, до его документа можно дотянуться.
   Ищем элемент поля: id поля == data-edit в шаблоне, а у полей без своего
   элемента — по PREVIEW_TARGETS. Листаем только внутри iframe: scrollIntoView
   прокрутил бы и саму страницу редактора (на телефоне — прочь от полей). */
const PREVIEW_TARGETS: Record<string, string[]> = {
  schedule: ['[data-edit="programTitle"]', '.timeline', '.timeline-inner', '.tl-svg', '.schedule', '.sched-row', '[data-block="schedule"]'],
  dressCodeColors: ['[data-edit="palette"]', '[data-edit="swatches"]', '[data-edit="dressCode"]'],
  venueAddress: ['[data-wc-map]', '[data-edit="venue"]'],
  mapLink: ['[data-wc-map]', '[data-edit="venue"]'],
  showMap: ['[data-wc-map]', '[data-edit="venue"]'],
  drinks: ['form'],
  rsvpMaybe: ['[data-wc-maybe]', 'form'],
  rsvpChildren: ['[data-rsvp-count]', 'form'],
  rsvpQuestions: ['[data-wc-q]', 'form'],
  rsvpCustomQ: ['[data-wc-q="custom"]', '[data-wc-q]', 'form'],
  rsvpCustomQs: ['[data-wc-q^="cq"]', '[data-wc-q]', 'form'],
};

function findPreviewTarget(doc: Document, id: string): HTMLElement | null {
  const selectors = id.startsWith('section:')
    ? [`[data-wc-section="${CSS.escape(id.slice(8))}"]`]
    : [`[data-edit="${CSS.escape(id)}"]`, ...(PREVIEW_TARGETS[id] || [])];
  for (const sel of selectors) {
    // Спрятанное (display:none, неактивная вкладка дресс-кода) не годится
    const hit = Array.from(doc.querySelectorAll<HTMLElement>(sel)).find(el => el.getClientRects().length > 0);
    if (hit) return hit;
  }
  return null;
}

// Повтор того же блока подряд (фокус прыгает между полями раздела) превью не дёргает
let lastReveal = { key: '', at: 0 };

function scrollPreviewTo(frame: HTMLIFrameElement | null | undefined, ids: string[]) {
  const key = ids.join('|');
  const now = Date.now();
  if (lastReveal.key === key && now - lastReveal.at < 1500) return;
  lastReveal = { key, at: now };

  const doc = frame?.contentDocument;
  const win = frame?.contentWindow;
  if (!doc || !win || !doc.body) return;
  let el: HTMLElement | null = null;
  for (const id of ids) { el = findPreviewTarget(doc, id); if (el) break; }
  if (!el) return;

  // Ближайший прокручиваемый предок внутри шаблона, иначе сам документ
  const root = (doc.scrollingElement || doc.documentElement) as HTMLElement;
  let box: HTMLElement | null = el.parentElement;
  while (box && box !== doc.body && box !== doc.documentElement &&
         !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(win.getComputedStyle(box).overflowY))) {
    box = box.parentElement;
  }
  const scroller = box && box !== doc.body && box !== doc.documentElement ? box : root;
  const viewTop = scroller === root ? 0 : scroller.getBoundingClientRect().top;
  const viewHeight = scroller === root ? win.innerHeight : scroller.clientHeight;
  const top = el.getBoundingClientRect().top - viewTop + scroller.scrollTop - viewHeight * 0.2;
  scroller.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });

  // Короткая подсветка: видно, какой блок сейчас правится
  if (!doc.getElementById('wc-editor-flash-css')) {
    const st = doc.createElement('style');
    st.id = 'wc-editor-flash-css';
    st.textContent = '.wc-editor-flash{outline:2px solid rgba(140,107,101,.55)!important;outline-offset:6px;border-radius:6px}';
    doc.head.appendChild(st);
  }
  el.classList.add('wc-editor-flash');
  const target = el;
  setTimeout(() => target.classList.remove('wc-editor-flash'), 1300);
}

/* Фоновая мелодия: готовые мелодии (MUSIC_LIBRARY) с прослушиванием,
   своя мелодия (загрузить / заменить) и «Без музыки». */
function AudioPicker({ value, onChange, apiBase, templateId, uploadAudio, hint }: {
  value: string; onChange: (v: string) => void; apiBase: string; templateId?: string;
  uploadAudio: (f: File) => Promise<string | null>; hint?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState('');   // какая мелодия сейчас звучит в прослушивании
  // Готовые мелодии лежат во фронтенде (/invite/…), загруженные — на API
  const resolve = (url: string) => !url ? ''
    : (/^https?:\/\//.test(url) || url.startsWith('/invite/')) ? url
      : url.startsWith('/') ? apiBase + url : url;
  const own = value && !musicTrackByUrl(value) ? value : '';
  const ownName = own ? decodeURIComponent(own.split('/').pop() || 'мелодия') : '';

  useEffect(() => () => { audioRef.current?.pause(); }, []);
  // Музыка сайта в превью пошла (кнопка в углу или выбор мелодии) — прослушивание замолкает
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.data?.type === 'wc:music' && e.data.playing) audioRef.current?.pause();
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  const toggle = (url: string) => {
    const a = audioRef.current;
    if (!a) return;
    if (playing === url) { a.pause(); return; }
    // Музыка сайта в превью (оно в iframe того же сайта) — на паузу: две мелодии вместе не играют
    document.querySelectorAll('iframe').forEach(f => {
      try { (f.contentWindow as (Window & { WCMusic?: { pause: () => void } }) | null)?.WCMusic?.pause(); } catch { /* чужой iframe */ }
    });
    a.src = resolve(url);
    a.play().then(() => setPlaying(url)).catch(() => setPlaying(''));
  };

  const row = (key: string, url: string, title: string, sub: string, onSelect?: () => void) => {
    const selected = value === url;
    const isPlaying = playing === url;
    return (
      <div key={key} role="radio" aria-checked={selected} tabIndex={0}
        onClick={onSelect}
        onKeyDown={e => { if ((e.key === 'Enter' || e.key === ' ') && onSelect) { e.preventDefault(); onSelect(); } }}
        style={{
          display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', borderRadius: 14, cursor: onSelect ? 'pointer' : 'default',
          border: selected ? '1.5px solid #c9a96e' : '1.5px solid transparent',
          background: selected ? '#fbf5ea' : '#f6f2ec', fontFamily: 'var(--font-inter)',
        }}>
        <button type="button" aria-label={isPlaying ? `Остановить «${title}»` : `Послушать «${title}»`}
          onClick={e => { e.stopPropagation(); toggle(url); }}
          style={{ flex: 'none', width: 36, height: 36, borderRadius: '50%', border: '1px solid rgba(104,93,74,0.25)', background: '#fff', color: '#4b463d', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}>
          {isPlaying
            ? <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="1.5" width="3" height="9" rx="1" fill="currentColor" /><rect x="7" y="1.5" width="3" height="9" rx="1" fill="currentColor" /></svg>
            : <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.6v8.8L10.2 6z" fill="currentColor" /></svg>}
        </button>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'block', fontSize: 15, color: '#2b2925', lineHeight: 1.3 }}>{title}</span>
          <span style={{ display: 'block', fontSize: 13, color: '#8a8175', lineHeight: 1.35, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sub}</span>
        </span>
        {selected && <span aria-hidden="true" style={{ flex: 'none', fontSize: 15, color: '#8a6d2f' }}>✓</span>}
      </div>
    );
  };

  return (
    <div>
      <input ref={inputRef} type="file" accept="audio/*" style={{ display: 'none' }}
        onChange={async e => {
          const f = e.target.files?.[0];
          if (f) { const u = await uploadAudio(f); if (u) onChange(u); }
          if (inputRef.current) inputRef.current.value = '';
        }} />
      <audio ref={audioRef} preload="none" onPause={() => setPlaying('')} onEnded={() => setPlaying('')} />
      <div role="radiogroup" aria-label="Фоновая мелодия" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {musicLibraryFor(templateId).map(t => row(t.id, t.url, t.title, `${t.author} · ${t.kind} · ${t.duration}`, () => onChange(t.url)))}
        {own && row('own', own, 'Своя мелодия', ownName)}
      </div>
      {!value && (
        <p style={{ margin: '8px 0 0', fontSize: 12, color: '#8a8175', fontFamily: 'var(--font-inter)' }}>Сейчас сайт без музыки</p>
      )}
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        <button type="button" onClick={() => inputRef.current?.click()} className={styles.softBtn}>
          {own ? 'Заменить свою' : 'Загрузить свою'}
        </button>
        {value && (
          <button type="button" onClick={() => { audioRef.current?.pause(); onChange(''); }}
            className={`${styles.softBtn} ${styles.softBtnDanger}`}>
            Без музыки
          </button>
        )}
      </div>
      {hint && <p style={{ margin: '8px 0 0', fontSize: 13, lineHeight: 1.45, color: '#8a8175', fontFamily: 'var(--font-inter)' }}>{hint}</p>}
    </div>
  );
}

interface AiCharacterProps {
  inviteId?: string;
  paid: boolean;
  images: string[];
  onImages: (images: string[]) => void;
}

function ImagePicker({ value, onChange, apiBase, uploadImage, frame, slot, onFrame, removeBackground, photoCutout, onPhotoCutout, ai }: {
  value: string; onChange: (v: string) => void; apiBase: string;
  uploadImage: (f: File) => Promise<string | null>;
  frame?: PhotoFrame | null; slot?: PhotoSlot; onFrame?: (f: PhotoFrame | null) => void;
  removeBackground?: boolean; photoCutout?: PhotoCutout;
  onPhotoCutout?: (photo: PhotoCutout | null) => void;
  ai?: AiCharacterProps;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [showGallery, setShowGallery] = useState(false);
  const [showFrame, setShowFrame] = useState(false);
  const resolve = (url: string) => !url ? ''
    : (/^https?:\/\//.test(url) || url.startsWith('data:') || url.startsWith('/invite/')) ? url
      : url.startsWith('/') ? apiBase + url : url;
  // Показываем и кадрируем текущее фото: своё либо демо-фото из шаблона.
  const frameSrc = value ? resolve(value) : (slot?.src || '');
  const canFrame = !!onFrame && !!frameSrc;
  return (
    <div>
      <input ref={inputRef} type="file" accept="image/*" style={{ display: 'none' }}
        onChange={async e => {
          const f = e.target.files?.[0];
          if (f) { const u = await uploadImage(f); if (u) onChange(u); }
          if (inputRef.current) inputRef.current.value = '';
        }} />
      <div className={styles.dropzone}
        onClick={() => inputRef.current?.click()}
        style={frameSrc ? { backgroundImage: `url(${frameSrc})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}}>
        {!frameSrc && (
          <div className={styles.dropzoneInner}>
            <span className={styles.dropzoneIcon}>📷</span>
            <span>Загрузить фото</span>
            <span className={styles.dropzoneHint}>JPG, PNG до 10 MB</span>
          </div>
        )}
        {frameSrc && <div className={styles.dropzoneOverlay}>Изменить</div>}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
        <button type="button" onClick={() => setShowGallery(true)} className={styles.softBtn}>
          🖼 Из галереи
        </button>
        {canFrame && (
          <button type="button" onClick={() => setShowFrame(s => !s)} aria-expanded={showFrame}
            className={`${styles.softBtn} ${showFrame || frame ? styles.softBtnOn : ''}`}>
            ✥ Кадрировать
          </button>
        )}
        {value && (
          <button type="button" onClick={() => onChange('')} className={`${styles.softBtn} ${styles.softBtnDanger}`}>
            Удалить
          </button>
        )}
      </div>
      {showFrame && canFrame && onFrame && (
        <PhotoFrameEditor src={frameSrc} frame={frame ?? null} slot={slot} onChange={onFrame} />
      )}
      {removeBackground && onPhotoCutout && frameSrc && <BackgroundRemovalEditor key={frameSrc}
        src={frameSrc} originalUrl={value || slot?.src || ''} saved={photoCutout} apiBase={apiBase}
        onApply={onPhotoCutout} onRestore={() => onPhotoCutout(null)} />}
      {ai && <AiCharacterEditor inviteId={ai.inviteId} paid={ai.paid} source={value} images={ai.images}
        apiBase={apiBase} onImages={ai.onImages} onApply={onChange} />}
      {showGallery && <GalleryModal onPick={u => { onChange(u); setShowGallery(false); }} onClose={() => setShowGallery(false)} />}
    </div>
  );
}

function GalleryModal({ onPick, onClose }: { onPick: (u: string) => void; onClose: () => void }) {
  return (
    <div onClick={onClose}
      style={{ position: 'fixed', inset: 0, zIndex: 10001, background: 'rgba(13,11,9,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div onClick={e => e.stopPropagation()}
        style={{ width: '100%', maxWidth: 560, maxHeight: '80vh', background: '#fff', borderRadius: 14, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid rgba(206,197,186,0.4)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontFamily: 'var(--font-inter)', fontWeight: 700, fontSize: 14, color: '#0e1d26' }}>Встроенная галерея</span>
          <button onClick={onClose} style={{ background: 'none', border: 'none', fontSize: 18, cursor: 'pointer', color: '#7d766c' }}>✕</button>
        </div>
        <div style={{ padding: 14, overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 10 }}>
          {BUILTIN_GALLERY.map(src => (
            <button key={src} onClick={() => onPick(src)}
              style={{ aspectRatio: '1 / 1', border: '1px solid rgba(206,197,186,0.5)', borderRadius: 10, overflow: 'hidden', cursor: 'pointer', padding: 0, background: '#f5f0e8' }}>
              <img src={src} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function ColorListEditor({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const colors = Array.isArray(value) ? value : [];
  const [hex, setHex] = useState('#c79bd6');
  return (
    <div style={{ marginBottom: 4 }}>
      <div className={styles.colorSwatches} style={{ flexWrap: 'wrap', marginBottom: 12 }}>
        {colors.map((c, i) => (
          <div key={c + i} title={c} className={`${styles.swatch} ${styles.swatchActive}`}
            style={{ background: c, position: 'relative' }}
            onClick={() => onChange(colors.filter((_, j) => j !== i))}>
            <div style={{ position: 'absolute', top: -5, right: -5, background: '#e74c3c', color: 'white', borderRadius: '50%', width: 14, height: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><X size={9} strokeWidth={3} aria-hidden /></div>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <input type="color" value={hex} onChange={e => setHex(e.target.value)} aria-label="Выбрать цвет" className={styles.colorPick} />
        <input type="text" className="input-field" value={hex} onChange={e => setHex(e.target.value)} aria-label="Код цвета" style={{ flex: 1, minWidth: 0, minHeight: 48, padding: '0 14px', fontVariantNumeric: 'tabular-nums' }} />
        <button type="button" onClick={() => { if (!colors.includes(hex)) onChange([...colors, hex]); }} className={styles.inkBtn}>Добавить</button>
      </div>
    </div>
  );
}

/** Своя иконка программы: уменьшить до 256 px, а если у картинки светлый непрозрачный фон по
    краям (иконка «на белом»), сделать его прозрачным — иначе на цветной подложке шаблона будет
    белый квадрат. Убирается только фон, связанный с краями: белые детали внутри рисунка остаются. */
async function prepareIcon(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;
  const scale = Math.min(1, 256 / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale)), h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return file;
  ctx.drawImage(bitmap, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const light = (p: number) => d[p * 4 + 3] > 0 && d[p * 4] > 215 && d[p * 4 + 1] > 215 && d[p * 4 + 2] > 215;
  const corners = [0, w - 1, (h - 1) * w, h * w - 1];
  if (corners.every(p => d[p * 4 + 3] > 250 && light(p))) {
    const seen = new Uint8Array(w * h);
    const stack: number[] = [];
    const push = (x: number, y: number) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const p = y * w + x;
      if (seen[p]) return;
      seen[p] = 1;
      if (light(p)) stack.push(p);
    };
    for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
    for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
    while (stack.length) {
      const p = stack.pop() as number;
      d[p * 4 + 3] = 0;
      const x = p % w, y = (p - x) / w;
      push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
    }
    ctx.putImageData(img, 0, 0);
  }
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
  return blob ? new File([blob], 'icon.png', { type: 'image/png' }) : file;
}

const CUSTOM_ICONS_MAX = 12;

function ScheduleEditor({ value, onChange, iconSet, withDesc, noIcon, apiBase, uploadImage, customIcons, onCustomIcons }: {
  value: ScheduleItem[]; onChange: (v: ScheduleItem[]) => void; iconSet?: string; withDesc?: boolean; noIcon?: boolean;
  apiBase?: string; uploadImage?: (f: File) => Promise<string | null>;
  customIcons?: string[]; onCustomIcons?: (icons: string[]) => void;
}) {
  const items = Array.isArray(value) ? value : [];
  const builtIn = (iconSet && ICON_SETS[iconSet]) || [];
  // Свои иконки пары — в той же галерее, после иконок шаблона (хранятся в customData.scheduleIcons)
  const own = builtIn.length > 0 && Array.isArray(customIcons) ? customIcons.filter(ic => typeof ic === 'string' && ic) : [];
  const icons = [...builtIn, ...own.filter(ic => !builtIn.includes(ic))];
  const canUpload = builtIn.length > 0 && !!uploadImage && !!onCustomIcons;
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploadFor, setUploadFor] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const src = (ic: string) => ic.startsWith('/') && !ic.startsWith('/invite/') ? `${apiBase || ''}${ic}` : ic;
  // Пока файл загружается, пару могут поправить другие пункты — после загрузки берём свежие данные
  const latest = useRef({ items, own, onChange, onCustomIcons });
  useEffect(() => { latest.current = { items, own, onChange, onCustomIcons }; });
  const upload = async (file: File, i: number) => {
    setUploading(true);
    try {
      const url = await uploadImage!(await prepareIcon(file));
      if (!url) return;
      const now = latest.current;
      now.onCustomIcons?.([...now.own.filter(ic => ic !== url), url].slice(-CUSTOM_ICONS_MAX));
      if (now.items[i]) now.onChange(now.items.map((it, j) => (j === i ? { ...it, icon: url } : it)));
    } finally {
      setUploading(false);
    }
  };
  // Убрать свою иконку из галереи: пункты с ней получают первую иконку шаблона
  const forget = (ic: string) => {
    onCustomIcons!(own.filter(x => x !== ic));
    if (items.some(it => it.icon === ic)) onChange(items.map(it => (it.icon === ic ? { ...it, icon: builtIn[0] || '' } : it)));
  };
  // Программа не может остаться пустой: последний пункт удалить нельзя.
  const lastOne = items.length <= 1;
  const update = (i: number, patch: Partial<ScheduleItem>) =>
    onChange(items.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  const move = (i: number, dir: number) => {
    const j = i + dir; if (j < 0 || j >= items.length) return;
    const s = [...items]; const t = s[i]; s[i] = s[j]; s[j] = t; onChange(s);
  };
  const remove = (i: number) => { if (lastOne) return; onChange(items.filter((_, j) => j !== i)); };
  const add = () => onChange([...items, { time: '', title: '', icon: icons[0] || '', ...(withDesc ? { desc: '' } : {}) }]);
  return (
    <div style={{ marginBottom: 4 }}>
      {canUpload && (
        <input ref={fileRef} type="file" accept="image/png,image/webp,image/jpeg" style={{ display: 'none' }}
          onChange={async e => {
            const f = e.target.files?.[0];
            if (f && uploadFor !== null) await upload(f, uploadFor);
            if (fileRef.current) fileRef.current.value = '';
          }} />
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {items.map((item, i) => (
          <div key={i} style={{ padding: 12, background: '#fff', border: '1px solid #ece5da', borderRadius: 16 }}>
            {icons.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 7 }}>
                {icons.map(ic => {
                  const mine = own.includes(ic);
                  return (
                    <span key={ic} style={{ position: 'relative', display: 'inline-flex' }}>
                      <button type="button" onClick={() => update(i, { icon: ic })} aria-label={mine ? 'Своя иконка' : 'Иконка шаблона'} aria-pressed={item.icon === ic}
                        style={{ width: 34, height: 34, padding: 3, borderRadius: 8, cursor: 'pointer', background: item.icon === ic ? '#efe3d2' : '#fff', border: item.icon === ic ? '2px solid #b08f4f' : '1px solid rgba(206,197,186,0.6)' }}>
                        <img src={src(ic)} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                      </button>
                      {mine && (
                        <button type="button" onClick={() => forget(ic)} title="Убрать из галереи" aria-label="Убрать свою иконку из галереи"
                          style={{ position: 'absolute', top: -5, right: -5, width: 15, height: 15, padding: 0, border: 'none', borderRadius: '50%', background: '#b8a99a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><X size={10} strokeWidth={3} aria-hidden /></button>
                      )}
                    </span>
                  );
                })}
                {canUpload && own.length < CUSTOM_ICONS_MAX && (
                  <button type="button" disabled={uploading} onClick={() => { setUploadFor(i); fileRef.current?.click(); }}
                    title="Загрузить свою иконку: PNG с прозрачным фоном или картинку на белом — фон уберём" aria-label="Загрузить свою иконку"
                    style={{ width: 34, height: 34, padding: 0, borderRadius: 8, cursor: uploading ? 'wait' : 'pointer', background: '#fff', border: '1.5px dashed rgba(176,143,79,0.7)', color: '#b08f4f', fontSize: 16, lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {uploading && uploadFor === i ? '…' : <Plus size={18} strokeWidth={2} aria-hidden />}
                  </button>
                )}
              </div>
            )}
            {/* Название — отдельной строкой во всю ширину: в одной строке со временем и
                кнопками в узкой панели от него оставалось «Сбор гос…» */}
            <div style={{ display: 'grid', gridTemplateColumns: icons.length > 0 || noIcon ? '124px 1fr' : '124px 56px 1fr', gap: 8, alignItems: 'center' }}>
              <input className="input-field" type="time" style={{ minHeight: 48, padding: '0 10px', textAlign: 'center' }} value={item.time} onChange={e => update(i, { time: e.target.value })} aria-label="Время" />
              {icons.length === 0 && !noIcon && (
                <input className="input-field" style={{ minHeight: 48, padding: '0 4px', textAlign: 'center' }} placeholder="✦" value={item.icon} onChange={e => update(i, { icon: e.target.value })} title="Эмодзи (необязательно)" aria-label="Эмодзи" />
              )}
              <div style={{ display: 'flex', gap: 2, justifySelf: 'end' }}>
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} style={iconBtn(i === 0)} aria-label="Выше"><ArrowUp size={14} strokeWidth={2} aria-hidden /></button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === items.length - 1} style={iconBtn(i === items.length - 1)} aria-label="Ниже"><ArrowDown size={14} strokeWidth={2} aria-hidden /></button>
                <button type="button" onClick={() => remove(i)} disabled={lastOne} aria-label="Удалить пункт"
                  title={lastOne ? 'Программа не может быть пустой — сначала добавьте другой пункт' : 'Удалить пункт'}
                  style={{ ...iconBtn(lastOne), color: lastOne ? '#ccc' : '#e74c3c' }}><X size={15} strokeWidth={2.2} aria-hidden /></button>
              </div>
            </div>
            <input className="input-field" style={{ marginTop: 8, minHeight: 48, padding: '0 14px' }} placeholder="Событие, например «Сбор гостей»"
              value={item.title} onChange={e => update(i, { title: e.target.value })} aria-label="Название пункта" />
            {withDesc && (
              <textarea className="input-field" rows={2} placeholder="Описание (необязательно)" style={{ marginTop: 8, minHeight: 88 }}
                value={item.desc || ''} onChange={e => update(i, { desc: e.target.value })} aria-label="Описание пункта" />
            )}
          </div>
        ))}
      </div>
      <button type="button" onClick={add} className={styles.addRowBtn}>
        + Добавить пункт
      </button>
    </div>
  );
}

function DrinksEditor({ value, onChange }: {
  value: DrinkOption[]; onChange: (v: DrinkOption[]) => void;
}) {
  const items = Array.isArray(value) ? value : [];
  const update = (i: number, lbl: string) =>
    onChange(items.map((it, j) => (j === i ? { value: it.value, label: lbl } : it)));
  const remove = (i: number) => onChange(items.filter((_, j) => j !== i));
  const add = () => onChange([...items, { value: 'opt_' + (items.length + 1) + '_' + Math.random().toString(36).slice(2, 5), label: '' }]);
  return (
    <div style={{ marginBottom: 4 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {items.map((it, i) => (
          <div key={i} style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, alignItems: 'center' }}>
            <input className="input-field" style={{ minHeight: 48, padding: '0 14px' }} placeholder="Напиток" value={it.label} onChange={e => update(i, e.target.value)} aria-label={`Напиток ${i + 1}`} />
            <button type="button" onClick={() => remove(i)} aria-label="Удалить напиток" style={{ ...iconBtn(false), color: '#e74c3c' }}><X size={15} strokeWidth={2.2} aria-hidden /></button>
          </div>
        ))}
      </div>
      <button type="button" onClick={add} className={styles.addRowBtn}>
        + Добавить напиток
      </button>
    </div>
  );
}

/* Переписка пары («Клубника»): сообщения по порядку. У каждого — кто пишет
   (он — слева, это собеседник в шапке чата; она — справа, розовым) и текст.
   У гостя сообщения приходят по очереди, как в мессенджере. */
const CHAT_MAX = 16;
const CHAT_TEXT_MAX = 150;
function ChatEditor({ value, onChange, hint }: {
  value: ChatMessage[]; onChange: (v: ChatMessage[]) => void; hint?: string;
}) {
  const items = Array.isArray(value) ? value : [];
  const set = (i: number, patch: Partial<ChatMessage>) => onChange(items.map((m, j) => (j === i ? { ...m, ...patch } : m)));
  const remove = (i: number) => onChange(items.filter((_, j) => j !== i));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = items.slice();
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  // Новое сообщение — ответ на последнее: сторона меняется
  const add = () => onChange([...items, { from: items[items.length - 1]?.from === 'him' ? 'her' : 'him', text: '' }]);
  const side = (her: boolean): React.CSSProperties => ({
    minWidth: 58, height: 48, padding: '0 10px', borderRadius: 14, cursor: 'pointer',
    border: `1.5px solid ${her ? '#f7a8c9' : 'rgba(206,197,186,0.8)'}`,
    background: her ? '#ff59a9' : '#ecebea', color: her ? '#fff' : '#3a3530',
    fontFamily: 'var(--font-inter)', fontSize: 14, fontWeight: 600,
  });
  return (
    <div style={{ marginBottom: 4 }}>
      {hint ? <div style={{ fontSize: 13, lineHeight: 1.45, color: '#8a8378', margin: '0 0 10px', fontFamily: 'var(--font-inter)' }}>{hint}</div> : null}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {items.map((m, i) => {
          const her = m.from === 'her';
          return (
            <div key={i} style={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto', gap: 8, alignItems: 'start' }}>
              <button type="button" onClick={() => set(i, { from: her ? 'him' : 'her' })} style={side(her)}
                title="Кто пишет — нажмите, чтобы поменять" aria-label={`Сообщение ${i + 1}: пишет ${her ? 'она' : 'он'}. Поменять`}>
                {her ? 'Она' : 'Он'}
              </button>
              <div>
                <textarea className="input-field" rows={2} maxLength={CHAT_TEXT_MAX} value={m.text || ''}
                  onChange={e => set(i, { text: e.target.value })}
                  placeholder={her ? 'Сообщение невесты' : 'Сообщение жениха'} aria-label={`Текст сообщения ${i + 1}`}
                  style={{ minHeight: 48, resize: 'vertical' }} />
                {(m.text || '').length > CHAT_TEXT_MAX - 30 ? <CharCounter value={m.text} max={CHAT_TEXT_MAX} /> : null}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} style={iconBtn(i === 0)} aria-label="Выше"><ArrowUp size={14} strokeWidth={2} aria-hidden /></button>
                <button type="button" onClick={() => remove(i)} aria-label="Удалить сообщение" style={{ ...iconBtn(false), color: '#e74c3c' }}><X size={15} strokeWidth={2.2} aria-hidden /></button>
              </div>
            </div>
          );
        })}
      </div>
      {items.length < CHAT_MAX ? (
        <button type="button" onClick={add} className={styles.addRowBtn}>+ Добавить сообщение</button>
      ) : null}
    </div>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor?: string; children: React.ReactNode }) {
  return (
    <div className={styles.field}>
      <label className={styles.fieldLabel} htmlFor={htmlFor}>{label}</label>
      {children}
    </div>
  );
}

function EditorForSelection() {
  const params = useSearchParams();
  const accountId = useAuthStore(state => state.user?.id || 'guest');
  const key = params.get('id') ? 'id:' + params.get('id') : 'template:' + (params.get('template') || 'vadimdarya');
  return <EditorContent key={`${accountId}:${key}`} />;
}

/* Загрузка на всё окно (EditorBoot) — снаружи Suspense и редактора: она есть уже
   в HTML с сервера (кольца с первой отрисовки) и не начинается заново, когда
   редактор строится повторно (выяснился вход — другой key у EditorContent).
   Кружок ниже виден, только если она перестала ждать раньше, чем загрузился JS. */
export default function EditorPage() {
  return (
    <EditorBoot>
      <Suspense fallback={
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
          <div style={{ width: 36, height: 36, border: '2px solid rgba(206,197,186,0.4)', borderTopColor: '#685d4a', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
        </div>
      }>
        <EditorForSelection />
      </Suspense>
    </EditorBoot>
  );
}
