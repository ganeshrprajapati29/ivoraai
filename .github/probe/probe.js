// Joins a Simli Auto room like the app does (Daily call object, fake microphone that speaks English)
// and reports participants, tracks, messages and how loud the tutor's audio really is.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const url = process.argv[2];
const wav = process.argv[3];
const page = `<!doctype html><html><body><video id=v autoplay playsinline muted style="width:320px"></video><audio id=a autoplay></audio>
<script src="https://unpkg.com/@daily-co/daily-js@0.95.0/dist/daily.js"></script>
<script>
const log = (...x) => console.log('[probe]', ...x.map((y) => typeof y === 'string' ? y : JSON.stringify(y)));
window.maxLevel = 0; window.levels = [];
const call = Daily.createCallObject({ audioSource: true, videoSource: false, subscribeToTracksAutomatically: true });
const sum = (p) => ({ id: p.session_id, name: p.user_name, local: p.local, owner: p.owner, tracks: Object.fromEntries(Object.entries(p.tracks || {}).map(([k, t]) => [k, t.state + (t.off ? ' off:' + JSON.stringify(t.off) : '') + (t.blocked ? ' blocked:' + JSON.stringify(t.blocked) : '')])) });
['joined-meeting','participant-joined','participant-left','left-meeting','error','nonfatal-error','camera-error','network-connection','active-speaker-change','track-stopped','participant-counts-updated'].forEach((e) => call.on(e, (d) => log(e, d && d.participant ? sum(d.participant) : d)));
call.on('participant-updated', (d) => { if (!d.participant.local) log('participant-updated', sum(d.participant)); });
call.on('app-message', (d) => log('app-message', JSON.stringify(d.data).slice(0, 300), 'from', d.fromId));
call.on('track-started', ({ participant, track, type }) => {
  log('track-started', { kind: track.kind, type, label: track.label, from: participant && participant.user_name, local: participant && participant.local, muted: track.muted, enabled: track.enabled });
  if (participant && !participant.local && track.kind === 'audio') {
    const a = document.getElementById('a'); a.srcObject = new MediaStream([track]); a.play().then(() => log('audio play ok')).catch((e) => log('audio play FAILED', e.message));
    const ctx = new AudioContext(); const src = ctx.createMediaStreamSource(new MediaStream([track])); const an = ctx.createAnalyser(); an.fftSize = 1024; src.connect(an);
    const buf = new Float32Array(an.fftSize);
    setInterval(() => { if (window.levels.length % 20 === 0) log('remote track', { enabled: track.enabled, muted: track.muted, state: track.readyState }); an.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v; const rms = Math.sqrt(s / buf.length); window.maxLevel = Math.max(window.maxLevel, rms); window.levels.push(+rms.toFixed(4)); }, 250);
  }
  if (participant && !participant.local && track.kind === 'video') { document.getElementById('v').srcObject = new MediaStream([track]); }
});
window.dailyMax = 0; window.dailyLoud = 0;
call.on('remote-participants-audio-level', (e) => { for (const v of Object.values(e.participantsAudioLevel || {})) { window.dailyMax = Math.max(window.dailyMax, v); if (v > 0.02) window.dailyLoud++; } });
window.go = async (u) => { try { await call.join({ url: u, userName: 'Probe', startVideoOff: true, startAudioOff: false }); log('JOINED', Object.values(call.participants()).map(sum)); try { await call.startRemoteParticipantsAudioLevelObserver(250); log('level observer on'); } catch (e) { log('observer failed', e.message); } } catch (e) { log('JOIN FAILED', e && (e.errorMsg || e.message || e)); } };
window.rtp = async () => { try { const st = await call.getNetworkStats(); return st.stats && st.stats.latest; } catch (e) { return String(e); } };
window.snap = () => Object.values(call.participants()).map(sum);
</script></body></html>`;
http.createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end(page); }).listen(5111, async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`, '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage();
  p.on('console', (m) => { const t = m.text(); if (t.startsWith('[probe]') || m.type() === 'error') console.log(t.slice(0, 600)); });
  await p.goto('http://127.0.0.1:5111/');
  const host = new URL(url).host;
  console.log('ROOM HOST', host);
  if (!/daily\.co$/.test(host)) {
    console.log('Not a Daily room: opening it as a page');
    await p.goto(url); await p.waitForTimeout(15000); await p.screenshot({ path: 'room.png' });
    console.log('MEDIA', await p.evaluate(() => [...document.querySelectorAll('audio,video,iframe,button')].map((e) => e.tagName + ':' + (e.textContent || e.src || '').slice(0, 60))));
    await b.close(); process.exit(0);
  }
  await p.evaluate((u) => window.go(u), url);
  for (const s of [5, 15, 30, 45]) { await p.waitForTimeout(s === 5 ? 5000 : s === 15 ? 10000 : 15000); console.log(`SNAPSHOT ${s}s`, JSON.stringify(await p.evaluate(() => window.snap()))); }
  await p.screenshot({ path: 'room.png' });
  console.log('DAILY REMOTE LEVEL', JSON.stringify(await p.evaluate(() => ({ max: window.dailyMax, loudSamples: window.dailyLoud }))));
  console.log('NETWORK', JSON.stringify(await p.evaluate(() => window.rtp())).slice(0, 400));
  const r = await p.evaluate(() => ({ max: window.maxLevel, samples: window.levels.length, loud: window.levels.filter((x) => x > 0.01).length, loudAt: window.levels.map((x, i) => x > 0.01 ? (i / 4).toFixed(1) + 's' : null).filter(Boolean) }));
  console.log('TUTOR AUDIO LEVEL', JSON.stringify(r));
  await b.close(); process.exit(0);
});
