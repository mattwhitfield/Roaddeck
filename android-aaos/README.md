# RoadDeck — Native Android Automotive OS (AAOS) App

This folder is a complete, native **Kotlin + Media3 (`ExoPlayer` / `MediaLibraryService`)** Android Automotive OS project ready to open in Android Studio and build as a signed `.aab` for Google Play.

No Google Cloud project, API keys, Firebase, or AI subscription are required.

## What's Included

- **Native AAOS Media Service (`RoadDeckLibraryService.kt`)**: Integrates directly with the car's built-in AAOS Media Center while driving (`MediaLibraryService` + `MediaBrowserService`).
- **Internal Storage Folder Browsing (`FolderMediaRepository.kt`)**:
  - Supports **Storage Access Framework** (`ACTION_OPEN_DOCUMENT_TREE`) for choosing any internal storage music folder with persistent read permission.
  - Falls back to `MediaStore.Audio.Media` grouped by folder if permitted.
- **Play Folder & Add to Queue**: Every folder exposes dedicated **Play Folder** (replaces queue & starts) and **Add Folder to Queue** (appends without interrupting the current track) items, plus a **Queue Folder** custom command button on the player screen.
- **Album Art Support**: Reads embedded ID3/MP4 artwork via `MediaMetadataRetriever` and falls back to `cover.jpg`, `folder.jpg`, `front.jpg`, `album.jpg`, or `artwork.png` inside each folder (automatically downscaled for safe AAOS Binder IPC).
- **Automatic Resume (`PlaybackStateStore.kt` + `onPlaybackResumption`)**: Saves the active track, full queue, shuffle/repeat mode, and exact millisecond position every second and on pause/stop/destroy so playback picks up where you left off on the next ignition cycle.

## Build & Publish to Google Play

1. Install **Android Studio** on your computer (with JDK 17 and Android SDK 35).
2. Choose **File → Open** and select the **`android-aaos/`** subfolder specifically — **not** the top-level repository folder (the root folder holds the web preview).
3. Wait for **Gradle Sync** to finish (click **Sync Project with Gradle Files** if it doesn't start automatically). This project includes `gradle/wrapper/gradle-wrapper.properties` (Gradle 8.10.2) and a shared **`app`** run configuration in `.run/app.run.xml`.
4. To test locally: create an **Automotive** AVD (Android Automotive with Google Play / API 33–35) in Device Manager, select the **`app`** run configuration, and press **Run**.
5. To publish to Google Play:
   - Replace `applicationId "com.roaddeck.aaos"` in `app/build.gradle.kts` with your own unique package name.
   - Go to **Build → Generate Signed App Bundle / APK → Android App Bundle (.aab)**.
   - In Google Play Console, enable the **Android Automotive OS** form factor under *Release → Setup → Form factors* and upload the signed `.aab`.

## Test with `E:\testMusic` on AAOS

Create or use an Automotive AVD (the existing `Renault_12_inch` AVD is the default), then run `scripts\start-with-test-music.ps1` from PowerShell. The launcher starts the AVD with a 16 GB virtual removable SD card, waits for Android to boot, and copies `E:\testMusic` to `/sdcard/Music`. In RoadDeck, choose **Select Music Folder** and select the `Music` folder on the mounted card. You can change the defaults with `-AvdName` or `-MusicFolder`. Android Emulator presents this as removable SD storage; it does not support physical USB passthrough.
