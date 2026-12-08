import { formats } from './rules.mjs';
import { avatar, awardPreview, buildQuiz, chapters, clockLabel, dateLabel, detailSummary, duration, e, formatIcon, icon, messages, monthLabel, n, named, nominations, palette, pct, periodLabel, personal, personalCard, plural, quizVerdict, recordNominations, shortMonth, sourceMessage, summaryStats, table, timelineItems, week } from './ui.mjs';

const empty = (value) => `<p class="empty">${e(value)}</p>`;
const button = (action, value, label, cls = '', pressed = undefined) => `<button type="button" class="${cls}" data-action="${action}" data-value="${e(value)}"${pressed === undefined ? '' : ` aria-pressed="${pressed}"`}>${label}</button>`;
const chip = (action, value, label, pressed) => button(action, value, e(label), 'chip', pressed);
const section = (id, subtitle, body) => {
  const theme = chapters.find(([key]) => key === id)?.[2] || 'frost';
  return `<article class="chapter theme-${theme}"><div class="chapter-inner">
  <p class="detail-deck">${e(subtitle)}</p>${body}</div></article>`;
};
const searchBox = (id, label, query) => `<label class="search"><span class="visually-hidden">${label}</span>${icon('search')}<input type="search" id="${id}" placeholder="${label}" value="${e(query)}" autocomplete="off"></label>`;
const authorOptions = (r, selected, title = 'Весь чат', all = personal(r)) => `<option value="">${e(title)}</option>${all.map((a) => `<option value="${a.id}"${selected === a.id ? ' selected' : ''}>${e(a.name)}</option>`).join('')}`;
const rankList = (r, rows, valueText, note) => rows.length ? `<ol class="mini-rank">${rows.map(([id, value]) => `<li>${avatar(named(r, id))}<span>${e(named(r, id)?.name)}${note ? `<small>${e(note(id))}</small>` : ''}</span><strong>${e(valueText(value))}</strong></li>`).join('')}</ol>` : empty('В этой выборке пока нет лидеров.');
const cards = (items) => `<div class="metrics">${items.map(([value, label, glyph]) => `<div class="metric">${glyph ? icon(glyph, 19) : ''}<strong>${e(value)}</strong><span>${e(label)}</span></div>`).join('')}</div>`;

function bars(r, values, active, action, labels = true, unit = 'сообщений') {
  if (!values.length) return empty('Данных для графика пока нет.');
  const max = Math.max(...values, 1);
  return `<div class="bar-chart${values.length > 12 ? ' bar-chart-long' : ''}" style="--bars:${values.length}">
  ${values.map((value, i) => {
    const key = r.month[i].key;
    const label = `${monthLabel(key, r.year)}: ${n(value)} ${unit}`;
    return action ? `<button type="button" data-action="${action}" data-value="${i}" aria-pressed="${active === i}" aria-label="${e(label)}" title="${e(label)}" style="--size:${value ? Math.max(value / max * 100, 4) : 1.5}%"><span class="bar-field"><span></span></span>${labels ? `<small>${shortMonth[Number(key.slice(5, 7)) - 1]}</small>` : ''}</button>`
      : `<div class="bar-static" aria-label="${e(label)}" style="--size:${value ? Math.max(value / max * 100, 4) : 1.5}%"><span class="bar-field"><span></span></span>${labels ? `<small>${shortMonth[Number(key.slice(5, 7)) - 1]}</small>` : ''}</div>`;
  }).join('')}</div>`;
}
const timelineTable = (r, values, label) => detailSummary('Данные по месяцам', table(['Месяц', label], r.month.map((m, i) => [monthLabel(m.key, r.year), n(values[i])])));

export function numbers(r, s) {
  const selected = r.month[s.month];
  const better = r.peak ? r.moments.find((m) => m.date === r.peak.key) : null;
  const subtitle = r.total ? `${messages(r.total)} · ${periodLabel(r)}.` : 'В этом периоде не нашлось сообщений.';
  return section('numbers', subtitle, `
  <div class="headline-stats">${cards([[n(r.total),'сообщений','chat'], [n(r.people),'авторов','people'], [n(r.activeDays),'активных дней','calendar'], [r.peak ? dateLabel(r.peak.key) : '—',r.peak ? `${messages(r.peak.count)} за день` : 'пиковый день', 'spark']])}</div>
  <div class="panel-grid">
    <section class="panel graph-panel"><h2>Сообщения по месяцам</h2><p class="muted">Выберите столбец, чтобы открыть месяц.</p>
    ${bars(r, r.month.map(({ count }) => count), s.month, 'month')}
    ${timelineTable(r, r.month.map(({ count }) => count), 'Сообщения')}</section>
    <aside class="panel inset"><span class="label">Месяц под лупой</span><h2>${e(monthLabel(selected.key, r.year))}</h2><p class="feature-number">${n(selected.count)} <small>сообщений</small></p>
    ${selected.peak ? `<p class="muted">Пик: ${dateLabel(selected.peak.key)}, ${messages(selected.peak.count)}${selected.peak.ties.length > 1 ? ' · совместный рекорд' : ''}.</p>` : '<p class="muted">В этом месяце в выборке нет сообщений.</p>'}
    ${selected.leaders.length ? rankList(r, selected.leaders, n) : ''}</aside>
  </div>
  ${detailSummary('Дни, серии и перерывы', (better ? `<p>Пиковый день: «${e(better.title)}».</p>` : '') +
    `<p>Самая длинная серия активных дней: <strong>${n(r.streak)}</strong>. Медианная длина текста: <strong>${r.medianLength === null ? 'нет данных' : `${n(r.medianLength)} симв.`}</strong>.</p>
    <p>Самая длинная пауза между сообщениями: <strong>${r.longestGap ? duration(r.longestGap.ms / 1000) : 'нет данных'}</strong>.</p>` + table(['День','Сообщения'], r.daily.map(([key,count]) => [dateLabel(key, true),n(count)])))}
  `);
}

export function personRows(r, s) {
  const actors = personal(r);
  const uses = actors.filter((a) => a.name.toLocaleLowerCase('ru').includes(s.personQuery.toLocaleLowerCase('ru').trim()));
  if (s.sort === 'asc') uses.sort((a, b) => a.count - b.count);
  const max = actors[0]?.count || 1;
  return uses.length ? `<div class="roster-head"><span>Участник</span><span>Сообщения</span><span>Доля</span><span>Дни</span></div><ol class="roster">${uses.map((a) => {
    const rank = actors.findIndex((entry) => entry.count === a.count) + 1;
    return `<li>${button('open-card', a.id, `<span class="member"><span class="rank">${rank}</span>${avatar(a)}<span class="member-name">${e(a.name)}<span class="progress-track"><span style="--fill:${a.count / max * 100}%"></span></span></span></span>
    <strong>${n(a.count)}</strong><span>${pct(a.count / r.total)}</span><span>${n(a.days)}</span>`, 'roster-row')}</li>`;
  }).join('')}</ol>` : empty(s.personQuery ? 'Участники с таким именем не найдены.' : 'В периоде нет участников со стабильным ID.');
}

export function people(r, s) {
  const list = personal(r);
  const top = list[0];
  const ties = list.filter((a) => a.count === top?.count);
  const deck = top && !r.coverage.partial ? ties.length > 1 ? `Первое место делят ${n(ties.length)} ${plural(ties.length,'участник','участника','участников')}: по ${messages(top.count)}.` : `${top.name} на первом месте: ${messages(top.count)}.` : 'Рейтинг авторов, найденных в выгрузке.';
  const special = r.authors.filter((a) => a.type !== 'person');
  return section('people', deck, `<section class="panel"><div class="toolbar">${searchBox('person-query', 'Найти участника', s.personQuery)}<label class="select-label"><span class="visually-hidden">Сортировка</span><select id="sort"><option value="desc"${s.sort === 'desc' ? ' selected' : ''}>Сначала больше</option><option value="asc"${s.sort === 'asc' ? ' selected' : ''}>Сначала меньше</option></select></label></div>
    <div id="person-results" aria-live="polite">${personRows(r, s)}</div>
    ${special.length ? detailSummary('Боты, каналы и неизвестные авторы', table(['Категория','Сообщения'], special.map((a) => [a.name,n(a.count)]))) : ''}
  </section>`);
}

export function shifts(r, s) {
  const a = named(r, s.heatPerson);
  const heat = a?.heat || r.heat;
  const max = Math.max(...heat, 1);
  const activeCell = s.cell ?? heat.indexOf(Math.max(...heat));
  const metric = s.shiftRate ? (a, key) => a[key] / a.count : (a, key) => a[key];
  const shift = (key, title, time, glyph) => `<section class="panel shift-card"><h2>${icon(glyph)} ${title}</h2><p class="muted">${time}</p>
    ${rankList(r, personal(r).filter((a) => a[key] && (!s.shiftRate || a.count >= r.minShare)).map((a) => [a.id, metric(a,key)]).sort((a,b) => b[1] - a[1]).slice(0, 5), s.shiftRate ? pct : n,
    (id) => { const a = named(r,id); return s.shiftRate ? messages(a[key]) : `${pct(a[key] / a.count)} своих сообщений`; })}</section>`;
  return section('shifts', 'У кого чат начинался с рассвета, а у кого с полуночи.', `
    <section class="panel heat-panel">
      <div class="toolbar"><div><h2>Когда писали</h2><p class="muted">${e(r.timezone)} · Выберите час на карте.</p></div><label class="select-label"><span class="visually-hidden">Чья активность</span><select id="heat-person">${authorOptions(r,s.heatPerson)}</select></label></div>
      <div class="heat-map">${week.map((label, dy) => `<div class="heat-row"><span>${label}</span>${heat.slice(dy * 24, dy * 24 + 24).map((count,h) => {
        const i = dy * 24 + h;
        const description = `${label}, ${clockLabel(h)}: ${messages(count)}`;
        const level = count ? Math.ceil(Math.pow(count / max, 0.6) * 5) : 0;
        return `<button type="button" data-action="cell" data-value="${i}" data-level="${level}" aria-label="${e(description)}" title="${e(description)}" aria-pressed="${i === activeCell}" tabindex="${i === activeCell ? 0 : -1}"></button>`;
      }).join('')}</div>`).join('')}
      <div class="heat-labels"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div></div>
      <div class="heat-foot"><p id="heat-selected" aria-live="polite"><strong>${week[Math.floor(activeCell / 24)]} · ${clockLabel(activeCell % 24)}</strong> <span>${messages(heat[activeCell])}</span></p><div class="heat-legend"><span>Меньше</span>${[0,1,2,3,4,5].map(level => `<i data-level="${level}"></i>`).join('')}<span>Больше</span></div></div>
      <div class="heat-pickers"><label>День <select id="heat-day">${week.map((label,i)=>`<option value="${i}"${Math.floor(activeCell/24)===i ? ' selected' : ''}>${label}</option>`).join('')}</select></label>
      <label>Час <select id="heat-hour">${Array.from({ length:24 },(_,i)=>`<option value="${i}"${activeCell%24===i ? ' selected' : ''}>${clockLabel(i)}</option>`).join('')}</select></label></div>
      ${detailSummary('Таблица по часам', table(['День и час','Сообщения'], heat.map((count,i) => [`${week[Math.floor(i/24)]} ${clockLabel(i % 24)}`, n(count)])))}
    </section>
    <div class="toolbar shift-toolbar"><span>Лидеры смен</span><div class="chips" aria-label="Способ сравнения">${chip('shift-rate','no','По числу',!s.shiftRate)}${chip('shift-rate','yes','По доле',s.shiftRate)}</div></div>
    ${s.shiftRate ? `<p class="muted">Доля от сообщений участника. Порог — ${n(r.minShare)} сообщений.</p>` : ''}
    <div class="panel-grid">${shift('early','Дневная смена','Утренние сообщения · 05:00–08:59','sun')}${shift('night','Ночной эфир','Ночные сообщения · 23:00–04:59','moon')}</div>
    ${detailSummary('Будни, выходные и кто пишет первым', `<p>Среднее за день: будни — <strong>${r.weekdays[0] === null ? '—' : n(r.weekdays[0])}</strong>, выходные — <strong>${r.weekdays[1] === null ? '—' : n(r.weekdays[1])}</strong>.</p>` + table(['Участник','Первое сообщение дня','Открыл утро'], personal(r).sort((a,b) => b.opens-a.opens).map((a) => [a.name,n(a.opens),n(a.opensEarly)])))}
  `);
}

export function mediaFormats(r, s) {
  const f = r.formats[s.format];
  const timing = f.coverage !== null;
  const byTime = timing && s.formatDuration;
  const values = byTime ? f.monthlyDuration : f.monthly;
  const fullyCovered = f.count > 0 && f.coverage === f.count;
  const selected = r.month[s.formatMonth];
  const leaders = personal(r).filter((a) => a.formats[s.format]?.count).map((a) => [a.id,a.formats[s.format][byTime ? 'duration' : 'count']]).sort((a,b) => b[1] - a[1]);
  return section('formats', 'От одной реакции стикером до выпуска домашнего подкаста.', `
    <div class="chips format-chips" aria-label="Формат">${Object.entries(formats).map(([key,[label]]) => button('format',key,`${formatIcon(key,15)}<span>${e(label)}</span>`,'chip',s.format === key)).join('')}</div>
    <div class="panel-grid">
      <section class="panel graph-panel"><div class="toolbar"><h2>${formats[s.format][0]}</h2>${timing ? `<div class="chips">${chip('format-mode','count','Количество',!byTime)}${chip('format-mode','duration','Длительность',byTime)}</div>` : ''}</div>
      <p class="feature-number">${byTime ? e(duration(f.duration)) : n(f.count)} ${!byTime && r.total ? `<small>${pct(f.count / r.total)} от всех сообщений</small>` : ''}</p>
      ${timing ? `<p class="muted">Длительность известна для ${n(f.coverage)} из ${n(f.count)} сообщений.</p>` : '<p class="muted">Форматы пересекаются: например, фото может содержать ссылку.</p>'}
      ${byTime && !f.coverage ? empty('В выгрузке нет длительности для этого формата.') : bars(r, values, s.formatMonth, 'format-month', true, byTime ? 'секунд' : 'сообщений')}
      ${byTime && !f.coverage ? '' : `<p class="chart-current"><strong>${e(monthLabel(selected.key, r.year))}</strong> · ${e(byTime ? duration(values[s.formatMonth]) : messages(values[s.formatMonth]))}</p>${timelineTable(r, values, byTime ? 'Секунды по известной части' : 'Сообщения')}`}
      </section>
      <aside class="panel inset"><span class="label">Участники</span><h2>${byTime ? 'Кто наговорил больше' : 'Кто отправлял чаще'}</h2>
      ${byTime && !fullyCovered ? '<p class="notice">Рейтинг по времени доступен при полном покрытии.</p>' : rankList(r,leaders.slice(0,6),byTime ? duration : n)}
      ${timing && f.coverage ? `<p class="muted">Медиана: ${e(duration(f.median))}. Максимум: ${e(duration(f.longest))}.</p>${f.lengths.length > 1 ? `<p class="muted">Три самых длинных: ${e(f.lengths.map(duration).join(', '))}.</p>` : ''}` : ''}
      ${f.emoji.length ? `<p class="muted">Эмодзи стикеров: ${f.emoji.slice(0, 5).map(([emoji,count]) => `${e(emoji)} ${n(count)}`).join(' · ')}</p>` : ''}
      ${s.format === 'sticker' && f.verifiedTop.length ? `<p class="muted">Самый частый стикер среди распознанных: ${n(f.verifiedTop[0])} отправок.</p>` : ''}
      ${s.format === 'poll' && r.extra.maxPoll ? `<p class="muted">Самый массовый опрос: ${n(r.extra.maxPoll.voters)} голосовавших, ${dateLabel(r.extra.maxPoll.date)}.</p>` : ''}
      </aside>
    </div>`);
}

export function words(r, s) {
  const language = r.language;
  const swear = language.swear;
  const rate = (a) => a.textCount ? a.swear / a.textCount * 100 : 0;
  const ranking = swear ? personal(r).filter((a) => a.swear && (!s.swearRate || a.textCount >= r.minShare))
    .map((a) => [a.id,s.swearRate ? rate(a) : a.swear]).sort((a,b) => b[1] - a[1]) : [];
  return section('words', 'Какие фразы прижились и как часто чат выражался крепко.', `
    <div class="panel-grid words-grid">
      <section class="panel"><h2>Самые частые слова</h2>
      ${language.topWords?.length ? table(['Слово','Упоминания'],language.topWords.map(([word,count]) => [word,n(count)]))
        : empty(r.mode === 'protected' ? 'В закрытом выпуске показываются согласованные слова.' : 'Пока нет слов, которые употребляли несколько участников.')}
      <h3>Словечки чата</h3>${language.words.length ? `<ul class="quote-list">${language.words.map((word) => `<li><details><summary><strong>«${e(word.value)}»</strong><span>${n(word.count)}</span></summary>
        ${word.caption ? `<p>${e(word.caption)}</p>` : ''}${table(['Месяц','Сообщения с фразой'], r.month.map((m,i) => [monthLabel(m.key,r.year),n(word.monthly[i])]))}</details></li>`).join('')}</ul>` : empty('Утверждённые фразы пока не добавлены.')}
      <h3>Частые эмодзи</h3>${language.emoji.length ? `<div class="emoji-list">${language.emoji.slice(0,8).map(([emoji,count]) => `<span><b class="emoji-glyph">${e(emoji)}</b> <small>${n(count)}</small></span>`).join('')}</div>` : '<p class="muted">В анализируемом тексте эмодзи не найдены.</p>'}
      ${language.combos.length ? `<p class="muted">Сочетания: ${language.combos.slice(0,4).map(([value,count]) => `${e(value)} ${n(count)}`).join(' · ')}.</p>` : ''}
      </section>
      <section class="panel swear-panel"><div class="toolbar"><h2>Матометр</h2>${swear ? `<div class="chips">${chip('swear-mode','count','Сколько раз',!s.swearRate)}${chip('swear-mode','rate','На 100',s.swearRate)}</div>` : ''}</div>
      ${swear ? `<p class="feature-number">${s.swearRate ? (language.textCount ? n(swear.total / language.textCount * 100) : '—') : n(swear.total)}
      <small>${s.swearRate ? 'вхождений на 100 сообщений' : 'попаданий по словарю'}</small></p>
      <p class="muted">${n(swear.messages)} сообщений с совпадениями, ${n(language.textCount)} текстовых в выборке${s.swearRate ? `. Порог рейтинга: ${r.minShare} текстовых сообщений` : ''}.</p>
      ${rankList(r,ranking.slice(0,5),n)}
      ${detailSummary('Методика и словарь',`<p>Считаем свой текст и подписи. Пропускаем распознанные пересылки, цитаты, код, URL и имена пользователей. На 100 — совпадения, делённые на пригодные тексты, × 100.</p>` +
        table(['Правило','Шаблон'],swear.rules.map((rule) => [rule.label,rule.pattern])) +
        `<p>Исключения: ${swear.exceptions.map(e).join(', ') || 'нет'}.</p>`)}` : empty('Организатор отключил матометр.')}
      </section>
    </div>`);
}

export function swear(r, s) {
  const language = r.language;
  const info = language.swear;
  if (!info) return section('swear', 'Организатор отключил матометр.', empty('Матометр скрыт в настройках этого выпуска.'));
  const rate = (a) => a.textCount ? a.swear / a.textCount * 100 : 0;
  const ranking = personal(r).filter((a) => a.swear && (!s.swearRate || a.textCount >= r.minShare))
    .map((a) => [a.id, s.swearRate ? rate(a) : a.swear]).sort((a, b) => b[1] - a[1]);
  const topWords = info.topWords || [];
  const wordRows = topWords.map((item) => {
    const names = item.authors?.map((id) => named(r, id)?.name).filter(Boolean).join(', ') || '—';
    return [`«${item.word}»`, n(item.count), names, item.authorCount ? n(item.authorCount) : '—'];
  });
  return section('swear', 'Кто выражался крепче всех и какие слова звучали чаще.', `
    <div class="panel-grid">
      <section class="panel swear-panel">
        <div class="toolbar"><h2>Кто матерился больше всех</h2><div class="chips">${chip('swear-mode','count','Сколько раз',!s.swearRate)}${chip('swear-mode','rate','На 100',s.swearRate)}</div></div>
        <p class="feature-number">${s.swearRate ? (language.textCount ? n(info.total / language.textCount * 100) : '—') : n(info.total)}
        <small>${s.swearRate ? 'вхождений на 100 сообщений' : plural(info.total,'попадание по словарю','попадания по словарю','попаданий по словарю')}</small></p>
        <p class="muted">${messages(info.messages)} с совпадениями из ${n(language.textCount)} текстовых${s.swearRate ? `. Порог рейтинга: ${r.minShare} текстовых сообщений` : ''}.</p>
        ${rankList(r, ranking, n, (id) => {
          const a = named(r, id);
          return s.swearRate ? `${n(a.swear)} ${plural(a.swear,'раз','раза','раз')} всего` : a.textCount ? `${n(rate(a))} на 100 сообщений` : '';
        })}
      </section>
      <aside class="panel inset">
        <span class="label">Словарь 18+</span>
        <h2>Самые матерные слова</h2>
        ${wordRows.length ? table(['Слово','Всего','Чаще всех','У лидера'], wordRows)
          : empty(r.mode === 'protected' ? 'В закрытой сборке отдельные слова скрыты.' : 'Совпадений по словарю не найдено.')}
        ${info.families?.length ? `<h3>По корням</h3>${table(['Категория','Совпадения'], info.families.map(([label,count]) => [label, n(count)]))}` : ''}
      </aside>
    </div>
    ${detailSummary('Методика и словарь', `<p>Считаем авторский текст и подписи. Пропускаем пересылки, цитаты, код, URL и имена пользователей. На 100 — совпадения, делённые на пригодные тексты, × 100.</p>` +
      table(['Правило','Шаблон'], info.rules.map((rule) => [rule.label, rule.pattern])) +
      `<p>Исключения: ${info.exceptions.map(e).join(', ') || 'нет'}.</p>`)}`);
}

function networkGraph(r, s, pairs) {
  const actors = s.graphPerson ? [named(r,s.graphPerson), ...new Set(pairs.map((p) => named(r,p.a === s.graphPerson ? p.b : p.a)))].filter(Boolean).slice(0, 20) : r.authors.filter((a) => a.type === 'person').slice(0,20);
  if (!actors.length || !pairs.length) return empty('В этой выборке нет связей по прямым ответам.');
  const edgeList = pairs.filter((pair) => actors.some((a) => a.id === pair.a) && actors.some((a) => a.id === pair.b)).slice(0,40);
  const center = { x: 300, y: 180 };
  const max = Math.max(...actors.map((a) => a.count),1);
  const pos = new Map(actors.map((a,i) => {
    const angle = -Math.PI / 2 + i * Math.PI * 2 / actors.length;
    return [a.id,{ x: center.x + Math.cos(angle) * 217, y: center.y + Math.sin(angle) * 120, r: 12 + Math.sqrt(a.count/max)*13 }];
  }));
  return `<svg class="reply-graph" viewBox="0 0 600 360" role="group" aria-label="Интерактивная сеть прямых ответов">
    <defs>${actors.map((a, idx) => a.avatar ? `<clipPath id="graph-av-${idx}"><circle r="${pos.get(a.id).r}" cx="0" cy="0"/></clipPath>` : '').join('')}</defs>
    <ellipse cx="300" cy="180" rx="217" ry="120" class="graph-orbit"/>
    ${edgeList.map((p) => {
      const a = pos.get(p.a), b = pos.get(p.b);
      const width = 0.8 + (p.count / (edgeList[0]?.count || 1)) * 6;
      return `<g class="graph-edge ${p.id === s.pair ? 'chosen' : ''}" data-action="pair" data-value="${p.id}" role="button" tabindex="0" aria-label="${e(named(r,p.a)?.name)} и ${e(named(r,p.b)?.name)}: ${n(p.count)} ответов">
        <line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke-width="16" stroke="transparent"/><line class="edge-visible" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke-width="${width}"/></g>`;
    }).join('')}
    ${actors.map((a, idx) => {
      const p = pos.get(a.id);
      return `<g class="graph-node" role="button" tabindex="0" data-action="graph-person" data-value="${a.id}" aria-label="${e(a.name)}: ${messages(a.count)}" transform="translate(${p.x} ${p.y})"><circle r="${p.r}" fill="${palette[a.color]}"/>${a.avatar
        ? `<image href="${e(a.avatar)}" x="${-p.r}" y="${-p.r}" width="${p.r * 2}" height="${p.r * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#graph-av-${idx})"/><circle r="${p.r}" fill="none" stroke="${palette[a.color]}" stroke-width="2"/>`
        : `<text dy=".35em" text-anchor="middle" class="graph-initial">${e(a.name[0])}</text>`}
      <text y="${p.r+15}" text-anchor="middle" class="graph-name">${e(a.name.length > 12 ? a.name.slice(0,11)+'…' : a.name)}</text></g>`;
    }).join('')}</svg>`;
}

export function graphPairs(r, s) {
  if (s.graphPerson) return r.reply.pairs.filter((p) => p.a === s.graphPerson || p.b === s.graphPerson);
  const allowed = new Set(r.authors.filter((a) => a.type === 'person').slice(0,20).map((a) => a.id));
  return r.reply.pairs.filter((p) => allowed.has(p.a) && allowed.has(p.b)).slice(0,40);
}
export function graphOptions(r,s) {
  const match=s.graphQuery.toLocaleLowerCase('ru').trim();
  return authorOptions(r,s.graphPerson,'Все участники',r.authors.filter((a)=>a.type==='person' && (a.id===s.graphPerson || a.name.toLocaleLowerCase('ru').includes(match))));
}
export function network(r, s) {
  const pairs = graphPairs(r,s);
  const pair = pairs.find((p) => p.id === s.pair) || pairs[0];
  const person = named(r,s.graphPerson);
  const selectedNames = pair ? [named(r,pair.a),named(r,pair.b)] : [];
  const covered = r.reply.replies ? `${pct(r.reply.resolved / r.reply.replies)} (${n(r.reply.resolved)} из ${n(r.reply.replies)})` : 'нет ссылок на ответы';
  return section('network', 'Связи по прямым ответам в Telegram.', `
    <div class="toolbar network-controls"><div class="network-picker">${searchBox('graph-query','Поиск участника',s.graphQuery)}<label class="select-label"><span class="visually-hidden">Участник карты</span><select id="graph-person">${graphOptions(r,s)}</select></label></div>
    <p class="muted">Найден исходник: ${e(covered)}.</p></div>
    <div class="panel-grid">
      <section class="panel graph-panel">${networkGraph(r, {...s,pair:pair?.id}, pairs)}
      <p class="muted">Толще линия — больше ответов, крупнее узел — больше сообщений.</p>
      ${pairs.length ? detailSummary('Все пары в этом выборе',`<ul class="pair-list">${pairs.map((p) => `<li>${button('pair',p.id,`<span>${e(named(r,p.a)?.name)} и ${e(named(r,p.b)?.name)}</span><strong>${n(p.count)}</strong>`,'pair-row',p.id === pair?.id)}</li>`).join('')}</ul>`) : ''}</section>
      <aside class="panel inset"><span class="label">${person ? e(person.name) : 'Пары года'}</span><h2>${pair ? selectedNames.map((a) => e(a?.name)).join(' и ') : 'Нет связи'}</h2>
      ${pair ? `<div class="pair-stat"><span>${e(selectedNames[0]?.name)} → ${e(selectedNames[1]?.name)}</span><strong>${n(pair.ab)}</strong></div><div class="pair-stat"><span>${e(selectedNames[1]?.name)} → ${e(selectedNames[0]?.name)}</span><strong>${n(pair.ba)}</strong></div>
      <p class="muted">${pair.mutual === null ? 'Взаимность показываем от 10 ответов.' : `Взаимность: ${pct(pair.mutual)}.`}</p>
      ${detailSummary('Ответы по месяцам',table(['Месяц',`→ ${selectedNames[1]?.name}`,`→ ${selectedNames[0]?.name}`],r.month.map((m,i) => [monthLabel(m.key,r.year),n(pair.abMonths[i]),n(pair.baMonths[i])])))}
      <ul class="pair-list top-pairs">${pairs.slice(0,5).map((p) => `<li>${button('pair',p.id,`<span>${e(named(r,p.a)?.name)} и ${e(named(r,p.b)?.name)}</span><strong>${n(p.count)}</strong>`,'pair-row',p.id === pair.id)}</li>`).join('')}</ul>` : '<p class="muted">Попробуйте выбрать другого участника.</p>'}
      </aside>
    </div>
    ${detailSummary('Как считаются ответы', `<p>По дате ответа. Самоответы, корни тем, ссылки без оригинала и исключённые авторы не образуют пару. Взаимность — меньшее направление, делённое на большее.</p><p>Самоответы: ${n(r.reply.self)}. Корни тем: ${n(r.reply.topic)}. Без оригинала: ${n(r.reply.missing)}. Служебные, неизвестные и исключённые адресаты: ${n(r.reply.excluded)}.</p>` + table(['Автор','Отправил','Получил','Собеседники','Медиана ответа'], personal(r).map((a) => [a.name,n(a.sent),n(a.received),n(a.contacts),a.medianReply === null ? 'Меньше 10 ответов с временем' : duration(a.medianReply)])))}
  `);
}

export function timeline(r, s) {
  const hidden = s.tlHidden || [];
  const all = timelineItems(r, 'all', hidden);
  const hasReactions = all.some((item) => item.kind === 'reaction' || item.kind === 'both');
  const hasReplies = all.some((item) => item.kind === 'reply' || item.kind === 'both');
  const filter = (s.tlFilter === 'reaction' && hasReactions) || (s.tlFilter === 'reply' && hasReplies) ? s.tlFilter : 'all';
  const items = timelineItems(r, filter, hidden);
  const filters = hasReactions && hasReplies ? `<div class="chips" role="group" aria-label="Фильтр сообщений">
    ${chip('tl-filter','all','Все',filter === 'all')}
    ${chip('tl-filter','reaction','С реакциями',filter === 'reaction')}
    ${chip('tl-filter','reply','С ответами',filter === 'reply')}
  </div>` : '';
  const list = items.length ? `<ol class="tl-detail-list">${items.map((item, i) => `<li class="panel tl-detail-item${(s.tlIndex || 0) === i ? ' is-current' : ''}">
    <div class="tl-detail-head">
      <div class="tl-detail-badges">
        ${item.reactions ? `<span class="tl-detail-pill is-reaction">${icon('heart',13)} ${n(item.reactions)} ${plural(item.reactions,'реакция','реакции','реакций')}</span>` : ''}
        ${item.replies ? `<span class="tl-detail-pill is-reply">${icon('chat',13)} ${n(item.replies)} ${plural(item.replies,'ответ','ответа','ответов')}</span>` : ''}
      </div>
      <span class="muted">${e(item.msg.when)}</span>
    </div>
    <blockquote class="tl-detail-quote">${e(item.msg.text)}${item.msg.symbol && !item.msg.quote ? ` ${e(item.msg.symbol)}` : ''}</blockquote>
    <div class="tl-detail-foot">
      <span class="muted">${e([item.msg.person?.name, item.msg.quote && item.msg.formatLabel ? item.msg.formatLabel : ''].filter(Boolean).join(' · ') || 'Сообщение чата')}</span>
      <div class="form-actions">
        ${button('tl-hide', item.key, 'Скрыть', 'chip award-pick-btn')}
        ${button('tl-pick', i, (s.tlIndex || 0) === i ? 'На слайде' : 'Показать', 'chip award-pick-btn', (s.tlIndex || 0) === i)}
      </div>
    </div>
  </li>`).join('')}</ol>` : empty(hidden.length ? 'Все сообщения на таймлайне скрыты.' : 'В этой выборке пока нет сообщений с реакциями или прямыми ответами.');
  return section('timeline', 'Хронология самых залайканных и обсуждаемых сообщений.', `<div class="toolbar">${filters}<div class="form-actions">${hidden.length ? button('tl-restore','',`Вернуть скрытые (${n(hidden.length)})`,'chip award-pick-btn') : ''}<p class="muted">Показано: ${n(items.length)}.</p></div></div>${list}`);
}

export function moments(r, s) {
  const even = r.moments.filter((moment) => moment.count);
  const gallery = (event) => {
    if (!event.media) return '';
    const path = './' + e(event.media);
    if (/\.(mp4|webm)$/i.test(path)) return `<video controls preload="none" src="${path}"></video>`;
    if (/\.(mp3|ogg)$/i.test(path)) return `<audio controls preload="none" src="${path}"></audio>`;
    return `<img loading="lazy" src="${path}" alt="${e(event.title)}">`;
  };
  const peakStart = r.peak?.start ? sourceMessage(r, r.peak.start) : null;
  return section('moments', 'Истории, которые организатор добавил в выпуск.', `
    <div class="timeline">${r.moments.map((event,i) => `<details class="event"${s.moment === i ? ' open' : ''} data-moment="${i}"><summary><time datetime="${event.date}">${dateLabel(event.date)}</time><strong>${e(event.title)}</strong><span aria-hidden="true">+</span></summary>
      <div class="event-body">${event.caption ? `<p>${e(event.caption)}</p>` : ''}${event.quote ? `<blockquote>«${e(event.quote)}»</blockquote>` : ''}${gallery(event)}<p class="muted">В этот день: ${messages(event.count)}.</p></div></details>`).join('')}</div>
    ${!r.moments.length ? empty('Редактор ещё не добавил эпизоды. Дневные рекорды уже доступны в статистике.') : ''}
    ${r.peak ? `<div class="moment-record"><span>${icon('spark')} Самый насыщенный день</span><div><strong>${dateLabel(r.peak.key)}</strong><p>${messages(r.peak.count)}${r.peak.ties.length > 1 ? ` · ${n(r.peak.ties.length)} ${plural(r.peak.ties.length,'день','дня','дней')} с этим результатом` : ''}${even.find((m) => m.date === r.peak.key) ? ` · «${e(even.find((m) => m.date === r.peak.key).title)}»` : ''}</p>${peakStart ? `<p class="moment-start"><span>С чего начался день${peakStart.time ? ` (${e(peakStart.time)})` : ''}:</span> ${e(peakStart.text)}${peakStart.symbol && !peakStart.quote ? ` ${e(peakStart.symbol)}` : ''}${peakStart.person ? ` — <b>${e(peakStart.person.name)}</b>` : ''}</p>` : ''}</div></div>` : ''}
    ${personal(r).some((a)=>a.gapDays) ? detailSummary('Возвращения после паузы',table(['Автор','Самый длинный перерыв, дней'],personal(r).filter((a)=>a.gapDays).sort((a,b)=>b.gapDays-a.gapDays).map((a)=>[a.name,n(a.gapDays)]))) : ''}
    ${r.reply.biggestThread ? `<p class="muted">Самая большая ветка собрала ${n(r.reply.biggestThread)} прямых ответов на одну реплику.</p>` : ''}
  `);
}

export function awards(r, s) {
  const all = nominations(r);
  const message = r.coverage.partial ? 'Для номинаций нужно подтвердить полноту выгрузки.' : 'Нет номинаций для выбранного периода.';
  const extra = r.coverage.partial ? [] : r.awards.flatMap((award) => {
    if (all.some(({key}) => key === award.key)) return [];
    const authors = award.ids?.map((id) => named(r,id)?.name).filter(Boolean);
    const pairs = award.pairs?.map((id) => r.reply.pairs.find((pair) => pair.id===id)).filter(Boolean)
      .map((pair) => [named(r,pair.a)?.name,named(r,pair.b)?.name].join(' и '));
    const dates = award.dates?.map((date) => dateLabel(date));
    const winners = authors || pairs || dates || [];
    if (!winners.length) return [];
    const result = award.key==='stickerShare' ? pct(award.value) : award.key==='voice' && award.basis==='по сумме длительности' ? duration(award.value) : n(award.value);
    return [[award.title, winners.join(', ') + (winners.length>1 ? ' · совместное место' : ''), result]];
  });
  const cards = all.length ? `<ul class="award-list">${all.map((award, idx) => `<li class="panel award-entry${s?.award === idx ? ' is-current' : ''}">
    <div class="award-entry-head">
      <div class="award-entry-title">${icon(award.glyph,22)}<h2>${e(award.title)}</h2></div>
      ${button('pick-award', idx, s?.award === idx ? 'На слайде' : 'Показать', 'chip award-pick-btn', s?.award === idx)}
    </div>
    <p class="award-entry-score"><strong>${e(award.formatted)}</strong> · ${e(award.label.toLowerCase())}</p>
    ${award.entries ? `<ol class="award-records">${award.entries.map((entry) => `<li><strong>${e(entry.text)}</strong><small>${e([entry.person?.name,entry.when].filter(Boolean).join(' · '))}</small></li>`).join('')}</ol>`
      : award.people.length ? `<p class="award-entry-winners">${e(award.people.map((person) => person.name).join(' · '))}</p>`
        : awardPreview(award,'award-record-media') || (award.symbol ? `<p class="award-entry-winners">${e(award.symbol)}</p>` : '')}
    ${award.runners?.length ? `<div class="award-runners" aria-label="2, 3 и 4 место">${award.runners.map((item) => `<div class="award-runner"><span>#${item.rank}</span>${item.media ? awardPreview({ media: item.media, title: `Гифка № ${item.rank}` }, 'award-runner-media') : ''}<strong>${n(item.count)} ${plural(item.count,'раз','раза','раз')}</strong></div>`).join('')}</div>` : ''}
    ${award.ties > 1 ? `<p class="muted">Одинаковый результат · ${n(award.ties)}</p>` : ''}
    <p class="muted">${e(award.description)}</p>
  </li>`).join('')}</ul>` : '';
  return section('awards', all.length || extra.length ? 'Победители и правила подсчёта' : message, cards +
    (extra.length ? detailSummary('Ещё номинации',table(['Номинация','Кто или когда','Результат'],extra)) : ''));
}

export function quizContent(r, s) {
  const all = buildQuiz(r);
  const i = Math.min(s.question,all.length - 1);
  const current = all[i];
  const choice = s.answers[i];
  const done = s.quizDone;
  const correct = all.filter((q,j) => s.answers[j] === q.correct).length;
  const emoji = current?.kind === 'emoji';
  const compact = emoji || ['reaction','reply','hour'].includes(current?.kind);
  const threeWide = !compact && current?.options.length === 3;
  const context = current?.context;
  const entry = context?.entry;
  const verdict = quizVerdict(correct, all.length);
  const dots = all.length > 1 ? `<div class="quiz-dots" aria-hidden="true">${all.map((q, j) => {
    const answered = s.answers[j];
    const cls = answered ? (answered === q.correct ? 'is-right' : 'is-wrong') : (!done && j === i ? 'is-current' : '');
    return `<i class="${cls}"></i>`;
  }).join('')}</div>` : '';
  const basisMarkup = context?.basis || (!entry && context?.rows?.length) ? `<div class="quiz-basis"><p class="quiz-evidence-label">На основании чего</p>${context.basis ? `<p>${e(context.basis)}</p>` : ''}${context.rows?.length ? `<ul class="quiz-compare">${context.rows.map(([label,value]) => `<li><span>${e(label)}</span>${value ? `<strong>${e(value)}</strong>` : ''}</li>`).join('')}</ul>` : ''}</div>` : '';
  const entryMarkup = entry ? `<figure class="quiz-quote-box">
    <figcaption class="quiz-evidence-label">${e(context.label)}</figcaption>
    <blockquote>${entry.symbol ? `<span class="quiz-source-emoji emoji-glyph">${e(entry.symbol)}</span> ` : ''}${e(entry.text)}</blockquote>
    <p class="quiz-evidence-meta">${e(entry.meta)}</p>
  </figure>` : '';
  const evidence = context && (basisMarkup || entryMarkup) ? `<div class="quiz-evidence">${basisMarkup}${entryMarkup}</div>` : '';
  return !current ? empty('Для квиза нужно больше данных и однозначные рекорды.') : `
    <section class="panel quiz-panel">
    ${dots}
    ${done ? `<p class="label">Результат · ${n(correct)} из ${n(all.length)}</p><h2 tabindex="-1">${e(verdict.title)}</h2><p class="muted">${e(verdict.subtitle)}</p><div class="quiz-actions">${button('quiz-reset','', `${icon('refresh',15)} Сыграть заново`,'button')}</div>` :
    `<p class="label">Вопрос ${i+1} из ${all.length}</p><h2 tabindex="-1">${e(current.prompt)}</h2><div class="quiz-options${compact ? ' quiz-options-compact' : ''}${threeWide ? ' quiz-options-three' : ''}">${current.options.map(([value,label],j) => {
      const state = choice && value === current.correct ? 'correct' : choice === value ? 'wrong' : '';
      return `<button type="button" class="answer ${state}" data-action="answer" data-value="${e(value)}" aria-pressed="${choice === value}"${choice ? ' aria-disabled="true" tabindex="-1"' : ''}>
        <span class="answer-key" aria-hidden="true">${j+1}</span>
        <span class="answer-value${emoji ? ' emoji-glyph' : ''}">${e(label)}</span>
        ${state ? `<span class="answer-mark" aria-hidden="true">${state === 'correct' ? '✓' : '×'}</span><span class="visually-hidden">${state === 'correct' ? 'Правильный ответ' : 'Неверный ответ'}</span>` : ''}
      </button>`;
    }).join('')}</div>
    <div class="quiz-feedback" role="status">${choice ? `<strong>${choice === current.correct ? 'Верно!' : 'Почти!'}</strong>
      ${emoji ? `<span class="quiz-feedback-emoji emoji-glyph">${e(current.correct)}</span>` : ''}${e(current.fact)}` : ''}</div>
    ${choice ? `${evidence}<div class="quiz-actions">${button('quiz-next','',`${i+1<all.length ? 'Следующий вопрос' : 'Посмотреть результат'} ${icon('arrow')}`,'button primary')}</div>` : ''}`}
    </section>`;
}

export function cardChoices(r, s) {
  const query = s.cardQuery.toLocaleLowerCase('ru').trim();
  const matches = personal(r).filter((a) => a.name.toLocaleLowerCase('ru').includes(query));
  return matches.length ? `<ul class="card-choices">${matches.map((a)=>`<li>${button('card',a.id,`${avatar(a)}<span>${e(a.name)}</span>${icon('arrow',16)}`,'pair-row',s.card === a.id)}</li>`).join('')}</ul>` : empty('Участники не найдены.');
}

export function card(r, s) {
  const detail = personalCard(r,s.card);
  return section('card', 'Найдите себя и сохраните свой год в чате.', `<div class="panel-grid card-grid">
    <section class="panel"><h2>Чью карточку открыть?</h2>${searchBox('card-query','Введите имя',s.cardQuery)}<div id="card-results" aria-live="polite">${cardChoices(r,s)}</div>
    ${detail ? `<div class="card-actions">${button('personal-png','',icon('download')+' Скачать личную карточку','button primary')}<p class="muted">PNG 1080 × 1920. Имя, год и четыре показателя.</p></div>` : ''}</section>
    ${detail ? `<div class="share-card"><p>${icon('spark',16)} ${e(r.chat)} <span>${e(r.year)}</span></p><div class="share-identity">${avatar(detail.a)}<h2>${e(detail.a.name)}</h2>${detail.award ? `<strong>${e(detail.award)}</strong>` : ''}</div>${cards(detail.stats)}<p class="share-end">Этот чат пережил ещё один год.</p></div>` : '<div class="panel card-placeholder"><div aria-hidden="true">✷</div><p>Выберите имя, чтобы увидеть карточку.</p></div>'}
  </div>`);
}

export function summary(r) {
  const records = recordNominations(r);
  return section('summary', periodLabel(r), `<div class="headline-stats">${cards(summaryStats(r))}</div>
    ${records.length ? `<section class="panel"><h2>Рекорды чата</h2>${table(['Рекорд','Результат'],records.map((item) => [item.title,item.formatted === '—' ? item.label : `${item.formatted} · ${item.label.toLowerCase()}`]))}
    <a class="button" href="#awards">К номинациям ${icon('arrow',16)}</a></section>` : ''}`);
}
