const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { config, assertConfig } = require('./config');
const { connectDb } = require('./db');
const authRoutes = require('./routes/auth');
const { router: userRoutes } = require('./routes/user');
const callRoutes = require('./routes/calls');
const learnRoutes = require('./routes/learn');
const mediaRoutes = require('./routes/media');
const { router: billingRoutes } = require('./routes/billing');
const engageRoutes = require('./routes/engage');
const cache = require('./cache');
const { UPLOAD_DIR } = require('./storage');

assertConfig();

const app = express();
app.set('trust proxy', 1); // behind nginx / load balancer
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
app.use(cors());
app.use(require('compression')({ threshold: 1024 })); // smaller JSON/HTML → faster app on mobile data
app.use('/api/billing/webhook', express.raw({ type: '*/*', limit: '1mb' })); // Razorpay needs the raw body
app.use(express.json({ limit: '2mb' }));
const { getSettings } = require('./services/settings');
require('./services/keys'); // API keys saved in the admin console → process.env

// Website (ivoraai.io, www.ivoraai.io …) and admin panel (admin.ivoraai.io → /admin, also at ivoraai.io/admin)
const WEBSITE = path.join(__dirname, '..', 'website');
app.get('/', (req, res) => {
  const host = String(req.headers.host || '').toLowerCase();
  if (/^admin\./.test(host)) return res.redirect('/admin/');
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.sendFile(path.join(WEBSITE, 'index.html'));
});
app.use('/site', express.static(WEBSITE, { maxAge: '1d' }));

// App download: the store link from App settings, else the latest APK published to the server
const APK = () => require('./storage').filePath('downloads', 'ivora-ai.apk');
function apkInfo() {
  try {
    const st = require('fs').statSync(APK());
    let version = '';
    try { version = require('fs').readFileSync(APK() + '.version', 'utf8').trim(); } catch {}
    return { file: true, sizeMb: Math.round(st.size / 1048576), version, updatedAt: st.mtime };
  } catch {
    return { file: false };
  }
}
app.get('/download/info', async (req, res) => {
  const s = await getSettings();
  const url = s.app?.downloadUrl || '';
  const f = apkInfo();
  res.json({ available: !!url || f.file, store: !!url, version: f.version || '', sizeMb: f.sizeMb || 0, updatedAt: f.updatedAt || null });
});
app.get(['/download', '/download/ivora-ai.apk'], async (req, res) => {
  const s = await getSettings();
  const url = s.app?.downloadUrl || '';
  if (url && !/\/download\/?$/.test(url)) return res.redirect(url);
  const f = apkInfo();
  if (!f.file) return res.redirect('/#download');
  res.setHeader('Content-Type', 'application/vnd.android.package-archive');
  res.download(APK(), `IvoraAI${f.version ? '-v' + f.version : ''}.apk`);
});
app.use('/admin-api', require('./routes/admin'));
app.use('/admin', express.static(path.join(__dirname, '..', 'admin'), { index: 'index.html', maxAge: '5m' }));

// Public app config: features, announcement, limits — the app reads this on start
app.get('/api/app-config', async (req, res) => {
  const s = await getSettings();
  res.json({
    app: s.app,
    features: s.features,
    limits: { freeDailyMinutes: s.limits.freeDailyMinutes, premiumDailyMinutes: s.limits.premiumDailyMinutes },
    plans: (s.plans || []).filter((p) => p.active !== false && p.price > 0 && p.days > 0).map(({ id, title, days, price, note, badge }) => ({ id, title, days, price, note, badge })),
    referral: s.referral,
    tutors: require('./services/tutors').publicRoster(),
    options: require('./services/content').onboardingOptions(),
  });
});

// Public web pages (privacy, terms, about, refund…) — written in the admin console
const pageEsc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function miniMarkdown(md) {
  const inline = (t) => pageEsc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  let html = '';
  let inList = false;
  for (const line of String(md || '').split('\n')) {
    const l = line.trim();
    if (/^[-*] /.test(l)) {
      if (!inList) { html += '<ul>'; inList = true; }
      html += `<li>${inline(l.slice(2))}</li>`;
      continue;
    }
    if (inList) { html += '</ul>'; inList = false; }
    if (!l) continue;
    const h = l.match(/^(#{1,3}) (.*)$/);
    html += h ? `<h${h[1].length}>${inline(h[2])}</h${h[1].length}>` : `<p>${inline(l)}</p>`;
  }
  return html + (inList ? '</ul>' : '');
}
async function sendPage(slug, res, next) {
  try {
    const p = await require('./models/Content').Page.findOne({ slug, active: true }).lean();
    if (!p) return next();
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${pageEsc(p.title)} · Ivora AI</title>
<style>body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#141632;background:#fff;line-height:1.6}header{background:linear-gradient(120deg,#19C3FF,#8B1CFF);color:#fff;padding:28px 20px}header b{font-size:20px}main{max-width:760px;margin:0 auto;padding:24px 20px 60px}h1{font-size:28px;margin:.2em 0}h2{font-size:20px;margin-top:1.6em}li{margin:.3em 0}small{color:#6b7090}</style></head>
<body><header><b>Ivora AI</b></header><main>${miniMarkdown(p.body)}<p><small>Last updated ${new Date(p.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</small></p></main></body></html>`);
  } catch (e) {
    next(e);
  }
}
for (const slug of ['privacy', 'terms', 'about', 'refund']) app.get(`/${slug}`, (req, res, next) => sendPage(slug, res, next));
app.get('/p/:slug', (req, res, next) => sendPage(String(req.params.slug).toLowerCase(), res, next));

// Maintenance mode (switch in the admin panel)
app.use('/api', async (req, res, next) => {
  try {
    const s = await getSettings();
    if (s.app.maintenance && !req.path.startsWith('/app-config') && !req.path.startsWith('/billing/webhook')) {
      return res.status(503).json({ error: s.app.maintenanceMessage, code: 'MAINTENANCE' });
    }
  } catch {}
  next();
});

app.get('/health', async (req, res) => {
  const providers = require('./services/providers');
  const ai = req.query.deep === '1' && (await cache.hit('health:deep', 60)) <= 3 ? await providers.deepCheck() : providers.status();
  res.json({
    ok: true,
    name: 'ivora-ai',
    version: process.env.APP_VERSION || 'dev',
    openai: ai.openai,
    simli: ai.simli,
    did: ai.did || (process.env.DID_API_KEY ? 'ok' : 'not_configured'),
    push: require('./services/notify').pushEnabled(),
    payments: !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
    otp: config.otp.devMode ? 'dev-mode' : require('./services/whatsappOtp').configProblem() || 'ok',
    redis: cache.status(),
    db: require('mongoose').connection.readyState === 1,
    time: new Date().toISOString(),
  });
});

// The live avatar call page that the app opens in a WebView
app.get('/call', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(__dirname, '..', 'public', 'call.html'));
});
// ChatGPT/Gemini-style voice chat page (audio only) that the app opens in a WebView
app.get('/voice', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(__dirname, '..', 'public', 'voice.html'));
});
// Daily (room client for Simli Auto calls), served from our own server so the call page loads fast
app.get('/static/daily.js', (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=604800');
  res.sendFile(require.resolve('@daily-co/daily-js/dist/daily.js'));
});
app.use('/static', express.static(path.join(__dirname, '..', 'public'), { maxAge: '1h' }));
app.use('/media', express.static(UPLOAD_DIR, { maxAge: '30d', fallthrough: false }));
app.use(mediaRoutes); // /api/voice/*, /api/me/photo, /certificates/:code

app.use('/api/auth', authRoutes);
app.use('/api', require('./routes/content')); // public pages/FAQ first, then signed-in content + help desk
app.use('/api', billingRoutes);
app.use('/api', learnRoutes);
app.use('/api', callRoutes); // has the public /api/scenarios, so it goes before the auth-only user routes
app.use('/api', engageRoutes);
app.use('/api', require('./routes/chat'));
app.use('/api', require('./routes/quiz'));
app.use('/api', require('./routes/mistakes'));
app.use('/api', userRoutes);

app.use((req, res) => res.status(404).json({ error: 'Not found' }));
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.code !== 'AI_UNAVAILABLE') console.error('[error]', err);
  res
    .status(err.status || 500)
    .json({ error: err.expose ? err.message : 'Something went wrong. Please try again.', ...(err.code ? { code: err.code } : {}) });
});

if (require.main === module) {
  connectDb()
    .then(() => {
      require('./services/notify').startScheduler();
      app.listen(config.port, () => console.log(`[server] Ivora AI backend on :${config.port}`));
    })
    .catch((e) => {
      console.error('[db] connection failed', e.message);
      process.exit(1);
    });
}

module.exports = app;
