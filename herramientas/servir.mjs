// Sirve dist/ en este equipo. En localhost la cámara funciona sin HTTPS; desde otro teléfono, no.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { extname, join, normalize } from 'node:path';

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.wav': 'audio/wav' };

/** [rpc]: dirección de un servidor de prueba al que pasar las consultas. */
export function servir(raiz, puerto = 0, rpc = '') {
  const s = http.createServer(async (q, r) => {
    const ruta = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (rpc && ruta.startsWith('/rest/')) {
      let t = ''; for await (const c of q) t += c;
      try { const x = await fetch(rpc + ruta, { method: 'POST', body: t }); r.writeHead(x.status, { 'content-type': 'application/json' }); return r.end(await x.text()); } catch { return r.destroy(); }
    }
    const f = normalize(join(raiz, ruta.endsWith('/') ? ruta + 'index.html' : ruta));
    try { if (!f.startsWith(normalize(raiz))) throw 0; const b = await readFile(f); r.writeHead(200, { 'content-type': TIPOS[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }); r.end(b); }
    catch { r.writeHead(404); r.end(); }
  });
  return new Promise((ok) => s.listen(puerto, '127.0.0.1', () => ok(s)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = await servir(fileURLToPath(new URL('../dist', import.meta.url)), Number(process.env.PORT ?? 8080));
  console.log(`Abre http://localhost:${s.address().port}`);
}
