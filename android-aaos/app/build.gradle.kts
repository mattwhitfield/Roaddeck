import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val uploadSigningProperties = Properties().apply {
    val propertiesFile = rootProject.file("keystore.properties")
    if (propertiesFile.isFile) {
        propertiesFile.inputStream().use { load(it) }
    }
}

android {
    namespace = "com.roaddeck.aaos"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.roaddeck.aaos"
        minSdk = 28 // Android Automotive OS baseline (Android 9+)
        targetSdk = 35
        versionCode = 4
        versionName = "1.0.3"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    signingConfigs {
        create("releaseUpload") {
            storeFile = rootProject.file(uploadSigningProperties.getProperty("storeFile", ""))
            storePassword = uploadSigningProperties.getProperty("storePassword")
            keyAlias = uploadSigningProperties.getProperty("keyAlias")
            keyPassword = uploadSigningProperties.getProperty("keyPassword")
        }
    }

    buildTypes {
        release {
            signingConfig = signingConfigs.getByName("releaseUpload")
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
        debug {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        viewBinding = true
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.documentfile:documentfile:1.0.1")
    implementation("com.google.android.material:material:1.12.0")

    // Media3 for AAOS MediaLibraryService, ExoPlayer, queue, and playback resumption
    val media3Version = "1.5.1"
    implementation("androidx.media3:media3-exoplayer:$media3Version")
    implementation("androidx.media3:media3-session:$media3Version")
    implementation("androidx.media3:media3-common:$media3Version")

    // Guava ListenableFuture support for MediaLibrarySession callbacks
    implementation("com.google.guava:guava:33.3.1-android")

    // Background scanning off the main thread
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
}
