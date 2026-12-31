import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { abrir, preparar } from './ayuda.mjs';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

test('pantallas, con datos de ejemplo', async (t) => {
  const { url, chrome } = await preparar(t, 'pantallas', { config: { sinSw: true } });

  await t.test('del QR al saldo, y salir', async () => {
    const a = await abrir(chrome, url); await a.ver('Ver mi saldo'); await a.ver(`Versión ${version}`); await a.foto('1-portada');
    await a.tocar('Ver mi saldo'); await a.ver('Acerca el código'); await a.ver('RC-000104-J6PC'); await a.foto('3-pin');
    // La cámara queda apagada en cuanto lee.
    assert.equal(await a.p.evaluate(() => document.querySelector('video')), null);
    await a.pin('0000'); await a.ver('Te quedan 4 intentos'); await a.foto('5-pin-mal');
    assert.doesNotMatch(await a.texto(), /Yaneisy|4,500/);
    await a.pin('4827'); await a.ver('Yaneisy Morales Peña'); await a.ver('4,500'); await a.ver('5.00 USD a 1,000'); await a.foto('4-saldo'); assert.ok(await a.cabe());
    const filas = () => a.p.$$eval('.movimientos li', (x) => x.length);
    assert.equal(await filas(), 5); await a.tocar('Asignaciones'); assert.equal(await filas(), 2); await a.tocar('Retiros'); assert.equal(await filas(), 3);
    // Solo se puede filtrar y salir.
    assert.deepEqual(await a.p.$$eval('button, a, input', (x) => x.map((n) => n.innerText.trim())), ['Salir', 'Todo', 'Asignaciones', 'Retiros']);
    await a.tocar('Salir'); await a.ver('Ver mi saldo'); assert.doesNotMatch(await a.texto(), /Yaneisy|4,500/);
    // Nada queda guardado, y volver hacia delante no lo recupera.
    assert.deepEqual(await a.p.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie]), [0, 0, '']);
    await a.p.goForward().catch(() => {}); assert.doesNotMatch(await a.texto(), /Yaneisy|4,500/);
    assert.deepEqual(a.errores, []); await a.p.close();
  });

  await t.test('código a mano, teclado y botón Atrás', async () => {
    // Una cámara que no ve nada, para que no lea el QR antes de escribir.
    const a = await abrir(chrome, url, { antes: () => { navigator.mediaDevices.getUserMedia = async () => document.createElement('canvas').captureStream(); } });
    await a.tocar('Ver mi saldo'); await a.tocar('Escribir el código'); await a.p.type('#codigo', 'rc12'); await a.tocar('Continuar'); await a.ver('Revisa el código'); await a.foto('2-codigo-a-mano');
    await a.p.$eval('#codigo', (n) => { n.value = ''; }); await a.p.type('#codigo', 'rc0001487k2m'); await a.p.keyboard.press('Enter'); await a.ver('RC-000148-7K2M');
    await a.p.keyboard.type('48271'.slice(0, 4)); await a.ver('Yaneisy'); await a.p.goBack(); await a.ver('Ver mi saldo');
    assert.deepEqual(a.errores, []); await a.p.close();
  });

  await t.test('usa el lector del teléfono si lo tiene y avisa de un código ajeno', async () => {
    const a = await abrir(chrome, url, { antes: () => { let n = 0; window.BarcodeDetector = class { static async getSupportedFormats() { return ['qr_code']; } async detect() { return [{ rawValue: ++n < 8 ? 'https://otro.example' : 'RC-000777-ABCD' }]; } }; } });
    await a.tocar('Ver mi saldo'); await a.ver('no es de una tarjeta'); assert.ok(await a.p.$('video.viva')); await a.foto('2-lector'); await a.ver('RC-000777-ABCD'); await a.p.close();
  });

  await t.test('en el APK lee la app, con la cámara detrás de la página', async () => {
    const a = await abrir(chrome, url, { antes: () => {
      const avisa = window.avisa = (turno, tipo, dato) => setTimeout(() => window.avisoCamara({ turno, tipo, dato }), 60), pasos = window.pasos = [];
      window.Telefono = {
        desfase: () => -300, luz: (x) => pasos.push(`luz ${x}`), sonar: (n) => pasos.push(n), cerrarCamara: () => pasos.push('cierra'),
        abrirCamara: (n) => { pasos.push('abre'); window.turno = n; if (window.negar) avisa(n, 'error', 'NotAllowedError'); else avisa(n, 'lista', true); },
      };
    } });
    const pasos = () => a.p.evaluate(() => window.pasos.splice(0));
    await a.p.evaluate(() => { window.negar = true; }); await a.tocar('Ver mi saldo'); await a.ver('La cámara está desactivada'); assert.deepEqual(await pasos(), ['abre', 'cierra']);
    await a.tocar('Volver'); await a.ver('Ver mi saldo'); await a.p.evaluate(() => { window.negar = false; }); await a.tocar('Ver mi saldo'); await a.p.waitForSelector('.tapa.viva');
    // Nada de la página tapa la imagen.
    const fondos = await a.p.evaluate(() => [document.documentElement, document.body, document.getElementById('app')].map((n) => { const c = getComputedStyle(n); return c.backgroundColor + c.backgroundImage; }));
    assert.deepEqual(fondos, Array(3).fill('rgba(0, 0, 0, 0)none')); assert.equal(await a.p.$('video'), null); await a.foto('2-lector-apk');
    await a.tocar('Linterna'); assert.deepEqual(await pasos(), ['abre', 'luz true']);
    await a.p.evaluate(() => avisa(turno, 'codigo', ['https://otro.example'])); await a.ver('no es de una tarjeta'); assert.deepEqual(await pasos(), ['codigo_ajeno']);
    // Un aviso de un lector anterior no cuenta; entre varios códigos gana el de la tarjeta.
    await a.p.evaluate(() => { avisa(turno - 1, 'codigo', ['RC-000001-ABCD']); avisa(turno, 'codigo', ['otro', 'RC-000777-ABCD']); avisa(turno, 'codigo', ['RC-000888-ABCD']); });
    await a.ver('RC-000777-ABCD'); assert.deepEqual(await pasos(), ['cierra', 'tarjeta_asignada']); assert.equal(await a.p.$('.conCamara'), null);
    await a.pin('4827'); await a.ver('Yaneisy'); assert.deepEqual(await pasos(), []);
    assert.deepEqual(a.errores, []); await a.p.close();
  });

  await t.test('sin permiso de cámara se puede escribir el código', async () => {
    const a = await abrir(chrome, url, { antes: () => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('x', 'NotAllowedError'); }; } });
    await a.tocar('Ver mi saldo'); await a.ver('La cámara está desactivada'); await a.foto('6-sin-camara'); await a.tocar('Escribir el código'); await a.ver('franja dorada'); await a.p.close();
  });

  await t.test('avisos', async () => {
    const a = await abrir(chrome, url, { antes: () => {
      window.sonados = []; const tocar = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function () { sonados.push(this.buffer.duration.toFixed(2)); tocar.call(this); };
      navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('x', 'NotFoundError'); }; } });
    const con = async (c) => { await a.tocar('Ver mi saldo'); await a.tocar('Escribir el código'); await a.p.type('#codigo', c); await a.tocar('Continuar'); };
    await con('RC-000000-ABCD'); await a.pin('1111'); await a.ver('Esta tarjeta no está activa'); const s = await a.p.evaluate(() => sonados); assert.equal(s.length, 2); assert.notEqual(s[0], s[1]); await a.foto('7-no-activa'); await a.tocar('Volver al inicio'); await a.ver('Ver mi saldo');
    await con('RC-000001-ABCD'); for (const n of [4, 3, 2, 1]) { await a.pin('1111'); await a.ver(n === 1 ? 'Te queda 1 intento' : `Te quedan ${n}`); }
    await a.pin('1111'); await a.ver('Consulta en pausa'); await a.ver('15 minutos'); await a.foto('8-pausa'); await a.p.close();
  });

  await t.test('pantallas pequeñas y grandes', async () => {
    for (const [ancho, alto] of [[320, 568], [360, 640], [768, 1024]]) {
      const a = await abrir(chrome, url, { ancho, alto }); assert.ok(await a.cabe()); await a.foto(`portada-${ancho}`);
      await a.tocar('Ver mi saldo'); await a.ver('Escribe tu PIN'); assert.ok(await a.cabe()); await a.foto(`pin-${ancho}`);
      // El teclado entero queda a la vista, sin deslizar.
      assert.ok(await a.p.evaluate(() => document.querySelector('.teclas').getBoundingClientRect().bottom <= innerHeight), `${ancho}x${alto}`);
      await a.pin('4827'); await a.ver('Yaneisy'); assert.ok(await a.cabe()); await a.foto(`saldo-${ancho}`); await a.p.close();
    }
  });

  await t.test('en iPhone explica cómo instalarla', async () => {
    const a = await abrir(chrome, url, { antes: () => Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari' }) });
    await a.tocar('Instalar en este iPhone'); await a.ver('Añadir a pantalla de inicio'); await a.foto('9-iphone'); await a.tocar('Entendido'); await a.p.waitForFunction(() => !document.querySelector('dialog'), { timeout: 3000 }); await a.p.close();
  });
});

test('se cierra sola sin uso', async (t) => {
  const { url, chrome } = await preparar(t, 'sinuso', { config: { sinSw: true, sinUso: 3000 } });
  const a = await abrir(chrome, url); await a.tocar('Ver mi saldo'); await a.ver('Escribe tu PIN'); await a.pin('4827'); await a.ver('Yaneisy'); await a.ver('Ver mi saldo'); assert.doesNotMatch(await a.texto(), /Yaneisy/);
});
