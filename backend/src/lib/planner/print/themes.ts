// Печатные темы: цвет, начертание заголовков и тонкий векторный орнамент в духе шаблона.
// У темы с decor вместо орнамента — акварель самого шаблона (assets/print-art/planner/<id>/,
// откуда она взята — в README рядом). Шрифты в печати всегда свои (OFL), см. fonts.ts.
import type { Family } from './fonts';

/** Рисунок для печати: файл и его размер в пикселях — для пропорций на листе. */
export interface Art { file: string; w: number; h: number }
export interface Decor {
  crown: Art;    // гирлянда цветов над заголовком: меню, номер стола, плакаты
  sprig: Art;    // веточка поменьше: карточки гостей, пожелания
  border: Art;   // узкая цветочная кайма по нижнему краю
  rule: Art;     // разделитель вместо орнамента с ромбом
  wash: Art;     // акварельное пятно под текстом
  bloom: Art;    // букет в правый верхний угол, срезанный краем листа, — как на обложке сайта
}

export interface Theme {
  id: string;
  title: string;
  heading: Family;   // имена, номера столов, заголовки
  body: Family;      // подписи, списки
  ink: string;       // основной текст
  accent: string;    // орнамент и акценты
  muted: string;     // второстепенный текст
  soft: string;      // линии для письма, светлые рамки
  decor?: Decor;
}

const art = (id: string, file: string, w: number, h: number): Art => ({ file: `${id}/${file}.png`, w, h });

export const THEMES: Theme[] = [
  { id: 'classic', title: 'Классика', heading: 'serif', body: 'serif', ink: '#2b2622', accent: '#a4844f', muted: '#7d746a', soft: '#d9cfc2' },
  { id: 'romance', title: 'Романтика', heading: 'script', body: 'serif', ink: '#3a2a2e', accent: '#b07784', muted: '#8a7378', soft: '#ead6da' },
  { id: 'garden', title: 'Сад', heading: 'script', body: 'serif', ink: '#2f3a2c', accent: '#6b7d5a', muted: '#6f7768', soft: '#d8e0cf' },
  { id: 'modern', title: 'Минимализм', heading: 'sans', body: 'sans', ink: '#22303a', accent: '#4a6274', muted: '#6c7a84', soft: '#d6dde2' },
  // Цвета — как у сайта «Пудра»: --pink-ink для текста, --pink для линий и подписей
  {
    id: 'powder', title: 'Пудра', heading: 'script', body: 'serif', ink: '#94504a', accent: '#c07268', muted: '#8a716b', soft: '#efd6d1',
    decor: {
      crown: art('powder', 'crown', 1356, 642), sprig: art('powder', 'sprig', 552, 172), border: art('powder', 'border', 2732, 216),
      rule: art('powder', 'rule', 1181, 96), wash: art('powder', 'wash', 333, 334), bloom: art('powder', 'bloom', 501, 510),
    },
  },
];

// Шаблон приглашения → ближайшая по духу печатная тема
const BY_TEMPLATE: Record<string, string> = {
  calla: 'classic', ivory: 'classic', vadimdarya: 'classic', etalon: 'classic', velvet: 'classic', turquoise: 'classic',
  angels: 'romance', tenderness: 'romance', sketch: 'romance', strawberry: 'romance',
  powder: 'powder',
  floral: 'garden', 'garden-arch': 'garden', 'garden-evening': 'garden', forest: 'garden',
  mediterranean: 'modern', photobooth: 'modern', game: 'modern', family: 'modern',
};

export function themeFor(templateId: string, requested?: unknown): Theme {
  const id = typeof requested === 'string' && THEMES.some((t) => t.id === requested) ? requested : BY_TEMPLATE[templateId] ?? 'classic';
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}
