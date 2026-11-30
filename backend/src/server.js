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
app.use('/api/billing/webhook', express.raw({ type: '*/*', limit: '1mb' })); // Razorpay needs the raw body
app.use(express.json({ limit: '1mb' }));

app.get('/health', async (req, res) => {
  const providers = require('./services/providers');
  const ai = req.query.deep === '1' && (await cache.hit('health:deep', 60)) <= 3 ? await providers.deepCheck() : providers.status();
  res.json({
    ok: true,
    name: 'ivora-ai',
    version: process.env.APP_VERSION || 'dev',
    openai: ai.openai,
    simli: ai.simli,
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
app.use('/static', express.static(path.join(__dirname, '..', 'public'), { maxAge: '1h' }));
app.use('/media', express.static(UPLOAD_DIR, { maxAge: '30d', fallthrough: false }));
app.use(mediaRoutes); // /api/voice/*, /api/me/photo, /certificates/:code

app.use('/api/auth', authRoutes);
app.use('/api', billingRoutes);
app.use('/api', learnRoutes);
app.use('/api', callRoutes); // has the public /api/scenarios, so it goes before the auth-only user routes
app.use('/api', engageRoutes);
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
