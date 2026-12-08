import { avatar, buildQuiz, chapters, dateLabel, detailSummary, e, extractAvatarEntries, icon, matchAvatars, n, nominations, normAvatarKey, pct, personal, plural, table, timelineItems } from './ui.mjs';
import { awards, card, cardChoices, graphOptions, graphPairs, mediaFormats, moments, network, numbers, people, personRows, shifts, summary, swear, timeline as timelineView, words } from './views.mjs';
import { storyBackdropKey, storyViews, timelineCardBody } from './story.mjs';
import { attachStoryBackdrop } from './assets/story-backdrops.mjs';
import { createMusic } from './assets/story-music.mjs';
import { createStoryFX } from './assets/story-fx.mjs';

const stage = document.querySelector('#stage');
const storyContent = document.querySelector('#story-content');
const navigation = document.querySelector('#navigation');
const header = document.querySelector('#header');
const dialog = document.querySelector('#dialog');
const live = document.querySelector('#notification');
const toastBar = document.querySelector('#story-toast');
const detailViews = [null,null,numbers,people,shifts,mediaFormats,words,swear,swear,network,timelineView,moments,awards,card,summary];
let report;
let initial;
let state = {};
let openedBy = null;
let worker;
let activeExport = null;
let exportUrls = [];
let mediaUrls = [];
let avatarUrls = [];
let avatarPool = [];
let bundledAvatars = { entries: [], aliases: {}, pool: [], importConfig: {} };
let droppedMedia = null;
let toastTimer = 0;
const AVATAR_STORE_KEY = 'itogi-rodnya-avatar-overrides-v1';
let detailReturn = null;
let shownChapter = null;
let storyTimer = 0;
let countFrame = 0;
let tlFrame = 0;
let tlScrubPointer = null;
let packRipFrame = 0;
let packRevealTimer = 0;
let packDrag = null;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const music = (window.AudioContext || window.webkitAudioContext) ? createMusic() : null;
let soundOn = false;
let changingSound = false;
const backdrop = attachStoryBackdrop(document.querySelector('#story-background'),document.querySelector('#story-canvas'),reduceMotion,music?.pulse);
const fx = createStoryFX({ canvas:document.querySelector('#story-fx'), stage, backdrop, reduceMotion, onSfx:(kind) => music?.sfx(kind) });
const topChatEmojis = () => {
  const list = report?.language?.emoji?.slice(0,3).map(([glyph]) => glyph).filter(Boolean) || [];
  return list.length ? list : ['✨'];
};
const scrollable = () => stage.scrollHeight > stage.clientHeight + 1;
const swipeBounds = new ResizeObserver(() => stage.toggleAttribute('data-vertical-swipe',!scrollable()));
swipeBounds.observe(stage);
swipeBounds.observe(storyContent);

function peakIndex(values) {
  if (!values?.length) return 0;
  return values.reduce((best, value, i) => value > values[best] ? i : best, 0);
}

function defaultFormat(r) {
  const shortlist = ['sticker', 'voice', 'round'];
  const bestShort = shortlist.filter((k) => r.formats[k]?.count > 0).sort((a, b) => r.formats[b].count - r.formats[a].count)[0];
  if (bestShort) return bestShort;
  const bestAny = Object.keys(r.formats).filter((k) => r.formats[k]?.count > 0).sort((a, b) => r.formats[b].count - r.formats[a].count)[0];
  return bestAny || 'sticker';
}

function fresh(r) {
  const max = peakIndex(r.month.map((m) => m.count));
  const format = defaultFormat(r);
  const formatMonth = peakIndex(r.formats[format]?.monthly);
  return { month: max, sort: 'desc', personQuery: '', heatPerson: '', cell: null, shiftRate: false, format, formatDuration: false, formatMonth, swearRate: false,
    graphPerson: '', graphQuery: '', pair: '', tlIndex: 0, tlFilter: 'all', tlPlaying: false, tlHidden: [], summaryOpened: false, moment: r.moments.length ? 0 : null, award: 0, question: 0, answers: {}, quizDone: false, card: personal(r)[0]?.id || '', cardQuery: '', cardFlipped: false, emojiCombo: 0 };
}

function chapter() {
  const hash = location.hash.slice(1);
  if (hash === 'main') return shownChapter ?? 0;
  return Math.max(0,chapters.findIndex(([id]) => id === hash));
}

function go(id, cardOrigin) {
  const hash = `#${id}`;
  if (location.hash !== hash) {
    location.hash = hash;
    if (cardOrigin) history.replaceState({ cardOrigin },'');
  } else render();
}

function neighbour(index,direction) {
  if (chapters[index][0] === 'card' && direction < 0 && history.state?.cardOrigin === 'people') {
    return chapters.find(([id]) => id === 'people');
  }
  return chapters[index+direction];
}

function nav(index) {
  const hasQuiz = buildQuiz(report).length > 0;
  if (!index) return `<nav class="story-nav story-nav-start" aria-label="Навигация по выпуску">
    <a class="story-skip" href="#${hasQuiz ? 'numbers' : 'people'}">${hasQuiz ? 'Сразу к цифрам' : 'К участникам'}</a>
    <a class="button story-next" href="#${hasQuiz ? 'quiz' : 'numbers'}">${hasQuiz ? 'Начать с квиза' : 'Смотреть итоги'} ${icon('arrow')}</a></nav>`;
  const previous = neighbour(index,-1), next = neighbour(index,1);
  const quiz = chapters[index][0] === 'quiz';
  const skipQuiz = quiz && !state.quizDone && hasQuiz;
  const nextChapter = next?.[0] || 'numbers';
  const forward = skipQuiz ? `<a class="button story-secondary" href="#${nextChapter}">Пропустить квиз</a>`
    : quiz ? `<a class="button story-next" href="#${nextChapter}">К итогам года ${icon('arrow')}</a>`
    : next?.[0] === 'summary' ? `<a class="button story-next story-summary-link" href="#summary" aria-label="К итогам чата">К итогам ${icon('arrow')}</a>`
    : next ? `<a class="button story-next" href="#${next[0]}" aria-label="Дальше: ${e(next[1])}">Дальше ${icon('arrow')}</a>`
    : '<a class="button story-secondary" href="#cover">К обложке</a>';
  return `<nav class="story-nav" aria-label="Навигация по выпуску">
    <a class="button story-secondary story-back" href="#${previous[0]}" aria-label="Назад: ${e(previous[1])}">${icon('back')}<span class="story-back-label">Назад</span></a>
    ${detailViews[index] ? `<button class="button story-detail-btn" data-action="detail" type="button">${chapters[index][0] === 'card' ? 'Все участники' : 'Подробнее'}</button>` : `<span class="story-counter">Глава ${index} из ${chapters.length-1}</span>`}
    ${forward}
  </nav>`;
}

function chrome(index) {
  const mode = report.mode === 'demo'
    ? '<span class="story-mode-full">Демо на вымышленных данных</span><span class="story-mode-short">Демо</span>'
    : report.mode === 'local'
      ? (report === initial ? 'Итоги года' : 'Локальный отчёт')
      : 'Закрытый выпуск';
  header.innerHTML = `<div class="story-header-inner">
    <nav class="story-progress" aria-label="Прогресс выпуска">${chapters.map(([id,title],i) =>
      `<a class="${i === 0 ? 'cover-step ' : ''}${i<index ? 'done' : ''}" href="#${id}" aria-label="${e(title)}" title="${e(title)}"${index === i ? ' aria-current="step"' : ''}></a>`).join('')}</nav>
    <div class="story-chrome"><a class="brand story-brand" href="#cover"><img src="./assets/snow.svg" alt="" width="36" height="36"><span><b>${e(report.chat)}</b><small>${e(report.year)} · ${mode}</small></span></a>
    <div class="story-actions">
      ${music ? `<button class="story-round" type="button" data-action="sound" aria-label="Музыка" aria-pressed="${soundOn}" title="${soundOn ? 'Выключить музыку' : 'Включить музыку'}">${icon(soundOn ? 'sound' : 'mute',18)}</button>` : ''}
      ${report.mode !== 'protected'
        ? `<button class="story-round" type="button" data-action="import" aria-label="Импорт JSON" title="Импорт JSON">${icon('upload',18)}</button>`
        : `<button class="story-round" type="button" data-action="export" aria-label="Выгрузить" title="Выгрузить">${icon('download',18)}</button>`}
      <button class="story-round" type="button" data-action="menu" aria-label="Оглавление" title="Оглавление">${icon('menu',19)}</button>
    </div></div></div>`;
}

function syncAutoplayVideos(root = document) {
  for (const video of root.querySelectorAll('video[data-gif-autoplay]')) {
    video.muted = true;
    video.defaultMuted = true;
    video.loop = true;
    video.playsInline = true;
    if (reduceMotion.matches) {
      video.pause();
    } else if (video.paused) {
      const startPlay = () => {
        if (!reduceMotion.matches && video.isConnected && video.paused) void video.play().catch(() => undefined);
      };
      if (video.readyState >= 2) startPlay();
      else {
        video.addEventListener('loadeddata', startPlay, { once: true });
        startPlay();
      }
    }
  }
}

function render() {
  if (!report) return;
  const index = chapter();
  const previous = shownChapter;
  shownChapter = index;
  stopStoryMotion();
  stopTimelinePlay();
  stopPackMotion();
  chrome(index);
  storyContent.innerHTML = storyViews[index](report,state);
  syncAutoplayVideos(storyContent);
  backdrop.show(storyBackdropKey(index,report,state),previous === null ? 0 : Math.sign(index-previous));
  const moods = [.34,.60,.54,.70,.24,.82,.39,.76,.72,.45,.66,.53,.73,.34,.78];
  music?.setMood({ energy:moods[index] ?? .5, prog:index >= 11 ? 1 : 0 });
  navigation.innerHTML = nav(index);
  stage.scrollTop = 0;
  document.title = `${report.chat} · ${index ? chapters[index][1] : 'Итоги чата'}`;
  if (previous !== index && !reduceMotion.matches) animateStory(previous === null ? 'intro' : index > previous ? 'next' : 'back');
}

function stopStoryMotion() {
  clearTimeout(storyTimer);
  cancelAnimationFrame(countFrame);
  delete stage.dataset.enter;
  const counter = stage.querySelector('[data-tally]');
  if (counter) counter.textContent = n(Number(counter.dataset.tally));
}

function animateStory(direction) {
  stage.dataset.enter = direction;
  storyTimer = window.setTimeout(stopStoryMotion,960);
  const counter = stage.querySelector('[data-tally]');
  const total = Number(counter?.dataset.tally);
  if (!counter || !total) return;
  const start = performance.now() + 85;
  counter.textContent = '0';
  const tick = (now) => {
    if (!counter.isConnected || Number(counter.dataset.tally) !== total) return;
    const time = Math.max(0,Math.min(1,(now-start)/650));
    counter.textContent = n(Math.round(total*(1-(1-time)**3)));
    if (time < 1) countFrame = requestAnimationFrame(tick);
  };
  countFrame = requestAnimationFrame(tick);
}
reduceMotion.addEventListener('change',({ matches }) => { if (matches) stopStoryMotion(); syncAutoplayVideos(); });

function nodeKey(node) {
  if (node.nodeType !== Node.ELEMENT_NODE) return null;
  if (node.id) return `id:${node.id}`;
  if (node.dataset.action) return `action:${node.dataset.action}:${node.dataset.value}`;
  if (node.matches('li') && node.firstElementChild?.matches('[data-action]')) return `item:${nodeKey(node.firstElementChild)}`;
  if (node.matches('details')) return `details:${node.firstElementChild?.textContent}`;
  if (node.matches('option[value]')) return `option:${node.value}`;
  return null;
}

function syncNode(current, next) {
  if (current.isEqualNode(next)) return;
  if (current.nodeType !== Node.ELEMENT_NODE) {
    current.nodeValue = next.nodeValue;
    return;
  }
  const preserve = (name) => current.localName === 'details' && name === 'open';
  for (const name of current.getAttributeNames()) {
    if (!preserve(name) && !next.hasAttribute(name)) current.removeAttribute(name);
  }
  for (const { name, value } of next.attributes) {
    if (!preserve(name) && current.getAttribute(name) !== value) current.setAttribute(name,value);
  }
  syncChildren(current,next);
  if (current.localName === 'select' && current.value !== next.value) current.value = next.value;
}

function syncChildren(parent, nextParent) {
  const existing = new Set(parent.childNodes);
  const keyed = new Map([...existing].flatMap((node) => {
    const key = nodeKey(node);
    return key ? [[key,node]] : [];
  }));
  let cursor = parent.firstChild;
  for (const next of nextParent.childNodes) {
    const key = nodeKey(next);
    const similar = (node) => node.nodeType === next.nodeType && (
      node.nodeType !== Node.ELEMENT_NODE || (
        node.localName === next.localName && node.namespaceURI === next.namespaceURI && nodeKey(node) === key
        && (key || node.getAttribute('class') === next.getAttribute('class'))
      )
    );
    const found = key ? keyed.get(key) : cursor && similar(cursor) ? cursor : [...existing].find(similar);
    const current = found && existing.has(found) && similar(found) ? found : next.cloneNode(true);
    if (current !== cursor) parent.insertBefore(current,cursor);
    if (existing.delete(current)) syncNode(current,next);
    cursor = current.nextSibling;
  }
  for (const node of existing) node.remove();
}

function updateMarkup(parent, markup) {
  const template = document.createElement('template');
  template.innerHTML = markup;
  syncChildren(parent,template.content);
}

function changeRender(trigger) {
  const index = chapter();
  const detail = trigger?.closest('#chapter-detail') || (dialog.open && dialog.querySelector('#chapter-detail'));
  const root = detail || storyContent;
  const scroller = detail ? dialog : stage;
  const anchor = trigger instanceof SVGElement ? trigger.closest('.graph-panel') : trigger;
  const top = anchor?.getBoundingClientRect().top;
  const active = document.activeElement;
  const hadFocus = root.contains(active);
  if (detail) updateMarkup(detail,detailViews[index](report,state));
  updateMarkup(storyContent,storyViews[index](report,state));
  syncAutoplayVideos(detail || storyContent);
  if (detail) syncAutoplayVideos(storyContent);
  backdrop.show(storyBackdropKey(index,report,state),Number(trigger?.dataset.value) < 0 ? -1 : 1);
  if (chapters[index][0] === 'quiz') updateMarkup(navigation,nav(index));
  if (hadFocus && document.activeElement !== active) {
    const focus = active.isConnected && !active.closest('[inert]') ? active
      : active.dataset.action === 'card-flip' ? stage.querySelector(`.story-card-${state.cardFlipped ? 'back' : 'front'} [data-action="card-flip"]`)
      : active.dataset.action?.startsWith('quiz-') ? stage.querySelector('.quiz-panel h2[tabindex]')
      : null;
    focus?.focus({ preventScroll:true });
  }
  if (trigger?.dataset.action === 'quiz-next' || trigger?.dataset.action === 'quiz-reset') stage.scrollTop = 0;
  if (anchor?.isConnected && top >= 0 && top < window.innerHeight) {
    const delta = anchor.getBoundingClientRect().top - top;
    if (Math.abs(delta) > 0.5) scroller.scrollBy({ top:delta, behavior:'instant' });
  }
}

function showDialog(title, body, opener, detail = false, theme = '') {
  if (opener && !dialog.open) openedBy = opener;
  dialog.classList.toggle('story-detail-dialog',detail);
  if (detail && theme) dialog.dataset.theme = theme;
  else delete dialog.dataset.theme;
  dialog.innerHTML = `<header class="dialog-head"><h2 id="dialog-title">${e(title)}</h2><div class="form-actions">
    ${detail ? `<button class="button icon-button" type="button" data-action="detail-export" aria-label="Выгрузить подробности" title="Выгрузить подробности">${icon('download',17)}</button>` : ''}
    <button class="button icon-button" type="button" data-action="close" autofocus aria-label="Закрыть">${icon('close')}</button></div></header><div class="dialog-body">${body}</div>`;
  if (!dialog.open) dialog.showModal();
  else dialog.querySelector('[data-action=close]').focus();
  stopTimelinePlay();
  stopPackMotion();
  backdrop.pause(true);
  dialog.scrollTop = 0;
}

function showDetail(trigger) {
  const index = chapter();
  const content = detailViews[index];
  if (content) {
    showDialog(chapters[index][0] === 'card' ? 'Все участники' : chapters[index][1],`<div id="chapter-detail">${content(report,state)}</div>`,trigger,true,chapters[index][2]);
    syncAutoplayVideos(dialog);
  }
}

function showMenu(trigger) {
  showDialog('Оглавление', `<nav class="menu-list" aria-label="Главы выпуска">${chapters.map(([id,title],i) =>
    `<a href="#${id}"${chapter() === i ? ' aria-current="page"' : ''}><span>${String(i).padStart(2,'0')}</span>${e(title)}</a>`).join('')}</nav>
    <div class="form-actions">
      ${report.mode !== 'protected' ? '<button class="button" type="button" data-action="import">Импорт JSON</button>' : ''}
      ${report.mode !== 'protected' ? '<button class="button" type="button" data-action="avatars">Аватарки</button>' : ''}
      <button class="button" type="button" data-action="export">Выгрузить</button>
      ${report.mode === 'local' ? '<button class="button" type="button" data-action="diagnostics">Диагностика</button>' : ''}
      <button class="button" type="button" data-action="method">Методика</button>
    </div>`,trigger);
}

function formatBytes(bytes) {
  const value = Number(bytes) || 0;
  if (value >= 1024 * 1024) return `${n(value / (1024 * 1024))} МБ`;
  if (value >= 1024) return `${Math.max(1, Math.round(value / 1024))} КБ`;
  return `${value} Б`;
}

async function readDirectoryEntries(reader) {
  const all = [];
  for (;;) {
    const batch = await new Promise((resolve, reject) => reader.readEntries(resolve, reject));
    if (!batch.length) break;
    all.push(...batch);
  }
  return all;
}

async function collectDroppedEntry(entry, prefix = '') {
  if (!entry) return [];
  if (entry.isFile) {
    try {
      const file = await new Promise((resolve, reject) => entry.file(resolve, reject));
      return [{ file, path: prefix ? `${prefix}/${file.name}` : file.name }];
    } catch {
      return [];
    }
  }
  if (entry.isDirectory) {
    try {
      const next = prefix ? `${prefix}/${entry.name}` : entry.name;
      const children = await readDirectoryEntries(entry.createReader());
      const nested = await Promise.all(children.map((child) => collectDroppedEntry(child, next)));
      return nested.flat();
    } catch {
      return [];
    }
  }
  return [];
}

async function readDroppedFiles(dataTransfer) {
  const items = Array.from(dataTransfer?.items || []);
  const entries = items.map((item) => item.webkitGetAsEntry?.()).filter(Boolean);
  if (entries.length) {
    const nested = await Promise.all(entries.map((entry) => collectDroppedEntry(entry)));
    return nested.flat();
  }
  return Array.from(dataTransfer?.files || [], (file) => ({ file, path: file.webkitRelativePath || file.name }));
}

function syncImportDrop(input, customMedia = null) {
  const zone = input?.closest('[data-import-drop]');
  if (!zone) return;
  const kind = zone.dataset.importDrop;
  const iconEl = zone.querySelector('.import-drop-icon');
  const hintEl = zone.querySelector('[data-import-hint]');
  const badgeEl = zone.querySelector('[data-import-badge]');
  const files = kind === 'media' && customMedia
    ? customMedia
    : Array.from(input.files || [], (file) => ({ file, path: file.webkitRelativePath || file.name }));
  const filled = files.length > 0;
  zone.classList.toggle('is-filled', filled);
  if (kind === 'file') {
    if (filled) {
      const file = files[0].file;
      if (iconEl) iconEl.innerHTML = icon('check', 24);
      if (hintEl) { hintEl.textContent = file.name; hintEl.title = file.name; }
      if (badgeEl) badgeEl.textContent = formatBytes(file.size);
    } else {
      if (iconEl) iconEl.innerHTML = icon('upload', 24);
      if (hintEl) { hintEl.innerHTML = 'Перетащите <b>result.json</b> или нажмите для выбора'; hintEl.removeAttribute('title'); }
      if (badgeEl) badgeEl.textContent = report.mode === 'local' ? 'Или текущий отчёт' : 'Обязательно';
    }
  } else if (kind === 'media') {
    if (filled) {
      const firstPath = files[0]?.path || '';
      const folder = firstPath.includes('/') ? firstPath.split('/')[0] : 'Выбранные файлы';
      const avatarEntries = extractAvatarEntries(files);
      const avatarSet = new Set(avatarEntries.map((entry) => entry.asset));
      const mediaCount = files.filter(({ file: asset, path: filePath }) => !avatarSet.has(asset) && /\.(gif|mp4|webm|webp|png|jpe?g|avif|tgs)$/i.test(filePath)).length;
      const avatarCount = avatarEntries.length;
      const parts = [];
      if (mediaCount) parts.push(`${n(mediaCount)} ${plural(mediaCount, 'медиафайл', 'медиафайла', 'медиафайлов')}`);
      if (avatarCount) parts.push(`${n(avatarCount)} ${plural(avatarCount, 'аватарка', 'аватарки', 'аватарок')}`);
      if (!parts.length) parts.push(`${n(files.length)} ${plural(files.length, 'файл', 'файла', 'файлов')}`);
      if (iconEl) iconEl.innerHTML = icon('check', 24);
      if (hintEl) { hintEl.textContent = folder; hintEl.title = folder; }
      if (badgeEl) badgeEl.textContent = parts.join(' · ');
    } else {
      if (iconEl) iconEl.innerHTML = icon('folder', 24);
      if (hintEl) { hintEl.innerHTML = 'Превью GIF, стикеров и фото из папки <b>avatars</b>'; hintEl.removeAttribute('title'); }
      if (badgeEl) badgeEl.textContent = 'Необязательно';
    }
  }
  const status = input.form?.querySelector('#import-status');
  if (filled && status?.classList.contains('error')) {
    status.textContent = '';
    status.classList.remove('error');
  }
}

function showImport(trigger) {
  droppedMedia = null;
  const supportsDir = 'webkitdirectory' in document.createElement('input');
  const isLocal = report.mode === 'local';
  showDialog('Импорт Telegram JSON', `
  <p class="import-lead">Выберите <strong>result.json</strong> отдельного чата — всё считается локально в браузере и никуда не отправляется.</p>
  <form id="import-form" class="import-form">
    <div class="import-zones">
      <label class="import-drop" data-import-drop="file">
        <input class="import-input" name="file" type="file" accept=".json,application/json"${isLocal ? '' : ' required'}>
        <span class="import-drop-icon" aria-hidden="true">${icon('upload', 24)}</span>
        <span class="import-drop-title">Экспорт чата</span>
        <span class="import-drop-hint" data-import-hint>Перетащите <b>result.json</b> или нажмите для выбора</span>
        <span class="import-drop-badge" data-import-badge>${isLocal ? 'Или текущий отчёт' : 'Обязательно'}</span>
      </label>
      <label class="import-drop" data-import-drop="media">
        <input class="import-input" name="media" type="file"${supportsDir ? ' webkitdirectory multiple' : ' accept="image/*" multiple'}>
        <span class="import-drop-icon" aria-hidden="true">${icon('folder', 24)}</span>
        <span class="import-drop-title">${supportsDir ? 'Папка с медиа' : 'Фото участников'}</span>
        <span class="import-drop-hint" data-import-hint>${supportsDir ? 'Превью GIF, стикеров и фото из папки <b>avatars</b>' : 'Выберите фото с именами участников'}</span>
        <span class="import-drop-badge" data-import-badge>Необязательно</span>
      </label>
    </div>
    <div class="import-actions">
      <button class="button primary import-submit" type="submit">Рассчитать итоги ${icon('arrow', 18)}</button>
      ${isLocal ? `<div class="import-secondary-row"><button class="button import-demo-btn" type="button" data-action="avatars">Настроить аватарки</button>${report !== initial ? `<button class="button import-demo-btn" type="button" data-action="demo">${initial?.mode === 'demo' ? 'Вернуться к демо' : 'Вернуться к отчёту'}</button>` : ''}</div>` : ''}
    </div>
    <p class="muted import-status" id="import-status" role="status"></p>
  </form>`,trigger);
}

function avatarManagerMarkup() {
  const members = personal(report);
  const withPhoto = members.filter((a) => a.avatar).length;
  const supportsDir = 'webkitdirectory' in document.createElement('input');
  const assignedUrls = new Set(members.map((a) => a.avatar).filter(Boolean));
  const sortedPool = [...avatarPool].sort((a, b) => Number(assignedUrls.has(a.url)) - Number(assignedUrls.has(b.url)) || a.name.localeCompare(b.name, 'ru'));
  return `<div class="avatar-mgr" data-avatar-mgr>
    <div class="avatar-mgr-bar">
      <p class="import-lead">Фото подключены у <strong>${n(withPhoto)} из ${n(members.length)}</strong> ${plural(members.length, 'участника', 'участников', 'участников')}. Загрузите папку <strong>avatars</strong> или выберите фото — они сопоставятся автоматически, а остальные можно выбрать вручную.</p>
      <div class="avatar-mgr-upload" data-avatar-drop>
        ${supportsDir ? `<label class="button primary avatar-upload-btn">${icon('folder', 17)} Выбрать папку<input type="file" webkitdirectory multiple data-avatar-batch="dir" class="visually-hidden"></label>` : ''}
        <label class="button ${supportsDir ? '' : 'primary '}avatar-upload-btn">${icon('upload', 17)} Выбрать фото<input type="file" accept="image/*" multiple data-avatar-batch="files" class="visually-hidden"></label>
      </div>
    </div>
    <ul class="avatar-mgr-list">${members.map((a) => `<li class="avatar-mgr-row">
      ${avatar(a, 'avatar-mgr-thumb')}
      <span class="avatar-mgr-name" title="${e(a.name)}">${e(a.name)}</span>
      <div class="avatar-mgr-controls">
        ${sortedPool.length ? `<select class="avatar-mgr-select" data-avatar-assign="${e(a.id)}" aria-label="Выбрать фото для ${e(a.name)}">
          <option value="">Без фото</option>
          ${sortedPool.map((item) => `<option value="${e(item.url)}"${a.avatar === item.url ? ' selected' : ''}>${e(item.name)}</option>`).join('')}
        </select>` : ''}
        <label class="button icon-button avatar-mgr-pick" title="Загрузить фото для ${e(a.name)}" aria-label="Загрузить фото для ${e(a.name)}">${icon('camera', 16)}<input type="file" accept="image/*" data-avatar-one="${e(a.id)}" class="visually-hidden"></label>
        ${a.avatar ? `<button type="button" class="button icon-button avatar-mgr-clear" data-action="avatar-clear" data-value="${e(a.id)}" aria-label="Убрать фото ${e(a.name)}" title="Убрать фото">${icon('close', 15)}</button>` : ''}
      </div>
    </li>`).join('')}</ul>
  </div>`;
}

function showAvatars(trigger) {
  showDialog('Аватарки участников', avatarManagerMarkup(), trigger);
}

function refreshAvatarDialog() {
  const mgr = dialog.open && dialog.querySelector('[data-avatar-mgr]');
  if (mgr) mgr.outerHTML = avatarManagerMarkup();
}

function diagnostics(trigger) {
  const d = report.diagnostics;
  if (!d) return;
  const findings = d.suggestions;
  showDialog('Диагностика импорта', `<p>В файле: с ${dateLabel(d.first,true)} по ${dateLabel(d.last,true)}. Даты сообщений сами по себе не подтверждают полноту.</p>
    ${report.coverage.partial ? '<p class="notice">В истории один известный автор или публичная группа. Перед закрытой сборкой проверьте покрытие экспорта.</p>' : ''}
    ${table(['Проверка','Записей'],[
      ['Учтено сообщений',n(d.unique)],['Дубликаты',n(d.duplicates)],['Некорректная дата',n(d.invalidDate)],['Без валидного ID сообщения',n(d.invalidId)],
      ['Служебные записи периода',n(d.service)],['Исключено в периоде',n(d.excluded)],['Неизвестный автор',n(d.unknown)],['Ответы без исходника',n(d.missing)],
      ['Самоответы',n(d.self)],['Корни тем',n(d.topic)],['Найдены исходники',n(d.resolved)],['Голосовые и кружки без времени',n(d.withoutDuration)]])}
    ${findings ? detailSummary('Черновик фраз для редактора',table(['Фраза','Сообщения','Авторы'],findings.phrases.map((x) => [x.value,n(x.count),n(x.authors)]))) +
    detailSummary('Фирменные словечки',table(['Токен','Автор','У него / у остальных на 100'],findings.words.map((x) => [x.value,x.author,`${n(x.rate)} / ${n(x.otherRate)}`]))) +
    detailSummary('Дни, ветки и домены',table(['День','Сообщения'],findings.spikes.map(([day,count]) => [dateLabel(day),n(count)])) +
    table(['ID исходной реплики','Ответы'],findings.threads.map(({id,count}) => [id,n(count)])) + table(['Домен','Ссылки'],findings.domains)) : ''}
    ${Object.keys(d.services).length ? detailSummary('Служебные события',table(['Действие','Записи'],Object.entries(d.services))) : ''}`,trigger);
}

function method(trigger) {
  showDialog('Как считаются итоги', `<p>Одна запись Telegram типа message, один голос в общем счёте. Дубли по ID пропускаются. Часовой пояс — ${e(report.timezone)}. Конец периода исключается.</p>
    <p>Фото с подписью даёт одно сообщение, одно фото и один пригодный текст. Альбомы считаются по записям. Пересылка учитывается в активности отправителя, её текст исключается из словаря.</p>
    <p>Граф построен по reply_to_message_id. Толщина линии — число ответов двух людей, размер узла — число сообщений. Источник может предшествовать началу отчёта.</p>
    <p>Для рекорда ответов сообщение и ответы должны попасть в выбранный период. Учитываются прямые ответы других участников. Самое залайканное сообщение выбирается по сумме реакций из поля Telegram.</p>
    <p>В топ слов попадают слова нескольких участников. Служебные слова, имена из профилей, распознанные пересылки и ссылки пропускаются. GIF и стикеры группируются по идентификатору или файлу. Рейтинг по эмодзи стикеров считается отдельно.</p>
    <p>Выгруженные PNG и видео сохраняются на устройство. Личная PNG-карточка содержит имя, год, чат и безопасные показатели.</p>
    <p>Поддержка дополнительных полей Telegram: ${report.extra.reactionCoverage ? `${n(report.extra.reactions)} реакций на ${n(report.extra.reactionCoverage)} сообщениях с полем реакций (снимок на дату экспорта).` : 'поле реакций отсутствует.'} Изменено сообщений по полю экспорта: ${n(report.extra.edited)}.</p>
    ${report.extra.forum?.length ? detailSummary('Сообщения по распознанным темам',table(['Тема','Сообщения'],report.extra.forum.map((count,i)=>[`Тема ${i+1}`,n(count)]))) : '<p>Разбивка на темы недоступна для этой выгрузки.</p>'}`,trigger);
}

function showExport(trigger, detail = false) {
  if (detail) {
    const snapshot = document.createDocumentFragment();
    detailReturn = { snapshot, scrollTop:dialog.scrollTop, focus:trigger, theme:dialog.dataset.theme || '' };
    snapshot.append(...dialog.childNodes);
  }
  showDialog('Выгрузить итоги', `<p>Текущий экран: <strong>${e(chapters[chapter()][1])}</strong>${detail ? ' · подробности' : ''}. Экспорт использует выбранные фильтры.</p>
  <form id="export-form">
    ${detail ? '<input type="hidden" name="detail" value="yes">' : ''}
    <fieldset><legend>Размер</legend>
      <label class="radio"><input type="radio" name="size" value="desktop" checked> Десктоп · 1920 × 1080</label>
      <label class="radio"><input type="radio" name="size" value="mobile"> Телефон · 1080 × 1920</label>
    </fieldset>
    <label>Что сохранить <select name="kind"><option value="png">Текущий экран · PNG</option><option value="motion">Текущий экран · анимация</option><option value="full">Все главы · анимация</option></select></label>
    <div class="form-actions"><button type="submit" class="button primary">${icon('download',17)} Подготовить файл</button>
    ${detail ? '<button type="button" class="button" data-action="close">К подробностям</button>' : ''}</div>
    <p class="muted" id="export-status" role="status">Анимация записывается во вкладке. Формат видео зависит от браузера.</p>
    <div id="export-result"></div>
  </form>`,trigger);
}

function releaseExports() {
  for (const url of exportUrls) URL.revokeObjectURL(url);
  exportUrls = [];
}

function closeDialog() {
  if (!detailReturn) { dialog.close(); return; }
  const { snapshot,scrollTop,focus,theme } = detailReturn;
  detailReturn = null;
  activeExport?.abort();
  releaseExports();
  dialog.classList.add('story-detail-dialog');
  if (theme) dialog.dataset.theme = theme;
  else delete dialog.dataset.theme;
  dialog.replaceChildren(snapshot);
  dialog.scrollTop = scrollTop;
  focus.focus({ preventScroll:true });
}

function hideToast() {
  clearTimeout(toastTimer);
  if (toastBar) toastBar.hidden = true;
}

function toast(message, action = null) {
  live.textContent = message;
  if (!toastBar) return;
  clearTimeout(toastTimer);
  toastBar.innerHTML = `<span class="story-toast-text">${e(message)}</span>${action ? `<button type="button" class="story-toast-btn" data-action="${e(action.action)}">${e(action.label)}</button>` : ''}<button type="button" class="story-toast-close" data-action="toast-close" aria-label="Скрыть уведомление">${icon('close', 14)}</button>`;
  toastBar.hidden = false;
  toastTimer = window.setTimeout(hideToast, action ? 8500 : 4500);
}

function attachRecordPreviews(targetReport, mediaMap) {
  if (!mediaMap?.size) return 0;
  let attached = 0;
  const attachPreview = (item) => {
    const asset = mediaMap.get(item?.path);
    if (!asset || !/\.(gif|mp4|webm|webp|png|jpe?g|avif)$/i.test(item.path)) return;
    const url = URL.createObjectURL(asset);
    mediaUrls.push(url);
    item.preview = { url, video:/\.(mp4|webm)$/i.test(item.path) };
    attached++;
  };
  for (const key of ['gif','sticker']) {
    const record = targetReport.records?.[key];
    if (!record) continue;
    attachPreview(record);
    for (const item of record.top || []) {
      if (item.path && item.path === record.path && record.preview) item.preview = record.preview;
      else attachPreview(item);
    }
  }
  return attached;
}

function readAvatarOverrides() {
  try {
    const parsed = JSON.parse(localStorage.getItem(AVATAR_STORE_KEY) || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function saveAvatarOverride(authorName, url) {
  const key = normAvatarKey(authorName);
  if (!key) return;
  try {
    const map = readAvatarOverrides();
    if (url === '') map[key] = '';
    else if (typeof url === 'string' && url.startsWith('./avatars/')) map[key] = url;
    else delete map[key];
    localStorage.setItem(AVATAR_STORE_KEY, JSON.stringify(map));
  } catch { /* ignore storage errors */ }
}

async function loadBundledAvatars() {
  try {
    const response = await fetch('./avatars/index.json');
    if (!response.ok) return;
    const data = await response.json();
    const files = Array.isArray(data) ? data : Array.isArray(data?.files) ? data.files : [];
    const aliases = !Array.isArray(data) && data?.aliases && typeof data.aliases === 'object' ? data.aliases : {};
    const importConfig = {};
    if (!Array.isArray(data) && data && typeof data === 'object') {
      if (Array.isArray(data.excludeNames) && data.excludeNames.length) importConfig.excludeNames = data.excludeNames;
      if (data.rename && typeof data.rename === 'object' && !Array.isArray(data.rename)) importConfig.rename = data.rename;
      if (typeof data.firstNameOnly === 'boolean') importConfig.firstNameOnly = data.firstNameOnly;
    }
    const pool = files.filter((name) => typeof name === 'string' && name && !name.startsWith('.')).map((name) => {
      const normalized = name.normalize('NFC');
      const url = `./avatars/${encodeURIComponent(normalized)}`;
      return { name: normalized, stem: normalized.replace(/\.[^.]+$/, ''), url, file: { name: normalized, url }, bundled: true };
    });
    const entries = extractAvatarEntries(pool.map((item) => ({ file: item.file, path: `avatars/${item.name}` })));
    bundledAvatars = { entries, aliases, pool, importConfig };
    syncBundledPool();
  } catch { /* optional folder */ }
}

function syncBundledPool() {
  const seen = new Set(avatarPool.map((item) => item.url));
  for (const item of bundledAvatars.pool) {
    if (!seen.has(item.url)) {
      avatarPool.push(item);
      seen.add(item.url);
    }
  }
}

function applyBundledAvatars(targetReport, { replace = false } = {}) {
  if (!targetReport?.authors?.length) return { matched: 0, totalFiles: 0, totalPeople: 0 };
  syncBundledPool();
  const matched = bundledAvatars.entries.length
    ? matchAvatars(targetReport.authors, bundledAvatars.entries, bundledAvatars.aliases)
    : new Map();
  const overrides = readAvatarOverrides();
  const validBundled = new Set(bundledAvatars.pool.map((item) => item.url));
  let count = 0;
  for (const author of targetReport.authors) {
    const overrideKey = normAvatarKey(author.name);
    const hasOverride = Object.prototype.hasOwnProperty.call(overrides, overrideKey);
    const overrideUrl = hasOverride ? overrides[overrideKey] : null;
    if (hasOverride && overrideUrl === '') {
      if (replace) delete author.avatar;
    } else if (overrideUrl && validBundled.has(overrideUrl)) {
      if (replace || !author.avatar) author.avatar = overrideUrl;
    } else {
      const asset = matched.get(author.id);
      if (asset?.url) {
        if (replace || !author.avatar) author.avatar = asset.url;
      } else if (replace) {
        delete author.avatar;
      }
    }
    if (author.type === 'person' && author.count && author.avatar) count++;
  }
  return { matched: count, totalFiles: bundledAvatars.entries.length, totalPeople: personal(targetReport).length };
}

function registerAvatarFiles(rawFiles, replace = false) {
  const entries = extractAvatarEntries(rawFiles);
  if (!entries.length) return { entries: [], byFile: new Map() };
  if (replace) releaseAvatars();
  const byFile = new Map(avatarPool.map((item) => [item.file, item]));
  for (const entry of entries) {
    if (byFile.has(entry.asset)) continue;
    const url = entry.asset.url || URL.createObjectURL(entry.asset);
    if (!entry.asset.url) avatarUrls.push(url);
    const poolItem = { name: entry.asset.name || `${entry.stem}.jpg`, stem: entry.stem, url, file: entry.asset };
    avatarPool.push(poolItem);
    byFile.set(entry.asset, poolItem);
  }
  return { entries, byFile };
}

function attachAvatars(targetReport, rawFiles, { replace = false } = {}) {
  const { entries, byFile } = registerAvatarFiles(rawFiles, replace);
  if (!entries.length) return { matched: 0, totalFiles: 0, totalPeople: personal(targetReport).length };
  const matched = matchAvatars(targetReport.authors || [], entries, bundledAvatars.aliases);
  for (const author of targetReport.authors || []) {
    const asset = matched.get(author.id);
    if (asset) {
      const poolItem = byFile.get(asset);
      if (poolItem) author.avatar = poolItem.url;
    } else if (replace) {
      delete author.avatar;
    }
  }
  const withPhoto = personal(targetReport).filter((a) => a.avatar).length;
  return { matched: withPhoto, totalFiles: entries.length, totalPeople: personal(targetReport).length };
}

function analyze(form) {
  worker?.terminate();
  const file = form.elements.file?.files?.[0];
  const rawMediaFiles = droppedMedia?.length
    ? droppedMedia
    : Array.from(form.elements.media?.files || [], (asset) => ({ file: asset, path: asset.webkitRelativePath || asset.name }));
  const status = form.querySelector('#import-status');
  const media = new Map(rawMediaFiles.map(({ file: asset, path: fullPath }) => {
    const rel = fullPath.split('/').slice(1).join('/');
    return [rel,asset];
  }).filter(([rel]) => /\.(gif|mp4|webm|webp|png|jpe?g|avif|tgs)$/i.test(rel)));
  if (!file) {
    if (report.mode === 'local' && rawMediaFiles.length) {
      const av = attachAvatars(report, rawMediaFiles);
      const previewsCount = attachRecordPreviews(report, media);
      if (!av.totalFiles && !previewsCount) {
        status.textContent = 'Не нашлись фото аватарок или превью GIF/стикеров в выбранной папке.';
        status.classList.add('error');
        return;
      }
      dialog.close();
      render();
      if (av.totalFiles) {
        const needsManual = av.matched < av.totalPeople;
        toast(`Аватарки: подошло ${n(av.matched)} из ${n(av.totalPeople)} (файлов: ${n(av.totalFiles)}).`,
          needsManual ? { action: 'avatars', label: 'Настроить фото' } : null);
      } else {
        toast('Медиафайлы подключены к текущему отчёту.');
      }
      return;
    }
    status.textContent = 'Сначала выберите файл result.json из экспорта Telegram.';
    status.classList.add('error');
    form.querySelector('input[name="file"]')?.focus?.();
    return;
  }
  const settings = form.elements.settings?.files?.[0] || null;
  const overrides = { ...bundledAvatars.importConfig };
  const submit = form.querySelector('[type=submit]');
  submit.disabled = true;
  status.textContent = 'Считаем сообщения, форматы и ответы…';
  status.classList.remove('error');
  const finish = (error, imported) => {
    worker?.terminate();
    worker = null;
    submit.disabled = false;
    if (error) {
      status.textContent = error;
      status.classList.add('error');
      return;
    }
    releaseMedia();
    releaseAvatars();
    attachRecordPreviews(imported, media);
    applyBundledAvatars(imported, { replace: true });
    if (rawMediaFiles.length) attachAvatars(imported, rawMediaFiles);
    const withPhoto = personal(imported).filter((a) => a.avatar).length;
    const totalPeople = personal(imported).length;
    report = imported;
    state = fresh(report);
    dialog.close();
    go('cover');
    if (withPhoto || bundledAvatars.entries.length || rawMediaFiles.length) {
      const needsManual = withPhoto < totalPeople && (bundledAvatars.entries.length || avatarPool.length);
      toast(`Импорт готов · фото подключены: ${n(withPhoto)} из ${n(totalPeople)}.`,
        needsManual ? { action: 'avatars', label: 'Настроить фото' } : null);
    } else {
      toast('Импорт готов. Открыта обложка отчёта.');
    }
  };
  worker = new Worker(new URL('./import-worker.mjs',import.meta.url), { type: 'module' });
  worker.onmessage = ({ data: result }) => finish(result.error,result.report);
  worker.onerror = () => finish('Обработка файла прервалась. Попробуйте открыть отчёт через локальный сервер.');
  worker.postMessage({ file, settings, overrides, media:[...media] });
}

function releaseMedia() {
  for (const url of mediaUrls) URL.revokeObjectURL(url);
  mediaUrls = [];
}

function releaseAvatars() {
  for (const url of avatarUrls) URL.revokeObjectURL(url);
  avatarUrls = [];
  avatarPool = [...bundledAvatars.pool];
}

async function exportFile(form) {
  const data = new FormData(form);
  const kind = data.get('kind');
  const status = form.querySelector('#export-status');
  const target = form.querySelector('#export-result');
  const submit = form.querySelector('[type=submit]');
  const session = new AbortController();
  activeExport = session;
  status.classList.remove('error');
  status.textContent = kind === 'png' ? 'Рисуем экран…' : 'Записываем анимацию…';
  releaseExports();
  target.replaceChildren();
  submit.disabled = true;
  try {
    const { makeExport } = await import('./export.mjs');
    const result = await makeExport(report,state,{ index:chapter(), size: data.get('size'), kind, detail: data.get('detail') === 'yes', signal: session.signal, progress: (fraction) => {
      status.textContent = `Записываем анимацию… ${Math.round(fraction * 100)}%`;
    } });
    if (session.signal.aborted) return;
    const url = URL.createObjectURL(result.blob);
    exportUrls.push(url);
    const actionsRow = document.createElement('div');
    actionsRow.className = 'form-actions';
    const anchor = document.createElement('a');
    anchor.className = 'button primary';
    anchor.href = url;
    anchor.download = result.filename;
    anchor.textContent = 'Скачать готовый файл';
    actionsRow.append(anchor);
    const file = kind === 'png' ? new File([result.blob],result.filename,{type:result.blob.type}) : null;
    if (file && navigator.canShare?.({files:[file]})) {
      const share = document.createElement('button');
      share.type = 'button';
      share.className = 'button';
      share.textContent = 'Поделиться PNG';
      share.addEventListener('click', () => navigator.share({files:[file]}).catch((error) => {
        if (error.name !== 'AbortError') status.textContent = 'Не удалось поделиться PNG. Файл можно скачать.';
      }));
      actionsRow.append(share);
    }
    target.append(actionsRow);
    const preview = document.createElement(kind === 'png' ? 'img' : 'video');
    preview.src = url;
    preview.className = 'export-preview';
    if (kind === 'png') preview.alt = 'Предпросмотр выгружаемого экрана';
    else {
      preview.playsInline = true;
      preview.setAttribute('disablepictureinpicture','');
      preview.setAttribute('disableremoteplayback','');
    }
    target.append(preview);
    if (kind !== 'png') {
      const controls = document.createElement('div');
      controls.className = 'export-player';
      const play = document.createElement('button');
      play.type = 'button';
      play.className = 'button';
      play.textContent = 'Смотреть';
      play.addEventListener('click', async () => {
        if (!preview.paused) { preview.pause(); return; }
        try { await preview.play(); }
        catch { status.textContent = 'Файл готов. Скачайте его, чтобы посмотреть в плеере.'; }
      });
      const seek = document.createElement('input');
      seek.type = 'range';
      seek.min = '0';
      seek.max = '1000';
      seek.value = '0';
      seek.setAttribute('aria-label','Позиция в анимации');
      seek.addEventListener('input', () => {
        if (Number.isFinite(preview.duration)) preview.currentTime = Number(seek.value) / 1000 * preview.duration;
      });
      preview.addEventListener('timeupdate', () => {
        if (Number.isFinite(preview.duration) && preview.duration > 0) seek.value = String(Math.round(preview.currentTime / preview.duration * 1000));
      });
      preview.addEventListener('play', () => { play.textContent = 'Пауза'; });
      preview.addEventListener('pause', () => { play.textContent = 'Смотреть'; });
      controls.append(play,seek);
      target.append(controls);
    }
    status.textContent = `Файл готов · ${result.filename.split('.').at(-1).toUpperCase()}`;
  } catch (error) {
    if (!session.signal.aborted) {
      status.classList.add('error');
      status.textContent = error.message || 'Не удалось подготовить файл.';
    }
  } finally {
    submit.disabled = false;
    if (activeExport === session) activeExport = null;
  }
}

async function downloadCard(trigger,personal) {
  trigger.disabled = true;
  try {
    const { makeExport } = await import('./export.mjs');
    const { blob, filename } = await makeExport(report,state,{ index:chapter(), size:'mobile',kind:'png', personal });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url),60000);
    toast(personal ? 'Личная карточка сохранена.' : 'Сводка сохранена.');
    fx.pulseAt(trigger, { count: 22, emojis: topChatEmojis(), speed: 300, sfx: 'correct' });
  } catch (error) {
    showDialog('Карточка', `<p class="error">${e(error.message)}</p>`,trigger);
  } finally { trigger.disabled = false; }
}

async function toggleSound() {
  if (!music || changingSound) return;
  changingSound = true;
  try {
    if (soundOn) music.stop();
    else await music.start();
    soundOn = !soundOn;
    const control = header.querySelector('[data-action=sound]');
    control?.setAttribute('aria-pressed',String(soundOn));
    if (control) {
      control.title = soundOn ? 'Выключить музыку' : 'Включить музыку';
      control.innerHTML = icon(soundOn ? 'sound' : 'mute',18);
    }
    if (soundOn && document.hidden) music.stop();
  } catch {
    toast('Не удалось включить музыку в этом браузере.');
  } finally { changingSound = false; }
}

const actions = {
  menu: (_,trigger) => showMenu(trigger), close: closeDialog, import: (_,trigger) => showImport(trigger),
  avatars: (_,trigger) => { hideToast(); showAvatars(trigger); },
  'avatar-clear': (id) => {
    const author = report?.authors?.find((a) => a.id === id);
    if (!author) return;
    delete author.avatar;
    saveAvatarOverride(author.name, '');
    render();
    refreshAvatarDialog();
  },
  'toast-close': hideToast,
  detail: (_,trigger) => showDetail(trigger),
  'detail-export': (_,trigger) => showExport(trigger,true),
  diagnostics: (_,trigger) => diagnostics(trigger), method: (_,trigger) => method(trigger),
  export: (_,trigger) => showExport(trigger),'personal-png': (_,trigger) => downloadCard(trigger,true),
  'summary-png': (_,trigger) => downloadCard(trigger,false), sound: toggleSound,
  demo: () => { releaseMedia(); releaseAvatars(); report=initial; applyBundledAvatars(report, { replace: true }); state=fresh(report); dialog.close(); go('cover'); toast('Открыто демо на вымышленных данных.'); },
  month: (value) => { state.month=Number(value); },
  cell: (value) => { state.cell=Number(value); },
  'shift-rate': (value) => { state.shiftRate=value==='yes'; },
  format: (value) => {
    if (state.format !== value) {
      state.format=value;
      state.formatDuration=false;
      state.formatMonth=peakIndex(report.formats[value]?.monthly);
    }
  },
  'format-mode': (value) => { state.formatDuration=value==='duration'; },
  'format-month': (value) => { state.formatMonth=Number(value); },
  'swear-mode': (value) => { state.swearRate=value==='rate'; },
  moment: (value) => { state.moment=Math.max(0,Math.min(report.moments.length-1,state.moment+Number(value))); },
  award: (value) => { state.award=Math.max(0,Math.min(nominations(report).length-1,state.award+Number(value))); },
  'pick-award': (value) => {
    state.award=Math.max(0,Math.min(nominations(report).length-1,Number(value)));
    if (dialog.open) dialog.close();
    changeRender();
  },
  pair: (value) => { state.pair=value; },
  'pair-turn': (value) => {
    const list = graphPairs(report,state);
    if (list.length < 2) return;
    const currentIndex = Math.max(0,list.findIndex((p) => p.id === state.pair));
    state.pair = list[(currentIndex + Number(value) + list.length) % list.length].id;
  },
  'pair-reset': () => { state.graphPerson=''; state.graphQuery=''; state.pair=''; },
  'graph-person': (value) => { state.graphPerson=state.graphPerson===value ? '' : value; state.pair=graphPairs(report,state)[0]?.id || ''; },
  'tl-play': () => {
    if (state.tlPlaying) stopTimelinePlay();
    else startTimelinePlay();
  },
  'tl-pick': (value, trigger) => {
    stopTimelinePlay();
    const items = timelineItems(report, state.tlFilter, state.tlHidden);
    if (!items.length) return;
    state.tlIndex = Math.max(0, Math.min(items.length - 1, Number(value) || 0));
    if (trigger?.closest('#dialog') && dialog.open) {
      dialog.close();
      changeRender();
    } else {
      syncTimelineUI();
    }
  },
  'tl-step': (value) => {
    stopTimelinePlay();
    const items = timelineItems(report, state.tlFilter, state.tlHidden);
    if (items.length < 2) return;
    state.tlIndex = (state.tlIndex + Number(value) + items.length) % items.length;
    syncTimelineUI();
    music?.sfx('tap');
  },
  'tl-filter': (value) => {
    stopTimelinePlay();
    state.tlFilter = value;
    state.tlIndex = 0;
  },
  'tl-hide': (value) => {
    stopTimelinePlay();
    if (!value) return;
    if (!state.tlHidden.includes(value)) state.tlHidden = [...state.tlHidden, value];
    const items = timelineItems(report, state.tlFilter, state.tlHidden);
    state.tlIndex = Math.max(0, Math.min(items.length - 1, state.tlIndex));
  },
  'tl-restore': () => {
    stopTimelinePlay();
    state.tlHidden = [];
    state.tlIndex = 0;
  },
  'pack-open': () => {
    const scene = storyContent.querySelector('[data-pack-scene]');
    if (scene) triggerPackOpen(scene, Number(scene.style.getPropertyValue('--tear')) || 0);
  },
  'pack-reset': () => {
    stopPackMotion();
    state.summaryOpened = false;
  },
  answer: (value, trigger, point) => {
    if (state.answers[state.question]) return;
    state.answers[state.question] = value;
    const current = buildQuiz(report)[state.question];
    if (current && value === current.correct) {
      fx.pulseAt(trigger, { x: point?.x, y: point?.y, count: 22, emojis: current.kind === 'emoji' ? [current.correct] : topChatEmojis().slice(0,2), speed: 290, sfx: 'correct' });
    } else {
      music?.sfx('wrong');
    }
  },
  'quiz-next': () => {
    const all = buildQuiz(report);
    if (state.question + 1 >= all.length) {
      state.quizDone = true;
      const right = all.filter((q, j) => state.answers[j] === q.correct).length;
      if (right * 2 >= all.length) {
        fx.celebrate(topChatEmojis());
        music?.sfx('correct');
      }
    } else {
      state.question++;
      music?.sfx('tap');
    }
  },
  'quiz-reset': () => { state.question=0; state.answers={}; state.quizDone=false; },
  card: (value) => { state.card=value; },
  'card-flip': () => {
    state.cardFlipped = !state.cardFlipped;
    music?.sfx('flip');
    const scene = stage.querySelector('.story-card-scene');
    if (scene) fx.pulseAt(scene, { count: 14, emojis: [], speed: 220, ring: true, sfx: 'flip' });
  },
  'cover-spark': (_, trigger, point) => {
    trigger.classList.remove('toy-pop');
    void trigger.offsetWidth;
    trigger.classList.add('toy-pop');
    fx.pulseAt(trigger, { x: point?.x, y: point?.y, count: 24, emojis: topChatEmojis(), speed: 310, sfx: 'spark' });
  },
  'toy-spark': (kind, trigger, point) => {
    trigger.classList.remove('toy-pop');
    void trigger.offsetWidth;
    trigger.classList.add('toy-pop');
    const video = trigger.querySelector('video[data-gif-autoplay]');
    if (video && video.paused && !reduceMotion.matches) { video.muted = true; void video.play().catch(() => undefined); }
    const emojis = kind === 'moon' ? ['🌙', '✨'] : kind === 'swear' ? ['🔥', '🌶️', '⚡'] : kind === 'award' ? ['✨', ...topChatEmojis().slice(0, 1)] : topChatEmojis().slice(0, 2);
    fx.pulseAt(trigger, { x: point?.x, y: point?.y, count: 18, emojis, speed: 260, sfx: 'spark' });
  },
  'emoji-pop': (glyph, trigger, point) => {
    state.emojiCombo = (state.emojiCombo || 0) + 1;
    const rect = trigger.getBoundingClientRect();
    const x = Number.isFinite(point?.x) ? point.x : rect.left + rect.width / 2;
    const y = Number.isFinite(point?.y) ? point.y : rect.top + rect.height / 2;
    fx.emojiFountain(x, y, glyph || '✨', state.emojiCombo);
    music?.sfx(state.emojiCombo % 5 === 0 ? 'correct' : 'spark');
    trigger.classList.remove('toy-pop');
    void trigger.offsetWidth;
    trigger.classList.add('toy-pop');
  },
  'duo-ping': (dir, trigger) => {
    const duo = trigger.closest('.story-duo');
    if (!duo) return;
    duo.classList.remove('ping-ab', 'ping-ba');
    void duo.offsetWidth;
    duo.classList.add(dir === 'ba' ? 'ping-ba' : 'ping-ab');
    const targets = duo.querySelectorAll('.story-duo-person');
    const dest = dir === 'ba' ? targets[0] : targets[1];
    fx.pulseAt(dest || trigger, { count: 14, emojis: [], speed: 210, ring: true, sfx: 'tap' });
  },
  'card-turn': (value) => {
    const choices = personal(report);
    if (!choices.length) return;
    const index = choices.findIndex((person) => person.id === state.card);
    state.card = choices[(index+Number(value)+choices.length)%choices.length].id;
  },
  'open-card': (value) => { state.card=value; state.cardQuery=''; state.cardFlipped=false; if (dialog.open) dialog.close(); go('card','people'); },
};
const withoutRender = new Set(['menu','close','detail','detail-export','import','avatars','avatar-clear','toast-close','diagnostics','method','export','personal-png','summary-png','sound','demo','open-card','pick-award','cover-spark','toy-spark','duo-ping','tl-play','tl-pick','tl-step','pack-open']);

function stopPackMotion() {
  if (packRipFrame) { cancelAnimationFrame(packRipFrame); packRipFrame = 0; }
  if (packRevealTimer) { clearTimeout(packRevealTimer); packRevealTimer = 0; }
  packDrag = null;
}

function finishPackOpen(scene) {
  if (!scene?.isConnected) return;
  const pack = scene.querySelector('[data-pack]');
  const shell = scene.querySelector('[data-pack-shell]');
  const reveal = scene.querySelector('[data-pack-reveal]');
  if (!reveal) return;
  state.summaryOpened = true;
  reveal.removeAttribute('aria-hidden');
  reveal.inert = false;
  if (reduceMotion.matches) {
    scene.dataset.packState = 'revealed';
    if (shell) shell.hidden = true;
    return;
  }
  scene.style.setProperty('--tear', '1');
  scene.dataset.packState = 'opening';
  const rect = (pack || scene).getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + Math.min(rect.height * 0.24, 90);
  const stageRect = stage.getBoundingClientRect();
  backdrop.ripple(
    Math.max(0.08, Math.min(0.92, (cx - stageRect.left) / Math.max(1, stageRect.width))),
    Math.max(0.08, Math.min(0.92, (cy - stageRect.top) / Math.max(1, stageRect.height)))
  );
  fx.packSupernova(cx, cy, topChatEmojis());
  music?.sfx('pack-open');
  packRevealTimer = window.setTimeout(() => {
    packRevealTimer = 0;
    if (!scene.isConnected) return;
    scene.dataset.packState = 'revealed';
    if (shell) shell.hidden = true;
  }, 1050);
}

function triggerPackOpen(scene, fromProgress = 0) {
  if (!scene?.isConnected) return;
  const currentState = scene.dataset.packState;
  if (currentState === 'opening' || currentState === 'revealed') return;
  stopPackMotion();
  if (reduceMotion.matches || fromProgress >= 0.96) {
    finishPackOpen(scene);
    return;
  }
  scene.dataset.packState = 'tearing';
  const tearZone = scene.querySelector('[data-pack-tear]');
  const start = performance.now();
  const duration = Math.max(180, Math.round((1 - fromProgress) * 420));
  let lastTick = fromProgress;
  const stepRip = (now) => {
    if (!scene.isConnected || scene.dataset.packState !== 'tearing') { packRipFrame = 0; return; }
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - (1 - t) ** 2.2;
    const p = fromProgress + (1 - fromProgress) * eased;
    scene.style.setProperty('--tear', p.toFixed(4));
    if (p - lastTick >= 0.085 && tearZone) {
      lastTick = p;
      const rect = tearZone.getBoundingClientRect();
      fx.tearSpark(rect.left + rect.width * p, rect.bottom);
      music?.sfx('tear');
    }
    if (t >= 1) {
      packRipFrame = 0;
      finishPackOpen(scene);
    } else {
      packRipFrame = requestAnimationFrame(stepRip);
    }
  };
  packRipFrame = requestAnimationFrame(stepRip);
}

function syncTimelineUI(posOverride = null, animateCard = true) {
  const wrap = storyContent.querySelector('[data-tl-wrap]');
  if (!wrap || !report) return;
  const items = timelineItems(report, state.tlFilter, state.tlHidden);
  if (!items.length) return;
  const idx = Math.max(0, Math.min(items.length - 1, state.tlIndex || 0));
  state.tlIndex = idx;
  const active = items[idx];
  const pos = posOverride === null ? active.visualPos : Math.max(0.02, Math.min(0.98, posOverride));
  wrap.style.setProperty('--tl-pos', `${(pos * 100).toFixed(2)}%`);
  wrap.style.setProperty('--tl-shift', `${((pos - 0.5) * 18).toFixed(2)}%`);
  wrap.querySelectorAll('.story-tl-pin').forEach((pin, i) => pin.setAttribute('aria-pressed', String(i === idx)));
  const playBtn = wrap.querySelector('[data-action="tl-play"]');
  if (playBtn) {
    playBtn.setAttribute('aria-pressed', String(Boolean(state.tlPlaying)));
    playBtn.innerHTML = `${icon(state.tlPlaying ? 'pause' : 'play', 15)}<span>${state.tlPlaying ? 'Пауза' : 'Автоплей'}</span>`;
  }
  const prevIdx = wrap.dataset.tlActive === undefined ? -1 : Number(wrap.dataset.tlActive);
  wrap.dataset.tlActive = String(idx);
  if (prevIdx !== idx) {
    const inner = wrap.querySelector('[data-tl-card-inner]');
    if (inner) {
      inner.innerHTML = timelineCardBody(active, items.length);
      if (animateCard && !reduceMotion.matches) {
        inner.classList.remove('is-swapping');
        void inner.offsetWidth;
        inner.classList.add('is-swapping');
      }
    }
  }
}

function stopTimelinePlay() {
  if (tlFrame) {
    cancelAnimationFrame(tlFrame);
    tlFrame = 0;
  }
  if (state.tlPlaying) {
    state.tlPlaying = false;
    syncTimelineUI(null, false);
  }
}

function startTimelinePlay() {
  if (!report) return;
  const items = timelineItems(report, state.tlFilter, state.tlHidden);
  if (items.length < 2) return;
  if (state.tlIndex >= items.length - 1) {
    state.tlIndex = 0;
    syncTimelineUI(items[0].visualPos, true);
  }
  state.tlPlaying = true;
  syncTimelineUI(items[state.tlIndex].visualPos, false);
  const HOLD_MS = reduceMotion.matches ? 2100 : 2300;
  const GLIDE_MS = reduceMotion.matches ? 0 : 520;
  let phase = 'hold';
  let phaseStart = performance.now();
  const ease = (t) => t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  const tick = (now) => {
    if (!state.tlPlaying || chapters[chapter()]?.[0] !== 'timeline') {
      stopTimelinePlay();
      return;
    }
    const list = timelineItems(report, state.tlFilter, state.tlHidden);
    if (list.length < 2) { stopTimelinePlay(); return; }
    const i = Math.max(0, Math.min(list.length - 1, state.tlIndex));
    const elapsed = now - phaseStart;
    if (phase === 'hold') {
      if (elapsed >= HOLD_MS) {
        if (i >= list.length - 1) {
          stopTimelinePlay();
          return;
        }
        if (GLIDE_MS === 0) {
          state.tlIndex = i + 1;
          syncTimelineUI(list[i + 1].visualPos, false);
          phaseStart = now;
        } else {
          phase = 'glide';
          phaseStart = now;
        }
      }
    } else {
      const t = Math.min(1, elapsed / GLIDE_MS);
      const fromPos = list[i].visualPos;
      const toPos = list[i + 1].visualPos;
      const curPos = fromPos + (toPos - fromPos) * ease(t);
      if (t >= 1) {
        state.tlIndex = i + 1;
        syncTimelineUI(toPos, true);
        phase = 'hold';
        phaseStart = now;
      } else {
        syncTimelineUI(curPos, false);
      }
    }
    tlFrame = requestAnimationFrame(tick);
  };
  tlFrame = requestAnimationFrame(tick);
}

function scrubTimelineAt(scrub, clientX) {
  if (!report) return;
  const rail = scrub.querySelector('.story-tl-rail') || scrub;
  const rect = rail.getBoundingClientRect();
  if (!rect.width) return;
  const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  const items = timelineItems(report, state.tlFilter, state.tlHidden);
  if (!items.length) return;
  if (state.tlPlaying) stopTimelinePlay();
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < items.length; i++) {
    const d = Math.abs(items[i].visualPos - ratio);
    if (d < bestDist) { bestDist = d; best = i; }
  }
  state.tlIndex = best;
  syncTimelineUI(ratio, true);
}

stage.addEventListener('pointerdown', (event) => {
  const tearZone = event.target.closest('[data-pack-tear]');
  if (tearZone) {
    const scene = tearZone.closest('[data-pack-scene]');
    if (!scene || !['sealed', 'tearing'].includes(scene.dataset.packState)) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    stopPackMotion();
    const rect = tearZone.getBoundingClientRect();
    packDrag = { id: event.pointerId, scene, tearZone, rect, startX: event.clientX, moved: 0, progress: 0, lastSpark: 0 };
    scene.dataset.packState = 'tearing';
    tearZone.setPointerCapture?.(event.pointerId);
    return;
  }
  const scrub = event.target.closest('[data-tl-scrub]');
  if (!scrub) return;
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  tlScrubPointer = { id: event.pointerId, scrub };
  if (!event.target.closest('.story-tl-pin')) scrub.setPointerCapture?.(event.pointerId);
  scrubTimelineAt(scrub, event.clientX);
});
stage.addEventListener('pointermove', (event) => {
  if (packDrag && packDrag.id === event.pointerId) {
    const dx = event.clientX - packDrag.startX;
    packDrag.moved = Math.max(packDrag.moved, Math.abs(dx));
    const width = Math.max(80, packDrag.rect.width * 0.84);
    const p = Math.max(0, Math.min(1, dx / width));
    packDrag.progress = p;
    packDrag.scene.style.setProperty('--tear', p.toFixed(4));
    if (p - packDrag.lastSpark >= 0.07) {
      packDrag.lastSpark = p;
      fx.tearSpark(packDrag.rect.left + packDrag.rect.width * p, packDrag.rect.bottom);
      music?.sfx('tear');
    }
    if (p >= 0.78) {
      const { scene } = packDrag;
      packDrag = null;
      triggerPackOpen(scene, p);
    }
    return;
  }
  if (tlScrubPointer && tlScrubPointer.id === event.pointerId) {
    scrubTimelineAt(tlScrubPointer.scrub, event.clientX);
    return;
  }
  if (event.pointerType !== 'mouse' || dialog.open) return;
  const scrub = event.target.closest('[data-tl-scrub]');
  if (scrub) scrubTimelineAt(scrub, event.clientX);
});
stage.addEventListener('pointerup', (event) => {
  if (packDrag && packDrag.id === event.pointerId) {
    const { scene, moved, progress } = packDrag;
    packDrag = null;
    if (moved < 12 || progress >= 0.38) {
      triggerPackOpen(scene, moved < 12 ? 0 : progress);
    } else {
      scene.dataset.packState = 'sealed';
      scene.style.setProperty('--tear', '0');
    }
    return;
  }
  if (tlScrubPointer && tlScrubPointer.id === event.pointerId) {
    tlScrubPointer = null;
    syncTimelineUI(null, false);
  }
});
stage.addEventListener('pointercancel', (event) => {
  if (packDrag && packDrag.id === event.pointerId) {
    const { scene } = packDrag;
    packDrag = null;
    scene.dataset.packState = 'sealed';
    scene.style.setProperty('--tear', '0');
    return;
  }
  if (tlScrubPointer && tlScrubPointer.id === event.pointerId) {
    tlScrubPointer = null;
    syncTimelineUI(null, false);
  }
});
stage.addEventListener('pointerout', (event) => {
  if (event.pointerType !== 'mouse' || tlScrubPointer) return;
  const scrub = event.target.closest('[data-tl-scrub]');
  if (scrub && !scrub.contains(event.relatedTarget)) syncTimelineUI(null, false);
});
function activate(trigger, point = null) {
  if (trigger.getAttribute('aria-disabled') === 'true') return;
  const { action, value } = trigger.dataset;
  actions[action]?.(value,trigger,point);
  if (!withoutRender.has(action)) changeRender(trigger);
}

document.addEventListener('click',(event) => {
  const trigger = event.target.closest('[data-action]');
  if (trigger) {
    const point = event.detail > 0 || event.clientX || event.clientY ? { x: event.clientX, y: event.clientY } : null;
    activate(trigger, point);
  }
  else if (dialog.open && event.target.closest('a[href^="#"]')) dialog.close();
  else if (event.target === dialog) {
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) closeDialog();
  }
});
document.addEventListener('keydown',(event) => {
  const cell = event.target.closest('[data-action=cell]');
  const step = { ArrowLeft:-1, ArrowRight:1, ArrowUp:-24, ArrowDown:24 }[event.key];
  if (cell && step) {
    event.preventDefault();
    state.cell = Math.max(0, Math.min(167, Number(cell.dataset.value)+step));
    changeRender(cell);
    dialog.querySelector(`[data-action=cell][data-value="${state.cell}"]`)?.focus({ preventScroll:true });
    return;
  }
  const trigger = event.target.closest('[role=button][data-action], [data-pack-tear]');
  if (trigger && ['Enter',' '].includes(event.key)) {
    event.preventDefault();
    if (trigger.hasAttribute('data-pack-tear')) {
      const scene = trigger.closest('[data-pack-scene]');
      if (scene) triggerPackOpen(scene, 0);
    } else {
      activate(trigger);
    }
  }
  if (dialog.open || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.target.closest('input,select,textarea,[contenteditable]')) return;
  if (!event.repeat && (event.code === 'KeyM' || event.key.toLowerCase() === 'm')) { void toggleSound(); return; }
  if (chapters[chapter()]?.[0] === 'quiz' && !state.quizDone && !event.repeat) {
    if (/^[1-4]$/.test(event.key) && !state.answers[state.question]) {
      const option = stage.querySelectorAll('.quiz-options [data-action="answer"]')[Number(event.key) - 1];
      if (option) { event.preventDefault(); activate(option); return; }
    }
    if (event.key === 'Enter' && state.answers[state.question] && !event.target.closest('button,a')) {
      const nextBtn = stage.querySelector('[data-action="quiz-next"]');
      if (nextBtn) { event.preventDefault(); activate(nextBtn); return; }
    }
  }
  if (event.target.closest('button,[role=button],summary')) return;
  const vertical = !scrollable() && !event.target.closest('a') && !event.repeat;
  const direction = event.key === 'ArrowRight' || vertical && ['ArrowDown','PageDown',' '].includes(event.key) ? 1
    : event.key === 'ArrowLeft' || vertical && ['ArrowUp','PageUp'].includes(event.key) ? -1 : 0;
  const destination = direction && neighbour(chapter(),direction);
  if (destination) { event.preventDefault(); go(destination[0]); }
});
document.addEventListener('visibilitychange',() => {
  if (document.hidden) stopTimelinePlay();
  else syncAutoplayVideos();
  if (!soundOn) return;
  if (document.hidden) music.stop();
  else void music.start().catch(() => undefined);
});
document.addEventListener('submit',(event) => {
  if (!['import-form','export-form'].includes(event.target.id)) return;
  event.preventDefault();
  if (event.target.id === 'import-form') analyze(event.target);
  else exportFile(event.target);
});
dialog.addEventListener('close', () => {
  droppedMedia = null;
  backdrop.pause(false);
  detailReturn = null;
  delete dialog.dataset.theme;
  worker?.terminate();
  worker = null;
  activeExport?.abort();
  setTimeout(releaseExports, 2000);
  if (openedBy?.isConnected) openedBy.focus({ preventScroll: true });
  openedBy = null;
});
dialog.addEventListener('cancel',(event) => {
  if (!detailReturn) return;
  event.preventDefault();
  closeDialog();
});
dialog.addEventListener('toggle', ({ target }) => {
  const idx = chapter();
  if (!dialog.open || chapters[idx]?.[0] !== 'moments' || target.dataset.moment === undefined || !target.open) return;
  state.moment=Number(target.dataset.moment);
  updateMarkup(storyContent,storyViews[idx](report,state));
  backdrop.show(storyBackdropKey(idx,report,state));
}, true);
dialog.addEventListener('input', ({ target }) => {
  if (target.id === 'graph-query') {
    state.graphQuery=target.value;
    updateMarkup(dialog.querySelector('#graph-person'),graphOptions(report,state));
  }
  if (target.id === 'person-query') {
    state.personQuery=target.value;
    updateMarkup(dialog.querySelector('#person-results'),personRows(report,state));
  }
  if (target.id === 'card-query') {
    state.cardQuery=target.value;
    updateMarkup(dialog.querySelector('#card-results'),cardChoices(report,state));
  }
});
dialog.addEventListener('dragenter', (event) => {
  const zone = event.target.closest?.('[data-import-drop], [data-avatar-drop]');
  if (!zone) return;
  if (zone.dataset.importDrop === 'media' || zone.hasAttribute('data-avatar-drop')) event.preventDefault();
  zone.classList.add('is-dragover');
});
dialog.addEventListener('dragover', (event) => {
  const zone = event.target.closest?.('[data-import-drop], [data-avatar-drop]');
  if (!zone) return;
  if (zone.dataset.importDrop === 'media' || zone.hasAttribute('data-avatar-drop')) event.preventDefault();
  zone.classList.add('is-dragover');
});
dialog.addEventListener('dragleave', (event) => {
  const zone = event.target.closest?.('[data-import-drop], [data-avatar-drop]');
  if (zone && !zone.contains(event.relatedTarget)) zone.classList.remove('is-dragover');
});
dialog.addEventListener('drop', async (event) => {
  dialog.querySelectorAll('[data-import-drop].is-dragover, [data-avatar-drop].is-dragover').forEach((zone) => zone.classList.remove('is-dragover'));
  const avatarDrop = event.target.closest?.('[data-avatar-drop]');
  if (avatarDrop) {
    event.preventDefault();
    const items = await readDroppedFiles(event.dataTransfer).catch(() => []);
    if (items.length) {
      const av = attachAvatars(report, items);
      render();
      refreshAvatarDialog();
      toast(`Фото подключены: ${n(av.matched)} из ${n(av.totalPeople)} (загружено файлов: ${n(av.totalFiles)}).`);
    }
    return;
  }
  const zone = event.target.closest?.('[data-import-drop="media"]');
  if (!zone) return;
  event.preventDefault();
  const input = zone.querySelector('input[name="media"]');
  const items = await readDroppedFiles(event.dataTransfer).catch(() => []);
  if (items.length && input?.isConnected) {
    droppedMedia = items;
    syncImportDrop(input, items);
  }
});
document.addEventListener('change', ({ target }) => {
  if (target.dataset?.avatarBatch) {
    const raw = Array.from(target.files || [], (file) => ({ file, path: file.webkitRelativePath || file.name }));
    target.value = '';
    if (!raw.length) return;
    const av = attachAvatars(report, raw);
    render();
    refreshAvatarDialog();
    toast(`Фото подключены: ${n(av.matched)} из ${n(av.totalPeople)} (загружено файлов: ${n(av.totalFiles)}).`);
    return;
  }
  if (target.dataset?.avatarAssign) {
    const author = report?.authors?.find((a) => a.id === target.dataset.avatarAssign);
    if (!author) return;
    if (target.value) author.avatar = target.value;
    else delete author.avatar;
    saveAvatarOverride(author.name, target.value || '');
    render();
    refreshAvatarDialog();
    return;
  }
  if (target.dataset?.avatarOne) {
    const file = target.files?.[0];
    target.value = '';
    const author = report?.authors?.find((a) => a.id === target.dataset.avatarOne);
    if (!file || !author) return;
    const url = URL.createObjectURL(file);
    avatarUrls.push(url);
    avatarPool.push({ name: file.name, stem: file.name.replace(/\.[^.]+$/, ''), url, file });
    author.avatar = url;
    render();
    refreshAvatarDialog();
    return;
  }
  if (target.closest?.('#import-form') && target.type === 'file') {
    if (target.name === 'media') droppedMedia = null;
    syncImportDrop(target);
    return;
  }
  if (target.id === 'sort') state.sort=target.value;
  else if (target.id === 'heat-person') { state.heatPerson=target.value; state.cell=null; }
  else if (target.id === 'heat-day' || target.id === 'heat-hour') {
    state.cell = Number(dialog.querySelector('#heat-day').value)*24+Number(dialog.querySelector('#heat-hour').value);
  }
  else if (target.id === 'graph-person') { state.graphPerson=target.value; state.pair=''; }
  else return;
  changeRender(target);
});
window.addEventListener('hashchange', () => {
  if (location.hash === '#main') return;
  if (dialog.open) dialog.close();
  render();
  stage.querySelector('#chapter-title')?.focus({ preventScroll:true });
});

let swipeStart = null;
const resetDrag = () => {
  storyContent.classList.remove('is-dragging');
  storyContent.style.removeProperty('transform');
};
stage.addEventListener('touchstart', (event) => {
  swipeStart = null;
  resetDrag();
  if (dialog.open || event.touches.length !== 1 || event.target.closest('input,select,button,a,textarea,[data-tl-scrub],[data-pack-tear],[data-pack]')) return;
  const { clientX:x, clientY:y } = event.touches[0];
  if (x > 18 && x < window.innerWidth - 18) swipeStart = { x,y,t:performance.now(),axis:null };
},{ passive:true });
stage.addEventListener('touchmove', (event) => {
  if (!swipeStart || reduceMotion.matches || dialog.open || event.touches.length !== 1) return;
  const { clientX:x, clientY:y } = event.touches[0];
  const dx = x - swipeStart.x, dy = y - swipeStart.y;
  if (!swipeStart.axis && (Math.abs(dx) > 12 || Math.abs(dy) > 12)) {
    swipeStart.axis = Math.abs(dx) >= 1.25 * Math.abs(dy) ? 'x' : 'y';
  }
  if (swipeStart.axis !== 'x') return;
  const hasDest = Boolean(neighbour(chapter(), dx < 0 ? 1 : -1));
  const damp = hasDest ? 0.36 : 0.14;
  const offset = Math.max(-90, Math.min(90, dx * damp));
  storyContent.classList.add('is-dragging');
  storyContent.style.transform = `translate3d(${offset.toFixed(1)}px,0,0)`;
},{ passive:true });
stage.addEventListener('touchcancel', () => { swipeStart=null; resetDrag(); },{ passive:true });
stage.addEventListener('touchend', (event) => {
  const start = swipeStart;
  swipeStart = null;
  resetDrag();
  if (!start || dialog.open || !report || event.touches.length || event.changedTouches.length !== 1) return;
  const { clientX:x, clientY:y } = event.changedTouches[0];
  const dx = x - start.x, dy = y - start.y;
  const elapsed = Math.max(1, performance.now() - start.t);
  const velocity = Math.abs(dx) / elapsed;
  const delta = Math.abs(dx) >= 1.4 * Math.abs(dy) ? dx
    : !scrollable() && Math.abs(dy) >= 1.4 * Math.abs(dx) ? dy : 0;
  if (Math.abs(delta) < 52 && !(Math.abs(dx) > 28 && velocity > 0.45 && Math.abs(dx) >= 1.4 * Math.abs(dy))) return;
  const destination = neighbour(chapter(),delta < 0 ? 1 : -1);
  if (destination) go(destination[0]);
},{ passive:true });
let lastWheel = 0;
let wheelAmount = 0;
let wheelAdvanced = false;
stage.addEventListener('wheel', (event) => {
  if (dialog.open || !report || scrollable() || event.ctrlKey || event.target.closest('input,select,textarea')) return;
  const now = performance.now();
  if (now-lastWheel > 230) { wheelAdvanced = false; wheelAmount = 0; }
  lastWheel = now;
  const delta = event.deltaMode ? event.deltaY * 16 : event.deltaY;
  if (wheelAdvanced || Math.abs(event.deltaY) < Math.abs(event.deltaX)) return;
  wheelAmount += delta;
  if (Math.abs(wheelAmount) < 24) return;
  wheelAdvanced = true;
  const destination = neighbour(chapter(),wheelAmount > 0 ? 1 : -1);
  if (destination) go(destination[0]);
},{ passive:true });
async function start() {
  try {
    const [response] = await Promise.all([fetch('./report.json'), loadBundledAvatars()]);
    if (!response.ok) throw new Error();
    initial = await response.json();
    if (initial.version !== 1) throw new Error();
    report = initial;
    applyBundledAvatars(report);
    state = fresh(report);
    render();
  } catch {
    storyContent.innerHTML = '<p class="notice">Не удалось загрузить отчёт. Запустите локальный сервер и откройте его адрес из инструкции.</p>';
  }
}
start();
