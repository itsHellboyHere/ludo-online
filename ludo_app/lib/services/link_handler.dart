import 'package:url_launcher/url_launcher.dart';
import 'package:webview_flutter/webview_flutter.dart';

import '../config.dart';

/// Game pages stay inside the app; anything else (WhatsApp invite,
/// external sites) opens in the right app on the phone.
class LinkHandler {
  LinkHandler._();

  static NavigationDecision decide(String url) {
    final uri = Uri.tryParse(url);
    if (uri == null) return NavigationDecision.prevent;

    final isWeb = uri.scheme == 'http' || uri.scheme == 'https';
    if (isWeb && uri.host == AppConfig.host) return NavigationDecision.navigate;

    // Internal browser URLs (blank pages, blobs) are harmless
    if (uri.scheme == 'about' || uri.scheme == 'data' || uri.scheme == 'blob') {
      return NavigationDecision.navigate;
    }

    _openOutside(uri);
    return NavigationDecision.prevent;
  }

  static Future<void> _openOutside(Uri uri) async {
    try {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    } catch (_) {
      // No app can open it — ignore quietly
    }
  }
}
