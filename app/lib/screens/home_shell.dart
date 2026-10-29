import 'package:flutter/material.dart';
import '../theme.dart';
import 'home_screen.dart';
import 'learn_screen.dart';
import 'progress_screen.dart';
import 'profile_screen.dart';

class HomeShell extends StatefulWidget {
  const HomeShell({super.key});
  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int _tab = 0;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: IndexedStack(index: _tab, children: [
        HomeScreen(onOpenLearn: () => setState(() => _tab = 1)),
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
          onDestinationSelected: (i) => setState(() => _tab = i),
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
