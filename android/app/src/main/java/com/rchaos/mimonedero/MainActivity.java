package com.rchaos.mimonedero;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import androidx.activity.ComponentActivity;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Map;
import java.util.TimeZone;
import org.json.JSONException;
import org.json.JSONObject;

/** Muestra la aplicación web que va dentro del APK. No carga páginas de internet. */
public class MainActivity extends ComponentActivity {
    // Dominio que Google reserva para los archivos de una app. La web lo trata como una página segura.
    private static final String HOST = "appassets.androidplatform.net";
    private static final String INICIO = "https://" + HOST + "/";
    private static final Map<String, String> TIPOS = Map.of(
            "html", "text/html", "js", "text/javascript", "css", "text/css", "webmanifest", "application/manifest+json",
            "png", "image/png", "svg", "image/svg+xml", "webp", "image/webp", "woff2", "font/woff2");

    private WebView web;
    private Camara camara;
    private Sonidos sonidos;
    /** Turno del lector que espera el permiso de la cámara, o 0. */
    private int pendiente;

    @Override
    @SuppressLint("SetJavaScriptEnabled")
    protected void onCreate(Bundle estado) {
        super.onCreate(estado);
        web = new WebView(this);
        // Transparente: detrás está la cámara, que solo se ve donde la web no pinta fondo.
        web.setBackgroundColor(Color.TRANSPARENT);
        web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.setWebViewClient(new Cliente());
        web.addJavascriptInterface(new Telefono(), "Telefono");
        sonidos = new Sonidos(this);
        camara = new Camara(this, this::avisar);
        FrameLayout todo = new FrameLayout(this);
        todo.setBackgroundColor(getColor(R.color.fondo));
        todo.addView(camara.vista);
        todo.addView(web);
        setContentView(todo);
        web.loadUrl(INICIO);
    }

    /** Lo que la web pide al teléfono. */
    private class Telefono {
        /** Minutos de diferencia con UTC en ese momento, según la zona horaria del teléfono. */
        @JavascriptInterface
        public int desfase(double ms) {
            return TimeZone.getDefault().getOffset((long) ms) / 60_000;
        }

        @JavascriptInterface
        public void abrirCamara(int turno) {
            runOnUiThread(() -> {
                if (hayPermiso()) { camara.abrir(turno); return; }
                // Si ya se está preguntando, la respuesta vale para el último lector abierto.
                boolean preguntando = pendiente != 0;
                pendiente = turno;
                if (!preguntando) requestPermissions(new String[] {Manifest.permission.CAMERA}, 1);
            });
        }

        @JavascriptInterface
        public void cerrarCamara() {
            runOnUiThread(() -> camara.cerrar());
        }

        @JavascriptInterface
        public void luz(boolean encendida) {
            runOnUiThread(() -> camara.luz(encendida));
        }

        @JavascriptInterface
        public void sonar(String nombre) {
            runOnUiThread(() -> sonidos.sonar(nombre));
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

    private boolean hayPermiso() {
        return checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED;
    }

    private void avisar(int turno, String tipo, Object dato) {
        try {
            // JSON: lo que trae un código leído nunca se ejecuta.
            String aviso = new JSONObject().put("turno", turno).put("tipo", tipo).put("dato", dato).toString();
            web.evaluateJavascript("window.avisoCamara?.(" + aviso + ")", null);
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }

    @Override
    public void onRequestPermissionsResult(int codigo, String[] permisos, int[] resultados) {
        super.onRequestPermissionsResult(codigo, permisos, resultados);
        int turno = pendiente;
        pendiente = 0;
        if (turno == 0) return;
        if (hayPermiso()) camara.abrir(turno);
        else avisar(turno, "error", "NotAllowedError");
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
        camara.destruir();
        sonidos.destruir();
        web.destroy();
        super.onDestroy();
    }
}
