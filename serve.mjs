// Локальный сервер: node serve.mjs
//   http://localhost:8137/              — стартовая страница с выбором игры
//   http://localhost:8137/game/         — версия в разработке
//   http://localhost:8137/newyear/      — новогодняя миссия
//   http://localhost:8137/v1-original/  — первая версия, для сравнения
// С флагом --shots принимает кадры от страницы: POST /__shot?name=имя → папка .shots
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url));
const shots = process.argv.includes('--shots');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg' };
http.createServer((q, s) => {
  const u = new URL(q.url, 'http://localhost');
  if (shots && q.method === 'POST' && u.pathname === '/__shot') {
    const name = (u.searchParams.get('name') || 'shot').replace(/[^\w-]/g, '_'), parts = []; let n = 0;
    q.on('data', (d) => { n += d.length; if (n > 2e7) q.destroy(); else parts.push(d); });
    q.on('end', () => { fs.mkdirSync(path.join(root, '.shots'), { recursive: true }); fs.writeFileSync(path.join(root, '.shots', `${name}.jpg`), Buffer.from(Buffer.concat(parts).toString().split(',')[1] || '', 'base64')); s.writeHead(200).end('ok'); });
    return;
  }
  let f = path.join(root, path.normalize(decodeURIComponent(u.pathname)));
  if (f !== root && !f.startsWith(root + path.sep)) { s.writeHead(403).end(); return; }
  if (u.pathname.endsWith('/')) f = path.join(f, 'index.html');
  fs.readFile(f, (e, d) => { if (e) { s.writeHead(404).end('нет файла'); return; } s.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(d); });
}).listen(8137, '127.0.0.1', () => console.log('http://localhost:8137/'));
