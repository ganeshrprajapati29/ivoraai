import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../models.dart';
import '../theme.dart';

/// Confidence Meter: five steps from Shy to Super, the current one highlighted.
class ConfidenceMeter extends StatelessWidget {
  final Confidence c;
  final bool compact;
  const ConfidenceMeter({super.key, required this.c, this.compact = false});

  static const icons = ['🙈', '🌱', '🙂', '💪', '🚀'];

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final levels = c.levels.length == 5 ? c.levels : const ['Shy', 'Improving', 'Good', 'Strong', 'Super'];
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Row(children: [
        Text(icons[c.index.clamp(0, 4)], style: TextStyle(fontSize: compact ? 20 : 26)),
        const SizedBox(width: 10),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('Confidence', style: t.bodySmall),
            Text(c.title, style: (compact ? t.titleMedium : t.titleLarge)?.copyWith(fontWeight: FontWeight.w600)),
          ]),
        ),
        if (c.nextTitle != null)
          Text('${c.pointsToGo} pts to ${c.nextTitle}', style: t.bodySmall)
        else
          Text('Top level!', style: t.bodySmall?.copyWith(color: IvoraColors.green)),
      ]),
      const SizedBox(height: 12),
      Row(
        children: List.generate(5, (i) {
          final filled = i <= c.index;
          return Expanded(
            child: AnimatedContainer(
              duration: Duration(milliseconds: 300 + i * 80),
              margin: EdgeInsets.only(right: i == 4 ? 0 : 5),
              height: compact ? 7 : 9,
              decoration: BoxDecoration(
                gradient: filled ? IvoraColors.brand : null,
                color: filled ? null : IvoraColors.mistDeep,
                borderRadius: BorderRadius.circular(8),
              ),
            ),
          );
        }),
      ),
      if (!compact) ...[
        const SizedBox(height: 6),
        Row(
          children: List.generate(
            5,
            (i) => Expanded(
              child: Text(levels[i],
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    fontSize: 11,
                    color: i == c.index ? IvoraColors.ink : IvoraColors.slate,
                    fontWeight: i == c.index ? FontWeight.w600 : FontWeight.w400,
                  )),
            ),
          ),
        ),
        if (c.hint.isNotEmpty) ...[
          const SizedBox(height: 12),
          Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Icon(Icons.tips_and_updates_outlined, size: 18, color: IvoraColors.blue),
            const SizedBox(width: 8),
            Expanded(child: Text(c.hint, style: t.bodyMedium?.copyWith(color: IvoraColors.slate))),
          ]),
        ],
      ],
    ]);
  }
}

/// Monday → Sunday dots: filled when the learner practised that day.
class WeekStrip extends StatelessWidget {
  final List<WeekDay> days;
  const WeekStrip({super.key, required this.days});

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: days.map((d) {
        final label = DateFormat('E').format(d.day).substring(0, 1);
        return Column(children: [
          Text(label,
              style: TextStyle(
                fontSize: 12,
                color: d.today ? IvoraColors.ink : IvoraColors.slate,
                fontWeight: d.today ? FontWeight.w600 : FontWeight.w400,
              )),
          const SizedBox(height: 6),
          Container(
            width: 34,
            height: 34,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              gradient: d.practised ? IvoraColors.brandDiagonal : null,
              color: d.practised ? null : (d.future ? IvoraColors.paper : IvoraColors.mist),
              border: d.today && !d.practised
                  ? Border.all(color: IvoraColors.blue, width: 2)
                  : d.future
                      ? Border.all(color: IvoraColors.line)
                      : null,
            ),
            child: d.practised ? const Icon(Icons.check_rounded, color: Colors.white, size: 18) : null,
          ),
        ]);
      }).toList(),
    );
  }
}

/// Small line chart of recent call scores.
class TrendLine extends StatelessWidget {
  final List<int> values;
  const TrendLine({super.key, required this.values});
  @override
  Widget build(BuildContext context) => CustomPaint(painter: _TrendPainter(values), size: Size.infinite);
}

class _TrendPainter extends CustomPainter {
  final List<int> v;
  _TrendPainter(this.v);
  @override
  void paint(Canvas canvas, Size size) {
    final grid = Paint()
      ..color = IvoraColors.line
      ..strokeWidth = 1;
    for (final y in [0.0, .5, 1.0]) {
      canvas.drawLine(Offset(0, size.height * y), Offset(size.width, size.height * y), grid);
    }
    if (v.length < 2) return;
    final pts = <Offset>[
      for (var i = 0; i < v.length; i++) Offset(size.width * i / (v.length - 1), size.height * (1 - v[i].clamp(0, 100) / 100)),
    ];
    final path = Path()..moveTo(pts.first.dx, pts.first.dy);
    for (var i = 1; i < pts.length; i++) {
      final a = pts[i - 1], b = pts[i];
      final mx = (a.dx + b.dx) / 2;
      path.cubicTo(mx, a.dy, mx, b.dy, b.dx, b.dy);
    }
    final fill = Path.from(path)
      ..lineTo(size.width, size.height)
      ..lineTo(0, size.height)
      ..close();
    canvas.drawPath(
      fill,
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [IvoraColors.blue.withValues(alpha: .18), IvoraColors.blue.withValues(alpha: 0)],
        ).createShader(Offset.zero & size),
    );
    canvas.drawPath(
      path,
      Paint()
        ..shader = IvoraColors.brand.createShader(Offset.zero & size)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 3
        ..strokeCap = StrokeCap.round,
    );
    canvas.drawCircle(pts.last, 5, Paint()..color = IvoraColors.violet);
    canvas.drawCircle(pts.last, 2.5, Paint()..color = Colors.white);
  }

  @override
  bool shouldRepaint(covariant _TrendPainter old) => old.v != v;
}
