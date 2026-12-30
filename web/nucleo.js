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
const CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];

export function hora(ms) {
  const d = new Date(ms), h = d.getHours();
  return `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}\u00A0${h < 12 ? 'a' : 'p'}.\u00A0m.`;
}
export function fechaLarga(ms) {
  const d = new Date(ms);
  return `${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`;
}
/** Día y mes; el año va aparte y solo si no es el actual. */
export function fechaCorta(ms, ahora) {
  const d = new Date(ms), anio = d.getFullYear();
  return { dia: `${d.getDate()} ${CORTOS[d.getMonth()]}`, anio: anio === new Date(ahora).getFullYear() ? '' : String(anio) };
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
    ...fechaCorta(m.at, ahora),
  };
}

/** Aplica una tecla al PIN. Con uno completo, la primera cifra empieza otro. */
export function teclaPin(pin, tecla) {
  if (tecla === '<') return pin.slice(0, -1);
  if (!/^\d$/.test(tecla)) return pin;
  return pin.length >= 4 ? tecla : pin + tecla;
}
