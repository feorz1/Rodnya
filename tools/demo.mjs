import { writeFile } from 'node:fs/promises';
import { buildReport } from '../site/model.mjs';

const root = new URL('../', import.meta.url);
const authors = ['Лера', 'Миша', 'Соня', 'Даня', 'Аня', 'Ира', 'Марк', 'Катя', 'Оля', 'Женя', 'Саша'];
const writerWeights = [25, 18, 14, 11, 9, 8, 6, 5, 4, 3, 2];
const events = [
  ['2026-01-13', 'Комитет по мандаринам', 'Было предложено собрать общий список. Через час в нём остались только мандарины.', 'я это в табличку занесу'],
  ['2026-03-08', 'Пакет с пакетами', 'Обсуждение подарков свернуло к вечному спору: где дома хранить пакеты.', 'это уже третья степень пакета'],
  ['2026-06-20', 'Операция «Плед»', 'Собрались в парк. Плед искали коллективно, хотя он всё время лежал у выхода.', 'плед едет отдельно'],
  ['2026-08-29', 'Розыск бордового термоса', 'Фото с пикника превратилось в расследование. Термос всё это время стоял на подоконнике.', 'термос не подозреваемый, термос свидетель'],
  ['2026-10-24', 'Большой тыквенный совет', 'Одна фотография тыквы запустила обсуждение костюмов, пирога и электросамокатов.', 'тыква уже выехала'],
  ['2026-12-05', 'Репетиция ярмарки', 'Пока выбирали музыку и подарки, кто-то официально учредил должность главного по гирлянде.', 'я уже выхожу'],
];
const season = [0.83, 0.77, 1.0, 0.91, 0.87, 1.12, 0.71, 1.31, 1.12, 1.23, 1.06, 1.24];
const phrases = [
  'я уже выхожу', 'давайте после обеда', 'жду пруфы', 'несите в чат', 'кому чай',
  'это же гениально', 'утро начинается с мемов', 'можно без созвона', 'давайте пешком',
];
const lines = [
  'доброе утро, я наконец нашла зарядку', 'киньте адрес ещё раз пожалуйста', 'у меня есть один странный вопрос',
  'на фотке буквально мы', 'я захвачу чай и два стакана', 'кто идёт, маякните', 'добавила в заметки, потом забуду',
  'еду на автобусе, интернет пропадает', 'это сообщение из кухни', 'ожидаемо, но всё равно смешно',
  'вы так и не выбрали время', 'у меня есть ощущение, что мы опоздаем', 'вы видели какой сегодня снег?',
  'кто-то забыл перчатки в прихожей', 'ответ будет через три рабочих мемчика', 'это можно передвинуть на субботу',
  'не удаляй фотку, пожалуйста', 'минуту, у меня чайник вскипел', 'я поставила напоминание на завтра',
  'ну кто из нас сегодня взрослый', 'где вы вообще нашли эту гифку', 'пришла проверить и застряла на полчаса',
  'пять минут и буду', 'это лучшее развитие событий', 'у меня не грузится второй кружок',
  'приберегите кусок пирога', 'я уже в метро', 'семь вечера подходит', 'кто взял термос?', 'не открывайте пока окна',
  'давайте сделаем вид, что так и планировали', 'для протокола: идея была коллективная', 'сохраните это в избранное',
];
const symbols = ['😂', '🥲', '🎄', '🐓', '🤝', '✨', '❤️', '🙃', '👀', '☕'];
const swear = ['блин, какого хрена', 'охуенно вышло', 'пиздец я заблудился', 'да ну бля', 'х*й с ним, оставим', 'заебись вообще', 'застрахуй велик, серьёзно'];
const typeMap = ['sticker', 'sticker', 'sticker', 'voice_message', 'voice_message', 'video_message', 'video_message', 'photo', 'photo', 'animation', 'video_file', 'audio_file', 'document', 'poll', 'link', 'forward'];
const postscripts = [
  'На всякий случай сверю адрес и скину точку на карте.',
  'Пока едете, напишите, кого подождать у входа.',
  'Проверю рюкзак и возьму запасные приборы, если найду.',
  'Можно начать без меня, я догоню вас у второго выхода.',
  'Если погода поменяется, перенесём всё под навес.',
  'Сначала спрошу у ребят, остались ли места за столом.',
  'Увижу свободную лавку, придержу её до вашего прихода.',
];

let seed = 140126;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2 ** 32;
}
const integer = (limit) => Math.floor(random() * limit);
const pick = (items) => items[integer(items.length)];
function writer(hour) {
  const weights = writerWeights.map((n, i) => n * (hour >= 23 || hour < 5 ? [0.75, 2.7, 0.45, 1.6, 0.65, 1, 1.2, 1.4, 1, 0.7, 1][i] : hour >= 5 && hour <= 8 ? [1.12, 0.24, 2.75, 0.55, 1.25, 1.15, 0.25, 0.9, 1.2, 1.4, 0.9][i] : 1));
  let draw = random() * weights.reduce((sum, n) => sum + n, 0);
  return weights.findIndex((weight) => (draw -= weight) < 0);
}

const messages = [];
const last = new Map();
const delays = new Map();
for (let time = Date.parse('2026-01-01'); time < Date.parse('2026-12-07'); time += 86400000) {
  const date = new Date(time).toISOString().slice(0, 10);
  const event = events.find(([key]) => key === date);
  const dow = new Date(time).getUTCDay();
  if (!event && random() < 0.058) continue;
  const month = Number(date.slice(5, 7)) - 1;
  const perDay = Math.round((13 + integer(23)) * season[month] * ([0, 6].includes(dow) ? 1.13 : 1) + (event ? 37 + events.indexOf(event) * 9 : 0));
  const times = Array.from({ length: perDay }, () => {
    const r = random();
    const h = r < 0.14 ? (23 + integer(6)) % 24 : r < 0.27 ? 5 + integer(4) : r < 0.52 ? 9 + integer(8) : 17 + integer(6);
    return h * 3600 + integer(3600);
  }).sort((a, b) => a - b);
  for (const [index, inDay] of times.entries()) {
    const h = Math.floor(inDay / 3600);
    const previous = messages.at(-1);
    const author = index > 1 && index % 20 < 3 && random() < 0.63 ? authors.indexOf(previous.from) : writer(h);
    const who = author < 0 ? writer(h) : author;
    const iso = new Date(time + inDay * 1000).toISOString().slice(0, 19);
    const unix = Math.floor((time + (inDay - 10800) * 1000) / 1000);
    const id = messages.length + 1;
    const m = { id, type: 'message', date: iso, date_unixtime: String(unix), from: authors[who], from_id: `user${who + 501}`,
      text: random() < 0.21 ? pick(phrases) : random() < 0.027 ? pick(swear) : pick(lines) };
    if (event && index === 4) {
      m.text = event[3];
      delays.set(date, m.id);
    } else {
      if (random() < (who === 4 ? 0.50 : 0.29)) {
        const type = pick(typeMap);
        if (!['link', 'photo', 'poll'].includes(type)) m.text = '';
        if (type === 'link') m.text = ['ссылка на карту ', { type: 'link', text: 'https://example.org/picnic' }];
        else if (type === 'forward') {
          m.forwarded_from = 'Утренние новости пикника';
          m.text = 'Культурная программа субботы';
        } else if (type === 'poll') m.poll = { question: 'Где собираемся?', total_voters: 3 + integer(8) };
        else if (type === 'photo') m.photo = '(файл пропущен)';
        else {
          m.media_type = type;
          m.file = '(файл пропущен)';
        }
        if (type === 'voice_message') m.duration_seconds = 7 + integer(109);
        if (type === 'video_message' && random() > 0.10) m.duration_seconds = 3 + integer(46);
        if (type === 'sticker') m.sticker_emoji = pick(symbols);
      } else if (random() < 0.30) m.text += ` ${pick(symbols)}${random() < 0.25 ? pick(symbols) : ''}`;
      if (typeof m.text === 'string' && m.text && !m.media_type && !m.photo && !m.poll && !m.forwarded_from) {
        if (who === 2 && id % 4) m.text += `. ${postscripts[id % postscripts.length]}`;
        if (who === 7 && id % 3 === 0) m.photo = '(файл пропущен)';
        if (who === 4 && id % 5 === 0) {
          m.media_type = 'video_file';
          m.file = '(файл пропущен)';
        }
      }
    }
    if (delays.get(date) && index >= 5 && index < 19 && event) m.reply_to_message_id = delays.get(date);
    else if (random() < 0.47) {
      const duet = who < 2 && random() < 0.62 ? 1 - who : integer(authors.length);
      const target = last.get(duet);
      if (target && duet !== who && unix - target.unix < 110000) m.reply_to_message_id = target.id;
    }
    if (who === 2 && month < 6) m.from = 'Софья';
    if (random() < 0.023) m.reactions = [{ type: 'emoji', emoji: '🔥', count: 1 + integer(5) }];
    if (event && index === 4) {
      m.reactions = [{type:'emoji',emoji:'❤️',count:3+events.indexOf(event)},{type:'emoji',emoji:'😂',count:2}];
    }
    if (m.media_type === 'animation') m.file_id = id % 6 < 3 ? 'demo-blanket' : `demo-gif-${id % 6}`;
    if (m.media_type === 'sticker') {
      if (id % 5 === 0) m.sticker_emoji = '🐓';
      m.file_id = `demo-sticker-${m.sticker_emoji}`;
    }
    last.set(who, { id, unix });
    messages.push(m);
  }
}
const sparkle = messages.find((m) => m.text === 'это же гениально' && !m.forwarded_from);
if (sparkle) sparkle.text += ' ✨';
messages.push({ id: messages.length + 1, type: 'service', date: '2026-12-06T21:00:00', action: 'pin_message' });

const chat = { name: 'Петушиная ярмарка', type: 'private_supergroup', id: 202600777, messages };
const settings = {
  title: chat.name, start: '2026-01-01', end: '2026-12-07', timezone: 'Europe/Moscow', sourceTimezone: 'Europe/Moscow',
  narration: 'Между первым «кому чай» и последним «я уже выхожу» случился целый год.',
  rateMin: 30, phraseMin: 5, shortLength: 35, awardMin: 5, showSwear: true,
  moments: events.map(([date, title, caption, quote]) => ({ date, title, caption, quote, approved: true })),
  words: [
    { value: 'я уже выхожу', caption: 'Универсальная оценка времени прибытия.', approved: true },
    { value: 'кому чай', caption: 'Так начинались домашние заседания.', approved: true },
    { value: 'жду пруфы', caption: 'Предложение приложить фото.', approved: true },
    { value: 'утро начинается с мемов', approved: true },
    { value: 'несите в чат', approved: true },
  ],
  participationDays: Object.fromEntries(authors.map((name, i) => [`user${i + 501}`, 340])),
};
const demo = buildReport(chat, settings, { mode: 'demo' });
await Promise.all([
  writeFile(new URL('examples/demo-result.json', root), JSON.stringify(chat, null, 2)),
  writeFile(new URL('examples/demo-settings.json', root), JSON.stringify(settings, null, 2) + '\n'),
  writeFile(new URL('examples/demo-report.json', root), JSON.stringify(demo)),
]);
console.log(`${demo.total} сообщений, ${demo.people} участников, ${demo.activeDays} активных дней`);
