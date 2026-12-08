import { Redis } from '@upstash/redis';

const redis = Redis.fromEnv();

// ─────────────────────────────────────────────────────────────────────────────
// Line + score puller for the bowl pool.
//
// Pulls every postseason game from ESPN's public scoreboard feed. ESPN's odds
// on that feed are DraftKings lines, so this is "DraftKings via ESPN".
//
// LINE RULE: a game's line floats (it is refreshed on every pull) until
// 12:00 AM Pacific on the day of the game. The first pull at or after that
// moment locks the line for good. A locked line is never touched again by
// this code. The commissioner can still override any line by hand in the app.
//
// Who calls this:
//   1. A Vercel cron job once a night at midnight Pacific (see vercel.json).
//   2. The site itself, every time someone has it open (throttled below).
//   3. The commissioner's "PULL LINES & SCORES NOW" button (?force=1).
// ─────────────────────────────────────────────────────────────────────────────

// Keep these two in step with src/App.jsx.
const NS = 'bowl26';
const POOL_TZ = 'America/Los_Angeles';

const ESPN_URL =
  'https://site.api.espn.com/apis/site/v2/sports/football/college-football/scoreboard?dates=2026&seasontype=3&limit=200';

// Games that are in the pool but are not postseason games, so they are missing from the
// feed above. Each entry is the ESPN scoreboard for that day plus the game IDs to keep from it.
const EXTRA_FEEDS = [
  { // Army-Navy Game, Dec 12, 2026
    url: 'https://site.api.espn.com/apis/site/v2/sports/football/college-football/scoreboard?dates=20261212&groups=80&limit=200',
    ids: ['401862844'],
  },
];

const MIN = 60 * 1000;
const IDLE_THROTTLE = 5 * MIN; // nothing going on: pull at most every 5 minutes
const BUSY_THROTTLE = 1 * MIN; // game in progress or a line waiting to lock
const FRESH_LOCK_WINDOW = 90 * MIN; // how long after midnight a fresh pull still counts as "the midnight line"

// ── time zone helpers ────────────────────────────────────────────────────────
function tzParts(ms, tz) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(new Date(ms));
  const p = {};
  for (const x of parts) if (x.type !== 'literal') p[x.type] = Number(x.value);
  return p;
}
// UTC timestamp of 12:00 AM (pool time zone) on the calendar day the game is played.
export function lineLockAt(dateIso, tz = POOL_TZ) {
  const ms = new Date(dateIso).getTime();
  if (isNaN(ms)) return null;
  const p = tzParts(ms, tz);
  const guess = Date.UTC(p.year, p.month - 1, p.day);
  const g = tzParts(guess, tz);
  const offset = Date.UTC(g.year, g.month - 1, g.day, g.hour, g.minute, g.second) - guess;
  return guess - offset;
}

// ── ESPN parsing ─────────────────────────────────────────────────────────────
function num(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : parseFloat(String(v).replace(/[^0-9.+-]/g, ''));
  return isNaN(n) ? null : n;
}

// Returns { spread, total, provider, details } or null.
// spread is from the HOME team's side (negative = home team favored).
export function parseOdds(comp) {
  const list = Array.isArray(comp && comp.odds) ? comp.odds.filter(Boolean) : [];
  const o = list.find(x => x.spread != null || x.overUnder != null || x.pointSpread || x.total);
  if (!o) return null;

  let spread = null;
  const homeLine = o.pointSpread && o.pointSpread.home && o.pointSpread.home.close && o.pointSpread.home.close.line;
  if (homeLine != null && homeLine !== '') {
    spread = /^(pk|pick|even|ev)$/i.test(String(homeLine).trim()) ? 0 : num(homeLine);
  }
  if (spread === null && typeof o.spread === 'number') spread = o.spread;
  if (spread === null && typeof o.details === 'string' && /even|pick|pk/i.test(o.details)) spread = 0;

  let total = typeof o.overUnder === 'number' ? o.overUnder : null;
  if (total === null) {
    const overLine = o.total && o.total.over && o.total.over.close && o.total.over.close.line;
    total = num(overLine);
  }

  if (spread === null && total === null) return null;
  return {
    spread,
    total,
    provider: (o.provider && (o.provider.displayName || o.provider.name)) || 'ESPN',
    details: o.details || '',
  };
}

function parseTeam(c) {
  const t = (c && c.team) || {};
  const idNum = Number(t.id);
  const known = t.id != null && !isNaN(idNum) && idNum > 0;
  const rank = c && c.curatedRank && Number(c.curatedRank.current);
  return {
    id: known ? String(t.id) : null,
    name: known ? (t.location || t.shortDisplayName || t.displayName || 'TBD') : 'TBD',
    abbr: known ? (t.abbreviation || '') : 'TBD',
    rank: rank && rank > 0 && rank <= 25 ? rank : null,
  };
}

export function parseEvent(e) {
  const comp = (e.competitions && e.competitions[0]) || {};
  const comps = comp.competitors || [];
  const awayC = comps.find(c => c.homeAway === 'away') || comps[1] || {};
  const homeC = comps.find(c => c.homeAway === 'home') || comps[0] || {};
  const type = (e.status && e.status.type) || {};
  const state = type.state || 'pre'; // pre | in | post
  const final = state === 'post' && type.completed === true;
  const venue = comp.venue || {};
  const city = venue.address && venue.address.city;
  return {
    id: String(e.id),
    date: e.date,
    bowl: ((comp.notes || []).map(n => n && n.headline).filter(Boolean)[0]) || e.name || '',
    tv: comp.broadcast || '',
    venue: [venue.fullName, city].filter(Boolean).join(', '),
    neutral: comp.neutralSite !== false,
    away: parseTeam(awayC),
    home: parseTeam(homeC),
    state,
    final,
    statusName: type.name || '',
    statusDetail: type.shortDetail || type.detail || '',
    awayScore: state === 'pre' ? null : num(awayC.score),
    homeScore: state === 'pre' ? null : num(homeC.score),
    odds: state === 'pre' ? parseOdds(comp) : null,
  };
}

const complete = l => !!l && l.spread != null && l.total != null;

// Decide what a game's stored line should be after this pull.
export function nextLine(prevLine, freshOdds, lockAt, now) {
  if (prevLine && prevLine.final) return prevLine; // locked lines never move
  const fresh = freshOdds ? { ...freshOdds, pulledAt: now, final: false } : null;

  if (lockAt === null || now < lockAt) return fresh || prevLine || null; // still floating

  // At or past midnight on game day: lock it.
  const inWindow = now - lockAt <= FRESH_LOCK_WINDOW;
  if (complete(fresh) && (inWindow || !complete(prevLine))) {
    return { ...fresh, final: true, finalAt: now };
  }
  if (complete(prevLine)) return { ...prevLine, final: true, finalAt: now };
  return fresh || prevLine || null; // no usable line yet, keep trying
}

export function mergeGames(stored, events, now) {
  const games = { ...(stored || {}) };
  for (const e of events) {
    let g;
    try { g = parseEvent(e); } catch (err) { continue; }
    if (!g.id || !g.date) continue;
    const prev = games[g.id] || {};
    const lockAt = lineLockAt(g.date);
    const { odds, ...rest } = g;
    games[g.id] = { ...prev, ...rest, lockAt, line: nextLine(prev.line || null, odds, lockAt, now) };
  }
  return games;
}

// Is there a reason to pull more often than the idle rate?
function busy(games, now) {
  return Object.values(games || {}).some(g => {
    if (!g || !g.date) return false;
    const kick = new Date(g.date).getTime();
    const live = !g.final && now >= kick - 5 * MIN && now <= kick + 6 * 60 * MIN;
    const needsLock = g.lockAt && now >= g.lockAt && now < kick && !(g.line && g.line.final);
    return live || needsLock;
  });
}

async function fetchFeed(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { accept: 'application/json' } });
    if (!r.ok) throw new Error(`ESPN responded ${r.status}`);
    const j = await r.json();
    if (!j || !Array.isArray(j.events)) throw new Error('ESPN response had no events');
    return j.events;
  } finally {
    clearTimeout(timer);
  }
}

// The postseason feed must load. The extra feeds are best effort: if one fails,
// the games it covers simply keep whatever was stored for them last time.
async function fetchEspn() {
  const [main, ...extras] = await Promise.allSettled([
    fetchFeed(ESPN_URL),
    ...EXTRA_FEEDS.map(f => fetchFeed(f.url)),
  ]);
  if (main.status !== 'fulfilled') throw main.reason;
  const events = [...main.value];
  const seen = new Set(events.map(e => String(e.id)));
  extras.forEach((res, i) => {
    if (res.status !== 'fulfilled') { console.error('Extra feed failed:', res.reason); return; }
    for (const e of res.value) {
      const id = String(e.id);
      if (EXTRA_FEEDS[i].ids.includes(id) && !seen.has(id)) { events.push(e); seen.add(id); }
    }
  });
  return events;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const now = Date.now();
  const isCron = /vercel-cron/i.test(String((req.headers && req.headers['user-agent']) || ''));
  const force = isCron || (req.query && req.query.force === '1');

  let games = {};
  let meta = {};
  try {
    const [g, m] = await redis.mget(`${NS}:games`, `${NS}:meta`);
    games = g || {};
    meta = m || {};
  } catch (err) {
    console.error('Redis read error:', err);
    return res.status(500).json({ ok: false, error: 'Storage unavailable' });
  }

  const throttle = busy(games, now) ? BUSY_THROTTLE : IDLE_THROTTLE;
  if (!force && meta.lastAttempt && now - meta.lastAttempt < throttle) {
    return res.status(200).json({ ok: true, skipped: true, games, meta });
  }

  try {
    const events = await fetchEspn();
    games = mergeGames(games, events, now);
    meta = { lastAttempt: now, lastSync: now, lastError: null, count: events.length, source: 'ESPN (DraftKings)' };
    await redis.set(`${NS}:games`, JSON.stringify(games));
    await redis.set(`${NS}:meta`, JSON.stringify(meta));
    return res.status(200).json({ ok: true, games, meta });
  } catch (err) {
    console.error('Sync error:', err);
    meta = { ...meta, lastAttempt: now, lastError: String((err && err.message) || err) };
    try { await redis.set(`${NS}:meta`, JSON.stringify(meta)); } catch (e2) { /* ignore */ }
    return res.status(200).json({ ok: false, error: meta.lastError, games, meta });
  }
}
