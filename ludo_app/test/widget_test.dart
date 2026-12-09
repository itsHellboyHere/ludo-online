import 'package:flutter_test/flutter_test.dart';
import 'package:ludo_online/config.dart';

void main() {
  test('game URL is a secure https address', () {
    expect(AppConfig.gameUri.scheme, 'https');
    expect(AppConfig.host.isNotEmpty, true);
  });
}
