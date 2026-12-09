import 'dart:async';

import 'package:flutter/material.dart';

import '../config.dart';
import 'dice_logo.dart';

/// Shown until the game page finishes its first load.
/// The free server sleeps when idle, so after a few seconds we explain the wait.
class SplashOverlay extends StatefulWidget {
  const SplashOverlay({super.key, required this.progress});

  /// 0..100 page load progress
  final int progress;

  @override
  State<SplashOverlay> createState() => _SplashOverlayState();
}

class _SplashOverlayState extends State<SplashOverlay> {
  bool _slow = false;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer(const Duration(seconds: 5), () {
      if (mounted) setState(() => _slow = true);
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final value = widget.progress <= 0 ? null : widget.progress / 100;
    return Container(
      color: AppConfig.background,
      alignment: Alignment.center,
      padding: const EdgeInsets.symmetric(horizontal: 40),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const DiceLogo(),
          const SizedBox(height: 28),
          const Text(
            'Ludo.',
            style: TextStyle(fontSize: 52, fontWeight: FontWeight.w800, letterSpacing: -2),
          ),
          const SizedBox(height: 6),
          const Text(
            'Roll with your friends. Anywhere.',
            style: TextStyle(color: AppConfig.muted, fontSize: 15),
          ),
          const SizedBox(height: 36),
          ClipRRect(
            borderRadius: BorderRadius.circular(8),
            child: LinearProgressIndicator(
              value: value,
              minHeight: 6,
              backgroundColor: Colors.white10,
              color: AppConfig.primary,
            ),
          ),
          const SizedBox(height: 14),
          AnimatedOpacity(
            opacity: _slow ? 1 : 0,
            duration: const Duration(milliseconds: 400),
            child: const Text(
              'Server jag raha hai… pehli baar 30–50 sec lag sakte hain ☕',
              textAlign: TextAlign.center,
              style: TextStyle(color: AppConfig.muted, fontSize: 13),
            ),
          ),
        ],
      ),
    );
  }
}
