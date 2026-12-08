import { formats } from './rules.mjs';
import { avatar, awardPreview, chapters, dateLabel, duration, e, formatIcon, icon, messages, monthLabel, n, named, nominations, pct, periodLabel, personal, personalCard, personalCardBack, plural, shortMonth, sourceMessage, summaryStats, timelineActivity, timelineItems, timelineTicks } from './ui.mjs';
import { graphPairs, quizContent } from './views.mjs';

export const hasCover = (r) => r.mode === 'demo' || r.cover === true ||
  r.mode === 'local' && r.cover !== false && /родня/iu.test(r.chat);
export const storyThemesById = {
  cover: { paper:'#1b1b1b', ink:'#fcf5e8', muted:'#eee9fc', accent:'#e5ff83', graphic:'#b994ff', tile:'#292235' },
  numbers: { paper:'#1b1b1b', ink:'#faf6ff', muted:'#eae2f4', accent:'#a4f5f1', graphic:'#ff7baf', tile:'#24272c' },
  people: { paper:'#1b1b1b', ink:'#fff4ff', muted:'#eedbea', accent:'#ffc0e8', graphic:'#db8ddb', tile:'#322538' },
  shifts: { paper:'#1b1b1b', ink:'#faf4ff', muted:'#e9e1fa', accent:'#d0c0ff', graphic:'#a984ee', tile:'#2c2543' },
  formats: { paper:'#1b1b1b', ink:'#fff3ee', muted:'#efe0e0', accent:'#ffc99f', graphic:'#f6819c', tile:'#342831' },
  words: { paper:'#1b1b1b', ink:'#f8ffed', muted:'#e5f3df', accent:'#c8f49c', graphic:'#8fe8c8', tile:'#233329' },
  swear: { paper:'#1b1b1b', ink:'#fff5f0', muted:'#f5dad0', accent:'#ff9f6e', graphic:'#ff5c7c', tile:'#381e24' },
  'swear-words': { paper:'#1b1b1b', ink:'#fff5f2', muted:'#f5d8d0', accent:'#ffae73', graphic:'#ff6884', tile:'#331d24' },
  network: { paper:'#1b1b1b', ink:'#effeff', muted:'#d4f4f3', accent:'#a5efdc', graphic:'#b398f9', tile:'#1d3532' },
  timeline: { paper:'#1b1b1b', ink:'#fbf6ff', muted:'#e4dcf5', accent:'#ffcf7a', graphic:'#ff7aa8', tile:'#262038' },
  moments: { paper:'#1b1b1b', ink:'#fff5ed', muted:'#f3ded6', accent:'#ffd1a8', graphic:'#d68ade', tile:'#38272d' },
  awards: { paper:'#1b1b1b', ink:'#fff6ea', muted:'#f2e4e6', accent:'#ffdc95', graphic:'#fa95be', tile:'#372937' },
  quiz: { paper:'#1b1b1b', ink:'#faf4ff', muted:'#eee7ff', accent:'#fff092', graphic:'#ab85ff', tile:'#2d2443' },
  card: { paper:'#1b1b1b', ink:'#fcf8ff', muted:'#eee4f2', accent:'#e8fff4', graphic:'#ef98c9', tile:'#2d273b' },
  summary: { paper:'#1b1b1b', ink:'#fffaeb', muted:'#f3ebd8', accent:'#ecff9c', graphic:'#b597fb', tile:'#242638' },
};
export const storyThemes = chapters.map(([id]) => storyThemesById[id]);

const baseBackdrops = { cover:0, numbers:1, people:2, shifts:3, formats:4, words:5, swear:'format-voice', 'swear-words':'moment-4', network:6, timeline:'moment-5', moments:7, awards:8, quiz:9, card:10, summary:11 };

export function storyBackdropKey(index,r,s,collection = false) {
  const chapter = chapters[index][0];
  if (chapter === 'formats' && s.format !== 'sticker') return `format-${s.format}`;
  if (chapter === 'moments' && s.moment > 0) return `moment-${(s.moment-1)%5+1}`;
  if (chapter === 'awards' && !collection) {
    const key = nominations(r)[s.award]?.key;
    const records = { reaction:'award-total', reply:'award-replyShare', gif:'format-gif', sticker:'award-photo' };
    if (records[key]) return records[key];
    if (key && key !== 'night') return `award-${key}`;
  }
  return baseBackdrops[chapter] ?? 0;
}

const button = (action, value, label, cls, pressed) => `<button type="button" class="${cls}" data-action="${action}" data-value="${e(value)}"${pressed === undefined ? '' : ` aria-pressed="${pressed}"`}>${label}</button>`;
const eyebrow = (text) => `<p class="story-kicker">${e(text)}</p>`;
const heading = (text, cls = '') => `<h1 id="chapter-title" class="${cls}" tabindex="-1">${e(text)}</h1>`;
const figure = (number) => {
  const value = n(number);
  const cls = value.length > 6 ? 'story-number story-number-compact' : 'story-number';
  return `<h1 id="chapter-title" class="${cls} story-figure" tabindex="-1" aria-label="${value}" data-final="${value}"><span aria-hidden="true" data-tally="${number}">${value}</span></h1>`;
};
const note = (text) => `<p class="story-note">${e(text)}</p>`;
const fact = (value, label) => `<div class="story-fact"><strong${label === 'эмодзи № 1' ? ' class="emoji-glyph"' : ''}>${e(value)}</strong><span>${e(label)}</span></div>`;

function screen(id, body) {
  const theme = Object.entries(storyThemesById[id]).map(([key,color]) => `--story-${key}:${color}`).join(';');
  return `<article class="story story-${id}" style="${theme}" aria-labelledby="chapter-title">
    <div class="story-inner">${body}</div>
  </article>`;
}

function cover(r) {
  const visual = hasCover(r)
    ? '<img src="./assets/cover.jpg" width="640" height="640" alt="Новогодняя иллюстрация «Родня»" fetchpriority="high">'
    : '<div class="story-cover-empty" aria-hidden="true">✷</div>';
  return screen('cover', `<figure class="story-cover-art holo-card" data-holo="card" data-action="cover-spark" role="button" tabindex="0" aria-label="Интерактивная обложка — нажмите для эффекта">
    <div class="story-cover-media">${visual}<span class="holo-foil" aria-hidden="true"></span><span class="holo-glare" aria-hidden="true"></span><span class="holo-rim" aria-hidden="true"></span></div>
    <figcaption><span>${icon('spark',14)} Год в эфире</span><strong>${e(r.year)}</strong></figcaption>
  </figure>
  <div class="story-cover-copy">${eyebrow(r.chat)}
    <h1 id="chapter-title" tabindex="-1">Этот чат<br>пережил ещё<br><span>один год.</span></h1>
    <p class="story-deck">${e(r.narration || 'Сообщения, ночные смены и разговоры, из которых сложился этот год.')}</p>
    <p class="story-cover-period">${icon('calendar',15)} ${periodLabel(r)}</p>
    ${r.coverage.partial ? note('Выгрузка может охватывать только часть группы.') : ''}
  </div>`);
}

function numbers(r, s) {
  const volumes = r.month.map((month) => month.count);
  const max = Math.max(1,...volumes);
  const peakIdx = volumes.indexOf(max);
  const activeIdx = s.month >= 0 && s.month < r.month.length ? s.month : peakIdx;
  const active = r.month[activeIdx];
  const compactLabels = r.month.length <= 12;
  const caption = !r.peak ? 'В выбранном периоде сообщений нет.'
    : activeIdx === peakIdx
      ? `${monthLabel(active.key, r.year)} — пик года (${messages(active.count)}) · самый шумный день — ${dateLabel(r.peak.key)}`
      : `${monthLabel(active.key, r.year)} — ${messages(active.count)}${active.peak ? ` · пик месяца — ${dateLabel(active.peak.key)}` : ''}`;
  return screen('numbers', `<div class="story-head">${eyebrow('Год в цифрах')}
    ${figure(r.total)}<p class="story-lead">${plural(r.total,'сообщение','сообщения','сообщений')} за период</p>
  </div>
  ${r.month.length >= 2 && r.month.length <= 18 ? `<div class="story-bars" role="group" aria-label="Сообщения по месяцам" style="--story-bar-count:${r.month.length}">${r.month.map((m,i) => {
    const label = `${monthLabel(m.key, r.year)}: ${messages(m.count)}`;
    const letter = shortMonth[Number(m.key.slice(5, 7)) - 1][0].toUpperCase();
    return `<button type="button" class="story-bar-btn${m.count === max ? ' peak' : ''}" data-action="month" data-value="${i}" aria-pressed="${i === activeIdx}" aria-label="${e(label)}" title="${e(label)}" style="--story-bar:${Math.max(5, m.count/max*100)}%;--story-bar-order:${i}"><span class="story-bar-track"><i></i></span>${compactLabels ? `<small aria-hidden="true">${letter}</small>` : ''}</button>`;
  }).join('')}</div>` : ''}
  <div class="story-facts">${fact(n(r.people),plural(r.people,'автор','автора','авторов'))}${fact(n(r.activeDays),plural(r.activeDays,'активный день','активных дня','активных дней'))}</div>
  ${note(caption)}`);
}

function people(r) {
  const authors = personal(r);
  const lead = authors[0];
  if (!lead || r.coverage.partial) return screen('people', `${eyebrow('Участники')}${heading('Кто был в эфире')}${note(lead ? 'Список авторов доступен в подробностях.' : 'В этом периоде нет участников со стабильным ID.')}`);
  const top = authors.filter((a) => a.count === lead.count);
  const rankRow = (a, rank, max) => `<li style="--fill:${Math.round(a.count/max*100)}%">${button('open-card',a.id,`<span class="story-person-rank">${rank}</span>${avatar(a)}<span class="story-person-name">${e(a.name)}</span><strong>${n(a.count)}</strong>`,'story-person')}</li>`;
  if (top.length > 1) return screen('people', `${eyebrow('Главные голоса чата')}${heading('Ничья в эфире')}${note(`По ${messages(lead.count)} у ${n(top.length)} ${plural(top.length,'участника','участников','участников')}.`)}
    <ul class="story-ranking">${top.slice(0,3).map((a) => rankRow(a, 1, lead.count)).join('')}</ul>`);
  return screen('people', `<div class="story-head">${eyebrow('Главный голос чата')}${avatar(lead,'story-avatar')}
    ${heading(lead.name,'story-name')}<p class="story-lead"><strong>${n(lead.count)}</strong> ${plural(lead.count,'сообщение','сообщения','сообщений')}</p>
  </div>
  ${note(`${pct(lead.count/r.total)} всей переписки`)}
  <ul class="story-ranking">${authors.slice(1,3).map((a,i) => rankRow(a, i+2, lead.count)).join('')}</ul>
  ${button('open-card',lead.id,`Карточка лидера ${icon('arrow',16)}`,'story-pill-button')}`);
}

function shifts(r) {
  const night = r.authors.reduce((sum,a) => sum + a.night,0);
  const authors = personal(r);
  const first = (key) => [...authors].filter((a) => a[key]).sort((a,b) => b[key]-a[key]).slice(0,2);
  const shift = (key,label,glyph) => {
    const [head, second] = first(key);
    const name = !head || r.coverage.partial ? '—' : head[key] === second?.[key] ? 'Несколько лидеров' : head.name;
    return `<div class="story-fact story-shift"><span>${icon(glyph,17)} ${label}</span><strong>${e(name)}</strong></div>`;
  };
  return screen('shifts', `<div class="story-head">${eyebrow('Ночной эфир')}
    <button type="button" class="story-moon story-toy" data-action="toy-spark" data-value="moon" aria-label="Зажечь ночной эфир">${icon('moon',82)}</button>${figure(night)}
    <p class="story-lead">${plural(night,'сообщение','сообщения','сообщений')}, пока город спал</p></div>
    ${note('Ночная смена с 23:00 до 04:59')}
    <div class="story-facts">${shift('early','Лидер утренней смены','sun')}${shift('night','Лидер ночной смены','moon')}</div>`);
}

function media(r,s) {
  const f = r.formats[s.format];
  const byTime = s.formatDuration && f.coverage !== null;
  const count = byTime ? duration(f.duration) : n(f.count);
  const labelForms = {
    sticker: ['стикер отправили в чат', 'стикера отправили в чат', 'стикеров отправили в чат'],
    voice: ['голосовое записали', 'голосовых записали', 'голосовых записали'],
    round: ['кружок сняли в чате', 'кружка сняли в чате', 'кружков сняли в чате'],
    photo: ['фото отправили в чат', 'фото отправили в чат', 'фото отправили в чат'],
    gif: ['гифку отправили в чат', 'гифки отправили в чат', 'гифок отправили в чат'],
    video: ['видео отправили в чат', 'видео отправили в чат', 'видео отправили в чат'],
    audio: ['аудиофайл отправили в чат', 'аудиофайла отправили в чат', 'аудиофайлов отправили в чат'],
    document: ['документ отправили в чат', 'документа отправили в чат', 'документов отправили в чат'],
    poll: ['опрос устроили в чате', 'опроса устроили в чате', 'опросов устроили в чате'],
    link: ['сообщение со ссылкой', 'сообщения со ссылками', 'сообщений со ссылками'],
    forward: ['сообщение переслали в чат', 'сообщения переслали в чат', 'сообщений переслали в чат'],
  };
  const shortlist = ['sticker','voice','round'];
  if (!shortlist.includes(s.format)) shortlist.push(s.format);
  const shortlistMarkup = shortlist.map((key) => button('format',key,`${formatIcon(key,15)}<span>${e(formats[key][0])}</span>`,'story-chip',s.format === key)).join('');
  const supporting = byTime ? formats[s.format][0] : f.duration !== null
    ? `По известным записям — ${duration(f.duration)}`
    : `${pct(r.total ? f.count/r.total : 0)} всех сообщений`;
  return screen('formats', `<div class="story-head">${eyebrow('Стикеры, подкасты и кино')}
    <button type="button" class="story-format-mark story-toy" data-action="toy-spark" data-value="format" aria-label="Пульс формата: ${e(formats[s.format][0])}">${formatIcon(s.format,42)}</button>
    ${byTime ? heading(count,'story-number story-number-wide') : figure(f.count)}
    <p class="story-lead">${e(byTime ? (f.coverage ? `длительность известна для ${n(f.coverage)} из ${n(f.count)}` : formats[s.format][0]) : plural(f.count,...labelForms[s.format]))}</p>
  </div>
  ${note(supporting)}
  <div class="story-chips" aria-label="Формат">${shortlistMarkup}</div>`);
}

function words(r, s) {
  const phrase = r.language.words[0];
  const emojis = r.language.emoji.slice(0,4);
  const top = r.language.topWords || [];
  const comboBadge = s.emojiCombo > 1 ? `<span class="story-emoji-combo">×${n(s.emojiCombo)}</span>` : '';
  if (top.length) {
    const maxWord = top[0][1] || 1;
    return screen('words',`<div class="story-head">${eyebrow('Словарь чата')}
      ${heading('Самые частые слова','story-words-title')}</div>
      <ol class="story-word-rank">${top.slice(0,5).map(([word,count],i) => `<li style="--fill:${Math.round(count/maxWord*100)}%"><span class="story-word-idx">${String(i+1).padStart(2,'0')}</span><strong>${e(word)}</strong><span class="story-word-count">${n(count)}</span></li>`).join('')}</ol>
      ${emojis.length ? `<button type="button" class="story-emoji-cannon" data-action="emoji-pop" data-value="${e(emojis[0][0])}" aria-label="Запустить салют из эмодзи ${e(emojis[0][0])}"><span class="emoji-glyph">${e(emojis[0][0])}</span><span>Самый частый эмодзи</span>${comboBadge}</button>` : ''}`);
  }
  return screen('words', `${eyebrow('Словарь чата')}
    ${heading(phrase ? `«${phrase.value}»` : emojis.length ? emojis[0][0] : 'Слова года','story-quote')}
    <p class="story-lead">${phrase ? `в ${n(phrase.count)} сообщениях` : emojis.length ? 'самый частый эмодзи' : 'утверждённых фраз пока нет'}</p>
    ${phrase?.caption ? note(phrase.caption) : ''}
    ${emojis.length ? `<div class="story-emojis" aria-label="Частые эмодзи">${emojis.map(([glyph,count]) => `<button type="button" class="story-emoji-tile" data-action="emoji-pop" data-value="${e(glyph)}"><span>${e(glyph)}</span><strong>${n(count)}</strong></button>`).join('')}</div>` : ''}`);
}

function swear(r) {
  const info = r.language.swear;
  if (!info) return screen('swear', `${eyebrow('Матометр')}${heading('Раздел отключён')}${note('Организатор скрыл матометр в настройках выпуска.')}`);
  if (!info.total) return screen('swear', `${eyebrow('Матометр')}<button type="button" class="story-format-mark story-swear-mark story-toy" data-action="toy-spark" data-value="swear" aria-label="Искра матометра">${icon('spark',34)}</button>${heading('Чистейший эфир')}${note('За выбранный период по словарю не найдено ни одного совпадения.')}`);
  const authors = personal(r).filter((a) => a.swear > 0).sort((a, b) => b.swear - a.swear || b.count - a.count);
  const lead = authors[0];
  const ties = lead ? authors.filter((a) => a.swear === lead.swear) : [];
  const topWord = info.topWords?.[0];
  const topWordAuthors = topWord?.authors?.map((id) => named(r, id)?.name).filter(Boolean) || [];
  const wordCard = topWord ? `<div class="story-swear-word holo-card" data-holo="soft">
    <span class="holo-foil" aria-hidden="true"></span><span class="holo-glare" aria-hidden="true"></span><span class="holo-rim" aria-hidden="true"></span>
    <span class="story-swear-label">Самое частое матерное слово</span>
    <strong class="story-swear-token">«${e(topWord.word)}»</strong>
    <span class="story-swear-meta">${n(topWord.count)} ${plural(topWord.count,'раз','раза','раз')}${topWordAuthors.length && !r.coverage.partial ? ` · чаще всех — <b>${e(topWordAuthors.slice(0,2).join(', '))}</b> (${n(topWord.authorCount)})` : ''}</span>
  </div>` : '';
  const rankRow = (a, rank, max) => `<li style="--fill:${Math.round(a.swear/max*100)}%">${button('open-card',a.id,`<span class="story-person-rank">${rank}</span><span class="story-person-name">${e(a.name)}</span><strong>${n(a.swear)}</strong>`,'story-person')}</li>`;
  if (!lead || r.coverage.partial) {
    return screen('swear', `<div class="story-head">${eyebrow('Матометр')}
      <button type="button" class="story-format-mark story-swear-mark story-toy" data-action="toy-spark" data-value="swear" aria-label="Зажечь матометр">${icon('flame',34)}</button>
      ${figure(info.total)}<p class="story-lead">${plural(info.total,'крепкое слово','крепких слова','крепких слов')} за период</p></div>
      ${wordCard}
      ${note(`В ${n(info.messages)} ${plural(info.messages,'сообщении','сообщениях','сообщениях')}`)}`);
  }
  const leadRate = lead.textCount ? lead.swear / lead.textCount * 100 : 0;
  if (ties.length > 1) {
    return screen('swear', `<div class="story-head">${eyebrow('Матометр · главный по крепкому слову')}
      <button type="button" class="story-format-mark story-swear-mark story-toy" data-action="toy-spark" data-value="swear" aria-label="Зажечь матометр">${icon('flame',32)}</button>
      ${heading('Ничья в эфире','story-name')}
      <p class="story-lead">По <strong>${n(lead.swear)}</strong> ${plural(lead.swear,'совпадению','совпадениям','совпадениям')} у ${n(ties.length)} участников</p></div>
      ${wordCard}
      <ul class="story-ranking">${ties.slice(0,3).map((a) => rankRow(a, 1, lead.swear)).join('')}</ul>`);
  }
  return screen('swear', `<div class="story-head">${eyebrow('Матометр · главный по крепкому слову')}
    <button type="button" class="story-format-mark story-swear-mark story-toy" data-action="toy-spark" data-value="swear" aria-label="Зажечь матометр">${icon('flame',32)}</button>
    ${heading(lead.name,'story-name')}
    <p class="story-lead"><strong>${n(lead.swear)}</strong> ${plural(lead.swear,'крепкое слово','крепких слова','крепких слов')}${leadRate ? ` · ${n(leadRate)} на 100` : ''}</p></div>
    ${wordCard}
    ${authors.length > 1 ? `<ul class="story-ranking">${authors.slice(1,3).map((a,i) => rankRow(a, i+2, lead.swear)).join('')}</ul>` : ''}
    ${note(`Всего по чату — ${n(info.total)} в ${n(info.messages)} ${plural(info.messages,'сообщении','сообщениях','сообщениях')}`)}`);
}

function swearWords(r) {
  const info = r.language.swear;
  if (!info) return screen('swear-words', `${eyebrow('Словарь 18+')}${heading('Раздел отключён','story-words-title')}${note('Организатор скрыл матометр в настройках выпуска.')}`);
  if (!info.total) return screen('swear-words', `${eyebrow('Словарь 18+')}${heading('Чистейший эфир','story-words-title')}${note('За выбранный период по словарю не найдено ни одного совпадения.')}`);
  const top = info.topWords || [];
  if (!top.length) {
    return screen('swear-words', `${eyebrow('Словарь 18+')}${heading('Самые матерные слова','story-words-title')}${note(r.mode === 'protected' ? 'В закрытой сборке отдельные слова скрыты. Общая статистика доступна в «Подробнее».' : 'Подробный список слов недоступен.')}`);
  }
  const maxWord = top[0].count || 1;
  return screen('swear-words', `<div class="story-head">${eyebrow('Матометр · Словарь 18+')}
    ${heading('Самые матерные слова','story-words-title')}</div>
    <ol class="story-word-rank story-swear-rank">${top.slice(0,5).map((item, i) => {
      const names = !r.coverage.partial ? (item.authors || []).map((id) => named(r, id)?.name).filter(Boolean) : [];
      const who = names.length ? `<small class="story-swear-by">чаще всех — ${e(names.slice(0,2).join(', '))} (${n(item.authorCount)})</small>` : '';
      return `<li style="--fill:${Math.round(item.count/maxWord*100)}%"><span class="story-word-idx">${String(i+1).padStart(2,'0')}</span><div class="story-word-main"><strong>${e(item.word)}</strong>${who}</div><span class="story-word-count">${n(item.count)}</span></li>`;
    }).join('')}</ol>
    <button type="button" class="story-emoji-cannon story-swear-cannon" data-action="toy-spark" data-value="swear" aria-label="Зажечь словарь 18+">${icon('flame',17)}<span>Всего ${n(info.total)} в ${n(info.messages)} ${plural(info.messages,'сообщении','сообщениях','сообщениях')}</span></button>`);
}

function network(r,s) {
  const pairs = graphPairs(r,s);
  const pairIndex = Math.max(0, pairs.findIndex((p) => p.id === s.pair));
  const pair = pairs[pairIndex];
  const a = named(r,pair?.a), b = named(r,pair?.b);
  const filteredPerson = named(r,s.graphPerson);
  if (!a || !b) return screen('network', `${eyebrow('Прямые ответы')}${heading('Чат внутри чата')}${note('В этой выборке нет связанных пар.')}${filteredPerson ? button('pair-reset','',`Сбросить фильтр: ${e(filteredPerson.name)} ${icon('close',14)}`,'story-pill-button') : ''}`);
  const body = `<div class="story-network-content"><div class="story-head">${eyebrow(filteredPerson ? `Ответы · ${filteredPerson.name}` : 'Чат внутри чата')}
    ${heading(`${a.name} и ${b.name}`,'story-duo-name')}</div>
    <div class="story-duo holo-card" data-holo="soft" role="group" aria-label="${e(`${a.name} → ${b.name}: ${pair.ab}; ${b.name} → ${a.name}: ${pair.ba}`)}">
      <span class="holo-foil" aria-hidden="true"></span><span class="holo-glare" aria-hidden="true"></span><span class="holo-rim" aria-hidden="true"></span>
      <button type="button" class="story-duo-person" data-action="duo-ping" data-value="ab" aria-label="Показать ответы ${e(a.name)} для ${e(b.name)}">${avatar(a,'story-avatar')}<span>${e(a.name)}</span></button>
      <div class="story-duo-arrows" aria-hidden="true">
        <div class="story-duo-lane"><span class="story-duo-badge">${n(pair.ab)}</span><span class="story-duo-line story-duo-right"><i class="story-duo-pulse"></i></span></div>
        <div class="story-duo-lane"><span class="story-duo-line story-duo-left"><i class="story-duo-pulse"></i></span><span class="story-duo-badge">${n(pair.ba)}</span></div>
      </div>
      <button type="button" class="story-duo-person" data-action="duo-ping" data-value="ba" aria-label="Показать ответы ${e(b.name)} для ${e(a.name)}">${avatar(b,'story-avatar')}<span>${e(b.name)}</span></button>
    </div>
    <p class="story-lead"><strong>${n(pair.count)}</strong> ${plural(pair.count,'прямой ответ','прямых ответа','прямых ответов')} друг другу</p>
    ${pair.mutual === null ? '' : note(`Взаимность — ${pct(pair.mutual)}`)}
    ${filteredPerson ? button('pair-reset','',`Показать все пары ${icon('close',14)}`,'story-pill-button') : ''}</div>`;
  return screen('network', pairs.length > 1
    ? carousel('pair-turn', 'Переключатели пар', 'Предыдущая пара', 'Следующая пара', `Пара ${pairIndex+1} из ${pairs.length}`, false, false, body)
    : body);
}

const turnButton = (action,step,label,disabled = false) => `<button class="story-round" type="button" data-action="${action}" data-value="${step}" aria-label="${label}"${disabled ? ' aria-disabled="true"' : ''}>${icon(step < 0 ? 'back' : 'arrow')}</button>`;
const paddleButton = (action,step,label,cls,disabled = false) => `<button class="story-paddle ${cls}" type="button" data-action="${action}" data-value="${step}" aria-label="${label}"${disabled ? ' aria-disabled="true"' : ''}><span class="story-paddle-inner">${icon(step < 0 ? 'back' : 'arrow', 24)}</span></button>`;
const carousel = (action, groupLabel, prevLabel, nextLabel, countText, prevDisabled, nextDisabled, body) => `<div class="story-carousel" role="region" aria-label="${e(groupLabel)}">
  ${paddleButton(action, -1, prevLabel, 'story-paddle-prev', prevDisabled)}
  <div class="story-carousel-body">${body}</div>
  ${paddleButton(action, 1, nextLabel, 'story-paddle-next', nextDisabled)}
  <p class="story-carousel-count" aria-live="polite">${e(countText)}</p>
</div>`;

export function timelineCardBody(item, total) {
  const badges = [
    item.reactions ? `<span class="story-tl-badge is-reaction">${icon('heart',13)} ${n(item.reactions)}<span class="story-tl-badge-unit"> ${plural(item.reactions,'реакция','реакции','реакций')}</span></span>` : '',
    item.replies ? `<span class="story-tl-badge is-reply">${icon('chat',13)} ${n(item.replies)}<span class="story-tl-badge-unit"> ${plural(item.replies,'ответ','ответа','ответов')}</span></span>` : '',
  ].filter(Boolean).join('');
  const by = [item.msg.person?.name, item.msg.quote && item.msg.formatLabel ? item.msg.formatLabel : ''].filter(Boolean).join(' · ');
  return `<div class="story-tl-card-top">
    <div class="story-tl-badges">${badges}</div>
    <span class="story-tl-when">${e(item.msg.when)}</span>
  </div>
  <blockquote class="story-tl-quote">${e(item.msg.text)}${item.msg.symbol && !item.msg.quote ? ` <span class="emoji-glyph">${e(item.msg.symbol)}</span>` : ''}</blockquote>
  <div class="story-tl-card-foot">
    <span class="story-tl-author">${item.msg.person ? avatar(item.msg.person,'story-tl-avatar') : ''}<span class="story-tl-author-text">${e(by || 'Сообщение чата')}</span></span>
    <div class="story-tl-foot-right">
      <span class="story-tl-idx">${item.idx + 1} из ${total}</span>
      <button type="button" class="story-tl-hide" data-action="tl-hide" data-value="${e(item.key)}" aria-label="Скрыть это сообщение из таймлайна" title="Скрыть из таймлайна">${icon('close',13)}</button>
    </div>
  </div>`;
}

function timeline(r, s) {
  const hidden = s.tlHidden || [];
  const allItems = timelineItems(r, 'all', hidden);
  if (!allItems.length) {
    return screen('timeline', `${eyebrow('Таймлайн года')}${heading('Главные сообщения','story-tl-title')}${note(hidden.length ? 'Все сообщения на таймлайне скрыты.' : r.mode === 'protected' ? 'В закрытой сборке отображаются только явно одобренные цитаты.' : 'В этой выборке пока нет сообщений с реакциями или прямыми ответами.')}${hidden.length ? button('tl-restore','',`Вернуть скрытые (${n(hidden.length)})`,'story-pill-button') : ''}`);
  }
  const hasReactions = allItems.some((item) => item.kind === 'reaction' || item.kind === 'both');
  const hasReplies = allItems.some((item) => item.kind === 'reply' || item.kind === 'both');
  const filter = (s.tlFilter === 'reaction' && hasReactions) || (s.tlFilter === 'reply' && hasReplies) ? s.tlFilter : 'all';
  const items = timelineItems(r, filter, hidden);
  const idx = Math.max(0, Math.min(items.length - 1, s.tlIndex || 0));
  const active = items[idx];
  const pctPos = (active.visualPos * 100).toFixed(2);
  const cardShift = ((active.visualPos - 0.5) * 18).toFixed(2);
  const wave = timelineActivity(r, 36);
  const ticks = timelineTicks(r);
  const filters = hasReactions && hasReplies ? `<div class="story-tl-filters" role="group" aria-label="Фильтр таймлайна">
    ${button('tl-filter','all','Все','story-tl-filter',filter === 'all')}
    ${button('tl-filter','reaction',`${icon('heart',13)} Реакции`,'story-tl-filter is-reaction',filter === 'reaction')}
    ${button('tl-filter','reply',`${icon('chat',13)} Ответы`,'story-tl-filter is-reply',filter === 'reply')}
  </div>` : '';
  return screen('timeline', `<div class="story-head">${eyebrow(`Таймлайн · ${periodLabel(r)}`)}${heading('Главные сообщения года','story-tl-title')}</div>
    <div class="story-tl-wrap" data-tl-wrap data-tl-active="${idx}" style="--tl-pos:${pctPos}%;--tl-shift:${cardShift}%">
      <div class="story-tl-stage">
        <div class="story-tl-card holo-card" data-holo="soft" data-tl-card aria-live="polite" aria-atomic="true">
          <span class="holo-foil" aria-hidden="true"></span><span class="holo-glare" aria-hidden="true"></span><span class="holo-rim" aria-hidden="true"></span>
          <div class="story-tl-card-inner" data-tl-card-inner>${timelineCardBody(active, items.length)}</div>
        </div>
        <div class="story-tl-beam-track" aria-hidden="true"><span class="story-tl-beam"></span></div>
      </div>
      <div class="story-tl-scrub" data-tl-scrub role="region" aria-label="Интерактивная шкала года">
        <div class="story-tl-wave" aria-hidden="true">${wave.map((h) => `<i style="--h:${h}%"></i>`).join('')}</div>
        <div class="story-tl-rail">
          <span class="story-tl-fill" aria-hidden="true"></span>
          <span class="story-tl-head" aria-hidden="true"></span>
          <div class="story-tl-pins">${items.map((item, i) => `<button type="button" class="story-tl-pin is-${item.kind}" data-action="tl-pick" data-value="${i}" data-pos="${item.visualPos}" style="--x:${(item.visualPos * 100).toFixed(2)}%" aria-pressed="${i === idx}" aria-label="${e(`${item.msg.when}: ${item.reactions ? `${n(item.reactions)} реакций` : ''}${item.reactions && item.replies ? ', ' : ''}${item.replies ? `${n(item.replies)} ответов` : ''}`)}"></button>`).join('')}</div>
        </div>
        <div class="story-tl-axis" aria-hidden="true">${ticks.map((label) => `<span>${e(label)}</span>`).join('')}</div>
      </div>
      <div class="story-tl-controls">
        <div class="story-tl-playback">
          ${button('tl-play','',`${icon(s.tlPlaying ? 'pause' : 'play',15)}<span>${s.tlPlaying ? 'Пауза' : 'Автоплей'}</span>`,'story-tl-play',Boolean(s.tlPlaying))}
          ${turnButton('tl-step',-1,'Предыдущее сообщение',items.length < 2)}
          ${turnButton('tl-step',1,'Следующее сообщение',items.length < 2)}
        </div>
        ${filters}
      </div>
      <div class="story-tl-footer-bar">
        <p class="story-tl-hint">Веди по ленте без клика или запусти автоплей</p>
        ${hidden.length ? `<button type="button" class="story-tl-restore" data-action="tl-restore">Вернуть скрытые (${n(hidden.length)})</button>` : ''}
      </div>
    </div>`);
}

function moments(r,s) {
  const current = r.moments[s.moment];
  if (!current) {
    const startMsg = r.peak?.start ? sourceMessage(r, r.peak.start) : null;
    const startBy = startMsg ? [startMsg.person?.name, startMsg.quote && startMsg.formatLabel ? startMsg.formatLabel : ''].filter(Boolean).join(' · ') : '';
    const startCard = startMsg ? `<div class="story-peak-start holo-card" data-holo="soft">
      <span class="holo-foil" aria-hidden="true"></span><span class="holo-glare" aria-hidden="true"></span><span class="holo-rim" aria-hidden="true"></span>
      <span class="story-peak-label">С чего начался день${startMsg.time ? ` · ${e(startMsg.time)}` : ''}</span>
      <blockquote class="story-peak-quote">${e(startMsg.text)}${startMsg.symbol && !startMsg.quote ? ` <span class="emoji-glyph">${e(startMsg.symbol)}</span>` : ''}</blockquote>
      ${startBy ? `<span class="story-peak-by">${e(startBy)}</span>` : ''}
    </div>` : '';
    return screen('moments', `<div class="story-head">${eyebrow('Моменты года')}${heading(r.peak ? dateLabel(r.peak.key) : 'Моменты года')}</div>
      ${note(r.peak ? `Пиковый день: ${messages(r.peak.count)}.` : 'Утверждённых эпизодов пока нет.')}
      ${startCard}`);
  }
  const body = `<div class="story-moment-content"><div class="story-head">${eyebrow('Моменты года')}
    <p class="story-stamp"><time datetime="${current.date}">${dateLabel(current.date)}</time></p>
    ${heading(current.title,'story-event-title')}</div>
    ${current.quote ? `<blockquote class="story-event-quote">«${e(current.quote)}»</blockquote>` : ''}
    ${current.caption ? note(current.caption) : ''}</div>`;
  return screen('moments', r.moments.length > 1
    ? carousel('moment', 'Переключатели эпизодов', 'Предыдущий эпизод', 'Следующий эпизод', `Эпизод ${s.moment+1} из ${r.moments.length}`, !r.moments[s.moment-1], !r.moments[s.moment+1], body)
    : body);
}

function awards(r,s) {
  const all = nominations(r);
  const award = all[s.award];
  if (!award) return screen('awards', `${heading('Номинации чата')}${note(r.coverage.partial ? 'Для номинаций нужно подтвердить полноту выгрузки.' : 'В этом периоде пока мало данных для номинаций.')}`);
  const entry = award.entries?.[0];
  const tieNote = award.ties > 1
    ? award.tiedAuthors?.length
      ? `Одинаковый результат (${n(award.ties)}) · также ${award.tiedAuthors.slice(0,2).join(', ')}`
      : `Одинаковый результат · ${n(award.ties)}`
    : award.people.length > 1 ? 'Совместная победа' : '';
  const body = `<div class="story-award-content" aria-live="polite" aria-atomic="true">
    ${award.media ? `<div class="story-award-media-frame holo-card" data-holo="card" data-action="toy-spark" data-value="award" role="button" tabindex="0" aria-label="Салют номинации">${awardPreview(award,'story-award-media')}<span class="holo-foil" aria-hidden="true"></span><span class="holo-glare" aria-hidden="true"></span><span class="holo-rim" aria-hidden="true"></span></div>` : `<button type="button" class="story-award-mark story-toy" data-action="toy-spark" data-value="award" aria-label="Салют номинации">${award.symbol ? e(award.symbol) : icon(award.glyph,30)}</button>`}
    ${heading(award.title,'story-award-title')}
    ${award.people.length ? `<div class="story-award-winners">${award.people.slice(0,2).map((person) => `<span>${avatar(person)}<strong title="${e(person.name)}">${e(person.name)}</strong></span>`).join('')}
      ${award.people.length > 2 ? `<small>и ещё ${n(award.people.length-2)}</small>` : ''}</div>` : ''}
    ${entry ? `<blockquote class="story-record-quote">${e(entry.text)}</blockquote>${note(entry.when)}` : ''}
    <p class="story-award-score"><strong>${e(award.formatted)}</strong> <span>${e(award.label)}</span></p>
    ${tieNote ? note(tieNote) : ''}
    ${award.hint ? note(award.hint) : ''}
    ${award.runners?.length ? `<div class="story-gif-runners" aria-label="2, 3 и 4 место по популярности гифок">${award.runners.map((item) => `<div class="story-gif-runner holo-card" data-holo="soft" data-action="toy-spark" data-value="award" role="button" tabindex="0" aria-label="${item.rank} место: ${n(item.count)} ${plural(item.count,'отправка','отправки','отправок')}">
      <span class="holo-rim" aria-hidden="true"></span>
      ${item.media ? awardPreview({ media: item.media, title: `Гифка № ${item.rank}` }, 'story-gif-runner-media') : `<span class="story-gif-runner-empty" aria-hidden="true">${icon('gif',24)}</span>`}
      <div class="story-gif-runner-meta"><span class="story-gif-rank">#${item.rank}</span><span class="story-gif-runner-count">${n(item.count)} ${plural(item.count,'раз','раза','раз')}</span></div>
    </div>`).join('')}</div>` : ''}
  </div>`;
  return screen('awards', all.length > 1
    ? carousel('award', 'Переключатели номинаций', 'Предыдущая номинация', 'Следующая номинация', `Номинация ${s.award+1} из ${all.length}`, !all[s.award-1], !all[s.award+1], body)
    : body);
}

function quiz(r,s) {
  return screen('quiz', `${eyebrow('Проверим интуицию')}${heading('Квиз','visually-hidden')}${quizContent(r,s)}`);
}

function card(r,s) {
  const detail = personalCard(r,s.card);
  const back = personalCardBack(r,s.card);
  const choices = personal(r);
  const index = choices.findIndex((person) => person.id === s.card);
  const flipped = Boolean(s.cardFlipped);
  const body = `<div class="story-card-content">${eyebrow('Моя карточка')}
    ${detail ? `<div id="personal-card-scene" class="story-card-scene holo-card${flipped ? ' is-flipped' : ''}" data-holo="card">
      <div class="story-card-flipper">
        <div class="story-card-result story-card-face story-card-front"${flipped ? ' aria-hidden="true" inert' : ''}>
          <span class="holo-foil" aria-hidden="true"></span><span class="holo-glare" aria-hidden="true"></span><span class="holo-rim" aria-hidden="true"></span>
          <div class="story-head" aria-live="polite" aria-atomic="true">
            ${avatar(detail.a,'story-avatar')}${heading(detail.a.name,'story-name')}<p class="story-lead">${e(detail.award || 'Мой год в чате')}</p></div>
          <div class="story-facts story-card-facts">${detail.stats.map(([value,label]) => fact(value,label)).join('')}</div>
          ${button('card-flip','front',`${icon('flip',14)} Обратная сторона`,'story-card-flip-btn',flipped)}
        </div>
        <div class="story-card-result story-card-face story-card-back"${!flipped ? ' aria-hidden="true" inert' : ''}>
          <span class="holo-foil" aria-hidden="true"></span><span class="holo-glare" aria-hidden="true"></span><span class="holo-rim" aria-hidden="true"></span>
          <div class="story-card-serial"><span>№ ${String(back?.rank || 1).padStart(2,'0')} / ${String(back?.total || 1).padStart(2,'0')}</span><span>${e(r.year)}</span></div>
          <div class="story-head"><p class="story-card-back-name">${e(detail.a.name)}</p><p class="story-lead">Секретный профиль</p></div>
          <div class="story-facts story-card-facts">${(back?.stats || []).map(([value,label]) => fact(value,label)).join('')}</div>
          ${button('card-flip','back',`${icon('flip',14)} Лицевая сторона`,'story-card-flip-btn',flipped)}
        </div>
      </div>
    </div>`
    : `<div class="story-card-mark" aria-hidden="true">✷</div>${heading('Твой год в чате')}${note('Карточки появятся, когда в отчёте будут участники.')}`}
    ${detail ? button('personal-png','',icon('download',17)+' Скачать PNG','button story-card-download') : ''}</div>`;
  return screen('card', choices.length > 1
    ? carousel('card-turn', 'Переключатели участников', 'Предыдущий участник', 'Следующий участник', `Участник ${index+1} из ${choices.length}`, false, false, body)
    : body);
}

function summary(r, s) {
  const opened = Boolean(s.summaryOpened);
  const stats = summaryStats(r);
  const packState = opened ? 'revealed' : 'sealed';
  return screen('summary', `<h1 id="chapter-title" class="visually-hidden" tabindex="-1">Итоги ${e(r.year)} · ${e(r.chat)}</h1>
    <div class="story-pack-scene" data-pack-scene data-pack-state="${packState}" style="--tear:0">
      <div class="story-pack-shell" data-pack-shell${opened ? ' hidden' : ''}>
        <p class="story-kicker">Финал · коллекционный выпуск</p>
        <div class="story-pack holo-card" data-pack data-holo="card" role="group" aria-label="Коллекционный пакетик с итогами чата">
          <div class="story-pack-cap" data-pack-cap>
            <span class="story-pack-crimp" aria-hidden="true"></span>
            <div class="story-pack-tear-zone" data-pack-tear role="button" tabindex="0" aria-label="Потяните или нажмите, чтобы открыть пакетик с итогами">
              <span class="story-pack-notch is-left" aria-hidden="true"></span>
              <span class="story-pack-notch is-right" aria-hidden="true"></span>
              <span class="story-pack-perf" aria-hidden="true"></span>
              <span class="story-pack-tab" data-pack-tab><span>Потяни</span>${icon('arrow',14)}</span>
            </div>
          </div>
          <div class="story-pack-seam" aria-hidden="true"><span class="story-pack-crack"></span></div>
          <div class="story-pack-body" data-action="pack-open" role="button" tabindex="0" aria-label="Открыть пакетик с итогами чата">
            <span class="story-pack-mesh" aria-hidden="true"></span>
            <span class="story-pack-pillow" aria-hidden="true"></span>
            <span class="holo-foil" aria-hidden="true"></span>
            <span class="holo-glare" aria-hidden="true"></span>
            <div class="story-pack-face">
              <span class="story-pack-series">LIMITED EDITION · ${e(r.year)}</span>
              <div class="story-pack-emblem" aria-hidden="true">
                <img src="./assets/snow.svg" alt="" width="44" height="44">
              </div>
              <p class="story-pack-name">${e(r.chat)}</p>
              <span class="story-pack-meta">${n(stats.length)} ${plural(stats.length,'итог','итога','итогов')} внутри</span>
              <span class="story-pack-period">${e(periodLabel(r))}</span>
            </div>
            <span class="story-pack-crimp is-bottom" aria-hidden="true"></span>
          </div>
        </div>
        <div class="story-pack-cta">
          ${button('pack-open','',`${icon('spark',16)} Открыть пакетик`,'button story-card-download story-pack-btn')}
          <p class="story-pack-hint">Потяни верхний шов фольги или нажми</p>
        </div>
      </div>
      <div class="story-pack-burst" aria-hidden="true">
        <span class="story-pack-beam"></span>
        <span class="story-pack-flash"></span>
      </div>
      <div class="story-summary-reveal" data-pack-reveal${opened ? '' : ' aria-hidden="true" inert'}>
        <div class="story-summary-card holo-card" data-holo="soft">
          <span class="holo-foil" aria-hidden="true"></span><span class="holo-glare" aria-hidden="true"></span><span class="holo-rim" aria-hidden="true"></span>
          ${eyebrow(`Итоги ${r.year}`)}
          <h2 class="story-summary-title">${e(r.chat)}</h2>
          <p class="story-note">${periodLabel(r)}</p>
          <div class="story-facts">${stats.map(([value,label], i) => `<div class="story-fact" style="--i:${i}"><strong${label === 'эмодзи № 1' ? ' class="emoji-glyph"' : ''}>${e(value)}</strong><span>${e(label)}</span></div>`).join('')}</div>
        </div>
        <div class="story-summary-actions">
          ${button('summary-png','',icon('download',17)+' Скачать сводку','button story-card-download')}
          ${button('pack-reset','',`${icon('refresh',14)} Открыть ещё раз`,'story-pack-replay')}
        </div>
      </div>
    </div>`);
}

export const storyViews = [cover,quiz,numbers,people,shifts,media,words,swear,swearWords,network,timeline,moments,awards,card,summary];
