import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';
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
  // One shared connection pool: no new TLS handshake for every request → noticeably faster screens
  final http.Client _c = http.Client();
  void Function()? onUnauthorized;

  Uri _u(String path) => Uri.parse('${AppConfig.apiBaseUrl}$path');

  Map<String, String> get _headers => {
        'Content-Type': 'application/json',
        if (token != null) 'Authorization': 'Bearer $token',
      };

  Future<Map<String, dynamic>> get(String path) => AppConfig.demo
      ? DemoBackend.instance.handle('GET', path, null)
      : _send(() => _c.get(_u(path), headers: _headers));
  Future<Map<String, dynamic>> post(String path, [Map<String, dynamic>? body]) => AppConfig.demo
      ? DemoBackend.instance.handle('POST', path, body)
      : _send(() => _c.post(_u(path), headers: _headers, body: jsonEncode(body ?? {})));
  Future<Map<String, dynamic>> patch(String path, Map<String, dynamic> body) => AppConfig.demo
      ? DemoBackend.instance.handle('PATCH', path, body)
      : _send(() => _c.patch(_u(path), headers: _headers, body: jsonEncode(body)));
  Future<Map<String, dynamic>> delete(String path) => AppConfig.demo
      ? DemoBackend.instance.handle('DELETE', path, null)
      : _send(() => _c.delete(_u(path), headers: _headers));

  /// Multipart upload (photo, voice recording).
  Future<Map<String, dynamic>> postFile(String path, String field, String filePath, [Map<String, String>? fields]) {
    return _send(() async {
      final req = http.MultipartRequest('POST', _u(path));
      if (token != null) req.headers['Authorization'] = 'Bearer $token';
      if (fields != null) req.fields.addAll(fields);
      req.files.add(await http.MultipartFile.fromPath(field, filePath, contentType: _mime(filePath)));
      return http.Response.fromStream(await _c.send(req));
    });
  }

  static MediaType? _mime(String p) {
    final e = p.split('.').last.toLowerCase();
    return switch (e) {
      'jpg' || 'jpeg' => MediaType('image', 'jpeg'),
      'png' => MediaType('image', 'png'),
      'webp' => MediaType('image', 'webp'),
      'm4a' => MediaType('audio', 'mp4'),
      _ => null,
    };
  }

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
