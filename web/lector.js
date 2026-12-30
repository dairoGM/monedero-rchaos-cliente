import { leerCodigo } from './nucleo.js';

/**
 * Lee el QR con la cámara. Usa el lector del teléfono si lo tiene (Chrome en Android) y, si no,
 * jsQR (iPhone), que solo se descarga entonces.
 */
export class Lector {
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
    let ajeno = 0;
    const paso = async () => {
      if (!this.#activo) return;
      if (this.#video.readyState >= 2) {
        const textos = await leer(this.#video).catch(() => []);
        if (!this.#activo) return;
        const codigo = textos.map(leerCodigo).find(Boolean);
        if (codigo) { this.cerrar(); alLeer(codigo); return; }
        if (textos.length && Date.now() - ajeno > 3500) { ajeno = Date.now(); alAjeno(); }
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
