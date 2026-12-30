// Dibuja los iconos a partir del logo, con Chrome. Solo hace falta si cambia el logo.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { abrirChrome } from './chrome.mjs';

const img = new URL('../web/img/', import.meta.url), logo = `data:image/webp;base64,${readFileSync(new URL('logo.webp', img)).toString('base64')}`;
const n = await abrirChrome();
// [nombre, lado, ancho del logo, esquinas]. El de recorte deja margen: Android le da su forma.
for (const [nombre, lado, ancho, radio] of [['icono-192', 192, .74, .22], ['icono-512', 512, .74, .22], ['icono-recorte', 512, .56, 0], ['icono-apple', 180, .72, 0]]) {
  const p = await n.newPage(); await p.setViewport({ width: lado, height: lado });
  await p.setContent(`<body style="margin:0"><div style="width:${lado}px;height:${lado}px;border-radius:${radio * lado}px;background:linear-gradient(135deg,#2B2E33,#0D0E10 85%);display:grid;place-items:center"><img src="${logo}" style="width:${ancho * lado}px"></div>`);
  await p.evaluate(() => document.images[0].decode());
  await p.screenshot({ path: fileURLToPath(new URL(`${nombre}.png`, img)), omitBackground: true }); await p.close();
}
await n.close();
