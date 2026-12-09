import 'package:flutter/material.dart';

import 'config.dart';
import 'screens/game_screen.dart';

class LudoApp extends StatelessWidget {
  const LudoApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: AppConfig.appName,
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        brightness: Brightness.dark,
        useMaterial3: true,
        scaffoldBackgroundColor: AppConfig.background,
        colorScheme: ColorScheme.fromSeed(
          seedColor: AppConfig.primary,
          brightness: Brightness.dark,
        ),
      ),
      home: const GameScreen(),
    );
  }
}
