import { CONFIG } from './config.js';

const DIA = 86_400_000;

/**
 * Consulta el saldo. Devuelve siempre { status }: ok (con view), wrong (con left), locked (con
 * minutes), inactive, no_pin, offline o failed. Nada de esto se guarda en el teléfono.
 */
export async function consultar(codigo, pin, senal) {
  if (CONFIG.demo) return ejemplo(codigo, pin);
  const corte = new AbortController(), reloj = setTimeout(() => corte.abort(), 25_000);
  senal?.addEventListener('abort', () => corte.abort());
  try {
    const r = await fetch(`${CONFIG.url.replace(/\/$/, '')}/rest/v1/rpc/app_client_view`, {
      method: 'POST', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: corte.signal,
      headers: { apikey: CONFIG.key, 'content-type': 'application/json' },
      body: JSON.stringify({ p_code: codigo, p_pin: pin }),
    });
    if (r.status >= 500 || r.status === 429) return { status: 'offline' };
    if (!r.ok) return { status: 'failed' };
    // Una respuesta que no es la nuestra suele ser el portal de una wifi: es como no tener conexión.
    const d = await r.json().catch(() => null);
    return d && typeof d.status === 'string' ? d : { status: 'offline' };
  } catch {
    return { status: 'offline' };
  } finally {
    clearTimeout(reloj);
  }
}

// ------------------------------------------------ datos de ejemplo --
let fallos = 0;
async function ejemplo(codigo, pin) {
  await new Promise((r) => setTimeout(r, 500));
  if (codigo.startsWith('RC-000000')) return { status: 'inactive' };
  if (pin !== '4827') return ++fallos % 5 ? { status: 'wrong', left: 5 - (fallos % 5) } : { status: 'locked', minutes: 15 };
  fallos = 0;
  const ahora = Date.now(), m = (id, type, cents, dias, balance, x = {}) => ({ id, type, cents, balance, at: ahora - dias * DIA, usd_cents: null, rate_cents: null, fee_bp: null, ...x });
  return { status: 'ok', view: { name: 'Yaneisy Morales Peña', since: ahora - 13 * DIA, now: ahora, balance: 450000, movements: [
    m('5', 'out', 85000, 0.005, 450000), m('4', 'out', 115000, 1, 535000), m('3', 'in', 500000, 4, 650000, { usd_cents: 500, rate_cents: 100000 }),
    m('2', 'out', 50000, 8, 150000), m('1', 'in', 200000, 13, 200000, { usd_cents: 250, rate_cents: 80000, fee_bp: 0 })] } };
}
