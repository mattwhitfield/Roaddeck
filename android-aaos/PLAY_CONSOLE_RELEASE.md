# Google Play release preparation

## Current build

- Package ID: `com.roaddeck.aaos` (confirmed final; it cannot be changed after first Play registration).
- Version: `1.0.0` (`versionCode` 1). Increment `versionCode` for every subsequent upload.
- Form factor: Android Automotive OS media app.
- Target SDK: 35. Android Automotive OS has a target API 35 minimum under the current Play target API policy.
- Release bundle output: `app/build/outputs/bundle/release/app-release.aab`.
- Current local bundle is signed with the RoadDeck upload key. Do not replace it with the debug key.
- The local signing config is `keystore.properties` (Git-ignored). The upload keystore is stored outside the repository under `Documents/Codex/RoaddeckSigning/`.

## Required before upload

- [x] Confirm final package ID: `com.roaddeck.aaos`.
- [x] Configure local upload signing and sign the AAB. Enroll in Play App Signing in Play Console. Keep the keystore backup and credentials secure.
- [ ] Verify media voice search in your car. The service resolves Android `playFromSearch` requests and Media3 `onSearch`/`onGetSearchResult` over local track title, artist, album, and folder metadata.
- [ ] Test the signed release build in your car: launch, browse folders, play and skip tracks, handle storage permission denial, and resume playback after restart.
- [ ] Capture actual AAOS screenshots for the store listing. The car listing requires at least two portrait (800 x 1280) and two landscape (1024 x 768) screenshots.
- [x] Complete the Play Console app content declarations: Data safety, content rating, target audience, ads, and app access.
- [ ] Add store listing text, support contact, and privacy policy URL in Play Console. No privacy policy URL is configured in this project.
- [ ] Opt in to Android Automotive OS under Play Console form factors and submit through an appropriate testing track first.

## Store listing draft

- App name: RoadDeck
- Short description: Browse and play music from folders in your car.
- Full description: RoadDeck is a local music player for Android Automotive OS. Choose a music folder on device storage, browse by folder, play or queue tracks, view embedded and folder artwork, and resume playback where you left off. Music stays in your local storage; RoadDeck does not require an account.
- Category: Music & Audio
- App access: No login required.

Review the privacy and data handling statements against the final release before publishing. Play Console declarations and screenshots must be completed in Play Console; they are not embedded in the AAB.
