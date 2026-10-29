import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../models.dart';
import 'api.dart';
import 'voice.dart';

/// Holds login state + current user. Screens listen to it via Provider.
class AppState extends ChangeNotifier {
  final Api api = Api();
  final _storage = const FlutterSecureStorage();
  static const _tokenKey = 'ivora_jwt';

  AppUser? user;
  Usage usage = Usage.fromJson(null);
  List<Scenario> scenarios = [];
  bool booting = true;

  bool get loggedIn => api.token != null && user != null;
  String? get token => api.token;

  AppState() {
    api.onUnauthorized = logout;
    IvoraVoice.instance.attach(api);
  }

  Future<void> boot() async {
    try {
      api.token = await _storage.read(key: _tokenKey);
      if (api.token != null) await refreshMe();
    } catch (_) {
      // Offline or token invalid — user will see login
    }
    loadScenarios();
    booting = false;
    notifyListeners();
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
    return r['isNew'] == true;
  }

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
    await _storage.delete(key: _tokenKey);
    notifyListeners();
  }
}
