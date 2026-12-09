import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';

import '../config.dart';
import '../services/link_handler.dart';
import '../services/mic_permission.dart';
import '../widgets/exit_dialog.dart';
import '../widgets/offline_view.dart';
import '../widgets/splash_overlay.dart';

/// Hosts the real-time game (board, animations, voice + text chat)
/// and connects it to Android: mic permission, back button, external links.
class GameScreen extends StatefulWidget {
  const GameScreen({super.key});

  @override
  State<GameScreen> createState() => _GameScreenState();
}

class _GameScreenState extends State<GameScreen> {
  late final WebViewController _controller;
  bool _loaded = false;
  bool _failed = false;
  int _progress = 0;

  @override
  void initState() {
    super.initState();
    _controller = _createController();
  }

  WebViewController _createController() {
    final controller = WebViewController(onPermissionRequest: _onPermissionRequest);

    controller
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(AppConfig.background)
      ..setNavigationDelegate(
        NavigationDelegate(
          onProgress: (progress) {
            if (mounted) setState(() => _progress = progress);
          },
          onPageFinished: (_) {
            if (mounted && !_failed) setState(() => _loaded = true);
          },
          onWebResourceError: _onWebError,
          onNavigationRequest: (request) => LinkHandler.decide(request.url),
        ),
      )
      ..loadRequest(AppConfig.gameUri);

    // Let remote voice audio play without an extra tap
    final platform = controller.platform;
    if (platform is AndroidWebViewController) {
      platform.setMediaPlaybackRequiresUserGesture(false);
    }
    return controller;
  }

  /// The game asks for the mic when you tap "Join voice"
  Future<void> _onPermissionRequest(WebViewPermissionRequest request) async {
    final wantsMic = request.types.contains(WebViewPermissionResourceType.microphone);
    if (wantsMic) {
      final allowed = await MicPermission.ensure();
      if (!allowed) {
        await request.deny();
        return;
      }
    }
    await request.grant();
  }

  void _onWebError(WebResourceError error) {
    // Ignore failures of images/scripts; only the page itself matters
    if (error.isForMainFrame != true) return;
    if (mounted) setState(() => _failed = true);
  }

  Future<void> _retry() async {
    setState(() {
      _failed = false;
      _loaded = false;
      _progress = 0;
    });
    await _controller.loadRequest(AppConfig.gameUri);
  }

  /// Back button: close the chat sheet first, then go back, then ask to exit
  Future<void> _handleBack() async {
    try {
      final closed = await _controller.runJavaScriptReturningResult(
        "(function(){var s=document.getElementById('chat-sheet');"
        "if(s&&!s.hidden){var b=s.querySelector('[data-close-chat]');if(b)b.click();return 1;}"
        "return 0;})()",
      );
      if (closed.toString() == '1') return;
    } catch (_) {
      // page not ready — fall through
    }

    if (await _controller.canGoBack()) {
      await _controller.goBack();
      return;
    }
    if (!mounted) return;
    if (await showExitDialog(context)) {
      await SystemNavigator.pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    return PopScope<Object?>(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _handleBack();
      },
      child: Scaffold(
        backgroundColor: AppConfig.background,
        body: SafeArea(
          child: Stack(
            children: [
              WebViewWidget(controller: _controller),
              if (_failed) OfflineView(onRetry: _retry),
              IgnorePointer(
                ignoring: _loaded || _failed,
                child: AnimatedOpacity(
                  opacity: (_loaded || _failed) ? 0 : 1,
                  duration: const Duration(milliseconds: 450),
                  child: SplashOverlay(progress: _progress),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
