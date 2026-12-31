// Crea dist/, lo que se publica. Sin opciones usa datos de ejemplo; con --real, el servidor de config.json.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join, relative, sep } from 'node:path';
import { build } from 'esbuild';

/** [config]: lo que recibe la app. Devuelve la carpeta creada. */
export async function construir(config, destino = 'dist') {
  const base = fileURLToPath(new URL('..', import.meta.url)), dist = join(base, destino);
  rmSync(dist, { recursive: true, force: true }); mkdirSync(dist, { recursive: true });
  cpSync(join(base, 'web'), dist, { recursive: true });
  await build({ entryPoints: [join(base, 'node_modules/jsqr/dist/jsQR.js')], outfile: join(dist, 'lib/jsqr.js'), bundle: true, format: 'esm', minify: true, logLevel: 'error' });
  const { version } = JSON.parse(readFileSync(join(base, 'package.json'), 'utf8'));
  writeFileSync(join(dist, 'config.js'), `export const CONFIG = ${JSON.stringify({ version, ...config })};\n`);
  const cambia = (f, pares) => { const r = join(dist, f); let t = readFileSync(r, 'utf8'); for (const [a, b] of pares) { if (!t.includes(a)) throw new Error(`${f}: falta ${a}`); t = t.replace(a, () => b); } writeFileSync(r, t); };
  // La página solo puede hablar con ese servidor.
  cambia('index.html', [['__ORIGEN__', config.demo ? '' : new URL(config.url).origin]]);
  const archivos = readdirSync(dist, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => relative(dist, join(f.parentPath, f.name)).split(sep).join('/')).filter((f) => f !== 'sw.js').sort();
  const huella = createHash('sha256'); for (const f of [...archivos, 'sw.js']) huella.update(f).update(readFileSync(join(dist, f)));
  cambia('sw.js', [['__VERSION__', huella.digest('hex').slice(0, 12)], ["'__ARCHIVOS__'", ['./', ...archivos.filter((f) => f !== 'index.html')].map((f) => JSON.stringify(f)).join(', ')]]);
  return dist;
}

export function leerConfig(real) {
  if (!real) return { demo: true };
  const ruta = fileURLToPath(new URL('../config.json', import.meta.url));
  if (!existsSync(ruta)) throw new Error('Falta config.json: copia config.example.json y rellénalo.');
  const { url, key } = JSON.parse(readFileSync(ruta, 'utf8'));
  if (!/^https:\/\//.test(url ?? '') || !key) throw new Error('config.json necesita url (https) y key.');
  // Solo vale la clave pública: la secreta abriría toda la base a cualquiera.
  let rol = ''; try { rol = JSON.parse(Buffer.from(key.split('.')[1], 'base64url')).role; } catch { /* clave con el formato nuevo */ }
  if (key.startsWith('sb_secret_') || rol === 'service_role') throw new Error('Esa es la clave secreta. Usa la pública (anon o publishable).');
  return { demo: false, url, key };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const real = process.argv.includes('--real');
  console.log(`Listo: ${await construir(leerConfig(real))} (${real ? 'servidor real' : 'datos de ejemplo'})`);
}
