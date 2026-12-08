import { formats, quizFormats } from './rules.mjs';

const paths = {
  arrow: 'M6 12h12m-5-5 5 5-5 5', back: 'M18 12H6m5 5-5-5 5-5', down: 'M12 5v14m-5-5 5 5 5-5',
  menu: 'M4 7h16M4 12h16M4 17h16', upload: 'M12 16V4m-4 4 4-4 4 4M5 15v4a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-4',
  download: 'M12 4v12m-4-4 4 4 4-4M5 16v3a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3',
  search: 'm16 16 4 4m-2.5-9a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Z',
  spark: 'M12 2c0 6 4 10 10 10-6 0-10 4-10 10 0-6-4-10-10-10 6 0 10-4 10-10Z',
  chat: 'M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l1.5-4A7.5 7.5 0 1 1 20 11.5Z',
  people: 'M16.5 19v-2a3.5 3.5 0 0 0-3.5-3.5H8A3.5 3.5 0 0 0 4.5 17v2m16 0v-2a3.5 3.5 0 0 0-2.5-3.3M13 7.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Zm5 2.3a2.5 2.5 0 0 0 0-4.6',
  calendar: 'M7 3v4m10-4v4M4 10h16M6 5h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z',
  close: 'm6 6 12 12M18 6 6 18', sun: 'M12 3v2m0 14v2M3 12h2m14 0h2M6 6l1.5 1.5m9 9L18 18m0-12-1.5 1.5m-9 9L6 18m10-6a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  moon: 'M19.8 15.5A8.3 8.3 0 0 1 8.5 4.2a8.3 8.3 0 1 0 11.3 11.3Z',
  pen: 'M4 20l5-.9L20 8l-4-4L5 15Zm10-14 4 4',
  camera: 'M4 7h4l2-3h4l2 3h4v13H4Zm8 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  film: 'M4 4h16v16H4Zm4 0v16m8-16v16M4 9h4m-4 6h4m8-6h4m-4 6h4',
  target: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-5 0a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  heart: 'M12 20 4.7 12.7a4.6 4.6 0 0 1 6.5-6.5l.8.8.8-.8a4.6 4.6 0 0 1 6.5 6.5Z',
  sound: 'M4 10v4h4l4 4V6l-4 4Zm11 0a3 3 0 0 1 0 4m2-7a7 7 0 0 1 0 10',
  mute: 'M4 10v4h4l4 4V6l-4 4Zm12 0 4 4m0-4-4 4',
  chevron: 'm6 9 6 6 6-6',
  mic: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Zm-6 8a6 6 0 0 0 12 0m-6 6v4m-3 0h6',
  round: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-2-12 5 3-5 3V9Z',
  gif: 'M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7Zm5 5h2v3H8a2 2 0 0 1 0-4h2m4-1v5m3-5h2m-2 2.5h1.5m-1.5-2.5v5',
  audio: 'M9 18V6l11-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Zm11-2a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
  doc: 'M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm7 0v5h5M9 13h6M9 17h4',
  poll: 'M6 19v-6m6 6V5m6 14v-9M4 19h16',
  link: 'M10 14a4 4 0 0 1 0-5.7l2.5-2.5a4 4 0 0 1 5.7 5.7l-1.4 1.4M14 10a4 4 0 0 1 0 5.7l-2.5 2.5a4 4 0 0 1-5.7-5.7l1.4-1.4',
  forward: 'M15 6l5 5-5 5M20 11H9a5 5 0 0 0-5 5v2',
  refresh: 'M20 12a8 8 0 1 1-2.3-5.6L20 9m0-5v5h-5',
  flip: 'M7 7h10l-3-3m3 3-3 3M17 17H7l3 3m-3-3 3-3',
  flame: 'M12 22c4.4 0 7-3.2 7-7.2 0-3.1-1.9-5.8-3.8-8.1-.4-.5-1.2-.2-1.2.4 0 1.4-.5 2.5-1.4 3.2C12.2 7.2 11 4.4 9.5 2.5c-.4-.5-1.2-.2-1.1.5.2 2.7-.8 4.9-2 6.8C5.5 11.4 5 13 5 14.8 5 18.8 7.6 22 12 22Z',
  play: 'M8 5.5v13l10-6.5Z',
  pause: 'M7 5h3.5v14H7Zm6.5 0H17v14h-3.5Z',
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z',
  check: 'm5 12.5 4.5 4.5L19 7.5',
};
export const formatIconMap = {
  sticker: 'spark', voice: 'mic', round: 'round', photo: 'camera', gif: 'gif',
  video: 'film', audio: 'audio', document: 'doc', poll: 'poll', link: 'link', forward: 'forward',
};
export function formatIcon(key, size = 18) {
  return icon(formatIconMap[key] || 'spark', size);
}
export function icon(name, size = 20) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
}
export const e = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const n = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 }).format;
export const pct = (value) => `${n(value * 100)}%`;
export const shortMonth = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
export const months = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
export const week = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
export const clockLabel = (h) => `${String(h).padStart(2, '0')}:00`;
export const monthLabel = (key, year = '') => `${months[Number(key.slice(5, 7)) - 1]}${year && key.slice(0, 4) !== year ? ` ${key.slice(0, 4)}` : ''}`;
export function dateLabel(key, year = false) {
  if (!key) return '—';
  return new Intl.DateTimeFormat('ru-RU', { dateStyle: year ? 'long' : undefined, day: year ? undefined : 'numeric', month: year ? undefined : 'long', timeZone: 'UTC' }).format(new Date(`${key}T00:00:00Z`)).replace(/ г\.$/, '');
}
export function periodLabel(r) {
  if (!r?.start) return '—';
  const crossYear = Boolean(r.dateThrough && r.start.slice(0, 4) !== r.dateThrough.slice(0, 4));
  if (!r.dateThrough || r.start === r.dateThrough) return dateLabel(r.start, true);
  return `${dateLabel(r.start, crossYear)} – ${dateLabel(r.dateThrough, crossYear)}`;
}
export function duration(seconds) {
  if (seconds === null || seconds === undefined) return 'Нет данных';
  if (seconds >= 3600) return `${n(Math.floor(seconds / 3600))} ч ${n(Math.floor(seconds / 60) % 60)} мин`;
  if (seconds >= 60) return `${n(Math.floor(seconds / 60))} мин ${n(Math.round(seconds) % 60)} с`;
  return `${n(Math.round(seconds))} с`;
}
export function plural(count, one, few, many) {
  const value = Math.abs(Number(count) || 0);
  if (!Number.isInteger(value)) return few;
  const mod100 = value % 100;
  const mod10 = mod100 % 10;
  if (mod100 > 10 && mod100 < 20) return many;
  if (mod10 === 1) return one;
  if (mod10 > 1 && mod10 < 5) return few;
  return many;
}
export function messages(count) {
  return `${n(count)} ${plural(count, 'сообщение', 'сообщения', 'сообщений')}`;
}

export const palette = ['#d793a9','#8cb9ed','#9cd1b7','#efb672','#b6a7ef','#e6a396','#87bdcc','#c9bf8a','#f0a2bb','#aad0dd'];
export const chapters = [
  ['cover', 'Обложка', 'frost'],
  ['quiz', 'Квиз', 'gold'],
  ['numbers', 'Год в цифрах', 'gold'],
  ['people', 'Кто был в эфире', 'frost'],
  ['shifts', 'Дневная и ночная смены', 'night'],
  ['formats', 'Стикеры, подкасты и кино', 'berry'],
  ['words', 'Словарь чата', 'ice'],
  ['swear', 'Матометр', 'berry'],
  ['swear-words', 'Словарь 18+', 'berry'],
  ['network', 'Кто кому отвечает', 'night'],
  ['timeline', 'Таймлайн года', 'night'],
  ['moments', 'Моменты года', 'frost'],
  ['awards', 'Номинации чата', 'berry'],
  ['card', 'Моя карточка', 'berry'],
  ['summary', 'Итоги чата', 'gold'],
];
export const personal = (r) => r.authors.filter((a) => a.type === 'person' && a.count);
export const named = (r, id) => r.authors.find((a) => a.id === id);
const hours = (r) => Array.from({length:24},(_,h) => [h,week.reduce((sum,_,day) => sum + r.heat[day*24+h],0)]);
export const sourceMessage = (r,entry) => {
  const person = named(r,entry.author);
  const time = entry.stamp.slice(11);
  const when = `${dateLabel(entry.stamp.slice(0,10))}, ${time}`;
  const quote = entry.quote ? `«${entry.croppedStart ? '…' : ''}${entry.quote}${entry.clipped ? '…' : ''}»` : '';
  const formatLabel = entry.format ? formats[entry.format]?.[0] || '' : '';
  return { person,time,when,quote,formatLabel,text:quote || formatLabel || 'Сообщение',meta:[person?.name,when].filter(Boolean).join(' · '),symbol:entry.symbol };
};

export const timelineKey = (item) => `${item.stamp}|${item.author || ''}|${item.reactions || 0}|${item.replies || 0}`;

export function timelineItems(r, filter = 'all', hidden = null) {
  const hiddenSet = hidden?.length ? new Set(hidden) : null;
  const raw = (r.timeline || []).filter((item) => {
    if (hiddenSet?.has(timelineKey(item))) return false;
    return filter === 'reaction' ? item.kind === 'reaction' || item.kind === 'both'
      : filter === 'reply' ? item.kind === 'reply' || item.kind === 'both'
        : true;
  });
  if (!raw.length) return [];
  const minGap = raw.length > 1 ? Math.min(0.055, 0.88 / (raw.length - 1)) : 0;
  const positions = raw.map((item) => 0.04 + Math.max(0, Math.min(1, item.pos ?? 0.5)) * 0.92);
  for (let i = 1; i < positions.length; i++) {
    if (positions[i] - positions[i - 1] < minGap) positions[i] = positions[i - 1] + minGap;
  }
  if (positions.at(-1) > 0.96) {
    positions[positions.length - 1] = 0.96;
    for (let i = positions.length - 2; i >= 0; i--) {
      if (positions[i + 1] - positions[i] < minGap) positions[i] = positions[i + 1] - minGap;
    }
  }
  return raw.map((item, idx) => ({ ...item, key: timelineKey(item), idx, visualPos: Math.max(0.04, Math.min(0.96, positions[idx])), msg: sourceMessage(r, item) }));
}

export function timelineActivity(r, bins = 36) {
  const out = Array(bins).fill(0);
  const startMs = Date.parse(`${r.start}T00:00:00Z`);
  const endMs = Math.max(startMs + 86400000, Date.parse(`${r.end}T00:00:00Z`));
  if (r.daily?.length) {
    for (const [key, count] of r.daily) {
      const t = (Date.parse(`${key}T12:00:00Z`) - startMs) / (endMs - startMs);
      const idx = Math.max(0, Math.min(bins - 1, Math.floor(t * bins)));
      out[idx] += count;
    }
  } else if (r.month?.length) {
    for (let i = 0; i < bins; i++) {
      out[i] = r.month[Math.min(r.month.length - 1, Math.floor(i / bins * r.month.length))].count;
    }
  }
  const max = Math.max(...out, 1);
  return out.map((v) => v ? Math.max(12, Math.round(v / max * 100)) : 6);
}

export function timelineTicks(r) {
  if (r.month?.length >= 4) {
    const count = r.month.length <= 6 ? r.month.length : 6;
    return Array.from({ length: count }, (_, i) => {
      const m = r.month[Math.round(i * (r.month.length - 1) / (count - 1))];
      return shortMonth[Number(m.key.slice(5, 7)) - 1];
    });
  }
  if (!r.start) return [];
  if (!r.dateThrough || r.start === r.dateThrough) return [dateLabel(r.start)];
  const midMs = Math.round((Date.parse(`${r.start}T00:00:00Z`) + Date.parse(`${r.dateThrough}T00:00:00Z`)) / 2);
  const midKey = new Date(midMs).toISOString().slice(0, 10);
  return midKey !== r.start && midKey !== r.dateThrough
    ? [dateLabel(r.start), dateLabel(midKey), dateLabel(r.dateThrough)]
    : [dateLabel(r.start), dateLabel(r.dateThrough)];
}

export function summaryStats(r) {
  const [hour,activity] = hours(r).sort((a,b) => b[1]-a[1])[0];
  const word = r.language.topWords?.[0]?.[0];
  const emoji = r.language.emoji[0]?.[0];
  return [
    [n(r.total), plural(r.total, 'сообщение', 'сообщения', 'сообщений')],
    [n(r.people), plural(r.people, 'автор', 'автора', 'авторов')],
    [n(r.activeDays), plural(r.activeDays, 'активный день', 'активных дня', 'активных дней')],
    [n(r.streak), plural(r.streak, 'день подряд', 'дня подряд', 'дней подряд')],
    [n(r.language.tokenCount ?? r.language.textCount), r.language.tokenCount === undefined
      ? plural(r.language.textCount, 'текстовое сообщение', 'текстовых сообщения', 'текстовых сообщений')
      : plural(r.language.tokenCount, 'слово', 'слова', 'слов')],
    ...(r.peak ? [[dateLabel(r.peak.key), 'пиковый день']] : []),
    ...(activity ? [[clockLabel(hour), 'пиковый час']] : []),
    ...(emoji ? [[emoji, 'эмодзи № 1']] : []),
    ...(word ? [[word, 'слово № 1']] : []),
    ...(r.extra.reactionCoverage ? [[n(r.extra.reactions), plural(r.extra.reactions, 'реакция всего', 'реакции всего', 'реакций всего')]] : []),
    ...(r.records?.reply ? [[n(r.records.reply.count), plural(r.records.reply.count, 'ответ на пост', 'ответа на пост', 'ответов на пост')]] : []),
    ...(r.formats.sticker.count ? [[n(r.formats.sticker.count), plural(r.formats.sticker.count, 'стикер', 'стикера', 'стикеров')]] : []),
  ];
}
const nominationMetrics = [
  ['night','moon',(v) => plural(v,'Ночное сообщение','Ночных сообщения','Ночных сообщений'),'Больше всего сообщений с 23:00 до 04:59.'],
  ['editor','pen',(v) => plural(v,'Символ в типичном сообщении','Символа в типичном сообщении','Символов в типичном сообщении'),''],
  ['photo','camera',() => 'Фото','Больше всего фото в сообщениях чата.'],
  ['director','film',() => 'Видео и кружков','Больше всего обычных видео и видеокружков в сумме.'],
  ['total','chat',(v) => plural(v,'Сообщение','Сообщения','Сообщений'),'Больше всего сообщений за выбранный период.'],
  ['replyShare','target',() => 'Сообщений с прямым ответом',''],
];

export function nominations(r) {
  if (r.coverage.partial) return [];
  const authors = nominationMetrics.flatMap(([key,glyph,labelOf,description]) => {
    const award = r.awards.find((entry) => entry.key === key);
    if (!award?.ids?.length) return [];
    const people = award.ids.map((id) => named(r,id)).filter(Boolean);
    if (!people.length) return [];
    const label = typeof labelOf === 'function' ? labelOf(award.value) : labelOf;
    return [{ ...award, glyph, label, people, description: award.basis || description,
      formatted: key === 'replyShare' ? pct(award.value) : n(award.value) }];
  });
  return [...authors,...recordNominations(r)];
}

export function recordNominations(r) {
  if (r.coverage.partial || !r.records) return [];
  const result = [];
  for (const [key,title,glyph,forms,description] of [
    ['reaction','Самое залайканное сообщение','heart',['Реакция','Реакции','Реакций'],'Сумма всех реакций на сообщение по снимку Telegram.'],
    ['reply','Больше всего ответов','chat',['Прямой ответ','Прямых ответа','Прямых ответов'],'Прямые ответы других участников в выбранном периоде.'],
  ]) {
    const record = r.records[key];
    if (!record) continue;
    const entries = record.entries.map((entry) => ({...entry,...sourceMessage(r,entry)}));
    const leadPerson = entries[0]?.person;
    const otherNames = [...new Set(entries.slice(1).map((entry) => entry.person?.name).filter((name) => name && name !== leadPerson?.name))];
    result.push({ key,title,glyph,label:plural(record.count,...forms),description,entries,formatted:n(record.count),ties:record.ties,
      tiedAuthors:otherNames, people:leadPerson ? [leadPerson] : [] });
  }
  for (const [key,title,glyph] of [['gif','Самая популярная гифка','gif'],['sticker','Самый популярный стикер','spark']]) {
    const record = r.records[key];
    if (!record?.total) continue;
    const emoji = key === 'sticker' && !record.count ? r.formats.sticker.emoji[0] : null;
    const label = record.count ? plural(record.count,'Отправка в чат','Отправки в чат','Отправок в чат')
      : emoji ? plural(emoji[1],'Стикер с этим эмодзи','Стикера с этим эмодзи','Стикеров с этим эмодзи') : 'Точный лидер недоступен';
    const description = record.count ? `Распознано ${n(record.known)} из ${n(record.total)}. Совпадения по ID, файлу или проверенному соответствию.`
      : emoji ? 'Telegram не приложил идентификаторы или файлы. Здесь лидер среди эмодзи стикеров.'
      : `В выгрузке ${n(record.total)} GIF. Для рейтинга нужны идентификаторы или файлы вложений.`;
    const runners = key === 'gif' && record.count
      ? (record.top || []).slice(1, 4).map((item, idx) => ({
          rank: idx + 2,
          count: item.count,
          media: item.preview || (r.mode === 'demo' ? { url: './assets/demo-gif.gif' } : null),
          symbol: item.symbol || '',
        }))
      : [];
    result.push({ key,title:emoji ? 'Эмодзи стикеров № 1' : title,glyph,label,description,people:[],media:record.preview || (r.mode === 'demo' && record.count
      ? {url:`./assets/demo-${key}.${key === 'gif' ? 'gif' : 'png'}`} : null),
      runners,
      symbol:record.symbol || emoji?.[0], formatted:record.count || emoji ? n(record.count || emoji[1]) : '—',ties:record.ties,
      hint: record.count ? '' : emoji ? 'Рейтинг по эмодзи' : `GIF в выгрузке · ${n(record.total)}` });
  }
  return result;
}
export function awardPreview(award, cls = '') {
  if (!award.media) return '';
  return award.media.video
    ? `<video class="${cls}" src="${e(award.media.url)}" data-gif-autoplay autoplay muted loop playsinline disablepictureinpicture disableremoteplayback preload="auto" aria-label="${e(award.title)}"></video>`
    : `<img class="${cls}" src="${e(award.media.url)}" alt="${e(award.title)}">`;
}
const AVATAR_EXT = /\.(jpe?g|png|webp|avif|gif)$/i;
const AVATAR_DIR = /^(avatars?|аватар(ы|ки)?)$/i;

export function normAvatarKey(value) {
  return String(value ?? '')
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .replace(/ё/g, 'е');
}

function normAvatarWords(value) {
  return normAvatarKey(value)
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

export function extractAvatarEntries(files) {
  const inAvatarDir = [];
  const topLevel = [];
  for (const item of files || []) {
    const asset = item?.file || item;
    const rawPath = String(item?.path || asset?.webkitRelativePath || asset?.name || '').replace(/\\/g, '/');
    const parts = rawPath.split('/').filter(Boolean);
    const filename = parts.at(-1) || '';
    if (!filename || filename.startsWith('.') || !AVATAR_EXT.test(filename)) continue;
    const stem = filename.replace(/\.[^.]+$/, '');
    const exact = normAvatarKey(stem);
    const words = normAvatarWords(stem);
    if (!exact && !words) continue;
    const entry = { stem, exact, words, asset };
    if (parts.slice(0, -1).some((seg) => AVATAR_DIR.test(seg.normalize('NFC')))) inAvatarDir.push(entry);
    else if (parts.length <= 2) topLevel.push(entry);
  }
  return inAvatarDir.length ? inAvatarDir : topLevel;
}

export function matchAvatars(authors, entries, aliases = null) {
  const result = new Map();
  const list = Array.from(entries || []);
  const people = Array.from(authors || []).filter((a) => a && a.type !== 'channel');
  if (!list.length || !people.length) return result;
  const byFile = new Map();
  const byExact = new Map();
  const byWords = new Map();
  for (const entry of list) {
    const fileName = normAvatarKey(entry.asset?.name || '');
    if (fileName && !byFile.has(fileName)) byFile.set(fileName, entry);
    if (entry.exact && !byExact.has(entry.exact)) byExact.set(entry.exact, entry);
    if (entry.words && !byWords.has(entry.words)) byWords.set(entry.words, entry);
  }
  const claimed = new Set();
  const claim = (author, entry) => {
    if (!entry || claimed.has(entry) || result.has(author.id)) return false;
    claimed.add(entry);
    result.set(author.id, entry.asset);
    return true;
  };
  if (aliases && typeof aliases === 'object') {
    const aliasMap = new Map();
    for (const [key, target] of Object.entries(aliases)) {
      const k = normAvatarKey(key);
      const t = normAvatarKey(target);
      if (k && t) aliasMap.set(k, t);
    }
    if (aliasMap.size) {
      for (const author of people) {
        const target = aliasMap.get(normAvatarKey(author.id))
          || aliasMap.get(normAvatarKey(author.name))
          || aliasMap.get(normAvatarWords(author.name));
        if (!target) continue;
        const targetStem = target.replace(/\.[^.]+$/, '');
        const entry = byFile.get(target) || byExact.get(target) || byExact.get(targetStem) || byWords.get(normAvatarWords(targetStem));
        if (entry) claim(author, entry);
      }
    }
  }
  for (const author of people) {
    const idKey = normAvatarKey(author.id);
    const shortId = normAvatarKey(String(author.id || '').replace(/^user/i, ''));
    if (idKey && byExact.has(idKey)) claim(author, byExact.get(idKey));
    else if (shortId && byExact.has(shortId)) claim(author, byExact.get(shortId));
  }
  for (const author of people) {
    if (result.has(author.id)) continue;
    const exact = normAvatarKey(author.name);
    if (exact && byExact.has(exact)) claim(author, byExact.get(exact));
  }
  for (const author of people) {
    if (result.has(author.id)) continue;
    const words = normAvatarWords(author.name);
    if (words && byWords.has(words)) claim(author, byWords.get(words));
  }
  const remaining = people.filter((a) => !result.has(a.id));
  const tokenCounts = new Map();
  const authorTokens = new Map();
  for (const author of remaining) {
    const tokens = [...new Set(normAvatarWords(author.name).split(' ').filter((token) => token.length >= 2))];
    authorTokens.set(author.id, tokens);
    for (const token of tokens) tokenCounts.set(token, (tokenCounts.get(token) || 0) + 1);
  }
  for (const author of remaining) {
    for (const token of authorTokens.get(author.id) || []) {
      if (tokenCounts.get(token) === 1 && byWords.has(token) && claim(author, byWords.get(token))) break;
    }
  }
  const unclaimed = list.filter((entry) => !claimed.has(entry));
  const fileTokenMap = new Map();
  for (const entry of unclaimed) {
    const tokens = [...new Set(entry.words.split(' ').filter((token) => token.length >= 2))];
    for (const token of tokens) {
      const bucket = fileTokenMap.get(token) || [];
      bucket.push(entry);
      fileTokenMap.set(token, bucket);
    }
  }
  for (const author of people) {
    if (result.has(author.id)) continue;
    const words = normAvatarWords(author.name);
    if (!words || words.includes(' ') || tokenCounts.get(words) !== 1) continue;
    const candidates = fileTokenMap.get(words);
    if (candidates?.length === 1) claim(author, candidates[0]);
  }
  return result;
}

export function avatar(a, cls = '') {
  const photo = a?.avatar;
  const classes = `avatar${photo ? ' is-photo' : ''}${cls ? ` ${cls}` : ''}`;
  return `<span aria-hidden="true" class="${classes}" style="--avatar:${palette[a?.color] || palette[0]}">${photo
    ? `<img src="${e(photo)}" alt="" decoding="async">`
    : e(a?.name.trim().slice(0, 1).toUpperCase() || '•')}</span>`;
}

export function detailSummary(label, markup) {
  return `<details class="fold"><summary>${e(label)}</summary><div class="fold-body">${markup}</div></details>`;
}

export function table(headers, rows, caption = '') {
  if (!rows.length) return '<p class="muted">Нет записей для этой выборки.</p>';
  return `<div class="table-wrap"><table>${caption ? `<caption>${e(caption)}</caption>` : ''}<thead><tr>${headers.map((value) => `<th scope="col">${e(value)}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((value, i) => i ? `<td>${e(value)}</td>` : `<th scope="row">${e(value)}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

export function buildQuiz(r) {
  if (!r.total || r.coverage.partial) return [];
  const questions = [];
  const context = (kind,key,label,basis,rows,record) => {
    const example = r.quizExamples?.[kind];
    const entry = record?.entries?.[0] || (example?.key === String(key) ? example : null);
    return { label,basis,rows,entry:entry ? sourceMessage(r,entry) : null };
  };
  const sortedMonths = [...r.month].filter((m) => m.count).sort((a, b) => b.count - a.count);
  if (sortedMonths.length >= 2 && sortedMonths[0].count > sortedMonths[1].count) {
    const best = sortedMonths[0];
    const possible = sortedMonths.slice(0, 4).sort((a, b) => a.key.localeCompare(b.key));
    const rows = [
      ...(best.peak ? [[`Пик · ${dateLabel(best.peak.key)}`, messages(best.peak.count)]] : []),
      ...sortedMonths.slice(1, 3).map((m, idx) => [`${idx + 2} место · ${monthLabel(m.key, r.year)}`, messages(m.count)]),
    ];
    const basis = `Сравниваем общее число сообщений по месяцам · на лидера пришлось ${pct(best.count / r.total)} всего периода.`;
    questions.push({ kind:'month', prompt: 'В каком месяце чат писал больше всего?', options: possible.map((m) => [m.key, monthLabel(m.key, r.year)]), correct: best.key,
      context: context('month',best.key,'Сообщение из этого месяца',basis,rows),
      fact: `${monthLabel(best.key, r.year)} вышел на первое место: ${messages(best.count)}.` });
  }
  const eligible = personal(r).sort((a, b) => b.night - a.night);
  if (eligible.length >= 2 && eligible[0].night > eligible[1].night) {
    const best = eligible[0];
    const options = eligible.slice(0, 4).sort((a, b) => a.name.localeCompare(b.name, 'ru')).map((a) => [a.id, a.name]);
    const totalNight = personal(r).reduce((sum, a) => sum + a.night, 0);
    const gap = best.night - eligible[1].night;
    const ownShare = best.count ? pct(best.night / best.count) : '';
    const chatShare = totalNight ? pct(best.night / totalNight) : '';
    const tz = r.timezone ? ` (${r.timezone})` : '';
    const basis = `Считаем сообщения с 23:00 до 04:59${tz}: это ${ownShare} всех сообщений участника и ${chatShare} ночного эфира чата (отрыв от 2 места — ${n(gap)}).`;
    const rows = eligible.slice(1, 3).filter((a) => a.night).map((a, idx) => [`${idx + 2} место · ${a.name}`, messages(a.night)]);
    questions.push({ kind:'night', prompt: 'Кто чаще всех писал между 23:00 и 04:59?', options, correct: best.id,
      context: context('night',best.id,'Сообщение из ночной смены',basis,rows),
      fact: `${best.name}: ${messages(best.night)} за ночную смену.` });
  }
  const ask = (kind, sourceLabel, prompt, candidates, fact, basisOf, order, rowValue = (total) => n(total)) => {
    const ranking = [...candidates].filter(([, ,count]) => count > 0).sort((a,b) => b[2]-a[2]);
    if (ranking.length < 2 || ranking[0][2] === ranking[1][2]) return;
    const [key,label,count] = ranking[0];
    const options = ranking.slice(0,3).sort(order || ((a,b) => a[1].localeCompare(b[1],'ru'))).map(([id,value]) => [String(id),value]);
    const comparisons = ranking.slice(1,3).map(([,value,total], idx) => [`${idx + 2} место · ${value}`, rowValue(total)]);
    questions.push({kind,prompt,options,correct:String(key),fact:fact(label,count),context:context(kind,key,sourceLabel,basisOf(label,count,ranking),comparisons)});
  };
  ask('hour','Сообщение из пикового часа','В какой час чат оживал сильнее всего?',hours(r).map(([h,count]) => [h,clockLabel(h),count]),
    (label,count) => `В ${label} набралось ${messages(count)}.`,
    (_,count) => `Суммируем сообщения в каждом часе за все дни${r.timezone ? ` (${r.timezone})` : ''} · доля пикового часа — ${pct(count / r.total)}.`,
    (a,b) => a[0]-b[0],
    (total) => messages(total));
  ask('emoji','Сообщение с этим эмодзи','Какой эмодзи встречался чаще всего?',r.language.emoji.map(([emoji,count]) => [emoji,emoji,count]),
    (_,count) => `В тексте встретился ${n(count)} ${plural(count,'раз','раза','раз')}.`,
    () => 'Считаем все вхождения эмодзи в авторских текстах чата (без пересланных сообщений).');
  ask('format','Пример из чата','Какой формат отправляли чаще?',quizFormats.map((key) => [key,formats[key][0],r.formats[key].count]),
    (label,count) => `${label} — ${n(count)} ${plural(count,'отправка','отправки','отправок')}.`,
    () => 'Сравниваем общее число отправок каждого формата медиа и вложений за выбранный период.');
  ask('word','Сообщение с этим словом','Какое слово встречалось чаще всего?',(r.language.topWords || []).map(([word,count]) => [word,word,count]),
    (label,count) => `«${label}» встретилось ${n(count)} ${plural(count,'раз','раза','раз')}.`,
    () => 'Учитываем авторские слова от 3 букв без общих стоп-слов, написанные минимум двумя участниками.');
  const numericChoices = (count) => {
    const step = Math.max(1, Math.round(count * 0.28));
    const wide = Math.max(step + 1, Math.round(count * 0.56));
    const slot = count % 3;
    let raw;
    if (slot === 0 && count - wide >= 1) raw = [count - wide, count - step, count];
    else if (slot === 2) raw = [count, count + step, count + wide];
    else raw = [Math.max(1, count - step), count, count + Math.max(1, Math.round(count * 0.36))];
    const unique = [...new Set(raw)].sort((a,b) => a - b);
    while (unique.length < 3) unique.push(unique.at(-1) + 1);
    return unique;
  };
  const countQuestion = (kind,prompt,forms,label,method) => {
    const record = r.records?.[kind];
    const count = record?.count;
    if (!count || count < 3) return;
    const options = numericChoices(count);
    const tieText = record.ties > 1 ? ` · рекорд поделили ${n(record.ties)} ${plural(record.ties,'сообщение','сообщения','сообщений')}` : '';
    questions.push({kind,prompt,correct:String(count),options:options.map((candidate) => [String(candidate),n(candidate)]),
      fact:`Рекорд — ${n(count)} ${plural(count,...forms)}.`,context:context(kind,'',label,`${method}${tieText}.`,[],record)});
  };
  countQuestion('reaction','Сколько реакций у самого залайканного сообщения?',['реакция','реакции','реакций'],'Сообщение с реакциями','Сумма всех эмодзи-реакций на одно сообщение на дату выгрузки Telegram');
  countQuestion('reply','Сколько прямых ответов у рекордного сообщения?',['прямой ответ','прямых ответа','прямых ответов'],'Исходное сообщение','Прямые ответы других участников на одно сообщение за период (без самоответов)');
  return questions;
}
export function quizVerdict(correct, total) {
  if (!total) return { title: 'Готово', subtitle: 'Теперь можно полистать всю статистику и подробности.' };
  const ratio = correct / total;
  if (ratio === 1) return { title: 'Архивариус года', subtitle: 'Вы помните этот чат наизусть. Посмотрим все цифры и номинации.' };
  if (ratio >= 0.75) return { title: 'Свой человек в эфире', subtitle: 'Почти безошибочно! Посмотрим, из чего сложился этот год.' };
  if (ratio >= 0.45) return { title: 'Половина летописи в памяти', subtitle: 'Неплохо! Теперь откроем всю статистику и детали.' };
  return { title: 'Кажется, чат был без звука', subtitle: 'Зато дальше всё станет ясно — листаем итоги года.' };
}
export function personalCard(r, id) {
  const a = personal(r).find((actor) => actor.id === id);
  if (!a) return null;
  const selectedAward = r.awards.find((award) => award.key !== 'swear' && award.ids?.includes(id) && award.key !== 'total') || r.awards.find((award) => award.key === 'total' && award.ids.includes(id));
  const award = r.coverage.partial ? '' : selectedAward ? selectedAward.title + (selectedAward.ids.length > 1 ? ' · совместное место' : '') : a.night > a.early ? 'Чаще писал ночью, чем утром' : a.early > 0 ? 'Появлялся в утреннем эфире' : 'Был на связи';
  return { a, award, stats: [
    [n(a.count), plural(a.count, 'сообщение', 'сообщения', 'сообщений')],
    [pct(a.count / r.total), 'от всех сообщений'],
    [n(a.days), plural(a.days, 'день в чате', 'дня в чате', 'дней в чате')],
    [n(a.night), plural(a.night, 'ночное сообщение', 'ночных сообщения', 'ночных сообщений')],
  ] };
}
export function personalCardBack(r, id) {
  const list = personal(r);
  const rank = list.findIndex((actor) => actor.id === id);
  if (rank < 0) return null;
  const a = list[rank];
  const bestCell = a.heat?.length ? a.heat.reduce((best, val, idx) => val > a.heat[best] ? idx : best, 0) : -1;
  const peakSlot = bestCell >= 0 && a.heat[bestCell] > 0
    ? `${week[Math.floor(bestCell / 24)]} · ${clockLabel(bestCell % 24)}`
    : '—';
  const topFormatEntry = Object.entries(a.formats || {})
    .filter(([key, info]) => formats[key] && info?.count > 0)
    .sort((x, y) => y[1].count - x[1].count)[0];
  const topFormat = topFormatEntry ? `${formats[topFormatEntry[0]][0]} (${n(topFormatEntry[1].count)})` : 'Текст';
  const topPair = r.reply?.pairs?.find((p) => p.a === a.id || p.b === a.id);
  const buddy = topPair ? named(r, topPair.a === a.id ? topPair.b : topPair.a) : null;
  const buddyValue = buddy ? buddy.name : 'Сам по себе';
  const buddyLabel = topPair ? `${n(topPair.count)} ${plural(topPair.count, 'ответ', 'ответа', 'ответов')} в паре` : 'главный собеседник';
  const styleStat = a.medianReply !== null
    ? [duration(a.medianReply), 'медиана ответа']
    : a.medianLength !== null
      ? [`${n(Math.round(a.medianLength))} симв.`, 'типичный текст']
      : [n(a.contacts || 0), plural(a.contacts || 0, 'собеседник', 'собеседника', 'собеседников')];
  return {
    rank: rank + 1,
    total: list.length,
    stats: [
      [peakSlot, 'пик активности'],
      [topFormat, 'любимый формат'],
      [buddyValue, buddyLabel],
      styleStat,
    ],
  };
}
