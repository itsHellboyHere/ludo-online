import 'package:flutter/material.dart';

import '../config.dart';

/// "Exit game?" confirmation for the Android back button.
Future<bool> showExitDialog(BuildContext context) async {
  final result = await showDialog<bool>(
    context: context,
    builder: (context) => AlertDialog(
      backgroundColor: const Color(0xFF161A34),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22)),
      title: const Text('Exit Ludo?'),
      content: const Text(
        'Game chal raha ho toh tumhari chaal bot chalayega jab tak tum wapas nahi aate.',
        style: TextStyle(color: AppConfig.muted),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(false),
          child: const Text('Stay'),
        ),
        FilledButton(
          onPressed: () => Navigator.of(context).pop(true),
          style: FilledButton.styleFrom(backgroundColor: AppConfig.red),
          child: const Text('Exit'),
        ),
      ],
    ),
  );
  return result ?? false;
}
