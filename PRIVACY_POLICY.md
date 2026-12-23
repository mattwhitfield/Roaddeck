# Privacy Policy for RoadDeck

**Effective date:** December 23, 2026  
**App / Package:** RoadDeck (`com.roaddeck.aaos`)

RoadDeck is an offline local-storage audio player for Android Automotive OS. Your privacy is straightforward: **RoadDeck does not collect, transmit, sell, or share any personal data.**

## Data Collection and Sharing
- **No data sent off your device:** RoadDeck does not request internet permission, does not connect to any servers, and does not include analytics, crash-reporting SDKs, advertising SDKs, or user accounts.
- **No personal information collected:** The app does not collect your name, email address, location, identifiers, listening history, or diagnostics.

## Permissions and How They Are Used
RoadDeck requests only the permissions required to play your local music files on your vehicle head unit:
- **Audio & Storage Access (`READ_MEDIA_AUDIO`, `READ_EXTERNAL_STORAGE` on Android 12 and below, and user-selected folders via Android's Storage Access Framework):** Used strictly on-device to browse folders, read track metadata and embedded/folder cover art, and play audio files you choose.
- **Foreground Media Playback & Wake Lock (`FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK`, `WAKE_LOCK`):** Used solely to keep music playing reliably in the background while driving and responding to vehicle media controls.

## Local On-Device Data
RoadDeck stores the following settings locally on your device in app preferences (`SharedPreferences`) so you can pick up where you left off:
- Your selected music folder URI permission
- Your current queue, active track, playback position, shuffle, and repeat settings
- Your chosen accent color and custom per-folder cover art selections

This data stays on your device unless Android system backup is enabled on your head unit (`allowBackup`), in which case Android itself may manage app preferences according to your device's system backup settings. Clearing the app's storage or uninstalling RoadDeck removes all local app data.

## Third-Party Services
RoadDeck does not integrate with third-party tracking, advertising, cloud, or AI services.

## Children's Privacy
RoadDeck does not collect personal information from anyone, including children under the age of 13.

## Changes to This Policy
If RoadDeck's features or data practices ever change, this policy will be updated with a new effective date before the updated app version is released.

## Contact
If you have questions about this privacy policy, please contact: mattw31@googlemail.com
