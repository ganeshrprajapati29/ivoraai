import 'package:flutter/material.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import 'package:share_plus/share_plus.dart';
import '../config.dart';
import '../models.dart';
import '../services/app_state.dart';
import '../theme.dart';
import '../widgets/media.dart';
import '../widgets/common.dart';

class CertificatesScreen extends StatefulWidget {
  const CertificatesScreen({super.key});
  @override
  State<CertificatesScreen> createState() => _CertificatesScreenState();
}

class _CertificatesScreenState extends State<CertificatesScreen> {
  List<CertificateItem>? _items;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final j = await context.read<AppState>().api.get('/api/learn/certificates');
      if (mounted) setState(() => _items = ((j['certificates'] as List?) ?? []).map((e) => CertificateItem.fromJson(e)).toList());
    } catch (e) {
      if (mounted) setState(() => _error = '$e');
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final items = _items;
    return Scaffold(
      appBar: AppBar(title: const Text('Certificates')),
      body: items == null
          ? Center(child: _error != null ? Text(_error!) : const CircularProgressIndicator())
          : items.isEmpty
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(32),
                    child: Column(mainAxisSize: MainAxisSize.min, children: [
                      const Illus('lesson', height: 130),
                      const SizedBox(height: 14),
                      Text('No certificates yet', style: t.titleLarge),
                      const SizedBox(height: 6),
                      Text('Finish all four lessons in a unit to earn one.',
                          textAlign: TextAlign.center, style: t.bodyMedium?.copyWith(color: IvoraColors.slate)),
                    ]),
                  ),
                )
              : ListView.separated(
                  padding: const EdgeInsets.all(20),
                  itemCount: items.length + 1,
                  separatorBuilder: (_, __) => const SizedBox(height: 12),
                  itemBuilder: (_, i) {
                    if (i == 0) {
                      return PhotoCard(
                        asset: Media.photo('certificate_hero'),
                        height: 150,
                        alignment: const Alignment(0, -.4),
                        child: Padding(
                          padding: const EdgeInsets.all(16),
                          child: Align(
                            alignment: Alignment.bottomLeft,
                            child: Text('${items.length} certificate${items.length == 1 ? '' : 's'} earned 🎓',
                                style: Theme.of(context).textTheme.titleLarge?.copyWith(color: Colors.white)),
                          ),
                        ),
                      );
                    }
                    final c = items[i - 1];
                    return Panel(
                      onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => CertificateView(code: c.code))),
                      child: Row(children: [
                        Container(
                          width: 52,
                          height: 52,
                          decoration: const BoxDecoration(shape: BoxShape.circle, color: IvoraColors.mist),
                          padding: const EdgeInsets.all(8),
                          child: const Icon3D('certificate', size: 36),
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Text(c.title, style: t.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
                            Text('${c.levelTitle}  ·  ${DateFormat('d MMM yyyy').format(c.issuedAt)}  ·  ${c.averageScore}%',
                                style: t.bodySmall),
                          ]),
                        ),
                        const Icon(Icons.chevron_right_rounded, color: IvoraColors.slate),
                      ]),
                    );
                  },
                ),
    );
  }
}

/// Shows the public certificate page and lets the learner share its link.
class CertificateView extends StatelessWidget {
  final String code;
  const CertificateView({super.key, required this.code});

  String get url => '${AppConfig.apiBaseUrl}/certificates/$code';

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Certificate'),
        actions: [
          IconButton(
            icon: const Icon(Icons.share_rounded),
            onPressed: () => Share.share('I just earned my Ivora AI English certificate! 🎉 $url'),
          ),
        ],
      ),
      body: InAppWebView(
        initialUrlRequest: URLRequest(url: WebUri(url)),
        initialSettings: InAppWebViewSettings(supportZoom: false, transparentBackground: true),
      ),
    );
  }
}
