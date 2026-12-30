// Contra el esquema real de la app original, en memoria. Se omite si ese proyecto no está al lado.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { randomUUID as id } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { abrir, preparar } from './ayuda.mjs';

const carpeta = fileURLToPath(new URL('../../Monedero-RChaos/supabase/', import.meta.url));
const falta = !existsSync(carpeta + '014_consulta_del_cliente.sql') || !existsSync(carpeta + 'test/node_modules');

test('consulta contra el servidor real', { skip: falta && 'no está el proyecto Monedero-RChaos' }, async (t) => {
  const bd = spawn(process.execPath, ['servidor.mjs'], { cwd: carpeta + 'test', env: { ...process.env, PORT: '54991' } }); t.after(() => bd.kill());
  await new Promise((ok, mal) => { bd.stdout.once('data', ok); bd.once('exit', () => mal(new Error('el servidor de prueba no arrancó'))); });
  const rpc = async (fn, d) => (await fetch(`http://127.0.0.1:54991/rest/v1/rpc/${fn}`, { method: 'POST', body: JSON.stringify(d) })).json();
  const { token } = await rpc('app_register_first', { p_name: 'Gerente', p_username: 'gerente', p_password: 'clave-gerente' });
  const c = id(), op = (type, data) => ({ id: id(), type, data }), at = Date.now() - 1e6;
  const mov = (type, cents, x) => op('movement', { id: id(), client_id: c, card_code: 'RC-000104-J6PC', type, cents, note: 'interna', at, ...x });
  const enviar = async (...ops) => { const r = await rpc('app_sync', { p_token: token, p_ops: ops, p_cursor: 0 }); assert.ok(r.results.every((x) => x.ok), JSON.stringify(r.results)); };
  await enviar(op('client_create', { id: c, first_name: '<b>Ana</b>', last_name: 'Ruiz', pin: '4827', at }), op('card_assign', { code: 'RC-000104-J6PC', client_id: c }),
    mov('in', 9000000000, { usd_cents: 9000000, rate_cents: 100000 }), mov('out', 50025, { at: at + 1000 }));

  const { url, chrome, servidor } = await preparar(t, 'servidor', { rpc: 'http://127.0.0.1:54991', puerto: 8391, config: { sinSw: true } });
  const a = await abrir(chrome, url, { ancho: 320, alto: 568 });
  await a.tocar('Ver mi saldo'); await a.ver('RC-000104-J6PC'); await a.pin('1234'); await a.ver('Te quedan 4 intentos'); await a.pin('4827');
  // El nombre se muestra como texto, y un saldo enorme cabe entero en la pantalla más estrecha.
  await a.ver('<b>Ana</b> Ruiz'); await a.ver('89,999,499'); await a.ver('−500.25'); assert.ok(await a.cabe());
  assert.ok(await a.p.evaluate(() => { const c = document.querySelector('.cifra'); return c.firstChild.offsetWidth <= c.clientWidth; })); await a.foto('saldo-enorme-320');
  // Ni con importes así se pisan los textos de un movimiento.
  assert.ok(await a.p.$$eval('.movimientos li', (x) => x.every((li) => { const [q, c] = ['.que', '.cuanto'].map((k) => li.querySelector(k)); const r = q.getBoundingClientRect(), z = c.getBoundingClientRect(); return q.scrollWidth <= q.clientWidth + 1 && (r.right <= z.left || r.bottom <= z.top + 1); })));
  assert.doesNotMatch(await a.texto(), /interna|Gerente/);
  await a.tocar('Salir'); await a.ver('Ver mi saldo'); await a.tocar('Ver mi saldo'); await a.ver('Escribe tu PIN');
  servidor.closeAllConnections(); servidor.close(); await a.pin('4827'); await a.ver('Sin conexión'); await a.foto('10-sin-conexion');
  await a.tocar('Intentar de nuevo'); await a.ver('Escribe tu PIN');
});
