# Mi monedero RCHAO'S

Aplicación para los clientes de RCHAO'S: leen su tarjeta, escriben su PIN y ven su saldo y sus movimientos. Solo consulta. Se instala en Android y en iPhone desde un enlace, sin tienda de aplicaciones.

Es independiente de la app con la que trabaja la tienda ([monedero-rchaos](https://github.com/dairoGM/monedero-rchaos)). Las dos usan la misma base de datos.

## Qué hace

- Lee el QR de la tarjeta con la cámara, con los sonidos de la app de la tienda, o acepta el código escrito a mano.
- Pide el PIN que el cliente ya usa en la tienda. Hasta acertarlo no muestra ningún dato, ni el nombre.
- Muestra el nombre, desde cuándo es cliente, el saldo y los últimos 1000 movimientos. No se puede cambiar nada.
- No guarda el código, el PIN ni el saldo en el teléfono. Vuelve a la portada al salir o tras 2 minutos sin uso.
- Abre sin conexión, pero consultar el saldo necesita internet.

## Probar en este equipo

Necesita Node 22 o superior.

```
npm install
npm start
```

Abre `http://localhost:8080`. Usa datos de ejemplo y no se conecta a ningún servidor; el PIN es 4827.

## Página publicada

Cada cambio que llega a `main` se publica solo en https://dairogm.github.io/monedero-rchaos-cliente/, **conectado a los datos reales**. Es la versión para iPhone; también sirve en Android. La dirección y la clave pública de Supabase están en `.github/workflows/pages.yml`. Las pruebas en el navegador no se ejecutan ahí: pasa `npm test` antes de subir.

Los teléfonos descargan la versión nueva al abrir la app o al volver a ella.

La base de datos necesita `supabase/014_consulta_del_cliente.sql`, del proyecto monedero-rchaos.

## Construir con datos reales en este equipo

1. Copia `config.example.json` como `config.json` y pon la dirección y la clave **pública** del proyecto de Supabase. La construcción rechaza la clave secreta.
2. Ejecuta `npm run build -- --real`. El resultado queda en `dist/` y sirve para cualquier alojamiento con HTTPS. Sin HTTPS no funcionan la cámara ni la instalación.

## APK para Android

```
npm run apk              # datos de ejemplo
npm run apk -- --real    # servidor de config.json
```

Crea `MiMonederoRChaos-<versión>.apk` en esta carpeta: la misma web, dentro de una app. La tarjeta la lee la propia app, con la misma cámara y el mismo lector (ML Kit) que la app de la tienda; en la web la lee el navegador. Necesita Java 17 o superior y el SDK de Android, con su ruta en `android/local.properties`. Cada versión nueva hay que enviarla e instalarla; antes sube la versión en `package.json`. No sirve para iPhone. La app de la tienda lleva este APK dentro para compartirlo: después de cambiar la versión hay que compilarla también.

La clave de firma está en `android/keystore/`, fuera de git. **Guarda una copia:** sin ella, una versión nueva no se instala encima de la anterior.

## Instalar desde el enlace

- **Android:** abre el enlace en Chrome y toca «Instalar en este teléfono».
- **iPhone:** abre el enlace en Safari, toca Compartir y elige «Añadir a pantalla de inicio».

## Seguridad

- La página solo lleva la clave pública. Las tablas están cerradas, y la consulta exige un código de tarjeta y su PIN (`app_client_view`).
- Tras 5 PIN incorrectos seguidos, la consulta de ese cliente se detiene 15 minutos. Cada 5 fallos más, el doble, hasta 24 horas. Los retiros en la tienda siguen funcionando, y ponerle un PIN nuevo la desbloquea.
- El servidor no envía las notas de los movimientos, quién los hizo, el teléfono ni el PIN.

## Pruebas

```
npm test
```

Recorren la app en Chrome con una cámara simulada; si no lo encuentra, pon su ruta en la variable `CHROME`. Las imágenes quedan en `capturas/`. La prueba contra el servidor necesita el proyecto `Monedero-RChaos` en la carpeta de al lado, con `npm install` hecho en `supabase/test`; si no está, se omite.

## Estructura

```
web/           la aplicación, sin dependencias salvo jsQR para leer el QR en iPhone
android/       la app que envuelve la web para crear el APK
herramientas/  construcción, APK, servidor local e iconos
pruebas/       reglas, pantallas, instalación y servidor
```
