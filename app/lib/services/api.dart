import 'dart:convert';
import 'package:http/http.dart' as http;
import '../config.dart';
import 'demo_backend.dart';

class ApiException implements Exception {
  final String message;
  final int status;
  final String? code;
  final Map<String, dynamic> body;
  ApiException(this.message, this.status, {this.code, this.body = const {}});
  @override
  String toString() => message;
}

class Api {
  String? token;
  void Function()? onUnauthorized;

  Uri _u(String path) => Uri.parse('${AppConfig.apiBaseUrl}$path');

  Map<String, String> get _headers => {
        'Content-Type': 'application/json',
        if (token != null) 'Authorization': 'Bearer $token',
      };

  Future<Map<String, dynamic>> get(String path) => AppConfig.demo
      ? DemoBackend.instance.handle('GET', path, null)
      : _send(() => http.get(_u(path), headers: _headers));
  Future<Map<String, dynamic>> post(String path, [Map<String, dynamic>? body]) => AppConfig.demo
      ? DemoBackend.instance.handle('POST', path, body)
      : _send(() => http.post(_u(path), headers: _headers, body: jsonEncode(body ?? {})));
  Future<Map<String, dynamic>> patch(String path, Map<String, dynamic> body) => AppConfig.demo
      ? DemoBackend.instance.handle('PATCH', path, body)
      : _send(() => http.patch(_u(path), headers: _headers, body: jsonEncode(body)));
  Future<Map<String, dynamic>> delete(String path) => AppConfig.demo
      ? DemoBackend.instance.handle('DELETE', path, null)
      : _send(() => http.delete(_u(path), headers: _headers));

  Future<Map<String, dynamic>> _send(Future<http.Response> Function() fn) async {
    http.Response res;
    try {
      res = await fn().timeout(const Duration(seconds: 60));
    } catch (_) {
      throw ApiException('No internet connection. Please try again.', 0);
    }
    Map<String, dynamic> data = {};
    try {
      data = jsonDecode(res.body) as Map<String, dynamic>;
    } catch (_) {}
    if (res.statusCode >= 200 && res.statusCode < 300) return data;
    if (res.statusCode == 401 && token != null) onUnauthorized?.call();
    throw ApiException('${data['error'] ?? 'Something went wrong'}', res.statusCode, code: data['code'], body: data);
  }
}
