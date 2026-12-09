import 'dart:ui';

/// App-wide settings. The game server URL can be overridden at build time:
///   flutter build apk --dart-define=GAME_URL=https://ludo.creatormonk.in
class AppConfig {
  AppConfig._();

  static const String appName = 'Ludo Friends';

  static const String gameUrl = String.fromEnvironment(
    'GAME_URL',
    defaultValue: 'https://ludo-online-22k2.onrender.com',
  );

  static Uri get gameUri => Uri.parse(gameUrl);
  static String get host => gameUri.host;

  // Brand colours (same as the web game)
  static const Color background = Color(0xFF0B0E1A);
  static const Color primary = Color(0xFF7C5CFF);
  static const Color red = Color(0xFFF0454B);
  static const Color green = Color(0xFF20B26B);
  static const Color yellow = Color(0xFFF7B500);
  static const Color blue = Color(0xFF2F7BF5);
  static const Color muted = Color(0xFF9AA1BF);
}
