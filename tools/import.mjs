import { copyFile, cp, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildReport } from '../site/model.mjs';

const site = fileURLToPath(new URL('../site',import.meta.url));
const approvedMedia = new Set(['.png','.jpg','.jpeg','.webp','.gif','.mp4','.webm','.mp3','.ogg']);
const files = ['index.html','style.css','app.mjs','story.mjs','views.mjs','ui.mjs','export.mjs','rules.mjs'];
const parse = async (file) => {
  try { return JSON.parse((await readFile(file,'utf8')).replace(/^\uFEFF/,'')); }
  catch { throw new Error(`Не удалось прочитать JSON: ${file}`); }
};
async function main() {
  const [action,inputPath,settingPath,destination] = process.argv.slice(2);
  if (!['analyze','build'].includes(action) || !inputPath || !settingPath || !destination) {
    throw new Error('Использование: node tools/import.mjs analyze|build result.json settings.json каталог');
  }
  const input = await parse(inputPath);
  const settings = await parse(settingPath);
  const dest = path.resolve(destination);
  if (dest===site || dest.startsWith(site+path.sep)) throw new Error('Выберите отдельный каталог за пределами каталога демо-сайта.');
  if (action==='analyze') {
    const report = buildReport(input,settings,{ suggestions:true });
    await mkdir(dest,{recursive:true});
    await writeFile(path.join(dest,'analysis.json'),JSON.stringify(report,null,2),{flag:'wx',mode:0o600});
    console.log(`Локальная диагностика: ${path.join(dest,'analysis.json')}`);
    return;
  }
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) throw new Error('Настройки должны быть объектом JSON.');
  const rawEvents = Array.isArray(settings.moments)?settings.moments:[];
  const excluded=new Set(Array.isArray(settings.exclude)?settings.exclude:[]);
  const editedEvents=[];
  const media=[];
  for (const [i,event] of rawEvents.entries()) {
    if (!event || event.approved!==true || (Array.isArray(event.authors) && event.authors.some((id)=>excluded.has(id)))) continue;
    const clean={ ...event, publishedMedia:undefined };
    if (typeof event.mediaFile==='string' && event.mediaFile) {
      const ext=path.extname(event.mediaFile).toLowerCase();
      if (!approvedMedia.has(ext)) throw new Error('У одобренного вложения неподдерживаемый тип. Допустимы изображения, MP4, WebM, MP3 и OGG.');
      const from=path.resolve(path.dirname(settingPath),event.mediaFile);
      if (!(await stat(from)).isFile()) throw new Error('Одобренное вложение должно быть файлом.');
      clean.publishedMedia=`media/m-${i+1}${ext}`;
      media.push({ from,to:clean.publishedMedia });
    }
    editedEvents.push(clean);
  }
  const report = buildReport(input,{...settings,moments:editedEvents},{mode:'protected'});
  report.cover=settings.useCover===true;
  // Build into a fresh path. A marker prevents serving even a partly written build without credentials.
  await mkdir(dest);
  await writeFile(path.join(dest,'.protected'),'private\n');
  await Promise.all(files.map((file)=>copyFile(path.join(site,file),path.join(dest,file))));
  await cp(path.join(site,'assets'),path.join(dest,'assets'),{recursive:true,filter:(file)=>{
    const name=path.basename(file);
    return !/^demo-(?:gif|sticker)\./.test(name) && (name!=='cover.jpg' || report.cover);
  }});
  const used = new Set(report.moments.map((event)=>event.media).filter(Boolean));
  if (used.size) {
    await mkdir(path.join(dest,'media'));
    await Promise.all(media.filter((file)=>used.has(file.to)).map(({from,to})=>copyFile(from,path.join(dest,to))));
  }
  await writeFile(path.join(dest,'report.json'),JSON.stringify(report));
  console.log(`Закрытая сборка: ${dest}\nЗапуск: node tools/server.mjs "${dest}" с REVIEW_USER и REVIEW_PASSWORD.`);
}
main().catch((error)=>{ console.error(error.message); process.exitCode=1; });
