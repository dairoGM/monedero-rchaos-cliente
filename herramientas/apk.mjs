// Crea MiMonederoRChaos-<versión>.apk para Android: la misma web, dentro de una app. Con --real usa el servidor de config.json.
import { copyFileSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { construir, leerConfig } from './construir.mjs';

const real = process.argv.includes('--real'), base = fileURLToPath(new URL('..', import.meta.url)), android = join(base, 'android');
// Los archivos ya van en el APK: no hace falta guardarlos para abrir sin conexión.
await construir({ ...leerConfig(real), sinSw: true }, 'dist-apk');
const win = process.platform === 'win32';
const r = spawnSync(win ? '.\\gradlew.bat' : './gradlew', ['assembleRelease', '--no-daemon', '--console=plain', '-q'], { cwd: android, stdio: 'inherit', shell: win });
if (r.status !== 0) process.exit(r.status ?? 1);
const { version } = JSON.parse(readFileSync(join(base, 'package.json'), 'utf8')), apk = join(base, `MiMonederoRChaos-${version}${real ? '' : '-prueba'}.apk`);
copyFileSync(join(android, 'app/build/outputs/apk/release/app-release.apk'), apk);
console.log(`Listo: ${apk} (${real ? 'servidor real' : 'datos de ejemplo'})`);
