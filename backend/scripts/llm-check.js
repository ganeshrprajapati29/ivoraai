// Read-only check run by the diagnose workflow inside the server: loads admin-console keys, asks each AI provider for one tiny reply.
const mongoose = require('mongoose');
const { config } = require('../src/config');
const keys = require('../src/services/keys');

(async () => {
  await mongoose.connect(config.mongoUri);
  await keys.loadKeys();
  const llm = require('../src/services/llm');
  if (process.env.GEMINI_API_KEY) {
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY }, signal: AbortSignal.timeout(15000) });
      const d = await r.json();
      const names = (d.models || []).map((m) => m.name.replace('models/', '')).filter((n) => /flash/.test(n) && !/image|tts|audio|live|embed/.test(n));
      console.log('gemini models:', r.status, names.join(' ').slice(0, 600));
      for (const m of ['gemini-flash-latest', 'gemini-flash-lite-latest', ...names.slice(0, 4)]) {
        const t0 = Date.now();
        try {
          const x = await fetch('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', {
            method: 'POST', headers: { Authorization: `Bearer ${process.env.GEMINI_API_KEY}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ model: m, messages: [{ role: 'user', content: 'Say hi' }], max_tokens: 20 }), signal: AbortSignal.timeout(20000),
          });
          const j = await x.text();
          console.log(`  ${m}: ${x.status} ${Date.now() - t0}ms ${j.slice(0, 120).replace(/\s+/g, ' ')}`);
        } catch (e) {
          console.log(`  ${m}: ${e.name} ${Date.now() - t0}ms`);
        }
      }
    } catch (e) {
      console.log('gemini list failed', e.message);
    }
  }
  console.log('providers:', llm.llmStatus().providers.map((p) => `${p.id}(${p.model})`).join(', ') || 'none');
  const t = Date.now();
  try {
    const r = await llm.chat({ user: 'Reply with this JSON only: {"ok": true}', json: true, timeoutMs: 20000, fast: true });
    console.log('LLM OK', JSON.stringify(r), 'via', JSON.stringify(llm.llmStatus().lastUsed), `${Date.now() - t}ms`);
  } catch (e) {
    console.log('LLM FAIL', e.message);
  }
  try {
    const t1 = Date.now();
    const v = await require('../src/services/voice').speak(`Quick voice check ${Date.now()}`, { tutorId: 'arjun' });
    const size = Buffer.isBuffer(v) ? v.length : v?.audio?.length || v?.buffer?.length || JSON.stringify(v || '').length;
    console.log('TTS OK', typeof v, size, `${Date.now() - t1}ms`);
  } catch (e) {
    console.log('TTS FAIL', e.message);
  }
  try {
    const t2 = Date.now();
    const { createRealtimeClientSecret } = require('../src/services/openai');
    const r = await createRealtimeClientSecret({ user: { name: 'Test', level: 'beginner', nativeLanguage: 'Hindi', interests: [] }, scenario: { id: 'free_talk', title: 'Free talk', brief: '' }, safetyId: 'diag' });
    console.log('REALTIME OK', String(r?.value || r?.client_secret?.value || r?.token || JSON.stringify(r)).slice(0, 6) + '…', `${Date.now() - t2}ms`);
  } catch (e) {
    console.log('REALTIME FAIL', e.message);
  }
  process.exit(0);
})();
