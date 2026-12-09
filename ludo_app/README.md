# Ludo Friends — Android app (Flutter)

This Flutter app runs the real-time Ludo game (board animations, voice chat and text chat), and adds the Android parts:
- Microphone permission for voice chat
- WhatsApp and invite links open in the right app
- Back button closes the chat first, then asks before exiting
- Splash screen with a message while the free server wakes up, plus an offline/retry screen
- Portrait lock, dark status bar, app icon

## Get the APK without installing anything (GitHub Actions)
1. Push the repo to GitHub.
2. Every push that changes `ludo_app/` builds the APK automatically. You can also run it by hand: **Actions → Build Android APK → Run workflow**.
3. Download it from **Releases → LudoFriends.apk**, or use this direct link:
   `https://github.com/itsHellboyHere/ludo-online/releases/latest/download/LudoFriends.apk`

## Build on your own machine
```bash
cd ludo_app
flutter create --platforms=android --org in.creatormonk --project-name ludo_online .
python3 tool/setup_android.py
flutter pub get
dart run flutter_launcher_icons
flutter build apk --release
# -> build/app/outputs/flutter-apk/app-release.apk
```
If the server moves to your own domain: `flutter build apk --release --dart-define=GAME_URL=https://ludo.creatormonk.in`.
For CI, set a repo variable instead: Settings → Variables → `GAME_URL`.

## Files
```
lib/main.dart                  orientation + system bar style
lib/app.dart                   MaterialApp + theme
lib/config.dart                server URL, colours
lib/screens/game_screen.dart   WebView, mic permission, back button, errors
lib/services/mic_permission.dart
lib/services/link_handler.dart
lib/widgets/splash_overlay.dart
lib/widgets/dice_logo.dart
lib/widgets/offline_view.dart
lib/widgets/exit_dialog.dart
tool/setup_android.py          patches the generated AndroidManifest (permissions, name, splash)
```
