package com.rchaos.mimonedero;

import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.SoundPool;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

/** Los sonidos de la app de la tienda. Usa el volumen multimedia: suena aunque el timbre esté en silencio. */
class Sonidos {
    private final SoundPool toca = new SoundPool.Builder().setMaxStreams(1).setAudioAttributes(
            new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()).build();
    private final Map<String, Integer> ids = new HashMap<>();

    Sonidos(Context c) {
        for (String n : new String[] {"tarjeta_asignada", "codigo_ajeno"}) {
            try (AssetFileDescriptor f = c.getAssets().openFd("sonidos/" + n + ".wav")) {
                ids.put(n, toca.load(f, 1));
            } catch (IOException e) {
                throw new IllegalStateException(e);
            }
        }
    }

    void sonar(String nombre) {
        Integer id = ids.get(nombre);
        if (id != null) toca.play(id, 1f, 1f, 1, 0, 1f);
    }

    void destruir() {
        toca.release();
    }
}
