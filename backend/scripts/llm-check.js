// Read-only check run by the diagnose workflow inside the server: loads admin-console keys, asks each AI provider for one tiny reply.
const mongoose = require('mongoose');
const { config } = require('../src/config');
const keys = require('../src/services/keys');

(async () => {
  await mongoose.connect(config.mongoUri);
  await keys.loadKeys();
  const llm = require('../src/services/llm');
  console.log('providers:', llm.llmStatus().providers.map((p) => `${p.id}(${p.model})`).join(', ') || 'none');
  const t = Date.now();
  try {
    const r = await llm.chat({ user: 'Reply with this JSON only: {"ok": true}', json: true, timeoutMs: 20000, fast: true });
    console.log('LLM OK', JSON.stringify(r), 'via', JSON.stringify(llm.llmStatus().lastUsed), `${Date.now() - t}ms`);
  } catch (e) {
    console.log('LLM FAIL', e.message);
  }
  process.exit(0);
})();
