/// Build-time settings:
///   flutter build apk --dart-define=API_BASE_URL=https://api.yourdomain.com
///   flutter build apk --dart-define=DEMO=true      (client preview, no server needed)
class AppConfig {
  static const String apiBaseUrl = String.fromEnvironment('API_BASE_URL', defaultValue: 'http://10.0.2.2:4000');

  /// Demo mode: everything runs on the phone with sample data. OTP is 123456.
  static const bool demo = bool.fromEnvironment('DEMO', defaultValue: false);

  static const String appName = 'Ivora AI';

  /// Keep in step with pubspec.yaml `version:`. Admin → App settings → "Minimum app version" asks older apps to update.
  static const String appVersion = '1.2.1';
  static const String privacyUrl = String.fromEnvironment('PRIVACY_URL', defaultValue: 'https://example.com/privacy');
  static const String termsUrl = String.fromEnvironment('TERMS_URL', defaultValue: 'https://example.com/terms');
}
