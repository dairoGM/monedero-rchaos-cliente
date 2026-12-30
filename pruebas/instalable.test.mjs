import test from 'node:test';
import assert from 'node:assert/strict';
import { abrir, preparar } from './ayuda.mjs';

test('se puede instalar y abre sin conexión', async (t) => {
  const { url, chrome, servidor } = await preparar(t, 'instalable');
  const a = await abrir(chrome, url), cdp = await a.p.createCDPSession();
  await a.p.evaluate(() => navigator.serviceWorker.ready);
  const { errors, data } = await cdp.send('Page.getAppManifest'); assert.deepEqual(errors, []); assert.equal(JSON.parse(data).display, 'standalone');
  assert.deepEqual((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors.filter((x) => x.errorId !== 'in-incognito'), []);
  // Cuando Android ofrece instalarla, la portada muestra el botón.
  await a.p.evaluate(() => { const x = new Event('beforeinstallprompt', { cancelable: true }); x.prompt = async () => { window.pedido = true; }; x.userChoice = Promise.resolve({}); dispatchEvent(x); });
  await a.tocar('Instalar en este teléfono'); assert.equal(await a.p.evaluate(() => window.pedido), true);
  // Con el servidor apagado sigue abriendo, incluido el lector de QR.
  servidor.closeAllConnections(); await new Promise((r) => servidor.close(r));
  await a.p.reload({ waitUntil: 'load' }); await a.ver('Ver mi saldo'); await a.tocar('Ver mi saldo'); await a.ver('RC-000104-J6PC');
});
