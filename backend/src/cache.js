// Redis-backed cache/counters with an in-memory fallback (so local dev works without Redis).
const Redis = require('ioredis');

let redis = null;
if (process.env.REDIS_URL) {
  redis = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 2, lazyConnect: false });
  redis.on('error', (e) => console.warn('[redis]', e.message));
  redis.on('ready', () => console.log('[redis] connected'));
}

const mem = new Map(); // key -> { v, exp }
const now = () => Date.now();

async function get(key) {
  if (redis) {
    try {
      const v = await redis.get(key);
      return v === null ? null : JSON.parse(v);
    } catch {
      /* fall through */
    }
  }
  const e = mem.get(key);
  if (!e) return null;
  if (e.exp && e.exp < now()) {
    mem.delete(key);
    return null;
  }
  return e.v;
}

async function set(key, value, ttlSeconds) {
  if (redis) {
    try {
      if (ttlSeconds) await redis.set(key, JSON.stringify(value), 'EX', ttlSeconds);
      else await redis.set(key, JSON.stringify(value));
      return;
    } catch {
      /* fall through */
    }
  }
  mem.set(key, { v: value, exp: ttlSeconds ? now() + ttlSeconds * 1000 : 0 });
}

async function del(key) {
  if (redis) {
    try {
      await redis.del(key);
    } catch {
      /* ignore */
    }
  }
  mem.delete(key);
}

/** Increments a counter that expires after `windowSeconds`. Returns the new count. */
async function hit(key, windowSeconds) {
  if (redis) {
    try {
      const n = await redis.incr(key);
      if (n === 1) await redis.expire(key, windowSeconds);
      return n;
    } catch {
      /* fall through */
    }
  }
  const e = mem.get(key);
  if (!e || (e.exp && e.exp < now())) {
    mem.set(key, { v: 1, exp: now() + windowSeconds * 1000 });
    return 1;
  }
  e.v += 1;
  return e.v;
}

function status() {
  return redis ? redis.status : 'memory';
}

module.exports = { get, set, del, hit, status };
