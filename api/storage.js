import { Redis } from '@upstash/redis';

const redis = Redis.fromEnv();

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    if (req.method === 'GET') {
      const { key, keys } = req.query;

      // Read several keys in one round trip: /api/storage?keys=["a","b"]
      if (keys) {
        // keys may be a JSON array (preferred) or a comma separated list
        let list;
        try { list = JSON.parse(keys); } catch (e) { list = null; }
        if (!Array.isArray(list)) list = String(keys).split(',');
        list = list.map(k => String(k).trim()).filter(Boolean).slice(0, 200);
        if (!list.length) return res.status(400).json({ error: 'Missing keys' });
        const vals = await redis.mget(...list);
        const values = {};
        list.forEach((k, i) => { values[k] = vals[i] === undefined || vals[i] === null ? null : vals[i]; });
        return res.status(200).json({ values });
      }

      if (!key) return res.status(400).json({ error: 'Missing key' });
      const value = await redis.get(key);
      return res.status(200).json({ value: value || null });
    }

    if (req.method === 'POST') {
      const { key, value } = req.body;
      if (!key) return res.status(400).json({ error: 'Missing key' });
      if (value === null || value === undefined) {
        await redis.del(key);
      } else {
        await redis.set(key, JSON.stringify(value));
      }
      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    console.error('Redis error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
