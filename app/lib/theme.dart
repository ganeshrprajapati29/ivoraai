import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

/// Ivora brand tokens — taken from the Ivora logo (cyan → violet, navy tagline).
class IvoraColors {
  static const paper = Color(0xFFFFFFFF);
  static const mist = Color(0xFFF4F6FF); // soft cool surface
  static const mistDeep = Color(0xFFE9ECFB);
  static const line = Color(0xFFE3E6F5);
  static const ink = Color(0xFF141632); // logo tagline navy
  static const slate = Color(0xFF6B6F8E);
  static const cyan = Color(0xFF22C8FF);
  static const blue = Color(0xFF5B6BFF);
  static const violet = Color(0xFF8B1CFF);
  static const green = Color(0xFF19B37D);
  static const amber = Color(0xFFF5A524);
  static const red = Color(0xFFF0445A);

  // Legacy names used across screens
  static const text = ink;
  static const muted = slate;
  static const border = line;
  static const mint = green;
  static const coral = red;
  static const sun = amber;
  static const violetLight = blue;
  static const card = paper;
  static const inkSoft = mist;

  static const brand = LinearGradient(
    begin: Alignment.centerLeft,
    end: Alignment.centerRight,
    colors: [cyan, blue, violet],
    stops: [0, .45, 1],
  );
  static const brandDiagonal = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [cyan, blue, violet],
    stops: [0, .5, 1],
  );
  static const heroGradient = brandDiagonal;
}

TextTheme _type(TextTheme base) {
  final t = GoogleFonts.lexendTextTheme(base).apply(bodyColor: IvoraColors.ink, displayColor: IvoraColors.ink);
  return t.copyWith(
    headlineLarge: t.headlineLarge?.copyWith(fontSize: 30, fontWeight: FontWeight.w600, height: 1.15, letterSpacing: -.6),
    headlineMedium: t.headlineMedium?.copyWith(fontSize: 26, fontWeight: FontWeight.w600, height: 1.2, letterSpacing: -.4),
    titleLarge: t.titleLarge?.copyWith(fontSize: 19, fontWeight: FontWeight.w600, letterSpacing: -.2),
    titleMedium: t.titleMedium?.copyWith(fontSize: 16, fontWeight: FontWeight.w500),
    bodyLarge: t.bodyLarge?.copyWith(fontSize: 16, height: 1.5),
    bodyMedium: t.bodyMedium?.copyWith(fontSize: 14.5, height: 1.5),
    bodySmall: t.bodySmall?.copyWith(fontSize: 12.5, color: IvoraColors.slate),
  );
}

ThemeData buildTheme() {
  final base = ThemeData(brightness: Brightness.light, useMaterial3: true);
  final text = _type(base.textTheme);
  return base.copyWith(
    scaffoldBackgroundColor: IvoraColors.paper,
    colorScheme: const ColorScheme.light(
      primary: IvoraColors.blue,
      secondary: IvoraColors.violet,
      surface: IvoraColors.paper,
      error: IvoraColors.red,
      onSurface: IvoraColors.ink,
    ),
    textTheme: text,
    appBarTheme: AppBarTheme(
      backgroundColor: IvoraColors.paper,
      surfaceTintColor: Colors.transparent,
      foregroundColor: IvoraColors.ink,
      elevation: 0,
      centerTitle: false,
      titleTextStyle: text.titleLarge,
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(foregroundColor: IvoraColors.blue, textStyle: text.titleMedium),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: IvoraColors.mist,
      contentPadding: const EdgeInsets.symmetric(horizontal: 18, vertical: 18),
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
      enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
      focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14), borderSide: const BorderSide(color: IvoraColors.blue, width: 1.6)),
      hintStyle: const TextStyle(color: IvoraColors.slate),
    ),
    chipTheme: ChipThemeData(
      backgroundColor: IvoraColors.mist,
      selectedColor: IvoraColors.ink,
      labelStyle: text.titleMedium?.copyWith(fontSize: 14.5),
      secondaryLabelStyle: text.titleMedium?.copyWith(fontSize: 14.5, color: Colors.white),
      side: BorderSide.none,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(40)),
      checkmarkColor: Colors.white,
      showCheckmark: false,
    ),
    dividerTheme: const DividerThemeData(color: IvoraColors.line, thickness: 1, space: 1),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      backgroundColor: IvoraColors.ink,
      contentTextStyle: text.bodyMedium?.copyWith(color: Colors.white),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: IvoraColors.paper,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22)),
    ),
    bottomSheetTheme: const BottomSheetThemeData(backgroundColor: IvoraColors.paper, surfaceTintColor: Colors.transparent),
    progressIndicatorTheme: const ProgressIndicatorThemeData(color: IvoraColors.blue),
  );
}
