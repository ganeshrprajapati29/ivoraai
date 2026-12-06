const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { requireAuth } = require('../middleware/auth');
const { asyncH } = require('../utils');
const cache = require('../cache');
const { filePath, publicUrl } = require('../storage');
const voice = require('../services/voice');
const { Certificate } = require('../models/Learning');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024 } });

function bad(res, msg, code = 400) {
  return res.status(code).json({ error: msg });
}

// POST /api/voice/say { text, slow } → { url } (mp3 of Ivora speaking; cached on the VPS)
router.post(
  '/api/voice/say',
  requireAuth,
  asyncH(async (req, res) => {
    const text = String(req.body?.text || '').trim();
    if (!text) return bad(res, 'Nothing to say');
    if ((await cache.hit(`tts:${req.user._id}`, 60)) > 40) return bad(res, 'Please slow down a little', 429);
    const url = await voice.speak(text, { slow: !!req.body?.slow, tutorId: String(req.body?.tutorId || '') });
    res.json({ url });
  })
);

// POST /api/voice/compare { expected, heard } → word-by-word score (heard comes from the phone's speech recognition)
router.post(
  '/api/voice/compare',
  requireAuth,
  asyncH(async (req, res) => {
    const expected = String(req.body?.expected || '').slice(0, 400);
    const heard = String(req.body?.heard || '').slice(0, 600);
    if (!heard.trim()) return bad(res, 'I could not hear you. Please try again.');
    res.json(expected ? voice.compare(expected, heard) : { heard, score: null, words: [] });
  })
);

// POST /api/voice/check  multipart: audio file + expected → word-by-word score
router.post(
  '/api/voice/check',
  requireAuth,
  upload.single('audio'),
  asyncH(async (req, res) => {
    if (!req.file) return bad(res, 'No recording received');
    const expected = String(req.body?.expected || '').slice(0, 400);
    if ((await cache.hit(`stt:${req.user._id}`, 60)) > 20) return bad(res, 'Please slow down a little', 429);
    const heard = await voice.transcribe(req.file.buffer, req.file.originalname || 'speech.m4a', req.file.mimetype);
    res.json(expected ? voice.compare(expected, heard) : { heard, score: null, words: [] });
  })
);

// POST /api/me/photo  multipart: photo
router.post(
  '/api/me/photo',
  requireAuth,
  upload.single('photo'),
  asyncH(async (req, res) => {
    const f = req.file;
    if (!f) return bad(res, 'No photo received');
    const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[f.mimetype];
    if (!ext) return bad(res, 'Please choose a JPG, PNG or WebP photo');
    const name = `${req.user._id}-${Date.now()}.${ext}`;
    fs.writeFileSync(filePath('avatars', name), f.buffer);
    // remove the old one
    if (req.user.photoUrl?.startsWith('/media/avatars/')) {
      const old = filePath('avatars', path.basename(req.user.photoUrl));
      fs.promises.unlink(old).catch(() => {});
    }
    req.user.photoUrl = publicUrl('avatars', name);
    await req.user.save();
    res.json({ user: req.user.toPublic() });
  })
);

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// GET /certificates/:code — public, shareable certificate page
router.get(
  '/certificates/:code',
  asyncH(async (req, res) => {
    const c = await Certificate.findOne({ code: String(req.params.code).toUpperCase() }).lean();
    if (!c) return res.status(404).send('<h1 style="font-family:sans-serif">Certificate not found</h1>');
    if (c.revoked) return res.status(410).send('<h1 style="font-family:sans-serif">This certificate has been revoked</h1>');
    const date = new Date(c.issuedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Ivora AI Certificate — ${esc(c.learnerName)}</title>
<meta property="og:title" content="${esc(c.learnerName)} completed “${esc(c.title)}” on Ivora AI">
<link href="https://fonts.googleapis.com/css2?family=Lexend:wght@400;500;600&display=swap" rel="stylesheet">
<style>
:root{--ink:#141632;--slate:#6b6f8e;--line:#e3e6f5}
*{box-sizing:border-box}body{margin:0;background:#f4f6ff;font-family:Lexend,system-ui,sans-serif;color:var(--ink);display:grid;place-items:center;min-height:100vh;padding:16px}
.c{width:100%;max-width:760px;background:#fff;border-radius:24px;padding:44px 36px;position:relative;overflow:hidden;box-shadow:0 20px 60px rgba(20,22,50,.08);text-align:center}
.c:before{content:"";position:absolute;inset:0 0 auto 0;height:8px;background:linear-gradient(90deg,#22c8ff,#5b6bff 45%,#8b1cff)}
.logo{width:150px;margin:0 auto 26px}
.k{color:var(--slate);font-size:15px;margin:0}
h1{font-size:clamp(28px,6vw,42px);font-weight:600;margin:10px 0 8px;letter-spacing:-.02em}
.t{font-size:18px;margin:0 0 4px}.t b{font-weight:600}
.lv{color:var(--slate);margin:0 0 28px}
.row{display:flex;justify-content:center;gap:40px;border-top:1px solid var(--line);padding-top:22px;flex-wrap:wrap}
.row div{min-width:120px}.row span{display:block;color:var(--slate);font-size:13px}.row strong{font-weight:600;font-size:17px}
.seal{width:84px;height:84px;margin:0 auto 18px;border-radius:50%;padding:4px;background:linear-gradient(135deg,#22c8ff,#5b6bff,#8b1cff)}
.seal div{width:100%;height:100%;border-radius:50%;background:#fff url('/static/icon_a.png') center/56% no-repeat}
@media print{body{background:#fff}.c{box-shadow:none}}
</style></head><body>
<main class="c">
<img class="logo" src="/static/wordmark.png" alt="Ivora — Speak with Confidence">
<div class="seal"><div></div></div>
<p class="k">This certifies that</p>
<h1>${esc(c.learnerName)}</h1>
<p class="t">completed the unit <b>“${esc(c.title)}”</b></p>
<p class="lv">${esc(c.levelTitle)} English speaking course</p>
<div class="row">
<div><span>Average score</span><strong>${esc(c.averageScore)}%</strong></div>
<div><span>Issued</span><strong>${esc(date)}</strong></div>
<div><span>Certificate ID</span><strong>${esc(c.code)}</strong></div>
</div>
</main></body></html>`);
  })
);

module.exports = router;
