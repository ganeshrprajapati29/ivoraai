// Runs inside the backend container: starts one short Simli Auto session with the live server settings
// and prints the raw Simli response (room link + warnings). Used by the "Probe Simli call" workflow.
const mongoose = require('mongoose');
const { config } = require('./src/config');
(async () => {
  await mongoose.connect(config.mongoUri);
  if (process.argv[2] === 'transcript') {
    await require('./src/services/keys').loadKeys();
    const r = await fetch(`${config.simli.apiUrl}/auto/transcript/${process.argv[3]}`, { headers: { 'api-key': config.simli.apiKey, 'x-simli-api-key': config.simli.apiKey } });
    console.log('TRANSCRIPT ' + r.status + ' ' + (await r.text()).slice(0, 3000));
    process.exit(0);
  }
  await require('./src/services/keys').loadKeys();
  await require('./src/services/settings').reloadSettings();
  const t = require('./src/services/tutors').getTutor(process.argv[2] || 'meera');
  if (!process.argv[3] && !process.argv[4]) {
    // Exactly what a real app call sends
    const r = await require('./src/services/simliAuto').startAutoSession({
      faceId: process.env.PROBE_FACE || t.simliAutoFaceId, voiceId: t.simliVoiceId,
      systemPrompt: `You are ${t.name}, a friendly Indian English teacher. Keep every reply to one short sentence.`,
      firstMessage: `Hello! I am ${t.name} from Ivora AI. Can you hear me clearly?`, maxSessionLength: 90,
    });
    console.log('STATUS=200 (server code path)');
    console.log('ROOM_JSON=' + JSON.stringify(r));
    process.exit(0);
  }
  const s = require('./src/services/settings').settingsNow().simliAuto || {};
  const body = {
    faceId: process.env.PROBE_FACE || t.simliAutoFaceId, ttsProvider: s.ttsProvider || 'Cartesia', ttsModel: process.argv[4] || ((s.ttsProvider || 'Cartesia') !== 'Cartesia' && s.ttsModel) || 'none', voiceId: process.argv[3] || t.simliVoiceId,
    systemPrompt: `You are ${t.name}, a friendly Indian English teacher. Keep every reply to one short sentence.`,
    firstMessage: `Hello! I am ${t.name} from Ivora AI. Can you hear me clearly?`,
    maxSessionLength: 90, maxIdleTime: 60, language: s.language || 'en', createTranscript: true, model: s.model,
  };
  for (const k of Object.keys(body)) if (body[k] === 'none') delete body[k];
  if (process.env.PROBE_DROP) for (const k of process.env.PROBE_DROP.split(',')) delete body[k];
  console.log('REQUEST=' + JSON.stringify({ ...body, systemPrompt: '…' }));
  const r = await fetch(`${config.simli.apiUrl}/auto/start/configurable`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-simli-api-key': config.simli.apiKey || '' }, body: JSON.stringify(body),
  });
  const txt = await r.text();
  console.log('STATUS=' + r.status);
  console.log('ROOM_JSON=' + txt.replace(/\n/g, ' '));
  process.exit(0);
})().catch((e) => { console.log('ERR ' + e.message); process.exit(1); });
