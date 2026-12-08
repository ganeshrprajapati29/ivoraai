// The AI tutors a learner can choose from. Each has a face (Simli or D-ID), a voice and a teaching style.
// Defaults are below and in .env; every field can be changed from the admin panel (settings.tutors.<id>).
//   Simli:  SIMLI_FACE_ID_<ID>  (falls back to SIMLI_FACE_ID)
//   D-ID:   DID_AGENT_ID_<ID>   (falls back to DID_AGENT_ID_FEMALE / DID_AGENT_ID_MALE by gender)
//           DID_VOICE_FEMALE / DID_VOICE_MALE — Microsoft Indian-English voices by default
const { config } = require('../config');
const { settingsNow } = require('./settings');

const env = process.env;
const base = [
  {
    id: 'ivora',
    name: 'Ivora',
    tagline: 'Warm, patient, your everyday coach',
    gender: 'female',
    get voice() { return env.TUTOR_VOICE_IVORA || 'marin'; },
    style: 'Warm, encouraging and patient. Celebrates small wins.',
    color: '#5B6BFF',
    get autoFace() { return env.SIMLI_FACE_FEMALE_1_ID || 'b9e5fba3-071a-4e35-896e-211c4d6eaa7b'; },
    get autoVoice() { return env.SIMLI_VOICE_FEMALE_1_ID || '3b554273-4299-48b9-9aaf-eefd438e3941'; }, // Cartesia "Indian Lady"
  },
  {
    id: 'meera',
    name: 'Meera',
    tagline: 'Friendly, explains in easy Hindi too',
    gender: 'female',
    get voice() { return env.TUTOR_VOICE_MEERA || 'shimmer'; },
    style: 'Like a kind elder sister. Explains in simple Hindi whenever the learner is confused, then switches back to English.',
    color: '#E0559B',
    get autoFace() { return env.SIMLI_FACE_FEMALE_2_ID || 'cace3ef7-a4c4-425d-a8cf-a5358eb0c427'; },
    get autoVoice() { return env.SIMLI_VOICE_FEMALE_2_ID || 'ff1bb1a9-c582-4570-9670-5f46169d0fc8'; }, // Cartesia "Indian Customer Support Lady"
  },
  {
    id: 'arjun',
    name: 'Arjun',
    tagline: 'Interview & office English expert',
    gender: 'male',
    get voice() { return env.TUTOR_VOICE_ARJUN || 'cedar'; },
    style: 'Confident corporate trainer. Focuses on professional English, interviews and workplace communication.',
    color: '#22A6D8',
    get autoFace() { return env.SIMLI_FACE_MALE_1_ID || 'dd10cb5a-d31d-4f12-b69f-6db3383c006e'; },
    get autoVoice() { return env.SIMLI_VOICE_ARJUN_ID || '7f423809-0011-4658-ba48-a411f5e516ba'; }, // Cartesia "Hindi Narrator Man" (Indian-accented English)
  },
  {
    id: 'kabir',
    name: 'Kabir',
    tagline: 'Fun, casual, talks like a friend',
    gender: 'male',
    get voice() { return env.TUTOR_VOICE_KABIR || 'verse'; },
    style: 'Energetic and funny, uses everyday slang and pop culture, keeps things light.',
    color: '#8B1CFF',
    get autoFace() { return env.SIMLI_FACE_MALE_2_ID || '7e74d6e7-d559-4394-bd56-4923a3ab75ad'; },
    get autoVoice() { return env.SIMLI_VOICE_KABIR_ID || 'ac7ee4fa-25db-420d-bfff-f590d740aeb2'; }, // Cartesia "Hindi Calm Man" (Indian-accented English)
  },
  {
    id: 'anaya',
    name: 'Anaya',
    tagline: 'Confidence & fluency coach — speak without fear',
    gender: 'female',
    get voice() { return env.TUTOR_VOICE_ANAYA || 'sage'; },
    style: 'Calm, confident and very encouraging. Helps shy learners speak in full sentences, builds fluency and confidence for small talk, presentations and daily life. Patiently corrects mistakes and makes the learner repeat until it sounds natural.',
    color: '#F2683C',
    get autoFace() { return env.SIMLI_FACE_ANAYA_ID || 'f8850b9f-422c-4f9e-a9ea-8d626f4d943a'; },
    get autoVoice() { return env.SIMLI_VOICE_ANAYA_ID || '3b554273-4299-48b9-9aaf-eefd438e3941'; }, // Cartesia "Indian Lady"
  },
];
const ids = base.map((t) => t.id);

function didDefaults(t) {
  const male = t.gender === 'male';
  return {
    didAgentId: env[`DID_AGENT_ID_${t.id.toUpperCase()}`] || (male ? env.DID_AGENT_ID_MALE : env.DID_AGENT_ID_FEMALE) || '',
    didVoice: env[`DID_VOICE_${t.id.toUpperCase()}`] || (male ? env.DID_VOICE_MALE || 'en-IN-PrabhatNeural' : env.DID_VOICE_FEMALE || 'en-IN-NeerjaNeural'),
  };
}

/** Full tutor config (defaults + .env + admin overrides). */
function resolve(t) {
  const s = settingsNow();
  const o = (s.tutors || {})[t.id] || {};
  const merged = {
    ...t,
    simliFaceId: env[`SIMLI_FACE_ID_${t.id.toUpperCase()}`] || config.simli.faceId || '',
    ...didDefaults(t),
    simliAutoFaceId: t.autoFace,
    simliVoiceId: t.autoVoice,
    enabled: true,
    provider: '',
    ...Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== null && v !== undefined)),
  };
  // Which face service: the tutor's own choice, else the app default; fall back to whatever is configured
  let provider = (merged.provider || s.avatar?.provider || 'simli').toLowerCase();
  const didReady = !!(env.DID_API_KEY && merged.didAgentId);
  const simliReady = !!(config.simli.apiKey && merged.simliFaceId);
  if (provider === 'did' && !didReady && simliReady) provider = 'simli';
  if (provider === 'simli' && !simliReady && didReady) provider = 'did';
  merged.provider = provider;
  // Call engine: Simli Auto (needs only the Simli key) or OpenAI Realtime + face
  let engine = (s.avatar?.engine || 'simli_auto').toLowerCase();
  if (provider === 'did') engine = 'realtime'; // D-ID speaks text from OpenAI
  if (engine === 'simli_auto' && !config.simli.apiKey && config.openai.apiKey) engine = 'realtime';
  merged.engine = engine;
  merged.faceId = merged.simliFaceId; // older code reads tutor.faceId
  return merged;
}

function getTutor(id) {
  const all = base.map(resolve);
  return all.find((x) => x.id === id && x.enabled !== false) || all.find((x) => x.enabled !== false) || all[0];
}

function allTutors() {
  return base.map(resolve);
}

function publicRoster() {
  return base
    .map(resolve)
    .filter((t) => t.enabled !== false)
    .map(({ id, name, tagline, gender, color, provider }) => ({ id, name, tagline, gender, color, provider, ownFace: true }));
}

module.exports = { getTutor, publicRoster, allTutors, roster: base, tutorIds: ids };
