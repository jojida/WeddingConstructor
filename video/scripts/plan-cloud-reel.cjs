const fs = require('node:fs');
const path = require('node:path');

const slots = { '42 8 * * *': 9, '42 13 * * *': 14, '42 18 * * *': 19 };
const firstDay = Date.UTC(2026, 11, 14);
const timeZone = 'Europe/Moscow';
const dayMs = 86_400_000;

const templates = [
  {
    id: 'tenderness', name: 'Нежность', theme: 'linen',
    angles: [
      { headline: ['Приглашение на свадьбу', 'с настоящей печатью', 'в телефоне'], question: 'Что увидят гости, когда откроют свадебное приглашение?' },
      { headline: ['Как открыть', 'свадебное приглашение', 'одним касанием'], question: 'Как выглядит свадьба в одной ссылке?' },
      { headline: ['Имена, дата и фото', 'в свадебном приглашении', 'с конвертом'], question: 'Как бы смотрелись ваши имена на таком конверте?' },
      { headline: ['Свадебное письмо', 'с розами и печатью', 'в телефоне'], question: 'Можно ли отправить свадебное письмо прямо в мессенджере?' },
      { headline: ['Свадебный конверт', 'с вашими именами', 'в телефоне'], question: 'С чего начнётся первое знакомство гостей с вашей свадьбой?' },
      { headline: ['Анкета гостей', 'в свадебном приглашении', 'по одной ссылке'], question: 'Как собрать ответы гостей по одной ссылке?' },
    ],
    body: 'Гости касаются печати, и конверт открывается. На странице можно сверить дату и место, посмотреть программу и подсказки по дресс-коду. В анкете гости подтверждают участие и отмечают предпочтения по напиткам.',
  },
  {
    id: 'photobooth', name: 'Фотобудка', theme: 'cherry',
    angles: [
      { headline: ['Фотобудка', 'в свадебном приглашении'], question: 'Что, если свадебное приглашение начинается со вспышки фотоаппарата?' },
      { headline: ['Ваши фото', 'на ленте свадебного сайта'], question: 'Как превратить семейные фото в первое, что увидят гости?' },
      { headline: ['Сделай фото', 'и открой приглашение'], question: 'Как открывается приглашение в стиле фотобудки?' },
      { headline: ['Фотолента', 'с вашими именами'], question: 'Гости открывают ссылку, нажимают кнопку и видят ваши кадры.' },
      { headline: ['Планы на вечер', 'в свадебной фотобудке'], question: 'Куда идти после церемонии и во сколько ужин?' },
      { headline: ['Фото со вспышкой', 'на свадебном сайте'], question: 'Что внутри свадебного приглашения с фотоаппаратом?' },
    ],
    body: 'Из камеры выезжает фотолента пары. Ниже гости найдут программу, меню, место, дресс-код и анкету для ответа. Оформление и фотографии можно настроить под вашу свадьбу.',
  },
  {
    id: 'garden-evening', name: 'Вечер в саду', theme: 'garden',
    angles: [
      { headline: ['Во сколько свадьба?', 'Расписание в приглашении'], question: 'Во сколько сбор гостей, церемония и ужин?' },
      { headline: ['Что надеть?', 'Дресс-код в приглашении'], question: 'Как показать гостям цвета свадьбы и примеры образов?' },
      { headline: ['Вечер в саду', 'Свадебное приглашение'], question: 'Как пригласить гостей на свадьбу под открытым небом?' },
      { headline: ['Где встречаемся?', 'Место свадьбы в одной ссылке'], question: 'Как гостям найти площадку и сверить время встречи?' },
      { headline: ['Ваши имена', 'в зелёной палитре свадьбы'], question: 'Как выглядит приглашение для свадьбы среди зелени?' },
      { headline: ['Кто придёт?', 'Анкета в свадебном приглашении'], question: 'Как узнать, кто из гостей придёт и какие напитки предпочитает?' },
    ],
    body: 'Гости открывают конверт на телефоне и видят ваши имена. В приглашении собраны место встречи, программа, палитра и примеры образов. В анкете можно подтвердить участие и отметить предпочтения по напиткам.',
  },
];

const slot = slots[process.env.WC_EVENT_SCHEDULE];
if (!slot) throw new Error('Неизвестный слот публикации.');

const parts = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  hourCycle: 'h23', timeZone,
}).formatToParts(new Date());
const time = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
const nowMinutes = Number(time.hour) * 60 + Number(time.minute);
const slotMinutes = slot * 60;
if (nowMinutes < slotMinutes - 25 || nowMinutes > slotMinutes + 10) {
  throw new Error('Запуск вне окна выбранного слота.');
}

const date = `${time.year}-${time.month}-${time.day}`;
const day = Math.floor((Date.UTC(+time.year, +time.month - 1, +time.day) - firstDay) / dayMs);
const slotIndex = [9, 14, 19].indexOf(slot);
const template = templates[(day + slotIndex + 1) % templates.length];
const angle = template.angles[(Math.floor(day / templates.length) + slotIndex) % template.angles.length];
const id = `${date}-${String(slot).padStart(2, '0')}00-${template.id}`;
const caption = [
  `${angle.question} «${template.name}» от Weddingcraft.`,
  template.body,
  'Откройте шаблон на weddingcraft.ru и настройте его под ваш день. 🤍',
  '#свадебноеприглашение #свадебныйсайт #weddingcraft',
].join('\n\n');
const publishAt = new Date(`${date}T${String(slot).padStart(2, '0')}:00:00+03:00`).toISOString();
const cloudStartAt = Date.parse(process.env.WC_CLOUD_START_AT || '');
if (!Number.isFinite(cloudStartAt) || Date.parse(publishAt) < cloudStartAt) {
  throw new Error('Время первого облачного выпуска не наступило.');
}

const output = process.env.WC_OUTPUT_DIR;
if (!output) throw new Error('Не указана папка для облачного рендера.');
fs.mkdirSync(output, { recursive: true });
const plan = {
  id, template: template.name, theme: template.theme, headline: angle.headline,
  scenes: [template.id], caption, publishAt,
};
fs.writeFileSync(path.join(output, 'plan.json'), `${JSON.stringify(plan, null, 2)}\n`);
fs.writeFileSync(path.join(output, `${id}-caption.txt`), `${caption}\n`);
console.log(`Подготовлен план ${id}.`);
