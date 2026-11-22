import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:timezone/data/latest_all.dart' as tzdata;
import 'package:timezone/timezone.dart' as tz;
import 'api.dart';

/// Phone notifications with sound:
///  • a daily practice reminder scheduled on the phone (works without any server/Firebase)
///  • Firebase push from the server (certificate, payment, streak…) when Firebase is configured
class Notifications {
  Notifications._();
  static final Notifications instance = Notifications._();

  final _local = FlutterLocalNotificationsPlugin();
  bool _ready = false;
  bool firebaseReady = false;

  /// Called when the user taps a notification. Receives the in-app link (e.g. "learn").
  ValueChanged<String>? onOpen;

  static const _channel = AndroidNotificationChannel(
    'ivora_alerts',
    'Ivora alerts',
    description: 'Practice reminders, streaks, certificates and payments',
    importance: Importance.high,
    playSound: true,
    enableVibration: true,
  );

  Future<void> init() async {
    if (_ready) return;
    _ready = true;
    try {
      tzdata.initializeTimeZones();
      tz.setLocalLocation(tz.getLocation('Asia/Kolkata'));
      await _local.initialize(
        const InitializationSettings(
          android: AndroidInitializationSettings('@mipmap/ic_launcher'),
          iOS: DarwinInitializationSettings(),
        ),
        onDidReceiveNotificationResponse: (r) => onOpen?.call(r.payload ?? ''),
      );
      await _local
          .resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>()
          ?.createNotificationChannel(_channel);
    } catch (e) {
      debugPrint('local notifications unavailable: $e');
    }
    try {
      await Firebase.initializeApp();
      firebaseReady = true;
      FirebaseMessaging.onMessage.listen((m) {
        // App is open: show it ourselves (with sound)
        final n = m.notification;
        if (n != null) show(n.title ?? 'Ivora', n.body ?? '', link: m.data['link'] ?? '');
      });
      FirebaseMessaging.onMessageOpenedApp.listen((m) => onOpen?.call(m.data['link'] ?? ''));
      final initial = await FirebaseMessaging.instance.getInitialMessage();
      if (initial != null) Future.delayed(const Duration(seconds: 2), () => onOpen?.call(initial.data['link'] ?? ''));
    } catch (e) {
      debugPrint('Firebase not configured: $e');
    }
  }

  /// Asks for permission (Android 13+/iOS), schedules the daily reminder and registers for push.
  Future<void> enable(Api api, {int hour = 19, int minute = 0}) async {
    await init();
    try {
      await _local
          .resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>()
          ?.requestNotificationsPermission();
      await _local
          .resolvePlatformSpecificImplementation<IOSFlutterLocalNotificationsPlugin>()
          ?.requestPermissions(alert: true, badge: true, sound: true);
      await scheduleDaily(hour: hour, minute: minute);
    } catch (e) {
      debugPrint('reminder scheduling failed: $e');
    }
    if (firebaseReady) {
      try {
        await FirebaseMessaging.instance.requestPermission();
        final token = await FirebaseMessaging.instance.getToken();
        if (token != null) await api.post('/api/me/fcm', {'token': token});
        FirebaseMessaging.instance.onTokenRefresh.listen((t) => api.post('/api/me/fcm', {'token': t}).catchError((_) => <String, dynamic>{}));
      } catch (e) {
        debugPrint('FCM token failed: $e');
      }
    }
  }

  Future<void> disable() async {
    await _local.cancelAll();
  }

  NotificationDetails get _details => NotificationDetails(
        android: AndroidNotificationDetails(
          _channel.id,
          _channel.name,
          channelDescription: _channel.description,
          importance: Importance.high,
          priority: Priority.high,
          playSound: true,
          color: const Color(0xFF5B6BFF),
        ),
        iOS: const DarwinNotificationDetails(presentSound: true, presentAlert: true, presentBadge: true),
      );

  Future<void> show(String title, String body, {String link = ''}) async {
    try {
      await _local.show(DateTime.now().millisecondsSinceEpoch ~/ 1000 % 100000, title, body, _details, payload: link);
    } catch (_) {}
  }

  Future<void> scheduleDaily({int hour = 19, int minute = 0}) async {
    await _local.cancel(7001);
    final now = tz.TZDateTime.now(tz.local);
    var at = tz.TZDateTime(tz.local, now.year, now.month, now.day, hour, minute);
    if (at.isBefore(now)) at = at.add(const Duration(days: 1));
    await _local.zonedSchedule(
      7001,
      'Time for English with your tutor ☕',
      'A 5-minute practice keeps your streak alive. Tap to start!',
      at,
      _details,
      androidScheduleMode: AndroidScheduleMode.inexactAllowWhileIdle,
      matchDateTimeComponents: DateTimeComponents.time,
      payload: 'home',
    );
  }
}
