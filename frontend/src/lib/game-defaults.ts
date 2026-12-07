/* «Новый уровень» с 07.12.26 вобрал «Создание семьи»: в карточках героев — черты
   характера, навык 10/10 и стремление, бегущая строка «Родственные души», вместо
   «Пожеланий по подаркам» — «Подсказки для гостей». Черновики, засеянные раньше,
   хранят прежние тексты по умолчанию: меняем их на новые и добавляем новые поля,
   чтобы в редакторе было то же, что на сайте (шаблон сам показывает новые тексты —
   freshDefaults в public/invite/game/script.js, список тот же). Свои тексты пары
   не трогаем. */
import { TEMPLATE_DEFAULTS } from './constants';

export const GAME_OLD_DEFAULTS: Record<string, [string, string]> = {
  wishTitle: ['Пожелания по подаркам', 'Подсказки для гостей'],
  ticker: ['Любовь на максимум', 'Родственные души'],
  brideTraits: ['Королева, Эффектная, Яркая', 'Романтик, Творческая, Весёлая'],
  groomTraits: ['Брутальный, Надёжный, Красивый', 'Надёжный, Заботливый, Душа компании'],
  brideStatLabel: ['Красота', 'Обаяние'],
  groomStatLabel: ['Харизма', 'Романтика'],
};
const GAME_NEW_FIELDS = ['coupleTitle', 'brideGoal', 'groomGoal', 'tips', 'status1', 'status2', 'status3', 'status4'];

export function withGameDefaults<T extends { customData?: Record<string, unknown> }>(data: T): T {
  const cd = (data.customData || {}) as Record<string, unknown>;
  const defs = (TEMPLATE_DEFAULTS.game?.custom || {}) as Record<string, unknown>;
  const out: Record<string, unknown> = { ...cd };
  let changed = false;
  for (const [key, [was, now]] of Object.entries(GAME_OLD_DEFAULTS)) {
    if (cd[key] !== was) continue;
    out[key] = now;
    changed = true;
    // «Красота: 100%» → «Обаяние: 10/10» — значение меняем вместе с подписью
    const value = key.replace('Label', 'Value');
    if (value !== key && cd[value] === '100%') out[value] = '10/10';
  }
  for (const key of GAME_NEW_FIELDS) {
    if (cd[key] !== undefined || defs[key] === undefined) continue;
    out[key] = defs[key];
    changed = true;
  }
  return changed ? { ...data, customData: out } : data;
}
