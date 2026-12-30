import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import { construir } from '../herramientas/construir.mjs';
import { servir } from '../herramientas/servir.mjs';
import { abrirChrome } from '../herramientas/chrome.mjs';

export const CAPTURAS = fileURLToPath(new URL('../capturas/', import.meta.url)); mkdirSync(CAPTURAS, { recursive: true });

/** Vídeo para la cámara falsa de Chrome, con el QR al tamaño que tiene en una tarjeta encuadrada. */
export function videoConQr(texto) {
  const W = 1280, H = 720, q = QRCode.create(texto, { errorCorrectionLevel: 'M' }).modules, k = 6, borde = 4, lado = (q.size + 2 * borde) * k;
  const y = Buffer.alloc(W * H, 60), x0 = 720, y0 = 340;
  for (let j = 0; j < lado; j++) for (let i = 0; i < lado; i++) {
    const a = Math.floor(i / k) - borde, b = Math.floor(j / k) - borde;
    y[(y0 + j) * W + x0 + i] = a >= 0 && b >= 0 && a < q.size && b < q.size && q.get(b, a) ? 20 : 230;
  }
  const f = join(mkdtempSync(join(tmpdir(), 'monedero-')), 'camara.y4m');
  writeFileSync(f, Buffer.concat([Buffer.from(`YUV4MPEG2 W${W} H${H} F10:1 Ip A1:1 C420jpeg\nFRAME\n`), y, Buffer.alloc(W * H / 2, 128)]));
  return f;
}

/** Construye, sirve y abre la app. [config] añade opciones; [rpc] es un servidor de prueba. */
export async function preparar(t, nombre, { config = {}, rpc = '', puerto = 0, qr = 'RC-000104-J6PC' } = {}) {
  const servidor = await servir(fileURLToPath(new URL(`../dist-prueba-${nombre}`, import.meta.url)), puerto, rpc), url = `http://127.0.0.1:${servidor.address().port}`;
  await construir(rpc ? { demo: false, url, key: 'x', ...config } : { demo: true, ...config }, `dist-prueba-${nombre}`);
  const chrome = await abrirChrome(['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${videoConQr(qr)}`]);
  t.after(async () => { await chrome.close(); servidor.closeAllConnections(); servidor.close(); });
  return { url, chrome, servidor };
}

/** Página con lo que hace una persona. [errores] junta los avisos de la consola. */
export async function abrir(contexto, url, { ancho = 390, alto = 844, antes } = {}) {
  const p = await contexto.newPage(), errores = [];
  await p.setViewport({ width: ancho, height: alto, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  p.on('pageerror', (x) => errores.push(String(x))); p.on('console', (m) => m.type() === 'error' && errores.push(m.text()));
  if (antes) await p.evaluateOnNewDocument(antes);
  await p.goto(url, { waitUntil: 'load' });
  const ver = (x) => p.waitForFunction((s) => document.body.innerText.replaceAll('\u00A0', ' ').includes(s), { timeout: 8000 }, x).catch(async () => { throw new Error(`No aparece «${x}». Se ve: ${await p.evaluate(() => document.body.innerText)}`); });
  const tocar = (x) => p.evaluate((s) => { const b = [...document.querySelectorAll('button')].find((n) => (n.getAttribute('aria-label') ?? n.innerText.trim()) === s); if (!b) throw new Error(`Falta el botón ${s}`); b.click(); }, x);
  const pin = async (s) => { for (const c of s) await tocar(c); };
  const foto = async (n) => { await p.evaluate(() => Promise.all([document.fonts.ready, ...document.getAnimations().filter((a) => a.effect.getTiming().iterations === 1).map((a) => a.finished)])); await p.screenshot({ path: join(CAPTURAS, `${n}.png`) }); };
  /** Nada se sale de la pantalla a lo ancho. */
  const cabe = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const texto = () => p.evaluate(() => document.body.innerText);
  return { p, errores, ver, tocar, pin, foto, cabe, texto };
}
