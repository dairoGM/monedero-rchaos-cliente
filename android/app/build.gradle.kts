import groovy.json.JsonSlurper
import java.util.Properties

plugins { id("com.android.application") }

// La versión es la de package.json.
val version = (JsonSlurper().parse(rootProject.file("../package.json")) as Map<*, *>)["version"] as String
// Clave de firma propia, fuera de git. Sin ella no se pueden publicar actualizaciones.
val firma = Properties().apply {
    rootProject.file("keystore/keystore.properties").takeIf { it.exists() }?.inputStream()?.use { load(it) }
}

android {
    namespace = "com.rchaos.mimonedero"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.rchaos.mimonedero"
        minSdk = 26
        targetSdk = 34 // desde 35 el contenido se dibuja bajo las barras del sistema
        versionName = version
        versionCode = version.split(".").map(String::toInt).let { (a, b, c) -> a * 10000 + b * 100 + c }
        ndk { abiFilters += listOf("arm64-v8a", "armeabi-v7a") }
    }

    // La misma web, construida por herramientas/apk.mjs.
    sourceSets["main"].assets.srcDir(rootProject.file("../dist-apk"))

    signingConfigs {
        if (firma.isNotEmpty()) create("release") {
            storeFile = rootProject.file("keystore/mimonedero.jks")
            storePassword = firma.getProperty("password")
            keyAlias = "mimonedero"
            keyPassword = firma.getProperty("password")
        }
    }
    buildTypes { release { signingConfig = signingConfigs.findByName("release") } }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    dependenciesInfo { includeInApk = false }
}

// Las mismas versiones que la app de la tienda, para que las dos lean igual.
dependencies {
    implementation("androidx.activity:activity:1.9.1")
    implementation("androidx.camera:camera-camera2:1.4.2")
    implementation("androidx.camera:camera-lifecycle:1.4.2")
    implementation("androidx.camera:camera-view:1.4.2")
    implementation("com.google.mlkit:barcode-scanning:17.3.0") // modelo incluido en el APK
}
