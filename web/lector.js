import { leerCodigo } from './nucleo.js';

/** Decide qué hacer con lo leído. Si hay varios códigos a la vista, gana el de una tarjeta. */
function criba(lector, alLeer, alAjeno) {
  let ajeno = 0;
  return (textos) => {
    const codigo = textos.map(leerCodigo).find(Boolean);
    if (codigo) { lector.cerrar(); alLeer(codigo); } else if (textos.length && Date.now() - ajeno > 3500) { ajeno = Date.now(); alAjeno(); }
  };
}

/**
 * En el APK lee la app, con la cámara y el lector de la app de la tienda. La imagen está detrás de la
 * página: [vista] la tapa hasta que llega, y con la clase conCamara la página no pinta fondo.
 */
class LectorTelefono {
  static #turno = 0;
  #suyo = 0; #vista; #luz = false;
  constructor(vista) { this.#vista = vista; }

  /** Lanza el error de la cámara: NotAllowedError si no hay permiso. */
  abrir({ alLeer, alAjeno }) {
    const suyo = this.#suyo = ++LectorTelefono.#turno, leer = criba(this, alLeer, alAjeno);
    return new Promise((listo, falla) => {
      window.avisoCamara = ({ turno, tipo, dato }) => {
        if (turno !== this.#suyo) return;
        if (tipo === 'codigo') leer(dato);
        else if (tipo === 'error') { this.cerrar(); falla(new DOMException('Sin cámara', dato)); }
        else { this.#luz = dato; document.documentElement.classList.add('conCamara'); this.#vista.classList.add('viva'); listo(); }
      };
      window.Telefono.abrirCamara(suyo);
    });
  }

  get tieneLuz() { return this.#luz; }
  async luz(encendida) { window.Telefono.luz(encendida); }

  cerrar() {
    if (!this.#suyo) return;
    this.#suyo = 0; this.#luz = false;
    window.Telefono.cerrarCamara();
    document.documentElement.classList.remove('conCamara'); this.#vista.classList.remove('viva');
  }
}

/** Dónde se ve la cámara y quién lee. */
export function crearVista() {
  if (window.Telefono?.abrirCamara) return { vista: Object.assign(document.createElement('div'), { className: 'vista tapa' }), nuevo: (v) => new LectorTelefono(v) };
  const video = document.createElement('video');
  Object.assign(video, { className: 'vista', muted: true, playsInline: true, autoplay: true });
  // Hasta la primera imagen no se ve.
  video.addEventListener('playing', () => video.classList.add('viva')); video.addEventListener('emptied', () => video.classList.remove('viva'));
  return { vista: video, nuevo: (v) => new Lector(v) };
}

/**
 * En la web lee el navegador. Usa el lector del teléfono si lo tiene (Chrome en Android) y, si no,
 * jsQR (iPhone), que solo se descarga entonces.
 */
class Lector {
  #flujo = null; #video; #activo = false; #pista = null;
  constructor(video) { this.#video = video; }

  /** Lanza el error de la cámara: NotAllowedError si no hay permiso. */
  async abrir({ alLeer, alAjeno }) {
    this.#activo = true;
    if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('Sin cámara', 'NotFoundError');
    const flujo = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
    // Pudo cerrarse mientras se pedía el permiso.
    if (!this.#activo) { flujo.getTracks().forEach((t) => t.stop()); return; }
    this.#flujo = flujo; this.#pista = flujo.getVideoTracks()[0];
    this.#video.srcObject = flujo;
    await this.#video.play().catch(() => {});
    const leer = await crearLectura();
    const mirar = criba(this, alLeer, alAjeno);
    const paso = async () => {
      if (!this.#activo) return;
      if (this.#video.readyState >= 2) {
        const textos = await leer(this.#video).catch(() => []);
        if (!this.#activo) return;
        mirar(textos);
        if (!this.#activo) return;
      }
      setTimeout(paso, 120);
    };
    paso();
  }

  get tieneLuz() { return !!this.#pista?.getCapabilities?.().torch; }
  async luz(encendida) { await this.#pista?.applyConstraints({ advanced: [{ torch: encendida }] }); }

  cerrar() {
    this.#activo = false;
    this.#flujo?.getTracks().forEach((t) => t.stop());
    this.#flujo = null; this.#pista = null; this.#video.srcObject = null;
  }
}

async function crearLectura() {
  if ('BarcodeDetector' in window && (await window.BarcodeDetector.getSupportedFormats().catch(() => [])).includes('qr_code')) {
    const d = new window.BarcodeDetector({ formats: ['qr_code'] });
    return async (video) => (await d.detect(video)).map((x) => x.rawValue);
  }
  const { default: jsQR } = await import('./lib/jsqr.js');
  const lienzo = document.createElement('canvas'), g = lienzo.getContext('2d', { willReadFrequently: true });
  let vuelta = 0;
  return async (video) => {
    // Alterna la zona central ampliada, para la tarjeta algo lejos, con la imagen entera.
    const lado = Math.min(video.videoWidth, video.videoHeight), parte = vuelta++ % 3 === 2 ? 1 : 0.7;
    const w = lado * parte, k = Math.min(1, 720 / w), n = Math.round(w * k);
    lienzo.width = lienzo.height = n;
    g.drawImage(video, (video.videoWidth - w) / 2, (video.videoHeight - w) / 2, w, w, 0, 0, n, n);
    const r = jsQR(g.getImageData(0, 0, n, n).data, n, n, { inversionAttempts: 'dontInvert' });
    return r?.data ? [r.data] : [];
  };
}
