import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildReport, swearMatcher } from '../site/model.mjs';
import { isSensitiveMessage } from '../site/rules.mjs';
import { avatar, buildQuiz, chapters, extractAvatarEntries, matchAvatars, nominations, periodLabel, personalCard, personalCardBack, plural, quizVerdict, summaryStats, timelineItems } from '../site/ui.mjs';

const settings = { start:'2026-01-01', end:'2026-01-04', timezone:'Europe/Moscow', sourceTimezone:'Europe/Moscow', bots:['user503'], rateMin:30, aliases:{ user501:'Алиса', user502:'Алиса' } };
const time = (local) => String(Date.parse(local+'+03:00')/1000);
function message(id,date,from_id,extra={}) {
  return { id,type:'message',date,date_unixtime:time(date),from_id,from:'Чей-то исходный профиль',text:'',...extra };
}
const records = [
  message(1,'2025-12-31T23:59:00','user504',{from:'Архив',text:'до начала периода'}),
  message(2,'2026-01-01T00:00:00','user501',{from:'Старое имя',text:'Начали!',reply_to_message_id:1}),
  message(3,'2026-01-01T04:59:00','user501',{text:'бля п*зда пиздец'}),
  message(4,'2026-01-01T05:00:00','user502',{text:'подстрахуй'}),
  message(5,'2026-01-01T08:59:00','user502',{text:['привет ',{type:'blockquote',text:'пизда'},' ',{type:'link',text:'https://example.test/'}],reply_to_message_id:3}),
  message(6,'2026-01-01T09:00:00','user501',{media_type:'voice_message',file:'private/record.opus',duration_seconds:12}),
  message(7,'2026-01-01T22:59:00',null,{file:'private/note.txt'}),
  message(8,'2026-01-01T23:00:00','user502',{media_type:'video_message',file:'(File not included)',reply_to_message_id:2}),
  message(9,'2026-01-02T00:00:00','user501',{from:'Новое имя',media_type:'sticker',sticker_emoji:'🐓',file:'private/face.tgs',reply_to_message_id:4}),
  message(10,'2026-01-02T00:01:00','user501',{from:'Новое имя',forwarded_from:'Чужой чат',text:'пизда',reply_to_message_id:9}),
  message(11,'2026-01-02T00:02:00','user502',{photo:'private/photo.jpg',text:'п.и.з.д.е.ц и https://example.test/пизда',reply_to_message_id:999}),
  message(12,'2026-01-02T01:00:00','user503',{media_type:'audio_file',file:'private/audio.mp3'}),
  message(13,'2026-01-02T01:00:01','channel505',{media_type:'video_file',file:'private/video.mp4'}),
  { id:14,type:'service',date:'2026-01-01T11:00:00',action:'topic_created' },
  message(15,'2026-01-02T03:00:00','user502',{text:'🍊',reply_to_message_id:14}),
  message(16,'2026-01-04T00:00:00','user501',{from:'Новое имя'}),
  { id:17,type:'message',date:'2026-02-31T10:00:00',from_id:'user502' },
  { type:'message',date:'2026-01-02T03:00:00' },
  message(19,'2026-01-03T11:00:00','user502',{poll:{total_voters:4}}),
  message(3,'2026-01-01T04:59:00','user501',{text:'duplicate'}),
];
const fixture = {name:'Частные данные',type:'private_supergroup',id:111777,messages:records};
const find = (r,name) => r.authors.find((a) => a.name===name);
const person = (r,count) => r.authors.find((a) => a.type==='person' && a.count===count);
const pairFor = (r,left,right) => r.reply.pairs.find((p)=>[p.a,p.b].includes(left.id)&&[p.a,p.b].includes(right.id));
const outgoing = (p,id) => p.a===id ? p.ab : p.ba;

test('Границы периода и смен, уникальные ID, форматы и пересылки', () => {
  const r=buildReport(fixture,settings,{suggestions:true});
  assert.equal(r.total,14);
  assert.equal(r.people,2);
  assert.equal(r.authors.reduce((sum,a)=>sum+a.count,0),14);
  assert.equal(r.heat.reduce((sum,c)=>sum+c,0),14);
  assert.equal(r.activeDays,3);
  assert.deepEqual(r.daily,[['2026-01-01',7],['2026-01-02',6],['2026-01-03',1]]);
  assert.equal(r.diagnostics.duplicates,1);
  assert.equal(r.diagnostics.invalidDate,1);
  assert.equal(r.diagnostics.invalidId,1);
  assert.equal(r.diagnostics.unknown,1);
  assert.equal(r.diagnostics.service,1);
  assert.equal(person(r,5).night,4);
  assert.equal(person(r,5).early,0);
  assert.equal(person(r,6).night,3);
  assert.equal(person(r,6).early,2);
  assert.equal(find(r,'Автор неизвестен').night,0);
  assert.equal(r.authors.filter((a)=>a.name.startsWith('Алиса')).length,2);
  assert.equal(buildReport(fixture,{...settings,aliases:{}}).authors.some((a)=>a.name==='Новое имя'),true);
  assert.deepEqual(Object.fromEntries(Object.entries(r.formats).map(([k,v])=>[k,v.count])),{
    sticker:1,voice:1,round:1,photo:1,gif:0,video:1,audio:1,document:1,poll:1,link:2,forward:1,
  });
  assert.equal(r.formats.round.coverage,0);
  assert.equal(r.formats.round.duration,null);
  assert.equal(r.formats.voice.duration,12);
  assert.equal(r.formats.voice.median,12);
  assert.equal(r.extra.maxPoll.voters,4);
});

test('Прямые ответы, источник из прошлого года и удаление участника', () => {
  const r=buildReport(fixture,settings);
  const a=person(r,5), b=person(r,6);
  assert.equal(outgoing(pairFor(r,a,b),a.id),1);
  assert.equal(outgoing(pairFor(r,a,b),b.id),2);
  const old=find(r,'Архив');
  assert.equal(old.count,0);
  assert.equal(outgoing(pairFor(r,a,old),a.id),1);
  assert.deepEqual([r.reply.replies,r.reply.resolved,r.reply.self,r.reply.topic,r.reply.missing],[7,5,1,1,1]);
  assert.equal(pairFor(r,a,b).mutual,null);
  const excluded=buildReport(fixture,{...settings,exclude:['user502']});
  assert.equal(excluded.total,8);
  assert.equal(excluded.reply.pairs.length,1);
  assert.equal(excluded.people,1);
  assert.equal(excluded.diagnostics.excluded,6);
  assert.equal(excluded.awards.some((award)=>award.ids?.includes(b.id)),false);
});

test('Язык, маскировки, несколько попаданий, ложные совпадения и покрытие', () => {
  const r=buildReport(fixture,settings);
  assert.equal(r.language.textCount,6);
  assert.equal(r.language.swear.total,4);
  assert.equal(r.language.swear.messages,2);
  assert.equal(buildReport(fixture,{...settings,showSwear:false}).language.swear,null);
  const match=swearMatcher();
  assert.equal(match('х*й х.у.й пиздец бля заебись застрахуй сабля бляха').length,5);
  assert.deepEqual(match('подстрахуй страхуй'),[]);
  assert.equal(r.awards.some((award)=>award.key==='swear'),false);
});

test('Часовой пояс устройства не влияет на настройки отчёта, а DST-неоднозначность диагностируется', () => {
  const previous=process.env.TZ;
  try {
    process.env.TZ='America/Los_Angeles';
    const a=buildReport(fixture,settings);
    process.env.TZ='Asia/Tokyo';
    const b=buildReport(fixture,settings);
    assert.deepEqual(a.daily,b.daily);
    assert.deepEqual(a.heat,b.heat);
  } finally { if (previous===undefined) delete process.env.TZ; else process.env.TZ=previous; }
  const fallback={...fixture,messages:[{id:1,type:'message',date:'2026-03-29T02:23:00',from_id:'user501'},
    {id:2,type:'message',date:'2026-10-25T02:23:00',from_id:'user501'},
    {id:3,type:'message',date:'2026-03-29T03:00:00',from_id:'user501'}]};
  const r=buildReport(fallback,{start:'2026-01-01',end:'2027-01-01',sourceTimezone:'Europe/Berlin',timezone:'Europe/Moscow'});
  assert.equal(r.total,1);
  assert.equal(r.diagnostics.invalidDate,2);
  assert.equal(r.heat[6*24+4],1);
});

test('Закрытый отчёт держит только агрегаты и явно одобренные материалы', () => {
  assert.throws(()=>buildReport(fixture,settings,{mode:'protected'}),/проверенная полнота/);
  const edited={...settings,reviewedCoverage:true,moments:[
    {date:'2026-01-02',title:'Одобренный заголовок',approved:true,quote:'Допустимая цитата'},
    {date:'2026-01-02',title:'Секрет черновика',approved:false,quote:'Секрет'},
    {date:'2026-01-02',title:'Секрет исключения',approved:true,authors:['user503']},
  ],exclude:['user503']};
  const r=buildReport(fixture,edited,{mode:'protected',suggestions:true});
  const payload=JSON.stringify(r);
  assert.match(payload,/Допустимая цитата/);
  assert.doesNotMatch(payload,/user50|channel505|Частные данные|Чей-то исходный профиль|private\/|Чужой чат|Секрет|diagnostics|2025-12-31/);
  assert.equal(r.moments.length,1);
  const copy={...fixture,type:'public_supergroup',messages:[records[1]]};
  assert.equal(buildReport(copy,settings).coverage.partial,true);
  assert.throws(()=>buildReport(copy,{...settings,reviewedCoverage:true},{mode:'protected'}),/проверенная полнота/);
});

test('Демо и его квиз пересчитываются из общей выгрузки', async () => {
  const from = (file) => readFile(new URL(file,import.meta.url),'utf8').then(JSON.parse);
  const [chat,cfg,rendered]=await Promise.all([from('../examples/demo-result.json'),from('../examples/demo-settings.json'),from('../examples/demo-report.json')]);
  const r=buildReport(chat,cfg,{mode:'demo'});
  assert.deepEqual(rendered,r);
  assert.equal(r.total,8200);
  assert.equal(r.people,11);
  assert.equal(r.activeDays,321);
  assert.equal(r.month.reduce((sum,m)=>sum+m.count,0),r.total);
  const [first,second]=buildQuiz(r);
  assert.equal(first.correct, [...r.month].sort((a,b)=>b.count-a.count)[0].key);
  assert.equal(second.correct, [...r.authors].sort((a,b)=>b.night-a.night)[0].id);
  assert.equal(personalCard(r,second.correct).stats.length,4);
  const questions = buildQuiz(r);
  assert.equal(questions.length,8);
  assert.ok(questions.every((q) => q.context.entry?.meta && q.context.entry.text));
  const emoji = questions.find((q) => q.kind === 'emoji');
  assert.ok(emoji.context.entry.text.includes(emoji.correct));
  for (const kind of ['reaction','reply']) {
    const q = questions.find((entry) => entry.kind === kind);
    assert.ok(q.context.entry.text.includes(r.records[kind].entries[0].quote));
  }
  assert.equal(buildQuiz(buildReport(fixture,{...settings,start:'2026-04-01',end:'2026-04-02'})).length,0);
});

test('Номинации учитывают авторские тексты, форматы, ничьи и уникальные ответы за период', () => {
  const iso = (h,i) => `2026-01-01T${h}:${String(i+1).padStart(2,'0')}:00`;
  const messages = [
    message(80,'2025-12-31T23:59:00','user501'),
    ...Array.from({length:10},(_,i) => message(i+1,iso('00',i),'user501',{
      text:'один текст', ...(i === 0 ? {photo:'omitted'} : {}),
    })),
    ...Array.from({length:10},(_,i) => message(i+11,iso('06',i),'user502',{
      text:'Длинное сообщение с подробным описанием', ...(i === 0 ? {photo:'omitted'} : {}),
      ...(i === 9 ? {reply_to_message_id:11} : {}),
    })),
    ...Array.from({length:20},(_,i) => message(i+21,iso('10',i),'user504',{
      ...([0,1].includes(i) ? {media_type:i === 0 ? 'video_file' : 'video_message'} : {}),
      ...(i < 5 ? {reply_to_message_id:[1,1,2,11,80][i]} : {}),
      ...(i < 9 ? {text:'Этот текст был переслан из другого места и не принадлежит автору',forwarded_from:'Архив'} : {}),
    })),
    message(81,iso('11',0),'user503',{reply_to_message_id:3,photo:'omitted'}),
  ];
  const config = {...settings, rateMin:3, awardMin:1, aliases:{user501:'Автор А',user502:'Автор Б',user504:'Автор В'},
    awards:{editor:'Редакция',total:false}};
  const input = {...fixture,messages};
  const result = nominations(buildReport(input,config));
  const award = (key) => result.find((item) => item.key === key);
  assert.deepEqual(award('photo').people.map((p) => p.name),['Автор А','Автор Б']);
  assert.equal(award('director').value,2);
  assert.equal(award('director').people[0].name,'Автор В');
  assert.equal(award('editor').title,'Редакция');
  assert.equal(award('editor').people[0].name,'Автор Б');
  assert.equal(award('replyShare').value,.2);
  assert.equal(award('replyShare').people[0].name,'Автор А');
  assert.equal(award('total'),undefined);
  assert.deepEqual(nominations(buildReport({...input,type:'public_supergroup'},config)),[]);
});

test('Рекорды слов, реакций, ответов и вложений с пустыми полями и приватностью', () => {
  const m = (id,actor,extra) => message(id,`2026-01-02T10:${String(id).padStart(2,'0')}:00`,actor,extra);
  const input = {...fixture,messages:[
    m(1,'user501',{text:'секретный плед плед просто стол',reactions:[{count:4},{count:3},{count:'9'}]}),
    m(2,'user502',{text:'плед просто стол',reply_to_message_id:1}),
    m(3,'user502',{reply_to_message_id:1,media_type:'animation',file:'video/first.mp4'}),
    m(4,'user501',{media_type:'animation',file:'video/second.mp4'}),
    m(5,'user502',{media_type:'animation',file:'(File not included)'}),
    m(6,'user501',{media_type:'sticker',sticker_emoji:'🐓',file:'(File not included)'}),
    m(7,'user502',{media_type:'sticker',sticker_emoji:'🐓',file:'(File not included)'}),
    m(8,'user501',{text:'плед плед плед',forwarded_from:'Чужой чат',reply_to_message_id:1}),
    m(9,'user503',{reply_to_message_id:1}),
  ]};
  const mediaHashes = new Map([['video/first.mp4','same'],['video/second.mp4','same']]);
  const r = buildReport(input,settings,{mediaHashes});
  assert.deepEqual(r.language.topWords,[['плед',3]]);
  assert.equal(r.records.reaction.count,7);
  assert.equal(r.records.reaction.entries[0].quote,'секретный плед плед просто стол');
  assert.equal(r.records.reply.count,2);
  assert.deepEqual([r.records.gif.count,r.records.gif.known,r.records.gif.total],[2,2,3]);
  assert.equal(r.records.gif.path,'video/first.mp4');
  assert.equal(r.records.sticker.count,0);
  assert.equal(nominations(r).find((award) => award.key === 'sticker').formatted,'2');
  const protectedSettings = {...settings,reviewedCoverage:true,words:[{value:'плед',approved:true}],
    recordQuotes:[{id:1,approved:true,quote:'Согласованная цитата'}]};
  const p = buildReport(input,protectedSettings,{mode:'protected',mediaHashes});
  assert.doesNotMatch(JSON.stringify(p),/секретный|video\/|user50|Чужой чат/);
  assert.equal(p.records.reaction.entries[0].quote,'Согласованная цитата');
  assert.deepEqual(p.language.topWords,[['плед',3]]);
  assert.deepEqual(buildReport(input,{...protectedSettings,words:[],recordQuotes:[]},{mode:'protected'}).language.topWords,[]);
});

test('Склонения, варианты квиза, вердикт, ничьи в рекордах и выбор примеров', async () => {
  assert.equal(plural(1,'активный день','активных дня','активных дней'),'активный день');
  assert.equal(plural(2,'активный день','активных дня','активных дней'),'активных дня');
  assert.equal(plural(11,'активный день','активных дня','активных дней'),'активных дней');
  assert.equal(plural(321,'активный день','активных дня','активных дней'),'активный день');
  assert.equal(plural(12.5,'символ','символа','символов'),'символа');

  const demo = JSON.parse(await readFile(new URL('../examples/demo-report.json',import.meta.url),'utf8'));
  const stats = Object.fromEntries(summaryStats(demo).map(([val,label]) => [label,val]));
  assert.equal(stats['активный день'],'321');
  assert.ok(!demo.language.topWords.some(([w]) => w === 'давайте' || w === 'пока'));

  const replyAward = nominations(demo).find((a) => a.key === 'reply');
  assert.ok(replyAward && replyAward.ties >= 2 && replyAward.tiedAuthors.length >= 1);

  const questions = buildQuiz(demo);
  for (const kind of ['reaction','reply']) {
    const q = questions.find((item) => item.kind === kind);
    const nums = q.options.map(([v]) => Number(v));
    assert.equal(new Set(nums).size, 3);
    assert.deepEqual(nums, [...nums].sort((a,b) => a - b));
    assert.ok(nums.includes(Number(q.correct)));
  }

  // Verify numeric quiz correct position varies across counts (not always middle)
  const positions = new Set();
  for (const count of [6, 7, 8]) {
    const synthetic = structuredClone(demo);
    synthetic.records.reaction.count = count;
    const q = buildQuiz(synthetic).find((item) => item.kind === 'reaction');
    const nums = q.options.map(([v]) => Number(v));
    assert.equal(new Set(nums).size, 3);
    assert.deepEqual(nums, [...nums].sort((a,b) => a - b));
    positions.add(nums.indexOf(count));
  }
  assert.equal(positions.size, 3);

  assert.equal(quizVerdict(8,8).title,'Архивариус года');
  assert.equal(quizVerdict(6,8).title,'Свой человек в эфире');
  assert.equal(quizVerdict(4,8).title,'Половина летописи в памяти');
  assert.equal(quizVerdict(1,8).title,'Кажется, чат был без звука');

  // Meaningful quiz example preference over 1-word greeting
  const sampleMsgs = [
    message(1,'2026-01-01T10:00:00','user501',{text:'ок'}),
    message(2,'2026-01-01T10:05:00','user501',{text:'утром захвачу термос и горячий чай для всех'}),
    message(3,'2026-01-02T10:00:00','user502',{text:'чай и термос всегда спасают на прогулке'}),
    message(4,'2026-01-02T10:05:00','user501',{text:'чай'}),
    message(5,'2026-01-02T10:06:00','user502',{text:'термос'}),
  ];
  const sampleReport = buildReport({...fixture,messages:sampleMsgs},settings);
  assert.equal(sampleReport.quizExamples.month.quote,'утром захвачу термос и горячий чай для всех');

  // Verify two-sided collectible personal card back-side data
  const leader = demo.authors.find((a) => a.type === 'person');
  const back = personalCardBack(demo, leader.id);
  assert.ok(back && back.rank === 1 && back.total === demo.people);
  assert.equal(back.stats.length, 4);
  assert.ok(back.stats.every(([value, label]) => Boolean(value) && Boolean(label)));
  assert.equal(personalCardBack(demo, 'missing-id'), null);
});

test('Автоматическое определение периода по датам импорта без явных start/end', async () => {
  const aug = {
    ...fixture,
    messages: [
      message(1, '2026-08-03T10:00:00', 'user501', { text: 'начали август' }),
      message(2, '2026-08-29T21:30:00', 'user502', { text: 'закрыли август' }),
    ],
  };
  const augReport = buildReport(aug, {});
  assert.equal(augReport.start, '2026-08-03');
  assert.equal(augReport.end, '2026-08-30');
  assert.equal(augReport.dateThrough, '2026-08-29');
  assert.equal(augReport.year, '2026');
  assert.equal(augReport.month.length, 1);
  assert.equal(periodLabel(augReport), '3 августа – 29 августа');

  const cross = {
    ...fixture,
    messages: [
      message(1, '2025-12-20T12:00:00', 'user501', { text: 'перед новым годом' }),
      message(2, '2026-01-12T18:00:00', 'user502', { text: 'после праздников' }),
    ],
  };
  const crossReport = buildReport(cross, {});
  assert.equal(crossReport.start, '2025-12-20');
  assert.equal(crossReport.dateThrough, '2026-01-12');
  assert.equal(crossReport.year, '2025–2026');
  assert.equal(crossReport.total, 2);
  assert.equal(periodLabel(crossReport), '20 декабря 2025 – 12 января 2026');

  const oneDay = { ...fixture, messages: [message(1, '2026-08-15T14:00:00', 'user501', { text: 'один день' })] };
  const oneDayReport = buildReport(oneDay, {});
  assert.equal(oneDayReport.start, '2026-08-15');
  assert.equal(oneDayReport.dateThrough, '2026-08-15');
  assert.equal(periodLabel(oneDayReport), '15 августа 2026');

  const demoRaw = JSON.parse(await readFile(new URL('../examples/demo-result.json', import.meta.url), 'utf8'));
  const importedDemo = buildReport(demoRaw, {});
  assert.equal(importedDemo.start, '2026-01-01');
  assert.equal(importedDemo.dateThrough, '2026-12-06');
  assert.equal(periodLabel(importedDemo), '1 января – 6 декабря');
});

test('Матометр: топ матерных слов, автор слова, словарь без ложных срабатываний и приватность', () => {
  const match = swearMatcher();
  assert.deepEqual(match('себя себе себяшка хулиган себестоимость'), []);
  assert.equal(match('разъеб съебал подъеб отъебись').length, 4);

  const r = buildReport(fixture, settings);
  const top = r.language.swear.topWords;
  assert.ok(top.length >= 2);
  assert.equal(top[0].word, 'пиздец');
  assert.equal(top[0].count, 2);
  assert.equal(top[0].authors.length, 2);
  assert.equal(top[0].authorCount, 1);

  const protectedReport = buildReport(fixture, { ...settings, reviewedCoverage: true }, { mode: 'protected' });
  assert.deepEqual(protectedReport.language.swear.topWords, []);

  const swearIdx = chapters.findIndex(([id]) => id === 'swear');
  assert.ok(swearIdx >= 0);
  assert.equal(chapters[swearIdx + 1]?.[0], 'swear-words');
});

test('Топ-4 популярных гифок, 2–4 места в номинации и приватность путей', async () => {
  const m = (id, file, who = id % 2 ? 'user501' : 'user502') => message(id, `2026-01-02T11:${String(id).padStart(2, '0')}:00`, who, { media_type: 'animation', file });
  const input = {
    ...fixture,
    messages: [
      m(1, 'video/g1.mp4'), m(2, 'video/g1.mp4'), m(3, 'video/g1.mp4'), m(4, 'video/g1.mp4'),
      m(5, 'video/g2.mp4'), m(6, 'video/g2.mp4'), m(7, 'video/g2.mp4'),
      m(8, 'video/g3.mp4'), m(9, 'video/g3.mp4'),
      m(10, 'video/g4.mp4'),
      m(11, 'video/g5.mp4'),
    ],
  };
  const r = buildReport(input, settings);
  assert.equal(r.records.gif.top.length, 4);
  assert.deepEqual(r.records.gif.top.map((item) => item.count), [4, 3, 2, 1]);
  assert.deepEqual(r.records.gif.top.map((item) => item.path), ['video/g1.mp4', 'video/g2.mp4', 'video/g3.mp4', 'video/g4.mp4']);

  const gifAward = nominations(r).find((a) => a.key === 'gif');
  assert.ok(gifAward);
  assert.deepEqual(gifAward.runners.map((item) => [item.rank, item.count]), [[2, 3], [3, 2], [4, 1]]);
  assert.equal(gifAward.runners[0].media, null);

  const p = buildReport(input, { ...settings, reviewedCoverage: true }, { mode: 'protected' });
  assert.equal(p.records.gif.top.length, 4);
  assert.ok(p.records.gif.top.every((item) => item.path === ''));
  assert.doesNotMatch(JSON.stringify(p), /video\/g/);

  const demo = JSON.parse(await readFile(new URL('../examples/demo-report.json', import.meta.url), 'utf8'));
  assert.equal(demo.records.gif.top.length, 4);
  const demoGif = nominations(demo).find((a) => a.key === 'gif');
  assert.equal(demoGif.runners.length, 3);
  assert.deepEqual(demoGif.runners.map((item) => item.rank), [2, 3, 4]);
});

test('Пиковый день: первое сообщение дня и приватность в закрытом режиме', async () => {
  const input = {
    ...fixture,
    messages: [
      message(1, '2026-02-11T08:14:00', 'user501', { text: 'С чего всё началось в тот день' }),
      message(2, '2026-02-11T08:15:00', 'user502', { text: 'Второе сообщение дня' }),
      message(3, '2026-02-11T09:00:00', 'user501', { text: 'Третье сообщение дня' }),
      message(4, '2026-02-12T10:00:00', 'user502', { text: 'Обычный день' }),
    ],
  };
  const r = buildReport(input, { ...settings, start: '2026-02-01', end: '2026-03-01' });
  assert.equal(r.peak.key, '2026-02-11');
  assert.ok(r.peak.start);
  assert.equal(r.peak.start.quote, 'С чего всё началось в тот день');
  assert.equal(r.peak.start.stamp, '2026-02-11T08:14');

  const p = buildReport(input, { ...settings, start: '2026-02-01', end: '2026-03-01', reviewedCoverage: true }, { mode: 'protected' });
  assert.equal(p.peak.start, undefined);
  assert.doesNotMatch(JSON.stringify(p), /С чего всё началось/);

  const demo = JSON.parse(await readFile(new URL('../examples/demo-report.json', import.meta.url), 'utf8'));
  assert.ok(demo.peak?.start?.stamp?.startsWith(demo.peak.key));
});

test('Квиз идёт сразу после обложки и объясняет основание каждого ответа', async () => {
  assert.equal(chapters[0][0], 'cover');
  assert.equal(chapters[1][0], 'quiz');
  assert.equal(chapters[2][0], 'numbers');

  const demo = JSON.parse(await readFile(new URL('../examples/demo-report.json', import.meta.url), 'utf8'));
  const questions = buildQuiz(demo);
  assert.equal(questions.length, 8);
  assert.ok(questions.every((q) => typeof q.context?.basis === 'string' && q.context.basis.length > 20));
  const night = questions.find((q) => q.kind === 'night');
  assert.match(night.context.basis, /23:00.*04:59/);
  assert.match(night.context.basis, /отрыв от 2 места/);
  assert.equal(night.context.rows.length, 2);
});

test('Таймлайн года: хронология, реакции, ответы, фильтрация и приватность', async () => {
  assert.ok(chapters.some(([id]) => id === 'timeline'));
  const m = (id, date, who, extra) => message(id, date, who, extra);
  const input = {
    ...fixture,
    messages: [
      m(1, '2026-01-10T10:00:00', 'user501', { text: 'Январский хит с реакциями', reactions: [{ count: 9 }] }),
      m(2, '2026-06-15T14:00:00', 'user502', { text: 'Июньский тред для ответов' }),
      m(3, '2026-06-15T14:01:00', 'user501', { text: 'Ответ 1', reply_to_message_id: 2 }),
      m(4, '2026-06-15T14:02:00', 'user501', { text: 'Ответ 2', reply_to_message_id: 2 }),
      m(5, '2026-11-20T20:00:00', 'user501', { text: 'Ноябрьский суперхит', reactions: [{ count: 15 }] }),
      m(6, '2026-11-20T20:05:00', 'user502', { text: 'Ответ на ноябрь', reply_to_message_id: 5 }),
    ],
  };
  const cfg = { ...settings, start: '2026-01-01', end: '2027-01-01' };
  const r = buildReport(input, cfg);
  assert.equal(r.timeline.length, 3);
  assert.deepEqual(r.timeline.map((t) => t.stamp.slice(0, 10)), ['2026-01-10', '2026-06-15', '2026-11-20']);
  assert.equal(r.timeline[0].kind, 'reaction');
  assert.equal(r.timeline[1].kind, 'reply');
  assert.equal(r.timeline[2].kind, 'both');
  assert.ok(r.timeline[0].pos < r.timeline[1].pos && r.timeline[1].pos < r.timeline[2].pos);
  assert.equal(timelineItems(r, 'reaction').length, 2);
  assert.equal(timelineItems(r, 'reply').length, 2);

  const p = buildReport(input, { ...cfg, reviewedCoverage: true }, { mode: 'protected' });
  assert.deepEqual(p.timeline, []);
  assert.doesNotMatch(JSON.stringify(p), /Январский хит|Июньский тред|Ноябрьский суперхит/);

  const demo = JSON.parse(await readFile(new URL('../examples/demo-report.json', import.meta.url), 'utf8'));
  assert.ok(demo.timeline.length >= 6);
  const items = timelineItems(demo, 'all');
  assert.ok(items.every((it, i) => i === 0 || it.visualPos >= items[i - 1].visualPos));

  assert.equal(isSensitiveMessage('Умер близкий родственник, улетаем на похороны'), true);
  assert.equal(isSensitiveMessage('я чуть не умер со смеху'), false);
  const filteredInput = {
    ...fixture,
    messages: [
      m(1, '2026-06-21T16:58:00', 'user501', { text: 'Тяжёлая новость: умер родственник', reactions: [{ count: 20 }] }),
      m(2, '2026-06-21T17:00:00', 'user502', { text: 'Соболезнуем', reply_to_message_id: 1 }),
      m(3, '2026-06-22T12:00:00', 'user502', { text: 'Обычный весёлый хит чата', reactions: [{ count: 5 }] }),
    ],
  };
  const filteredReport = buildReport(filteredInput, cfg);
  assert.equal(filteredReport.timeline.length, 1);
  assert.equal(filteredReport.timeline[0].quote, 'Обычный весёлый хит чата');
  assert.equal(filteredReport.records.reaction.entries[0].quote, 'Обычный весёлый хит чата');
  const afterManualHide = timelineItems(filteredReport, 'all', [timelineItems(filteredReport, 'all')[0].key]);
  assert.equal(afterManualHide.length, 0);
});

test('Аватарки из папки avatars: NFD/NFC, коллизии имён, эмодзи, ID и fallback на букву', () => {
  const file = (webkitRelativePath) => ({ webkitRelativePath, name: webkitRelativePath.split('/').at(-1) });
  const nfdName = 'Сергей'.normalize('NFD');
  const nfdYo = 'Алёна'.normalize('NFD');
  const exportFiles = [
    file('ChatExport/photos/photo_1.jpg'),
    file('ChatExport/avatars/.DS_Store'),
    file('ChatExport/avatars/._Мария.jpg'),
    file('ChatExport/avatars/Мария.jpg'),
    file('ChatExport/avatars/Мария Волкова.jpg'),
    file(`ChatExport/avatars/${nfdName}.jpg`),
    file(`ChatExport/avatars/${nfdYo}.png`),
    file('ChatExport/avatars/Игорь.webp'),
    file('ChatExport/avatars/Павел.jpg'),
    file('ChatExport/avatars/Константин.jpg'),
    file('ChatExport/avatars/user99.jpg'),
  ];
  const entries = extractAvatarEntries(exportFiles);
  assert.equal(entries.length, 8);
  assert.ok(entries.every((entry) => !entry.asset.webkitRelativePath.includes('/photos/')));

  const authors = [
    { id: 'u1', name: 'Мария', type: 'person', color: 0 },
    { id: 'u2', name: 'Мария Волкова', type: 'person', color: 1 },
    { id: 'u3', name: 'Мария Соколова', type: 'person', color: 2 },
    { id: 'u4', name: 'Сергей', type: 'person', color: 3 },
    { id: 'u5', name: 'Алена', type: 'person', color: 4 },
    { id: 'u6', name: 'Игорь 🔥', type: 'person', color: 5 },
    { id: 'u7', name: 'Павел Смирнов', type: 'person', color: 6 },
    { id: 'u9', name: 'Иванов Константин', type: 'person', color: 7 },
    { id: 'user99', name: 'Псевдоним', type: 'person', color: 7 },
    { id: 'u8', name: 'Без Фотки', type: 'person', color: 8 },
  ];
  const matched = matchAvatars(authors, entries);
  assert.equal(matched.get('u1')?.name, 'Мария.jpg');
  assert.equal(matched.get('u2')?.name, 'Мария Волкова.jpg');
  assert.equal(matched.has('u3'), false);
  assert.equal(matched.get('u4')?.webkitRelativePath, `ChatExport/avatars/${nfdName}.jpg`);
  assert.equal(matched.get('u5')?.webkitRelativePath, `ChatExport/avatars/${nfdYo}.png`);
  assert.equal(matched.get('u6')?.name, 'Игорь.webp');
  assert.equal(matched.get('u7')?.name, 'Павел.jpg');
  assert.equal(matched.get('u9')?.name, 'Константин.jpg');
  assert.equal(matched.get('user99')?.name, 'user99.jpg');
  assert.equal(matched.has('u8'), false);

  const directFolder = extractAvatarEntries([file('avatars/Мария.jpg'), file('avatars/Павел.jpg')]);
  assert.equal(directFolder.length, 2);

  const droppedEntries = extractAvatarEntries([{ file: { name: 'Мария.jpg' }, path: 'avatars/Мария.jpg' }]);
  assert.equal(droppedEntries.length, 1);
  assert.equal(droppedEntries[0].asset.name, 'Мария.jpg');

  const aliasedAuthors = [
    { id: 'a1', name: 'Никнейм', type: 'person', color: 0 },
    { id: 'a2', name: 'Latin Name', type: 'person', color: 1 },
  ];
  const aliasedEntries = extractAvatarEntries([
    { file: { name: 'Имя.jpg', url: './avatars/Имя.jpg' }, path: 'avatars/Имя.jpg' },
    { file: { name: 'Кириллица.jpg', url: './avatars/Кириллица.jpg' }, path: 'avatars/Кириллица.jpg' },
  ]);
  const aliased = matchAvatars(aliasedAuthors, aliasedEntries, { 'Никнейм': 'Имя.jpg', 'Latin Name': 'Кириллица.jpg' });
  assert.equal(aliased.get('a1')?.url, './avatars/Имя.jpg');
  assert.equal(aliased.get('a2')?.url, './avatars/Кириллица.jpg');

  assert.match(avatar({ name: 'Мария', color: 0, avatar: 'blob:demo' }, 'story-avatar'), /class="avatar is-photo story-avatar".*<img src="blob:demo"/);
  assert.doesNotMatch(avatar({ name: 'Без Фотки', color: 1 }), /<img/);
});

test('Исключение по имени, переименование и режим firstNameOnly в buildReport', () => {
  const input = {
    name: 'Тестовый чат',
    type: 'private_supergroup',
    id: 99,
    messages: [
      message(1, '2026-01-01T10:00:00', 'user1', { from: 'Никнейм', text: 'Всем привет!' }),
      message(2, '2026-01-01T10:05:00', 'user2', { from: 'Иванов Пётр', text: 'Привет!', reply_to_message_id: 1 }),
      message(3, '2026-01-01T10:10:00', 'user3', { from: 'Мария Смирнова', text: 'С новым годом!', reply_to_message_id: 2 }),
      message(4, '2026-01-01T10:15:00', 'user4', { from: 'Бот Удалитель)', text: 'Спам-сообщение', reply_to_message_id: 1 }),
      message(5, '2026-01-01T10:20:00', 'user3', { from: 'Мария Смирнова', text: 'Ответ боту', reply_to_message_id: 4 }),
      message(6, '2026-01-01T10:25:00', 'user5', { from: 'Скачать видео из ТикТока и Reels', text: 'Ссылка на ролик' }),
    ],
  };
  const r = buildReport(input, {
    start: '2026-01-01',
    end: '2026-01-05',
    timezone: 'Europe/Moscow',
    sourceTimezone: 'Europe/Moscow',
    excludeNames: ['Бот Удалитель)', 'Скачать'],
    rename: { 'Никнейм': 'Алексей', 'Иванов Пётр': 'Пётр' },
    firstNameOnly: true,
  });
  assert.equal(r.total, 4);
  assert.equal(r.diagnostics.excluded, 2);
  assert.deepEqual(r.authors.map((a) => a.name).sort(), ['Алексей', 'Мария', 'Пётр']);
  assert.equal(r.reply.pairs.length, 2);
  assert.equal(r.reply.excluded, 1);
});
