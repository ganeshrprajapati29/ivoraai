// Runs inside the backend container: starts one short Simli Auto session with the live server settings
// and prints the raw Simli response (room link + warnings). Used by the "Probe Simli call" workflow.
const mongoose = require('mongoose');
const { config } = require('./src/config');
(async () => {
  await mongoose.connect(config.mongoUri);
  await require('./src/services/keys').loadKeys();
  await require('./src/services/settings').reloadSettings();
  const t = require('./src/services/tutors').getTutor(process.argv[2] || 'meera');
  const s = require('./src/services/settings').settingsNow().simliAuto || {};
  const body = {
    faceId: t.simliAutoFaceId, ttsProvider: s.ttsProvider || 'Cartesia', ttsModel: process.argv[4] || s.ttsModel, voiceId: process.argv[3] || t.simliVoiceId,
    systemPrompt: `You are ${t.name}, a friendly Indian English teacher. Keep every reply to one short sentence.`,
    firstMessage: `Hello! I am ${t.name} from Ivora AI. Can you hear me clearly?`,
    maxSessionLength: 90, maxIdleTime: 60, language: s.language || 'en', createTranscript: true, model: s.model,
  };
  console.log('REQUEST=' + JSON.stringify({ ...body, systemPrompt: '…' }));
  const r = await fetch(`${config.simli.apiUrl}/auto/start/configurable`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-simli-api-key': config.simli.apiKey || '' }, body: JSON.stringify(body),
  });
  const txt = await r.text();
  console.log('STATUS=' + r.status);
  console.log('ROOM_JSON=' + txt.replace(/\n/g, ' '));
  process.exit(0);
})().catch((e) => { console.log('ERR ' + e.message); process.exit(1); });
