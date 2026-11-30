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
    voice: env.TUTOR_VOICE_IVORA || 'marin',
    style: 'Warm, encouraging and patient. Celebrates small wins.',
    color: '#5B6BFF',
  },
  {
    id: 'meera',
    name: 'Meera',
    tagline: 'Friendly, explains in easy Hindi too',
    gender: 'female',
    voice: env.TUTOR_VOICE_MEERA || 'shimmer',
    style: 'Like a kind elder sister. Explains in simple Hindi whenever the learner is confused, then switches back to English.',
    color: '#E0559B',
  },
  {
    id: 'arjun',
    name: 'Arjun',
    tagline: 'Interview & office English expert',
    gender: 'male',
    voice: env.TUTOR_VOICE_ARJUN || 'cedar',
    style: 'Confident corporate trainer. Focuses on professional English, interviews and workplace communication.',
    color: '#22A6D8',
  },
  {
    id: 'kabir',
    name: 'Kabir',
    tagline: 'Fun, casual, talks like a friend',
    gender: 'male',
    voice: env.TUTOR_VOICE_KABIR || 'verse',
    style: 'Energetic and funny, uses everyday slang and pop culture, keeps things light.',
    color: '#8B1CFF',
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
