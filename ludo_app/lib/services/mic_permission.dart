import 'package:permission_handler/permission_handler.dart';

/// Android runtime permission for the microphone (needed for voice chat).
class MicPermission {
  MicPermission._();

  /// Returns true when the app may use the microphone.
  static Future<bool> ensure() async {
    var status = await Permission.microphone.status;
    if (status.isGranted) return true;

    status = await Permission.microphone.request();
    if (status.isGranted) return true;

    // User chose "Don't ask again" earlier: send them to app settings
    if (status.isPermanentlyDenied) {
      await openAppSettings();
    }
    return false;
  }
}
