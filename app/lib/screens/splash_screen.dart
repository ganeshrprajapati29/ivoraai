import 'package:flutter/material.dart';
import '../widgets/common.dart';

class SplashScreen extends StatelessWidget {
  const SplashScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return const Scaffold(
      backgroundColor: Colors.white,
      body: Center(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          IvoraMark(size: 112),
          SizedBox(height: 22),
          IvoraWordmark(width: 200),
        ]),
      ),
    );
  }
}
