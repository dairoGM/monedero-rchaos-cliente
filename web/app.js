import { CONFIG } from './config.js';
import { consultar } from './api.js';
import { crearVista } from './lector.js';
import { dinero, escribirCodigo, espera, fechaLarga, hora, linea, teclaPin } from './nucleo.js';
import { prepararSonidos, sonar } from './sonidos.js';

const SIN_USO = CONFIG.sinUso ?? 120_000;
const raiz = document.getElementById('app');

// ------------------------------------------------------------ piezas --
/** Crea un elemento. El texto entra siempre como texto, nunca como HTML. */
function e(etiqueta, props = {}, ...hijos) {
  const n = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'class') n.className = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...hijos.flat().filter((h) => h != null && h !== false));
  return n;
}
const TRAZOS = {
  volver: 'M15 5l-7 7 7 7',
  luz: 'M9 3h6l-1 7h4l-8 11 2-8H7z',
  teclado: 'M4.5 6h15a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM6 10h.1M10 10h.1M14 10h.1M18 10h.1M8 14h8',
  borrar: 'M9 6h11v12H9l-6-6zM12.5 9.5l5 5M17.5 9.5l-5 5',
  instalar: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  compartir: 'M12 15V3M8 7l4-4 4 4M8 11H6v10h12V11h-2',
};
function icono(nombre, lado = 23) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: lado, height: lado, 'aria-hidden': 'true', class: 'icono' })) s.setAttribute(k, v);
  p.setAttribute('d', TRAZOS[nombre]); s.append(p);
  return s;
}
const logo = (clase = '', alt = '') => e('img', { class: `logo ${clase}`, src: 'img/logo.webp', width: 305, height: 270, alt });
const oro = (texto, onclick) => e('button', { type: 'button', class: 'oro', onclick }, texto);
const suave = (texto, onclick, ic, clase = '') => e('button', { type: 'button', class: `suave ${clase}`, onclick }, ic && icono(ic, 19), e('span', {}, texto));
const barra = (onclick, derecha) => e('div', { class: 'barra' }, e('button', { type: 'button', class: 'cuadro izq', 'aria-label': 'Volver', onclick }, icono('volver')), derecha);

// ---------------------------------------------------------- navegación --
// El código, el PIN y el saldo viven solo en memoria y se sueltan al volver a la portada.
let limpiar = null, codigo = null, fuera = false;

function mostrar(clase, nodos, alSalir) {
  limpiar?.(); limpiar = alSalir ?? null;
  raiz.className = clase; raiz.replaceChildren(...nodos); window.scrollTo(0, 0);
  const t = raiz.querySelector('h1'); if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }); }
}
/** Al salir de la portada se añade un paso: el botón Atrás del teléfono vuelve a ella. */
function entrar() { if (!fuera) { fuera = true; history.pushState({ dentro: true }, ''); } }
function inicio() { if (fuera) history.back(); else portada(); }
addEventListener('popstate', () => { fuera = false; portada(); });

let ultimo = Date.now();
for (const t of ['pointerdown', 'keydown', 'scroll']) addEventListener(t, () => { ultimo = Date.now(); }, { passive: true, capture: true });
const vigilar = () => { if (fuera && Date.now() - ultimo >= SIN_USO) inicio(); };
setInterval(vigilar, 1000);
// Con el teléfono dormido los temporizadores se paran: se comprueba al volver.
document.addEventListener('visibilitychange', () => { if (!document.hidden) vigilar(); });

// ------------------------------------------------------------- portada --
let instalador = null;
const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const esIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function portada() {
  codigo = null;
  const pie = e('div', { class: 'pie' }, oro('Ver mi saldo', () => { prepararSonidos(); entrar(); escanear(); }), e('div', { id: 'instalar' }), e('p', { class: 'version' }, `Versión ${CONFIG.version}`));
  mostrar('portada', [
    e('div', { class: 'centro' },
      logo('sube', ''),
      e('h1', { class: 'marca' }, 'RCHAO’S'),
      e('p', { class: 'lema' }, 'Mi monedero'),
      e('p', { class: 'nota' }, 'Consulta tu saldo con tu tarjeta y tu PIN')),
    CONFIG.demo && e('p', { class: 'demo' }, 'Versión de prueba con datos de ejemplo. PIN: 4827'),
    pie].filter(Boolean));
  ofrecer();
}
/** Pone o quita el botón de instalar sin redibujar la portada: el aviso de Android llega cuando ya se ve. */
function ofrecer() {
  const boton = instalada() ? null : instalador ? suave('Instalar en este teléfono', instalar, 'instalar') : esIphone() ? suave('Instalar en este iPhone', pasosIphone, 'instalar') : null;
  document.getElementById('instalar')?.replaceChildren(...[boton].filter(Boolean));
}
async function instalar() {
  const i = instalador; instalador = null;
  await i.prompt(); await i.userChoice.catch(() => {});
  ofrecer();
}
function pasosIphone() {
  const d = e('dialog', { class: 'hoja', 'aria-labelledby': 'pasos' },
    e('h2', { id: 'pasos' }, 'Instalar en tu iPhone'),
    e('ol', {},
      e('li', {}, 'Abre esta página en Safari.'),
      e('li', {}, 'Toca ', icono('compartir', 20), ' Compartir. Si no lo ves, está en el menú de los tres puntos.'),
      e('li', {}, 'Baja y elige «Añadir a pantalla de inicio».')),
    oro('Entendido', () => d.close()));
  d.addEventListener('close', () => d.remove());
  document.body.append(d); d.showModal();
}
addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); instalador = ev; ofrecer(); });
addEventListener('appinstalled', () => { instalador = null; ofrecer(); });

// -------------------------------------------------------------- lector --
function escanear() {
  const { vista, nuevo } = crearVista(); vista.setAttribute('aria-hidden', 'true');
  const luz = e('button', { type: 'button', class: 'cuadro der', 'aria-label': 'Linterna', 'aria-pressed': 'false', hidden: true, onclick: () => {
    const on = luz.getAttribute('aria-pressed') !== 'true';
    lector.luz(on).then(() => luz.setAttribute('aria-pressed', String(on))).catch(() => { luz.hidden = true; });
  } }, icono('luz'));
  const titulo = e('h1', {}, 'Acerca el código de tu tarjeta'), nota = e('p', { class: 'nota', role: 'status' });
  const abajo = e('div', { class: 'pie' });
  let lector = nuevo(vista), reloj;

  const seguir = (c) => { sonar('tarjeta_asignada'); codigo = c; pedirPin(); };
  const abrir = () => {
    titulo.textContent = 'Acerca el código de tu tarjeta'; nota.textContent = ''; raiz.classList.remove('sinCamara');
    lector.cerrar();
    const este = lector = nuevo(vista);
    este.abrir({ alLeer: seguir, alAjeno: () => {
      sonar('codigo_ajeno');
      nota.textContent = 'Ese código no es de una tarjeta de RCHAO’S'; clearTimeout(reloj); reloj = setTimeout(() => { nota.textContent = ''; }, 3500);
    } }).then(() => { luz.hidden = !este.tieneLuz; }).catch((x) => {
      if (este !== lector || !vista.isConnected) return;
      const negado = x?.name === 'NotAllowedError';
      raiz.classList.add('sinCamara');
      titulo.textContent = negado ? 'La cámara está desactivada' : 'No se pudo abrir la cámara';
      nota.textContent = negado ? 'Permite usarla en los ajustes del teléfono o del navegador, o escribe el código.' : 'Escribe el código de tu tarjeta para continuar.';
    });
  };
  const botonEscribir = () => abajo.replaceChildren(suave('Escribir el código', escribir, 'teclado'));
  const escribir = () => {
    const campo = e('input', { id: 'codigo', type: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', enterkeyhint: 'go', maxlength: 18, placeholder: 'RC-000000-XXXX', 'aria-describedby': 'ayuda' });
    const ayuda = e('p', { id: 'ayuda', class: 'ayuda', role: 'status' }, 'Está en la franja dorada del reverso.');
    const enviar = (ev) => {
      ev.preventDefault();
      const c = escribirCodigo(campo.value);
      if (c) seguir(c); else { ayuda.textContent = 'Revisa el código. Es como RC-000148-7K2M.'; ayuda.classList.add('mal'); campo.focus(); }
    };
    abajo.replaceChildren(e('form', { class: 'panel', onsubmit: enviar },
      e('label', { for: 'codigo' }, 'Código de la tarjeta'), campo, ayuda,
      e('div', { class: 'dos' }, e('button', { type: 'button', class: 'linea', onclick: botonEscribir }, 'Cancelar'), e('button', { type: 'submit', class: 'oro' }, 'Continuar'))));
    campo.focus();
  };
  botonEscribir();

  // La cámara se apaga si la app deja de verse.
  const alVer = () => { if (document.hidden) { lector.cerrar(); luz.hidden = true; luz.setAttribute('aria-pressed', 'false'); } else abrir(); };
  document.addEventListener('visibilitychange', alVer);
  mostrar('lector', [vista, e('div', { class: 'velo' }), barra(inicio, luz), e('div', { class: 'aviso' }, titulo, nota),
    e('div', { class: 'marco', 'aria-hidden': 'true' }, e('i'), e('i'), e('i'), e('i'), e('b')), abajo],
  () => { document.removeEventListener('visibilitychange', alVer); clearTimeout(reloj); lector.cerrar(); });
  abrir();
}

// ----------------------------------------------------------------- PIN --
function pedirPin() {
  let pin = '', ocupado = false;
  const corte = new AbortController();
  const titulo = e('h1', {}, 'Escribe tu PIN'), nota = e('p', { class: 'nota', role: 'status' }, 'El mismo que usas en la tienda');
  const puntos = e('div', { class: 'puntos', role: 'img' }, e('i'), e('i'), e('i'), e('i'));
  const pintar = () => { [...puntos.children].forEach((p, i) => p.classList.toggle('lleno', i < pin.length)); puntos.setAttribute('aria-label', `${pin.length} de 4 números`); };
  const estado = (t, n, clase = '') => { titulo.textContent = t; nota.textContent = n; raiz.className = `pin ${clase}`; };

  const tecla = async (k) => {
    if (ocupado) return;
    if (raiz.classList.contains('mal')) estado('Escribe tu PIN', 'El mismo que usas en la tienda');
    const antes = pin; pin = teclaPin(pin, k); pintar();
    if (pin.length !== 4 || pin === antes || k === '<') return;
    ocupado = true; estado('Escribe tu PIN', 'Un momento…', 'espera');
    const r = await consultar(codigo, pin, corte.signal);
    if (corte.signal.aborted) return;
    ocupado = false;
    if (r.status === 'ok') saldo(r.view);
    else if (r.status === 'wrong') { estado('PIN incorrecto', r.left === 1 ? 'Te queda 1 intento' : `Te quedan ${r.left} intentos`, 'mal'); navigator.vibrate?.(80); }
    else { if (r.status === 'inactive') sonar('codigo_ajeno'); parada(r); }
  };
  const teclas = [...'123456789', '', '0', '<'].map((k) => k === '' ? e('span') :
    e('button', { type: 'button', 'aria-label': k === '<' ? 'Borrar' : null, onclick: () => tecla(k) }, k === '<' ? icono('borrar', 25) : k));
  const fisico = (ev) => { if (ev.ctrlKey || ev.metaKey || ev.altKey) return; if (/^\d$/.test(ev.key)) tecla(ev.key); else if (ev.key === 'Backspace') tecla('<'); };
  addEventListener('keydown', fisico);
  mostrar('pin', [barra(escanear), e('div', { class: 'centro' }, logo('media'), titulo, nota, puntos, e('p', { class: 'codigo' }, `Tarjeta ${codigo}`)), e('div', { class: 'teclas' }, teclas)],
    () => { corte.abort(); removeEventListener('keydown', fisico); pin = ''; });
  pintar();
}

// --------------------------------------------------------------- saldo --
function saldo(v) {
  const [entero, decimales] = dinero(v.balance).split('.');
  const cifra = e('p', { class: `cifra${v.balance < 0 ? ' mal' : ''}` }, e('span', {}, entero, e('small', {}, `.${decimales} `), e('abbr', {}, 'CUP')));
  const lista = e('div', { class: 'movimientos' });
  const vacio = e('p', { class: 'nota vacio' });
  const pestanas = ['Todo', 'Asignaciones', 'Retiros'].map((t, i) => e('button', { type: 'button', onclick: () => filtrar(i) }, t));
  const todas = v.movements.map((m) => linea(m, v.now));
  const filtrar = (i) => {
    pestanas.forEach((p, j) => p.setAttribute('aria-pressed', String(i === j)));
    const ver = todas.filter((l) => i === 0 || l.entra === (i === 1));
    vacio.textContent = todas.length ? 'No hay movimientos para mostrar.' : 'Aún no tienes movimientos.'; vacio.hidden = ver.length > 0;
    const meses = new Map(); for (const l of ver) meses.set(l.mes, [...(meses.get(l.mes) ?? []), l]);
    lista.replaceChildren(...[...meses].map(([mes, lineas]) => e('section', {}, e('h3', {}, mes), e('ul', {}, lineas.map((l) => e('li', {},
      e('div', { class: 'dia' }, l.dia),
      e('div', { class: 'que' }, e('strong', {}, l.titulo), e('span', {}, l.detalle)),
      e('div', { class: 'cuanto' }, e('strong', { class: l.entra ? 'entra' : null }, l.importe), e('span', {}, `Saldo ${l.saldo}`))))))));
  };
  filtrar(0);
  // La cifra se encoge hasta caber: nunca se corta un saldo.
  const ajustar = () => { for (let s = 46; s >= 16; s -= 2) { cifra.style.fontSize = `${s / 16}rem`; if (cifra.firstChild.offsetWidth <= cifra.clientWidth) break; } };
  addEventListener('resize', ajustar);
  mostrar('saldo', [
    e('div', { class: 'barra' }, e('p', { class: 'titulo' }, 'Mi monedero ', e('span', {}, 'RCHAO’S')), suave('Salir', inicio, null, 'claro')),
    e('section', { class: 'cuenta sube' },
      e('div', { class: 'fila' }, e('p', { class: 'nota chica' }, 'Saldo disponible'), logo('mini', 'RCHAO’S')),
      cifra,
      e('div', { class: 'titular' }, e('h1', {}, v.name), e('p', { class: 'nota chica' }, `Cliente desde el ${fechaLarga(v.since)}`))),
    e('section', { class: 'historial' },
      e('div', { class: 'fila' }, e('h2', {}, 'Movimientos'), e('span', { class: 'nota chica' }, `Al día a las ${hora(v.now)}`)),
      e('div', { class: 'pestanas' }, pestanas), lista, vacio)],
  () => removeEventListener('resize', ajustar));
  ajustar(); document.fonts?.ready.then(ajustar);
}

// -------------------------------------------------------------- avisos --
function parada({ status, minutes }) {
  const final = ['Entendido', inicio];
  const [titulo, texto, [boton, accion]] = {
    inactive: ['Esta tarjeta no está activa', 'Puede que no tenga cliente o que la hayan cambiado por otra. Pregunta en la tienda.', ['Leer otra tarjeta', escanear]],
    no_pin: ['Tu tarjeta no tiene PIN', 'Pide en la tienda que te pongan uno para consultar tu saldo.', final],
    locked: ['Consulta en pausa', `Hubo varios intentos con un PIN incorrecto. Vuelve a probar en ${espera(minutes)}. En la tienda tu tarjeta sigue funcionando.`, final],
    offline: ['Sin conexión', 'Tu saldo se consulta por internet. Revisa la conexión y vuelve a intentarlo.', ['Intentar de nuevo', pedirPin]],
  }[status] ?? ['No se pudo consultar', 'Inténtalo más tarde o pregunta en la tienda.', final];
  mostrar('parada', [barra(inicio), e('div', { class: 'centro' }, logo('apagada'), e('h1', {}, titulo), e('p', { class: 'nota' }, texto)),
    e('div', { class: 'pie' }, oro(boton, accion), accion !== inicio && suave('Volver al inicio', inicio, null, 'claro'))]);
}

// ------------------------------------------------------------ arranque --
if (history.state?.dentro) history.replaceState(null, '');
portada();
if ('serviceWorker' in navigator && !CONFIG.sinSw) {
  const habia = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => {
    // Busca una versión nueva cada vez que se vuelve a la app.
    document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); });
  }).catch(() => {});
  // Con una versión nueva se recarga, pero nunca en mitad de una consulta.
  let nueva = false;
  const recargar = () => { if (nueva && !fuera) location.reload(); };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (habia) { nueva = true; recargar(); } });
  addEventListener('popstate', recargar);
}
