import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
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
    if (!s.loggedIn) return const WelcomeScreen();
    if (!(s.user?.onboarded ?? false)) return const NameScreen();
    return const HomeShell();
  }
}
