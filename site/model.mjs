import { defaultAwards, defaultDictionary, formats, isSensitiveMessage, quizFormats, STOP } from './rules.mjs';

const hour = 3600000;
const day = 24 * hour;
const excludedEntities = new Set(['blockquote', 'quote', 'code', 'pre', 'link', 'text_link', 'url', 'mention', 'mention_name', 'email', 'phone']);
const mediaTypes = { sticker: 'sticker', voice_message: 'voice', video_message: 'round', round_video_message: 'round', animation: 'gif', video_file: 'video', audio_file: 'audio', photo: 'photo' };
const letters = /[а-яё]+/giu;
const tokens = /[\p{L}\p{M}\p{N}-]+/gu;
const commonWords = new Set([...STOP,...('без при под над про меня мной тебе тебя тобой ему него нему ней нами нас вам вами вас ими ними них им ним свой свои своя своё свою своего своей наш наша наше наши ваш ваша ваши ваше мой моя моё мои твой твоя твоё твои этот эта эти этих этого этому этим этой такое такая такие такой таких чего чему чем который которая которые куда откуда туда сюда оттуда здесь зачем почему поэтому кто кого кому кем будь будут быть были являюсь наверное конечно кажется точно ладно окей привет здравствуйте спасибо пожалуйста ага угу даже ведь лишь почти через после перед около между будто короче кстати типа вроде может нужно хочу знаю думаю буду нету также прямо теперь всегда никогда иногда вчера завтра больше меньше лучше хуже много мало ничего какой какая какие какое самый самая самые').split(' ')]);
const emojiMatcher = /\p{Regional_Indicator}{2}|[0-9#*]\uFE0F?\u20E3|\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?(?:\u200D\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?)*/gu;
const safeLink = /^https?:\/\//i;
const sorted = (entries) => [...entries].sort((a, b) => b[1] - a[1]);
const add = (map, key, value = 1) => map.set(key, (map.get(key) || 0) + value);
const median = (values) => {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  return (s[Math.floor(s.length / 2)] + s[Math.floor((s.length - 1) / 2)]) / 2;
};
const winners = (entries) => {
  const max = sorted(entries)[0]?.[1] || 0;
  return { value: max, ids: max ? [...entries].filter(([, n]) => n === max).map(([id]) => id) : [] };
};
const string = (value) => typeof value === 'string' ? value.trim() : '';
const list = (value) => Array.isArray(value) ? value : [];
const idOf = (value) => /^-?\d+$/.test(String(value ?? '')) ? String(value) : '';
const own = (obj, key) => obj && Object.hasOwn(obj, key) ? obj[key] : undefined;
const names = (input) => Array.isArray(input) ? input.filter((x) => typeof x === 'string') : [];
const monthOf = (key) => key.slice(0, 7);

function clock(zone) {
  let formatter;
  try {
    formatter = new Intl.DateTimeFormat('en-CA', { timeZone: zone, calendar: 'gregory', numberingSystem: 'latn', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  } catch {
    throw new Error('Проверьте часовой пояс. Пример: Europe/Moscow.');
  }
  return (ms) => {
    const p = Object.fromEntries(formatter.formatToParts(ms).map(({ type, value }) => [type, value]));
    const key = `${p.year.padStart(4, '0')}-${p.month}-${p.day}`;
    return { key, h: Number(p.hour), iso: `${key}T${p.hour}:${p.minute}:${p.second}` };
  };
}

function localTime(value, sourceClock) {
  const iso = value.length === 16 ? `${value}:00` : value;
  const desired = Date.parse(`${iso}Z`);
  if (!Number.isFinite(desired) || new Date(desired).toISOString().slice(0, 19) !== iso) return NaN;
  const offsets = new Set([desired - day, desired, desired + day].map((probe) => Date.parse(`${sourceClock(probe).iso}Z`) - probe));
  const candidates = [...offsets].map((offset) => desired - offset).filter((candidate) => sourceClock(candidate).iso === iso);
  return candidates.length === 1 ? candidates[0] : NaN;
}

function readTime(record, sourceClock) {
  if (/^-?\d+$/.test(String(record.date_unixtime ?? ''))) {
    const time = Number(record.date_unixtime) * 1000;
    if (Number.isFinite(time) && Math.abs(time) <= 8.64e15) return time;
  }
  const value = string(record.date);
  if (/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?$/.test(value)) return localTime(value, sourceClock);
  if (/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:?\d\d)$/.test(value) && validDay(value.slice(0, 10))) return Date.parse(value);
  return NaN;
}

function validDay(value) {
  if (!/^\d{4}-\d\d-\d\d$/.test(value || '')) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

function textSegments(record) {
  if (list(record.text_entities).length) return record.text_entities;
  return Array.isArray(record.text) ? record.text : [record.text];
}

function messageText(record) {
  return textSegments(record).map((part) => typeof part === 'string' ? part : excludedEntities.has(part?.type) ? ' ' : typeof part?.text === 'string' ? part.text : '').join('')
    .replace(/https?:\/\/[^\s]+|www\.[^\s]+|[\w.+-]+@[\w.-]+\.[a-z]+|`[^`]*`/giu, ' ')
    .replace(/(^|[^\p{L}\p{N}*•])@[\p{L}\p{N}_]+/giu, '$1 ').replace(/[^\S\n]+/g, ' ').trim();
}

function attachments(record, forwarded) {
  const result = new Set();
  const kind = mediaTypes[record.media_type];
  if (kind) result.add(kind);
  if (record.photo) result.add('photo');
  if (record.poll && typeof record.poll === 'object') result.add('poll');
  if (record.file && !kind) {
    const mime = string(record.mime_type);
    result.add(mime === 'image/gif' ? 'gif' : mime.startsWith('video/') ? 'video' : mime.startsWith('audio/') ? 'audio' : 'document');
  }
  const hasLink = textSegments(record).some((part) => part?.type === 'link' || part?.type === 'text_link' || /(?:https?:\/\/|www\.)[^\s]+/iu.test(typeof part === 'string' ? part : part?.text || ''));
  if (hasLink) result.add('link');
  if (forwarded) result.add('forward');
  return result;
}

export function mediaPath(value) {
  const path = string(value).replaceAll('\\', '/').replace(/^\.\//, '');
  if (!path || path.startsWith('(') || /[:\x00-\x1f]/.test(path) || path.split('/').some((part) => !part || part === '..' || part === '.')) return '';
  return path;
}

function mediaRecord(format) {
  const variants = [...format.identifiers.values()].sort((a,b) => b.count-a.count);
  const [best] = variants;
  if (!best) return { count:0, known:0, ties:0, total:format.count, top:[] };
  return {
    ...best,
    ties: variants.filter((item) => item.count === best.count).length,
    known: variants.reduce((sum,item) => sum + item.count,0),
    total: format.count,
    top: variants.slice(0,4).map(({ count, date, symbol, path }) => ({ count, date, symbol, path })),
  };
}

const homoglyphs = { a: 'а', b: 'в', c: 'с', e: 'е', h: 'н', k: 'к', m: 'м', o: 'о', p: 'р', t: 'т', x: 'х', y: 'у', u: 'у', z: 'з', d: 'д', i: 'и', l: 'л', 3: 'з', 6: 'б', 0: 'о' };
function normalizeToken(value) {
  return value.toLowerCase().normalize('NFKC').replaceAll(/[abcehkmoptxyuzdil360]/g, (c) => homoglyphs[c]);
}
export function swearHits(dictionary = defaultDictionary) {
  const rules = list(dictionary.rules).map((rule) => {
    try {
      if (!string(rule.label) || typeof rule.pattern !== 'string' || rule.pattern.length > 300) throw new Error();
      return [rule.label, new RegExp(rule.pattern, 'iu')];
    } catch { throw new Error('В словаре есть правило без названия или с неверным шаблоном.'); }
  });
  const exceptions = new Set(names(dictionary.exceptions).map(normalizeToken));
  return (value) => {
    const hits = [];
    const tokens = value.match(/[a-zа-яё0-9*•@]+(?:[._-][a-zа-яё0-9*•@]+)*/giu) || [];
    for (const raw of tokens) {
      const combined = normalizeToken(raw.replaceAll(/[._-]/g, ''));
      if (combined.length > 45 || exceptions.has(combined)) continue;
      const match = rules.find(([, pattern]) => pattern.test(combined));
      if (match) hits.push({ label: match[0], token: combined });
      else if (/[._-]/.test(raw)) {
        for (const token of raw.split(/[._-]/).map(normalizeToken)) {
          const part = !exceptions.has(token) && rules.find(([, pattern]) => pattern.test(token));
          if (part) hits.push({ label: part[0], token });
        }
      }
    }
    return hits;
  };
}
export function swearMatcher(dictionary = defaultDictionary) {
  const match = swearHits(dictionary);
  return (value) => match(value).map((hit) => hit.label);
}

function actorStats(name, id, type, color, monthCount, participation) {
  return { name, id, type, color, count: 0, days: 0, early: 0, night: 0, opens: 0, opensEarly: 0, afterSilence: 0, bursts: 0, gapDays: 0, textCount: 0, swear: 0, swearMessages: 0, sent: 0, received: 0, contacts: 0,
    daysSet: new Set(), contactSet: new Set(), lengths: [], delays: [], last: null, formats: {}, heat: Array(168).fill(0), monthly: Array(monthCount).fill(0), participation };
}

function newFormat(monthCount) {
  return { count: 0, covered: 0, durations: [], monthly: Array(monthCount).fill(0), monthlyDuration: Array(monthCount).fill(0), authors: new Map(), emojis: new Map(), identifiers: new Map() };
}

function durationOf(record) {
  const value = record.duration_seconds;
  return (typeof value === 'number' || typeof value === 'string' && value.trim()) && Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : null;
}

function createMonths(start, end) {
  const result = [];
  const cursor = new Date(`${start.slice(0, 7)}-01T00:00:00Z`);
  while (cursor.toISOString().slice(0, 10) < end) {
    result.push({ key: cursor.toISOString().slice(0, 7), count: 0, people: new Map(), days: new Map() });
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return result;
}

function highestDay(days) {
  const [key, count] = sorted(days)[0] || [];
  return key ? { key, count, ties: sorted(days).filter(([, n]) => n === count).map(([date]) => date) } : null;
}

function contributorKey(record) {
  return typeof record.from_id === 'string' && /^(?:user|chat|channel)\d+$/.test(record.from_id) ? record.from_id : 'unknown';
}

function approved(config, dayCounts, authors, start, end, publishing) {
  const output = [];
  for (const event of list(config.moments)) {
    if (!event || event.approved !== true || !validDay(event.date) || event.date < start || event.date >= end || !string(event.title)) continue;
    if (names(event.authors).some((author) => !authors.has(author))) continue;
    const caption = string(event.caption).slice(0, 800);
    const quote = string(event.quote).slice(0, 400);
    const media = publishing && /^media\/m-\d+\.(?:png|jpe?g|webp|gif|mp4|webm|mp3|ogg)$/i.test(event.publishedMedia || '') ? event.publishedMedia : '';
    output.push({ date: event.date, title: string(event.title).slice(0, 130), caption, quote, media, count: dayCounts.get(event.date) || 0 });
  }
  return output.sort((a, b) => a.date.localeCompare(b.date));
}

function normPersonName(value) {
  return string(value).normalize('NFC').replace(/\s+/g, ' ').toLowerCase().replace(/ё/g, 'е');
}

function cleanPersonName(value) {
  return normPersonName(value).replace(/[^\p{L}\p{N}\s]+/gu, ' ').trim().replace(/\s+/g, ' ');
}

function tracking(config, indexed, earliest, latest) {
  const issues = { input: 0, unique: 0, duplicates: 0, invalidDate: 0, invalidId: 0, service: 0, excluded: 0, unknown: 0, replies: 0, resolved: 0, self: 0, topic: 0, missing: 0, specialReplies: 0, withoutDuration: 0, first: earliest, last: latest, services: {} };
  const skipped = new Set(names(config.exclude));
  const excludeNameExact = new Set(list(config.excludeNames).map(normPersonName).filter(Boolean));
  const excludeNameClean = new Set(list(config.excludeNames).map(cleanPersonName).filter((v) => v.length >= 3));
  const bots = new Set(names(config.bots));
  const topics = new Set(list(config.topicRoots).map(String));
  const latestNames = new Map();
  const source = indexed.sourceClock;
  const all = new Map();
  for (const raw of indexed.records) {
    if (!raw || typeof raw !== 'object') continue;
    if (raw.type !== 'message' && raw.type !== 'service') continue;
    const id = idOf(raw.id);
    if (!id) {
      issues.invalidId++;
      continue;
    }
    const time = readTime(raw, source);
    if (!Number.isFinite(time)) issues.invalidDate++;
    if (raw.type === 'message') issues.input++;
    if (all.has(id)) {
      issues.duplicates++;
      if (Number.isFinite(all.get(id).time) || !Number.isFinite(time)) continue;
    }
    const key = contributorKey(raw);
    const type = key === 'unknown' ? 'unknown' : key.startsWith('user') ? bots.has(key) || raw.from_is_bot === true ? 'bot' : 'person' : 'channel';
    all.set(id, { raw, key, type, time, id });
    if (raw.type === 'service' && raw.action === 'topic_created') topics.add(id);
    if (Number.isFinite(time) && string(raw.from) && (!latestNames.has(key) || time >= latestNames.get(key).time)) latestNames.set(key, { name: string(raw.from), time });
  }
  if (excludeNameExact.size || excludeNameClean.size) {
    const cleanPatterns = [...excludeNameClean];
    for (const [key, entry] of latestNames) {
      const exact = normPersonName(entry.name);
      const clean = cleanPersonName(entry.name);
      if (
        excludeNameExact.has(exact)
        || (clean.length >= 3 && (excludeNameClean.has(clean) || cleanPatterns.some((pattern) => clean.startsWith(`${pattern} `))))
      ) skipped.add(key);
    }
  }
  return { issues, all, skipped, topics, latestNames };
}

export function buildReport(input, config = {}, { mode = 'local', suggestions = false, mediaHashes } = {}) {
  if (!input || !Array.isArray(input.messages) || typeof input.type !== 'string') throw new Error('Выберите result.json с историей одного чата Telegram Desktop.');
  if (!config || Array.isArray(config) || typeof config !== 'object') throw new Error('Настройки должны быть объектом JSON.');
  const zone = string(config.timezone) || 'Europe/Moscow';
  const zoned = clock(zone);
  const sourceClock = clock(string(config.sourceTimezone) || zone);
  const { issues, all, skipped, topics, latestNames } = tracking(config, { records: input.messages, sourceClock }, null, null);
  const history = [...all.values()].filter((m) => Number.isFinite(m.time)).sort((a, b) => a.time - b.time);
  const messageHistory = history.filter((m) => m.raw.type === 'message');
  const includedHistory = messageHistory.filter((m) => !skipped.has(m.key));
  const spanHistory = includedHistory.length ? includedHistory : messageHistory;
  issues.first = messageHistory.length ? zoned(messageHistory[0].time).key : null;
  issues.last = messageHistory.length ? zoned(messageHistory.at(-1).time).key : null;
  const firstIncluded = spanHistory.length ? zoned(spanHistory[0].time).key : null;
  const lastIncluded = spanHistory.length ? zoned(spanHistory.at(-1).time).key : null;
  const dayAfter = (key) => new Date(Date.parse(`${key}T00:00:00Z`) + day).toISOString().slice(0, 10);
  const guessYear = lastIncluded?.slice(0, 4) || zoned(Date.now()).key.slice(0, 4);
  const explicitStart = string(config.start);
  const explicitEnd = string(config.end);
  const start = explicitStart || (firstIncluded && (!validDay(explicitEnd) || firstIncluded < explicitEnd)
    ? firstIncluded
    : `${(validDay(explicitEnd) ? explicitEnd : guessYear).slice(0, 4)}-01-01`);
  const end = explicitEnd || (lastIncluded && (!validDay(explicitStart) || dayAfter(lastIncluded) > explicitStart)
    ? dayAfter(lastIncluded)
    : `${Number((validDay(start) ? start : guessYear).slice(0, 4)) + 1}-01-01`);
  if (!validDay(start) || !validDay(end) || start >= end) throw new Error('Задайте начало и конец периода в формате ГГГГ-ММ-ДД. Конец должен быть позже начала.');
  const months = createMonths(start, end);
  const monthIndices = new Map(months.map(({ key }, i) => [key, i]));
  const monthCount = months.length;
  const formatMap = Object.fromEntries(Object.keys(formats).map((key) => [key, newFormat(monthCount)]));
  const dayCounts = new Map(), dayStarts = new Map(), actors = new Map(), pairs = new Map(), replyTargets = new Map(), reactionTargets = new Map();
  const first = new Set(), firstEarly = new Set(), heat = Array(168).fill(0), sizes = [], seenDelays = new Set();
  const emoji = new Map(), emojiCombos = new Map(), phraseMap = new Map(), wordsMap = new Map(), domains = new Map(), editorialWords = new Map();
  const wordCounts = new Map();
  const profileWords = new Set([...latestNames.values()].flatMap(({name}) => name.toLowerCase().match(tokens) || []));
  const dictionary = config.dictionary || defaultDictionary;
  const countSwear = config.showSwear !== false;
  const matchSwearHits = countSwear ? swearHits(dictionary) : () => [];
  const sensitiveWord = countSwear ? (value) => matchSwearHits(value).map((h) => h.label) : swearMatcher(dictionary);
  const shortLength = Number.isInteger(config.shortLength) && config.shortLength > 0 ? config.shortLength : 35;
  const minShare = Number.isInteger(config.rateMin) && config.rateMin > 0 ? config.rateMin : 30;
  const cutoff = Math.max(1, Number(config.awardMin) || 5);
  const checkedSwear = new Set(names(config.checkedSwear));
  const publicMode = mode === 'protected';
  const limitPhrase = Math.max(5, Number(config.phraseMin) || 5);
  const approvedWords = list(config.words).filter((entry) => entry?.approved === true && string(entry.value) && !names(entry.authors).some((key) => skipped.has(key)));
  const allowedTokens = new Set(approvedWords.map((entry) => string(entry.value).toLowerCase()));
  const approvedRecords = new Map(list(config.recordQuotes).filter((entry) => entry?.approved === true && idOf(entry.id)).map((entry) => [idOf(entry.id),string(entry.quote)]));
  const hiddenMessages = new Set(list(config.hideMessages).map((entry) => idOf(entry)).filter(Boolean));
  const skipHighlight = (item) => {
    if (!item) return true;
    if (hiddenMessages.has(item.id)) return true;
    if (approvedRecords.has(item.id)) return false;
    return isSensitiveMessage(messageText(item.raw));
  };
  const examples = { month:new Map(), night:new Map(), hour:new Map(), emoji:new Map(), format:new Map(), word:new Map() };
  const sampleScore = (text, formatHint = '') => {
    const clean = text.trim();
    const len = Array.from(clean).length;
    const wordsCount = clean ? clean.split(/\s+/).length : 0;
    let score = 0;
    if (len >= 18 && len <= 105) score += 4;
    else if (len >= 10 && len <= 140) score += 2;
    else if (len > 0) score += 1;
    if (wordsCount >= 3) score += 2;
    if (formatHint) score += 1;
    return score;
  };
  const remember = (kind,key,id,score = 1) => {
    const prevSample = examples[kind].get(key);
    if (!prevSample || score > prevSample.score) examples[kind].set(key,{ id, score });
  };
  const maxAuthors = new Set(messageHistory.filter((m) => m.type === 'person' && !skipped.has(m.key)).map((m) => m.key));
  let prev = null, prevPerson = null, run = 0, longestGap = null, textCount = 0, tokenCount = 0, swear = 0, swearMessages = 0, reactions = 0, reactionCoverage = 0, edited = 0, maxPoll = null;
  const swearFamilies = new Map();
  const swearWords = new Map();
  const forumCounts = new Map();
  const renameMap = new Map();
  if (config.rename && typeof config.rename === 'object' && !Array.isArray(config.rename)) {
    for (const [from, to] of Object.entries(config.rename)) {
      const k = normPersonName(from);
      const v = string(to);
      if (k && v) renameMap.set(k, v);
    }
  }
  const firstNameOnly = config.firstNameOnly === true;
  function getActor(key, type) {
    if (actors.has(key)) return actors.get(key);
    const alias = string(own(config.aliases, key));
    const special = { unknown: 'Автор неизвестен', bot: 'Бот', channel: 'Канал' };
    const label = type === 'person' ? `Участник ${actors.size + 1}` : special[type];
    const latest = latestNames.get(key)?.name || '';
    const renamed = !publicMode && type === 'person' && latest ? (renameMap.get(normPersonName(latest)) || '') : '';
    let resolved = alias || renamed || (publicMode ? label : latest || label);
    if (type === 'person' && !alias && !renamed && !publicMode && firstNameOnly && latest) {
      const firstToken = latest.trim().split(/\s+/)[0];
      if (firstToken) resolved = firstToken;
    }
    const name = type === 'unknown' ? label : resolved;
    const actor = actorStats(name.slice(0, 90), `p${actors.size + 1}`, type, actors.size % 10, monthCount, Number(own(config.participationDays, key)) || 0);
    actors.set(key, actor);
    return actor;
  }
  for (const m of history) {
    const { key: date, h } = zoned(m.time);
    if (date < start || date >= end) continue;
    if (m.raw.type === 'service') {
      issues.service++;
      if (!publicMode) {
        const action = string(m.raw.action) || 'other';
        issues.services[action] = (own(issues.services, action) || 0) + 1;
      }
      continue;
    }
    if (skipped.has(m.key)) { issues.excluded++; continue; }
    issues.unique++;
    if (m.type === 'unknown') issues.unknown++;
    const monthIndex = monthIndices.get(monthOf(date));
    const month = months[monthIndex];
    const weekday = (new Date(date).getUTCDay() + 6) % 7;
    const cell = weekday * 24 + h;
    const early = h >= 5 && h <= 8;
    const night = h >= 23 || h < 5;
    const a = getActor(m.key, m.type);
    a.count++;
    a.daysSet.add(date);
    a.heat[cell]++;
    a.monthly[monthIndex]++;
    if (early) a.early++;
    if (night) a.night++;
    if (m.type === 'person') {
      if (!first.has(date)) { first.add(date); a.opens++; }
      if (early && !firstEarly.has(date)) { firstEarly.add(date); a.opensEarly++; }
      if (prevPerson && m.time - prevPerson.time >= 6 * hour) a.afterSilence++;
      prevPerson = m;
      if (a.last !== null) a.gapDays = Math.max(a.gapDays, Math.floor((m.time - a.last) / day));
      a.last = m.time;
    }
    if (prev && (!longestGap || m.time - prev.time > longestGap.ms)) longestGap = { ms: m.time - prev.time, before: prev.date, after: date };
    add(dayCounts, date);
    if (!dayStarts.has(date) && !skipHighlight(m)) dayStarts.set(date, m);
    add(month.days, date);
    if (m.type === 'person') add(month.people, a.id);
    month.count++;
    heat[cell]++;
    const raw = m.raw;
    const explicitTopic = idOf(raw.topic_id ?? raw.message_thread_id);
    const topReply = idOf(raw.reply_to_top_id);
    const forumTopic = explicitTopic || (topics.has(topReply) ? topReply : '');
    if (forumTopic) add(forumCounts,forumTopic);
    const forwarded = Boolean(raw.forwarded_from || raw.forwarded_from_id || raw.forward_from || raw.forward_from_id);
    const text = forwarded ? '' : messageText(raw);
    const sample = m.type === 'person' && !forwarded && !skipHighlight(m) && (!publicMode || approvedRecords.get(m.id));
    const length = Array.from(text).length;
    const short = m.type === 'person' && length > 0 && length <= shortLength;
    run = short && prev?.short && prev.key === m.key && m.time - prev.time <= 60000 ? run + 1 : Number(short);
    if (run === 3) a.bursts++;
    prev = { ...m, short, date };
    if (text) {
      const score = sample ? sampleScore(text) : 0;
      if (sample) {
        remember('month',month.key,m.id,score);
        remember('hour',h,m.id,score);
        if (night) remember('night',a.id,m.id,score);
      }
      a.textCount++;
      a.lengths.push(length);
      textCount++;
      sizes.push(length);
      const hits = matchSwearHits(text);
      if (hits.length) {
        a.swear += hits.length;
        a.swearMessages++;
        swear += hits.length;
        swearMessages++;
        for (const { label, token } of hits) {
          add(swearFamilies, label);
          let entry = swearWords.get(token);
          if (!entry) {
            entry = { count: 0, family: label, authors: new Map() };
            swearWords.set(token, entry);
          }
          entry.count++;
          if (m.type === 'person') add(entry.authors, a.id);
        }
      }
      const symbols = text.match(emojiMatcher) || [];
      for (const symbol of symbols) {
        add(emoji,symbol);
        if (sample && (!publicMode || approvedRecords.get(m.id).includes(symbol))) remember('emoji',symbol,m.id,score);
      }
      for (let i = 0; i + 1 < symbols.length; i++) add(emojiCombos, `${symbols[i]}${symbols[i + 1]}`);
      for (const token of text.toLowerCase().normalize('NFC').match(tokens) || []) {
        if (!/\p{L}/u.test(token)) continue;
        tokenCount++;
        if (m.type !== 'person' || !/^\p{L}{3,32}$/u.test(token) || commonWords.has(token) || profileWords.has(token) ||
            publicMode && !allowedTokens.has(token)) continue;
        let word = wordCounts.get(token);
        if (!word) {
          if (sensitiveWord(token).length) continue;
          word = { count:0, first:a.id, shared:false };
          wordCounts.set(token,word);
        }
        word.count++;
        if (word.first !== a.id) word.shared = true;
        if (sample && (!publicMode || (approvedRecords.get(m.id).toLowerCase().normalize('NFC').match(tokens) || []).includes(token))) {
          remember('word',token,m.id,score);
        }
      }
      if (suggestions) {
        const words = text.toLowerCase().match(letters) || [];
        for (const word of new Set(words)) {
          if (word.length >= 3 && !STOP.has(word)) {
            if (!wordsMap.has(word)) wordsMap.set(word, new Map());
            add(wordsMap.get(word), m.key);
          }
        }
        const uniquePhrases = new Set();
        for (let i = 0; i < words.length; i++) {
          for (let n = 2; n <= 5 && i + n <= words.length; n++) {
            const slice = words.slice(i, i + n);
            if (slice.every((word) => STOP.has(word))) continue;
            uniquePhrases.add(slice.join(' '));
          }
        }
        for (const phrase of uniquePhrases) {
          if (!phraseMap.has(phrase)) phraseMap.set(phrase, new Map());
          add(phraseMap.get(phrase), m.key);
        }
      }
      for (const entry of approvedWords) {
        const phrase = string(entry.value).toLowerCase();
        if (phrase.length > 100) continue;
        const haystack = ` ${(text.toLowerCase().match(letters) || []).join(' ')} `;
        if (!haystack.includes(` ${phrase} `)) continue;
        if (!editorialWords.has(phrase)) editorialWords.set(phrase, { count: 0, authors: new Map(), monthly: Array(monthCount).fill(0) });
        const word = editorialWords.get(phrase);
        word.count++;
        word.monthly[monthIndex]++;
        add(word.authors, a.id);
      }
    }
    if (suggestions && !forwarded) {
      const urls = textSegments(raw).flatMap((chunk) => typeof chunk === 'string' ? chunk.match(/https?:\/\/[^\s]+/giu) || [] : [chunk?.href || chunk?.text || ''].filter((value) => typeof value === 'string'));
      for (const value of urls) {
        if (!safeLink.test(value)) continue;
        try { add(domains, new URL(value).hostname.replace(/^www\./, '')); } catch { /* malformed URL */ }
      }
    }
    for (const f of attachments(raw, forwarded)) {
      if (sample && quizFormats.includes(f)) {
        const formatScore = sampleScore(text, string(raw.sticker_emoji).match(emojiMatcher)?.[0] || '');
        remember('format',f,m.id,formatScore);
      }
      const aggregate = formatMap[f];
      if (!a.formats[f]) a.formats[f] = { count: 0, covered: 0, duration: 0 };
      const personal = a.formats[f];
      personal.count++;
      aggregate.count++;
      aggregate.monthly[monthIndex]++;
      aggregate.authors.set(a.id, personal);
      if (f === 'voice' || f === 'round') {
        const duration = durationOf(raw);
        if (duration === null) issues.withoutDuration++;
        else {
          aggregate.durations.push(duration);
          aggregate.covered++;
          aggregate.monthlyDuration[monthIndex] += duration;
          personal.duration += duration;
          personal.covered++;
        }
      }
      if (f === 'sticker' || f === 'gif') {
        const path = mediaPath(raw.file);
        const candidate = raw.file_id ?? raw.document_id;
        const symbol = string(raw.sticker_emoji).match(emojiMatcher)?.[0];
        if (symbol) add(aggregate.emojis, symbol);
        const mapped = string(own(f === 'sticker' ? config.stickerFiles : config.gifFiles,raw.file));
        const telegram = typeof candidate === 'number' ? idOf(candidate) : string(candidate);
        const hash = mediaHashes?.get(path);
        const identifier = mapped ? `map:${mapped}` : telegram ? `id:${telegram}` : hash ? `sha:${hash}` : path && `path:${path}`;
        if (identifier) {
          const item = aggregate.identifiers.get(identifier) || { count:0, date, symbol:'', path:'' };
          item.count++;
          item.symbol ||= symbol || '';
          if (!publicMode && path && (!mediaHashes || hash)) item.path ||= path;
          aggregate.identifiers.set(identifier,item);
        }
      }
    }
    if (raw.edited_unixtime || raw.edited) edited++;
    if (Array.isArray(raw.reactions)) {
      reactionCoverage++;
      const count = raw.reactions.reduce((sum, item) => sum + (Number.isSafeInteger(item?.count) && item.count > 0 ? item.count : 0), 0);
      reactions += count;
      if (count) reactionTargets.set(m.id,count);
    }
    if (Number.isInteger(raw.poll?.total_voters) && raw.poll.total_voters >= 0 && (!maxPoll || raw.poll.total_voters > maxPoll.voters)) maxPoll = { date, voters: raw.poll.total_voters };
    const reply = idOf(raw.reply_to_message_id);
    if (!reply) continue;
    issues.replies++;
    const base = all.get(reply);
    if (topics.has(reply) || (reply === idOf(raw.reply_to_top_id) && raw.reply_to_topic_only === true)) { issues.topic++; continue; }
    if (!base) { issues.missing++; continue; }
    issues.resolved++;
    if (base.key === m.key) { issues.self++; continue; }
    if (base.type !== 'person' || m.type !== 'person' || skipped.has(base.key) || base.raw.type !== 'message') { issues.specialReplies++; continue; }
    const pairKey = [m.key, base.key].sort().join('/');
    if (!pairs.has(pairKey)) {
      const [x, y] = pairKey.split('/');
      pairs.set(pairKey, { x, y, ab: 0, ba: 0, count: 0, abMonths: Array(monthCount).fill(0), baMonths: Array(monthCount).fill(0) });
    }
    const pair = pairs.get(pairKey);
    if (!actors.has(base.key)) getActor(base.key, base.type);
    const dir = pair.x === m.key ? 'ab' : 'ba';
    pair[dir]++;
    pair.count++;
    pair[`${dir}Months`][monthIndex]++;
    add(replyTargets, reply);
    if (Number.isFinite(base.time) && m.time >= base.time) {
      const delayKey = `${m.key}/${reply}`;
      if (!seenDelays.has(delayKey)) {
        seenDelays.add(delayKey);
        a.delays.push((m.time - base.time) / 1000);
      }
    }
  }

  const people = [...actors.values()].filter((actor) => actor.type === 'person' && actor.count);
  const pairList = [];
  let outsideReplies = 0;
  for (const pair of pairs.values()) {
    const a = actors.get(pair.x), b = actors.get(pair.y);
    if (!a || !b) { outsideReplies += pair.count; continue; }
    a.sent += pair.ab;
    a.received += pair.ba;
    b.sent += pair.ba;
    b.received += pair.ab;
    a.contactSet.add(b.id);
    b.contactSet.add(a.id);
    const { x, y, ...values } = pair;
    pairList.push({ ...values, id: `${a.id}-${b.id}`, a: a.id, b: b.id, mutual: pair.count >= 10 ? Math.min(pair.ab, pair.ba) / Math.max(pair.ab, pair.ba) : null });
  }
  pairList.sort((a, b) => b.count - a.count);
  const dayKeys = [...dayCounts.keys()].sort();
  let streak = 0, current = 0, previous = -Infinity;
  for (const key of dayKeys) {
    const timestamp = Date.parse(key);
    current = timestamp - previous === day ? current + 1 : 1;
    streak = Math.max(streak, current);
    previous = timestamp;
  }
  const weekdays = [0, 0], byWeekdays = [0, 0];
  for (let t = Date.parse(start); t < Date.parse(end); t += day) {
    const d = new Date(t);
    const category = [0, 6].includes(d.getUTCDay()) ? 1 : 0;
    weekdays[category]++;
    byWeekdays[category] += dayCounts.get(d.toISOString().slice(0, 10)) || 0;
  }

  const awardNames = { ...defaultAwards, ...(config.awards || {}) };
  const awards = [];
  const personWinner = (key, valueOf, min = cutoff, filter = () => true, basis = '') => {
    if (!string(awardNames[key])) return;
    const result = winners(people.filter(filter).map((person) => [person.id, valueOf(person)]));
    if (result.value >= min) awards.push({ key, title: awardNames[key], basis, ...result });
  };
  personWinner('total', (a) => a.count);
  personWinner('early', (a) => a.early);
  personWinner('night', (a) => a.night);
  const editorMin = Math.max(10,cutoff);
  personWinner('editor', (a) => median(a.lengths), 1, (a) => a.textCount >= editorMin, `По медианной длине авторского текста, от ${editorMin} текстовых сообщений.`);
  personWinner('photo', (a) => a.formats.photo?.count || 0);
  personWinner('director', (a) => (a.formats.video?.count || 0) + (a.formats.round?.count || 0));
  if (string(awardNames.replyShare)) {
    const replied = new Map();
    for (const id of replyTargets.keys()) {
      const base = all.get(id);
      if (!Number.isFinite(base.time)) continue;
      const date = zoned(base.time).key;
      if (date >= start && date < end) add(replied,base.key);
    }
    const eligible = new Map([...actors].filter(([,a]) => a.type === 'person' && a.count));
    const ceiling = median(people.map((a) => a.count));
    const candidates = [...eligible].flatMap(([key,a]) => {
      const count = replied.get(key) || 0;
      return a.count >= minShare && a.count <= ceiling && count >= cutoff ? [[a.id,count/a.count]] : [];
    });
    const result = winners(candidates);
    if (result.ids.length) awards.push({ key:'replyShare', title:awardNames.replyShare,
      basis:`По доле сообщений с прямым ответом. Учитываются участники от ${minShare} сообщений до медианы активности чата, с ответами хотя бы на ${cutoff} сообщений.`, ...result });
  }
  personWinner('opensEarly', (a) => a.opensEarly);
  personWinner('sticker', (a) => a.formats.sticker?.count || 0);
  personWinner('stickerShare', (a) => (a.formats.sticker?.count || 0) / a.count, Number.EPSILON, (a) => a.count >= minShare && (a.formats.sticker?.count || 0) >= cutoff);
  const voice = formatMap.voice;
  const voiceFull = voice.count > 0 && voice.covered === voice.count;
  personWinner('voice', (a) => a.formats.voice?.[voiceFull ? 'duration' : 'count'] || 0, voiceFull ? 1 : cutoff, (a) => (a.formats.voice?.count || 0) >= cutoff, voiceFull ? 'по сумме длительности' : 'по числу голосовых');
  personWinner('round', (a) => a.formats.round?.count || 0);
  personWinner('bursts', (a) => a.bursts);
  personWinner('afterSilence', (a) => a.afterSilence);
  if (countSwear) {
    const candidate = winners(people.map((a) => [a.id, a.swear]));
    if (candidate.ids.every((id) => [...actors].some(([key, a]) => a.id === id && checkedSwear.has(key)))) personWinner('swear', (a) => a.swear);
  }
  const cameos = people.filter((p) => p.participation >= 30);
  const cameo = cameos.length ? Math.min(...cameos.map((p) => p.count)) : 0;
  if (cameo && string(awardNames.cameo)) awards.push({ key: 'cameo', title: awardNames.cameo, value: cameo, ids: cameos.filter((a) => a.count === cameo).map((a) => a.id) });
  const mutual = pairList.filter((pair) => pair.ab && pair.ba);
  if (mutual[0]?.count >= cutoff && string(awardNames.pair)) awards.push({ key: 'pair', title: awardNames.pair, value: mutual[0].count, pairs: mutual.filter((p) => p.count === mutual[0].count).map((p) => p.id) });
  const peak = highestDay(dayCounts);
  if (peak && peak.count >= cutoff && string(awardNames.peak)) awards.push({ key: 'peak', title: awardNames.peak, value: peak.count, dates: peak.ties });

  const words = approvedWords.flatMap((entry) => {
    const value = string(entry?.value).toLowerCase();
    const counts = editorialWords.get(value);
    if (!counts || entry.approved !== true) return [];
    if (value.includes(' ') && (counts.count < limitPhrase || counts.authors.size < 2)) return [];
    return [{ value, caption: string(entry.caption).slice(0, 250), count: counts.count, monthly: counts.monthly, authors: sorted(counts.authors) }];
  }).sort((a, b) => b.count - a.count);

  const localFindings = suggestions && !publicMode ? {
    phrases: [...phraseMap].map(([value, counts]) => ({ value, count: [...counts.values()].reduce((a, b) => a + b, 0), authors: counts.size }))
      .filter((entry) => entry.count >= limitPhrase && entry.authors >= 2).sort((a, b) => b.count - a.count).slice(0, 20),
    words: [...wordsMap].flatMap(([value, counts]) => [...counts].flatMap(([key, count]) => {
      const actor = actors.get(key);
      const rest = textCount - actor.textCount;
      const others = [...counts.values()].reduce((a, b) => a + b, 0) - count;
      const rate = count / actor.textCount;
      return count >= 5 && actor.textCount >= minShare && rest >= minShare && rate > 2 * others / rest ? [{ value, author: actor.name, count, rate: rate * 100, otherRate: others / rest * 100 }] : [];
    })).sort((a, b) => b.count - a.count).slice(0, 20),
    spikes: sorted(dayCounts).slice(0, 10),
    threads: sorted(replyTargets).slice(0, 5).map(([id, count]) => ({ id, count })),
    domains: sorted(domains).slice(0, 12),
    stickers: sorted([...formatMap.sticker.identifiers].map(([key,item]) => [key,item.count])).slice(0, 12),
  } : null;

  const coverageAlert = maxAuthors.size < 2 || /^public_(?:group|supergroup|channel)$/.test(input.type);
  const coverage = { partial: coverageAlert && config.reviewedCoverage !== true, confirmed: config.reviewedCoverage === true, type: input.type };
  if (publicMode && (!coverage.confirmed || coverageAlert && maxAuthors.size < 2)) throw new Error('Для закрытой сборки нужна проверенная полнота истории группы и сообщения нескольких участников. Проверьте выгрузку и задайте reviewedCoverage в настройках.');
  const cleanAuthors = [...actors.values()].map(({ daysSet, contactSet, lengths, delays, last, participation, ...a }) => ({
    ...a, days: daysSet.size, contacts: contactSet.size, medianLength: median(lengths), delayCoverage: delays.length, medianReply: delays.length >= 10 ? median(delays) : null,
    gapDays: a.gapDays >= 30 ? a.gapDays : null,
  })).sort((a, b) => b.count - a.count);
  // Keep distinct display labels when independent accounts have the same shown name.
  const labelsSeen = new Map();
  for (const actor of cleanAuthors) {
    const index = (labelsSeen.get(actor.name) || 0) + 1;
    labelsSeen.set(actor.name, index);
    if (index > 1) actor.name += ` (${index})`;
  }
  const approvedMoments = approved(config, dayCounts, actors, start, end, publicMode);
  const evidence = (item,stamp,focus = '',limit = 140,selectedFormat = '') => {
    const raw = item.raw;
    const isForward = Boolean(raw.forwarded_from || raw.forwarded_from_id || raw.forward_from || raw.forward_from_id);
    const text = (publicMode ? approvedRecords.get(item.id) || '' : isForward ? '' : messageText(raw))
      .replace(/\s+/gu,' ').trim().normalize('NFC');
    const index = focus ? text.toLowerCase().indexOf(focus.toLowerCase()) : -1;
    const before = index < 0 ? 0 : Array.from(text.slice(0,index)).length;
    const chars = Array.from(text);
    const start = index < 0 || before < limit-16 ? 0 : Math.min(Math.max(0,chars.length-limit),Math.max(0,before-32));
    const format = selectedFormat || [...attachments(raw,isForward)].find((key) => key !== 'link') || '';
    return { author:actors.get(item.key)?.id || '',stamp, quote:chars.slice(start,start+limit).join(''),
      clipped:start+limit < chars.length, ...(start ? { croppedStart:true } : {}),format,
      ...(format === 'sticker' && string(raw.sticker_emoji).match(emojiMatcher)?.[0] ? { symbol:string(raw.sticker_emoji).match(emojiMatcher)[0] } : {}) };
  };
  const messageRecord = (targets) => {
    let count = 0, ties = 0;
    const entries = [];
    for (const [id,value] of sorted(targets)) {
      const item = all.get(id);
      if (!Number.isFinite(item.time) || skipHighlight(item)) continue;
      const stamp = zoned(item.time).iso.slice(0,16);
      if (stamp.slice(0,10) < start || stamp.slice(0,10) >= end) continue;
      if (count && value < count) break;
      count = value;
      ties++;
      if (entries.length >= 5) continue;
      entries.push(evidence(item,stamp));
    }
    return count ? { count, ties, entries } : null;
  };
  const topWords = [...wordCounts].filter(([,word]) => word.count >= 3 && word.shared)
    .map(([word,item]) => [word,item.count]).sort((a,b) => b[1]-a[1] || a[0].localeCompare(b[0],'ru')).slice(0,12);
  const quizKeys = [
    ['month',[...months].sort((a,b) => b.count-a.count)[0]?.key],
    ['night',[...people].sort((a,b) => b.night-a.night)[0]?.id],
    ['hour',sorted(Array.from({length:24},(_,h) => [h,heat.filter((_,i) => i%24 === h).reduce((a,b) => a+b,0)]))[0][0]],
    ['emoji',sorted(emoji)[0]?.[0]],
    ['format',[...quizFormats].sort((a,b) => formatMap[b].count-formatMap[a].count)[0]],
    ['word',topWords[0]?.[0]],
  ];
  const quizExamples = Object.fromEntries(quizKeys.flatMap(([kind,key]) => {
    const id = examples[kind].get(key)?.id;
    if (!id) return [];
    const item = all.get(id);
    const focus = kind === 'emoji' || kind === 'word' ? key : '';
    return [[kind,{ key:String(key), ...evidence(item,zoned(item.time).iso.slice(0,16),focus,108,kind === 'format' ? key : '') }]];
  }));
  const dateThrough = new Date(Date.parse(`${end}T00:00:00Z`) - day).toISOString().slice(0, 10);
  const reportYear = start.slice(0, 4) === dateThrough.slice(0, 4) ? start.slice(0, 4) : `${start.slice(0, 4)}–${dateThrough.slice(0, 4)}`;
  const swearTopWords = countSwear && !publicMode ? [...swearWords.entries()]
    .map(([word, info]) => {
      const byAuthor = sorted(info.authors);
      const topCount = byAuthor[0]?.[1] || 0;
      const topAuthors = topCount ? byAuthor.filter(([, c]) => c === topCount).map(([id]) => id) : [];
      return { word, count: info.count, family: info.family, authors: topAuthors, authorCount: topCount };
    })
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word, 'ru'))
    .slice(0, 12) : [];
  const peakStartItem = peak ? dayStarts.get(peak.key) : null;
  const peakStart = peakStartItem && (!publicMode || approvedRecords.has(peakStartItem.id))
    ? evidence(peakStartItem, zoned(peakStartItem.time).iso.slice(0, 16), '', 180)
    : null;
  const peakInfo = peak ? { ...peak, ...(peakStart ? { start: peakStart } : {}) } : null;
  const spanStart = Date.parse(`${start}T00:00:00Z`);
  const spanEnd = Math.max(spanStart + day, Date.parse(`${end}T00:00:00Z`));
  const timelineCandidates = (targets) => {
    const out = [];
    for (const [id, count] of sorted(targets)) {
      const item = all.get(id);
      if (!item || !Number.isFinite(item.time) || skipHighlight(item)) continue;
      if (publicMode && !approvedRecords.has(id)) continue;
      const stamp = zoned(item.time).iso.slice(0, 16);
      const dayKey = stamp.slice(0, 10);
      if (dayKey < start || dayKey >= end) continue;
      out.push({ id, item, count, stamp, month: stamp.slice(0, 7), dayKey });
    }
    return out;
  };
  const pickSpread = (candidates, limit = 8) => {
    const picked = [];
    const seenIds = new Set();
    const seenMonths = new Set();
    const seenDays = new Set();
    const take = (entry) => {
      picked.push(entry);
      seenIds.add(entry.id);
      seenMonths.add(entry.month);
      seenDays.add(entry.dayKey);
    };
    for (const c of candidates) {
      if (picked.length >= 3) break;
      take(c);
    }
    for (const c of candidates) {
      if (picked.length >= limit) break;
      if (seenIds.has(c.id) || seenMonths.has(c.month)) continue;
      take(c);
    }
    for (const c of candidates) {
      if (picked.length >= limit) break;
      if (seenIds.has(c.id) || seenDays.has(c.dayKey)) continue;
      take(c);
    }
    for (const c of candidates) {
      if (picked.length >= limit) break;
      if (seenIds.has(c.id)) continue;
      take(c);
    }
    return picked;
  };
  const timelineMerged = new Map();
  for (const [kind, listOf] of [['reaction', pickSpread(timelineCandidates(reactionTargets), 8)], ['reply', pickSpread(timelineCandidates(replyTargets), 8)]]) {
    for (const entry of listOf) {
      const existing = timelineMerged.get(entry.id);
      if (existing) existing.kinds.add(kind);
      else timelineMerged.set(entry.id, { ...entry, kinds: new Set([kind]), reactions: reactionTargets.get(entry.id) || 0, replies: replyTargets.get(entry.id) || 0 });
    }
  }
  const timeline = [...timelineMerged.values()]
    .sort((a, b) => a.item.time - b.item.time || a.stamp.localeCompare(b.stamp))
    .map(({ item, stamp, dayKey, kinds, reactions: reactCount, replies: replyCount }) => {
      const mins = Number(stamp.slice(11, 13)) * 60 + Number(stamp.slice(14, 16));
      const pos = Math.round(Math.max(0, Math.min(1, ((Date.parse(`${dayKey}T00:00:00Z`) + mins * 60000) - spanStart) / (spanEnd - spanStart))) * 10000) / 10000;
      const kind = kinds.has('reaction') && kinds.has('reply') ? 'both' : kinds.has('reaction') ? 'reaction' : 'reply';
      return { pos, kind, reactions: reactCount, replies: replyCount, ...evidence(item, stamp, '', 170) };
    });
  const report = {
    version: 1, mode, chat: (string(config.title) || (publicMode ? 'Итоги чата' : string(input.name)) || 'Итоги чата').slice(0, 120),
    year: reportYear, start, end, dateThrough, timezone: zone,
    narration: string(config.narration).slice(0, 200),
    total: issues.unique, people: people.length, activeDays: dayCounts.size, peak: peakInfo, streak, longestGap,
    daily: [...dayCounts], medianLength: median(sizes), month: months.map(({ key, count, people, days }) => ({ key, count, leaders: sorted(people).slice(0, 3), peak: highestDay(days) })),
    heat, weekdays: weekdays.map((count, i) => count ? byWeekdays[i] / count : null), minShare, shortLength,
    coverage, authors: cleanAuthors,
    reply: { pairs: pairList, replies: issues.replies, resolved: issues.resolved, topic: issues.topic, self: issues.self, missing: issues.missing, excluded: issues.specialReplies, outside: outsideReplies, biggestThread: sorted(replyTargets)[0]?.[1] || null },
    formats: Object.fromEntries(Object.entries(formatMap).map(([key, f]) => [key, { count: f.count, monthly: f.monthly, monthlyDuration: f.monthlyDuration,
      coverage: ['voice', 'round'].includes(key) ? f.covered : null, duration: f.durations.length ? f.durations.reduce((a, b) => a + b, 0) : null,
      median: median(f.durations), longest: f.durations.length ? f.durations.reduce((max, value) => Math.max(max, value), 0) : null, lengths: [...f.durations].sort((a, b) => b - a).slice(0, 3),
      emoji: sorted(f.emojis).slice(0, 8), verifiedTop: f.identifiers.size ? [mediaRecord(f).count] : [] }])),
    records: { reaction:messageRecord(reactionTargets), reply:messageRecord(replyTargets), gif:mediaRecord(formatMap.gif), sticker:mediaRecord(formatMap.sticker) },
    timeline,
    quizExamples,
    language: { textCount, tokenCount, topWords, emoji: sorted(emoji).slice(0, 10), combos: sorted(emojiCombos).slice(0, 5), words,
      swear: countSwear ? { total: swear, messages: swearMessages, rules: dictionary.rules, exceptions: dictionary.exceptions || [], families: sorted(swearFamilies), topWords: swearTopWords } : null },
    moments: approvedMoments, awards, extra: { reactions, reactionCoverage, edited, maxPoll, topics: topics.size, forum: sorted(forumCounts).map(([,count]) => count) },
  };
  if (!publicMode) report.diagnostics = { ...issues, suggestions: localFindings };
  return report;
}
