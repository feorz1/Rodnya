import { formats } from './rules.mjs';
import { buildQuiz, chapters, clockLabel, dateLabel, duration, messages, monthLabel, n, named, nominations, palette, pct, periodLabel, personal, personalCard, plural, shortMonth, sourceMessage, summaryStats, timelineItems, week } from './ui.mjs';
import { graphPairs } from './views.mjs';
import { hasCover, storyBackdropKey, storyThemes } from './story.mjs';
import { backdropImage } from './assets/story-backdrops.mjs';

function frameContent(r,s,i,detail) {
  switch (chapters[i]?.[0]) {
    case 'cover':
      return { title:'Этот чат пережил ещё один год.', deck:r.narration || r.chat, rows:[
        [n(r.total), plural(r.total,'сообщение','сообщения','сообщений')],
        [n(r.people), plural(r.people,'автор','автора','авторов')],
        [n(r.activeDays), plural(r.activeDays,'активный день','активных дня','активных дней')],
      ], cover:hasCover(r) };
    case 'numbers': {
      const current = r.month[s.month];
      const deck = detail ? `${monthLabel(current.key,r.year)}: ${messages(current.count)}.` : r.peak ? `Самый шумный день — ${dateLabel(r.peak.key)}.` : '';
      return { title:chapters[i][1], big:n(r.total), label:`${plural(r.total,'сообщение','сообщения','сообщений')} за период`, deck,
        bars:detail || r.month.length > 1 ? r.month.map((m) => m.count) : null, active:s.month, rows:detail ? current.leaders.map(([id,count]) => [n(count),named(r,id).name]) : [
          [n(r.people), plural(r.people,'автор','автора','авторов')],
          [n(r.activeDays), plural(r.activeDays,'активный день','активных дня','активных дней')],
        ] };
    }
    case 'people': {
      const query = detail ? s.personQuery.trim().toLocaleLowerCase('ru') : '';
      const list = personal(r).filter((a) => a.name.toLocaleLowerCase('ru').includes(query));
      if (!detail && list.length && !r.coverage.partial && list[0].count > (list[1]?.count || 0)) {
        const [lead,...others] = list;
        return { title:lead.name, big:n(lead.count), label:plural(lead.count,'сообщение','сообщения','сообщений'), deck:'Главный голос чата',
          rows:others.slice(0,2).map((a) => [n(a.count),a.name]) };
      }
      if (detail && s.sort === 'asc') list.sort((a,b) => a.count-b.count);
      return { title:chapters[i][1], big:n(r.people), label:plural(r.people,'автор','автора','авторов'), deck:query ? `Поиск: ${s.personQuery}` : s.sort === 'asc' ? 'Сначала меньше сообщений' : 'Сначала больше сообщений',
        rows:list.slice(0,6).map((a) => [n(a.count),`${a.name} · ${pct(a.count / r.total)} · ${n(a.days)} дн.`]) };
    }
    case 'shifts': {
      const p = named(r,s.heatPerson);
      const heat = p?.heat || r.heat;
      const cell = s.cell ?? heat.indexOf(Math.max(...heat));
      const modes = ['early','night'];
      const people = personal(r).filter((a) => !s.shiftRate || a.count >= r.minShare);
      const value = (a,m) => s.shiftRate ? a[m] / a.count : a[m];
      if (!detail) {
        const nightTotal = r.authors.reduce((sum,a) => sum + a.night,0);
        return { title:'Ночной эфир', deck:'С 23:00 до 04:59', big:n(nightTotal),
          label:`${plural(nightTotal,'сообщение','сообщения','сообщений')}, пока город спал`, rows:modes.flatMap((mode) => {
            const [lead,second] = [...personal(r)].sort((a,b) => b[mode]-a[mode]);
            return lead?.[mode] && !r.coverage.partial ? [[n(lead[mode]),`${mode === 'early' ? 'Утро' : 'Ночь'} · ${lead[mode] === second?.[mode] ? 'несколько лидеров' : lead.name}`]] : [];
          }) };
      }
      return { title:chapters[i][1], deck:`${p?.name || 'Весь чат'} · ${r.timezone} · ${week[Math.floor(cell / 24)]} ${clockLabel(cell % 24)}`,
        big:n(heat[cell]), label:`${plural(heat[cell],'сообщение','сообщения','сообщений')} в этот час`, heat, cell,
        rows:modes.flatMap((mode) => {
          const top = [...people].sort((a,b) => value(b,mode)-value(a,mode))[0];
          return top && value(top,mode) ? [[s.shiftRate ? pct(value(top,mode)) : n(value(top,mode)),`${mode==='early' ? 'Утро' : 'Ночь'} · ${top.name}`]] : [];
        }) };
    }
    case 'formats': {
      const f = r.formats[s.format], byTime = s.formatDuration;
      const selected = r.month[s.formatMonth];
      const data = byTime ? f.monthlyDuration : f.monthly;
      const rows = (!byTime || f.coverage === f.count) ? personal(r).filter((a) => a.formats[s.format]?.count).sort((a,b) => b.formats[s.format][byTime ? 'duration' : 'count']-a.formats[s.format][byTime ? 'duration' : 'count']).slice(0,4)
        .map((a) => [byTime ? duration(a.formats[s.format].duration) : n(a.formats[s.format].count),a.name]) : [];
      return { title:formats[s.format][0], big:byTime ? duration(f.duration) : n(f.count), label:byTime ? `длительность известна для ${n(f.coverage)} из ${n(f.count)}` : `${r.total ? pct(f.count/r.total) : '0%'} всех сообщений`,
        deck:detail ? `${monthLabel(selected.key,r.year)}: ${byTime && !f.coverage ? 'нет данных о длительности' : byTime ? duration(data[s.formatMonth]) : messages(data[s.formatMonth])}.` : '',
        bars:detail && (!byTime || f.coverage) ? data : null, active:s.formatMonth, rows:detail ? rows : [] };
    }
    case 'words': {
      const top = r.language.topWords || [];
      if (!detail) {
        if (top.length) return { title:'Самые частые слова', deck:'Сколько раз слова встречались в чате', rows:top.slice(0,5).map(([v,count]) => [n(count),v]) };
        const phrase = r.language.words[0];
        const emoji = r.language.emoji[0];
        return { title:phrase ? `«${phrase.value}»` : emoji?.[0] || 'Словарь чата',
          deck:phrase ? `В ${n(phrase.count)} сообщениях.` : emoji ? 'Самый частый эмодзи.' : 'Утверждённых фраз пока нет.',
          rows:r.language.emoji.slice(0,4).map(([v,count]) => [n(count),v]) };
      }
      const swear = r.language.swear;
      const rate = s.swearRate;
      return { title:chapters[i][1], big:swear ? rate && r.language.textCount ? n(swear.total / r.language.textCount * 100) : n(swear.total) : '', label:swear ? rate ? 'совпадений на 100 сообщений' : 'попаданий по словарю' : '',
        deck:`${n(r.language.textCount)} текстовых сообщений в выборке`,
        rows:top.length ? top.slice(0,6).map(([v,count]) => [n(count),v]) : [...r.language.words.slice(0,4).map((w) => [n(w.count),`«${w.value}»`]),...r.language.emoji.slice(0,2).map(([v,count]) => [n(count),v])] };
    }
    case 'swear': {
      const info = r.language.swear;
      if (!info) return { title:'Матометр', deck:'Организатор отключил матометр.', rows:[] };
      if (!info.total) return { title:'Чистейший эфир', deck:'Ни одного крепкого слова за период.', big:'0', label:'попаданий по словарю', rows:[] };
      const authors = personal(r).filter((a) => a.swear > 0).sort((a,b) => b.swear - a.swear || b.count - a.count);
      const lead = !r.coverage.partial ? authors[0] : null;
      const topWord = info.topWords?.[0];
      const wordAuthors = topWord?.authors?.map((id) => named(r,id)?.name).filter(Boolean).join(', ');
      const rows = [
        ...(topWord ? [[n(topWord.count), `«${topWord.word}»${wordAuthors && !r.coverage.partial ? ` · ${wordAuthors} (${n(topWord.authorCount)})` : ''}`]] : []),
        ...authors.slice(lead ? 1 : 0, 5).map((a) => [n(a.swear), a.name]),
      ];
      return {
        title: lead ? lead.name : 'Матометр',
        deck: lead ? 'Главный по крепкому слову' : `В ${n(info.messages)} ${plural(info.messages,'сообщении','сообщениях','сообщениях')}`,
        big: n(lead ? lead.swear : info.total),
        label: plural(lead ? lead.swear : info.total, 'крепкое слово', 'крепких слова', 'крепких слов'),
        rows,
      };
    }
    case 'swear-words': {
      const info = r.language.swear;
      if (!info) return { title:'Словарь 18+', deck:'Организатор отключил матометр.', rows:[] };
      const top = info.topWords || [];
      return {
        title: 'Самые матерные слова',
        deck: top.length ? `Всего ${n(info.total)} в ${n(info.messages)} ${plural(info.messages,'сообщении','сообщениях','сообщениях')}` : 'Подробный список слов недоступен.',
        rows: top.slice(0,5).map((item) => {
          const names = !r.coverage.partial ? (item.authors || []).map((id) => named(r,id)?.name).filter(Boolean).slice(0,2).join(', ') : '';
          return [n(item.count), names ? `${item.word} · ${names} (${n(item.authorCount)})` : item.word];
        }),
      };
    }
    case 'network': {
      const selectedPairs = graphPairs(r,s);
      const p = selectedPairs.find((pair) => pair.id===s.pair) || selectedPairs[0];
      const ids = s.graphPerson ? [s.graphPerson,...new Set(selectedPairs.map((pair) => pair.a===s.graphPerson ? pair.b : pair.a))] :
        r.authors.filter((actor) => actor.type==='person').map((actor)=>actor.id);
      if (p) for (const id of [p.a,p.b]) {
        const position=ids.indexOf(id);
        if (position>=0) ids.splice(position,1);
        ids.unshift(id);
      }
      const actors=ids.slice(0,20).map((id)=>named(r,id)).filter(Boolean);
      const a = named(r,p?.a)?.name, b = named(r,p?.b)?.name;
      return { title:!detail && p ? `${a} и ${b}` : chapters[i][1], big:p ? n(p.count) : '—', label:p ? `${plural(p.count,'прямой ответ','прямых ответа','прямых ответов')} в паре` : 'прямых ответов в паре', deck:p ? detail ? `${a} и ${b}` : 'Чат внутри чата' : 'В выбранной выборке нет пар.',
        graph:p && detail ? { actors, pairs:selectedPairs, selected:p.id } : null, rows:p ? [[n(p.ab),`${a} → ${b}`],[n(p.ba),`${b} → ${a}`],...(p.mutual === null ? [] : [[pct(p.mutual),'взаимность']])] : [],
      };
    }
    case 'timeline': {
      const items = timelineItems(r, s.tlFilter || 'all', s.tlHidden);
      if (!items.length) return { title:'Таймлайн года', deck:'Нет сообщений с реакциями или ответами за выбранный период.', rows:[] };
      const current = items[Math.max(0, Math.min(items.length - 1, s.tlIndex || 0))];
      const metric = [
        current.reactions ? `${n(current.reactions)} ${plural(current.reactions,'реакция','реакции','реакций')}` : '',
        current.replies ? `${n(current.replies)} ${plural(current.replies,'ответ','ответа','ответов')}` : '',
      ].filter(Boolean).join(' · ');
      return {
        title: 'Таймлайн года',
        deck: detail ? periodLabel(r) : `${current.msg.when} · ${metric}`,
        big: detail ? n(items.length) : dateLabel(current.stamp.slice(0, 10)),
        label: detail ? plural(items.length,'главное сообщение','главных сообщения','главных сообщений') : current.msg.person?.name || 'Сообщение чата',
        rows: items.slice(0, 6).map((item) => [dateLabel(item.stamp.slice(0, 10)), `${item.msg.text} (${item.reactions ? `♥${n(item.reactions)}` : ''}${item.reactions && item.replies ? ' ' : ''}${item.replies ? `💬${n(item.replies)}` : ''})`]),
      };
    }
    case 'moments': {
      const entry = r.moments[s.moment];
      if (entry && !detail) return { title:entry.title, deck:entry.quote ? `«${entry.quote}»` : entry.caption, big:dateLabel(entry.date), label:'момент года', rows:[] };
      const startMsg = !entry && r.peak?.start ? sourceMessage(r, r.peak.start) : null;
      return { title:chapters[i][1], big:entry ? dateLabel(entry.date) : r.peak ? dateLabel(r.peak.key) : '—', label:entry?.title || 'самый насыщенный день',
        deck:entry?.caption || (r.peak ? messages(r.peak.count) : 'Выгрузка не содержит данных за период.'),
        rows:r.moments.length
          ? r.moments.slice(0,6).map((m) => [dateLabel(m.date),m.title])
          : startMsg ? [[`Старт · ${startMsg.time || ''}`.trim(), `${startMsg.text}${startMsg.person ? ` — ${startMsg.person.name}` : ''}`]] : [] };
    }
    case 'awards': {
      const all = nominations(r);
      if (!all.length) return { title:'Номинации чата',
        deck:r.coverage.partial ? 'Для номинаций нужно подтвердить полноту выгрузки.' : 'В этом периоде пока мало данных для номинаций.', rows:[] };
      if (detail) return { title:'Номинации чата', awards:all };
      const award = all[s.award] || all[0];
      return { title:award.title, deck:award.hint || award.description, awards:[award] };
    }
    case 'quiz': {
      const all = buildQuiz(r);
      const question = all[s.question];
      const guess = s.answers[s.question];
      if (!question) return { title: 'Квиз', deck: 'Для вопросов нужно больше данных.', rows:[] };
      if (s.quizDone) {
        const right = all.filter((q,j) => s.answers[j]===q.correct).length;
        return { title:'Квиз', big:`${right} / ${all.length}`, label:plural(right,'правильный ответ','правильных ответа','правильных ответов'), rows:[] };
      }
      return { title: 'Квиз', deck:question.prompt, rows:question.options.map(([value,label],i) =>
        [guess && value===question.correct ? '✓' : String(i+1),label]), emojiOptions:question.kind==='emoji',
        note:guess ? `${guess === question.correct ? 'Верно!' : 'Почти!'} ${question.kind === 'emoji' ? question.correct+' ' : ''}${question.fact}` : '',
        quizEvidence:guess ? question.context : null };
    }
    case 'card': {
      const detail = personalCard(r,s.card);
      return { title:detail?.a.name || 'Моя карточка', deck:detail?.award || 'Выберите имя в главе, чтобы выгрузить личную карточку.',
        big:detail?.a.name ? n(detail.a.count) : '',label:detail ? `${plural(detail.a.count,'сообщение','сообщения','сообщений')} за год` : '',rows:detail?.stats || [], identity:detail?.a.name.slice(0,1).toUpperCase(), actorId:detail?.a.id };
    }
    case 'summary':
      return { title:r.chat, deck:`Итоги ${r.year} · ${periodLabel(r)}`, stats:summaryStats(r) };
    default:
      return { title:r.chat, rows:[] };
  }
}

function font(ctx,size,weight=750) {
  ctx.font = `${weight} ${size}px Allo, "Apple Color Emoji", "Segoe UI Emoji", -apple-system, Arial, sans-serif`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${size*.008}px`;
}

function wrap(ctx,input,width,limit) {
  const tokens = String(input || '').split(/\s+/).filter(Boolean).flatMap((token) => {
    if (ctx.measureText(token).width <= width) return [token];
    const parts = [''];
    for (const cp of token) {
      if (ctx.measureText(parts.at(-1)+cp).width > width) parts.push(cp);
      else parts[parts.length-1]+=cp;
    }
    return parts;
  });
  const result = [];
  let row = '';
  for (const word of tokens) {
    const next = row ? row+' '+word : word;
    if (row && ctx.measureText(next).width > width) { result.push(row); row=word; } else row=next;
  }
  if (row) result.push(row);
  if (result.length > limit) {
    result.length=limit;
    while (ctx.measureText(result[limit-1]+'…').width > width) result[limit-1]=result[limit-1].slice(0,-1);
    result[limit-1]+='…';
  }
  return result;
}

function lines(ctx,text,x,y,w,size,color,{ max=3,weight=750,leading=1.15 }={}) {
  ctx.fillStyle=color;
  font(ctx,size,weight);
  const items=wrap(ctx,text,w,max);
  items.forEach((value,i) => ctx.fillText(value,x,y+i*size*leading));
  return y + items.length*size*leading;
}

function box(ctx,x,y,w,h,r,fill,border) {
  ctx.beginPath();
  ctx.roundRect(x,y,w,h,r);
  ctx.fillStyle=fill;
  ctx.fill();
  if (border) { ctx.strokeStyle=border; ctx.lineWidth=2; ctx.stroke(); }
}


function coverTicket(ctx,x,y,total) {
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(.035);
  box(ctx,0,0,268,98,17,'#e6ff80','#cbe866');
  lines(ctx,n(total),17,11,245,48,'#151f30',{max:1,weight:800});
  lines(ctx,plural(total,'сообщение','сообщения','сообщений'),18,67,240,20,'#151f30',{max:1,weight:800});
  ctx.restore();
}

function drawCoverAvatar(ctx,img,x,y,w,h,radius,border=null) {
  const iw=img?.naturalWidth || img?.width;
  const ih=img?.naturalHeight || img?.height;
  if (!iw || !ih) return;
  const scale=Math.max(w/iw,h/ih);
  const sw=w/scale, sh=h/scale;
  const sx=(iw-sw)/2, sy=(ih-sh)*.22;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x,y,w,h,radius);
  ctx.clip();
  ctx.drawImage(img,sx,sy,sw,sh,x,y,w,h);
  ctx.restore();
  if (border) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x,y,w,h,radius);
    ctx.strokeStyle=border;
    ctx.lineWidth=3;
    ctx.stroke();
    ctx.restore();
  }
}

function drawExportGraph(ctx,graph,x,y,width,height,progress,accent,soft,avatars=null) {
  const { actors,pairs,selected }=graph;
  const max=Math.max(...actors.map((a)=>a.count),1);
  const amplitudeX=width*.38, amplitudeY=height*.36;
  const centerX=x+width/2, centerY=y+height/2-5;
  const pos=new Map(actors.map((a,i)=>{
    const angle=Math.PI*2*i/actors.length-Math.PI/2;
    return [a.id,[centerX+Math.cos(angle)*amplitudeX,centerY+Math.sin(angle)*amplitudeY,14+Math.sqrt(a.count/max)*13]];
  }));
  ctx.beginPath();
  ctx.ellipse(centerX,centerY,amplitudeX,amplitudeY,0,0,Math.PI*2);
  ctx.strokeStyle=soft+'45';
  ctx.lineWidth=2;
  ctx.setLineDash([3,8]);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const pair of pairs) {
    if (!pos.has(pair.a)||!pos.has(pair.b)) continue;
    const [ax,ay]=pos.get(pair.a), [bx,by]=pos.get(pair.b);
    const sweep=Math.min(1,progress*3);
    ctx.strokeStyle=pair.id===selected ? accent : soft+'65';
    ctx.lineWidth=pair.id===selected ? 5 : 1+pair.count/Math.max(1,pairs[0].count)*4;
    ctx.beginPath();
    ctx.moveTo(ax,ay);
    ctx.lineTo(ax+(bx-ax)*sweep,ay+(by-ay)*sweep);
    ctx.stroke();
  }
  for (const actor of actors) {
    const [ax,ay,r]=pos.get(actor.id);
    const photo=avatars?.get(actor.id);
    if (photo) {
      drawCoverAvatar(ctx,photo,ax-r,ay-r,r*2,r*2,r,palette[actor.color]||accent);
    } else {
      ctx.fillStyle=palette[actor.color]||accent;
      ctx.beginPath();
      ctx.arc(ax,ay,r,0,Math.PI*2);
      ctx.fill();
      font(ctx,24,800);
      ctx.fillStyle='#13233b';
      const initial=actor.name[0];
      ctx.fillText(initial,ax-ctx.measureText(initial).width/2,ay-14);
    }
    if (actors.length<=14) {
      font(ctx,18,800);
      const label=actor.name.length>9?actor.name.slice(0,8)+'…':actor.name;
      lines(ctx,label,ax-ctx.measureText(label).width/2,ay+r+5,width/5,18,soft,{max:1});
    }
  }
}

function makeScene(canvas,r,s,i,image,background,previous,isPersonal=false,detail=false,preview=null,avatars=null) {
  const ctx=canvas.getContext('2d',{alpha:false});
  const w=canvas.width, h=canvas.height, phone=h>w;
  const { paper:bg, accent, ink:soft, tile:panel, graphic }=storyThemes[i];
  const data = frameContent(r,s,i,detail);
  if (isPersonal && data.identity) { data.rows=data.rows.slice(1); }
  const inset=phone ? 69 : 92;
  const wide=phone ? w-2*inset : i===0 ? 835 : 825;
  const right=phone ? inset : 1008;
  const side=phone ? wide : w-right-inset;
  const base=phone ? 164 : 145;
  const titleSize=phone ? (i===0 ? 111 : 100) : (i===0 ? 125 : 103);
  const rowSize=phone ? 88 : 73;
  const shade=ctx.createRadialGradient(w*.5,h*.48,0,w*.5,h*.48,h*.56);
  shade.addColorStop(0,'#12111a88');
  shade.addColorStop(.65,'#12111a40');
  shade.addColorStop(1,'#12111a08');
  return (progress=1) => {
    ctx.fillStyle=bg;
    ctx.fillRect(0,0,w,h);
    const time = Math.min(1,progress*3.1);
    const mix = time*time*(3-2*time);
    if (previous && mix < 1) ctx.drawImage(previous,-w*.025,-h*.025-h*.028*mix,w*1.05,h*1.08);
    if (background) {
      ctx.globalAlpha = previous ? mix : 1;
      ctx.drawImage(background,-w*.025,-h*.045+h*.035*(1-mix),w*1.05,h*1.09);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle=shade;
    ctx.fillRect(0,0,w,h);
    ctx.textBaseline='top';
    ctx.strokeStyle=soft+'55';
    ctx.lineWidth=2;
    ctx.beginPath();
    ctx.roundRect(phone ? 26 : 40,phone ? 27 : 36,w-(phone ? 52 : 80),h-(phone ? 54 : 72),28);
    ctx.stroke();
    const prefix=isPersonal ? 'ЛИЧНАЯ КАРТОЧКА' : i===0 ? 'ИТОГИ TELEGRAM-ЧАТА' : `ГЛАВА ${String(i).padStart(2,'0')} / ${chapters.length-1}`;
    lines(ctx,prefix,inset,phone?64:68,wide,24,accent,{max:1,weight:800});
    font(ctx,28,800);
    ctx.fillStyle=accent;
    ctx.fillText(r.year,w-inset-ctx.measureText(r.year).width,phone?64:68);
    const entrance=Math.min(1,progress*3.4);
    const eased=1-Math.pow(1-entrance,3);
    ctx.globalAlpha=.2+.8*eased;
    const dy=(1-eased)*37;
    const personPhoto=data.actorId ? avatars?.get(data.actorId) : null;
    const avSize=personPhoto ? (phone ? 124 : 112) : 0;
    const titleX=personPhoto ? inset+avSize+26 : inset;
    const titleW=personPhoto ? wide-avSize-26 : wide;
    if (personPhoto) drawCoverAvatar(ctx,personPhoto,inset,base+dy,avSize,avSize,avSize*.34,soft+'88');
    let y=lines(ctx,data.title,titleX,base+dy,titleW,titleSize,soft,{max:i===0?3:2,weight:740,leading:1.08});
    if (data.deck) y=lines(ctx,data.deck,titleX,y+19,titleW,phone?36:31,soft,{max:3,weight:650,leading:1.28});
    if (personPhoto) y=Math.max(y,base+dy+avSize);
    if (i===0 && phone && data.cover && image) {
      const size=wide;
      const imageY=Math.min(Math.max(y+26,640),775);
      box(ctx,inset,imageY,size,size,29,panel);
      ctx.save();
      ctx.clip();
      ctx.drawImage(image,inset,imageY,size,size);
      ctx.restore();
      coverTicket(ctx,inset+size-284,imageY+size-95,r.total);
      y=imageY+size+20;
    }
    if (data.big) {
      const size = String(data.big).length > 11 ? (phone ? 75 : 73) : 113;
      const counting=/^[0-9\s]+$/.test(data.big) && entrance<1 ? n(Math.round(Number(data.big.replace(/\s/g,''))*eased)) : data.big;
      y=lines(ctx,counting,inset,y+26,wide,size,accent,{max:1,weight:800,leading:.99});
      y=lines(ctx,data.label,inset,y+10,wide,phone?33:28,soft,{max:2,weight:700,leading:1.14});
    }
    if (i===0 && !phone && data.cover && image) {
      const size=Math.min(side,790), imageY=132;
      box(ctx,right,imageY,size,size,28,panel);
      ctx.save();
      ctx.clip();
      ctx.drawImage(image,right,imageY,size,size);
      ctx.restore();
      coverTicket(ctx,right+size-278,imageY+size-102,r.total);
    }
    let chartY=phone ? Math.max(y+40,635) : 233;
    let rowX=right;
    if (i===0) { chartY=phone ? Math.max(y+15,750) : Math.max(y+35,685); rowX=inset; }
    if (data.identity && phone) chartY=Math.max(715,y+80);
    const available=h-(phone?151:107);
    if (data.awards) {
      const single = data.awards.length === 1;
      const rowsCount = single ? 1 : Math.ceil(data.awards.length / 2);
      const maxHeight = Math.floor((available - chartY - Math.max(0, rowsCount - 1) * 10) / rowsCount);
      const height = single ? Math.min(phone ? 475 : 490, maxHeight) : Math.min(phone ? 166 : 114, Math.max(82, maxHeight));
      const cell = single ? side : (side-12)/2;
      data.awards.forEach((award,j) => {
        const left = right + (single ? 0 : j%2*(cell+12));
        const top = chartY+(single ? 0 : Math.floor(j/2)*(height+10));
        box(ctx,left,top,cell,height,23,panel,soft+'42');
        const who = award.people.slice(0,2).map((person) => person.name).join(' · ');
        const suffix = award.people.length > 2 ? ` + ${n(award.people.length-2)}` : '';
        const x = left+16;
        if (single) {
          const entry = award.entries?.[0];
          if (preview) {
            const width = preview.videoWidth || preview.naturalWidth;
            const h = preview.videoHeight || preview.naturalHeight;
            const scale = Math.min(290/width,240/h);
            ctx.drawImage(preview,left+(cell-width*scale)/2,top+21,width*scale,h*scale);
          } else if (entry) {
            const end = lines(ctx,entry.text,x,top+30,cell-32,phone?42:36,soft,{max:3});
            lines(ctx,[who,entry.when].filter(Boolean).join(' · '),x,end+17,cell-32,phone?31:26,accent,{max:2});
          } else if (who || award.symbol) {
            lines(ctx,who+suffix || award.symbol,x,top+49,cell-32,phone?63:58,soft,{max:2});
          }
          lines(ctx,award.formatted,x,top+height-153,cell-32,phone?94:79,accent,{max:1});
          lines(ctx,award.label,x,top+height-55,cell-32,phone?36:31,soft,{max:1});
        } else {
          const end = lines(ctx,award.title,x,top+11,cell-32,phone?28:22,accent,{max:2});
          const label = who && !award.entries ? who+suffix : award.symbol || award.label.toLowerCase();
          lines(ctx,`${award.formatted} · ${label}`,x,end+7,cell-32,phone?26:20,soft,{max:1});
        }
      });
    }
    if (data.stats) {
      const rowsCount = Math.ceil(data.stats.length / 2);
      const maxHeight = Math.floor((available - chartY - Math.max(0, rowsCount - 1) * 10) / rowsCount);
      const cell=(side-14)/2, height=Math.min(phone?138:91, Math.max(74, maxHeight));
      data.stats.forEach(([value,label],j) => {
        const x=right+j%2*(cell+14), top=chartY+Math.floor(j/2)*(height+10);
        box(ctx,x,top,cell,height,18,panel,soft+'42');
        lines(ctx,value,x+15,top+10,cell-30,phone?40:32,accent,{max:1});
        lines(ctx,label,x+15,top+Math.min(phone?64:46, height-34),cell-30,phone?25:21,soft,{max:2});
      });
    }
    const part=phone && i===0 && data.cover && image ? 0 : data.heat ? 300 : data.graph ? 388 : data.bars ? 226 : 0;
    if (data.heat) {
      const width=(side-25)/24, hh=phone?34:29;
      const max=Math.max(...data.heat,1);
      const shades=['#263d5a','#3a5882','#4779aa','#67afd3','#8ed3dc','#f5d992'];
      data.heat.forEach((c,j) => {
        const x=right+25+(j%24)*width, yy=chartY+Math.floor(j/24)*hh;
        box(ctx,x,yy,width-3,hh-4,4,shades[c?Math.ceil(Math.pow(c/max,.6)*5):0],j===data.cell?'#ffffff':null);
      });
      week.forEach((name,j) => lines(ctx,name,right,chartY+j*hh+5,23,14,soft,{max:1}));
    } else if (data.graph) {
      drawExportGraph(ctx,data.graph,right,chartY,side,348,progress,accent,soft,avatars);
    } else if (data.bars?.length) {
      const max=Math.max(...data.bars,1);
      const spacing=side/data.bars.length;
      const scale=Math.min(1,progress*1.7);
      const bottom=chartY+169;
      data.bars.forEach((val,j) => {
        const rise=val ? Math.max(3, val / max * 153 * scale) : 2;
        const x=right+j*spacing+2;
        box(ctx,x,bottom-rise, Math.max(1,spacing-6),rise,5,j===data.active?graphic:accent+'a0');
        if (data.bars.length<=14) lines(ctx,shortMonth[Number(r.month[j].key.slice(5,7))-1],x,bottom+10,spacing,17,soft,{max:1,weight:700});
      });
    }
    const items=i===0 && data.cover && image ? data.rows.slice(1) : data.rows || [];
    const isCover=i===0;
    const seriesY=chartY+part;
    items.forEach(([value,label],j) => {
      const size=phone && isCover ? 75 : rowSize;
      const yy=seriesY+j*(size+9);
      if (yy+size>available) return;
      const width=isCover && !phone ? wide : side;
      box(ctx,rowX,yy,width,size,15,panel,soft+'30');
      font(ctx,phone?34:29,800);
      const measured=ctx.measureText(String(value)).width+38;
      const valueWidth=Math.min(width*.48,Math.max(phone?118:96,measured));
      lines(ctx,value,rowX+17,yy+size*.22,valueWidth-20,phone?34:29,accent,{max:1,weight:800});
      lines(ctx,label,rowX+valueWidth,yy+size*(data.emojiOptions ? .15 : .24),width-valueWidth-16,
        data.emojiOptions ? (phone ? 50 : 40) : (phone ? 31 : 26),soft,{max:1,weight:data.emojiOptions ? 400 : 750});
    });
    if (data.note) {
      const evidenceRoom = data.quizEvidence ? (phone ? 210 : 178) : 45;
      const end=lines(ctx,data.note,right,Math.min(seriesY+items.length*(rowSize+9)+18,available-evidenceRoom),side,phone?28:24,accent,{max:2});
      if (data.quizEvidence) {
        const { entry, label, basis, rows } = data.quizEvidence;
        const top=end+12;
        const boxHeight=Math.min(phone?210:176, Math.max(114, available - top - 6));
        const x=right+18;
        const width=side-36;
        box(ctx,right,top,side,boxHeight,16,panel,soft+'42');
        const caption=lines(ctx,entry ? label : 'На основании чего',x,top+12,width,phone?23:19,accent,{max:1});
        if (entry) {
          const message=lines(ctx,[entry.symbol,entry.text].filter(Boolean).join(' '),x,caption+6,width,phone?27:23,soft,{max:2,weight:650});
          const metaY=lines(ctx,entry.meta,x,message+4,width,phone?21:17,soft,{max:1,weight:650});
          if (basis && metaY + 24 < top + boxHeight) lines(ctx,basis,x,metaY+6,width,phone?20:16,accent,{max:2,weight:650});
        } else {
          const summaryText = [basis, ...rows.map(([key,value]) => value ? `${key} · ${value}` : key)].filter(Boolean).join('  /  ');
          lines(ctx,summaryText,x,caption+6,width,phone?26:22,soft,{max:4,weight:650});
        }
      }
    }
    ctx.globalAlpha=1;
    ctx.strokeStyle=soft+'60';
    ctx.beginPath();
    ctx.moveTo(inset,h-125);
    ctx.lineTo(w-inset,h-125);
    ctx.stroke();
    lines(ctx,r.chat,inset,h-105,w-2*inset,24,soft,{max:1,weight:800});
    lines(ctx,r.mode==='demo' ? 'Демонстрационные данные' :
      isPersonal ? 'Этот чат пережил ещё один год' : periodLabel(r),inset,h-71,w-2*inset,18,soft,{max:1,weight:650});
  };
}

function loadImage(url) {
  return new Promise((resolve) => {
    const image=new Image();
    image.onload=() => resolve(image);
    image.onerror=() => resolve(null);
    image.src=url;
  });
}

function loadAwardMedia(media) {
  if (!media?.url) return null;
  if (!media.video) return loadImage(media.url);
  return new Promise((resolve) => {
    const video = document.createElement('video');
    const timeout = setTimeout(() => resolve(null),3000);
    const finish = (result) => { clearTimeout(timeout); resolve(result); };
    video.muted = true;
    video.playsInline = true;
    video.onloadeddata = () => finish(video);
    video.onerror = () => finish(null);
    video.src = media.url;
  });
}
function png(canvas) {
  return new Promise((resolve,reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Браузер не смог сохранить PNG.')),'image/png'));
}

async function motion(canvas, scenes, durations, signal, progress) {
  const options = ['video/mp4;codecs=avc1.42001f','video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'];
  if (!canvas.captureStream || !globalThis.MediaRecorder) throw new Error('В этом браузере нет записи анимации. Откройте отчёт в Safari или Chrome.');
  const mimeType = options.find((type) => MediaRecorder.isTypeSupported(type));
  if (!mimeType) throw new Error('Браузер не поддерживает запись видео в доступных форматах.');
  const stream=canvas.captureStream(30);
  const recorder=new MediaRecorder(stream,{ mimeType,videoBitsPerSecond:6500000 });
  const chunks=[];
  const data=new Promise((resolve,reject) => {
    recorder.ondataavailable=({ data }) => { if (data.size) chunks.push(data); };
    recorder.onstop=() => resolve(new Blob(chunks,{ type:recorder.mimeType || mimeType }));
    recorder.onerror=() => reject(new Error('Не удалось записать анимацию в этом браузере.'));
  });
  const starts=durations.map((_,i) => durations.slice(0,i).reduce((a,b) => a+b,0));
  const total=starts.at(-1)+durations.at(-1);
  let frame=0;
  let stop=() => {};
  const scheduled=new Promise((resolve) => { stop=resolve; });
  try {
    scenes[0](0);
    recorder.start();
    const start=performance.now();
    const tick=(now) => {
      const time=now-start;
      const idx=starts.findLastIndex((start) => time >= start);
      scenes[idx](Math.min(1,(time-starts[idx])/durations[idx]));
      progress?.(Math.min(1,time/total));
      if (time>=total || signal?.aborted) stop();
      else frame=requestAnimationFrame(tick);
    };
    signal?.addEventListener('abort',stop,{ once:true });
    frame=requestAnimationFrame(tick);
    await Promise.race([data,scheduled]);
    if (recorder.state!=='inactive') recorder.stop();
    const blob=await data;
    if (!blob.size && !signal?.aborted) throw new Error('Браузер вернул пустое видео.');
    return { blob,ext:mimeType.startsWith('video/mp4')?'mp4':'webm' };
  } finally {
    cancelAnimationFrame(frame);
    signal?.removeEventListener('abort',stop);
    stream.getTracks().forEach((track) => track.stop());
  }
}

export async function makeExport(r,s,{ index,size,kind,signal,progress,personal:isPersonal=false,detail=false }) {
  await document.fonts.load('800 32px Allo','Родня 2026').catch(() => undefined);
  const canvas=document.createElement('canvas');
  [canvas.width,canvas.height]=size==='mobile'?[1080,1920]:[1920,1080];
  const indexes=kind==='full'?chapters.map((_,i)=>i):[index];
  const collection=(i) => kind==='full' ? chapters[i][0]==='awards' : detail;
  const selectedAward = chapters[index][0]==='awards' && kind!=='full' && !detail ? nominations(r)[s.award] : null;
  const withAvatars=(r.authors || []).filter((a) => a?.avatar);
  const [cover,preview,loadedAvatars,...backgrounds]=await Promise.all([
    indexes.includes(0) && hasCover(r) ? loadImage(new URL('./assets/cover.jpg',import.meta.url)) : null,
    loadAwardMedia(selectedAward?.media),
    Promise.all(withAvatars.map(async (a) => [a.id, await loadImage(a.avatar)])),
    ...indexes.map((i)=>loadImage(backdropImage(storyBackdropKey(i,r,s,collection(i)),size==='mobile'))),
  ]);
  const avatars=new Map(loadedAvatars.filter(([,img]) => img));
  const scenes=indexes.map((i,j)=>makeScene(canvas,r,s,i,cover,backgrounds[j],backgrounds[j-1],isPersonal,collection(i),preview,avatars));
  const durations=indexes.map((i) => indexes.length===1 ? 3000 : chapters[i][0] === 'awards' && nominations(r).length > 1 ? 4800 : 2400);
  const output=kind==='png' ? (scenes[0](1),{blob:await png(canvas),ext:'png'}) : await motion(canvas,scenes,durations,signal,progress);
  const person=isPersonal?personalCard(r,s.card):null;
  const slug=person?`карточка-${person.a.name.replace(/[^\p{L}\p{N}]+/gu,'-')}`:kind==='full'?'все-главы':selectedAward?`awards-${selectedAward.key}`:chapters[index][0];
  return { blob:output.blob, filename:`родня-${r.year}-${slug}-${size}.${output.ext}` };
}
