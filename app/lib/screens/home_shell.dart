import 'package:flutter/material.dart';
import '../theme.dart';
import 'home_screen.dart';
import 'learn_screen.dart';
import 'progress_screen.dart';
import 'profile_screen.dart';
import 'package:provider/provider.dart';
import '../services/app_state.dart';
import 'certificates_screen.dart';
import 'wallet_screen.dart';
import 'notifications_screen.dart';
import 'invite_screen.dart';
import 'voice_chat_screen.dart';
import 'vocab_screen.dart';
import 'leaderboard_screen.dart';
import 'content_screens.dart';
import 'paywall_screen.dart';
import 'plan_screen.dart';
import 'tutors_screen.dart';
import 'lesson_screen.dart';
import 'call_screen.dart';

class HomeShell extends StatefulWidget {
  const HomeShell({super.key});
  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int _tab = 0;

  /// Opens the screen a tapped notification points to.
  void _handleLink(String link) {
    final nav = Navigator.of(context);
    switch (link) {
      case 'learn':
        setState(() => _tab = 1);
      case 'progress':
        setState(() => _tab = 2);
      case 'home':
        setState(() => _tab = 0);
      case 'certificates':
        nav.push(MaterialPageRoute(builder: (_) => const CertificatesScreen()));
      case 'wallet':
        nav.push(MaterialPageRoute(builder: (_) => const WalletScreen()));
      case 'notifications':
        nav.push(MaterialPageRoute(builder: (_) => const NotificationsScreen()));
      case 'voice':
        nav.push(MaterialPageRoute(builder: (_) => const VoiceChatScreen()));
      case 'invite':
        nav.push(MaterialPageRoute(builder: (_) => const InviteScreen()));
      case 'vocab':
        nav.push(MaterialPageRoute(builder: (_) => const VocabScreen()));
      case 'leaderboard':
        nav.push(MaterialPageRoute(builder: (_) => const LeaderboardScreen()));
      case 'badges':
        nav.push(MaterialPageRoute(builder: (_) => const BadgesScreen()));
      case 'help':
        nav.push(MaterialPageRoute(builder: (_) => const HelpCenterScreen()));
      case 'premium':
        nav.push(MaterialPageRoute(builder: (_) => const PaywallScreen()));
      case 'plan':
        nav.push(MaterialPageRoute(builder: (_) => const PlanScreen()));
      case 'tutors':
        nav.push(MaterialPageRoute(builder: (_) => const TutorsScreen()));
      default:
        final i = link.indexOf(':');
        if (i < 0) break;
        final kind = link.substring(0, i);
        final arg = link.substring(i + 1);
        switch (kind) {
          case 'scenario':
            startScenarioCall(context, arg);
          case 'lesson':
            nav.push(MaterialPageRoute(builder: (_) => LessonScreen(lessonId: arg)));
          case 'page':
            nav.push(MaterialPageRoute(builder: (_) => ContentPageScreen(slug: arg)));
          case 'ticket':
            nav.push(MaterialPageRoute(builder: (_) => TicketScreen(id: arg)));
          case 'url':
            if (arg.startsWith('https://')) nav.push(MaterialPageRoute(builder: (_) => WebPageScreen(url: arg)));
          case 'voice':
            startVoiceChat(context, arg);
        }
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final link = s.pendingLink;
    if (link != null) {
      s.pendingLink = null;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _handleLink(link);
      });
    }
    return Scaffold(
      body: IndexedStack(index: _tab, children: [
        HomeScreen(onOpenLearn: () => setState(() => _tab = 1), onOpenProgress: () => setState(() => _tab = 2)),
        LearnScreen(key: ValueKey('learn${_tab == 1}')),
        ProgressScreen(key: ValueKey('progress${_tab == 2}')),
        const ProfileScreen(),
      ]),
      bottomNavigationBar: Container(
        decoration: const BoxDecoration(border: Border(top: BorderSide(color: IvoraColors.line))),
        child: NavigationBar(
          backgroundColor: IvoraColors.paper,
          surfaceTintColor: Colors.transparent,
          indicatorColor: IvoraColors.mistDeep,
          height: 68,
          selectedIndex: _tab,
          onDestinationSelected: (i) {
            setState(() => _tab = i);
            if (i == 0) context.read<AppState>().refreshHome();
          },
          destinations: const [
            NavigationDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home_rounded, color: IvoraColors.blue), label: 'Home'),
            NavigationDestination(icon: Icon(Icons.school_outlined), selectedIcon: Icon(Icons.school_rounded, color: IvoraColors.blue), label: 'Learn'),
            NavigationDestination(icon: Icon(Icons.insights_outlined), selectedIcon: Icon(Icons.insights_rounded, color: IvoraColors.blue), label: 'Progress'),
            NavigationDestination(icon: Icon(Icons.person_outline_rounded), selectedIcon: Icon(Icons.person_rounded, color: IvoraColors.blue), label: 'Profile'),
          ],
        ),
      ),
    );
  }
}
