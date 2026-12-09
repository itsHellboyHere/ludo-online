import 'package:flutter/material.dart';

import '../config.dart';

/// The white dice with four coloured dots (same as the app icon), bouncing.
class DiceLogo extends StatefulWidget {
  const DiceLogo({super.key, this.size = 84});

  final double size;

  @override
  State<DiceLogo> createState() => _DiceLogoState();
}

class _DiceLogoState extends State<DiceLogo> with SingleTickerProviderStateMixin {
  late final AnimationController _ctrl = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1400),
  )..repeat();

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _ctrl,
      builder: (context, child) {
        final t = _ctrl.value;
        // hop up in the first 40% of the loop, then rest
        final hop = t < 0.4 ? Curves.easeOut.transform(1 - (t / 0.2 - 1).abs()) : 0.0;
        final tilt = t < 0.4 ? (t - 0.2) * 0.9 : 0.0;
        return Transform.translate(
          offset: Offset(0, -18 * hop),
          child: Transform.rotate(angle: tilt, child: child),
        );
      },
      child: _face(),
    );
  }

  Widget _face() {
    final s = widget.size;
    final dot = s * 0.18;
    final inset = s * 0.18;
    Widget pip(Color c, {double? l, double? t, double? r, double? b}) => Positioned(
          left: l,
          top: t,
          right: r,
          bottom: b,
          child: Container(
            width: dot,
            height: dot,
            decoration: BoxDecoration(color: c, shape: BoxShape.circle),
          ),
        );

    return Container(
      width: s,
      height: s,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(s * 0.26),
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Colors.white, Color(0xFFDFE3F3)],
        ),
        boxShadow: [
          BoxShadow(
            color: const Color(0x8C7C5CFF), // primary @ 55%
            blurRadius: 32,
            offset: const Offset(0, 14),
          ),
        ],
      ),
      child: Stack(
        children: [
          pip(AppConfig.red, l: inset, t: inset),
          pip(AppConfig.green, r: inset, t: inset),
          pip(AppConfig.blue, l: inset, b: inset),
          pip(AppConfig.yellow, r: inset, b: inset),
        ],
      ),
    );
  }
}
