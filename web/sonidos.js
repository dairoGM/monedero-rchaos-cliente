// Los sonidos de la app de la tienda. En el APK los toca la app; en la web, el navegador.
const NOMBRES = ['tarjeta_asignada', 'codigo_ajeno'], listos = {};
let audio = null;

/** Hay que llamarla al tocar un botón: hasta entonces el navegador no deja sonar nada. */
export function prepararSonidos() {
  if (window.Telefono?.sonar || !window.AudioContext) return;
  if (!audio) {
    audio = new AudioContext();
    for (const n of NOMBRES) fetch(`sonidos/${n}.wav`).then((r) => r.arrayBuffer()).then((b) => audio.decodeAudioData(b)).then((s) => { listos[n] = s; }).catch(() => {});
  }
  audio.resume().catch(() => {});
}

export function sonar(nombre) {
  if (window.Telefono?.sonar) { window.Telefono.sonar(nombre); return; }
  if (!listos[nombre]) return;
  const s = audio.createBufferSource(); s.buffer = listos[nombre]; s.connect(audio.destination); s.start();
}
