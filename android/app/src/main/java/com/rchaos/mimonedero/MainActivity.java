package com.rchaos.mimonedero;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Arrays;
import java.util.Map;
import java.util.TimeZone;

/** Muestra la aplicación web que va dentro del APK. No carga páginas de internet. */
public class MainActivity extends Activity {
    // Dominio que Google reserva para los archivos de una app. Con https la cámara está permitida.
    private static final String HOST = "appassets.androidplatform.net";
    private static final String INICIO = "https://" + HOST + "/";
    private static final String[] CAMARA = {PermissionRequest.RESOURCE_VIDEO_CAPTURE};
    private static final Map<String, String> TIPOS = Map.of(
            "html", "text/html", "js", "text/javascript", "css", "text/css", "webmanifest", "application/manifest+json",
            "png", "image/png", "svg", "image/svg+xml", "webp", "image/webp", "woff2", "font/woff2");

    private WebView web;
    private PermissionRequest pendiente;

    @Override
    @SuppressLint("SetJavaScriptEnabled")
    protected void onCreate(Bundle estado) {
        super.onCreate(estado);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.fondo));
        web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.setWebViewClient(new Cliente());
        web.setWebChromeClient(new Permisos());
        web.addJavascriptInterface(new Telefono(), "Telefono");
        setContentView(web);
        web.loadUrl(INICIO);
    }

    /** Lo que la web pregunta al teléfono. */
    private static class Telefono {
        /** Minutos de diferencia con UTC en ese momento, según la zona horaria del teléfono. */
        @JavascriptInterface
        public int desfase(double ms) {
            return TimeZone.getDefault().getOffset((long) ms) / 60_000;
        }
    }

    private class Cliente extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!HOST.equals(u.getHost())) return null;
            String ruta = u.getPath() == null || u.getPath().equals("/") ? "index.html" : u.getPath().substring(1);
            String tipo = TIPOS.get(ruta.substring(ruta.lastIndexOf('.') + 1));
            try {
                if (tipo != null) return new WebResourceResponse(tipo, tipo.startsWith("text/") ? "utf-8" : null, getAssets().open(ruta));
            } catch (IOException e) { /* no está: 404 */ }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Map.of(), new ByteArrayInputStream(new byte[0]));
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            return !HOST.equals(r.getUrl().getHost());
        }
    }

    private class Permisos extends WebChromeClient {
        /** Sin esto, Android dibuja un icono de vídeo mientras se abre la cámara. */
        @Override
        public Bitmap getDefaultVideoPoster() {
            return Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888);
        }

        @Override
        public void onPermissionRequest(PermissionRequest p) {
            boolean camara = HOST.equals(p.getOrigin().getHost()) && Arrays.equals(p.getResources(), CAMARA);
            if (!camara) p.deny();
            else if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) p.grant(CAMARA);
            else {
                pendiente = p;
                requestPermissions(new String[] {Manifest.permission.CAMERA}, 1);
            }
        }

        @Override
        public void onPermissionRequestCanceled(PermissionRequest p) {
            if (p == pendiente) pendiente = null;
        }
    }

    @Override
    public void onRequestPermissionsResult(int codigo, String[] permisos, int[] resultados) {
        super.onRequestPermissionsResult(codigo, permisos, resultados);
        PermissionRequest p = pendiente;
        pendiente = null;
        if (p == null) return;
        if (resultados.length > 0 && resultados[0] == PackageManager.PERMISSION_GRANTED) p.grant(CAMARA);
        else p.deny();
    }

    /** Atrás vuelve a la portada; en la portada, sale. */
    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
