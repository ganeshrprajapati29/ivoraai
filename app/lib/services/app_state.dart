import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../models.dart';
import 'api.dart';
import 'voice.dart';
import 'notifications.dart';

/// Holds login state + current user. Screens listen to it via Provider.
class AppState extends ChangeNotifier {
  final Api api = Api();
  final _storage = const FlutterSecureStorage();
  static const _tokenKey = 'ivora_jwt';

  AppUser? user;
  Usage usage = Usage.fromJson(null);
  List<Scenario> scenarios = [];
  List<Tutor> tutors = [];
  int unread = 0;

  /// Live config from the admin panel: features on/off, announcement, maintenance.
  Map<String, dynamic> appConfig = const {};
  bool feature(String key) => (appConfig['features'] as Map?)?[key] != false;
  String get announcement => '${(appConfig['app'] as Map?)?['announcement'] ?? ''}'.trim();
  bool get maintenance => (appConfig['app'] as Map?)?['maintenance'] == true;
  String get maintenanceMessage => '${(appConfig['app'] as Map?)?['maintenanceMessage'] ?? 'Ivora is getting an upgrade. Please try again soon.'}';

  Future<void> loadAppConfig() async {
    try {
      appConfig = Map<String, dynamic>.from(await api.get('/api/app-config'));
      notifyListeners();
    } catch (_) {}
  }

  /// In-app destination requested by a tapped notification ("learn", "wallet", "certificates"…).
  String? pendingLink;
  void openLink(String link) {
    if (link.isEmpty) return;
    pendingLink = link;
    notifyListeners();
  }

  Tutor get tutor => tutors.firstWhere((t) => t.id == (user?.tutorId ?? 'ivora'),
      orElse: () => tutors.isNotEmpty ? tutors.first : const Tutor.fallback());
  bool booting = true;

  bool get loggedIn => api.token != null && user != null;
  String? get token => api.token;

  AppState() {
    api.onUnauthorized = logout;
    IvoraVoice.instance.attach(api);
    IvoraVoice.instance.currentTutor = () => user?.tutorId ?? 'ivora';
  }

  Future<void> boot() async {
    // App config and the signed-in learner load at the same time (faster start-up)
    Future<void> me() async {
      try {
        api.token = await _storage.read(key: _tokenKey);
        if (api.token != null) {
          await refreshMe();
          if (user?.notify ?? true) enableReminders();
        }
      } catch (_) {
        // Offline or token invalid — user will see login
      }
    }

    await Future.wait([loadAppConfig().timeout(const Duration(seconds: 6), onTimeout: () {}), me()]);
    loadScenarios();
    loadTutors();
    if (api.token != null) refreshUnread();
    booting = false;
    notifyListeners();
  }

  Future<void> loadTutors() async {
    try {
      final r = await api.get('/api/tutors');
      tutors = (r['tutors'] as List).map((e) => Tutor.fromJson(e)).toList();
      notifyListeners();
    } catch (_) {}
  }

  Future<void> refreshUnread() async {
    try {
      final r = await api.get('/api/notifications');
      unread = (r['unread'] as num?)?.toInt() ?? 0;
      notifyListeners();
    } catch (_) {}
  }

  Future<void> loadScenarios() async {
    try {
      final r = await api.get('/api/scenarios');
      scenarios = (r['scenarios'] as List).map((e) => Scenario.fromJson(e)).toList();
      notifyListeners();
    } catch (_) {}
  }

  Future<void> refreshMe() async {
    final r = await api.get('/api/me');
    _apply(r);
  }

  void _apply(Map<String, dynamic> r) {
    if (r['user'] != null) user = AppUser.fromJson(r['user']);
    if (r['usage'] != null) usage = Usage.fromJson(r['usage']);
    notifyListeners();
  }

  // ---- Auth ----
  Future<Map<String, dynamic>> sendOtp(String countryCode, String phone) =>
      api.post('/api/auth/send-otp', {'countryCode': countryCode, 'phone': phone});

  Future<bool> verifyOtp(String countryCode, String phone, String otp) async {
    final r = await api.post('/api/auth/verify-otp', {'countryCode': countryCode, 'phone': phone, 'otp': otp});
    api.token = r['token'];
    await _storage.write(key: _tokenKey, value: api.token);
    user = AppUser.fromJson(r['user']);
    await refreshMe();
    loadTutors();
    if (user?.notify ?? true) enableReminders();
    return r['isNew'] == true;
  }

  /// Schedules the phone's daily reminder at the learner's chosen time and registers for push.
  Future<void> enableReminders() =>
      Notifications.instance.enable(api, hour: user?.reminderHour ?? 19, minute: user?.reminderMinute ?? 0);

  /// Home data (today's plan, confidence, week). Cached so tabs open instantly.
  HomeData? home;
  Future<void> refreshHome() async {
    await Future.wait([
      () async {
        try {
          final r = await api.get('/api/home');
          home = HomeData.fromJson(r);
          _apply(r);
        } catch (_) {}
      }(),
      refreshContent(),
    ]);
  }

  /// Banners, word of the day and daily challenge (all managed in the admin console).
  HomeContent? content;
  Future<void> refreshContent() async {
    try {
      content = HomeContent.fromJson(await api.get('/api/content/home'));
      notifyListeners();
    } catch (_) {}
  }

  /// Onboarding choices from the admin console (falls back to built-in lists).
  List<(String, String)> options(String group, List<(String, String)> fallback) {
    final l = ((appConfig['options'] as Map?)?[group] as List?) ?? const [];
    if (l.isEmpty) return fallback;
    return l.map((e) => ('${e['value']}', '${e['emoji'] ?? ''}')).toList();
  }

  String get supportEmail => '${(appConfig['app'] as Map?)?['supportEmail'] ?? 'support@ivoraai.io'}';
  String get supportPhone => '${(appConfig['app'] as Map?)?['supportPhone'] ?? ''}';
  String get minAppVersion => '${(appConfig['app'] as Map?)?['minAppVersion'] ?? '1.0.0'}';

  Future<void> updateProfile(Map<String, dynamic> data) async {
    final r = await api.patch('/api/me', data);
    _apply(r);
  }

  void applyUserJson(Map<String, dynamic>? j) {
    if (j == null) return;
    user = AppUser.fromJson(j);
    notifyListeners();
  }

  Future<void> deleteAccount() async {
    await api.delete('/api/me');
    await logout();
  }

  Future<void> logout() async {
    api.token = null;
    user = null;
    home = null;
    await _storage.delete(key: _tokenKey);
    notifyListeners();
  }
}
