import http from 'node:http';
import fs from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createHash, timingSafeEqual } from 'node:crypto';

const directory = await fs.realpath(process.argv[2] || fileURLToPath(new URL('../site', import.meta.url)));
const host = process.env.REVIEW_HOST || '127.0.0.1';
const port = Number(process.env.REVIEW_PORT || 4178);
const username = process.env.REVIEW_USER;
const password = process.env.REVIEW_PASSWORD;
const isLoopback = new Set(['127.0.0.1','::1','localhost']).has(host.toLowerCase());
const needsAuth = await fs.stat(path.join(directory,'.protected')).then(() => true,() => false);
const authenticated = Boolean(username && password && !username.includes(':'));
if ((needsAuth || !isLoopback || username || password) && !authenticated) {
  throw new Error('Для защищённой сборки и сетевого доступа задайте REVIEW_USER и REVIEW_PASSWORD.');
}
const hash = (value) => createHash('sha256').update(value).digest();
const allowed = authenticated ? hash('Basic '+Buffer.from(`${username}:${password}`,'utf8').toString('base64')) : null;
const mime = {
  '.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8',
  '.txt':'text/plain; charset=utf-8','.woff2':'font/woff2','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp',
  '.gif':'image/gif','.svg':'image/svg+xml','.mp4':'video/mp4','.webm':'video/webm','.mp3':'audio/mpeg','.ogg':'audio/ogg',
};

const server = http.createServer(async (req,res) => {
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  res.setHeader('Cache-Control',authenticated?'private, no-store':'no-cache');
  res.setHeader('Content-Security-Policy',"default-src 'self'; connect-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; worker-src 'self'; frame-ancestors 'self'; form-action 'none'; base-uri 'none'; object-src 'none'");
  if (allowed && !timingSafeEqual(allowed,hash(req.headers.authorization || ''))) {
    res.writeHead(401,{'WWW-Authenticate':'Basic realm="Chat Review", charset="UTF-8"','Content-Type':'text/plain; charset=utf-8'});
    return res.end('Войдите для просмотра закрытого выпуска.');
  }
  if (!['GET','HEAD'].includes(req.method)) { res.writeHead(405,{'Allow':'GET, HEAD'}); return res.end(); }
  try {
    const url=new URL(req.url,'http://local');
    const pathname=decodeURIComponent(url.pathname);
    if (pathname.split('/').some((part) => part.startsWith('.')) || pathname.includes('\\')) throw new Error();
    if (pathname === '/avatars/index.json') {
      const avatarsDir = path.join(directory, 'avatars');
      const dirStat = await fs.stat(avatarsDir).catch(() => null);
      if (dirStat?.isDirectory()) {
        const names = (await fs.readdir(avatarsDir))
          .filter((name) => !name.startsWith('.') && /\.(jpe?g|png|webp|avif|gif)$/i.test(name))
          .map((name) => name.normalize('NFC'))
          .sort((a, b) => a.localeCompare(b, 'ru'));
        let manifest = {};
        try {
          const parsed = JSON.parse(await fs.readFile(path.join(avatarsDir, 'index.json'), 'utf8'));
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) manifest = parsed;
        } catch { /* optional manifest */ }
        const body = Buffer.from(JSON.stringify({ ...manifest, files: names }), 'utf8');
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': body.length });
        return res.end(req.method === 'HEAD' ? undefined : body);
      }
    }
    const relative=pathname==='/' ? 'index.html' : pathname.slice(1);
    const file=await fs.realpath(path.join(directory,relative));
    const stat=await fs.stat(file);
    const type=mime[path.extname(file).toLowerCase()];
    if (!file.startsWith(directory+path.sep) || !stat.isFile() || !type) throw new Error();
    let start=0,end=stat.size-1,status=200;
    const acceptsRanges=/^(?:audio|video)\//.test(type);
    if (acceptsRanges) res.setHeader('Accept-Ranges','bytes');
    const requested=acceptsRanges&&req.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
    if (requested) {
      start=requested[1]?Number(requested[1]):Math.max(0,stat.size-Number(requested[2]));
      end=requested[2]&&requested[1]?Math.min(Number(requested[2]),end):end;
      if (start>end || start<0 || !Number.isSafeInteger(start) || !Number.isSafeInteger(end)) {
        res.writeHead(416,{'Content-Range':`bytes */${stat.size}`}); return res.end();
      }
      status=206;
      res.setHeader('Content-Range',`bytes ${start}-${end}/${stat.size}`);
    }
    res.writeHead(status,{'Content-Type':type,'Content-Length':Math.max(0,end-start+1)});
    if (req.method==='HEAD' || end<start) return res.end();
    const stream=createReadStream(file,{start,end});
    stream.on('error',() => res.destroy());
    res.on('close',() => stream.destroy());
    return stream.pipe(res);
  } catch {
    res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});
    return res.end('Файл не найден.');
  }
});
server.listen(port,host,() => {
  const name=host.includes(':')?`[${host}]`:host;
  console.log(`Отчёт: http://${name}:${server.address().port}/${authenticated?' (закрытый доступ)':''}`);
});
