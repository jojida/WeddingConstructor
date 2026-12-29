/** Публичный адрес сайта (канонические URL, sitemap, OG). */
import { STUDIO_TEMPLATES } from './studioTemplates';
import { UNIVERSAL_INTROS, isUniversalIntro, type UniversalIntro } from './intro-choice';
import { SKETCH_DEMO_DEFAULTS } from './sketch-demo-photos';
import { SKETCH_DEMO_VENUE, SKETCH_LOCATION_TEXT } from './sketch-location';

export const SITE_URL = 'https://weddingcraft.ru';

/** Сообщество ВКонтакте (клипы, посты). В подвале главной и в sameAs разметки Organization. */
export const VK_URL = 'https://vk.ru/weddingcraft_invite';

/** Карточка «онлайн-компании» в Яндекс Бизнесе: пары оставляют там отзывы (кабинет и письмо
    после свадьбы — та же ссылка в backend/src/lib/lifecycleEmails.ts). В Картах и Поиске её нет. */
export const YANDEX_REVIEWS_URL = 'https://yandex.ru/profile/162112565078';

/* ── Реквизиты исполнителя для оферты и политики конфиденциальности ──────────
   Единственное место с реквизитами — страницы /oferta и /privacy читают отсюда.
   При смене статуса (самозанятый → ИП) обновить sellerStatus и добавить ОГРНИП. */
export const LEGAL = {
  sellerName: 'Егиазаров Вадим Каренович',
  /** Родительный падеж — для фразы «офертой Самого-То Такого-То». */
  sellerNameGenitive: 'Егиазарова Вадима Кареновича',
  sellerStatus: 'индивидуальный предприниматель',
  sellerStatusGenitive: 'индивидуального предпринимателя',
  sellerInn: '773422060977',
  /** ОГРНИП — 15 цифр из листа записи ЕГРИП. Пусто — строка не печатается. */
  sellerOgrnip: '325774600364831',
  /** Основание, почему в ценах нет НДС, напр. 'в связи с применением УСН'.
      Пусто — утверждение про НДС в оферте не печатается (лучше молчать, чем соврать). */
  vatNote: '',
  contactEmail: 'support@weddingcraft.ru',
  effectiveDate: '28 августа 2026 г.',
};

/** Дата свадьбы для превью и демо: всегда впереди минимум на ~3 месяца,
    чтобы таймеры обратного отсчёта в шаблонах не показывали ноль.
    Отсчёт идёт не от «сегодня», а от первого числа следующего месяца: пример меняется
    раз в месяц, а не каждый день. Дата попадает в адрес iframe шаблона (?date=…), и при
    ежедневной смене поисковый робот каждый день получал «новые» адреса всех шаблонов
    (Search Console 14.11.26: /invite/<шаблон>/index.html?…date=… — «просканирована,
    но не проиндексирована»).
    now — от какого «сегодня» считать. Где превью рисуются на сервере заранее (каталог),
    его передаёт сервер: иначе дата в HTML дня сборки расходится с датой браузера. */
export function sampleWeddingDate(daysAhead = 90, now = Date.now()): string {
  const today = new Date(now);
  const nextMonth = Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 1);
  return new Date(nextMonth + daysAhead * 86400000).toISOString().slice(0, 10);
}

/** Общая дата для демо и карточки. Сезонным дизайнам можно задать месяц и день. */
export function templateSampleDate(tpl?: unknown, now?: number): string {
  const sample = tpl as { sampleDaysAhead?: number; sampleMonthDay?: string; sampleDateArtwork?: boolean } | undefined;
  // «12 | 13 | 12» в «Кружевном сердце» — часть рисунка. Когда пара
  // выберет дату, она заменит рисунок и в редакторе, и на открытке.
  if (sample?.sampleDateArtwork) return '';
  const earliest = sampleWeddingDate(sample?.sampleDaysAhead ?? 90, now);
  if (!sample?.sampleMonthDay) return earliest;
  // Сохраняем запас для обратного отсчёта и срока ответа гостей.
  const year = Number(earliest.slice(0, 4)) + (sample.sampleMonthDay < earliest.slice(5) ? 1 : 0);
  return `${year}-${sample.sampleMonthDay}`;
}

/** Дедлайн ответа гостей по умолчанию: за 3 недели до свадьбы, формат ДД.ММ.ГГ.
    Никогда не отдаёт дату в прошлом — иначе шаблон просит ответить «до вчера». */
export function rsvpDeadline(weddingDate?: string): string {
  const wedding = weddingDate ? new Date(`${weddingDate}T00:00:00`) : null;
  const valid = wedding && !Number.isNaN(wedding.getTime()) ? wedding : null;
  const soon = new Date(Date.now() + 7 * 86400000);
  const planned = valid ? new Date(valid.getTime() - 21 * 86400000) : new Date(Date.now() + 21 * 86400000);
  const d = planned.getTime() < Date.now() ? soon : planned;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${String(d.getFullYear()).slice(2)}`;
}

/** Дефолты customData шаблона с подставленными токенами ({{rsvpDate}}) и напитками.
    Единая точка для редактора, демо-страниц и превью — чтобы даты не расходились. */
export function templateCustomDefaults(templateId: string, weddingDate?: string): Record<string, any> {
  const defs = TEMPLATE_DEFAULTS[templateId];
  const custom: Record<string, any> = { ...(defs?.custom || {}) };
  const deadline = rsvpDeadline(weddingDate);
  for (const key of Object.keys(custom)) {
    if (typeof custom[key] === 'string') custom[key] = custom[key].replace(/\{\{rsvpDate\}\}/g, deadline);
  }
  if (defs?.drinks) custom.drinks = defs.drinks;
  // «Пока не знаю» — новым сайтам сразу; у сайтов без этого ключа вариант выключен
  custom.rsvpMaybe = true;
  return custom;
}

/* Координаты адресов демо-данных для карты (venue-map.js). У пар их находит
   редактор, у демо и превью редактора нет — без них виджет Яндекса в маленьком
   окне только центрирует карту, без метки. */
const DEMO_MAP_POINTS: Record<string, { lat: number; lon: number }> = {
  'Москва, ул. Крымский Вал, 9': { lat: 55.73144, lon: 37.60342 },   // главный вход Парка Горького
  'г. Сочи, ул. Приморская, 15': { lat: 43.57367, lon: 39.72640 },
  'Москва, ул. Дольская, 1': { lat: 55.61548, lon: 37.68214 },       // усадьба Царицыно («Айвори»)
  'Москва, ул. Юности, 2': { lat: 55.73494, lon: 37.80898 },         // усадьба Кусково («Туманный лес»)
  'Московская обл., Красногорск, пос. Архангельское': { lat: 55.78858, lon: 37.28593 }, // усадьба Архангельское («Ангелы»)
  'Санкт-Петербург, Английская наб., 28': { lat: 59.93379, lon: 30.29436 },             // Дворец бракосочетания №1 («Нежность»)
  'Санкт-Петербург, наб. реки Мойки, 94': { lat: 59.92926, lon: 30.29848 },             // Юсуповский дворец («Витраж»)
};
export function demoMapPoint(address?: string): { q: string; lat: number; lon: number } | undefined {
  const p = address ? DEMO_MAP_POINTS[address] : undefined;
  return p && address ? { q: address, ...p } : undefined;
}

/* Порядок в каталоге: тёмные обложки с белыми именами на фото (Туманный лес,
   Вечер в саду, Айвори, Вадим и Дарья) в сетке на 3 колонки и в ленте на
   телефоне не стоят рядом — между ними светлые шаблоны. В 2 колонки (планшет)
   четыре таких на 12 мест полностью не развести: рядом по вертикали только
   Вечер в саду и Айвори. */
const HANDMADE_TEMPLATES = [
  {
    id: 'lace-heart',
    name: 'Кружевное сердце',
    description: 'Голубое кружево, алые розы и портрет пары в овальной раме на бордовом фоне.',
    tags: ['Бордовый', 'Голубой', 'Винтаж', 'Розы', 'С фото'],
    colors: ['#630819', '#c5dbf0', '#fffdf6', '#a90725'],
    preview: '/invite/lace-heart/assets/preview.jpg',
    defaultCover: '/invite/lace-heart/assets/couple.webp',
    defaultGallery: [] as string[],
    sampleDateArtwork: true,
    sampleBride: 'Надежда',
    sampleGroom: 'Евгений',
  },
  {
    id: 'vitrage',
    name: 'Витраж',
    description: 'Голубой витраж, мягкий снег и хрустальные детали для зимней свадьбы.',
    tags: ['Витраж', 'Зима', 'Голубой', 'Хрусталь', 'Анимация'],
    colors: ['#f0f7ff', '#556f95', '#45513c'],
    preview: '/invite/vitrage/assets/preview.jpg',
    defaultCover: '/invite/vitrage/assets/couple.jpg',
    defaultGallery: [] as string[],
    sampleBride: 'Александра',
    sampleGroom: 'Григорий',
    sampleMonthDay: '12-12',
  },
  {
    id: 'forest',
    name: 'Туманный лес',
    description: 'Туманный лес, природные оттенки и винтажные рамки для свадьбы среди зелени.',
    tags: ['Лес', 'Природа', 'Винтаж', 'Зелёный', 'Анимация'],
    colors: ['#f7f2ed', '#4a552d', '#a0a496'],
    preview: '/invite/forest/assets/preview.jpg?v=3',
    defaultCover: '/invite/forest/assets/album-1.jpg',
    defaultGallery: [] as string[],
    sampleBride: 'Мария',
    sampleGroom: 'Антон',
    sampleDaysAhead: 140,
  },
  {
    id: 'tenderness',
    name: 'Нежность',
    description: 'Бежевая акварель, золотая печать и винтажные детали для нежного праздника.',
    tags: ['Акварель', 'Бежевый', 'Нежный', 'Конверт', 'Анимация'],
    colors: ['#f4f0ed', '#6b4f2f', '#cfaa8e'],
    preview: '/invite/tenderness/assets/preview.jpg',
    defaultCover: '/invite/tenderness/assets/photo.jpg',
    defaultGallery: [] as string[],
    sampleBride: 'Надежда',
    sampleGroom: 'Евгений',
    sampleDaysAhead: 315,
  },
  {
    id: 'powder',
    name: 'Пудра',
    description: 'Пудровая акварель, пара под аркой из роз и ваше фото в рамке-сердце.',
    tags: ['Акварель', 'Розовый', 'Нежный', 'Иллюстрация', 'Анимация'],
    colors: ['#fdf3f3', '#cc7c72', '#735e59'],
    preview: '/invite/powder/assets/preview.jpg',
    defaultCover: '/invite/powder/assets/photo-heart.jpg',
    defaultGallery: [] as string[],
    sampleBride: 'Ольга',
    sampleGroom: 'Никита',
    sampleDaysAhead: 241,
  },
  {
    id: 'turquoise',
    name: 'Бирюза',
    description: 'Бирюзовый агат с золотыми прожилками, акварель, мрамор и колье с изумрудом.',
    tags: ['Бирюзовый', 'Агат', 'Мрамор', 'Элегантный', 'Анимация'],
    colors: ['#f5f4f4', '#0e7c86', '#be9253'],
    preview: '/invite/turquoise/assets/preview.jpg',
    defaultCover: '/invite/turquoise/assets/couple.jpg',
    defaultGallery: [] as string[],
    sampleBride: 'Диана',
    sampleGroom: 'Евгений',
    sampleDaysAhead: 236,
  },
  {
    id: 'game',
    name: 'Новый уровень',
    description: 'Свадьба в стиле любимой компьютерной игры: кристалл раздваивается над парой персонажей, и видео превращает их в жениха и невесту. Имена неоном, карточки героев с чертами характера и стремлением, подсказки для гостей.',
    tags: ['Игра', 'Видео', 'Персонажи', 'Неон', 'Анимация'],
    colors: ['#94b9ff', '#12ffff', '#ff01a1'],
    preview: '/invite/game/assets/preview.jpg',
    defaultCover: '/invite/game/assets/couple-wedding.webp',
    defaultGallery: [] as string[],
    sampleBride: 'Алиса',
    sampleGroom: 'Максим',
    sampleDaysAhead: 230,
  },
  {
    id: 'family',
    name: 'Создание семьи',
    description: 'Видео-заставка: пара в зелёном вихре превращается в жениха и невесту, дальше — небесно-мятный сайт с «игровыми» окнами, карточками героев и шкалой «загрузки праздника».',
    tags: ['Игра', 'Видео', 'Голубой', 'Зелёный', 'Анимация'],
    colors: ['#a9cde8', '#2f9e48', '#1d3b5c'],
    preview: '/invite/family/assets/preview.jpg',
    defaultCover: '/invite/family/assets/cover.webp',
    defaultGallery: [] as string[],
    sampleBride: 'Полина',
    sampleGroom: 'Кирилл',
    sampleDaysAhead: 250,
  },
  {
    id: 'photobooth',
    name: 'Фотобудка',
    description: 'Чёрно-белая вечеринка: заставка-фотобудка печатает ленту ваших фото, дальше — сердце, пластинка и диско.',
    tags: ['Чёрно-белый', 'Вечеринка', 'Заставка', 'Фото', 'Анимация'],
    colors: ['#fffaf2', '#000000', '#a83e3d'],
    preview: '/invite/photobooth/assets/preview.jpg',
    defaultCover: '/invite/photobooth/assets/cover.jpg',
    defaultGallery: [] as string[],
    sampleBride: 'Вера',
    sampleGroom: 'Артём',
    sampleDaysAhead: 199,
  },
  {
    id: 'strawberry',
    name: 'Клубника',
    description: 'Розовый скрапбук: полароид, стикеры, клубника и ваша переписка в телефоне.',
    tags: ['Розовый', 'Яркий', 'Стикеры', 'Переписка', 'Анимация'],
    colors: ['#f16298', '#f7f0ea', '#df3d74'],
    preview: '/invite/strawberry/assets/preview.jpg',
    defaultCover: '/invite/strawberry/assets/cover.jpg',
    defaultGallery: [] as string[],
    sampleBride: 'Дарья',
    sampleGroom: 'Вадим',
    sampleDaysAhead: 213,
  },
  {
    id: 'velvet',
    name: 'Бархат',
    description: 'Бордовый бархат, кружево и конверт с сургучом в руках в атласных перчатках.',
    tags: ['Бордовый', 'Бархат', 'Конверт', 'Элегантный', 'Анимация'],
    colors: ['#480c19', '#f2e7dd', '#c9ab94'],
    preview: '/invite/velvet/assets/preview.jpg',
    defaultCover: '/invite/velvet/assets/preview.jpg',
    defaultGallery: [] as string[],
    sampleBride: 'Анастасия',
    sampleGroom: 'Михаил',
    sampleDaysAhead: 167,
  },
  {
    id: 'angels',
    name: 'Ангелы',
    description: 'Ангелы, облака и тёплая акварель для романтичной свадьбы.',
    tags: ['Ангелы', 'Облака', 'Бежевый', 'Романтика', 'Анимация'],
    colors: ['#d6b799', '#3c3333', '#f2f1eb'],
    preview: '/invite/angels/assets/preview.jpg',
    defaultCover: '/invite/angels/assets/polaroid.jpg',
    defaultGallery: [] as string[],
    sampleBride: 'Ангелина',
    sampleGroom: 'Алексей',
    sampleDaysAhead: 260,
  },
  {
    id: 'calla',
    name: 'Каллы',
    description: 'Акварельные каллы, жемчуг и тёплая бежевая палитра.',
    tags: ['Каллы', 'Жемчуг', 'Нежный', 'Акварель', 'Бежевый'],
    colors: ['#d7d3cb', '#7c6a54', '#8c967b'],
    preview: '/invite/calla/assets/couple-photo.jpg',
    defaultCover: '/invite/calla/assets/couple-photo.jpg',
    defaultGallery: [] as string[],
    sampleBride: 'Дарья',
    sampleGroom: 'Вадим',
  },
  {
    id: 'garden-evening',
    name: 'Вечер в саду',
    description: 'Акварельный сад, тёплые огни и конверт с сургучом для уютного вечера.',
    tags: ['Акварель', 'Сад', 'Гирлянды', 'Конверт', 'Нежный'],
    colors: ['#f7f0e0', '#c3881e', '#9a824f'],
    preview: '/invite/garden-evening/assets/preview.jpg',
    defaultCover: '/invite/garden-evening/assets/preview.jpg',
    defaultGallery: [] as string[],
    sampleBride: 'Ольга',
    sampleGroom: 'Даниил',
  },
  {
    id: 'floral',
    name: 'Цветущий',
    description: 'Акварельные цветы и кружево в мягких природных оттенках.',
    tags: ['Цветы', 'Нежный', 'Бохо', 'Кружево', 'Романтика'],
    colors: ['#d5d0c8', '#a29b88', '#947f57'],
    preview: '/invite/floral/assets/photos/couple3.jpg',
    defaultCover: '/invite/floral/assets/photos/cover.jpg',
    defaultGallery: [] as string[],
    sampleBride: 'Оливия',
    sampleGroom: 'Себастьян',
  },
  {
    id: 'ivory',
    name: 'Айвори',
    description: 'Фактурная бумага, пионы и чёрно-белые фото для сдержанной элегантности.',
    tags: ['Конверт', 'Чёрно-белый', 'Элегантный', 'Каллиграфия', 'Видео'],
    colors: ['#000000', '#c9c9c9', '#f4efe6'],
    preview: '/invite/ivory/assets/couple.jpg',
    defaultCover: '/invite/ivory/assets/couple.jpg',
    defaultGallery: [] as string[],
    sampleBride: 'Алиса',
    sampleGroom: 'Марк',
    sampleDaysAhead: 200,
  },
  {
    id: 'sketch',
    name: 'Скетч',
    description: 'Рисованные детали, полароиды и яркие акценты для весёлой свадьбы.',
    tags: ['Рисованный', 'Игривый', 'Полароид', 'Пастель', 'Дудл'],
    colors: ['#e85d86', '#a3b8e6', '#f4cf45'],
    preview: '/invite/sketch/assets/couple.lossless.webp',
    defaultCover: '/invite/sketch/assets/couple.lossless.webp',
    defaultGallery: [] as string[],
    sampleBride: 'Екатерина',
    sampleGroom: 'Артем',
  },
  {
    id: 'mediterranean',
    name: 'Средиземноморье',
    description: 'Синие ставни, морской вид и акварельные ветви для свадьбы у моря.',
    tags: ['Минимализм', 'Море', 'Синий', 'Цветы'],
    colors: ['#114e88', '#354366', '#dbebff'],
    preview: '/invite/assets/window.jpg',
    defaultCover: '/invite/assets/window.jpg',
    defaultGallery: [] as string[],
    // Имена с карточки-превью (раньше были вписаны прямо в неё)
    sampleBride: 'Катерина',
    sampleGroom: 'Максим',
  },
  {
    id: 'garden-arch',
    name: 'Цветущая арка',
    description: 'Цветущая арка и нежная зелень для свадьбы в саду.',
    tags: ['Цветы', 'Акварель', 'Арка', 'Нежный', 'Зелень'],
    colors: ['#b89a6a', '#8fa07c', '#c98ba0'],
    preview: '/invite/garden-arch/assets/decor/couple_bouquet.png',
    defaultCover: '/invite/garden-arch/assets/decor/couple_bouquet.png',
    defaultGallery: [] as string[],
    sampleBride: 'Маргарита',
    sampleGroom: 'Елис',
  },
  {
    id: 'vadimdarya',
    name: 'Тёмная элегантность',
    description: 'Тёмный фон, золото и ваши фотографии для торжественного вечера.',
    tags: ['Тёмный', 'Элегантный', 'Золото', 'Таймер'],
    colors: ['#0d0b09', '#c9a84c', '#f8f3e8'],
    preview: '/invite/vadimdarya/images/couple.jpg',
    defaultCover: '/invite/vadimdarya/images/couple.jpg',
    defaultGallery: [] as string[],
    sampleBride: 'Анна',
    sampleGroom: 'Александр',
  },
];

/* Каталог = рукописные шаблоны + собранные в «Верстаке».
   Второй список генерируется студией при экспорте, руками его не правят.
   Одноимённый шаблон студии замещает рукописный: так открытый в студии
   оригинал остаётся одной карточкой, а не двоится. */
/* Порядок в каталоге и на главной — по спросу, а не по дате добавления: какие
   шаблоны пары выбирают (приглашения 10–18.10.26: «Нежность» 10, «Айвори» 7,
   «Каллы» 6…). На телефоне до восьмого шаблона было пять-шесть экранов, а первым
   стоял зимний «Витраж», который выбрали один раз. С 16.11.26 «Витраж» на зиму
   поднят четвёртым — весной вернуть по спросу. Новый шаблон первые недели ставим
   повыше, чтобы его заметили («Пудра» — 15.11.26, «Бархат» — 16.11.26, сразу после
   «Витража»: оба осенне-зимние; «Клубника» — 18.11.26, сразу после «Пудры»),
   потом его место — по спросу. 01.12.26 по просьбе владельца «Айвори» и «Новый
   уровень» поменяли местами: «Айвори» третьим, «Новый уровень» шестым.
   03.12.26 по просьбе владельца «Бархат» поднят пятым, сразу за «Фотобудкой».
   04.12.26 новый «Создание семьи» (видео-заставка владельца) — сразу за «Новым
   уровнем», той же «игровой» темы; места выше не трогали. 07.12.26 он слит
   с «Новым уровнем» и из каталога убран (HIDDEN_TEMPLATES).
   10.12.26 по просьбе владельца «Новый уровень» и «Клубника» поменяны местами:
   «Новый уровень» шестым, «Клубника» седьмой.
   Шаблон не из списка (новый, из «Верстака») встаёт в конец. */
const CATALOG_ORDER = [
  'tenderness', 'powder', 'ivory', 'photobooth', 'velvet', 'game', 'strawberry', 'vitrage', 'calla', 'forest', 'garden-evening',
  'sketch', 'vadimdarya', 'mediterranean', 'turquoise', 'garden-arch', 'angels', 'floral', 'lace-heart',
];
const catalogRank = (id: string) => {
  const i = CATALOG_ORDER.indexOf(id);
  return i < 0 ? CATALOG_ORDER.length : i;
};

/* Шаблоны вне каталога и выбора: сайты на них работают, новые не создаются —
   новый сайт по ссылке ?template=<скрытый> получает шаблон-замену. «Создание
   семьи» 07.12.26 слит с «Новым уровнем»: его видео стало заставкой «Нового
   уровня», карточки героев и подсказки гостям — разделами; /demo/family ведёт на
   /demo/game (next.config.ts). */
export const HIDDEN_TEMPLATES: Record<string, string> = { family: 'game' };
/** Шаблон нового сайта: скрытый заменяется своим преемником */
export const templateForNewSite = (id: string) => HIDDEN_TEMPLATES[id] || id;

/** Все шаблоны, со скрытыми, — для поиска по id: сайт на скрытом шаблоне работает */
export const ALL_TEMPLATES = [
  ...HANDMADE_TEMPLATES.filter((t) => !STUDIO_TEMPLATES.some((s) => s.id === t.id)),
  ...STUDIO_TEMPLATES,
].sort((a, b) => catalogRank(a.id) - catalogRank(b.id));
/** Каталог и выбор шаблона */
export const TEMPLATES = ALL_TEMPLATES.filter((t) => !(t.id in HIDDEN_TEMPLATES));

export const _TEMPLATES_LEGACY = [
  {
    id: 'classic',
    name: 'Classic Elegance (АРХИВ)',
    description: 'Элегантный классический стиль с золотыми акцентами и каллиграфным шрифтом',
    tags: ['Классика', 'Золото', 'Элегантность'],
    colors: ['#f5f0e8', '#c9a96e', '#2c2c2c'],
    preview: 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?q=80&w=800&auto=format&fit=crop',
    defaultCover: 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?q=80&w=2069&auto=format&fit=crop',
    defaultGallery: [
      'https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=2070&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1532712938310-34cb3982ef74?q=80&w=2070&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1509927083803-4bd519298ac4?q=80&w=2070&auto=format&fit=crop'
    ],
  },
  {
    id: 'modern',
    name: 'Modern Minimal',
    description: 'Современный минимализм с чёрно-белой палитрой и крупной типографикой',
    tags: ['Минимализм', 'Современный', 'Монохром'],
    colors: ['#ffffff', '#111111', '#888888'],
    preview: 'https://images.unsplash.com/photo-1537633552985-df8429e8048b?q=80&w=800&auto=format&fit=crop',
    defaultCover: 'https://images.unsplash.com/photo-1537633552985-df8429e8048b?q=80&w=2070&auto=format&fit=crop',
    defaultGallery: [
      'https://images.unsplash.com/photo-1469334031218-e382a71b716b?q=80&w=2070&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1519225421980-715cb0215aed?q=80&w=2070&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?q=80&w=2070&auto=format&fit=crop'
    ],
  },
  {
    id: 'bohemian',
    name: 'Bohemian Garden',
    description: 'Романтичный стиль с цветочными акцентами и тёплыми природными тонами',
    tags: ['Бохо', 'Цветы', 'Романтика'],
    colors: ['#fdf6ec', '#b5813d', '#6b8f5c'],
    preview: 'https://images.unsplash.com/photo-1500917293891-ef795e70e1f6?q=80&w=800&auto=format&fit=crop',
    defaultCover: 'https://images.unsplash.com/photo-1500917293891-ef795e70e1f6?q=80&w=2070&auto=format&fit=crop',
    defaultGallery: [
      'https://images.unsplash.com/photo-1520854221256-17451cc331bf?q=80&w=2070&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1510076857177-7470076d4098?q=80&w=2072&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1515934751635-c81c6bc9a2d8?q=80&w=2070&auto=format&fit=crop'
    ],
  },
  {
    id: 'luxury',
    name: 'Luxury Dark',
    description: 'Роскошный тёмный стиль с золотыми деталями и эффектом параллакса',
    tags: ['Люкс', 'Тёмный', 'Параллакс'],
    colors: ['#1a1a2e', '#c9a96e', '#e8e8e8'],
    preview: 'https://images.unsplash.com/photo-1583939003579-730e3918a45a?q=80&w=800&auto=format&fit=crop',
    defaultCover: 'https://images.unsplash.com/photo-1583939003579-730e3918a45a?q=80&w=2073&auto=format&fit=crop',
    defaultGallery: [
      'https://images.unsplash.com/photo-1530103043960-ef38714abb15?q=80&w=2069&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1478146896981-b80fe463b330?q=80&w=2070&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1522057384400-681b4213fb5e?q=80&w=2069&auto=format&fit=crop'
    ],
  },
  {
    id: 'pastel',
    name: 'Pastel Dream',
    description: 'Нежный пастельный стиль с акварельными элементами и розовой гаммой',
    tags: ['Пастель', 'Нежный', 'Розовый'],
    colors: ['#fce4ec', '#f48fb1', '#ad1457'],
    preview: 'https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?q=80&w=800&auto=format&fit=crop',
    defaultCover: 'https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?q=80&w=2069&auto=format&fit=crop',
    defaultGallery: [
      'https://images.unsplash.com/photo-1456406644174-8ddd4cd52a06?q=80&w=2068&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1507504031003-b417219a0fde?q=80&w=2071&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1523438885200-e635ba2c371e?q=80&w=2050&auto=format&fit=crop'
    ],
  },
  {
    id: 'vintage',
    name: 'Vintage Rose',
    description: 'Винтажный романтичный стиль с пыльной розой, шалфеем и состаренными деталями',
    tags: ['Винтаж', 'Роза', 'Шалфей'],
    colors: ['#f7ede8', '#c4837a', '#6b8c7a'],
    preview: 'https://images.unsplash.com/photo-1522673607200-164d1b6ce486?q=80&w=800&auto=format&fit=crop',
    defaultCover: 'https://images.unsplash.com/photo-1522673607200-164d1b6ce486?q=80&w=2069&auto=format&fit=crop',
    defaultGallery: [
      'https://images.unsplash.com/photo-1520854221256-17451cc331bf?q=80&w=2070&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1518049362265-d5b2a6467637?q=80&w=2074&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1470897655254-05feb2d2ab97?q=80&w=2070&auto=format&fit=crop'
    ],
  },
  {
    id: 'envelope',
    name: 'Конверт',
    description: 'Анимация открытия конверта с воском, летящие лепестки и элегантная кремовая палитра',
    tags: ['Конверт', 'Анимация', 'Классика'],
    colors: ['#faf6f1', '#c9a96e', '#2c2418'],
    preview: 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?q=80&w=800&auto=format&fit=crop',
    defaultCover: 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?q=80&w=2069&auto=format&fit=crop',
    defaultGallery: [
      'https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=2070&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1532712938310-34cb3982ef74?q=80&w=2070&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1509927083803-4bd519298ac4?q=80&w=2070&auto=format&fit=crop',
    ],
  },
  {
    id: 'parchment',
    name: 'Пергамент',
    description: 'Классический стиль с текстурой пергамента, каллиграфией и мини-календарём',
    tags: ['Классика', 'Пергамент', 'Каллиграфия'],
    colors: ['#ede4d4', '#583434', '#1a1008'],
    preview: 'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?q=80&w=800&auto=format&fit=crop',
    defaultCover: 'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?q=80&w=2070&auto=format&fit=crop',
    defaultGallery: [
      'https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=2070&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1520854221256-17451cc331bf?q=80&w=2070&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1530103043960-ef38714abb15?q=80&w=2069&auto=format&fit=crop',
    ],
  },
  {
    id: 'video',
    name: 'Animated Video',
    description: 'Премиум шаблон с фоновым видео, плавными анимациями и современным дизайном',
    tags: ['Видео', 'Анимация', 'Премиум'],
    colors: ['#2c2c2c', '#a0978f', '#f4f2ef'],
    preview: 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?q=80&w=800&auto=format&fit=crop',
    defaultCover: 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?q=80&w=2069&auto=format&fit=crop',
    defaultGallery: [
      'https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=2070&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1532712938310-34cb3982ef74?q=80&w=2070&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1509927083803-4bd519298ac4?q=80&w=2070&auto=format&fit=crop',
    ],
  },
  {
    id: 'elegant',
    name: 'Elegant Romance',
    description: 'Изящный стиль с плавными анимациями, конфетти и минималистичной эстетикой',
    tags: ['Элегантность', 'Романтика', 'Минимализм'],
    colors: ['#faf8f5', '#d1bfae', '#3d3d3d'],
    preview: 'https://images.unsplash.com/photo-1522273400909-fd1a8f77637e?q=80&w=800&auto=format&fit=crop',
    defaultCover: 'https://images.unsplash.com/photo-1522273400909-fd1a8f77637e?q=80&w=2070&auto=format&fit=crop',
    defaultGallery: [
      'https://images.unsplash.com/photo-1519225421980-715cb0215aed?q=80&w=2070&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?q=80&w=2069&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=2070&auto=format&fit=crop',
    ],
  },
  {
    id: 'nautical',
    name: 'Nautical Romance',
    description: 'Морской стиль с синими полосками, якорями, ракушками, гирляндой флажков и анимированным таймером',
    tags: ['Море', 'Морской', 'Яхта'],
    colors: ['#e8eef3', '#3a5f7d', '#f5f0e8'],
    preview: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?q=80&w=800&auto=format&fit=crop',
    defaultCover: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?q=80&w=2070&auto=format&fit=crop',
    defaultGallery: [
      'https://images.unsplash.com/photo-1519225421980-715cb0215aed?q=80&w=2070&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?q=80&w=2070&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1500375592092-40eb2168fd21?q=80&w=2088&auto=format&fit=crop',
    ],
  },
];

export { PLANS, PLAN_TITLES, hasRsvp, hasResponseStats, hasNotifications, hasMusic, isAdvancedPlan, hasCustomDomain, hasPlanner, hasGuestReminders } from './plans';

/** «гость» в нужной форме: 1 гость, 2 гостя, 5 гостей, 21 гость. */
export function guestsWord(n: number): string {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return 'гость';
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'гостя';
  return 'гостей';
}

/** Варианты обращения к гостю (персональная ссылка). */
export const SALUTATIONS = [
  { value: 'дорогой', label: 'Дорогой (м)' },
  { value: 'дорогая', label: 'Дорогая (ж)' },
  { value: 'дорогие', label: 'Дорогие (неск.)' },
  { value: 'семья',   label: 'Семья' },
] as const;

/** Предпросмотр приветствия для кабинета (та же логика, что на бэкенде). */
export const previewGreeting = (salutation: string, names: string): string => {
  const n = (names || '').trim();
  if (salutation === 'семья') return n ? `Семья ${n}` : 'Семья';
  const cap = salutation ? salutation.charAt(0).toUpperCase() + salutation.slice(1) : 'Дорогие';
  return `${cap} ${n}`.trim();
};

/* ── Напитки: метки для статистики RSVP ──────────────────────────────────────
   Форма шаблона шлёт value ('sparkling'), а пара может переопределить список
   напитков в редакторе. Метку берём из своего списка (customData.drinks) с
   запасными значениями для стандартного набора. */
export const DEFAULT_DRINK_LABELS: Record<string, string> = {
  sparkling: 'Игристое',
  red: 'Красное вино',
  white: 'Белое вино',
  cognac: 'Коньяк',
  wine: 'Вино',
  champagne: 'Шампанское',
  juice: 'Сок',
  water: 'Вода',
  no_alcohol: 'Без алкоголя',
  other: 'Другое',
};

/** Карта value→label для приглашения: дефолты + свой список из customData. */
export const inviteDrinkLabels = (customData?: Record<string, any> | null): Record<string, string> => {
  const labels: Record<string, string> = { ...DEFAULT_DRINK_LABELS };
  const drinks = customData?.drinks;
  if (Array.isArray(drinks)) {
    for (const d of drinks) if (d && d.value) labels[String(d.value)] = String(d.label || d.value);
  }
  return labels;
};

/** "sparkling,red" → "Игристое, Красное вино" по карте меток. */
export const formatDrinkChoice = (choice: string, labels: Record<string, string>): string =>
  String(choice || '').split(',').map(s => s.trim()).filter(Boolean).map(v => labels[v] || v).join(', ');

/** Ключ data-edit строки-приветствия в каждом шаблоне (для персонализации гостя). */
export const TEMPLATE_GREETING_KEY: Record<string, string> = {
  'lace-heart': 'greetingTitle',
  vitrage: 'greetingTitle',
  tenderness: 'greetingTitle',
  powder: 'greetingTitle',
  strawberry: 'greetingTitle',
  photobooth: 'greetingTitle',
  turquoise: 'greetingTitle',
  game: 'greetingTitle',
  family: 'greetingTitle',
  velvet: 'greetingTitle',
  angels: 'greetingTitle',
  forest: 'greetingTitle',
  'garden-evening': 'greetingTitle',
  ivory: 'greetingTitle',
  calla: 'greetingTitle',
  sketch: 'guestsTitle',
  floral: 'dearGuests',
  'garden-arch': 'dearGuests',
  mediterranean: 'greetingTitle',
};

/* ═══════════════════════════════════════════════════════════════════════════
   ДВИЖОК РЕДАКТИРОВАНИЯ ШАБЛОНОВ
   Схема полей описывает, какие панели/поля показывать в редакторе для каждого
   шаблона. Значение поля хранится либо в InviteData (scope: 'data', напр.
   inviteText, dressCodeColors, dressCodePhoto, schedule), либо в
   InviteData.customData[id] (scope: 'custom' — тексты/фото, специфичные для
   конкретного шаблона). id поля == data-edit ключ в статичном HTML шаблона.
   Дизайн не меняется — правится только текст, фото и цвета.
═══════════════════════════════════════════════════════════════════════════ */

export interface ScheduleItem { time: string; title: string; icon: string; desc?: string; }
export interface DrinkOption  { value: string; label: string; }
/** Сообщение переписки пары («Клубника»): слева — он (собеседник в шапке чата), справа — она */
/** Свой вопрос анкеты: свободный ответ или выбор одного / нескольких вариантов */
export interface RsvpCustomQ { q: string; t: 'text' | 'one' | 'many'; options?: string[]; }
export const RSVP_CUSTOM_MAX = 5;

export interface ChatMessage  { from: 'him' | 'her'; text: string; }

export type FieldType =
  | 'text' | 'textarea' | 'image' | 'audio' | 'colorList' | 'schedule' | 'drinks'
  | 'toggle'                  // галочка: значение true/false, по умолчанию включено (см. defaultOff)
  | 'choice'                  // выбор одного варианта из options (кружки-образцы цвета)
  | 'rsvpQuestions'           // список готовых вопросов анкеты (RSVP_QUESTIONS)
  | 'customQuestions'         // свои вопросы анкеты: текст, тип ответа, варианты (RsvpCustomQ[])
  | 'chat';                   // переписка пары: сообщения «он / она» (ChatMessage[])

export interface ChoiceOption {
  value: string; label: string; color?: string; image?: string;
  /** image целиком на плитке цвета color (светлой, если не задан) — значок с прозрачным фоном, а не во всю плитку */
  fit?: 'contain';
}

export interface TemplateField {
  id: string;                 // data-edit ключ + ключ хранения
  type: FieldType;
  label: string;
  hint?: string;
  removeBackground?: boolean; // бесплатное удаление фона у фото людей
  aiCharacter?: boolean;      // «Превратить фото в персонажей» нейросетью (один раз, после оплаты)
  scope: 'data' | 'custom';   // где лежит значение
  iconSet?: string;           // для schedule — набор иконок-картинок (иначе ввод эмодзи)
  withDesc?: boolean;         // для schedule — показывать поле описания пункта
  noIcon?: boolean;           // для schedule — у пунктов нет иконок (не показывать ввод эмодзи)
  maxLength?: number;         // ограничение длины для text/textarea
  defaultOff?: boolean;       // для toggle — не задано значит выключено
  options?: ChoiceOption[];   // для choice — варианты; не задано = первый (или defaultValue)
  /** Поле видно, только пока условие верно (по customData) — напр. цвет печати только у конвертов */
  showIf?: (custom: Record<string, unknown>) => boolean;
  /** choice: что выбрано, пока пара не выбирала (иначе — первый вариант) */
  defaultValue?: (custom: Record<string, unknown>) => string;
}

/* Цвета печати универсальных конвертов (lib/intro-choice.ts). value одинаковы у
   всех трёх: WAXES 3D-движка (public/invite/assets/envelope3d/engine.js),
   картинки seal-<цвет>.webp конвертов со створками и с клапаном
   (scripts/generate-seal-colors.py); color — образец в редакторе. */
export const SEAL_COLORS: ChoiceOption[] = [
  { value: 'beige',    label: 'Бежевый', color: '#dbc7a3' },
  { value: 'ivory',    label: 'Айвори',  color: '#efe6d6' },
  { value: 'gold',     label: 'Золото',  color: '#d9b77c' },
  { value: 'pink',     label: 'Пудровый', color: '#dcaaa9' },
  { value: 'burgundy', label: 'Бордо',   color: '#7a1f27' },
  { value: 'brown',    label: 'Шоколад', color: '#4f3324' },
  { value: 'sage',     label: 'Шалфей',  color: '#a4b095' },
  { value: 'blue',     label: 'Голубой', color: '#9fb8d6' },
];

/* ─── Заставка: своя у шаблона или общий конверт (27.11.26) ──────────────────
   Пара ставит любому шаблону один из общих конвертов вместо его заставки;
   страница шаблона узнаёт выбор из адреса (lib/intro-choice.ts →
   public/invite/assets/intro-choice.js). Значение '' — своя заставка шаблона. */
export const INTRO_LABELS: Record<UniversalIntro, string> = {
  slide: 'Конверт со створками',
  flap:  'Конверт с клапаном',
  wax3d: '3D-конверт',
};
/** Образцы в редакторе: печать конверта и его бумага */
const INTRO_SWATCH: Record<UniversalIntro, string> = {
  slide: 'radial-gradient(circle at 50% 50%, #d9b77c 0 22%, transparent 23%), linear-gradient(90deg, #f7f5f1 50%, #ece8e1 50%)',
  flap:  'radial-gradient(circle at 50% 58%, #4f3324 0 20%, transparent 21%), linear-gradient(160deg, #dbad8c, #a16c4e 60%, #6c412a)',
  wax3d: 'radial-gradient(circle at 50% 46%, #dbc7a3 0 20%, transparent 21%), linear-gradient(180deg, #f3efe8, #d9d0c3)',
};
/** Своя заставка шаблона: тематическая (подпись плитки) или одна из общих (value) */
const OWN_INTRO: Record<string, { value?: UniversalIntro; label: string; color?: string }> = {
  vitrage:          { label: 'Витражные двери', color: 'linear-gradient(90deg, #b9cde6 49%, #2c4468 49% 51%, #b9cde6 51%)' },
  mediterranean:    { label: 'Видео-заставка',  color: 'linear-gradient(180deg, #9cc6dd, #e8d9bd)' },
  'garden-evening': { label: 'Свой конверт',    color: 'linear-gradient(160deg, #e9e0cf, #b9a682)' },
  photobooth:       { label: 'Фотобудка',       color: 'linear-gradient(180deg, #fbf6ec 60%, #222 60%)' },
  forest:           { label: 'Деревья расступаются', color: 'linear-gradient(90deg, #4c5a45, #c9d1bf 50%, #4c5a45)' },
  powder:           { label: 'Анимация обложки', color: 'linear-gradient(160deg, #f6e4dd, #d8b3a7)' },
  strawberry:       { label: 'Анимация обложки', color: 'linear-gradient(160deg, #fde9ec, #e46a7c)' },
  turquoise:        { label: 'Анимация обложки', color: 'linear-gradient(160deg, #e3f2f1, #3aa7a1)' },
  game:             { label: 'Кристалл и видео', color: 'linear-gradient(160deg, #94b9ff, #ccfed8)' },
  family:           { label: 'Видео-заставка',  color: 'linear-gradient(160deg, #79a7d6, #b0ddcf)' },
  velvet:           { label: 'Анимация обложки', color: 'linear-gradient(160deg, #6a1e2b, #2a0b12)' },
  tenderness:       { value: 'slide', label: INTRO_LABELS.slide },
  floral:           { value: 'flap',  label: INTRO_LABELS.flap },
  angels:           { value: 'wax3d', label: INTRO_LABELS.wax3d },
};
const DEFAULT_SEAL: Record<UniversalIntro, string> = { slide: 'gold', flap: 'brown', wax3d: 'beige' };

/* ─── «Ползунок» на линии программы дня (27.11.26) ──────────────────────────
   Значок, который едет по треку программы, пока гости листают. Пара ставит
   любой из общего списка (public/invite/assets/track-marker.js, картинки —
   assets/markers/, scripts/generate-track-markers.py); '' — свой значок шаблона. */
const markerImg = (k: string) => `/invite/assets/markers/${k}.${k === 'heart' ? 'svg' : 'webp'}`;
export const TRACK_MARKERS: ChoiceOption[] = [
  { value: 'heart',   label: 'Сердце' },
  { value: 'glitter', label: 'Сердце с блёстками' },
  { value: 'pearl',   label: 'Жемчужина' },
  { value: 'rings',   label: 'Кольца' },
  { value: 'dove',    label: 'Голубь' },
  { value: 'cupid',   label: 'Купидон' },
  { value: 'gem',     label: 'Самоцвет' },
  { value: 'berry',   label: 'Клубника' },
  { value: 'acorn',   label: 'Жёлудь' },
  { value: 'car',     label: 'Машинка' },
].map(o => ({ ...o, image: markerImg(o.value), fit: 'contain' as const }));

/** Сердце-контур своего значка шаблона — образец на плитке «Как в шаблоне» */
const heartSwatch = (color: string, d: string, box: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}"><path fill="${color}" d="${d}"/></svg>`)}`;
const HEART_D = 'M32 56C14 43.2 2 32.4 2 18.2 2 8.8 9.4 2 18.2 2c6 0 11.3 3.3 13.8 8.5C34.5 5.3 39.8 2 45.8 2 54.6 2 62 8.8 62 18.2 62 32.4 50 43.2 32 56z';
/** Свой значок шаблона на треке: его ключ в списке (если он там есть) и образец */
const OWN_MARKER: Record<string, { key?: string; image: string; tile?: string }> = {
  'lace-heart':     { image: heartSwatch('#a90725', HEART_D, '0 0 64 58') },
  mediterranean:    { image: '/invite/assets/icons/heart.svg' },
  'garden-arch':    { image: '/invite/garden-arch/assets/icons/heart_green.svg' },
  calla:            { key: 'pearl', image: markerImg('pearl') },
  forest:           { key: 'acorn', image: markerImg('acorn') },
  sketch:           { key: 'car',   image: '/invite/sketch/assets/car.lossless.webp' },
  ivory:            { image: heartSwatch('#111111', HEART_D, '0 0 64 58') },
  'garden-evening': { image: heartSwatch('#9a824f', HEART_D, '0 0 64 58') },
  tenderness:       { image: heartSwatch('#724025', HEART_D, '0 0 64 58') },
  powder:           { image: heartSwatch('#d89b92', HEART_D, '0 0 64 58') },
  angels:           { key: 'cupid', image: '/invite/angels/assets/cupid-cream.webp' },
  strawberry:       { key: 'berry', image: markerImg('berry') },
  turquoise:        { key: 'gem',   image: markerImg('gem') },
  game:             { image: heartSwatch('#ffffff', HEART_D, '0 0 64 58'), tile: '#94b9ff' },
  family:           { image: '/invite/family/assets/marker.svg', tile: '#dff1ec' },
  photobooth:       { image: '/invite/photobooth/assets/heart-white.webp', tile: '#3b3a38' },
};

/** Поле «Ползунок» — в раздел программы дня шаблонов с треком */
function trackMarkerField(templateId: string): TemplateField | null {
  const own = OWN_MARKER[templateId];
  if (!own) return null;
  return {
    id: 'trackMarker', type: 'choice', label: 'Ползунок на линии программы', scope: 'custom',
    hint: 'Значок, который едет по линии программы, пока гости листают приглашение',
    options: [
      { value: '', label: 'Как в шаблоне', image: own.image, fit: 'contain', color: own.tile },
      ...TRACK_MARKERS.filter(o => o.value !== own.key),
    ],
  };
}

/** Есть ли у сайта анимация открытия: своя заставка шаблона или выбранный общий конверт.
    У «Каллы», «Скетча» и других шаблонов без своей заставки раздел «Заставка» есть
    (там можно поставить конверт), но пока конверт не выбран — открывать нечего. */
export function hasOpeningAnimation(templateId: string, custom: Record<string, unknown> = {}): boolean {
  return !!OWN_INTRO[templateId] || isUniversalIntro(custom.introStyle);
}

/** Какая заставка на самом деле у сайта: общий конверт или своя шаблона ('own') */
export function effectiveIntro(templateId: string, custom: Record<string, unknown>): UniversalIntro | 'own' {
  if (isUniversalIntro(custom.introStyle)) return custom.introStyle;
  return OWN_INTRO[templateId]?.value ?? 'own';
}

/** Раздел «Заставка»: выбор заставки, цвет печати и надпись конверта; ownFields —
    поля своей заставки шаблона (видны, пока выбрана она) */
function introSection(templateId: string, ownFields: TemplateField[] = []): TemplateSection {
  const own = OWN_INTRO[templateId];
  // Плитки — снимки заставок (public/invite/assets/intro-thumbs: конверт или обложка шаблона)
  const thumb = (key: string) => `/invite/assets/intro-thumbs/${key}.webp`;
  const ownOption: ChoiceOption = own?.value
    ? { value: '', label: own.label, color: INTRO_SWATCH[own.value], image: thumb(own.value) }
    : { value: '', label: own?.label ?? 'Без заставки', color: own?.color ?? 'linear-gradient(160deg, #f4f1ec, #dcd5ca)', image: thumb(templateId) };
  const options = [ownOption, ...UNIVERSAL_INTROS.filter(v => v !== own?.value)
    .map(v => ({ value: v, label: INTRO_LABELS[v], color: INTRO_SWATCH[v], image: thumb(v) }))];
  const is = (...styles: string[]) => (cd: Record<string, unknown>) => styles.includes(effectiveIntro(templateId, cd));
  return {
    title: 'Заставка', icon: '✉️',
    fields: [
      { id: 'introStyle', type: 'choice', label: 'Как открывается приглашение', scope: 'custom', options,
        hint: 'Первый вариант — заставка этого шаблона. Посмотреть — кнопка «▶» на обложке слева' },
      ...ownFields.map(f => ({ ...f, showIf: is('own') })),
      { id: 'sealColor', type: 'choice', label: 'Цвет печати', hint: 'Буквы на печати — первые буквы ваших имён', scope: 'custom',
        options: SEAL_COLORS, showIf: is(...UNIVERSAL_INTROS),
        defaultValue: cd => {
          const style = effectiveIntro(templateId, cd);
          return style === 'own' ? 'beige' : DEFAULT_SEAL[style];
        } },
      { id: 'envelopeHint', type: 'text', label: 'Надпись на конверте', hint: 'Например: Нажмите, чтобы открыть',
        scope: 'custom', maxLength: 32, showIf: is('slide', 'flap') },
    ],
  };
}

/* Цвета плашек обложки «Скетча»: цветные пятна за вырезанными фото и мазки-подписи.
   value — data-theme в public/invite/sketch/styles.css (.polaroids[data-theme]);
   образец в редакторе — два круга: пятно жениха и пятно невесты. */
export const PLAQUE_THEMES: ChoiceOption[] = [
  { value: 'bright', label: 'Яркая',          color: 'linear-gradient(135deg, #2f6bf0 50%, #ff5a4f 50%)' },
  { value: 'sunset', label: 'Закат',          color: 'linear-gradient(135deg, #ff8a3d 50%, #7b4fe0 50%)' },
  { value: 'mint',   label: 'Мята и лимон',   color: 'linear-gradient(135deg, #19c3a6 50%, #ffd23f 50%)' },
  { value: 'soft',   label: 'Нежная',         color: 'linear-gradient(135deg, #a3b8e6 50%, #f6b3c8 50%)' },
];

export interface TemplateSection {
  id?: string;               // стабильный ключ в enabledSections / data-wc-section
  required?: boolean;        // обложка, дата, место и завершение остаются всегда
  previewFields?: string[];  // точки прокрутки у разделов без редактируемых полей
  title: string;
  icon?: string;              // эмодзи в шапке панели
  fields: TemplateField[];
}

/* Наборы иконок для пикера в «Программе дня» */
export const ICON_SETS: Record<string, string[]> = {
  vitrage: [
    '/invite/vitrage/assets/ic-plate.webp',
    '/invite/vitrage/assets/ic-bottle.webp',
    '/invite/vitrage/assets/ic-cake.webp',
    '/invite/vitrage/assets/lantern.webp',
    '/invite/vitrage/assets/snowflake.webp',
    '/invite/vitrage/assets/cake.webp',
    '/invite/vitrage/assets/glasses.webp',
    '/invite/vitrage/assets/key.webp',
    '/invite/vitrage/assets/locks.webp',
    '/invite/vitrage/assets/bow.webp',
  ],
  tenderness: [
    '/invite/tenderness/assets/ic-cake.webp',
    '/invite/tenderness/assets/ic-champagne.webp',
    '/invite/tenderness/assets/ic-bouquet-s.webp',
    '/invite/tenderness/assets/ic-car.webp',
    '/invite/tenderness/assets/ic-ringbox.webp',
    '/invite/tenderness/assets/ic-rings.webp',
    '/invite/tenderness/assets/ic-arch.webp',
    '/invite/tenderness/assets/ic-dress.webp',
    '/invite/tenderness/assets/ic-tuxedo.webp',
    '/invite/tenderness/assets/ic-veil.webp',
    '/invite/tenderness/assets/ic-shoes.webp',
    '/invite/tenderness/assets/ic-pearls.webp',
    '/invite/tenderness/assets/ic-bottle.webp',
    '/invite/tenderness/assets/ic-letter.webp',
    '/invite/tenderness/assets/ic-dove.webp',
  ],
  powder: [
    '/invite/powder/assets/ic-rings.webp',
    '/invite/powder/assets/ic-champagne.webp',
    '/invite/powder/assets/ic-camera.webp',
    '/invite/powder/assets/ic-cloche.webp',
    '/invite/powder/assets/ic-bouquet.webp',
    '/invite/powder/assets/gift.webp',
    '/invite/powder/assets/bouquet.webp',
    '/invite/powder/assets/camera.webp',
    '/invite/powder/assets/perfume.webp',
    '/invite/powder/assets/jewelbox.webp',
    '/invite/powder/assets/bag.webp',
  ],
  turquoise: [
    '/invite/turquoise/assets/ic-glasses.webp',
    '/invite/turquoise/assets/ic-rings.webp',
    '/invite/turquoise/assets/ic-cake.webp',
    '/invite/turquoise/assets/ic-disco.webp',
    '/invite/turquoise/assets/ic-dress.webp',
    '/invite/turquoise/assets/gem.webp',
    '/invite/turquoise/assets/rings-gold.webp',
    '/invite/turquoise/assets/plate.webp',
  ],
  game: [
    '/invite/game/assets/ic-rings.webp',
    '/invite/game/assets/ic-cake.webp',
    '/invite/game/assets/ic-camera.webp',
    '/invite/game/assets/ic-glasses.webp',
    '/invite/game/assets/ic-bouquet.webp',
    '/invite/game/assets/st-guitar.webp',
    '/invite/game/assets/st-boombox.webp',
    '/invite/game/assets/st-hearts.webp',
    '/invite/game/assets/st-phone.webp',
    '/invite/game/assets/st-kiss.webp',
    '/invite/game/assets/st-plumbob.webp',
  ],
  family: [
    '/invite/family/assets/ic-glasses.svg',
    '/invite/family/assets/ic-rings.svg',
    '/invite/family/assets/ic-camera.svg',
    '/invite/family/assets/ic-dinner.svg',
    '/invite/family/assets/ic-cake.svg',
    '/invite/family/assets/ic-sparkle.svg',
    '/invite/family/assets/ic-music.svg',
    '/invite/family/assets/ic-bouquet.svg',
    '/invite/family/assets/ic-heart.svg',
    '/invite/family/assets/ic-home.svg',
    '/invite/family/assets/ic-plane.svg',
  ],
  photobooth: [
    '/invite/photobooth/assets/ic-clapper.webp',
    '/invite/photobooth/assets/ic-rings.webp',
    '/invite/photobooth/assets/ic-glasses.webp',
    '/invite/photobooth/assets/ic-mic.webp',
    '/invite/photobooth/assets/ic-disco.webp',
    '/invite/photobooth/assets/heart-white.webp',
    '/invite/photobooth/assets/spark-white.webp',
    '/invite/photobooth/assets/cloche.webp',
    '/invite/photobooth/assets/sparkles-silver.webp',
  ],
  strawberry: [
    '/invite/strawberry/assets/ic-rings.webp',
    '/invite/strawberry/assets/ic-camera.webp',
    '/invite/strawberry/assets/ic-champagne.webp',
    '/invite/strawberry/assets/cloche.webp',
    '/invite/strawberry/assets/ic-cake.webp',
    '/invite/strawberry/assets/ic-disco.webp',
    '/invite/strawberry/assets/ic-hat.webp',
    '/invite/strawberry/assets/bow.webp',
    '/invite/strawberry/assets/glitter-heart.webp',
    '/invite/strawberry/assets/lips.webp',
    '/invite/strawberry/assets/rose.webp',
    '/invite/strawberry/assets/crown.webp',
    '/invite/strawberry/assets/camera.webp',
    '/invite/strawberry/assets/tip-coupe.webp',
    '/invite/strawberry/assets/tip-heels.webp',
    '/invite/strawberry/assets/berry.webp',
  ],
  angels: [
    '/invite/angels/assets/icon-rings.webp',
    '/invite/angels/assets/icon-champagne.webp',
    '/invite/angels/assets/icon-plate.webp',
    '/invite/angels/assets/icon-cake.webp',
    '/invite/angels/assets/icon-camera.webp',
    '/invite/angels/assets/bow.webp',
    '/invite/angels/assets/dove.webp',
    '/invite/angels/assets/cupid-bow.webp',
    '/invite/angels/assets/cherub-harp.webp',
  ],
  'garden-evening': [
    '/invite/garden-evening/assets/icon-champagne.webp',
    '/invite/garden-evening/assets/icon-rings.webp',
    '/invite/garden-evening/assets/icon-bouquet.webp',
    '/invite/garden-evening/assets/icon-candelabra.webp',
    '/invite/garden-evening/assets/icon-cake.webp',
    '/invite/garden-evening/assets/icon-lamp.webp',
    '/invite/garden-evening/assets/icon-signpost.webp',
    '/invite/garden-evening/assets/doves.webp',
    '/invite/garden-evening/assets/swans.webp',
  ],
  calla: [
    '/invite/calla/assets/couple-illustration.webp',
    '/invite/calla/assets/champagne.webp',
    '/invite/calla/assets/rings.webp',
    '/invite/calla/assets/bouquet.svg',
    '/invite/calla/assets/cake.webp',
    '/invite/calla/assets/car.webp',
    '/invite/calla/assets/doves.webp',
    '/invite/calla/assets/pearl-bead.png',
  ],
  sketch: [
    '/invite/sketch/assets/glasses-cheers.svg',
    '/invite/sketch/assets/rings.svg',
    '/invite/sketch/assets/polaroids-deco.svg',
    '/invite/sketch/assets/cake-slice.lossless.webp',
    '/invite/sketch/assets/disco-ball.svg',
    '/invite/sketch/assets/cake-tiered.svg',
    '/invite/sketch/assets/heart-pink.svg',
    '/invite/sketch/assets/heart-location.lossless.webp',
    '/invite/sketch/assets/car.svg',
    '/invite/sketch/assets/candle.svg',
    '/invite/sketch/assets/camera.lossless.webp',
  ],
  floral: [
    '/invite/floral/assets/icons/icon(6).svg',
    '/invite/floral/assets/icons/photo.svg',
    '/invite/floral/assets/icons/icon(5).svg',
    '/invite/floral/assets/icons/icon(8).svg',
    '/invite/floral/assets/icons/icon(7).svg',
    '/invite/floral/assets/icons/icon(2).svg',
    '/invite/floral/assets/icons/icon(4).svg',
    '/invite/floral/assets/icons/icon(13).svg',
    '/invite/floral/assets/icons/table.svg',
  ],
  'garden-arch': [
    '/invite/garden-arch/assets/icons/ic_bikes.png',
    '/invite/garden-arch/assets/icons/ic_rings.png',
    '/invite/garden-arch/assets/icons/ic_arch.png',
    '/invite/garden-arch/assets/icons/ic_cake.png',
  ],
  mediterranean: [
    '/invite/assets/icons/church.svg',
    '/invite/assets/icons/rings.svg',
    '/invite/assets/icons/plate.svg',
    '/invite/assets/icons/botles.svg',
    '/invite/assets/icons/globe.svg',
    '/invite/assets/icons/chair.svg',
    '/invite/assets/icons/gift.svg',
    '/invite/assets/icons/two-rings.svg',
    '/invite/assets/icons/anchor.svg',
    '/invite/assets/icons/heart.svg',
  ],
};

/* Встроенная галерея изображений (засеяна ассетами шаблонов).
   Позже можно заменить/дополнить своими фото. */
export const BUILTIN_GALLERY: string[] = [
  '/invite/floral/assets/photos/couple1.jpg',
  '/invite/floral/assets/photos/couple2.jpg',
  '/invite/floral/assets/photos/couple3.jpg',
  '/invite/floral/assets/photos/dress1.jpg',
  '/invite/floral/assets/photos/dress2.jpg',
  '/invite/floral/assets/photos/bouquet.jpg',
  '/invite/garden-arch/assets/photos/couple1.jpg',
  '/invite/garden-arch/assets/photos/couple2.jpg',
  '/invite/garden-arch/assets/photos/dress1.jpg',
  '/invite/garden-arch/assets/photos/dress2.jpg',
  '/invite/sketch/assets/photo-groom.webp',
  '/invite/sketch/assets/photo-bride.webp',
  '/invite/sketch/assets/couple.lossless.webp',
  '/invite/sketch/assets/dress1.lossless.webp',
  '/invite/sketch/assets/dress2.lossless.webp',
  '/invite/assets/couple-beach.jpg',
  '/invite/assets/wedding-1.jpg',
  '/invite/assets/wedding-2.jpg',
  '/invite/assets/wedding-3.jpg',
  '/invite/assets/wedding-4.jpg',
  '/invite/assets/dresscode-bride.jpg',
  '/invite/assets/dresscode-guest.jpg',
  '/invite/assets/dresscode-man1.jpg',
  '/invite/assets/dresscode-man2.jpg',
];

/* ─── Фоновая музыка: готовые мелодии ─────────────────────────────────
   Записи в общественном достоянии и CC0 с Wikimedia Commons, источники —
   public/invite/assets/music/SOURCES.txt. Путь /invite/… отдаёт фронтенд,
   так их понимают imageUrl() в скриптах шаблонов. */
export interface MusicTrack {
  id: string;
  title: string;
  author: string;
  kind: string;
  duration: string;
  url: string;
}

export const MUSIC_LIBRARY: MusicTrack[] = [
  { id: 'canon',    title: 'Канон ре мажор',          author: 'Пахельбель', kind: 'струнные',   duration: '3:00', url: '/invite/assets/music/canon-pachelbel.mp3' },
  { id: 'air',      title: 'Ария',                    author: 'Бах',        kind: 'струнные',   duration: '2:55', url: '/invite/assets/music/air-bach.mp3' },
  { id: 'clair',    title: 'Лунный свет',             author: 'Дебюсси',    kind: 'фортепиано', duration: '3:18', url: '/invite/assets/music/clair-de-lune-debussy.mp3' },
  { id: 'nocturne', title: 'Ноктюрн ми-бемоль мажор', author: 'Шопен',      kind: 'фортепиано', duration: '3:19', url: '/invite/assets/music/nocturne-chopin.mp3' },
  { id: 'wagner',   title: 'Свадебный хор',           author: 'Вагнер',     kind: 'оркестр',    duration: '1:44', url: '/invite/assets/music/bridal-chorus-wagner.mp3' },
];

/** Мелодии, доступные только в своём шаблоне: в общей библиотеке их нет,
    в редакторе они показываются лишь у этого шаблона. */
const TEMPLATE_ONLY_MUSIC: Record<string, MusicTrack[]> = {
  forest: [
    { id: 'thousand', title: 'A Thousand Years', author: 'Christina Perri', kind: 'песня', duration: '4:00', url: '/invite/assets/music/a-thousand-years-perri.mp3' },
  ],
};

/** Готовые мелодии для выбора в редакторе: своя мелодия шаблона + общая библиотека */
export function musicLibraryFor(templateId?: string): MusicTrack[] {
  return [...((templateId && TEMPLATE_ONLY_MUSIC[templateId]) || []), ...MUSIC_LIBRARY];
}

/** Мелодия, с которой шаблон открывается у новой пары (остальные — «Канон») */
const TEMPLATE_MUSIC: Record<string, string> = {
  vitrage: 'clair',
  tenderness: 'nocturne',
  powder: 'canon',
  strawberry: 'canon',
  photobooth: 'canon',
  turquoise: 'clair',
  game: 'canon',
  family: 'canon',
  velvet: 'nocturne',
  angels: 'air',
  forest: 'thousand',
  'garden-evening': 'canon',
  ivory: 'clair',
  calla: 'nocturne',
  sketch: 'air',
  floral: 'air',
  'garden-arch': 'canon',
  mediterranean: 'clair',
  vadimdarya: 'nocturne',
};

export function templateMusic(templateId: string): string {
  const id = TEMPLATE_MUSIC[templateId] || 'canon';
  return (musicLibraryFor(templateId).find((t) => t.id === id) || MUSIC_LIBRARY[0]).url;
}

export function musicTrackByUrl(url: string | undefined): MusicTrack | undefined {
  return url ? [...Object.values(TEMPLATE_ONLY_MUSIC).flat(), ...MUSIC_LIBRARY].find((t) => t.url === url) : undefined;
}

/* Схема полей по шаблонам (имена/дата/время правятся в отдельном окне) */
/** Фоновая мелодия — секция одинаковая во всех шаблонах. */
const MUSIC_SECTION: TemplateSection = {
  title: 'Музыка', icon: '🎵',
  fields: [
    { id: 'musicUrl', type: 'audio', label: 'Фоновая мелодия', hint: 'Своя мелодия — MP3 до 15 МБ. Музыка включится, когда гость коснётся экрана, выключить её можно кнопкой в углу', scope: 'data' },
  ],
};

/** Карта места (Яндекс, public/invite/assets/venue-map.js) — строится по адресу;
    ссылка на место в Яндекс Картах ставит метку точно. Поля добавляются в
    секцию места каждого шаблона (то, чего там ещё нет). */
const MAP_ADDRESS: TemplateField = {
  id: 'venueAddress', type: 'text', label: 'Адрес', hint: 'Появится меткой на карте. Например: Москва, ул. Тверская, 7', scope: 'data', maxLength: 90,
};
const MAP_LINK: TemplateField = {
  id: 'mapLink', type: 'text', label: 'Ссылка на место в Яндекс Картах (необязательно)', hint: 'Метка на карте встанет точно на место', scope: 'data',
};

/** Готовые вопросы анкеты. Сами вопросы и варианты ответа гость видит такими,
    как их задаёт общий модуль public/invite/assets/rsvp-count.js (QUESTIONS) —
    id держать одинаковыми. Здесь — подписи для галочек в редакторе. */
export const RSVP_QUESTIONS: { id: string; label: string; hint: string }[] = [
  { id: 'ceremony', label: 'Регистрация', hint: 'Будет ли гость на регистрации или только на банкете' },
  { id: 'menu',     label: 'Горячее',     hint: 'Мясо, рыба или вегетарианское' },
  { id: 'allergy',  label: 'Аллергии',    hint: 'Ограничения в еде — свободный ответ' },
  { id: 'transfer', label: 'Трансфер',    hint: 'До площадки и обратно' },
  { id: 'stay',     label: 'Жильё',       hint: 'Нужна ли помощь с размещением' },
  { id: 'parking',  label: 'Парковка',    hint: 'Приедет ли гость на машине' },
  { id: 'song',     label: 'Песня',       hint: 'Под какую песню гость выйдет танцевать' },
  { id: 'seat',     label: 'Рассадка',    hint: 'С кем гость хотел бы сидеть рядом' },
  { id: 'toast',    label: 'Тост',        hint: 'Хочет ли гость сказать тост' },
  { id: 'wishes',   label: 'Пожелания',   hint: 'Тёплые слова молодожёнам' },
];

/** Что ещё спросить у гостей — одинаково во всех шаблонах, встаёт в их раздел
    анкеты (withRsvpFields). «Пока не знаю» новым сайтам включено в
    templateCustomDefaults, у уже опубликованных анкета не меняется сама. */
const RSVP_FIELDS: TemplateField[] = [
  { id: 'rsvpDrinks',    type: 'toggle', label: 'Спрашивать, что гости будут пить', scope: 'custom' },
  { id: 'rsvpMaybe',     type: 'toggle', label: 'Вариант ответа «Пока не знаю»', scope: 'custom', defaultOff: true },
  { id: 'rsvpChildren',  type: 'toggle', label: 'Спрашивать отдельно про детей', scope: 'custom', defaultOff: true },
  { id: 'rsvpQuestions', type: 'rsvpQuestions', label: 'Дополнительные вопросы', scope: 'custom' },
  { id: 'rsvpCustomQ',   type: 'text', label: 'Свой вопрос', hint: 'Например: Нужна ли вам няня на вечер?', scope: 'custom', maxLength: 120 },
  { id: 'rsvpCustomQs',  type: 'customQuestions', label: 'Ещё свои вопросы', hint: 'До 5 вопросов: свободный ответ или выбор из ваших вариантов', scope: 'custom' },
];

/** Поля анкеты — в раздел шаблона со списком напитков / текстом к анкете;
    если такого раздела нет, отдельный раздел перед «Музыкой». */
function withRsvpFields(sections: TemplateSection[]): TemplateSection[] {
  const isRsvp = (s: TemplateSection) => s.fields.some((f) => f.id === 'drinks' || f.id === 'surveyText');
  if (sections.some(isRsvp)) {
    return sections.map((s) => (isRsvp(s) ? { ...s, fields: [...s.fields, ...RSVP_FIELDS] } : s));
  }
  const at = sections.findIndex((s) => s.fields.some((f) => f.id === 'musicUrl'));
  const rsvp: TemplateSection = { title: 'Анкета гостя', icon: '📝', fields: RSVP_FIELDS };
  return at < 0 ? [...sections, rsvp] : [...sections.slice(0, at), rsvp, ...sections.slice(at)];
}

const HANDMADE_TEMPLATE_FIELDS: Record<string, TemplateSection[]> = {
  'lace-heart': [
    introSection('lace-heart'),
    {
      title: 'Обложка', icon: '🖼',
      fields: [
        {
          id: 'laceShape', type: 'choice', label: 'Форма плашки', scope: 'custom',
          options: [
            { value: 'heart', label: 'Сердце', image: '/invite/assets/intro-thumbs/lace-heart.webp' },
            { value: 'square', label: 'Квадрат', image: '/invite/lace-heart/assets/square-thumb.webp' },
            { value: 'oval', label: 'Овал', image: '/invite/lace-heart/assets/oval-thumb.webp?v=2' },
          ],
        },
        { id: 'heroTitle', type: 'text', label: 'Надпись над плашкой', scope: 'custom', maxLength: 40 },
      ],
    },
    {
      title: 'Приветствие', icon: '✍️',
      fields: [
        { id: 'greetingTitle', type: 'text', label: 'Обращение', hint: 'По персональной ссылке здесь будет обращение к гостю', scope: 'custom', maxLength: 60 },
        { id: 'inviteText', type: 'textarea', label: 'Текст приглашения', scope: 'data', maxLength: 300 },
      ],
    },
    {
      title: 'Фото в рамке', icon: '🖼',
      fields: [{ id: 'coverPhoto', type: 'image', label: 'Портрет пары в овальной раме', scope: 'data' }],
    },
    {
      title: 'Локация', icon: '📍',
      fields: [
        { id: 'venueTitle', type: 'text', label: 'Заголовок', scope: 'custom', maxLength: 30 },
        { id: 'venueSub', type: 'text', label: 'Подпись под заголовком', scope: 'custom', maxLength: 30 },
        { id: 'venueText', type: 'textarea', label: 'Текст над адресом', scope: 'custom', maxLength: 160 },
        { id: 'venue', type: 'text', label: 'Название места', scope: 'data', maxLength: 60 },
        MAP_ADDRESS, MAP_LINK,
        { id: 'venuePhoto', type: 'image', label: 'Фото зала', scope: 'custom' },
        { id: 'mapButton', type: 'text', label: 'Кнопка открытия карты', scope: 'custom', maxLength: 26 },
      ],
    },
    {
      title: 'Программа дня', icon: '⏱',
      fields: [
        { id: 'programTitle', type: 'text', label: 'Заголовок', scope: 'custom', maxLength: 30 },
        { id: 'programSub', type: 'text', label: 'Подпись под заголовком', scope: 'custom', maxLength: 30 },
        { id: 'schedule', type: 'schedule', label: 'Пункты программы', scope: 'data', withDesc: true, noIcon: true },
      ],
    },
    {
      title: 'Детали', icon: '💌',
      fields: [
        { id: 'detailsTitle', type: 'text', label: 'Заголовок', scope: 'custom', maxLength: 30 },
        { id: 'story', type: 'textarea', label: 'Пожелания гостям', scope: 'data', maxLength: 440 },
      ],
    },
    {
      title: 'Дресс-код', icon: '👗',
      fields: [
        { id: 'dressTitle', type: 'text', label: 'Заголовок', scope: 'custom', maxLength: 30 },
        { id: 'dressText', type: 'textarea', label: 'Текст о нарядах', scope: 'custom', maxLength: 150 },
        { id: 'dressCodeColors', type: 'colorList', label: 'Палитра', scope: 'data' },
        { id: 'menLabel', type: 'text', label: 'Название левой вкладки', scope: 'custom', maxLength: 16 },
        { id: 'womenLabel', type: 'text', label: 'Название правой вкладки', scope: 'custom', maxLength: 16 },
        { id: 'dressCodePhoto', type: 'image', label: 'Женщины, образ 1', scope: 'data' },
        { id: 'dressPhoto2', type: 'image', label: 'Женщины, образ 2', scope: 'custom' },
        { id: 'dressPhoto3', type: 'image', label: 'Женщины, образ 3', scope: 'custom' },
        { id: 'dressMan1', type: 'image', label: 'Мужчины, образ 1', scope: 'custom' },
        { id: 'dressMan2', type: 'image', label: 'Мужчины, образ 2', scope: 'custom' },
        { id: 'dressMan3', type: 'image', label: 'Мужчины, образ 3', scope: 'custom' },
      ],
    },
    {
      title: 'Меню', icon: '🍽',
      fields: [
        { id: 'menuTitle', type: 'text', label: 'Заголовок', scope: 'custom', maxLength: 30 },
        { id: 'menuSub', type: 'text', label: 'Подпись под заголовком', scope: 'custom', maxLength: 30 },
        { id: 'menuTopic', type: 'text', label: 'Подпись к иллюстрации', hint: 'Можно оставить пустой', scope: 'custom', maxLength: 32 },
        { id: 'menuText', type: 'textarea', label: 'Текст о меню (абзацы с новой строки)', scope: 'custom', maxLength: 400 },
      ],
    },
    {
      title: 'Анкета гостя', icon: '📝',
      fields: [
        { id: 'surveyTitle', type: 'text', label: 'Заголовок', scope: 'custom', maxLength: 30 },
        { id: 'surveyText', type: 'textarea', label: 'Текст над анкетой', scope: 'custom', maxLength: 140 },
        { id: 'surveyButton', type: 'text', label: 'Кнопка отправки ответа', scope: 'custom', maxLength: 26 },
        { id: 'drinks', type: 'drinks', label: 'Список напитков', scope: 'custom' },
      ],
    },
    {
      title: 'Завершение', icon: '💍',
      fields: [
        { id: 'closingTitle', type: 'text', label: 'Заголовок', scope: 'custom', maxLength: 30 },
        { id: 'closingSign', type: 'text', label: 'Подпись под заголовком', scope: 'custom', maxLength: 30 },
        { id: 'closingPhoto', type: 'image', label: 'Фото в полароиде', scope: 'custom' },
      ],
    },
    MUSIC_SECTION,
  ],
  vitrage: [
    // своя заставка — двери (инициалы на медальоне — из имён); раздел включает/выключает
    // её, а превью при открытии раздела показывает, как они раздвинутся
    introSection('vitrage'),
    {
      title: 'Обложка', icon: '🖼',
      fields: [
        { id: 'heroTitle', type: 'text',     label: 'Надпись над именами', hint: 'Например: Свадьба', scope: 'custom', maxLength: 30 },
        { id: 'heroText',  type: 'textarea', label: 'Текст под именами', scope: 'custom', maxLength: 90 },
      ],
    },
    {
      title: 'Приветствие', icon: '✍️',
      fields: [
        { id: 'greetingTitle', type: 'text',     label: 'Обращение', hint: 'Первое слово — рукописным шрифтом, остальное — строкой ниже. По персональной ссылке здесь будет обращение к гостю', scope: 'custom', maxLength: 40 },
        { id: 'inviteText',    type: 'textarea', label: 'Текст приглашения (абзацы с новой строки)', scope: 'data', maxLength: 300 },
      ],
    },
    {
      title: 'Место проведения', icon: '📍',
      fields: [
        { id: 'venue', type: 'text', label: 'Место проведения', hint: 'Например: Юсуповский дворец', scope: 'data', maxLength: 50 },
        MAP_ADDRESS, MAP_LINK,
      ],
    },
    {
      title: 'Фото места', icon: '🏛',
      fields: [
        { id: 'hallTitle', type: 'text',  label: 'Заголовок', hint: 'Например: Место проведения', scope: 'custom', maxLength: 30 },
        { id: 'hallPhoto', type: 'image', label: 'Фото зала', hint: 'Лучше горизонтальное: края рвутся, как бумага', scope: 'custom' },
      ],
    },
    {
      title: 'Наш вечер', icon: '✨',
      fields: [
        { id: 'menuTitle',  type: 'text', label: 'Заголовок', scope: 'custom', maxLength: 32 },
        { id: 'menuText',   type: 'textarea', label: 'Короткий текст к иллюстрациям', scope: 'custom', maxLength: 400 },
        { id: 'menu1Title', type: 'text', label: 'Подпись 1 (фонари)',  hint: 'Пусто — без подписи', scope: 'custom', maxLength: 24 },
        { id: 'menu2Title', type: 'text', label: 'Подпись 2 (снежинка)', scope: 'custom', maxLength: 24 },
        { id: 'menu3Title', type: 'text', label: 'Подпись 3 (торт)',    scope: 'custom', maxLength: 24 },
        { id: 'menu4Title', type: 'text', label: 'Подпись 4 (бокалы)',  scope: 'custom', maxLength: 24 },
      ],
    },
    {
      title: 'Программа дня', icon: '⏱',
      fields: [
        { id: 'schedule', type: 'schedule', label: 'Пункты программы', hint: 'Гости листают пункты, как карусель', scope: 'data', iconSet: 'vitrage' },
      ],
    },
    {
      title: 'Жених и невеста', icon: '💑',
      fields: [
        { id: 'groomPhoto', type: 'image',    label: 'Фото жениха', hint: 'Лучше горизонтальное', scope: 'custom' },
        { id: 'groomTitle', type: 'text',     label: 'Подпись под фото жениха', scope: 'custom', maxLength: 30 },
        { id: 'groomText',  type: 'textarea', label: 'О женихе', scope: 'custom', maxLength: 300 },
        { id: 'bridePhoto', type: 'image',    label: 'Фото невесты', hint: 'Лучше горизонтальное', scope: 'custom' },
        { id: 'brideTitle', type: 'text',     label: 'Подпись под фото невесты', scope: 'custom', maxLength: 30 },
        { id: 'brideText',  type: 'textarea', label: 'О невесте', scope: 'custom', maxLength: 300 },
      ],
    },
    {
      title: 'Дресс-код', icon: '👗',
      fields: [
        { id: 'dressStyle',      type: 'text',      label: 'Стиль', hint: 'Например: White Tie, Black Tie, Коктейль', scope: 'custom', maxLength: 30 },
        { id: 'dressText',       type: 'textarea',  label: 'Описание дресс-кода', scope: 'custom', maxLength: 160 },
        { id: 'dressCodeColors', type: 'colorList', label: 'Цвета палитры', scope: 'data' },
        { id: 'dressCodePhoto',  type: 'image',     label: 'Женщины: фото-пример 1', scope: 'data' },
        { id: 'dressPhoto2',     type: 'image',     label: 'Женщины: фото-пример 2', scope: 'custom' },
        { id: 'dressMan1',       type: 'image',     label: 'Мужчины: фото-пример 1', scope: 'custom' },
        { id: 'dressMan2',       type: 'image',     label: 'Мужчины: фото-пример 2', scope: 'custom' },
      ],
    },
    {
      title: 'Фото пары', icon: '📸',
      fields: [
        { id: 'coverPhoto', type: 'image', label: 'Фото пары', hint: 'Лучше горизонтальное: края рвутся, как бумага', scope: 'data' },
      ],
    },
    {
      title: 'Пожелания', icon: '💌',
      fields: [
        { id: 'wishTitle', type: 'text',     label: 'Заголовок', scope: 'custom', maxLength: 40 },
        { id: 'story',     type: 'textarea', label: 'Текст пожеланий (абзацы с новой строки)', scope: 'data', maxLength: 400 },
      ],
    },
    {
      title: 'Анкета гостя', icon: '📝',
      fields: [
        { id: 'surveyText', type: 'textarea', label: 'Текст-приглашение к анкете', scope: 'custom' },
        { id: 'drinks',     type: 'drinks',   label: 'Список напитков',            scope: 'custom' },
      ],
    },
    {
      title: 'Завершение', icon: '💍',
      fields: [
        { id: 'closingTitle', type: 'text', label: 'Финальная надпись', hint: 'Рукописным шрифтом', scope: 'custom', maxLength: 30 },
      ],
    },
    MUSIC_SECTION,
  ],

  tenderness: [
    introSection('tenderness'),
    {
      title: 'Обложка', icon: '🖼',
      fields: [
        { id: 'heroTitle', type: 'text', label: 'Надпись над именами', hint: 'Например: Приглашение на свадьбу', scope: 'custom', maxLength: 40 },
      ],
    },
    {
      title: 'Приветствие', icon: '✍️',
      fields: [
        { id: 'greetingTitle', type: 'text',     label: 'Обращение', hint: 'По персональной ссылке здесь будет обращение к гостю', scope: 'custom', maxLength: 40 },
        { id: 'inviteText',    type: 'textarea', label: 'Текст приглашения (абзацы с новой строки)', scope: 'data', maxLength: 420 },
      ],
    },
    {
      title: 'Место проведения', icon: '📍',
      fields: [
        { id: 'venue', type: 'text', label: 'Место проведения', hint: 'Например: Дворец бракосочетания №1', scope: 'data', maxLength: 50 },
        MAP_ADDRESS, MAP_LINK,
      ],
    },
    {
      title: 'Фото в рамке', icon: '📸',
      fields: [
        { id: 'coverPhoto', type: 'image', label: 'Фото в овальной рамке', hint: 'Лучше вертикальное', scope: 'data' },
      ],
    },
    {
      title: 'Детали праздника', icon: '✨',
      fields: [
        { id: 'forecastQuote',  type: 'text', label: 'Девиз', scope: 'custom', maxLength: 70 },
        { id: 'forecast1Title', type: 'text', label: 'Сумочка: заголовок', scope: 'custom', maxLength: 24 },
        { id: 'forecast1Text',  type: 'text', label: 'Сумочка: подпись', hint: 'Пусто — без подписи', scope: 'custom', maxLength: 50 },
        { id: 'forecast2Title', type: 'text', label: 'Чашка: заголовок', scope: 'custom', maxLength: 24 },
        { id: 'forecast2Text',  type: 'text', label: 'Чашка: подпись', scope: 'custom', maxLength: 50 },
        { id: 'forecast3Title', type: 'text', label: 'Шкатулка: заголовок', scope: 'custom', maxLength: 24 },
        { id: 'forecast3Text',  type: 'text', label: 'Шкатулка: подпись', scope: 'custom', maxLength: 50 },
        { id: 'forecast4Title', type: 'text', label: 'Духи: заголовок', scope: 'custom', maxLength: 24 },
        { id: 'forecast4Text',  type: 'text', label: 'Духи: подпись', scope: 'custom', maxLength: 50 },
      ],
    },
    {
      title: 'Меню', icon: '🍽',
      fields: [
        { id: 'menuText', type: 'textarea', label: 'Текст о меню (абзацы с новой строки)', scope: 'custom', maxLength: 400 },
      ],
    },
    {
      title: 'Программа дня', icon: '⏱',
      fields: [
        { id: 'schedule', type: 'schedule', label: 'Пункты программы', scope: 'data', iconSet: 'tenderness' },
      ],
    },
    {
      title: 'Дресс-код', icon: '👗',
      fields: [
        { id: 'dressCodeColors', type: 'colorList', label: 'Женщины: цвета платьев', scope: 'data' },
        { id: 'dressCodePhoto',  type: 'image',     label: 'Женщины: фото-пример 1', scope: 'data' },
        { id: 'dressPhoto2',     type: 'image',     label: 'Женщины: фото-пример 2', scope: 'custom' },
        { id: 'menColors',       type: 'colorList', label: 'Мужчины: цвета рубашек', scope: 'custom' },
        { id: 'dressMan1',       type: 'image',     label: 'Мужчины: фото-пример 1', scope: 'custom' },
        { id: 'dressMan2',       type: 'image',     label: 'Мужчины: фото-пример 2', scope: 'custom' },
        { id: 'dressText',       type: 'textarea',  label: 'Описание дресс-кода', scope: 'custom', maxLength: 160 },
      ],
    },
    {
      title: 'Пожелания', icon: '💌',
      fields: [
        { id: 'story', type: 'textarea', label: 'Текст пожеланий (абзацы с новой строки)', scope: 'data', maxLength: 400 },
      ],
    },
    {
      title: 'Анкета гостя', icon: '📝',
      fields: [
        { id: 'surveyText', type: 'textarea', label: 'Текст-приглашение к анкете', scope: 'custom' },
        { id: 'drinks',     type: 'drinks',   label: 'Список напитков',            scope: 'custom' },
      ],
    },
    {
      title: 'Завершение', icon: '💍',
      fields: [
        { id: 'closingTitle', type: 'text', label: 'Финальный заголовок', scope: 'custom', maxLength: 40 },
        { id: 'closingSign',  type: 'text', label: 'Подпись', hint: 'Пусто — ваши имена', scope: 'custom', maxLength: 60 },
      ],
    },
    MUSIC_SECTION,
  ],

  powder: [
    introSection('powder'),
    {
      title: 'Обложка', icon: '🖼',
      fields: [
        { id: 'heroTitle', type: 'text',     label: 'Надпись над именами', hint: 'Например: Приглашение на свадьбу', scope: 'custom', maxLength: 40 },
        { id: 'saveDate',  type: 'text',     label: 'Надпись над датой', hint: 'Пусто — без надписи', scope: 'custom', maxLength: 24 },
        { id: 'heroText',  type: 'textarea', label: 'Текст под датой', hint: 'Пусто — без текста', scope: 'custom', maxLength: 120 },
      ],
    },
    {
      title: 'Приветствие', icon: '✍️',
      fields: [
        { id: 'greetingTitle', type: 'text',     label: 'Обращение', hint: 'По персональной ссылке здесь будет обращение к гостю', scope: 'custom', maxLength: 40 },
        { id: 'inviteText',    type: 'textarea', label: 'Текст приглашения (абзацы с новой строки)', scope: 'data', maxLength: 300 },
      ],
    },
    {
      title: 'Место проведения', icon: '📍',
      fields: [
        { id: 'venue', type: 'text', label: 'Место проведения', hint: 'Например: Дворец бракосочетания №1', scope: 'data', maxLength: 50 },
        MAP_ADDRESS, MAP_LINK,
      ],
    },
    {
      title: 'Фото в рамке', icon: '💗',
      fields: [
        { id: 'heartTitle', type: 'text',  label: 'Надпись над рамкой', hint: 'Пусто — без надписи', scope: 'custom', maxLength: 60 },
        { id: 'coverPhoto', type: 'image', label: 'Фото в рамке-сердце', hint: 'Лучше горизонтальное или квадратное', scope: 'data' },
      ],
    },
    {
      title: 'История пары', icon: '📖',
      fields: [
        { id: 'storyTitle', type: 'text',     label: 'Заголовок', hint: 'Пусто — без заголовка', scope: 'custom', maxLength: 40 },
        { id: 'loveStory',  type: 'textarea', label: 'Ваша история (абзацы с новой строки)', scope: 'custom', maxLength: 500 },
      ],
    },
    {
      title: 'Детали праздника', icon: '✨',
      fields: [
        { id: 'forecastQuote',  type: 'text', label: 'Девиз', scope: 'custom', maxLength: 70 },
        { id: 'forecast1Title', type: 'text', label: 'Духи: заголовок', scope: 'custom', maxLength: 24 },
        { id: 'forecast1Text',  type: 'text', label: 'Духи: подпись', hint: 'Пусто — без подписи', scope: 'custom', maxLength: 50 },
        { id: 'forecast2Title', type: 'text', label: 'Шкатулка: заголовок', scope: 'custom', maxLength: 24 },
        { id: 'forecast2Text',  type: 'text', label: 'Шкатулка: подпись', scope: 'custom', maxLength: 50 },
        { id: 'forecast3Title', type: 'text', label: 'Сумочка: заголовок', scope: 'custom', maxLength: 24 },
        { id: 'forecast3Text',  type: 'text', label: 'Сумочка: подпись', scope: 'custom', maxLength: 50 },
        { id: 'forecast4Title', type: 'text', label: 'Фотоаппарат: заголовок', scope: 'custom', maxLength: 24 },
        { id: 'forecast4Text',  type: 'text', label: 'Фотоаппарат: подпись', scope: 'custom', maxLength: 50 },
      ],
    },
    {
      title: 'Меню', icon: '🍽',
      fields: [
        { id: 'menuText', type: 'textarea', label: 'Текст о меню (абзацы с новой строки)', scope: 'custom', maxLength: 400 },
      ],
    },
    {
      title: 'Программа дня', icon: '⏱',
      fields: [
        { id: 'schedule', type: 'schedule', label: 'Пункты программы', scope: 'data', iconSet: 'powder' },
      ],
    },
    {
      title: 'Дресс-код', icon: '👗',
      fields: [
        { id: 'dressText',       type: 'textarea',  label: 'Описание дресс-кода', scope: 'custom', maxLength: 160 },
        { id: 'dressCodeColors', type: 'colorList', label: 'Женщины: цвета платьев', scope: 'data' },
        { id: 'dressCodePhoto',  type: 'image',     label: 'Женщины: фото 1 — большое слева', scope: 'data' },
        { id: 'dressPhoto2',     type: 'image',     label: 'Женщины: фото 2', scope: 'custom' },
        { id: 'dressPhoto3',     type: 'image',     label: 'Женщины: фото 3', scope: 'custom' },
        { id: 'dressPhoto4',     type: 'image',     label: 'Женщины: фото 4', scope: 'custom' },
        { id: 'menColors',       type: 'colorList', label: 'Мужчины: цвета костюмов', scope: 'custom' },
        { id: 'dressMan1',       type: 'image',     label: 'Мужчины: фото 1 — большое слева', scope: 'custom' },
        { id: 'dressMan2',       type: 'image',     label: 'Мужчины: фото 2', scope: 'custom' },
        { id: 'dressMan3',       type: 'image',     label: 'Мужчины: фото 3', scope: 'custom' },
        { id: 'dressMan4',       type: 'image',     label: 'Мужчины: фото 4', scope: 'custom' },
        { id: 'dressNote',       type: 'text',      label: 'Пожелание под фото', hint: 'Пусто — без надписи', scope: 'custom', maxLength: 70 },
      ],
    },
    {
      title: 'Детали', icon: '🤍',
      fields: [
        { id: 'detailsText', type: 'textarea', label: 'Текст (абзацы с новой строки)', scope: 'custom', maxLength: 300 },
      ],
    },
    {
      title: 'Пожелания', icon: '💌',
      fields: [
        { id: 'story', type: 'textarea', label: 'Пожелания по подаркам (абзацы с новой строки)', scope: 'data', maxLength: 400 },
      ],
    },
    {
      title: 'Анкета гостя', icon: '📝',
      fields: [
        { id: 'surveyText', type: 'textarea', label: 'Текст-приглашение к анкете', scope: 'custom' },
        { id: 'drinks',     type: 'drinks',   label: 'Список напитков',            scope: 'custom' },
      ],
    },
    {
      title: 'Завершение', icon: '💍',
      fields: [
        { id: 'closingTitle', type: 'text', label: 'Финальный заголовок', scope: 'custom', maxLength: 40 },
        { id: 'closingSign',  type: 'text', label: 'Подпись', hint: 'Пусто — ваши имена', scope: 'custom', maxLength: 60 },
      ],
    },
    MUSIC_SECTION,
  ],

  turquoise: [
    introSection('turquoise'),
    {
      title: 'Обложка', icon: '🖼',
      fields: [
        { id: 'heroTitle', type: 'text',     label: 'Надпись над именами', hint: 'Пусто — без надписи', scope: 'custom', maxLength: 32 },
        { id: 'heroText',  type: 'textarea', label: 'Цитата под именами', hint: 'Пусто — без цитаты', scope: 'custom', maxLength: 110 },
      ],
    },
    {
      title: 'Приветствие', icon: '✍️',
      fields: [
        { id: 'greetingTitle', type: 'text',     label: 'Обращение', hint: 'По персональной ссылке здесь будет обращение к гостю', scope: 'custom', maxLength: 40 },
        { id: 'inviteText',    type: 'textarea', label: 'Текст приглашения (абзацы с новой строки)', scope: 'data', maxLength: 220 },
      ],
    },
    {
      title: 'Фото в рамке', icon: '💍',
      fields: [
        { id: 'heartTitle', type: 'text',  label: 'Надпись над рамкой', hint: 'Пусто — без надписи', scope: 'custom', maxLength: 60 },
        { id: 'coverPhoto', type: 'image', label: 'Фото в овальной раме', hint: 'Лучше вертикальное', scope: 'data' },
      ],
    },
    {
      title: 'Жених и невеста', icon: '💑',
      fields: [
        { id: 'coupleTitle', type: 'text',     label: 'Заголовок', scope: 'custom', maxLength: 40 },
        { id: 'groomPhoto',  type: 'image',    label: 'Фото жениха', scope: 'custom' },
        { id: 'groomLabel',  type: 'text',     label: 'Подпись под фото жениха', hint: 'Пусто — без подписи', scope: 'custom', maxLength: 16 },
        { id: 'bridePhoto',  type: 'image',    label: 'Фото невесты', scope: 'custom' },
        { id: 'brideLabel',  type: 'text',     label: 'Подпись под фото невесты', hint: 'Пусто — без подписи', scope: 'custom', maxLength: 16 },
        { id: 'coupleText',  type: 'textarea', label: 'Пара слов о вас (абзацы с новой строки)', scope: 'custom', maxLength: 200 },
      ],
    },
    {
      title: 'Меню', icon: '🍽',
      fields: [
        { id: 'menuText', type: 'textarea', label: 'Текст о меню (абзацы с новой строки)', scope: 'custom', maxLength: 200 },
      ],
    },
    {
      title: 'Детали', icon: '🤍',
      fields: [
        { id: 'detailsTitle', type: 'text',     label: 'Заголовок', scope: 'custom', maxLength: 30 },
        { id: 'detailsText',  type: 'textarea', label: 'Текст (абзацы с новой строки)', scope: 'custom', maxLength: 260 },
      ],
    },
    {
      title: 'Программа дня', icon: '⏱',
      fields: [
        { id: 'programTitle', type: 'text', label: 'Заголовок', scope: 'custom', maxLength: 30 },
        { id: 'schedule', type: 'schedule', label: 'Пункты программы', scope: 'data', iconSet: 'turquoise' },
      ],
    },
    {
      title: 'Дресс-код', icon: '👗',
      fields: [
        { id: 'dressText',       type: 'textarea',  label: 'Описание дресс-кода', hint: 'Пусто — без текста', scope: 'custom', maxLength: 140 },
        { id: 'dressCodeColors', type: 'colorList', label: 'Женщины: цвета', scope: 'data' },
        { id: 'dressCodePhoto',  type: 'image',     label: 'Женщины: фото 1', scope: 'data' },
        { id: 'dressPhoto2',     type: 'image',     label: 'Женщины: фото 2', scope: 'custom' },
        { id: 'dressPhoto3',     type: 'image',     label: 'Женщины: фото 3', scope: 'custom' },
        { id: 'dressPhoto4',     type: 'image',     label: 'Женщины: фото 4', scope: 'custom' },
        { id: 'menColors',       type: 'colorList', label: 'Мужчины: цвета', scope: 'custom' },
        { id: 'dressMan1',       type: 'image',     label: 'Мужчины: фото 1', scope: 'custom' },
        { id: 'dressMan2',       type: 'image',     label: 'Мужчины: фото 2', scope: 'custom' },
        { id: 'dressMan3',       type: 'image',     label: 'Мужчины: фото 3', scope: 'custom' },
        { id: 'dressMan4',       type: 'image',     label: 'Мужчины: фото 4', scope: 'custom' },
      ],
    },
    {
      title: 'Место проведения', icon: '📍',
      fields: [
        { id: 'venueTitle', type: 'text', label: 'Заголовок', scope: 'custom', maxLength: 30 },
        { id: 'venue', type: 'text', label: 'Место проведения', hint: 'Например: Дворец бракосочетания №1', scope: 'data', maxLength: 50 },
        MAP_ADDRESS, MAP_LINK,
      ],
    },
    {
      title: 'Пожелания', icon: '💌',
      fields: [
        { id: 'wishTitle', type: 'text',     label: 'Заголовок', scope: 'custom', maxLength: 30 },
        { id: 'story',     type: 'textarea', label: 'Пожелания по подаркам (абзацы с новой строки)', scope: 'data', maxLength: 220 },
      ],
    },
    {
      title: 'Анкета гостя', icon: '📝',
      fields: [
        { id: 'surveyText', type: 'textarea', label: 'Текст-приглашение к анкете', scope: 'custom' },
        { id: 'drinks',     type: 'drinks',   label: 'Список напитков',            scope: 'custom' },
      ],
    },
    {
      title: 'Завершение', icon: '💍',
      fields: [
        { id: 'closingTitle', type: 'text', label: 'Надпись над именами', hint: 'Пусто — без надписи', scope: 'custom', maxLength: 30 },
      ],
    },
    MUSIC_SECTION,
  ],

  game: [
    introSection('game'),
    {
      title: 'Обложка', icon: '🖼',
      fields: [
        { id: 'heroTitle',  type: 'text',  label: 'Надпись над именами', hint: 'Пусто — без надписи', scope: 'custom', maxLength: 32 },
        { id: 'coverPhoto', type: 'image', label: 'Главное фото — пара персонажами', hint: 'Лучше вертикальное, где хорошо видны лица', scope: 'data', aiCharacter: true },
        { id: 'status1',    type: 'text',  label: 'Сообщение у пары слева сверху', hint: 'Короткие подписи вокруг пары, можно с эмодзи. Пусто — без сообщения', scope: 'custom', maxLength: 20 },
        { id: 'status2',    type: 'text',  label: 'Сообщение слева снизу', hint: 'Пусто — без сообщения', scope: 'custom', maxLength: 20 },
        { id: 'status3',    type: 'text',  label: 'Сообщение справа сверху', hint: 'Пусто — без сообщения', scope: 'custom', maxLength: 20 },
        { id: 'status4',    type: 'text',  label: 'Сообщение справа снизу', hint: 'Пусто — без сообщения', scope: 'custom', maxLength: 20 },
      ],
    },
    {
      title: 'Приветствие', icon: '✍️',
      fields: [
        { id: 'greetingTitle', type: 'text',     label: 'Обращение', hint: 'По персональной ссылке здесь будет обращение к гостю', scope: 'custom', maxLength: 40 },
        { id: 'inviteText',    type: 'textarea', label: 'Текст приглашения (абзацы с новой строки)', scope: 'data', maxLength: 240 },
      ],
    },
    {
      title: 'Место проведения', icon: '📍',
      fields: [
        { id: 'venueTitle', type: 'text', label: 'Заголовок', scope: 'custom', maxLength: 30 },
        { id: 'venue', type: 'text', label: 'Место проведения', hint: 'Например: Дворец бракосочетания №1', scope: 'data', maxLength: 50 },
        MAP_ADDRESS, MAP_LINK,
      ],
    },
    {
      title: 'История пары', icon: '💞',
      fields: [
        { id: 'storyTitle',   type: 'text',     label: 'Заголовок', hint: 'Пусто — без заголовка', scope: 'custom', maxLength: 24 },
        { id: 'storyPhoto',   type: 'image',    label: 'Фото с «облачками»', hint: 'Лучше вертикальное', scope: 'custom' },
        { id: 'pill1',        type: 'text',     label: 'Облачко 1', hint: 'Пусто — без облачка', scope: 'custom', maxLength: 18 },
        { id: 'pill2',        type: 'text',     label: 'Облачко 2', hint: 'Пусто — без облачка', scope: 'custom', maxLength: 18 },
        { id: 'pill3',        type: 'text',     label: 'Облачко 3', hint: 'Пусто — без облачка', scope: 'custom', maxLength: 18 },
        { id: 'storyQuote',   type: 'text',     label: 'Фраза неоном', hint: 'Пусто — без фразы', scope: 'custom', maxLength: 40 },
        { id: 'meetTitle',    type: 'text',     label: 'Заголовок о знакомстве', hint: 'Пусто — без заголовка', scope: 'custom', maxLength: 24 },
        { id: 'meetText',     type: 'textarea', label: 'Как вы познакомились (абзацы с новой строки)', scope: 'custom', maxLength: 300 },
        { id: 'collageTitle', type: 'text',     label: 'Надпись на коллаже', hint: 'Пусто — без надписи', scope: 'custom', maxLength: 30 },
        { id: 'collage1',     type: 'image',    label: 'Коллаж: фото 1', hint: 'Лучше горизонтальное', scope: 'custom' },
        { id: 'collage2',     type: 'image',    label: 'Коллаж: фото 2', scope: 'custom' },
        { id: 'collage3',     type: 'image',    label: 'Коллаж: фото 3', hint: 'Лучше вертикальное', scope: 'custom' },
        { id: 'collage4',     type: 'image',    label: 'Коллаж: фото 4', hint: 'Лучше горизонтальное', scope: 'custom' },
        { id: 'collage5',     type: 'image',    label: 'Коллаж: фото 5', scope: 'custom' },
        { id: 'collage6',     type: 'image',    label: 'Коллаж: фото 6', scope: 'custom' },
        { id: 'collage7',     type: 'image',    label: 'Коллаж: фото 7', scope: 'custom' },
      ],
    },
    {
      title: 'Жених и невеста', icon: '💑',
      fields: [
        { id: 'coupleTitle',    type: 'text',  label: 'Заголовок', hint: 'Пусто — без заголовка', scope: 'custom', maxLength: 28 },
        { id: 'bridePhoto',     type: 'image', label: 'Невеста: фото', hint: 'Лучше вертикальное', scope: 'custom' },
        { id: 'brideHead',      type: 'text',  label: 'Невеста: надпись в шапке карточки', hint: 'Пусто — без надписи', scope: 'custom', maxLength: 20 },
        { id: 'brideTraits',    type: 'text',  label: 'Невеста: черты характера через запятую', hint: 'До четырёх, например: Романтик, Творческая, Весёлая', scope: 'custom', maxLength: 60 },
        { id: 'brideStatus',    type: 'text',  label: 'Невеста: статус', scope: 'custom', maxLength: 18 },
        { id: 'brideStatLabel', type: 'text',  label: 'Невеста: навык', hint: 'Например: Обаяние', scope: 'custom', maxLength: 14 },
        { id: 'brideStatValue', type: 'text',  label: 'Невеста: уровень навыка', hint: 'Например: 10/10 или 100% — по нему заполняется полоска', scope: 'custom', maxLength: 10 },
        { id: 'brideGoal',      type: 'text',  label: 'Невеста: стремление', hint: 'Пусто — без строки', scope: 'custom', maxLength: 40 },
        { id: 'ticker',         type: 'text',  label: 'Бегущая строка между карточками', hint: 'Пусто — без строки', scope: 'custom', maxLength: 40 },
        { id: 'groomPhoto',     type: 'image', label: 'Жених: фото', hint: 'Лучше вертикальное', scope: 'custom' },
        { id: 'groomHead',      type: 'text',  label: 'Жених: надпись в шапке карточки', hint: 'Пусто — без надписи', scope: 'custom', maxLength: 20 },
        { id: 'groomTraits',    type: 'text',  label: 'Жених: черты характера через запятую', hint: 'До четырёх, например: Надёжный, Заботливый, Душа компании', scope: 'custom', maxLength: 60 },
        { id: 'groomStatus',    type: 'text',  label: 'Жених: статус', scope: 'custom', maxLength: 18 },
        { id: 'groomStatLabel', type: 'text',  label: 'Жених: навык', hint: 'Например: Романтика', scope: 'custom', maxLength: 14 },
        { id: 'groomStatValue', type: 'text',  label: 'Жених: уровень навыка', hint: 'Например: 10/10 или 100% — по нему заполняется полоска', scope: 'custom', maxLength: 10 },
        { id: 'groomGoal',      type: 'text',  label: 'Жених: стремление', hint: 'Пусто — без строки', scope: 'custom', maxLength: 40 },
      ],
    },
    {
      title: 'Меню', icon: '🍽',
      fields: [
        { id: 'menuTitle', type: 'text',     label: 'Заголовок', scope: 'custom', maxLength: 20 },
        { id: 'menuText',  type: 'textarea', label: 'Текст о меню (абзацы с новой строки)', scope: 'custom', maxLength: 260 },
      ],
    },
    {
      title: 'Детали', icon: '💚',
      fields: [
        { id: 'moodHead',     type: 'text',     label: 'Зелёная шапка', hint: 'Например: Радость +10. Пусто — без шапки', scope: 'custom', maxLength: 24 },
        { id: 'detailsTitle', type: 'text',     label: 'Заголовок', scope: 'custom', maxLength: 30 },
        { id: 'moodNote',     type: 'text',     label: 'Подпись под заголовком', hint: 'Пусто — без подписи', scope: 'custom', maxLength: 40 },
        { id: 'detailsText',  type: 'textarea', label: 'Текст: детали праздника или что-то забавное (абзацы с новой строки)', scope: 'custom', maxLength: 260 },
        { id: 'moodTime',     type: 'text',     label: 'Строка внизу', hint: 'Например: Весь вечер. Пусто — без строки', scope: 'custom', maxLength: 24 },
      ],
    },
    {
      title: 'Подсказки для гостей', icon: '💡',
      fields: [
        { id: 'wishTitle', type: 'text',     label: 'Заголовок', hint: 'Пусто — без заголовка', scope: 'custom', maxLength: 30 },
        { id: 'tips',      type: 'textarea', label: 'Подсказки', hint: 'Каждая строка — отдельная карточка, до шести', scope: 'custom', maxLength: 420 },
      ],
    },
    {
      title: 'Программа дня', icon: '⏱',
      fields: [
        { id: 'programTitle', type: 'text', label: 'Заголовок', scope: 'custom', maxLength: 30 },
        { id: 'schedule', type: 'schedule', label: 'Пункты программы', scope: 'data', iconSet: 'game' },
      ],
    },
    {
      title: 'Советы гостям', icon: '🎉',
      fields: [
        { id: 'funTitle',   type: 'text',     label: 'Заголовок', hint: 'Пусто — без заголовка', scope: 'custom', maxLength: 30 },
        { id: 'funText',    type: 'textarea', label: 'Текст (абзацы с новой строки)', scope: 'custom', maxLength: 260 },
        { id: 'priceList',  type: 'textarea', label: 'Шуточный прайс', hint: 'Каждая строка: действие | цена. Пусто — без прайса', scope: 'custom', maxLength: 240 },
        { id: 'photoTitle', type: 'text',     label: 'Заголовок о фото', hint: 'Пусто — без заголовка', scope: 'custom', maxLength: 20 },
        { id: 'photoText',  type: 'text',     label: 'Текст о фото', hint: 'Пусто — без текста', scope: 'custom', maxLength: 90 },
        { id: 'hashtag',    type: 'text',     label: 'Хештег', hint: 'Пусто — соберётся из имён и года', scope: 'custom', maxLength: 40 },
      ],
    },
    {
      title: 'Дресс-код', icon: '👗',
      fields: [
        { id: 'dressText',       type: 'textarea',  label: 'Описание дресс-кода', hint: 'Пусто — без текста', scope: 'custom', maxLength: 260 },
        { id: 'dressCodeColors', type: 'colorList', label: 'Женщины: цвета кристаллов', hint: 'Каждый цвет — кристалл в разделе', scope: 'data' },
        { id: 'dressCodePhoto',  type: 'image',     label: 'Женщины: фото 1 — большое слева', scope: 'data' },
        { id: 'dressPhoto2',     type: 'image',     label: 'Женщины: фото 2', scope: 'custom' },
        { id: 'dressPhoto3',     type: 'image',     label: 'Женщины: фото 3', scope: 'custom' },
        { id: 'menColors',       type: 'colorList', label: 'Мужчины: цвета кристаллов', scope: 'custom' },
        { id: 'dressMan1',       type: 'image',     label: 'Мужчины: фото 1 — большое слева', scope: 'custom' },
        { id: 'dressMan2',       type: 'image',     label: 'Мужчины: фото 2', scope: 'custom' },
        { id: 'dressMan3',       type: 'image',     label: 'Мужчины: фото 3', scope: 'custom' },
      ],
    },
    {
      title: 'Анкета гостя', icon: '📝',
      fields: [
        { id: 'surveyText', type: 'textarea', label: 'Текст-приглашение к анкете', scope: 'custom' },
        { id: 'drinks',     type: 'drinks',   label: 'Список напитков',            scope: 'custom' },
      ],
    },
    {
      title: 'Завершение', icon: '💍',
      fields: [
        { id: 'closingTitle', type: 'text', label: 'Надпись над именами', hint: 'Пусто — без надписи', scope: 'custom', maxLength: 30 },
      ],
    },
    MUSIC_SECTION,
  ],

  /* «Создание семьи»: своя заставка — видео владельца (пара превращается в жениха
     и невесту, assets/intro-*.mp4); последний кадр ролика = фото обложки по умолчанию */
  family: [
    introSection('family'),
    {
      title: 'Обложка', icon: '🖼',
      fields: [
        { id: 'heroTitle',  type: 'text',  label: 'Надпись над именами', hint: 'Пусто — без надписи', scope: 'custom', maxLength: 32 },
        { id: 'coverPhoto', type: 'image', label: 'Фото на обложке', hint: 'Без своего фото — последний кадр видео-заставки. Лучше вертикальное: на телефоне видна середина кадра', scope: 'data' },
      ],
    },
    {
      title: 'Приветствие', icon: '✍️',
      fields: [
        { id: 'greetPhoto',    type: 'image',    label: 'Фото в кружке уведомления', hint: 'Лучше квадратное, лица по центру', scope: 'custom' },
        { id: 'greetMeta',     type: 'text',     label: 'Подпись под именами', hint: 'Пусто — без подписи', scope: 'custom', maxLength: 30 },
        { id: 'greetingTitle', type: 'text',     label: 'Обращение', hint: 'По персональной ссылке здесь будет обращение к гостю', scope: 'custom', maxLength: 40 },
        { id: 'inviteText',    type: 'textarea', label: 'Текст приглашения (абзацы с новой строки)', scope: 'data', maxLength: 300 },
        { id: 'acceptButton',  type: 'text',     label: 'Кнопка к анкете', scope: 'custom', maxLength: 26 },
        { id: 'calendarTitle', type: 'text',     label: 'Надпись над календарём', hint: 'Пусто — без надписи', scope: 'custom', maxLength: 24 },
      ],
    },
    {
      title: 'Жених и невеста', icon: '💑',
      fields: [
        { id: 'coupleTitle',   type: 'text',  label: 'Заголовок', scope: 'custom', maxLength: 28 },
        { id: 'bridePhoto',    type: 'image', label: 'Невеста: фото', hint: 'Лучше квадратное, лицо по центру', scope: 'custom' },
        { id: 'brideStatus',   type: 'text',  label: 'Невеста: статус', hint: 'Пусто — без статуса', scope: 'custom', maxLength: 18 },
        { id: 'brideTraits',   type: 'text',  label: 'Невеста: черты через запятую', hint: 'До четырёх, например: Романтик, Творческая, Весёлая', scope: 'custom', maxLength: 60 },
        { id: 'brideGoal',     type: 'text',  label: 'Невеста: стремление', scope: 'custom', maxLength: 40 },
        { id: 'brideSkill',    type: 'text',  label: 'Невеста: навык 10/10', hint: 'Например: Обаяние', scope: 'custom', maxLength: 18 },
        { id: 'relationLabel', type: 'text',  label: 'Подпись под сердцем между карточками', scope: 'custom', maxLength: 26 },
        { id: 'groomPhoto',    type: 'image', label: 'Жених: фото', hint: 'Лучше квадратное, лицо по центру', scope: 'custom' },
        { id: 'groomStatus',   type: 'text',  label: 'Жених: статус', hint: 'Пусто — без статуса', scope: 'custom', maxLength: 18 },
        { id: 'groomTraits',   type: 'text',  label: 'Жених: черты через запятую', hint: 'До четырёх, например: Надёжный, Заботливый, Душа компании', scope: 'custom', maxLength: 60 },
        { id: 'groomGoal',     type: 'text',  label: 'Жених: стремление', scope: 'custom', maxLength: 40 },
        { id: 'groomSkill',    type: 'text',  label: 'Жених: навык 10/10', hint: 'Например: Романтика', scope: 'custom', maxLength: 18 },
      ],
    },
    {
      title: 'История пары', icon: '💞',
      fields: [
        { id: 'storyTitle',      type: 'text',     label: 'Заголовок', hint: 'Пусто — без заголовка', scope: 'custom', maxLength: 28 },
        { id: 'storyPhoto1',     type: 'image',    label: 'Фото «было»', hint: 'Лучше вертикальное', scope: 'custom' },
        { id: 'beforeLabel',     type: 'text',     label: 'Подпись к фото «было»', hint: 'Пусто — без подписи', scope: 'custom', maxLength: 18 },
        { id: 'storyPhoto2',     type: 'image',    label: 'Фото «стало»', hint: 'Лучше вертикальное', scope: 'custom' },
        { id: 'afterLabel',      type: 'text',     label: 'Подпись к фото «стало»', hint: 'Пусто — без подписи', scope: 'custom', maxLength: 18 },
        { id: 'storyText',       type: 'textarea', label: 'Ваша история (абзацы с новой строки)', scope: 'custom', maxLength: 320 },
        { id: 'milestonesTitle', type: 'text',     label: 'Заголовок достижений', hint: 'Пусто — без заголовка', scope: 'custom', maxLength: 28 },
        { id: 'milestones',      type: 'textarea', label: 'Достижения пары', hint: 'Каждая строка: год | событие. Например: 2019 | Познакомились', scope: 'custom', maxLength: 320 },
      ],
    },
    {
      title: 'Место проведения', icon: '📍',
      fields: [
        { id: 'venueTitle', type: 'text', label: 'Заголовок', scope: 'custom', maxLength: 30 },
        { id: 'venue', type: 'text', label: 'Место проведения', hint: 'Например: Усадьба Кусково', scope: 'data', maxLength: 50 },
        MAP_ADDRESS, MAP_LINK,
        { id: 'mapButton', type: 'text', label: 'Кнопка карты', hint: 'Видна, пока карта не построена', scope: 'custom', maxLength: 24 },
      ],
    },
    {
      title: 'Программа дня', icon: '⏱',
      fields: [
        { id: 'programTitle', type: 'text', label: 'Заголовок', scope: 'custom', maxLength: 30 },
        { id: 'schedule', type: 'schedule', label: 'Пункты программы', scope: 'data', iconSet: 'family', withDesc: true },
      ],
    },
    {
      title: 'Дресс-код', icon: '👗',
      fields: [
        { id: 'dressTitle',      type: 'text',      label: 'Заголовок', scope: 'custom', maxLength: 24 },
        { id: 'dressText',       type: 'textarea',  label: 'Описание дресс-кода', hint: 'Пусто — без текста', scope: 'custom', maxLength: 260 },
        { id: 'dressCodeColors', type: 'colorList', label: 'Для неё: цвета платьев', scope: 'data' },
        { id: 'menColors',       type: 'colorList', label: 'Для него: цвета костюмов', scope: 'custom' },
      ],
    },
    {
      title: 'Пожелания', icon: '💌',
      fields: [
        { id: 'wishTitle', type: 'text',     label: 'Заголовок', scope: 'custom', maxLength: 30 },
        { id: 'story',     type: 'textarea', label: 'Пожелания по подаркам (абзацы с новой строки)', scope: 'data', maxLength: 360 },
      ],
    },
    {
      title: 'Советы гостям', icon: '💡',
      fields: [
        { id: 'tipsTitle', type: 'text',     label: 'Заголовок', hint: 'Пусто — без заголовка', scope: 'custom', maxLength: 30 },
        { id: 'tips',      type: 'textarea', label: 'Подсказки', hint: 'Каждая строка — отдельная карточка, до шести', scope: 'custom', maxLength: 420 },
      ],
    },
    {
      title: 'Анкета гостя', icon: '📝',
      fields: [
        { id: 'surveyTitle', type: 'text',     label: 'Заголовок окна', scope: 'custom', maxLength: 32 },
        { id: 'surveyText',  type: 'textarea', label: 'Текст-приглашение к анкете', scope: 'custom', maxLength: 160 },
        { id: 'drinks',      type: 'drinks',   label: 'Список напитков', scope: 'custom' },
      ],
    },
    {
      title: 'Завершение', icon: '💍',
      fields: [
        { id: 'closingPhoto',   type: 'image', label: 'Фото', hint: 'Лучше вертикальное', scope: 'custom' },
        { id: 'closingTitle',   type: 'text',  label: 'Надпись над именами', hint: 'Пусто — без надписи', scope: 'custom', maxLength: 32 },
        { id: 'countdownTitle', type: 'text',  label: 'Заголовок таймера', scope: 'custom', maxLength: 30 },
        { id: 'loadingText',    type: 'text',  label: 'Подпись шкалы', hint: 'Шкала заполняется к свадьбе', scope: 'custom', maxLength: 26 },
      ],
    },
    MUSIC_SECTION,
  ],

  photobooth: [
    introSection('photobooth', [
        { id: 'stripPhoto1', type: 'image', label: 'Фото 1 на ленте', hint: 'Лучше горизонтальное', scope: 'custom' },
        { id: 'stripPhoto2', type: 'image', label: 'Фото 2 на ленте', hint: 'Лучше горизонтальное', scope: 'custom' },
        { id: 'introLabel',  type: 'text',  label: 'Надпись над заголовком', hint: 'Пусто — без надписи', scope: 'custom', maxLength: 30 },
        { id: 'introTitle',  type: 'text',  label: 'Заголовок', hint: 'Пусто — без заголовка', scope: 'custom', maxLength: 26 },
        { id: 'introHint',   type: 'text',  label: 'Подсказка над кнопкой', hint: 'Пусто — без подсказки', scope: 'custom', maxLength: 34 },
    ]),
    {
      title: 'Обложка', icon: '🖼',
      fields: [
        { id: 'coverPhoto', type: 'image',  label: 'Фото в сердце', hint: 'Лучше вертикальное или квадратное', scope: 'data' },
        { id: 'coverBw',    type: 'toggle', label: 'Чёрно-белое фото, как в макете', scope: 'custom' },
      ],
    },
    {
      title: 'Приветствие', icon: '✍️',
      fields: [
        { id: 'greetingTitle', type: 'text',     label: 'Обращение', hint: 'Например: Дорогие гости. По персональной ссылке здесь будет обращение к гостю', scope: 'custom', maxLength: 40 },
        { id: 'inviteText',    type: 'textarea', label: 'Текст приглашения (абзацы с новой строки)', scope: 'data', maxLength: 260 },
      ],
    },
    {
      title: 'Меню', icon: '🍽',
      fields: [
        { id: 'menuText', type: 'textarea', label: 'Текст о меню (абзацы с новой строки)', scope: 'custom', maxLength: 200 },
      ],
    },
    {
      title: 'Программа дня', icon: '⏱',
      fields: [
        { id: 'programTitle',    type: 'text', label: 'Заголовок', scope: 'custom', maxLength: 30 },
        { id: 'programSubtitle', type: 'text', label: 'Подзаголовок', hint: 'Пусто — без подзаголовка', scope: 'custom', maxLength: 40 },
        { id: 'schedule', type: 'schedule', label: 'Пункты программы', scope: 'data', iconSet: 'photobooth' },
      ],
    },
    {
      title: 'Дресс-код', icon: '👗',
      fields: [
        { id: 'dressText',       type: 'textarea',  label: 'Описание дресс-кода', hint: 'Пусто — без текста', scope: 'custom', maxLength: 140 },
        { id: 'dressCodeColors', type: 'colorList', label: 'Цвета', scope: 'data' },
        { id: 'dressCodePhoto',  type: 'image',     label: 'Фото образов', hint: 'Пусто — вешалки с одеждой из макета', scope: 'data' },
      ],
    },
    {
      title: 'Место проведения', icon: '📍',
      fields: [
        { id: 'venue', type: 'text', label: 'Место проведения', hint: 'Например: Лофт «Звёзды»', scope: 'data', maxLength: 50 },
        MAP_ADDRESS, MAP_LINK,
      ],
    },
    {
      title: 'Пожелания', icon: '💌',
      fields: [
        { id: 'wish1Title', type: 'text',     label: 'Пункт 1: заголовок', scope: 'custom', maxLength: 30 },
        { id: 'story',      type: 'textarea', label: 'Пункт 1: текст (о подарках)', scope: 'data', maxLength: 220 },
        { id: 'wish2Title', type: 'text',     label: 'Пункт 2: заголовок', hint: 'Пусто — без пункта', scope: 'custom', maxLength: 30 },
        { id: 'wish2Text',  type: 'textarea', label: 'Пункт 2: текст', scope: 'custom', maxLength: 220 },
        { id: 'wish3Title', type: 'text',     label: 'Пункт 3: заголовок', hint: 'Пусто — без пункта', scope: 'custom', maxLength: 30 },
        { id: 'wish3Text',  type: 'textarea', label: 'Пункт 3: текст (контакты)', scope: 'custom', maxLength: 220 },
      ],
    },
    {
      title: 'Анкета гостя', icon: '📝',
      fields: [
        { id: 'surveyText', type: 'textarea', label: 'Текст-приглашение к анкете', scope: 'custom' },
        { id: 'drinks',     type: 'drinks',   label: 'Список напитков',            scope: 'custom' },
      ],
    },
    {
      title: 'Завершение', icon: '💍',
      fields: [
        { id: 'closingTitle', type: 'text',  label: 'Финальный заголовок', scope: 'custom', maxLength: 40 },
        { id: 'closingPhoto', type: 'image', label: 'Картинка над именами', hint: 'Пусто — танцующие жених и невеста', scope: 'custom' },
      ],
    },
    MUSIC_SECTION,
  ],

  strawberry: [
    introSection('strawberry'),
    {
      title: 'Обложка', icon: '🖼',
      fields: [
        { id: 'coverPhoto', type: 'image', label: 'Фото в полароиде', hint: 'Лучше квадратное или горизонтальное', scope: 'data' },
      ],
    },
    {
      title: 'Приветствие', icon: '✍️',
      fields: [
        { id: 'greetingTitle', type: 'text',     label: 'Обращение', hint: 'По персональной ссылке здесь будет обращение к гостю', scope: 'custom', maxLength: 40 },
        { id: 'inviteText',    type: 'textarea', label: 'Текст приглашения (абзацы с новой строки)', scope: 'data', maxLength: 300 },
      ],
    },
    {
      title: 'Место проведения', icon: '📍',
      fields: [
        { id: 'venuePhoto', type: 'image', label: 'Фото рядом с адресом', hint: 'Фото места или ваше фото', scope: 'custom' },
        { id: 'venue', type: 'text', label: 'Место проведения', hint: 'Например: Дворец бракосочетания №1', scope: 'data', maxLength: 50 },
        MAP_ADDRESS, MAP_LINK,
      ],
    },
    {
      title: 'Детские фото', icon: '🧸',
      fields: [
        { id: 'kidPhotoBride',   type: 'image',    label: 'Фото невесты в детстве', scope: 'custom' },
        { id: 'kidCaptionBride', type: 'text',     label: 'Подпись под фото невесты', hint: 'Пусто — без подписи', scope: 'custom', maxLength: 70 },
        { id: 'kidPhotoGroom',   type: 'image',    label: 'Фото жениха в детстве', scope: 'custom' },
        { id: 'kidCaptionGroom', type: 'text',     label: 'Подпись под фото жениха', hint: 'Пусто — без подписи', scope: 'custom', maxLength: 70 },
        { id: 'storyTitle',      type: 'text',     label: 'Заголовок', hint: 'Пусто — без заголовка', scope: 'custom', maxLength: 40 },
        { id: 'loveStory',       type: 'textarea', label: 'Текст (абзацы с новой строки)', scope: 'custom', maxLength: 400 },
      ],
    },
    {
      title: 'Переписка', icon: '💬',
      fields: [
        { id: 'chatName',  type: 'text',  label: 'Имя в шапке чата', hint: 'Пусто — имя жениха', scope: 'custom', maxLength: 24 },
        { id: 'chat',      type: 'chat',  label: 'Сообщения', hint: 'Ваш настоящий диалог или история предложения. У гостя сообщения приходят по очереди', scope: 'custom' },
        { id: 'chatPhoto', type: 'image', label: 'Фото под стикерами', hint: 'Видно частично — лучше пейзаж или закат', scope: 'custom' },
      ],
    },
    {
      title: 'Программа дня', icon: '⏱',
      fields: [
        { id: 'programTitle', type: 'text', label: 'Заголовок', scope: 'custom', maxLength: 30 },
        { id: 'schedule', type: 'schedule', label: 'Пункты программы', scope: 'data', iconSet: 'strawberry' },
      ],
    },
    {
      title: 'Советы гостям', icon: '👑',
      fields: [
        { id: 'forecast1Title', type: 'text', label: 'Туфли: заголовок', scope: 'custom', maxLength: 26 },
        { id: 'forecast1Text',  type: 'text', label: 'Туфли: подпись', hint: 'Пусто — без подписи', scope: 'custom', maxLength: 40 },
        { id: 'forecast2Title', type: 'text', label: 'Бокал: заголовок', scope: 'custom', maxLength: 26 },
        { id: 'forecast2Text',  type: 'text', label: 'Бокал: подпись', scope: 'custom', maxLength: 40 },
        { id: 'forecast3Title', type: 'text', label: 'Букет: заголовок', scope: 'custom', maxLength: 26 },
        { id: 'forecast3Text',  type: 'text', label: 'Букет: подпись', scope: 'custom', maxLength: 40 },
        { id: 'forecast4Title', type: 'text', label: 'Диадема: заголовок', scope: 'custom', maxLength: 26 },
        { id: 'forecast4Text',  type: 'text', label: 'Диадема: подпись', scope: 'custom', maxLength: 40 },
      ],
    },
    {
      title: 'Дресс-код', icon: '👗',
      fields: [
        { id: 'dressCodeColors', type: 'colorList', label: 'Женщины: цвета платьев', scope: 'data' },
        { id: 'dressCodePhoto',  type: 'image',     label: 'Женщины: образ 1', hint: 'Фото-примеры открываются кнопкой «Смотреть образы»', scope: 'data' },
        { id: 'dressPhoto2',     type: 'image',     label: 'Женщины: образ 2', scope: 'custom' },
        { id: 'dressPhoto3',     type: 'image',     label: 'Женщины: образ 3', scope: 'custom' },
        { id: 'menColors',       type: 'colorList', label: 'Мужчины: цвета костюмов', scope: 'custom' },
        { id: 'dressMan1',       type: 'image',     label: 'Мужчины: образ 1', scope: 'custom' },
        { id: 'dressMan2',       type: 'image',     label: 'Мужчины: образ 2', scope: 'custom' },
        { id: 'dressMan3',       type: 'image',     label: 'Мужчины: образ 3', scope: 'custom' },
        { id: 'dressText',       type: 'textarea',  label: 'Текст под образами', hint: 'Пусто — без текста', scope: 'custom', maxLength: 160 },
      ],
    },
    {
      title: 'Меню', icon: '🍽',
      fields: [
        { id: 'menuText', type: 'textarea', label: 'Текст о меню (абзацы с новой строки)', scope: 'custom', maxLength: 220 },
      ],
    },
    {
      title: 'Пожелания', icon: '💌',
      fields: [
        { id: 'story', type: 'textarea', label: 'Пожелания по подаркам (абзацы с новой строки)', scope: 'data', maxLength: 220 },
      ],
    },
    {
      title: 'Анкета гостя', icon: '📝',
      fields: [
        { id: 'surveyText', type: 'textarea', label: 'Текст-приглашение к анкете', scope: 'custom' },
        { id: 'drinks',     type: 'drinks',   label: 'Список напитков',            scope: 'custom' },
      ],
    },
    {
      title: 'Завершение', icon: '💍',
      fields: [
        { id: 'closingSign', type: 'text', label: 'Подпись под «До встречи!»', hint: 'Пусто — ваши имена', scope: 'custom', maxLength: 60 },
      ],
    },
    MUSIC_SECTION,
  ],

  velvet: [
    introSection('velvet'),
    {
      title: 'Обложка', icon: '🖼',
      fields: [
        { id: 'heroTitle', type: 'text', label: 'Надпись над конвертом', hint: 'Например: Приглашение', scope: 'custom', maxLength: 24 },
        { id: 'heroSub',   type: 'text', label: 'Строка под надписью', hint: 'Пусто — без строки', scope: 'custom', maxLength: 30 },
      ],
    },
    {
      title: 'Приветствие', icon: '✍️',
      fields: [
        { id: 'greetingTitle', type: 'text',     label: 'Обращение', hint: 'По персональной ссылке здесь будет обращение к гостю', scope: 'custom', maxLength: 40 },
        { id: 'inviteText',    type: 'textarea', label: 'Текст приглашения (абзацы с новой строки)', scope: 'data', maxLength: 300 },
      ],
    },
    {
      title: 'Место проведения', icon: '📍',
      fields: [
        { id: 'venueTitle',  type: 'text', label: 'Заголовок карточки', hint: 'Пусто — без заголовка', scope: 'custom', maxLength: 30 },
        { id: 'venueLabel',  type: 'text', label: 'Подпись над названием', hint: 'Например: ресторан, усадьба. Пусто — без подписи', scope: 'custom', maxLength: 24 },
        { id: 'venue',       type: 'text', label: 'Название места', hint: 'Например: Кусково', scope: 'data', maxLength: 40 },
        MAP_ADDRESS, MAP_LINK,
        { id: 'gatherLabel', type: 'text', label: 'Подпись над временем', hint: 'Время берётся из настроек свадьбы. Пусто — без подписи', scope: 'custom', maxLength: 24 },
      ],
    },
    {
      title: 'Программа дня', icon: '⏱',
      fields: [
        { id: 'schedule', type: 'schedule', label: 'Пункты программы', scope: 'data', noIcon: true },
      ],
    },
    {
      title: 'Дресс-код', icon: '👗',
      fields: [
        { id: 'dressCodeColors', type: 'colorList', label: 'Цвета палитры', scope: 'data' },
        { id: 'dressText',       type: 'textarea',  label: 'Описание дресс-кода', scope: 'custom', maxLength: 160 },
      ],
    },
    {
      title: 'Пожелания', icon: '💌',
      fields: [
        { id: 'story', type: 'textarea', label: 'Пожелания по подаркам (абзацы с новой строки)', scope: 'data', maxLength: 400 },
      ],
    },
    {
      title: 'Анкета гостя', icon: '📝',
      fields: [
        { id: 'surveyText', type: 'textarea', label: 'Текст-приглашение к анкете', scope: 'custom' },
        { id: 'drinks',     type: 'drinks',   label: 'Список напитков',            scope: 'custom' },
      ],
    },
    {
      title: 'Завершение', icon: '💍',
      fields: [
        { id: 'closingTitle', type: 'text', label: 'Финальная надпись', scope: 'custom', maxLength: 70 },
        { id: 'closingSign',  type: 'text', label: 'Подпись', hint: 'Пусто — ваши имена', scope: 'custom', maxLength: 60 },
      ],
    },
    MUSIC_SECTION,
  ],

  angels: [
    introSection('angels'),
    {
      title: 'Обложка', icon: '🖼',
      fields: [
        { id: 'heroTitle', type: 'text', label: 'Надпись над именами', hint: 'Например: Приглашение. Пусто — без надписи', scope: 'custom', maxLength: 24 },
      ],
    },
    {
      title: 'Приветствие', icon: '✍️',
      fields: [
        { id: 'greetingTitle', type: 'text',     label: 'Обращение', hint: 'По персональной ссылке здесь будет обращение к гостю', scope: 'custom', maxLength: 40 },
        { id: 'inviteText',    type: 'textarea', label: 'Текст на свитке (абзацы с новой строки)', scope: 'data', maxLength: 420 },
      ],
    },
    {
      title: 'Фото в полароиде', icon: '📷',
      fields: [
        { id: 'polaroidPhoto', type: 'image', label: 'Фото в портике', scope: 'custom' },
      ],
    },
    {
      title: 'Место проведения', icon: '📍',
      fields: [
        { id: 'venue', type: 'text', label: 'Место проведения', hint: 'Например: Усадьба «Архангельское»', scope: 'data', maxLength: 50 },
        MAP_ADDRESS, MAP_LINK,
        { id: 'dateIntro', type: 'text', label: 'Надпись над датой', hint: 'Например: Наша свадьба состоится', scope: 'custom', maxLength: 40 },
      ],
    },
    {
      title: 'Программа дня', icon: '⏱',
      fields: [
        { id: 'schedule', type: 'schedule', label: 'Пункты программы', scope: 'data', iconSet: 'angels' },
      ],
    },
    {
      title: 'Пожелания', icon: '💌',
      fields: [
        { id: 'story', type: 'textarea', label: 'Текст пожеланий (абзацы с новой строки)', scope: 'data', maxLength: 400 },
      ],
    },
    {
      title: 'Анкета гостя', icon: '📝',
      fields: [
        { id: 'surveyText', type: 'textarea', label: 'Текст-приглашение к анкете', scope: 'custom' },
        { id: 'drinks',     type: 'drinks',   label: 'Список напитков',            scope: 'custom' },
      ],
    },
    {
      title: 'Дресс-код', icon: '👗',
      fields: [
        { id: 'dressCodeColors', type: 'colorList', label: 'Цвета палитры', scope: 'data' },
        { id: 'dressText',       type: 'textarea',  label: 'Описание дресс-кода', scope: 'custom', maxLength: 160 },
        { id: 'dressCodePhoto',  type: 'image',     label: 'Образ для дам 1',     scope: 'data' },
        { id: 'dressPhoto2',     type: 'image',     label: 'Образ для дам 2',     scope: 'custom' },
        { id: 'dressMan1',       type: 'image',     label: 'Образ для джентльменов 1', scope: 'custom' },
        { id: 'dressMan2',       type: 'image',     label: 'Образ для джентльменов 2', scope: 'custom' },
      ],
    },
    {
      title: 'Завершение', icon: '💍',
      fields: [
        { id: 'closingTitle', type: 'text', label: 'Финальный заголовок', scope: 'custom', maxLength: 40 },
        { id: 'closingSign',  type: 'text', label: 'Подпись', hint: 'Пусто — ваши имена', scope: 'custom', maxLength: 60 },
      ],
    },
    MUSIC_SECTION,
  ],

  forest: [
    introSection('forest'),
    {
      title: 'Приветствие', icon: '✍️',
      fields: [
        { id: 'greetingTitle', type: 'text',     label: 'Обращение', hint: 'По персональной ссылке здесь будет обращение к гостю', scope: 'custom', maxLength: 40 },
        { id: 'inviteText',    type: 'textarea', label: 'Текст приглашения (абзацы с новой строки)', scope: 'data', maxLength: 420 },
      ],
    },
    {
      title: 'Фото в рамке', icon: '🖼',
      fields: [
        { id: 'coverPhoto',  type: 'image', label: 'Фото 1', hint: 'Фото в овальной рамке листаются стрелками. Лучше вертикальные', scope: 'data' },
        { id: 'albumPhoto2', type: 'image', label: 'Фото 2', scope: 'custom' },
        { id: 'albumPhoto3', type: 'image', label: 'Фото 3', scope: 'custom' },
      ],
    },
    {
      title: 'Место проведения', icon: '📍',
      fields: [
        { id: 'venue', type: 'text', label: 'Место проведения', hint: 'Например: Усадьба Кусково', scope: 'data', maxLength: 50 },
        MAP_ADDRESS, MAP_LINK,
      ],
    },
    {
      title: 'Программа дня', icon: '⏱',
      fields: [
        { id: 'schedule', type: 'schedule', label: 'Пункты программы', scope: 'data', noIcon: true },
      ],
    },
    {
      title: 'Дресс-код', icon: '👗',
      fields: [
        { id: 'dressCodeColors', type: 'colorList', label: 'Цвета палитры (мазки кистью)', scope: 'data' },
        { id: 'dressText',       type: 'textarea',  label: 'Описание дресс-кода', scope: 'custom', maxLength: 160 },
        { id: 'dressCodePhoto',  type: 'image',     label: 'Образ для дам 1',     scope: 'data' },
        { id: 'dressPhoto2',     type: 'image',     label: 'Образ для дам 2',     scope: 'custom' },
        { id: 'dressMan1',       type: 'image',     label: 'Образ для джентльменов 1', scope: 'custom' },
        { id: 'dressMan2',       type: 'image',     label: 'Образ для джентльменов 2', scope: 'custom' },
      ],
    },
    {
      title: 'Пожелания', icon: '💌',
      fields: [
        { id: 'story', type: 'textarea', label: 'Текст пожеланий (абзацы с новой строки)', scope: 'data', maxLength: 400 },
      ],
    },
    {
      title: 'Анкета гостя', icon: '📝',
      fields: [
        { id: 'surveyText', type: 'textarea', label: 'Текст-приглашение к анкете', scope: 'custom' },
        { id: 'drinks',     type: 'drinks',   label: 'Список напитков',            scope: 'custom' },
      ],
    },
    {
      title: 'Завершение', icon: '💍',
      fields: [
        { id: 'finalPhoto1',  type: 'image', label: 'Фото пары слева', scope: 'custom' },
        { id: 'finalPhoto2',  type: 'image', label: 'Фото пары в центре', scope: 'custom' },
        { id: 'finalPhoto3',  type: 'image', label: 'Фото пары справа', scope: 'custom' },
        { id: 'closingTitle', type: 'text', label: 'Финальный заголовок', scope: 'custom', maxLength: 40 },
        { id: 'closingSign',  type: 'text', label: 'Подпись', hint: 'Пусто — «Ваши …» из ваших имён', scope: 'custom', maxLength: 60 },
      ],
    },
    MUSIC_SECTION,
  ],

  'garden-evening': [
    introSection('garden-evening'),
    {
      title: 'Обложка', icon: '🖼',
      fields: [
        { id: 'heroTitle', type: 'text', label: 'Надпись над именами', scope: 'custom', maxLength: 40 },
      ],
    },
    {
      title: 'Приветствие', icon: '✍️',
      fields: [
        { id: 'greetingTitle', type: 'text',     label: 'Обращение', hint: 'По персональной ссылке здесь будет обращение к гостю', scope: 'custom', maxLength: 40 },
        { id: 'inviteText',    type: 'textarea', label: 'Текст приглашения (абзацы с новой строки)', scope: 'data', maxLength: 420 },
      ],
    },
    {
      title: 'Место проведения', icon: '📍',
      fields: [
        { id: 'venue', type: 'text', label: 'Место проведения', hint: 'Например: Дворцовая усадьба', scope: 'data', maxLength: 50 },
        MAP_ADDRESS, MAP_LINK,
      ],
    },
    {
      title: 'Программа дня', icon: '⏱',
      fields: [
        { id: 'schedule', type: 'schedule', label: 'Пункты программы', scope: 'data', iconSet: 'garden-evening' },
      ],
    },
    {
      title: 'Дресс-код', icon: '👗',
      fields: [
        { id: 'dressCodeColors', type: 'colorList', label: 'Цвета палитры',       scope: 'data' },
        { id: 'dressText',       type: 'textarea',  label: 'Описание дресс-кода', scope: 'custom', maxLength: 160 },
        { id: 'dressCodePhoto',  type: 'image',     label: 'Образ для дам 1',     scope: 'data' },
        { id: 'dressPhoto2',     type: 'image',     label: 'Образ для дам 2',     scope: 'custom' },
        { id: 'dressMan1',       type: 'image',     label: 'Образ для джентльменов 1', scope: 'custom' },
        { id: 'dressMan2',       type: 'image',     label: 'Образ для джентльменов 2', scope: 'custom' },
      ],
    },
    {
      title: 'Пожелания и детали', icon: '💌',
      fields: [
        { id: 'story', type: 'textarea', label: 'Текст в свитке (абзацы с новой строки)', hint: 'Поместится в свиток', scope: 'data', maxLength: 380 },
      ],
    },
    {
      title: 'Анкета гостя', icon: '📝',
      fields: [
        { id: 'surveyText', type: 'textarea', label: 'Текст-приглашение к анкете', scope: 'custom' },
        { id: 'drinks',     type: 'drinks',   label: 'Список напитков',            scope: 'custom' },
      ],
    },
    {
      title: 'Завершение', icon: '💍',
      fields: [
        { id: 'closingTitle', type: 'text', label: 'Финальный заголовок', scope: 'custom', maxLength: 40 },
        { id: 'closingLove',  type: 'text', label: 'Надпись над подписью', scope: 'custom', maxLength: 30 },
        { id: 'closingSign',  type: 'text', label: 'Подпись', hint: 'Пусто — ваши имена', scope: 'custom', maxLength: 60 },
      ],
    },
    MUSIC_SECTION,
  ],

  ivory: [
    introSection('ivory'),
    {
      title: 'Обложка', icon: '🖼',
      fields: [
        { id: 'coverPhoto', type: 'image', label: 'Фото на обложке', hint: 'Лучше вертикальное — в дизайне оно чёрно-белое', scope: 'data' },
        { id: 'heroTitle',  type: 'text',  label: 'Надпись над фото', scope: 'custom', maxLength: 40 },
      ],
    },
    {
      title: 'Приветствие', icon: '✍️',
      fields: [
        { id: 'greetingTitle', type: 'text',     label: 'Обращение', hint: 'По персональной ссылке здесь будет обращение к гостю', scope: 'custom', maxLength: 40 },
        { id: 'inviteText',    type: 'textarea', label: 'Текст приглашения', scope: 'data', maxLength: 220 },
      ],
    },
    {
      title: 'Место проведения', icon: '📍',
      fields: [
        { id: 'venueLabel', type: 'text', label: 'Надпись над местом', hint: 'Например: Ждем вас в', scope: 'custom', maxLength: 30 },
        { id: 'venue',      type: 'text', label: 'Место проведения', hint: 'Например: Белая роща — кавычки добавятся сами', scope: 'data', maxLength: 50 },
        MAP_ADDRESS, MAP_LINK,
        { id: 'venuePhoto', type: 'image', label: 'Фото места', scope: 'custom' },
      ],
    },
    {
      title: 'Программа дня', icon: '⏱',
      fields: [
        { id: 'schedule', type: 'schedule', label: 'Пункты программы', scope: 'data', withDesc: true, noIcon: true },
      ],
    },
    {
      title: 'Дресс-код', icon: '👗',
      fields: [
        { id: 'dressText',       type: 'textarea',  label: 'Описание дресс-кода', scope: 'custom', maxLength: 160 },
        { id: 'dressCodeColors', type: 'colorList', label: 'Цвета палитры',       scope: 'data' },
        { id: 'dressCodePhoto',  type: 'image',     label: 'Образ для дам 1',     scope: 'data' },
        { id: 'dressPhoto2',     type: 'image',     label: 'Образ для дам 2',     scope: 'custom' },
        { id: 'dressMan1',       type: 'image',     label: 'Образ для джентльменов 1', scope: 'custom' },
        { id: 'dressMan2',       type: 'image',     label: 'Образ для джентльменов 2', scope: 'custom' },
      ],
    },
    {
      title: 'Пожелания и детали', icon: '💌',
      fields: [
        { id: 'story', type: 'textarea', label: 'Текст в рамке (абзацы с новой строки)', scope: 'data', maxLength: 400 },
      ],
    },
    {
      title: 'Анкета гостя', icon: '📝',
      fields: [
        { id: 'surveyText', type: 'textarea', label: 'Текст-приглашение к анкете', scope: 'custom' },
        { id: 'drinks',     type: 'drinks',   label: 'Список напитков',            scope: 'custom' },
      ],
    },
    {
      title: 'Завершение', icon: '💍',
      fields: [
        { id: 'finalPhoto',   type: 'image', label: 'Фото в финале',       scope: 'custom' },
        { id: 'closingTitle', type: 'text',  label: 'Финальный заголовок', scope: 'custom', maxLength: 40 },
        { id: 'closingSign',  type: 'text',  label: 'Подпись (Ваши …)', hint: 'Пусто — подпись из ваших имён', scope: 'custom', maxLength: 60 },
      ],
    },
    MUSIC_SECTION,
  ],

  calla: [
    introSection('calla'),
    {
      title: 'Приветствие', icon: '✍️',
      fields: [
        { id: 'inviteText',    type: 'textarea',  label: 'Текст приглашения',          scope: 'data' },
      ],
    },
    {
      title: 'Место проведения', icon: '📍',
      fields: [
        { id: 'venue', type: 'text', label: 'Место проведения', hint: 'Например: Дворцовая усадьба 12', scope: 'data' },
        MAP_ADDRESS, MAP_LINK,
      ],
    },
    {
      title: 'Программа дня', icon: '⏱',
      fields: [
        { id: 'schedule', type: 'schedule', label: 'Пункты программы', scope: 'data', iconSet: 'calla' },
      ],
    },
    {
      title: 'Дресс-код', icon: '👗',
      fields: [
        { id: 'dressCodeColors', type: 'colorList', label: 'Цвета палитры', scope: 'data' },
        { id: 'dressCodePhoto',  type: 'image',     label: 'Женский образ 1', scope: 'data' },
        { id: 'dressPhoto2',     type: 'image',     label: 'Женский образ 2', scope: 'custom' },
        { id: 'dressPhoto3',     type: 'image',     label: 'Женский образ 3', scope: 'custom' },
        { id: 'dressMan1',       type: 'image',     label: 'Мужской образ 1', scope: 'custom' },
        { id: 'dressMan2',       type: 'image',     label: 'Мужской образ 2', scope: 'custom' },
        { id: 'dressMan3',       type: 'image',     label: 'Мужской образ 3', scope: 'custom' },
      ],
    },
    {
      title: 'Пожелания и детали', icon: '💌',
      fields: [
        { id: 'story', type: 'textarea', label: 'Текст в рамке', hint: 'Поместится в рамку', scope: 'data', maxLength: 240 },
      ],
    },
    {
      title: 'Анкета гостя', icon: '📝',
      fields: [
        { id: 'surveyText', type: 'textarea', label: 'Текст-приглашение к анкете', scope: 'custom' },
        { id: 'drinks',     type: 'drinks',   label: 'Список напитков',            scope: 'custom' },
      ],
    },
    {
      title: 'Завершение', icon: '💍',
      fields: [
        { id: 'closingTitle', type: 'text',  label: 'Финальный заголовок', scope: 'custom' },
        { id: 'closingSign',  type: 'text',  label: 'Подпись (Ваши …)',     scope: 'custom' },
        { id: 'finalPhoto',   type: 'image', label: 'Фото в полароиде',     scope: 'custom' },
      ],
    },
    MUSIC_SECTION,
  ],

  sketch: [
    introSection('sketch'),
    {
      title: 'Фото на обложке', icon: '📸',
      fields: [
        { id: 'groomPhoto', type: 'image', label: 'Фото жениха',  scope: 'custom', removeBackground: true },
        { id: 'bridePhoto', type: 'image', label: 'Фото невесты', scope: 'custom', removeBackground: true },
        { id: 'groomCaption', type: 'text', label: 'Подпись под фото жениха',  scope: 'custom', maxLength: 24 },
        { id: 'brideCaption', type: 'text', label: 'Подпись под фото невесты', scope: 'custom', maxLength: 24 },
        { id: 'plaqueTheme', type: 'choice', label: 'Цвета плашек', hint: 'Цветные пятна за вырезанными фото и подписи', scope: 'custom', options: PLAQUE_THEMES },
      ],
    },
    {
      title: 'Приветствие', icon: '✍️',
      fields: [
        { id: 'inviteText',  type: 'textarea',  label: 'Текст приглашения',         scope: 'data' },
      ],
    },
    {
      title: 'Локация', icon: '📍',
      fields: [
        { id: 'venue', type: 'text', label: 'Место проведения', hint: 'Например: База отдыха «Барвиха»', scope: 'data', maxLength: 50 },
        MAP_ADDRESS, MAP_LINK,
        { id: 'locationText', type: 'textarea', label: 'Текст над местом', hint: 'Например: Праздник пройдёт здесь:', scope: 'custom', maxLength: 120 },
      ],
    },
    {
      title: 'Программа дня', icon: '⏱',
      fields: [
        { id: 'schedule', type: 'schedule', label: 'Пункты программы', scope: 'data', iconSet: 'sketch' },
      ],
    },
    {
      title: 'Дресс-код', icon: '👗',
      fields: [
        { id: 'dressText',       type: 'textarea',  label: 'Описание дресс-кода', scope: 'custom' },
        { id: 'dressCodeColors', type: 'colorList', label: 'Цвета палитры',       scope: 'data' },
        { id: 'dressCodePhoto',  type: 'image',     label: 'Женский образ 1',     scope: 'data' },
        { id: 'dressPhoto2',     type: 'image',     label: 'Женский образ 2',     scope: 'custom' },
        { id: 'dressMan1',       type: 'image',     label: 'Мужской образ 1',     scope: 'custom' },
        { id: 'dressMan2',       type: 'image',     label: 'Мужской образ 2',     scope: 'custom' },
      ],
    },
    {
      title: 'Анкета гостя', icon: '📝',
      fields: [
        { id: 'surveyText', type: 'textarea', label: 'Текст-приглашение к анкете', scope: 'custom' },
        { id: 'drinks',     type: 'drinks',   label: 'Список напитков',            scope: 'custom' },
      ],
    },
    {
      title: 'Пожелания', icon: '💌',
      fields: [
        { id: 'wishesText', type: 'textarea', label: 'Текст пожеланий', scope: 'custom' },
      ],
    },
    {
      title: 'Финальное фото', icon: '🖼',
      fields: [
        { id: 'finalPhoto', type: 'image', label: 'Фото в рамке (До новых встреч)', scope: 'custom' },
      ],
    },
    MUSIC_SECTION,
  ],

  floral: [
    introSection('floral'),
    {
      title: 'Обложка', icon: '🖼',
      fields: [
        { id: 'coverPhoto', type: 'image', label: 'Главное фото в арке', scope: 'data' },
      ],
    },
    {
      title: 'Приветствие', icon: '✍️',
      fields: [
        { id: 'inviteText', type: 'textarea', label: 'Текст приглашения',          scope: 'data' },
        { id: 'weAwait',    type: 'text',     label: 'Подпись над датой (Мы ждём вас)', scope: 'custom' },
      ],
    },
    {
      title: 'Локация', icon: '📍',
      fields: [
        { id: 'venue',        type: 'text',  label: 'Место проведения', hint: 'Например: Дворец бракосочетания 12/8', scope: 'data' },
        MAP_ADDRESS, MAP_LINK,
        { id: 'locationPhoto', type: 'image', label: 'Фото в рамке локации', scope: 'custom' },
      ],
    },
    {
      title: 'Программа дня', icon: '⏱',
      fields: [
        { id: 'schedule', type: 'schedule', label: 'Пункты программы', scope: 'data', iconSet: 'floral' },
      ],
    },
    {
      title: 'Дресс-код', icon: '👗',
      fields: [
        { id: 'dressCodeColors', type: 'colorList', label: 'Цвета палитры',   scope: 'data' },
        { id: 'dressCodePhoto',  type: 'image',     label: 'Женский образ 1', scope: 'data' },
        { id: 'dressPhoto2',     type: 'image',     label: 'Женский образ 2', scope: 'custom' },
        { id: 'dressMan1',       type: 'image',     label: 'Мужской образ 1', scope: 'custom' },
        { id: 'dressMan2',       type: 'image',     label: 'Мужской образ 2', scope: 'custom' },
      ],
    },
    {
      title: 'Пожелания и детали', icon: '💌',
      fields: [
        { id: 'story', type: 'textarea', label: 'Текст в рамке', hint: 'Поместится в рамку', scope: 'data', maxLength: 180 },
      ],
    },
    {
      title: 'Анкета гостя', icon: '📝',
      fields: [
        { id: 'surveyText', type: 'textarea', label: 'Текст-приглашение к анкете', scope: 'custom' },
        { id: 'drinks',     type: 'drinks',   label: 'Список напитков',            scope: 'custom' },
      ],
    },
    {
      title: 'Фото в рамке', icon: '📸',
      fields: [
        { id: 'polaroid1', type: 'image', label: 'Полароид 1', scope: 'custom' },
        { id: 'polaroid2', type: 'image', label: 'Полароид 2', scope: 'custom' },
      ],
    },
    {
      title: 'Завершение', icon: '💍',
      fields: [
        { id: 'closing', type: 'text', label: 'Финальная подпись', scope: 'custom' },
      ],
    },
    MUSIC_SECTION,
  ],

  'garden-arch': [
    introSection('garden-arch'),
    {
      title: 'Приветствие', icon: '✍️',
      fields: [
        { id: 'inviteText', type: 'textarea', label: 'Текст приглашения',          scope: 'data' },
      ],
    },
    {
      title: 'Фото в рамке (приветствие)', icon: '📸',
      fields: [
        { id: 'polaroid1', type: 'image', label: 'Полароид 1', scope: 'custom' },
        { id: 'polaroid2', type: 'image', label: 'Полароид 2', scope: 'custom' },
      ],
    },
    {
      title: 'Место проведения', icon: '📍',
      fields: [
        { id: 'venue', type: 'text', label: 'Место проведения', hint: 'Например: Хвойный 17', scope: 'data' },
        MAP_ADDRESS, MAP_LINK,
      ],
    },
    {
      title: 'Программа дня', icon: '⏱',
      fields: [
        { id: 'schedule', type: 'schedule', label: 'Пункты программы', scope: 'data', iconSet: 'garden-arch' },
      ],
    },
    {
      title: 'Дресс-код', icon: '👗',
      fields: [
        { id: 'dressCodeColors', type: 'colorList', label: 'Цвета палитры',   scope: 'data' },
        { id: 'dressCodePhoto',  type: 'image',     label: 'Женский образ 1', scope: 'data' },
        { id: 'dressPhoto2',     type: 'image',     label: 'Женский образ 2', scope: 'custom' },
        { id: 'dressMan1',       type: 'image',     label: 'Мужской образ 1', scope: 'custom' },
        { id: 'dressMan2',       type: 'image',     label: 'Мужской образ 2', scope: 'custom' },
      ],
    },
    {
      title: 'Анкета гостя', icon: '📝',
      fields: [
        { id: 'surveyText', type: 'textarea', label: 'Текст-приглашение к анкете', scope: 'custom' },
        { id: 'drinks',     type: 'drinks',   label: 'Список напитков',            scope: 'custom' },
      ],
    },
    {
      title: 'Пожелания и детали', icon: '💌',
      fields: [
        { id: 'story', type: 'textarea', label: 'Текст в цветочной рамке', hint: 'Поместится в рамку', scope: 'data', maxLength: 260 },
      ],
    },
    {
      title: 'Завершение', icon: '💍',
      fields: [
        { id: 'closing', type: 'text', label: 'Финальная подпись', scope: 'custom' },
      ],
    },
    MUSIC_SECTION,
  ],

  mediterranean: [
    introSection('mediterranean'),
    {
      title: 'Приветствие', icon: '✍️',
      fields: [
        { id: 'greetingSub',   type: 'text', label: 'Подзаголовок',                scope: 'custom' },
      ],
    },
    {
      title: 'Место проведения', icon: '📍',
      fields: [
        { id: 'venue',        type: 'text', label: 'Название места', hint: 'Например: СПА Отель',            scope: 'data' },
        { id: 'venueAddress', type: 'text', label: 'Адрес',          hint: 'Появится меткой на карте. Например: г. Сочи, ул. Приморская, 15', scope: 'data', maxLength: 90 },
        MAP_LINK,
      ],
    },
    {
      title: 'Программа дня', icon: '⏱',
      fields: [
        { id: 'schedule', type: 'schedule', label: 'Пункты (до 5)', scope: 'data', iconSet: 'mediterranean' },
      ],
    },
    {
      title: 'Дресс-код', icon: '👗',
      fields: [
        { id: 'dressCodePhoto', type: 'image', label: 'Женский образ 1', scope: 'data' },
        { id: 'dressPhoto2',    type: 'image', label: 'Женский образ 2', scope: 'custom' },
        { id: 'dressMan1',      type: 'image', label: 'Мужской образ 1', scope: 'custom' },
        { id: 'dressMan2',      type: 'image', label: 'Мужской образ 2', scope: 'custom' },
      ],
    },
    {
      title: 'Пожелания и детали', icon: '💌',
      fields: [
        { id: 'story', type: 'textarea', label: 'Текст (абзацы с новой строки)', scope: 'data' },
      ],
    },
    {
      title: 'Организатор', icon: '📞',
      fields: [
        { id: 'organizerText',  type: 'text', label: 'Подпись', scope: 'custom' },
        { id: 'organizerPhone', type: 'text', label: 'Телефон', scope: 'custom' },
      ],
    },
    {
      title: 'Анкета гостя', icon: '📝',
      fields: [
        { id: 'surveyText', type: 'textarea', label: 'Текст-приглашение к анкете', scope: 'custom' },
        { id: 'drinks',     type: 'drinks',   label: 'Список напитков',            scope: 'custom' },
      ],
    },
    {
      title: 'Фотоколлаж', icon: '📸',
      fields: [
        { id: 'photo1', type: 'image', label: 'Фото 1', scope: 'custom' },
        { id: 'photo2', type: 'image', label: 'Фото 2', scope: 'custom' },
        { id: 'photo3', type: 'image', label: 'Фото 3', scope: 'custom' },
        { id: 'photo4', type: 'image', label: 'Фото 4', scope: 'custom' },
      ],
    },
    {
      title: 'Завершение', icon: '💍',
      fields: [
        { id: 'closingTitle', type: 'text', label: 'Финальный заголовок', scope: 'custom' },
      ],
    },
    MUSIC_SECTION,
  ],

  vadimdarya: [
    introSection('vadimdarya'),
    {
      title: 'Обложка', icon: '🖼',
      fields: [
        { id: 'coverPhoto', type: 'image', label: 'Главное фото (hero)', scope: 'data' },
      ],
    },
    {
      title: 'Приветствие', icon: '✍️',
      fields: [
        { id: 'inviteText', type: 'textarea', label: 'Текст приглашения', scope: 'data' },
      ],
    },
    {
      title: 'Локация', icon: '📍',
      fields: [
        { id: 'venue',        type: 'text', label: 'Название места', hint: '«Артурс Спа Отель»', scope: 'data', maxLength: 50 },
        { id: 'venueAddress', type: 'text', label: 'Адрес',          hint: 'Появится меткой на карте', scope: 'data', maxLength: 90 },
        MAP_LINK,
      ],
    },
    {
      title: 'Программа дня', icon: '⏱',
      fields: [
        { id: 'schedule', type: 'schedule', label: 'Пункты программы', scope: 'data', withDesc: true },
      ],
    },
    {
      title: 'Дресс-код', icon: '👗',
      fields: [
        { id: 'dressCode',       type: 'text',      label: 'Подпись дресс-кода', scope: 'data' },
        { id: 'dressCodeColors', type: 'colorList', label: 'Цвета палитры (заменяют именованную)', scope: 'data' },
        { id: 'dressCodePhoto',  type: 'image',     label: 'Фото образа',        scope: 'data' },
      ],
    },
    {
      title: 'Пожелания и детали', icon: '💌',
      fields: [
        { id: 'story', type: 'textarea', label: 'Текст (абзацы с новой строки)', scope: 'data' },
      ],
    },
    MUSIC_SECTION,
  ],
};

/* Значения по умолчанию = текущее содержимое дизайна. Используются, чтобы
   при первом входе в редактор поля были заполнены реальным текстом/фото
   (визуально идентично оригиналу), и пользователю было что редактировать. */
export interface TemplateDefaults {
  inviteText?: string;
  venue?: string;
  venueAddress?: string;
  story?: string;
  schedule?: ScheduleItem[];
  dressCodeColors?: string[];
  dressCodePhoto?: string;
  drinks?: DrinkOption[];
  custom?: Record<string, any>;
}

/* Схема панели для шаблонов «Верстака» собирается студией из пометок на слоях.
   Общий раздел с музыкой добавляется здесь, чтобы он был у всех одинаковый. */
export const TEMPLATE_FIELDS: Record<string, TemplateSection[]> = Object.fromEntries(
  Object.entries({
    ...HANDMADE_TEMPLATE_FIELDS,
    ...Object.fromEntries(
      STUDIO_TEMPLATES.map((t) => [t.id, [...(t.fields ?? []), MUSIC_SECTION]]),
    ),
  }).map(([id, sections]) => [id, withSectionControls(id, withRsvpFields(sections))]),
);

/** Границы проверены в HTML каждого активного дизайна. Фото coverPhoto у
    «Леса» — отдельный альбом, а полароиды «Флорального» — часть финала. */
function withSectionControls(templateId: string, sections: TemplateSection[]): TemplateSection[] {
  if (!(templateId in HANDMADE_TEMPLATE_FIELDS)) return sections;
  const required = new Set(['cover', 'date', 'venue', 'closing']);
  const ids: Record<string, string> = {
    'Конверт': 'envelope', 'Обложка': 'cover', 'Фото на обложке': 'cover',
    'Приветствие': 'greeting', 'Фото в полароиде': 'photos',
    'Фото в рамке': templateId === 'floral' ? 'closing' : 'photos',
    'Фото в рамке (приветствие)': 'photos', 'Место проведения': 'venue', 'Локация': 'venue',
    'Программа дня': 'schedule', 'Расписание': 'schedule', 'Дресс-код': 'dresscode',
    'Пожелания': 'wishes', 'Пожелания и детали': 'wishes', 'Подсказки для гостей': 'wishes', 'Анкета гостя': 'rsvp',
    'Организатор': 'organizer', 'Завершение': 'closing', 'Финальное фото': 'closing',
    'Фотоколлаж': 'closing', 'Музыка': 'music',
    'Детали праздника': 'forecast', 'Наш вечер': 'menu', 'Меню': 'menu',
    'Фото места': 'hall', 'Жених и невеста': 'couple', 'Фото пары': 'photos', 'Витражные двери': 'envelope',
    'История пары': 'story', 'Детали': 'details',
    'Детские фото': 'story', 'Переписка': 'chat', 'Советы гостям': 'forecast',
    'Фотобудка': 'envelope', 'Заставка': 'envelope',
  };
  const result: TemplateSection[] = [];
  if (!sections.some(s => ids[s.title] === 'cover')) {
    result.push({ id: 'cover', required: true, title: 'Обложка', icon: '🖼', fields: [], previewFields: ['names', 'heroDate', 'groomName'] });
  }
  for (const section of sections) {
    const id = ids[section.title];
    const fields = section.fields.filter(f => f.id !== 'showMap' && f.id !== 'mapLink');
    // У программы с треком — выбор «ползунка» (значок, который едет по линии)
    const marker = id === 'schedule' ? trackMarkerField(templateId) : null;
    result.push({ ...section, id, required: required.has(id), fields: marker ? [...fields, marker] : fields });
    if (id === 'greeting') {
      result.push({ id: 'date', required: true, title: 'Дата', icon: '📅', fields: [], previewFields: ['calendar', 'heroDate', 'letterDate', 'dateLine', 'calMonth'] });
    }
    if (id === 'venue') {
      result.push({ id: 'map', title: 'Карта', icon: '🗺', fields: [MAP_LINK], previewFields: ['venueAddress'] });
    }
    if (id === 'schedule' && !['sketch', 'powder', 'velvet', 'lace-heart'].includes(templateId)) {
      result.push({ id: 'countdown', title: 'Таймер', icon: '⏳', fields: [], previewFields: ['countdownTitle'] });
    }
  }
  if (!result.some(s => s.id === 'closing')) {
    const at = result.findIndex(s => s.id === 'music');
    result.splice(at < 0 ? result.length : at, 0, { id: 'closing', required: true, title: 'Завершение', icon: '💍', fields: [], previewFields: ['closingTitle', 'footerNames'] });
  }
  return result;
}

const HANDMADE_TEMPLATE_DEFAULTS: Record<string, TemplateDefaults> = {
  'lace-heart': {
    inviteText: 'Мы приглашаем разделить с нами один из самых радостных дней - дня нашей свадьбы!\n\nБудем рады увидеть вас на нашем празднике, вы украсите его своим присутствием!',
    venue: '',
    venueAddress: 'Дворцовая усадьба, 19',
    schedule: [
      { time: '15:00', title: 'Сбор гостей', desc: 'Сбор гостей и фуршет, где вы можете отдохнуть и насладиться угощениями!', icon: '' },
      { time: '16:00', title: 'Банкет', desc: 'Время вкусной еды, приятных пожеланий, музыки и танцев', icon: '' },
      { time: '18:00', title: 'Торт', desc: 'Свадебный торт, плавное завершение вечера и начало новой истории', icon: '' },
    ],
    story: 'Пожалуйста оставьте своих деток в надежных руках на вечер торжества, так как наша программа не предполагает детской зоны и аниматоров\n\nМы будем очень рады, если вместо цветов Вы захватите бутылочку полусладкого красного вина, так как мы не успеем насладиться их красотой до нашего отъезда',
    dressCodeColors: ['#a90725', '#c5dbf0', '#630819', '#e0dcd2'],
    dressCodePhoto: '/invite/lace-heart/assets/look1.webp',
    drinks: [
      { value: 'sparkling', label: 'Шампанское' },
      { value: 'white', label: 'Белое вино' },
      { value: 'red', label: 'Красное вино' },
      { value: 'no_alcohol', label: 'Без алкоголя' },
    ],
    custom: {
      heroTitle: 'Приглашение на свадьбу',
      greetingTitle: 'Дорогие Семья Коростинских',
      venueTitle: 'Локация',
      venueSub: 'дня',
      venueText: 'Трогательная церемония и последующий уютный вечер будут проходить в',
      venuePhoto: '/invite/lace-heart/assets/hall.webp',
      mapButton: 'Отправить',
      programTitle: 'Свадебное',
      programSub: 'расписание',
      detailsTitle: 'Детали',
      dressTitle: 'Дресс код',
      dressText: 'Мы будем рады видеть вас в элегантных вечерних нарядах',
      menLabel: 'Мужчины',
      womenLabel: 'Женщины',
      dressPhoto2: '/invite/lace-heart/assets/look2.webp',
      dressPhoto3: '/invite/lace-heart/assets/look3.webp',
      dressMan1: '/invite/lace-heart/assets/look-m1.jpg',
      dressMan2: '/invite/lace-heart/assets/look-m2.jpg',
      dressMan3: '/invite/lace-heart/assets/look-m3.jpg',
      menuTitle: 'Меню',
      menuSub: 'на празднике',
      menuTopic: '',
      menuText: 'В анкете ниже можно выбрать горячее и указать, какие продукты вы не едите.',
      surveyTitle: 'Анкета',
      surveyText: 'Пожалуйста, подтвердите своё присутствие до {{rsvpDate}}.',
      surveyButton: 'Отправить',
      rsvpQuestions: ['menu', 'allergy'],
      closingTitle: 'До встречи',
      closingSign: 'на празднике',
      closingPhoto: '/invite/lace-heart/assets/placeholder.jpg?v=2',
    },
  },
  vitrage: {
    inviteText: 'Пусть за окном зима — этот день согреют любовь и ваши улыбки. Приходите на нашу свадьбу!',
    venue: 'Юсуповский дворец',
    venueAddress: 'Санкт-Петербург, наб. реки Мойки, 94',
    story:
      'Ваше присутствие — лучший подарок. Вместо букетов будем рады вкладу в наши семейные мечты.',
    schedule: [
      { time: '12:00', title: 'Фуршет', icon: '/invite/vitrage/assets/ic-plate.webp' },
      { time: '15:00', title: 'Банкет', icon: '/invite/vitrage/assets/ic-bottle.webp' },
      { time: '18:00', title: 'Торт', icon: '/invite/vitrage/assets/ic-cake.webp' },
    ],
    dressCodeColors: ['#ffffff', '#dbe8f6', '#b7cde6', '#8eaad0', '#556f95'],
    dressCodePhoto: '/invite/vitrage/assets/dress-w1.jpg',
    drinks: [
      { value: 'sparkling',  label: 'Шампанское' },
      { value: 'white',      label: 'Белое вино' },
      { value: 'red',        label: 'Красное вино' },
      { value: 'cognac',     label: 'Коньяк или виски' },
      { value: 'no_alcohol', label: 'Без алкоголя' },
    ],
    custom: {
      menuTitle: 'Наш вечер',
      heroTitle:     'Свадьба',
      heroText:      'Самый тёплый день этой зимы — вместе с вами',
      greetingTitle: 'Дорогие гости',
      venueTitle:    'Место встречи',
      hallTitle:     'Здесь будет праздник',
      hallPhoto:     '/invite/vitrage/assets/hall.jpg',
      menuText:      'За окном — зима. Внутри — тепло, угощения и любимые люди.',
      menu1Title: 'Тепло встреч', menu2Title: 'Зимняя сказка', menu3Title: 'Сладкий момент', menu4Title: 'За любовь!',
      groomPhoto:    '/invite/vitrage/assets/groom.jpg',
      groomTitle:    'Жених',
      groomText:     'Любит горы и хороший кофе. Рядом с ним спокойно и тепло.',
      bridePhoto:    '/invite/vitrage/assets/bride.jpg',
      brideTitle:    'Невеста',
      brideText:     'Влюблена в искусство, книги и зиму. Умеет превращать встречи в праздник.',
      dressStyle:    'Вечерний наряд',
      dressText:     'Выбирайте наряды в мягких голубых оттенках нашей палитры.',
      dressPhoto2:   '/invite/vitrage/assets/dress-w2.jpg',
      dressMan1:     '/invite/vitrage/assets/dress-m1.jpg',
      dressMan2:     '/invite/vitrage/assets/dress-m2.jpg',
      wishTitle:     'Пожелания',
      surveyText:    'Подтвердите участие и выберите напитки до {{rsvpDate}}.',
      closingTitle:  'Ждём встречи!',
    },
  },

  tenderness: {
    inviteText: 'Мы женимся! Приглашаем вас на день, полный нежности, улыбок и тёплых встреч.',
    venue: 'Дворец бракосочетания №1',
    venueAddress: 'Санкт-Петербург, Английская наб., 28',
    story:
      'Будем рады подарку в конверте — на мечты нашей семьи. Просим обойтись без букетов.',
    schedule: [
      { time: '12:00', title: 'Церемония', icon: '/invite/tenderness/assets/ic-ringbox.webp' },
      { time: '14:00', title: 'Фуршет', icon: '/invite/tenderness/assets/ic-champagne.webp' },
      { time: '15:00', title: 'Фотосессия', icon: '/invite/tenderness/assets/ic-bouquet-s.webp' },
      { time: '17:00', title: 'Банкет', icon: '/invite/tenderness/assets/ic-bottle.webp' },
      { time: '23:00', title: 'Завершение вечера', icon: '/invite/tenderness/assets/ic-car.webp' },
    ],
    dressCodeColors: ['#fcfcf8', '#fff8f3', '#e4c49c', '#ffe9e9', '#ffe4c7', '#b0887c'],
    dressCodePhoto: '/invite/tenderness/assets/dress-w1.jpg',
    drinks: [
      { value: 'red',        label: 'Красное вино' },
      { value: 'white',      label: 'Белое вино' },
      { value: 'sparkling',  label: 'Шампанское' },
      { value: 'cognac',     label: 'Виски или коньяк' },
      { value: 'vodka',      label: 'Водка' },
      { value: 'no_alcohol', label: 'Не буду пить алкоголь' },
    ],
    custom: {
      envelopeHint:   'Нажмите, чтобы открыть',
      heroTitle:      'Приглашение на свадьбу',
      greetingTitle:  'Дорогие гости',
      forecastQuote:  'Маленькие детали большого счастья',
      forecast1Title: 'С собой — улыбку',   forecast1Text: 'Остальное оставьте в сумочке',
      forecast2Title: 'Чашка тепла',     forecast2Text: 'За разговоры с теми, кто дорог',
      forecast3Title: 'Драгоценные моменты', forecast3Text: 'Главное сокровище — вы рядом',
      forecast4Title: 'Аромат счастья',       forecast4Text: 'Этот день останется с нами',
      menuText:
        'Сообщите об аллергиях и пожеланиях к еде в анкете — учтём их в меню.',
      menColors:      ['#957a5d', '#d2aa97', '#dbd3cc', '#f2e8d9', '#e3ccba', '#daaa7b'],
      dressMan1:      '/invite/tenderness/assets/dress-m1.jpg',
      dressMan2:      '/invite/tenderness/assets/dress-m2.jpg',
      dressPhoto2:    '/invite/tenderness/assets/dress-w2.jpg',
      dressText:      'Выбирайте оттенки нашей палитры. Просим избегать чисто белого и чёрного.',
      surveyText:     'Подтвердите участие и выберите напитки до {{rsvpDate}}.',
      rsvpChildren:   true,
      rsvpQuestions:  ['menu'],
      closingTitle:   'С любовью, ваши',
      closingSign:    '', // Пустое поле — имена пары.
    },
  },

  powder: {
    inviteText: 'Мы женимся! Приглашаем вас на день, полный нежности, улыбок и тёплых встреч.',
    venue: 'Дворец бракосочетания №1',
    venueAddress: 'Санкт-Петербург, Английская наб., 28',
    story:
      'Ваше присутствие в день нашей свадьбы — самый значимый подарок для нас!\n' +
      'Мы понимаем, что дарить цветы на свадьбу — это традиция, но мы не сможем насладиться их красотой в полной мере… ' +
      'Будем рады любой другой альтернативе (вино или в денежном эквиваленте).',
    schedule: [
      { time: '12:00', title: 'Регистрация брака', icon: '/invite/powder/assets/ic-rings.webp' },
      { time: '14:00', title: 'Фуршет и поздравления', icon: '/invite/powder/assets/ic-champagne.webp' },
      { time: '15:00', title: 'Прогулка и фотосессия', icon: '/invite/powder/assets/ic-camera.webp' },
      { time: '18:00', title: 'Свадебный ужин', icon: '/invite/powder/assets/ic-cloche.webp' },
      { time: '22:00', title: 'Букет невесты и финал вечера', icon: '/invite/powder/assets/ic-bouquet.webp' },
    ],
    dressCodeColors: ['#fddfe5', '#ffeef1', '#fff1e3', '#faf2d7', '#feecdd', '#d0eef4'],
    dressCodePhoto: '/invite/powder/assets/look-1.jpg',
    drinks: [
      { value: 'sparkling',  label: 'Шампанское' },
      { value: 'white',      label: 'Белое вино' },
      { value: 'red',        label: 'Красное вино' },
      { value: 'cognac',     label: 'Коньяк или виски' },
      { value: 'no_alcohol', label: 'Без алкоголя' },
    ],
    custom: {
      heroTitle:      'Приглашение на свадьбу',
      saveDate:       'Save the date',
      heroText:       'С радостью в сердце приглашаем вас разделить с нами день любви и нежности',
      greetingTitle:  'Дорогие гости',
      heartTitle:     'Там, где посеяна любовь, растёт радость',
      storyTitle:     'Две стихии. Одна история.',
      loveStory:
        'Они были такими разными, что, казалось, их миры никогда не должны были пересечься.\n' +
        'Но пламя оказалось достаточно тёплым, чтобы растопить лёд, а лёд — достаточно сильным, чтобы стать для него опорой.\n' +
        'С тех пор две стихии существуют рядом, превращая свою любовь в одну общую историю',
      forecastQuote:  'Маленькие детали большого счастья',
      forecast1Title: 'Аромат счастья',      forecast1Text: 'Этот день останется с нами',
      forecast2Title: 'Драгоценные моменты', forecast2Text: 'Главное сокровище — вы рядом',
      forecast3Title: 'Жемчужины дня',       forecast3Text: 'Улыбки, объятия и тёплые слова',
      forecast4Title: 'Яркие кадры',         forecast4Text: 'Сохраним этот день на память',
      menuText:
        'Меню разнообразно, поэтому сообщите нам заранее, если у вас есть какие-либо предпочтения или диетические ограничения. ' +
        'После подтверждения вы сможете пройти опрос о своих вкусовых предпочтениях и напитках.',
      dressText:      'Будем рады, если в своих образах вы поддержите нежную палитру нашего праздника',
      dressPhoto2:    '/invite/powder/assets/look-2.jpg',
      dressPhoto3:    '/invite/powder/assets/look-5.jpg',
      dressPhoto4:    '/invite/powder/assets/look-6.jpg',
      menColors:      ['#efe4d6', '#d8c7b3', '#b9a48e', '#c8ccd2', '#a9b8c9', '#e3c4bf'],
      dressMan1:      '/invite/powder/assets/look-7.jpg',
      dressMan2:      '/invite/powder/assets/look-8.jpg',
      dressMan3:      '/invite/powder/assets/look-3.jpg',
      dressMan4:      '/invite/powder/assets/look-9.jpg',
      dressNote:      'Просьба избегать чёрных и белых цветов',
      detailsText:
        'Будем благодарны, если вы воздержитесь от криков «Горько» на празднике, ведь поцелуй — это знак выражения чувств, он не может быть по заказу.',
      surveyText:     'Пожалуйста, подтвердите своё присутствие и выберите напитки до {{rsvpDate}}.',
      rsvpChildren:   true,
      rsvpQuestions:  ['menu'],
      closingTitle:   'С любовью, ваши',
      closingSign:    '', // Пустое поле — имена пары.
    },
  },

  turquoise: {
    inviteText: 'Мы женимся! Приглашаем вас на день, полный нежности, улыбок и тёплых встреч.',
    venue: 'Дворец бракосочетания №1',
    venueAddress: 'Санкт-Петербург, Английская наб., 28',
    story: 'Будем рады подарку в конверте — на мечты нашей семьи. Просим обойтись без букетов.',
    schedule: [
      { time: '15:00', title: 'Сбор гостей', icon: '/invite/turquoise/assets/ic-glasses.webp' },
      { time: '15:30', title: 'Церемония', icon: '/invite/turquoise/assets/ic-rings.webp' },
      { time: '17:00', title: 'Банкет и торт', icon: '/invite/turquoise/assets/ic-cake.webp' },
      { time: '20:00', title: 'Танцы', icon: '/invite/turquoise/assets/ic-disco.webp' },
    ],
    dressCodeColors: ['#1f65ff', '#3ebadf', '#14eaea', '#c98f33'],
    dressCodePhoto: '/invite/turquoise/assets/look-w1.jpg',
    drinks: [
      { value: 'sparkling',  label: 'Шампанское' },
      { value: 'white',      label: 'Белое вино' },
      { value: 'red',        label: 'Красное вино' },
      { value: 'cognac',     label: 'Коньяк или виски' },
      { value: 'no_alcohol', label: 'Без алкоголя' },
    ],
    custom: {
      heroTitle:     'приглашение на свадьбу',
      heroText:      'Любовь — это когда лучший друг становится семьёй',
      greetingTitle: 'Дорогие гости!',
      heartTitle:    'Там, где посеяна любовь, растёт радость!',
      coupleTitle:   'Две половинки одной истории',
      groomPhoto:    '/invite/turquoise/assets/groom.jpg',
      groomLabel:    'Муж',
      bridePhoto:    '/invite/turquoise/assets/bride.jpg',
      brideLabel:    'Жена',
      coupleText:    'Мы такие разные — и такие похожие. Вместе нам всегда хорошо, и мы хотим разделить этот день с вами.',
      menuTitle:     'Меню',
      menuText:      'Сообщите в анкете о своих предпочтениях в еде и аллергиях — мы всё учтём.',
      detailsTitle:  'Примечания',
      detailsText:   'Будем благодарны, если вы воздержитесь от криков «Горько» на празднике, ведь поцелуй — это знак выражения чувств, он не может быть по заказу.',
      programTitle:  'Программа дня',
      dressTitle:    'Дресс-код',
      dressText:     'Будем рады, если вы поддержите цвета нашего праздника',
      dressPhoto2:   '/invite/turquoise/assets/look-w2.jpg',
      dressPhoto3:   '/invite/turquoise/assets/look-w3.jpg',
      dressPhoto4:   '/invite/turquoise/assets/look-w4.jpg',
      menColors:     ['#0f2a55', '#2f6db5', '#9fb4c7', '#c9b79c'],
      dressMan1:     '/invite/turquoise/assets/look-m1.jpg',
      dressMan2:     '/invite/turquoise/assets/look-m2.jpg',
      dressMan3:     '/invite/turquoise/assets/look-m3.jpg',
      dressMan4:     '/invite/turquoise/assets/look-m4.jpg',
      venueTitle:    'Место проведения',
      wishTitle:     'Пожелания и детали',
      surveyTitle:   'Анкета',
      surveyText:    'Пожалуйста, подтвердите своё присутствие до {{rsvpDate}}.',
      rsvpChildren:  true,
      rsvpQuestions: ['menu', 'allergy'],
      closingTitle:  'Ваши,',
      countdownTitle: 'До свадьбы осталось',
    },
  },

  game: {
    inviteText: 'Мы рады сообщить вам, что состоится самое главное торжество в нашей жизни — день нашей свадьбы! Приглашаем вас разделить с нами радость этого незабываемого дня',
    venue: 'Дворец бракосочетания №1',
    venueAddress: 'Санкт-Петербург, Английская наб., 28',
    story: 'Лучший подарок — видеть вас рядом в наш главный день.\nБукеты — это мило, но мы боимся, что не успеем уделить им должного внимания. Зато бутылочка любимого вина или вклад в наши будущие путешествия и мечты попадут точно в цель.',
    schedule: [
      { time: '12:00', title: 'Торжественная регистрация', icon: '/invite/game/assets/ic-rings.webp' },
      { time: '14:00', title: 'Фуршет', icon: '/invite/game/assets/ic-cake.webp' },
      { time: '15:00', title: 'Фотосессия', icon: '/invite/game/assets/ic-camera.webp' },
      { time: '18:00', title: 'Праздничный банкет', icon: '/invite/game/assets/ic-glasses.webp' },
      { time: '23:00', title: 'Окончание праздничного дня', icon: '/invite/game/assets/ic-bouquet.webp' },
    ],
    dressCodeColors: ['#ffffff', '#6a89ff', '#ffd9f1', '#fff6bc'],
    dressCodePhoto: '/invite/game/assets/look-w1.jpg',
    drinks: [
      { value: 'sparkling',  label: 'Шампанское' },
      { value: 'white',      label: 'Белое вино' },
      { value: 'red',        label: 'Красное вино' },
      { value: 'cognac',     label: 'Коньяк или виски' },
      { value: 'no_alcohol', label: 'Без алкоголя' },
    ],
    custom: {
      heroTitle:      'Приглашаем на свадьбу',
      status1:        '🥰 В предвкушении',
      status2:        '✨ Счастливы',
      status3:        'Молодожёны 🤵',
      status4:        'Влюблены 💞',
      greetingTitle:  'Дорогие гости!',
      venueTitle:     'Место',
      storyTitle:     'История любви',
      storyPhoto:     '/invite/game/assets/story.jpg',
      pill1:          'Дружба…',
      pill2:          'Юмор…',
      pill3:          'Романтика…',
      storyQuote:     'Наша любовь — вне времени',
      meetTitle:      'Знакомство',
      meetText:       'Наша история началась со встречи, которая навсегда изменила привычный ход жизни. С каждым днём мы становились ближе, собирая вместе маленькие моменты и мечты.',
      collageTitle:   'Наша история любви',
      collage1:       '/invite/game/assets/c1.jpg',
      collage2:       '/invite/game/assets/c2.jpg',
      collage3:       '/invite/game/assets/c3.jpg',
      collage4:       '/invite/game/assets/c4.jpg',
      collage5:       '/invite/game/assets/c5.jpg',
      collage6:       '/invite/game/assets/c6.jpg',
      collage7:       '/invite/game/assets/c7.jpg',
      coupleTitle:    'Главные герои',
      bridePhoto:     '/invite/game/assets/bride.jpg',
      brideHead:      'Счастье +100',
      brideTraits:    'Романтик, Творческая, Весёлая',
      brideStatus:    'Невеста',
      brideStatLabel: 'Обаяние',
      brideStatValue: '10/10',
      brideGoal:      'Самая красивая свадьба',
      ticker:         'Родственные души',
      groomPhoto:     '/invite/game/assets/groom.jpg',
      groomHead:      'Счастье +100',
      groomTraits:    'Надёжный, Заботливый, Душа компании',
      groomStatus:    'Жених',
      groomStatLabel: 'Романтика',
      groomStatValue: '10/10',
      groomGoal:      'Сделать её счастливой',
      menuTitle:      'Меню',
      menuText:       'Меню у нас — на любой вкус! Если есть любимые блюда или что-то нельзя — дайте знать заранее. После подтверждения всё будет по красоте: пройдёте короткий опросик и выберете, что поесть и что попить.',
      moodHead:       'Радость +10',
      detailsTitle:   'Свадьба друзей',
      moodNote:       '(от приглашения на праздник)',
      detailsText:    'Вкусная еда, любимая музыка и танцы до утра заметно поднимают настроение всем гостям. Не забудьте удобную обувь!',
      moodTime:       'Весь вечер',
      wishTitle:      'Подсказки для гостей',
      tips:
        'Удобная обувь даёт +10 к танцам — танцевать будем до последней песни\n' +
        'Самое трогательное случится в первые минуты — приходите чуть заранее\n' +
        'Отмечайте нас на фото — соберём все кадры в семейный альбом',
      programTitle:   'Свадебное расписание',
      funTitle:       'Максимум эмоций!',
      funText:        '«Горько!» — кричать обязательно! Чем громче, тем веселее. Мы за поцелуи, смех и настоящий праздник! Так что не молчите — поддержите атмосферу!',
      priceList:      'Крикнуть «Горько!» | 10 000 руб\nСворовать жениха | 12 000 руб\nРазбить бокал | 12 000 руб',
      photoTitle:     'Фото',
      photoText:      'Публикуйте фото дня нашей свадьбы в соцсетях с хештегом',
      dressTitle:     'Дресс-код',
      dressText:      'Наш дресс-код — курортная элегантность с лёгким оттенком тропического лета. Выбирайте летящие платья, костюмы светлых или глубоких оттенков, открытые рубашки и стильные детали, которые красиво смотрятся на закате.',
      dressPhoto2:    '/invite/game/assets/look-w2.jpg',
      dressPhoto3:    '/invite/game/assets/look-w3.jpg',
      menColors:      ['#efe2cc', '#9cc3f5', '#ffffff', '#2d3e6b'],
      dressMan1:      '/invite/game/assets/look-m1.jpg',
      dressMan2:      '/invite/game/assets/look-m2.jpg',
      dressMan3:      '/invite/game/assets/look-m3.jpg',
      surveyTitle:    'Анкета',
      surveyText:     'Пожалуйста, подтвердите своё присутствие',
      closingTitle:   'Ваши,',
      countdownTitle: 'До свадьбы осталось',
    },
  },

  family: {
    inviteText: 'Мы прокачали наши отношения до максимального уровня — и теперь женимся! Будем счастливы, если в этот день вы будете рядом и разделите с нами радость, смех и танцы.',
    venue: 'Усадьба Кусково',
    venueAddress: 'Москва, ул. Юности, 2',
    story:
      'Лучший подарок для нас — ваше присутствие и хорошее настроение.\n' +
      'Если захотите порадовать нас чем-то ещё, будем рады вкладу в копилку молодой семьи. Вместо цветов — бутылочка любимого вина: так праздник продлится дольше.',
    schedule: [
      { time: '15:00', title: 'Сбор гостей', icon: '/invite/family/assets/ic-glasses.svg' },
      { time: '15:30', title: 'Торжественная регистрация', icon: '/invite/family/assets/ic-rings.svg' },
      { time: '16:30', title: 'Фотосессия', icon: '/invite/family/assets/ic-camera.svg' },
      { time: '17:30', title: 'Праздничный ужин', icon: '/invite/family/assets/ic-dinner.svg' },
      { time: '21:00', title: 'Свадебный торт', icon: '/invite/family/assets/ic-cake.svg' },
      { time: '23:00', title: 'Финал вечера', icon: '/invite/family/assets/ic-sparkle.svg' },
    ],
    dressCodeColors: ['#a9c9ee', '#a6dcc6', '#f4e6b8', '#cbbfe6', '#f3c6cf'],
    drinks: [
      { value: 'sparkling',  label: 'Шампанское' },
      { value: 'white',      label: 'Белое вино' },
      { value: 'red',        label: 'Красное вино' },
      { value: 'cognac',     label: 'Коньяк или виски' },
      { value: 'no_alcohol', label: 'Без алкоголя' },
    ],
    custom: {
      heroTitle:       'Приглашение на свадьбу',
      greetPhoto:      '/invite/family/assets/avatar.webp',
      greetMeta:       'Новое приглашение',
      greetingTitle:   'Дорогие гости!',
      acceptButton:    'Принять приглашение',
      calendarTitle:   'Сохраните дату',
      coupleTitle:     'Главные герои',
      bridePhoto:      '/invite/family/assets/bride.webp',
      brideStatus:     'Невеста',
      brideTraits:     'Романтик, Творческая, Весёлая',
      brideGoal:       'Самая красивая свадьба',
      brideSkill:      'Обаяние',
      relationLabel:   'Родственные души',
      groomPhoto:      '/invite/family/assets/groom.webp',
      groomStatus:     'Жених',
      groomTraits:     'Надёжный, Заботливый, Душа компании',
      groomGoal:       'Сделать её счастливой',
      groomSkill:      'Романтика',
      storyTitle:      'Наша история',
      storyPhoto1:     '/invite/family/assets/before.webp',
      beforeLabel:     'Влюблённые',
      storyPhoto2:     '/invite/family/assets/after.webp',
      afterLabel:      'Молодожёны',
      storyText:       'Всё началось с одной случайной встречи и разговора до самого утра. С тех пор мы проходим каждый уровень вместе — а самый главный этап ещё впереди.',
      milestonesTitle: 'Достижения пары',
      milestones:
        '2019 | Познакомились на дне рождения друзей\n' +
        '2021 | Первое путешествие вдвоём\n' +
        '2024 | Завели общий дом и кота\n' +
        '2026 | Предложение под звёздами',
      venueTitle:      'Место встречи',
      mapButton:       'Открыть карту',
      programTitle:    'Программа дня',
      dressTitle:      'Дресс-код',
      dressText:       'Будем рады, если вы поддержите палитру праздника: небесно-голубой, мятный, сливочный и другие нежные пастельные оттенки.',
      menColors:       ['#e8dcc6', '#9fb9d6', '#5d7d9b', '#2d3e57'],
      wishTitle:       'Наши желания',
      tipsTitle:       'Подсказки для гостей',
      tips:
        'Удобная обувь даёт +10 к танцам — танцевать будем до последней песни\n' +
        'Самое трогательное случится в первые минуты — приходите чуть заранее\n' +
        'Отмечайте нас на фото — соберём все кадры в семейный альбом',
      surveyTitle:     'Ответ на приглашение',
      surveyText:      'Пожалуйста, подтвердите своё присутствие до {{rsvpDate}}.',
      closingPhoto:    '/invite/family/assets/closing.webp',
      closingTitle:    'До встречи на свадьбе!',
      countdownTitle:  'До свадьбы осталось',
      loadingText:     'Загрузка праздника',
    },
  },

  photobooth: {
    inviteText:
      'Мы хотим провести этот день с теми, кто делает нашу жизнь ярче.\n' +
      'Будут объятия, счастливые слёзы и танцы до самых звёзд. Ждём вас на нашей свадьбе!',
    venue: 'Лофт «Звёзды»',
    venueAddress: 'Москва, ул. Крымский Вал, 9',
    story: 'Ваше присутствие — уже подарок. Если захотите порадовать нас ещё, будем благодарны за вклад в наше свадебное путешествие.',
    schedule: [
      { time: '16:00', title: 'Собираемся', icon: '/invite/photobooth/assets/ic-clapper.webp' },
      { time: '17:00', title: 'Говорим «Да»', icon: '/invite/photobooth/assets/ic-rings.webp' },
      { time: '18:00', title: 'Поднимаем бокалы', icon: '/invite/photobooth/assets/ic-glasses.webp' },
      { time: '20:00', title: 'Зажигаем танцпол', icon: '/invite/photobooth/assets/ic-mic.webp' },
    ],
    dressCodeColors: ['#000000', '#ffffff', '#766a66'],
    dressCodePhoto: '/invite/photobooth/assets/clothes.webp',
    drinks: [
      { value: 'sparkling',  label: 'Шампанское' },
      { value: 'white',      label: 'Белое вино' },
      { value: 'red',        label: 'Красное вино' },
      { value: 'cognac',     label: 'Коньяк или виски' },
      { value: 'no_alcohol', label: 'Без алкоголя' },
    ],
    custom: {
      introLabel:      'Фотобудка любви',
      introTitle:      'Сейчас вы всё узнаете',
      introHint:       'Нажмите, чтобы сделать фото',
      stripPhoto1:     '/invite/photobooth/assets/strip-1.jpg',
      stripPhoto2:     '/invite/photobooth/assets/strip-2.jpg',
      coverBw:         true,
      greetingTitle:   'Дорогие гости',
      menuTitle:       'Меню',
      menuText:        'Меню разнообразно, поэтому сообщите нам заранее, если у вас есть какие-либо предпочтения или диетические ограничения.',
      programTitle:    'Планы на этот вечер',
      programSubtitle: 'Один день, тысяча воспоминаний',
      dressTitle:      'Блистать разрешается',
      dressText:       'Чёрный, белый, серебро. Выбирайте то, в чём хочется танцевать.',
      venueTitle:      'Локация',
      wishTitle:       'Пара пожеланий',
      wish1Title:      'О подарках',
      wish2Title:      'О цветах',
      wish2Text:       'Вместо букета принесите хорошее настроение и любимую песню для нашего танцпола.',
      wish3Title:      'Есть вопросы',
      wish3Text:       'Напишите нам — поможем со всеми деталями.\nВера · +7 (999) 123-45-67',
      surveyTitle:     'Вы с нами?',
      surveyText:      'Без вас эта вечеринка не будет полной. Ответьте, пожалуйста, до {{rsvpDate}}.',
      rsvpChildren:    true,
      rsvpQuestions:   ['menu', 'allergy'],
      closingTitle:    'До встречи на\u00a0танцполе!', // неразрывный пробел: «на танцполе!» — одной строкой, как в макете
      closingPhoto:    '/invite/photobooth/assets/dance.svg',
      countdownTitle:  'До нашей встречи',
    },
  },

  strawberry: {
    inviteText:
      'Мы рады сообщить Вам, что состоится самое главное торжество в нашей жизни — день нашей свадьбы!\n' +
      'Приглашаем Вас разделить с нами радость этого незабываемого дня.',
    venue: 'Дворец бракосочетания №1',
    venueAddress: 'Санкт-Петербург, Английская наб., 28',
    story: 'Будем рады подарку в конверте — на мечты нашей семьи. Просим обойтись без букетов.',
    schedule: [
      { time: '12:00', title: 'Регистрация брака', icon: '/invite/strawberry/assets/ic-rings.webp' },
      { time: '13:30', title: 'Фотосессия', icon: '/invite/strawberry/assets/ic-camera.webp' },
      { time: '15:00', title: 'Фуршет и поздравления', icon: '/invite/strawberry/assets/ic-champagne.webp' },
      { time: '17:00', title: 'Праздничный ужин', icon: '/invite/strawberry/assets/cloche.webp' },
      { time: '20:00', title: 'Свадебный торт', icon: '/invite/strawberry/assets/ic-cake.webp' },
      { time: '21:00', title: 'Танцы до утра', icon: '/invite/strawberry/assets/ic-disco.webp' },
    ],
    dressCodeColors: ['#f088a8', '#ffffff', '#ffa066'],
    dressCodePhoto: '/invite/strawberry/assets/look-w1.jpg',
    drinks: [
      { value: 'sparkling',  label: 'Шампанское' },
      { value: 'white',      label: 'Белое вино' },
      { value: 'red',        label: 'Красное вино' },
      { value: 'cognac',     label: 'Коньяк или виски' },
      { value: 'no_alcohol', label: 'Без алкоголя' },
    ],
    custom: {
      greetingTitle:   'Дорогие гости!',
      venuePhoto:      '/invite/strawberry/assets/venue.jpg',
      kidPhotoBride:   '/invite/strawberry/assets/kid-bride.jpg',
      kidCaptionBride: '— Интересно, кто будет моим мужем, когда я вырасту?',
      kidPhotoGroom:   '/invite/strawberry/assets/kid-groom.jpg',
      kidCaptionGroom: '— Им буду я',
      storyTitle:      'Узнали этих малышей?',
      loveStory:
        'Теперь они создают свою семью! Время пролетело незаметно. И вот наступил момент, когда наши детские мечты стали реальностью. ' +
        'Разделите с нами этот счастливый день — подарите нам своё внимание и поддержку!',
      chatName:        '', // Пустое поле — имя жениха.
      chat: [
        { from: 'him', text: 'Ты не спишь?' },
        { from: 'her', text: 'Нет 🙂 Что-то случилось?' },
        { from: 'him', text: 'Я тут подумал…' },
        { from: 'him', text: 'Хочу просыпаться рядом с тобой каждое утро' },
        { from: 'him', text: 'Выйдешь за меня? 💍' },
        { from: 'her', text: 'Да! Тысячу раз да 💗' },
      ],
      chatPhoto:       '/invite/strawberry/assets/sunset.jpg',
      countdownTitle:  'До свадьбы',
      programTitle:    'Программа дня',
      forecast1Title:  'Блистайте',                forecast1Text: 'Вы на высоте',
      forecast2Title:  'Бокал игристого',          forecast2Text: 'Для хорошего настроения',
      forecast3Title:  'Будьте разнообразны',      forecast3Text: 'Как пышный букет',
      forecast4Title:  'Будьте в центре внимания', forecast4Text: 'Блистайте на этом вечере',
      dressPhoto2:     '/invite/strawberry/assets/look-w2.jpg',
      dressPhoto3:     '/invite/strawberry/assets/look-w3.jpg',
      menColors:       ['#ffffff', '#f2dfc4', '#f9b8cb'],
      dressMan1:       '/invite/strawberry/assets/look-m1.jpg',
      dressMan2:       '/invite/strawberry/assets/look-m2.jpg',
      dressMan3:       '/invite/strawberry/assets/look-m3.jpg',
      dressText:       'Будем рады, если вы поддержите цвета нашего праздника',
      menuText:        'Сообщите об аллергиях и пожеланиях к еде в анкете — учтём их в меню.',
      surveyText:      'Пожалуйста, подтвердите своё присутствие до {{rsvpDate}}.',
      rsvpChildren:    true,
      rsvpQuestions:   ['menu', 'allergy'],
      closingSign:     '', // Пустое поле — имена пары.
    },
  },

  velvet: {
    inviteText:
      'Приглашаем Вас разделить с нами радость особенного для нас события и стать частью нашей семейной истории!',
    venue: 'Кусково',
    venueAddress: 'Москва, ул. Юности, 2',
    story:
      'Мы не успеем насладиться красотой живых цветов, поэтому будем рады получить бутылочку приятного напитка для нашего бара ' +
      'и записку о событии, на котором мы его откроем.\n' +
      'Лучшим подарком станет Ваше присутствие на нашей свадьбе и пожелания в конвертах, с помощью которых мы сможем осуществить наши мечты.',
    schedule: [
      { time: '13:00', title: 'Сбор гостей', icon: '' },
      { time: '13:30', title: 'Торжественная регистрация', icon: '' },
      { time: '14:30', title: 'Начало банкета', icon: '' },
      { time: '21:00', title: 'Окончание вечера', icon: '' },
    ],
    dressCodeColors: ['#5a1220', '#7d5560', '#c9ab94', '#ece0d2'],
    drinks: [
      { value: 'red',        label: 'Вино красное' },
      { value: 'white',      label: 'Вино белое' },
      { value: 'champagne',  label: 'Шампанское' },
      { value: 'beer',       label: 'Пиво' },
      { value: 'vodka',      label: 'Водка' },
      { value: 'whisky',     label: 'Виски' },
      { value: 'no_alcohol', label: 'Не пью алкоголь' },
    ],
    custom: {
      heroTitle:     'Приглашение',
      heroSub:       'на свадьбу',
      greetingTitle: 'Дорогие родные и друзья!',
      venueTitle:    'Праздник состоится',
      addressLabel:  'по адресу:',
      venueLabel:    'усадьба',
      mapButton:     'Посмотреть на карте',
      gatherLabel:   'сбор гостей',
      programTitle:  'Программа дня',
      dressTitle:    'Дресс-код',
      dressText:     'Будем благодарны, если Вы придёте в нарядах, соответствующих стилю нашей свадьбы:',
      wishTitle:     'Пожелания',
      surveyTitle:   'Анкета гостя',
      surveyText:    'Пожалуйста, заполните форму до {{rsvpDate}} — это поможет нам в организации торжества',
      closingTitle:  'С нетерпением ждём встречи на нашей свадьбе!',
      closingSign:   '', // Пустое поле — имена пары.
    },
  },

  angels: {
    inviteText:
      'Скоро у нашей истории начнётся новая глава. Хотим разделить её первый день с вами!',
    venue: 'Усадьба «Архангельское»',
    venueAddress: 'Московская обл., Красногорск, пос. Архангельское',
    story:
      'Пусть подарком станет вклад в нашу семейную мечту. Букеты просим оставить в цветочных магазинах.',
    schedule: [
      { time: '12:00', title: 'Церемония', icon: '/invite/angels/assets/icon-rings.webp' },
      { time: '15:00', title: 'Фуршет', icon: '/invite/angels/assets/icon-champagne.webp' },
      { time: '18:00', title: 'Банкет', icon: '/invite/angels/assets/icon-plate.webp' },
      { time: '20:00', title: 'Торт', icon: '/invite/angels/assets/icon-cake.webp' },
      { time: '22:00', title: 'Фотосессия', icon: '/invite/angels/assets/icon-camera.webp' },
    ],
    dressCodeColors: ['#f4dec2', '#526c9f', '#867c5e', '#d69a67'],
    dressCodePhoto: '/invite/angels/assets/dress-w1.jpg',
    drinks: [
      { value: 'sparkling',  label: 'Игристое' },
      { value: 'red',        label: 'Красное вино' },
      { value: 'white',      label: 'Белое вино' },
      { value: 'cognac',     label: 'Коньяк' },
      { value: 'no_alcohol', label: 'Без алкоголя' },
    ],
    custom: {
      sealColor:     'beige',
      heroTitle:     'Приглашение',
      greetingTitle: 'Дорогие гости!',
      polaroidPhoto: '/invite/angels/assets/polaroid.jpg',
      dressPhoto2:   '/invite/angels/assets/dress-w2.jpg',
      dressMan1:     '/invite/angels/assets/dress-m1.jpg',
      dressMan2:     '/invite/angels/assets/dress-m2.jpg',
      dateIntro:     'Наша свадьба состоится',
      dressText:     'Добавьте в ваш образ нежные оттенки нашей палитры.',
      surveyText:    'Подтвердите участие и выберите напитки до {{rsvpDate}}.',
      closingTitle:  'До встречи на свадьбе!',
      closingSign:   '', // Пустое поле — имена пары.
    },
  },

  forest: {
    inviteText:
      'Среди зелени и любимых людей мы скажем друг другу «да». Будем счастливы видеть вас рядом!',
    venue: 'Усадьба Кусково',
    venueAddress: 'Москва, ул. Юности, 2',
    story:
      'Приезжайте с добрыми пожеланиями, без букетов. Подарок в конверте поможет воплотить наши планы.',
    schedule: [
      { time: '15:00', title: 'Сбор гостей',      icon: '' },
      { time: '16:00', title: 'Церемония',        icon: '' },
      { time: '17:00', title: 'Фуршет',           icon: '' },
      { time: '21:00', title: 'Торт',             icon: '' },
      { time: '22:00', title: 'Танцы',            icon: '' },
      { time: '23:00', title: 'Окончание вечера', icon: '' },
    ],
    dressCodeColors: ['#738445', '#4a552d', '#b39c7e', '#925c2d', '#44200d'],
    dressCodePhoto: '/invite/forest/assets/dress-w1.jpg',
    drinks: [
      { value: 'sparkling',  label: 'Игристое' },
      { value: 'red',        label: 'Красное вино' },
      { value: 'white',      label: 'Белое вино' },
      { value: 'cognac',     label: 'Коньяк' },
      { value: 'no_alcohol', label: 'Без алкоголя' },
    ],
    custom: {
      greetingTitle: 'Дорогие гости',
      albumPhoto2:   '/invite/forest/assets/album-2.jpg',
      albumPhoto3:   '/invite/forest/assets/album-3.jpg',
      dressText:     'Природные оттенки нашей палитры помогут создать настроение праздника.',
      dressPhoto2:   '/invite/forest/assets/dress-w2.jpg',
      dressMan1:     '/invite/forest/assets/dress-m1.jpg',
      dressMan2:     '/invite/forest/assets/dress-m2.jpg',
      finalPhoto1:   '/invite/forest/assets/final-1.jpg',
      finalPhoto2:   '/invite/forest/assets/final-2.jpg',
      finalPhoto3:   '/invite/forest/assets/final-3.jpg',
      surveyText:    'Подтвердите участие и выберите напитки до {{rsvpDate}}.',
      closingTitle:  'Встретимся в нашем лесу!',
      closingSign:   '', // Пустое поле — «Ваши …» из имён пары.
    },
  },

  'garden-evening': {
    inviteText:
      'Огни в саду, музыка и близкие рядом. Приглашаем вас провести этот вечер на нашей свадьбе!',
    venue: 'Дворцовая усадьба',
    story:
      'Вместо цветов будем рады вкладу в наше свадебное путешествие. А главное — приезжайте сами!',
    schedule: [
      { time: '15:00', title: 'Сбор гостей', icon: '/invite/garden-evening/assets/icon-champagne.webp' },
      { time: '17:00', title: 'Церемония', icon: '/invite/garden-evening/assets/icon-rings.webp' },
      { time: '19:00', title: 'Банкет', icon: '/invite/garden-evening/assets/icon-bouquet.webp' },
      { time: '21:00', title: 'Танцы', icon: '/invite/garden-evening/assets/icon-candelabra.webp' },
      { time: '22:00', title: 'Торт', icon: '/invite/garden-evening/assets/icon-cake.webp' },
      { time: '23:00', title: 'Завершение вечера', icon: '/invite/garden-evening/assets/icon-lamp.webp' },
    ],
    dressCodeColors: ['#e09ba2', '#9a824f', '#af8162', '#c3881e'],
    dressCodePhoto: '/invite/garden-evening/assets/dress-w1.jpg',
    drinks: [
      { value: 'sparkling',  label: 'Игристое' },
      { value: 'red',        label: 'Красное вино' },
      { value: 'white',      label: 'Белое вино' },
      { value: 'cognac',     label: 'Коньяк' },
      { value: 'no_alcohol', label: 'Без алкоголя' },
    ],
    custom: {
      heroTitle:     'приглашение на свадьбу',
      greetingTitle: 'Дорогие друзья',
      dressText:     'Выберите для вашего образа один из оттенков нашей палитры.',
      dressPhoto2:   '/invite/garden-evening/assets/dress-w2.jpg',
      dressMan1:     '/invite/garden-evening/assets/dress-m1.jpg',
      dressMan2:     '/invite/garden-evening/assets/dress-m2.jpg',
      surveyText:    'Подтвердите участие и выберите напитки до {{rsvpDate}}.',
      closingTitle:  'До встречи в саду!',
      closingLove:   'С любовью!',
      closingSign:   '', // Пустое поле — имена пары.
    },
  },

  ivory: {
    inviteText:
      'Начинается наша семейная история. Приглашаем вас разделить этот день с нами.',
    venue: 'Белая роща',
    venueAddress: 'Москва, ул. Дольская, 1',
    story:
      'Подарок в конверте станет вкладом в нашу новую главу. Просим не дарить букеты.',
    schedule: [
      { time: '15:00', title: 'Сбор гостей', icon: '', desc: 'Знакомимся и наслаждаемся фуршетом' },
      { time: '16:00', title: 'Церемония', icon: '', desc: 'Скажем друг другу самое важное «да»' },
      { time: '17:00', title: 'Банкет', icon: '', desc: 'Ужин, тосты и танцы в кругу близких' },
    ],
    dressCodeColors: ['#f4efe6', '#e3d9c9', '#c8b8a2', '#9c8b78', '#8e8e8e', '#2b2b2b'],
    dressCodePhoto: '/invite/ivory/assets/dress-w1.jpg',
    drinks: [
      { value: 'sparkling',  label: 'Игристое' },
      { value: 'red',        label: 'Красное вино' },
      { value: 'white',      label: 'Белое вино' },
      { value: 'cognac',     label: 'Коньяк' },
      { value: 'no_alcohol', label: 'Без алкоголя' },
    ],
    custom: {
      heroTitle:     'Приглашение на свадьбу',
      greetingTitle: 'Дорогие гости!',
      venueLabel:    'Место встречи',
      venuePhoto:    '/invite/ivory/assets/venue.jpg',
      dressText:     'Поддержите спокойные оттенки нашей палитры.',
      dressPhoto2:   '/invite/ivory/assets/dress-w2.jpg',
      dressMan1:     '/invite/ivory/assets/dress-m1.jpg',
      dressMan2:     '/invite/ivory/assets/dress-m2.jpg',
      surveyText:    'Подтвердите участие и выберите напитки до {{rsvpDate}}.',
      closingTitle:  'До встречи в наш день!',
      closingSign:   '', // Пустое поле — подпись из имён пары.
      finalPhoto:    '/invite/ivory/assets/final.jpg',
    },
  },

  calla: {
    inviteText:
      'Мы скажем друг другу «да». И очень хотим, чтобы в этот момент вы были рядом.',
    venue: 'Дворцовая усадьба 12',
    story:
      'Ваши улыбки дороже цветов. Если захотите сделать подарок, будем рады вкладу в планы нашей семьи.',
    schedule: [
      { time: '12:00', title: 'Сбор гостей', icon: '/invite/calla/assets/couple-illustration.webp' },
      { time: '13:00', title: 'Фуршет', icon: '/invite/calla/assets/champagne.webp' },
      { time: '14:00', title: 'Церемония', icon: '/invite/calla/assets/rings.webp' },
      { time: '15:00', title: 'Поздравления', icon: '/invite/calla/assets/bouquet.svg' },
      { time: '16:00', title: 'Торт', icon: '/invite/calla/assets/cake.webp' },
      { time: '17:00', title: 'Завершение вечера', icon: '/invite/calla/assets/car.webp' },
    ],
    dressCodeColors: ['#d7bca4', '#e1d5c6', '#8c967b', '#7b9365', '#c9985e', '#eccb90', '#916743', '#bec9d0'],
    dressCodePhoto: '/invite/calla/assets/dress1.jpg',
    drinks: [
      { value: 'sparkling', label: 'Игристое' },
      { value: 'red',       label: 'Красное Вино' },
      { value: 'white',     label: 'Белое Вино' },
      { value: 'cognac',    label: 'Коньяк' },
    ],
    custom: {
      greetingTitle: 'Дорогие гости',
      surveyText:    'Подтвердите участие и выберите напитки до {{rsvpDate}}.',
      closingTitle:  'Ждём вас в наш день!',
      closingSign:   '', // Пустое поле — автоматическая подпись с именами пары.
      dressPhoto2:   '/invite/calla/assets/dress2.jpg',
      dressPhoto3:   '/invite/calla/assets/dress3.jpg',
      dressMan1:     '/invite/calla/assets/man1.jpg',
      dressMan2:     '/invite/calla/assets/man2.jpg',
      dressMan3:     '/invite/calla/assets/man3.jpg',
      finalPhoto:    '/invite/calla/assets/couple-photo.jpg',
    },
  },

  sketch: {
    inviteText:
      'Мы женимся! Будут объятия, тосты и танцы. Не хватает только вас.',
    venue: SKETCH_DEMO_VENUE,
    schedule: [
      { time: '15:30', title: 'Сбор гостей', icon: '/invite/sketch/assets/glasses-cheers.svg' },
      { time: '16:00', title: 'Церемония', icon: '/invite/sketch/assets/rings.svg' },
      { time: '17:00', title: 'Фотосессия', icon: '/invite/sketch/assets/polaroids-deco.svg' },
      { time: '18:00', title: 'Банкет', icon: '/invite/sketch/assets/cake-slice.lossless.webp' },
      { time: '20:00', title: 'Танцы', icon: '/invite/sketch/assets/disco-ball.svg' },
    ],
    dressCodeColors: ['#c79bd6', '#ceb48a', '#ab311a', '#df5d84', '#f5eedf'],
    dressCodePhoto: '/invite/sketch/assets/dress1.lossless.webp',
    drinks: [
      { value: 'sparkling', label: 'Игристое' },
      { value: 'red',       label: 'Красное вино' },
      { value: 'white',     label: 'Белое вино' },
      { value: 'cognac',    label: 'Коньяк' },
    ],
    custom: {
      guestsTitle:  'Дорогие гости',
      locationText: SKETCH_LOCATION_TEXT,
      dressText:    'Смело выбирайте оттенки нашей палитры — от нежных до ярких.',
      surveyText:   'Подтвердите участие и выберите напитки до {{rsvpDate}}.',
      wishesText:   'Приносите тёплые слова и хорошее настроение — остальное мы подготовим.',
      dressPhoto2:  '/invite/sketch/assets/dress2.lossless.webp',
      dressMan1:    '/invite/sketch/assets/man1.jpg',
      dressMan2:    '/invite/sketch/assets/man2.jpg',
      finalPhoto:   '/invite/sketch/assets/couple.lossless.webp',
      ...SKETCH_DEMO_DEFAULTS,
      groomCaption: 'Жених',
      brideCaption: 'Невеста',
    },
  },

  floral: {
    inviteText:
      'МЫ ЖЕНИМСЯ! ПРИХОДИТЕ РАЗДЕЛИТЬ С НАМИ РАДОСТЬ ЭТОГО ДНЯ.',
    venue: 'Дворец бракосочетания 12/8',
    story:
      'ВАШИ УЛЫБКИ — ЛУЧШЕ ЛЮБЫХ БУКЕТОВ. ПРОСИМ НЕ ДАРИТЬ ЦВЕТЫ.',
    schedule: [
      { time: '14:00', title: 'РЕГИСТРАЦИЯ', icon: '/invite/floral/assets/icons/icon(6).svg' },
      { time: '15:00', title: 'ФОТОСЕССИЯ',  icon: '/invite/floral/assets/icons/photo.svg' },
      { time: '17:00', title: 'ФУРШЕТ',      icon: '/invite/floral/assets/icons/icon(5).svg' },
      { time: '19:00', title: 'БАНКЕТ',      icon: '/invite/floral/assets/icons/table.svg' },
      { time: '22:00', title: 'ТАНЦЫ',       icon: '/invite/floral/assets/icons/icon(7).svg' },
    ],
    dressCodeColors: ['#e3c4bd', '#cabfd6', '#e8dcc0', '#b2a288'],
    dressCodePhoto: '/invite/floral/assets/photos/dress1.jpg',
    drinks: [
      { value: 'sparkling', label: 'Игристое' },
      { value: 'red',       label: 'Красное Вино' },
      { value: 'white',     label: 'Белое Вино' },
      { value: 'cognac',    label: 'Коньяк' },
    ],
    custom: {
      dearGuests: 'Дорогие гости',
      weAwait:    'Мы ждём вас',
      surveyText: 'Подтвердите участие и выберите напитки до {{rsvpDate}}.',
      closing:    'Будем рады видеть вас',
      dressPhoto2: '/invite/floral/assets/photos/dress2.jpg',
      dressMan1:   '/invite/floral/assets/photos/man1.jpg',
      dressMan2:   '/invite/floral/assets/photos/man2.jpg',
      polaroid1:   '/invite/floral/assets/photos/couple1.jpg',
      polaroid2:   '/invite/floral/assets/photos/bouquet.jpg',
      locationPhoto: '/invite/floral/assets/photos/couple2.jpg',
    },
  },

  'garden-arch': {
    inviteText:
      'Под цветущей аркой начнётся наша семейная история. Приглашаем вас стать частью этого дня!',
    venue: 'Хвойный 17',
    story:
      'Цветы уже украсят наш праздник. Вместо букета будем рады подарку в конверте на семейные планы.',
    schedule: [
      { time: '12:00', title: 'Встреча',   icon: '/invite/garden-arch/assets/icons/ic_bikes.png' },
      { time: '14:00', title: 'Церемония', icon: '/invite/garden-arch/assets/icons/ic_rings.png' },
      { time: '16:00', title: 'Банкет',    icon: '/invite/garden-arch/assets/icons/ic_arch.png' },
      { time: '18:00', title: 'Торт',      icon: '/invite/garden-arch/assets/icons/ic_cake.png' },
    ],
    dressCodeColors: ['#d6c0a0', '#e6dcc6', '#8e9c70', '#5d7242', '#cf9a57', '#e7c97e', '#97683c', '#bcd2dd'],
    dressCodePhoto: '/invite/garden-arch/assets/photos/dress1.jpg',
    drinks: [
      { value: 'sparkling', label: 'Игристое' },
      { value: 'red',       label: 'Красное Вино' },
      { value: 'white',     label: 'Белое Вино' },
      { value: 'cognac',    label: 'Коньяк' },
    ],
    custom: {
      dearGuests: 'Дорогие друзья',
      surveyText: 'Подтвердите участие и выберите напитки до {{rsvpDate}}.',
      closing:    'Ждём вас на нашей свадьбе!',
      dressPhoto2: '/invite/garden-arch/assets/photos/dress2.jpg',
      dressMan1:   '/invite/garden-arch/assets/photos/man1.jpg',
      dressMan2:   '/invite/garden-arch/assets/photos/man2.jpg',
      polaroid1:   '/invite/garden-arch/assets/photos/couple1.jpg',
      polaroid2:   '/invite/garden-arch/assets/photos/couple2.jpg',
    },
  },

  mediterranean: {
    venue: 'СПА Отель',
    venueAddress: 'г. Сочи, ул. Приморская, 15',
    story:
      'Пусть вместо букета будет вклад в наше свадебное путешествие. Спасибо, что разделите с нами этот день!',
    schedule: [
      { time: '11:00', title: 'Венчание', icon: '/invite/assets/icons/church.svg' },
      { time: '12:00', title: 'Церемония', icon: '/invite/assets/icons/rings.svg' },
      { time: '13:00', title: 'Свадебный обед', icon: '/invite/assets/icons/plate.svg' },
      { time: '14:00', title: 'Тосты за любовь', icon: '/invite/assets/icons/botles.svg' },
      { time: '18:00', title: 'Танцы', icon: '/invite/assets/icons/globe.svg' },
    ],
    dressCodePhoto: '/invite/assets/dresscode-bride.jpg',
    drinks: [
      { value: 'sparkling', label: 'Игристое' },
      { value: 'red',       label: 'Красное Вино' },
      { value: 'white',     label: 'Белое Вино' },
      { value: 'cognac',    label: 'Коньяк' },
    ],
    custom: {
      greetingTitle: 'Любимые друзья!',
      greetingSub:   'Море, любовь и вы рядом. Приглашаем на нашу свадьбу!',
      surveyText:    'Подтвердите участие и выберите напитки до {{rsvpDate}}.',
      closingTitle:  'До встречи у моря!',
      organizerText: 'По вопросам праздника — наш организатор',
      organizerPhone: '+7 922 222 22 22',
      dressPhoto2: '/invite/assets/dresscode-guest.jpg',
      dressMan1:   '/invite/assets/dresscode-man1.jpg',
      dressMan2:   '/invite/assets/dresscode-man2.jpg',
      photo1: '/invite/assets/wedding-1.jpg',
      photo2: '/invite/assets/wedding-3.jpg',
      photo3: '/invite/assets/wedding-2.jpg',
      photo4: '/invite/assets/wedding-4.jpg',
    },
  },

  vadimdarya: {
    inviteText:
      'Один особенный вечер, два счастливых сердца и самые близкие рядом. Приглашаем вас на нашу свадьбу.',
    story:
      'Будем рады вкладу в наши семейные планы. Просим не дарить букеты — ваше присутствие важнее.',
    schedule: [
      { time: '15:00', title: 'Сбор гостей', icon: '', desc: 'Знакомимся и наслаждаемся фуршетом' },
      { time: '16:00', title: 'Церемония', icon: '', desc: 'Встречаемся у арки, чтобы услышать наше «да»' },
      { time: '17:00', title: 'Банкет', icon: '', desc: 'Ужинаем, поднимаем бокалы и танцуем' },
      { time: '23:00', title: 'Завершение вечера', icon: '', desc: 'Обнимаемся и говорим друг другу до встречи' },
    ],
  },
};

/* Значения по умолчанию для шаблонов «Верстака»: то, что стоит в дизайне.
   Пара открывает кабинет и видит заполненные поля, а не пустые. */
export const TEMPLATE_DEFAULTS: Record<string, TemplateDefaults> = {
  ...HANDMADE_TEMPLATE_DEFAULTS,
  ...Object.fromEntries(STUDIO_TEMPLATES.map((t) => [t.id, t.defaults ?? {}])),
};
