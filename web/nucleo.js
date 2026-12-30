// Reglas sin pantalla ni red: se prueban solas en pruebas/nucleo.test.mjs.

const CODIGO = /^RC-\d{6}-[A-Z0-9]{4}$/;

/** Código leído del QR, o null si no es una tarjeta de RCHAO'S. */
export function leerCodigo(texto) {
  const t = String(texto ?? '').trim().toUpperCase();
  return CODIGO.test(t) ? t : null;
}

/** Acepta el código escrito a mano sin guiones o con espacios. */
export function escribirCodigo(texto) {
  const s = String(texto ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return s.length === 12 ? leerCodigo(`${s.slice(0, 2)}-${s.slice(2, 8)}-${s.slice(8)}`) : null;
}

/** Centavos a texto: −1,234.50. */
export function dinero(centavos) {
  const n = Math.abs(centavos), entero = String(Math.trunc(n / 100)).replace(/\B(?=(\d{3})+$)/g, ',');
  return (centavos < 0 ? '−' : '') + entero + '.' + String(n % 100).padStart(2, '0');
}

/** Tasa o porcentaje sin decimales de más: 950, 950.5, 5. */
export const corto = (centesimas) => dinero(centesimas).replace(/\.00$|0$/, '');

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/**
 * Fecha con la hora del teléfono en sus campos UTC. El navegador interno de Android trae su propia
 * tabla de zonas horarias y puede ir una hora mal: en la app, el desfase lo da el teléfono.
 */
function local(ms) {
  const minutos = globalThis.Telefono?.desfase(ms) ?? -new Date(ms).getTimezoneOffset();
  return new Date(ms + minutos * 60_000);
}

export function hora(ms) {
  const d = local(ms), h = d.getUTCHours();
  return `${h % 12 || 12}:${String(d.getUTCMinutes()).padStart(2, '0')}\u00A0${h < 12 ? 'a' : 'p'}.\u00A0m.`;
}
export function fechaLarga(ms) {
  const d = local(ms);
  return `${d.getUTCDate()} de ${MESES[d.getUTCMonth()]} de ${d.getUTCFullYear()}`;
}
/** Día, y el mes que encabeza su grupo: lleva el año solo si no es el actual. */
export function diaYMes(ms, ahora) {
  const d = local(ms), anio = d.getUTCFullYear(), mes = MESES[d.getUTCMonth()];
  return { dia: String(d.getUTCDate()), mes: mes[0].toUpperCase() + mes.slice(1) + (anio === local(ahora).getUTCFullYear() ? '' : ` ${anio}`) };
}

export function espera(minutos) {
  if (minutos <= 1) return '1 minuto';
  if (minutos < 60) return `${minutos} minutos`;
  const h = Math.ceil(minutos / 60);
  return h === 1 ? '1 hora' : `${h} horas`;
}

/** Texto de cada movimiento para la lista. */
export function linea(m, ahora) {
  const entra = m.type === 'in', cambio = m.usd_cents != null && m.rate_cents != null;
  return {
    entra,
    titulo: !entra ? 'Retiro' : m.fee_bp != null ? 'Apertura' : 'Asignación',
    detalle: cambio ? `${dinero(m.usd_cents)} USD a ${corto(m.rate_cents)}${m.fee_bp ? `, −${corto(m.fee_bp)} %` : ''}` : hora(m.at),
    importe: (entra ? '+' : '−') + dinero(m.cents),
    saldo: dinero(m.balance),
    ...diaYMes(m.at, ahora),
  };
}

/** Aplica una tecla al PIN. Con uno completo, la primera cifra empieza otro. */
export function teclaPin(pin, tecla) {
  if (tecla === '<') return pin.slice(0, -1);
  if (!/^\d$/.test(tecla)) return pin;
  return pin.length >= 4 ? tecla : pin + tecla;
}
