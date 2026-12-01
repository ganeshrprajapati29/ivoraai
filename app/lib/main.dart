import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
import 'config.dart';
import 'services/app_state.dart';
import 'services/notifications.dart';
import 'theme.dart';
import 'screens/splash_screen.dart';
import 'screens/welcome_screen.dart';
import 'screens/name_screen.dart';
import 'screens/home_shell.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(const SystemUiOverlayStyle(
    statusBarColor: Colors.transparent,
    statusBarIconBrightness: Brightness.dark,
    systemNavigationBarColor: Colors.white,
    systemNavigationBarIconBrightness: Brightness.dark,
  ));
  final state = AppState();
  Notifications.instance.onOpen = state.openLink;
  Notifications.instance.init();
  state.boot();
  runApp(ChangeNotifierProvider.value(value: state, child: const IvoraApp()));
}

class IvoraApp extends StatelessWidget {
  const IvoraApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Ivora AI',
      debugShowCheckedModeBanner: false,
      theme: buildTheme(),
      home: const RootGate(),
    );
  }
}

/// Decides which flow to show: splash → login → name + tutor + video welcome → home.
class RootGate extends StatelessWidget {
  const RootGate({super.key});

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    if (s.booting) return const SplashScreen();
    if (s.maintenance) return MaintenanceScreen(message: s.maintenanceMessage, onRetry: s.loadAppConfig);
    if (_older(AppConfig.appVersion, s.minAppVersion)) {
      return MaintenanceScreen(
        title: 'Time to update',
        message: 'A new version of Ivora AI is ready with new features. Please update the app to continue.',
        onRetry: s.loadAppConfig,
      );
    }
    if (!s.loggedIn) return const WelcomeScreen();
    if (!(s.user?.onboarded ?? false)) return const NameScreen();
    return const HomeShell();
  }
}


/// Shown while the admin panel has maintenance mode on.
/// true when version [a] is lower than [b] ("1.0.9" < "1.1.0").
bool _older(String a, String b) {
  List<int> p(String v) => v.split('.').map((x) => int.tryParse(x.replaceAll(RegExp(r'[^0-9]'), '')) ?? 0).toList();
  final x = p(a), y = p(b);
  for (var i = 0; i < 3; i++) {
    final m = i < x.length ? x[i] : 0, n = i < y.length ? y[i] : 0;
    if (m != n) return m < n;
  }
  return false;
}

class MaintenanceScreen extends StatelessWidget {
  final String message;
  final String title;
  final Future<void> Function() onRetry;
  const MaintenanceScreen({super.key, required this.message, required this.onRetry, this.title = 'We\'ll be right back'});
  @override
  Widget build(BuildContext context) => Scaffold(
        body: SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(28),
            child: Column(children: [
              const Spacer(),
              Image.asset('assets/illus/ai_tutor.webp', height: 150),
              const SizedBox(height: 24),
              Text(title, style: Theme.of(context).textTheme.headlineMedium, textAlign: TextAlign.center),
              const SizedBox(height: 10),
              Text(message, textAlign: TextAlign.center, style: Theme.of(context).textTheme.bodyLarge),
              const Spacer(),
              FilledButton(onPressed: onRetry, child: const Text('Try again')),
            ]),
          ),
        ),
      );
}
