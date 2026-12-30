package com.rchaos.mimonedero;

import android.media.Image;
import android.view.View;
import androidx.activity.ComponentActivity;
import androidx.annotation.OptIn;
import androidx.camera.core.Camera;
import androidx.camera.core.CameraControl;
import androidx.camera.core.CameraSelector;
import androidx.camera.core.ExperimentalGetImage;
import androidx.camera.core.ImageAnalysis;
import androidx.camera.core.ImageProxy;
import androidx.camera.core.Preview;
import androidx.camera.core.UseCaseGroup;
import androidx.camera.lifecycle.ProcessCameraProvider;
import androidx.camera.view.PreviewView;
import androidx.core.content.ContextCompat;
import com.google.common.util.concurrent.ListenableFuture;
import com.google.mlkit.vision.barcode.BarcodeScanner;
import com.google.mlkit.vision.barcode.BarcodeScanning;
import com.google.mlkit.vision.barcode.common.Barcode;
import com.google.mlkit.vision.common.InputImage;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;

/**
 * Lee la tarjeta igual que la app de la tienda: CameraX y ML Kit con los mismos ajustes.
 * La imagen se ve detrás de la web, que dibuja encima el marco y los botones.
 */
class Camara {
    /** [turno] es el que recibió abrir(): la web descarta los avisos de un lector ya cerrado. */
    interface Aviso { void de(int turno, String tipo, Object dato); }

    final PreviewView vista;
    private final ComponentActivity app;
    private final Aviso aviso;
    private final ExecutorService hilo = Executors.newSingleThreadExecutor();
    private BarcodeScanner lector;
    private ProcessCameraProvider proveedor;
    private CameraControl control;
    private boolean lista;
    private int turno;

    Camara(ComponentActivity app, Aviso aviso) {
        this.app = app;
        this.aviso = aviso;
        vista = new PreviewView(app);
        vista.setScaleType(PreviewView.ScaleType.FILL_CENTER);
        // Así la imagen va dentro de la ventana y la web puede taparla poco a poco.
        vista.setImplementationMode(PreviewView.ImplementationMode.COMPATIBLE);
        vista.setVisibility(View.INVISIBLE);
    }

    /** Avisa con «lista» (dato: si hay linterna), «codigo» (dato: textos leídos) o «error» (dato: nombre). */
    void abrir(int nuevo) {
        cerrar();
        turno = nuevo;
        ListenableFuture<ProcessCameraProvider> espera = ProcessCameraProvider.getInstance(app);
        espera.addListener(() -> {
            // Pudo cerrarse mientras se preparaba.
            if (turno != nuevo || app.isDestroyed()) return;
            try {
                if (lector == null) lector = BarcodeScanning.getClient();
                proveedor = espera.get();
                Preview previa = new Preview.Builder().build();
                previa.setSurfaceProvider(vista.getSurfaceProvider());
                ImageAnalysis analisis = new ImageAnalysis.Builder().setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST).build();
                CameraSelector cual = proveedor.hasCamera(CameraSelector.DEFAULT_BACK_CAMERA) ? CameraSelector.DEFAULT_BACK_CAMERA : CameraSelector.DEFAULT_FRONT_CAMERA;
                proveedor.unbindAll();
                Camera camara = proveedor.bindToLifecycle(app, cual, new UseCaseGroup.Builder().addUseCase(previa).addUseCase(analisis).build());
                control = camara.getCameraControl();
                boolean luz = camara.getCameraInfo().hasFlashUnit();
                vista.setVisibility(View.VISIBLE);
                analisis.setAnalyzer(hilo, imagen -> leer(nuevo, luz, imagen));
            } catch (Exception e) {
                cerrar();
                aviso.de(nuevo, "error", "NotReadableError");
            }
        }, ContextCompat.getMainExecutor(app));
    }

    @OptIn(markerClass = ExperimentalGetImage.class)
    private void leer(int suyo, boolean luz, ImageProxy marco) {
        Image imagen = marco.getImage();
        if (imagen == null) { marco.close(); return; }
        lector.process(InputImage.fromMediaImage(imagen, marco.getImageInfo().getRotationDegrees()))
                .addOnSuccessListener(vistos -> { if (suyo == turno) avisar(suyo, vistos); })
                .addOnCompleteListener(x -> {
                    marco.close();
                    if (suyo == turno && !lista) { lista = true; aviso.de(suyo, "lista", luz); }
                });
    }

    private void avisar(int suyo, List<Barcode> vistos) {
        JSONArray textos = new JSONArray();
        for (Barcode b : vistos) if (b.getRawValue() != null) textos.put(b.getRawValue());
        if (textos.length() > 0) aviso.de(suyo, "codigo", textos);
    }

    void luz(boolean encendida) {
        if (control != null) control.enableTorch(encendida);
    }

    void cerrar() {
        turno = 0;
        lista = false;
        control = null;
        if (proveedor != null) proveedor.unbindAll();
        vista.setVisibility(View.INVISIBLE);
    }

    void destruir() {
        cerrar();
        hilo.shutdown();
        if (lector != null) lector.close();
    }
}
