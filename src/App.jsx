import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { BOWLS, TEAM_COLORS } from "./bowls.js";
import { css } from "./styles.js";

// ─── Season settings ─────────────────────────────────────────────────────────
// NS is the storage namespace for this season. Changing it starts a brand new
// pool (no accounts, no picks) without touching any older season's data.
// Keep NS and POOL_TZ in step with api/sync.js.
const NS = "bowl26";
const POOL_TZ = "America/Los_Angeles"; // lines lock at 12:00 AM in this time zone on game day
const SEASON_LABEL = "Bowls 2026-27";
const COMMISSIONER_USER = "commissioner";
const PAYOUT_INFO = { buyIn: 30 }; // 3rd gets the buy-in back, the rest splits 55 / 25 / 20 (see payoutTable)
const K = {
  users: `${NS}:users`,
  games: `${NS}:games`,
  overrides: `${NS}:overrides`,
  chat: `${NS}:chat`,
  paid: `${NS}:paid`,
  picks: u => `${NS}:picks:${u}`,
};
const SIDES = ["away", "home", "over", "under"];

// ─── Storage ─────────────────────────────────────────────────────────────────
async function rawGet(k) {
  const r = await fetch(`/api/storage?key=${encodeURIComponent(k)}`);
  if (!r.ok) throw new Error(`storage ${r.status}`);
  const d = await r.json();
  return d.value || null;
}
const S = {
  async getShared(k) {
    try { return await rawGet(k); } catch { return null; }
  },
  // Reads several keys at once. Returns null (not an empty object) if the request failed,
  // so callers can tell "nothing stored" apart from "could not reach storage".
  async getMany(keys) {
    if (!keys.length) return {};
    try {
      const r = await fetch(`/api/storage?keys=${encodeURIComponent(JSON.stringify(keys))}`);
      const d = await r.json();
      if (r.ok && d && d.values) return d.values;
    } catch {}
    try {
      const out = {};
      for (const k of keys) out[k] = await rawGet(k);
      return out;
    } catch { return null; }
  },
  async setShared(k, v) {
    try {
      const r = await fetch("/api/storage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: k, value: v }),
      });
      return r.ok;
    } catch (e) { console.error(e); return false; }
  },
  // Asks the server to pull lines and scores (it throttles itself) and returns what it has.
  async sync(force) {
    try {
      const r = await fetch(`/api/sync${force ? "?force=1" : ""}`);
      const d = await r.json();
      return d && d.games ? d : null;
    } catch { return null; }
  },
};

// ─── Time helpers ────────────────────────────────────────────────────────────
const p2 = n => String(n).padStart(2, "0");
function tzParts(ms, tz) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(new Date(ms));
  const p = {};
  for (const x of parts) if (x.type !== "literal") p[x.type] = Number(x.value);
  return p;
}
// Calendar day of the game in the pool's time zone, e.g. "2026-12-23".
function dayKey(iso) {
  const p = tzParts(new Date(iso).getTime(), POOL_TZ);
  return `${p.year}-${p2(p.month)}-${p2(p.day)}`;
}
// 12:00 AM (pool time zone) on game day. This is when the line locks.
function lineLockAt(iso) {
  const p = tzParts(new Date(iso).getTime(), POOL_TZ);
  const guess = Date.UTC(p.year, p.month - 1, p.day);
  const g = tzParts(guess, POOL_TZ);
  return guess - (Date.UTC(g.year, g.month - 1, g.day, g.hour, g.minute, g.second) - guess);
}
function fmtDay(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" });
}
function fmtDayShort(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
}
// All times on the site are shown in Pacific time.
const PT_FMT = { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: POOL_TZ };
function fmtKick(iso) { return new Date(iso).toLocaleString("en-US", PT_FMT) + " PT"; }
function fmtWhen(ms) { return new Date(ms).toLocaleString("en-US", PT_FMT) + " PT"; }
function countdown(target, now) {
  const diff = target - now;
  if (diff <= 0) return { text: "KICKED OFF", urgent: false, warning: false };
  const d = Math.floor(diff / 86400000), h = Math.floor((diff % 86400000) / 3600000), m = Math.floor((diff % 3600000) / 60000), s = Math.floor((diff % 60000) / 1000);
  const urgent = diff < 3600000, warning = diff < 7200000;
  if (d > 0) return { text: `${d}d ${h}h ${p2(m)}m`, urgent: false, warning: false };
  if (h > 0) return { text: `${h}h ${p2(m)}m ${p2(s)}s`, urgent, warning };
  return { text: `${p2(m)}m ${p2(s)}s`, urgent: true, warning: true };
}
// Short "kicks off in" label without seconds, for the game cards.
function kickIn(target, now) {
  const diff = target - now; if (diff <= 0) return null;
  const h = Math.floor(diff / 3600000), m = Math.floor((diff % 3600000) / 60000);
  return { text: h >= 24 ? `in ${Math.floor(h / 24)}d ${h % 24}h` : h > 0 ? `in ${h}h ${p2(m)}m` : `in ${Math.max(m, 1)}m`, urgent: diff < 3600000, warning: diff < 7200000 };
}
function useNow(everyMs) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), everyMs); return () => clearInterval(i); }, [everyMs]);
  return now;
}

// ─── Game model ──────────────────────────────────────────────────────────────
// Every game on the site is built from three layers:
//   1. the built-in schedule (src/bowls.js)
//   2. live data pulled from ESPN by /api/sync (teams, kickoff, line, score)
//   3. anything the commissioner set by hand (line, score, result, exclude)
// The spread is always stored from the HOME (second listed) team's side.
const isNum = v => typeof v === "number" && !isNaN(v);
const TBD_TEAM = { id: null, name: "TBD", abbr: "TBD", rank: null };
const BASE = Object.fromEntries(BOWLS.map(b => [b.id, b]));

function gradeGame(g, o) {
  const r = {};
  if (g.final && isNum(g.awayScore) && isNum(g.homeScore)) {
    if (isNum(g.spread)) {
      const m = g.homeScore + g.spread - g.awayScore;
      r.home = m > 0 ? "win" : m < 0 ? "loss" : "push";
      r.away = m > 0 ? "loss" : m < 0 ? "win" : "push";
    }
    if (isNum(g.total)) {
      const t = g.homeScore + g.awayScore;
      r.over = t > g.total ? "win" : t < g.total ? "loss" : "push";
      r.under = t > g.total ? "loss" : t < g.total ? "win" : "push";
    }
  }
  // Commissioner's manual result always wins.
  if (o.ats === "both") {
    // Line dispute: everyone who took either team against the spread gets the win.
    r.away = "win"; r.home = "win";
  } else if (o.ats === "away" || o.ats === "home" || o.ats === "push") {
    r.away = o.ats === "push" ? "push" : o.ats === "away" ? "win" : "loss";
    r.home = o.ats === "push" ? "push" : o.ats === "home" ? "win" : "loss";
  }
  if (o.ou === "over" || o.ou === "under" || o.ou === "push") {
    r.over = o.ou === "push" ? "push" : o.ou === "over" ? "win" : "loss";
    r.under = o.ou === "push" ? "push" : o.ou === "under" ? "win" : "loss";
  }
  return Object.keys(r).length ? r : null;
}

function buildGames(synced, overrides) {
  // Only games listed in src/bowls.js are in the pool. ESPN's postseason feed also carries
  // other games (FCS playoff rounds, for example), and those are ignored here.
  const out = [];
  for (const id of BOWLS.map(b => b.id)) {
    const b = BASE[id], s = (synced || {})[id], o = (overrides || {})[id] || {};
    if (!b) continue;
    const date = (s && s.date) || (b && b.date);
    if (!date || isNaN(new Date(date).getTime())) continue;
    const team = side => (s && s[side] && s[side].id ? s[side] : (b && b[side]) || TBD_TEAM);
    const g = {
      id,
      date,
      kick: new Date(date).getTime(),
      day: dayKey(date),
      lockAt: lineLockAt(date),
      bowl: (b && b.bowl) || (s && s.bowl) || "Bowl Game",
      tv: (s && s.tv) || (b && b.tv) || "",
      venue: (b && b.venue) || (s && s.venue) || "",
      neutral: s ? s.neutral !== false : b ? b.neutral : true,
      note: (b && b.note) || "",
      away: team("away"),
      home: team("home"),
      excluded: !!o.excluded,
      state: (s && s.state) || "pre",
      statusName: (s && s.statusName) || "",
      statusDetail: (s && s.statusDetail) || "",
      spread: null, total: null, lineFinal: false, lineSrc: "none", lineAt: null, provider: "",
      awayScore: null, homeScore: null, final: false, scoreSrc: "none",
    };
    g.teamsSet = !!(g.away.id && g.home.id);
    g.called = /CANCEL|POSTPONE/i.test(g.statusName);

    // Line
    const sl = s && s.line;
    if (o.line && (isNum(o.line.spread) || isNum(o.line.total))) {
      g.spread = isNum(o.line.spread) ? o.line.spread : null;
      g.total = isNum(o.line.total) ? o.line.total : null;
      g.lineFinal = true; g.lineSrc = "manual";
    } else if (sl && (isNum(sl.spread) || isNum(sl.total))) {
      g.spread = isNum(sl.spread) ? sl.spread : null;
      g.total = isNum(sl.total) ? sl.total : null;
      g.lineFinal = !!sl.final; g.lineSrc = "auto";
      g.lineAt = sl.pulledAt || null; g.provider = sl.provider || "";
    } else if (b && g.teamsSet && (isNum(b.spread) || isNum(b.total))) {
      g.spread = b.spread; g.total = b.total; g.lineSrc = "baseline";
    }

    // Score
    if (o.score && isNum(o.score.away) && isNum(o.score.home)) {
      g.awayScore = o.score.away; g.homeScore = o.score.home; g.final = true; g.scoreSrc = "manual";
    } else if (s && isNum(s.awayScore) && isNum(s.homeScore)) {
      g.awayScore = s.awayScore; g.homeScore = s.homeScore; g.final = !!s.final; g.scoreSrc = "auto";
    }
    g.results = gradeGame(g, o);
    g.manualResult = !!(o.ats || o.ou);
    g.missLoss = !!o.missLoss; // commissioner setting: a missed pick on this game is charged as a loss, not a missed game
    out.push(g);
  }
  return out.sort((a, b) => a.kick - b.kick || a.id.localeCompare(b.id));
}

// Each player's picks are stored as { [gameId]: side }. Alongside them, under "_meta", the site
// keeps when each pick was last set and the line that was showing at that moment, so a
// line dispute can be settled later: { _meta: { [gameId]: { at, spread, total, final, by? } } }.
function pickStamp(g) { return { at: Date.now(), spread: isNum(g.spread) ? g.spread : null, total: isNum(g.total) ? g.total : null, final: !!g.lineFinal }; }
function withPick(picks, gid, side, stamp) {
  const next = { ...(picks || {}) };
  const meta = { ...(next._meta || {}) };
  if (side) { next[gid] = side; meta[gid] = stamp; } else { delete next[gid]; delete meta[gid]; }
  if (Object.keys(meta).length) next._meta = meta; else delete next._meta;
  return next;
}
function pickMeta(picks, gid) { return (picks && picks._meta && picks._meta[gid]) || null; }
function lineAsText(g, spread, total) {
  const sp = !isNum(spread) ? "no spread" : spread === 0 ? "pick'em" : `${(spread < 0 ? g.home : g.away).abbr || (spread < 0 ? g.home : g.away).name} -${Math.abs(spread)}`;
  return `${sp}, O/U ${isNum(total) ? total : "n/a"}`;
}

// True when a player with no pick on this game is charged a loss (see g.missLoss) instead of a missed game.
const autoLoss = (g, pick) => !pick && !!g.missLoss && (g.final || !!g.results);

const hasStarted = (g, now) => now >= g.kick || g.state !== "pre" || g.final;
const hasLine = g => isNum(g.spread) || isNum(g.total);
// A game is "in the pool" when it has two real teams, a line, and was not excluded.
const inPool = g => !g.excluded && g.teamsSet && hasLine(g);
const sideOpen = (g, side) => (side === "over" || side === "under" ? isNum(g.total) : isNum(g.spread));

function fmtSpread(n) {
  if (!isNum(n)) return "";
  if (n === 0) return "PK";
  return n > 0 ? `+${n}` : `${n}`;
}
function pickLabel(g, side) {
  if (!g) return "?";
  if (side === "away") return `${g.away.name} ${fmtSpread(isNum(g.spread) ? -g.spread : null)}`.trim();
  if (side === "home") return `${g.home.name} ${fmtSpread(g.spread)}`.trim();
  if (side === "over") return `Over ${isNum(g.total) ? g.total : ""}`.trim();
  if (side === "under") return `Under ${isNum(g.total) ? g.total : ""}`.trim();
  return "?";
}
function favText(g) {
  if (!isNum(g.spread)) return "NO SPREAD";
  if (g.spread === 0) return "PICK'EM";
  const fav = g.spread < 0 ? g.home : g.away;
  return `${fav.abbr || fav.name} -${Math.abs(g.spread)}`;
}
function matchup(g) { return `${g.away.name} vs ${g.home.name}`; }
function groupByDay(list) {
  const days = [];
  for (const g of list) {
    const last = days[days.length - 1];
    if (last && last.day === g.day) last.games.push(g); else days.push({ day: g.day, games: [g] });
  }
  return days;
}

// ─── Small pieces ────────────────────────────────────────────────────────────
function getUserDisplay(u) { if (!u) return "Unknown"; return `${u.username || ""} (${u.firstName || ""} ${(u.lastName || "").charAt(0).toUpperCase()}.)`; }
function cn(...a) { return a.filter(Boolean).join(" "); }
function teamLogoSrc(t) { return t && t.id ? `https://a.espncdn.com/i/teamlogos/ncaa/500/${t.id}.png` : null; }

function Logo({ team, size = 36 }) {
  const [err, setErr] = useState(false);
  const src = teamLogoSrc(team);
  useEffect(() => { setErr(false); }, [src]);
  if (!src || err) return <div style={{ width: size, height: size, borderRadius: "50%", background: "#e2e8f0", display: "flex", alignItems: "center", justifyContent: "center", fontSize: size * .4, fontWeight: 800, color: "#64748b", flexShrink: 0, fontFamily: "var(--fd)" }}>{((team && team.name) || "?").charAt(0).toUpperCase()}</div>;
  return <img src={src} alt="" width={size} height={size} loading="lazy" onError={() => setErr(true)} style={{ objectFit: "contain", flexShrink: 0 }} />;
}

function ResultBadge({ st }) {
  return <span className={cn("rb", st === "win" ? "rw" : st === "loss" ? "rl" : st === "push" ? "rp" : "rq")}>{st === "win" ? "WIN" : st === "loss" ? "LOSS" : st === "push" ? "PUSH" : "PENDING"}</span>;
}

function LineTag({ g, now }) {
  if (!g.teamsSet) return <span className="ln-tag ln-none">MATCHUP NOT SET</span>;
  if (!hasLine(g)) return <span className="ln-tag ln-none">LINE NOT POSTED YET</span>;
  if (g.lineFinal) return <span className="ln-tag ln-final">FINAL LINE</span>;
  if (now >= g.lockAt) return <span className="ln-tag ln-float">LINE LOCKING</span>;
  return <span className="ln-tag ln-float">LINE CAN MOVE UNTIL {fmtWhen(g.lockAt)}</span>;
}

// Simple hash for passwords (not cryptographic, but better than plaintext for a friends pool)
function simpleHash(str) { let h = 0; for (let i = 0; i < str.length; i++) { h = ((h << 5) - h) + str.charCodeAt(i); h |= 0; } return "h_" + Math.abs(h).toString(36); }

// Session persistence (keys are per season so an old login never carries over)
const SK = { u: `${NS}_user`, d: `${NS}_userData` };
function saveSession(uname, userData) { try { sessionStorage.setItem(SK.u, uname); sessionStorage.setItem(SK.d, JSON.stringify(userData)); } catch {} }
function loadSession() { try { const u = sessionStorage.getItem(SK.u); const d = sessionStorage.getItem(SK.d); if (u && d) return { user: u, userData: JSON.parse(d) }; return null; } catch { return null; } }
function clearSession() { try { sessionStorage.removeItem(SK.u); sessionStorage.removeItem(SK.d); } catch {} }

function Toast({ msg, onDone }) {
  useEffect(() => { const t = setTimeout(onDone, 2400); return () => clearTimeout(t); }, [onDone, msg]);
  return <div className="toast">{msg}</div>;
}

// ─── Auth ────────────────────────────────────────────────────────────────────
function Auth({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [f, sF] = useState({ username: "", password: "", firstName: "", lastName: "" });
  const [err, sErr] = useState(""); const [busy, sBusy] = useState(false);
  const u = (k, v) => sF({ ...f, [k]: v });
  const go = async () => {
    const { username, password, firstName, lastName } = f;
    if (!username.trim() || !password.trim()) { sErr("Username and password required."); return; }
    if (mode === "register" && (!firstName.trim() || !lastName.trim())) { sErr("First and last name required."); return; }
    const uname = username.trim().toLowerCase(); if (uname.length < 3) { sErr("Username must be 3+ characters."); return; }
    sBusy(true); sErr(""); const users = (await S.getShared(K.users)) || {};
    if (mode === "register") {
      if (uname === COMMISSIONER_USER) { sErr("That username is reserved."); sBusy(false); return; }
      if (users[uname]) { sErr("Username taken."); sBusy(false); return; }
      users[uname] = { password: simpleHash(password), username: username.trim(), firstName: firstName.trim(), lastName: lastName.trim(), joined: Date.now() };
      await S.setShared(K.users, users); saveSession(uname, users[uname]); onLogin(uname, users[uname]);
    } else {
      // Auto-create commissioner on first login
      if (uname === COMMISSIONER_USER && !users[uname]) {
        users[uname] = { password: simpleHash(password), username: "commissioner", firstName: "Commissioner", lastName: "Admin", joined: Date.now() };
        await S.setShared(K.users, users); saveSession(uname, users[uname]); onLogin(uname, users[uname]); sBusy(false); return;
      }
      if (!users[uname]) { sErr("User not found. This is a new season, so everyone needs to create a new account."); sBusy(false); return; }
      if (users[uname].password !== simpleHash(password)) { sErr("Wrong password."); sBusy(false); return; }
      saveSession(uname, users[uname]); onLogin(uname, users[uname]);
    } sBusy(false);
  };
  return (
    <div className="lw"><div className="lc an">
      <div className="lb"><em>SHARP</em> OR SQUARE</div>
      <div className="ls">Bowl Season ATS Pick'em</div>
      <div className="ldiv" />
      {mode === "login" && <div className="info" style={{ textAlign: "center" }}><strong>New season, fresh start.</strong> Last season's logins are gone. Create a new account to play.</div>}
      {err && <div className="lerr">{err}</div>}
      {mode === "register" && <div className="ng" style={{ marginBottom: 14 }}>
        <div className="fld" style={{ marginBottom: 0 }}><label className="lbl">First Name</label><input className="inp" placeholder="John" value={f.firstName} onChange={e => u("firstName", e.target.value)} /></div>
        <div className="fld" style={{ marginBottom: 0 }}><label className="lbl">Last Name</label><input className="inp" placeholder="Doe" value={f.lastName} onChange={e => u("lastName", e.target.value)} /></div>
      </div>}
      <div className="fld"><label className="lbl">Username</label><input className="inp" placeholder={mode === "login" ? "Username" : "Choose a username"} value={f.username} onChange={e => u("username", e.target.value)} onKeyDown={e => e.key === "Enter" && go()} /></div>
      <div className="fld"><label className="lbl">Password</label><input className="inp" type="password" placeholder="Password" value={f.password} onChange={e => u("password", e.target.value)} onKeyDown={e => e.key === "Enter" && go()} /></div>
      <button className="btn btn-navy" style={{ width: "100%" }} onClick={go} disabled={busy}>{busy ? "..." : mode === "login" ? "LOG IN" : "CREATE ACCOUNT"}</button>
      <div className="lf">{mode === "login" ? <>New? <button onClick={() => { setMode("register"); sErr(""); }}>Create account</button></> : <>Have an account? <button onClick={() => { setMode("login"); sErr(""); }}>Log in</button></>}</div>

      <div className="rules">
        <div className="rules-title">How it works</div>
        <strong>One pick per bowl game.</strong> For every game you choose one of four options: either team against the spread, the over, or the under.<br /><br />
        <strong>Lines</strong> come from DraftKings. They can move until 12:00 AM Pacific on the day of the game, then they are final. You can pick any game right now, but your pick is graded against the final line.<br /><br />
        <strong>Picks lock at kickoff.</strong> Each game locks on its own when it kicks off. Until then you can change your mind as often as you like. All times are Pacific (PT).<br /><br />
        <strong>Points:</strong> 1 point per win, 0.5 for a push, 0 for a loss. Most points at the end wins the pot.<br /><br />
        <strong>Last place pays out</strong>, but only if you made a pick in every single game. Miss one and you are out of the toilet bowl.<br /><br />
        <strong>Buy-in:</strong> ${PAYOUT_INFO.buyIn} &middot; <strong>3rd:</strong> ${PAYOUT_INFO.buyIn} flat &middot; <strong>Remaining pot:</strong> 1st 55% / 2nd 25% / Last 20%
      </div>
    </div></div>
  );
}

// ─── Countdown ───────────────────────────────────────────────────────────────
function CountdownBar({ games, myPicks }) {
  const now = useNow(1000);
  const open = games.filter(g => inPool(g) && !hasStarted(g, now));
  const next = open[0];
  if (!next) return <div className="cd-bar"><div className="cd-left"><span className="cd-round">NO GAMES OPEN FOR PICKS</span><span className="cd-lock-time">{games.some(g => !g.excluded && !hasStarted(g, now)) ? "MORE GAMES COMING" : "BOWL SEASON COMPLETE"}</span></div></div>;
  const cd = countdown(next.kick, now);
  const dayGames = open.filter(g => g.day === next.day);
  const made = dayGames.filter(g => myPicks[g.id]).length, needed = dayGames.length, done = made >= needed;
  return (
    <div className={cn("cd-bar", done ? "cd-done-bar" : "cd-notdone-bar")}>
      <div className="cd-left">
        <div className="cd-row" style={{ marginBottom: 4 }}>
          <span className="cd-round">{next.bowl}</span>
          {done
            ? <span className="cd-status-pill cd-pill-done">{fmtDayShort(next.day).toUpperCase()}: PICKS IN</span>
            : <span className="cd-status-pill cd-pill-notdone">{fmtDayShort(next.day).toUpperCase()}: {made}/{needed} PICKED</span>}
        </div>
        <div className="cd-row">
          <span className="cd-lock-time">NEXT KICKOFF:</span>
          <Logo team={next.away} size={20} />
          <span className="cd-tm">{next.away.abbr || next.away.name}</span>
          <span style={{ color: "var(--t4)", fontSize: 10, fontFamily: "var(--fm)" }}>vs</span>
          <span className="cd-tm">{next.home.abbr || next.home.name}</span>
          <Logo team={next.home} size={20} />
          <span className="cd-when">{fmtKick(next.date)}</span>
          <span className="cd-cd" style={{ color: cd.urgent ? "#dc2626" : cd.warning ? "#ca8a04" : "#16a34a" }}>{cd.text}</span>
        </div>
      </div>
    </div>
  );
}

// ─── Game card (used on the Picks tab) ───────────────────────────────────────
// Each of the four options is one tappable row. The faded bar behind a row shows
// what share of the pool's picks on this game are on that option so far. It only
// ever shows totals, never who picked what.
function tallyPicks(allPicks) {
  const t = {};
  for (const picks of Object.values(allPicks || {})) {
    for (const [gid, side] of Object.entries(picks || {})) {
      if (!SIDES.includes(side)) continue;
      const row = t[gid] || (t[gid] = { away: 0, home: 0, over: 0, under: 0, n: 0 });
      row[side]++; row.n++;
    }
  }
  return t;
}

// Team colors for the pick-share bars. Returns "r, g, b" plus whether the color is light.
const NEUTRAL_RGB = "15, 27, 45"; // navy, used for over / under and for any team without a listed color
function teamRgb(t) {
  const hex = t && t.id ? TEAM_COLORS[t.id] : null;
  if (!hex || !/^[0-9a-f]{6}$/i.test(hex)) return { rgb: NEUTRAL_RGB, light: false };
  const r = parseInt(hex.slice(0, 2), 16), g = parseInt(hex.slice(2, 4), 16), b = parseInt(hex.slice(4, 6), 16);
  return { rgb: `${r}, ${g}, ${b}`, light: (0.299 * r + 0.587 * g + 0.114 * b) > 165 };
}
// Share of picks within the pair: the two teams split the spread picks, over and under split the total picks.
function pairShare(tally, side) {
  if (!tally) return { n: 0, pct: 0 };
  const [a, b] = side === "away" || side === "home" ? ["away", "home"] : ["over", "under"];
  const n = (tally[a] || 0) + (tally[b] || 0);
  if (!n) return { n: 0, pct: 0 };
  const first = Math.round(((tally[a] || 0) / n) * 100);
  return { n, pct: side === a ? first : 100 - first }; // the pair always adds up to 100
}

function PickOption({ g, side, pick, onPick, started, tally }) {
  const isTeam = side === "away" || side === "home";
  const t = isTeam ? g[side] : null;
  const { n, pct: share } = pairShare(tally, side);
  const res = g.results ? g.results[side] : null;
  const score = side === "away" ? g.awayScore : g.homeScore;
  const open = inPool(g) && !started && sideOpen(g, side);
  const line = side === "away" ? fmtSpread(isNum(g.spread) ? -g.spread : null) : side === "home" ? fmtSpread(g.spread) : "";
  const tc = isTeam ? teamRgb(t) : { rgb: NEUTRAL_RGB, light: false };
  const mine = pick === side;
  return (
    <button
      className={cn("opt", !isTeam && "tot", mine && "on", pick && !mine && "off", res === "win" && "w", res === "loss" && "l", res === "push" && "p")}
      style={{ "--tc": tc.rgb, "--tk": tc.light ? "#0f1b2d" : "#fff" }}
      onClick={() => onPick(g, side)} disabled={!open}
      aria-pressed={mine} aria-label={`${pickLabel(g, side)}${n ? `, ${share}% of ${isTeam ? "spread" : "total"} picks` : ""}${mine ? ", your pick" : ""}`}>
      <span className="opt-bar" style={{ width: `${share}%` }} />
      {isTeam
        ? <>
            <Logo team={t} size={30} />
            <span className="opt-nm">{t.rank ? <span className="gm-rk">#{t.rank}</span> : null}<span className="opt-tn">{t.name}</span>{side === "home" && !g.neutral && <span className="gm-home-tag">HOME</span>}</span>
            {line && <span className="opt-ln">{line}</span>}
            {started && isNum(score) && <span className={cn("opt-sc", !g.final && "dim")}>{score}</span>}
          </>
        : <span className="opt-nm">{pickLabel(g, side)}</span>}
      {res === "win" && <span className="opt-res">{"✓"}</span>}
      {mine && <span className="opt-chk" title="Your pick">{"✓"}</span>}
      {n > 0 && <span className="opt-pct">{share}%</span>}
    </button>
  );
}

function GameCard({ g, pick, onPick, now, tally }) {
  const started = hasStarted(g, now);
  const res = pick && g.results ? g.results[pick] : null;
  const n = tally ? tally.n : 0;
  const ready = g.teamsSet && hasLine(g);
  const cd = g.kick - now < 48 * 3600000 ? kickIn(g.kick, now) : null; // only show the clock inside 48 hours
  const status = g.called ? (g.statusDetail || "NOT PLAYED") : g.final ? "FINAL" : g.state === "in" ? (g.statusDetail || "IN PROGRESS") : "PICKS LOCKED";
  const opt = side => <PickOption key={side} g={g} side={side} pick={pick} onPick={onPick} started={started} tally={tally} />;
  return (
    <div className={cn("gm", pick && !started && "sel", started && "lk", g.excluded && "ex")}>
      <div className="gm-top">
        <span className="gm-bowl">{g.bowl}</span>
        <span className="gm-when">{fmtKick(g.date)}{g.tv ? ` · ${g.tv}` : ""}{!started && cd && <span className="gm-cd" style={{ marginLeft: 8, color: cd.urgent ? "var(--red)" : cd.warning ? "var(--ylw)" : "var(--g)" }}>{cd.text}</span>}</span>
      </div>
      {ready && !g.excluded
        ? <>
            {opt("away")}{opt("home")}
            <div className="opt-2">{opt("over")}{opt("under")}</div>
          </>
        : <div className="gm-ts" style={{ marginBottom: 10 }}>
            {["away", "home"].map(sd => <div key={sd} className="gm-t"><Logo team={g[sd]} size={30} /><span className="gm-nm">{g[sd].rank ? <span className="gm-rk">#{g[sd].rank}</span> : null}<span>{g[sd].name}</span></span></div>)}
          </div>}
      {!g.teamsSet && g.note && <div className="gm-note" style={{ marginTop: 0 }}>{g.note}. Picks open once both teams and a line are posted.</div>}
      {started && inPool(g) && (pick
        ? <div className="gm-res"><span>Your pick: {pickLabel(g, pick)}</span><ResultBadge st={res} /></div>
        : autoLoss(g, pick)
          ? <div className="gm-res none"><span>No pick made. Counted as a loss, still eligible for last place.</span><span className="rb rl">LOSS</span></div>
          : <div className="gm-res none"><span>No pick made</span><span className="rb rl">MISSED</span></div>)}
      <div className="gm-foot">
        <span className="gm-tags">
          {g.excluded ? <span className="ln-tag ln-none">NOT PART OF THE POOL</span> : started ? <span className="ln-tag ln-none">{status}</span> : <LineTag g={g} now={now} />}
          {ready && !g.excluded && <span className="gm-ct">{n === 0 ? "No picks in yet" : `${n} pick${n > 1 ? "s" : ""} in: ${tally.away + tally.home} spread, ${tally.over + tally.under} total`}</span>}
        </span>
        <span className="gm-when">{g.venue}</span>
      </div>
    </div>
  );
}

// ─── Make Picks ──────────────────────────────────────────────────────────────
function MakePicks({ games, myPicks, allPicks, onPick, saveState, now }) {
  const [flt, setFlt] = useState("open");
  const tallies = useMemo(() => tallyPicks(allPicks), [allPicks]);
  const live = games.filter(g => !g.excluded);
  const openGames = live.filter(g => inPool(g) && !hasStarted(g, now));
  const picked = openGames.filter(g => myPicks[g.id]).length;
  const todo = openGames.length - picked;
  const missed = live.filter(g => inPool(g) && hasStarted(g, now) && !myPicks[g.id] && !g.missLoss);
  const shown = flt === "all" ? games : flt === "todo" ? openGames.filter(g => !myPicks[g.id]) : live.filter(g => !hasStarted(g, now));
  const days = groupByDay(shown);
  const pct = openGames.length ? (picked / openGames.length) * 100 : 0;
  const moving = openGames.some(g => !g.lineFinal);

  return (<div className="an"><div className="st">MAKE YOUR PICKS</div>
    {missed.length > 0 && <div className="missed">
      You missed {missed.length} game{missed.length > 1 ? "s" : ""} that already kicked off. A missed game counts as zero and takes you out of the running for last place money.
    </div>}

    {openGames.length > 0 && <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 4 }}>
        <span style={{ fontFamily: "var(--fm)", fontSize: 12, fontWeight: 700, color: todo === 0 ? "var(--g)" : "var(--t2)" }}>{picked} / {openGames.length} OPEN GAMES PICKED</span>
        <span className="save-st" style={{ color: saveState === "error" ? "var(--red)" : saveState === "saving" ? "var(--ylw)" : "var(--g)" }}>{saveState === "error" ? "SAVE FAILED, TRY AGAIN" : saveState === "saving" ? "SAVING..." : "ALL PICKS SAVED"}</span>
      </div>
      <div className="prog"><div className={cn("prog-fill", todo === 0 ? "full" : "part")} style={{ width: `${pct}%` }} /></div>
    </>}

    <div className="info">
      <strong>One pick per game:</strong> a team against the spread, the over, or the under. Tap a pick to save it, tap it again to clear it. Picks lock at kickoff.
      {moving && <> <strong>Lines can still move</strong> until 12:00 AM Pacific on game day. Your pick is graded against the final line.</>}
      {" "}The shaded bars show how the pool is leaning so far: each team's bar, in its own color, is its share of the spread picks, and the over and under bars split the total picks. Who picked what stays hidden until kickoff.
    </div>

    <div className="flt">
      <button className={cn(flt === "open" && "on")} onClick={() => setFlt("open")}>UPCOMING</button>
      <button className={cn(flt === "todo" && "on")} onClick={() => setFlt("todo")}>NEED A PICK ({todo})</button>
      <button className={cn(flt === "all" && "on")} onClick={() => setFlt("all")}>ALL GAMES</button>
    </div>

    {days.length === 0
      ? <div className="ey"><p>{flt === "todo" ? "You have a pick in for every open game. Nice work." : "No games to show here."}</p></div>
      : days.map(d => {
        const poolGames = d.games.filter(g => inPool(g));
        const got = poolGames.filter(g => myPicks[g.id]).length;
        const allFinal = poolGames.length > 0 && poolGames.every(g => g.lineFinal);
        return <div key={d.day}>
          <div className="day-h">
            <span className="day-t">{fmtDay(d.day)}</span>
            <span className="day-m">
              {poolGames.length > 0 && <span className={cn("bdg", allFinal ? "bdg-g" : "bdg-y")}>{allFinal ? "LINES FINAL" : "LINES NOT FINAL"}</span>}
              {poolGames.length > 0 && <span className={cn("bdg", got === poolGames.length ? "bdg-g" : "bdg-navy")}>{got}/{poolGames.length} PICKED</span>}
            </span>
          </div>
          {d.games.map(g => <GameCard key={g.id} g={g} pick={myPicks[g.id]} onPick={onPick} now={now} tally={tallies[g.id]} />)}
        </div>;
      })}
  </div>);
}

// ─── The Board (everyone's picks, visible once a game kicks off) ─────────────
// Helpers for the all-games grid: mark where a new game day starts.
const newDay = (list, i) => i === 0 || list[i - 1].day !== list[i].day;
function fmtDayTiny(key) { const [, m, d] = key.split("-").map(Number); return `${m}/${d}`; }

function scoreOf(picks, games) {
  let w = 0, l = 0, p = 0;
  for (const g of games) { const pk = (picks || {})[g.id]; const r = autoLoss(g, pk) ? "loss" : pk && g.results ? g.results[pk] : null; if (r === "win") w++; else if (r === "loss") l++; else if (r === "push") p++; }
  return { w, l, p, pts: w + p * .5 };
}

function ViewPicks({ allPicks, users, games, now, currentUser }) {
  const isCom = currentUser === COMMISSIONER_USER;
  const [mode, setMode] = useState("grid");
  const [sp, setSp] = useState(null);
  const pool = games.filter(inPool);
  // Sort players by standings order: points, then wins
  const players = useMemo(() => Object.entries(users).filter(([u]) => u !== COMMISSIONER_USER)
    .map(([un, ud]) => [un, ud, scoreOf(allPicks[un], pool)])
    .sort((a, b) => b[2].pts - a[2].pts || b[2].w - a[2].w || getUserDisplay(a[1]).localeCompare(getUserDisplay(b[1]))), [users, allPicks, games]);
  // Players only see games that have kicked off. The commissioner sees every game.
  const visible = isCom ? pool : pool.filter(g => hasStarted(g, now));
  const days = groupByDay(visible);
  // "All games" is the default view. Picking a day in the menu filters down to that day.
  const [selDay, setSelDay] = useState("all");
  const isAll = !days.some(d => d.day === selDay);
  const day = isAll ? { day: "all", games: visible } : days.find(d => d.day === selDay);
  const hiddenToday = pool.filter(g => (isAll || g.day === day.day) && !hasStarted(g, now)).length;
  // In the all-games grid, start scrolled to the most recent game that has kicked off.
  const gridRef = useRef(null);
  const lastStartedId = (() => { const st = day.games.filter(g => hasStarted(g, now)); return st.length ? st[st.length - 1].id : null; })();
  useEffect(() => {
    const box = gridRef.current; if (!box || mode !== "grid") return;
    const th = lastStartedId ? box.querySelector(`th[data-gid="${lastStartedId}"]`) : null;
    box.scrollLeft = th ? Math.max(0, th.offsetLeft + th.offsetWidth - box.clientWidth + 12) : 0;
  }, [mode, selDay, lastStartedId, day.games.length]);
  const cellStyle = st => ({
    background: st === "win" ? "rgba(22,163,74,0.2)" : st === "loss" ? "rgba(220,38,38,0.15)" : st === "push" ? "rgba(202,138,4,0.15)" : "var(--bg3)",
    border: st === "win" ? "2px solid var(--g)" : st === "loss" ? "2px solid var(--red)" : st === "push" ? "2px solid var(--ylw)" : "1px solid var(--bdr)",
  });

  return (<div className="an"><div className="st">THE BOARD</div>
    {visible.length === 0 ? <div className="ey"><p>Picks stay hidden until a game kicks off.<br />Check back after the first kickoff.</p></div> : <>
      <div className="stabs">
        <button className={cn("stab", mode === "grid" && "on")} onClick={() => setMode("grid")}>GRID</button>
        <button className={cn("stab", mode === "game" && "on")} onClick={() => setMode("game")}>BY GAME</button>
        <button className={cn("stab", mode === "player" && "on")} onClick={() => setMode("player")}>BY PLAYER</button>
      </div>

      {mode !== "player" && day && <div className="fld"><label className="lbl">Games</label><select className="inp" value={day.day} onChange={e => setSelDay(e.target.value)}>
        <option value="all">All games ({visible.length})</option>
        {days.map(d => <option key={d.day} value={d.day}>{fmtDay(d.day)} ({d.games.length} game{d.games.length > 1 ? "s" : ""})</option>)}
      </select></div>}
      {isCom && mode !== "player" && day && <div className="grid-note">COMMISSIONER VIEW: showing all {day.games.length} games ({day.games.filter(g => hasStarted(g, now)).length} kicked off, {day.games.filter(g => !hasStarted(g, now)).length} still open). Players only see games that have kicked off.</div>}

      {mode === "grid" && day && <div className="crd" style={{ padding: 0, overflow: "hidden" }}>
        <div ref={gridRef} style={{ overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
          <table style={{ borderCollapse: "collapse", width: isAll ? "auto" : "100%", minWidth: day.games.length * 52 + 130 }}>
            <thead>
              <tr style={{ borderBottom: "2px solid var(--bdr)" }}>
                <th style={{ position: "sticky", left: 0, background: "var(--bg)", zIndex: 2, padding: "8px 8px", textAlign: "left", fontFamily: "var(--fm)", fontSize: 8, color: "var(--t4)", letterSpacing: 1.5, fontWeight: 700, borderRight: "2px solid var(--bdr)", minWidth: 110, maxWidth: 130 }}>PLAYER</th>
                {day.games.map((g, gi) => <th key={g.id} data-gid={g.id} title={`${g.bowl}: ${matchup(g)}`} style={{ padding: "6px 2px", textAlign: "center", borderRight: "1px solid var(--bdr)", borderLeft: newDay(day.games, gi) && gi > 0 ? "2px solid var(--bdr2)" : undefined, width: 48, minWidth: 48, opacity: hasStarted(g, now) ? 1 : .55 }}>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1 }}>
                    <div style={{ fontFamily: "var(--fm)", fontSize: 7, color: "var(--t3)", fontWeight: 700, letterSpacing: .5, height: 10, whiteSpace: "nowrap" }}>{newDay(day.games, gi) ? fmtDayTiny(g.day) : ""}</div>
                    <Logo team={g.away} size={24} />
                    <div style={{ fontFamily: "var(--fm)", fontSize: 6, color: "var(--t5)" }}>vs</div>
                    <Logo team={g.home} size={24} />
                  </div>
                </th>)}
              </tr>
            </thead>
            <tbody>
              {players.length === 0 ? <tr><td colSpan={day.games.length + 1}><div className="ey"><p>No players registered yet.</p></div></td></tr> : players.map(([un, ud, sc]) => {
                const mine = un === currentUser, pp = allPicks[un] || {};
                return <tr key={un} style={{ borderBottom: "1px solid var(--bdr)", background: mine ? "#eef2ff" : "transparent" }}>
                  <td style={{ position: "sticky", left: 0, background: mine ? "#eef2ff" : "#fff", zIndex: 1, padding: "6px 8px", fontWeight: mine ? 800 : 600, fontSize: 10, color: mine ? "var(--blu)" : "var(--t2)", borderRight: "2px solid var(--bdr)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 130 }}>{getUserDisplay(ud)}<div style={{ fontFamily: "var(--fm)", fontSize: 8, fontWeight: 600, color: "var(--t4)", marginTop: 1 }}>{sc.pts} pts · {sc.w}-{sc.l}-{sc.p}</div></td>
                  {day.games.map(g => {
                    const pk = pp[g.id]; const st = pk && g.results ? g.results[pk] : null;
                    return <td key={g.id} style={{ padding: "4px 2px", textAlign: "center", borderRight: "1px solid var(--bdr)", borderLeft: newDay(day.games, day.games.indexOf(g)) && day.games.indexOf(g) > 0 ? "2px solid var(--bdr2)" : undefined, verticalAlign: "middle" }}>
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
                        {(pk === "away" || pk === "home") && <div title={pickLabel(g, pk)} style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 36, height: 36, borderRadius: 6, ...cellStyle(st) }}><Logo team={g[pk]} size={24} /></div>}
                        {(pk === "over" || pk === "under") && <div title={pickLabel(g, pk)} style={{ fontFamily: "var(--fm)", fontSize: 14, fontWeight: 800, width: 36, height: 24, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 4, color: st ? "#fff" : "var(--t3)", background: st === "win" ? "var(--g)" : st === "loss" ? "var(--red)" : st === "push" ? "var(--ylw)" : "var(--bg3)", border: st ? "2px solid " + (st === "win" ? "var(--g)" : st === "loss" ? "var(--red)" : "var(--ylw)") : "1px solid var(--bdr)" }}>{pk === "over" ? "\u2191" : "\u2193"}</div>}
                        {!pk && (autoLoss(g, pk)
                          ? <div title="No pick. Counted as a loss." style={{ fontFamily: "var(--fm)", fontSize: 10, fontWeight: 800, width: 36, height: 24, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 4, color: "var(--red)", background: "rgba(220,38,38,0.08)", border: "1px dashed var(--red)" }}>L</div>
                          : <span style={{ color: "var(--t5)", fontSize: 10 }}>{"\u2013"}</span>)}
                      </div>
                    </td>;
                  })}
                </tr>;
              })}
            </tbody>
          </table>
        </div>
        <div style={{ padding: "8px 16px", fontFamily: "var(--fm)", fontSize: 9, color: "var(--t4)", textAlign: "center", borderTop: "2px solid var(--bdr)", background: "var(--bg3)", lineHeight: 1.7 }}>
          Logo = team picked against the spread &middot; {"\u2191"} over &middot; {"\u2193"} under &middot; green win, red loss, yellow push{day.games.some(g => g.missLoss) ? " \u00b7 dashed L = no pick, counted as a loss" : ""}
          {!isCom && hiddenToday > 0 && <><br />{hiddenToday} game{hiddenToday > 1 ? "s" : ""} {isAll ? "not kicked off yet. Each one appears here at kickoff." : "on this day hidden until kickoff"}</>}
          {isAll && day.games.length > 5 && <><br />Scroll sideways for earlier games</>}
        </div>
      </div>}

      {mode === "game" && day && (isAll ? [...day.games].reverse() : day.games).map(g => <div key={g.id} className="crd">
        <div className="crd-t" style={{ marginBottom: 6 }}>{g.bowl} {isAll && <span className="gm-when">{fmtDayShort(g.day)}</span>} {g.final ? <span className="bdg bdg-g">FINAL</span> : hasStarted(g, now) ? <span className="bdg bdg-y">{g.state === "in" ? "IN PROGRESS" : "LOCKED"}</span> : <span className="bdg bdg-navy">OPEN</span>}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontWeight: 700, fontSize: 14, marginBottom: 10 }}>
          <Logo team={g.away} size={22} />{g.away.name}{isNum(g.awayScore) ? ` ${g.awayScore}` : ""}<span style={{ color: "var(--t4)", fontFamily: "var(--fm)", fontSize: 10 }}>vs</span><Logo team={g.home} size={22} />{g.home.name}{isNum(g.homeScore) ? ` ${g.homeScore}` : ""}
          <span className="gm-when" style={{ marginLeft: "auto" }}>{favText(g)} · O/U {isNum(g.total) ? g.total : "n/a"}</span>
        </div>
        {SIDES.map(sd => {
          const who = players.filter(([un]) => (allPicks[un] || {})[g.id] === sd);
          const st = g.results ? g.results[sd] : null;
          return <div key={sd} className="bd-row">
            <div className="bd-lbl">{(sd === "away" || sd === "home") && <Logo team={g[sd]} size={18} />}{pickLabel(g, sd)} <span className="bd-ct">({who.length})</span>{st && <ResultBadge st={st} />}</div>
            <div className="bd-names">{who.length ? who.map(([, ud]) => getUserDisplay(ud)).join(", ") : "Nobody"}</div>
          </div>;
        })}
        {(() => { const none = players.filter(([un]) => !(allPicks[un] || {})[g.id]); return none.length ? <div className="bd-row"><div className="bd-lbl" style={{ color: "var(--red)" }}>No pick{g.missLoss ? ", counted as a loss" : ""} <span className="bd-ct">({none.length})</span>{autoLoss(g, null) && <ResultBadge st="loss" />}</div><div className="bd-names">{none.map(([, ud]) => getUserDisplay(ud)).join(", ")}</div></div> : null; })()}
      </div>)}

      {mode === "player" && <>
        <div style={{ marginBottom: 14 }}><label className="lbl">Player</label><div>{players.map(([un, ud]) =>
          <button key={un} className={cn("chp", sp === un && "on")} onClick={() => setSp(un)}>{getUserDisplay(ud)}</button>)}</div></div>
        {sp && users[sp] ? <div className="crd"><div className="crd-t">{getUserDisplay(users[sp])}</div>
          {[...visible].reverse().map(g => {
            const pick = (allPicks[sp] || {})[g.id]; const st = pick && g.results ? g.results[pick] : null; const started = hasStarted(g, now);
            return <div key={g.id} className="hi"><div><div style={{ fontFamily: "var(--fm)", fontSize: 9, color: "var(--t5)" }}>{g.bowl}: {matchup(g)}</div>
              <div style={{ fontSize: 13, marginTop: 3, display: "flex", alignItems: "center", gap: 7 }}>{pick ? <><Logo team={pick === "home" ? g.home : g.away} size={18} />{pickLabel(g, pick)}</> : <span style={{ color: started ? "var(--red)" : "var(--t4)" }}>No pick{started ? (autoLoss(g, pick) ? ", counted as a loss" : "") : " yet"}</span>}</div></div>
              {pick ? (started ? <ResultBadge st={st} /> : <span className="rb rq">UPCOMING</span>) : started ? (autoLoss(g, pick) ? <ResultBadge st="loss" /> : <span className="rb rl">MISSED</span>) : null}</div>;
          })}
        </div> : <div style={{ color: "var(--t5)", fontSize: 12, textAlign: "center", padding: 24, fontFamily: "var(--fm)" }}>Select a player to view their picks</div>}
      </>}
    </>}
  </div>);
}

// ─── Standings ───────────────────────────────────────────────────────────────
// Payouts: 3rd place gets the buy-in back (flat). The rest of the pot splits 55 / 25 / 20.
function payoutTable(n) {
  const buy = PAYOUT_INFO.buyIn, pot = n * buy, remaining = Math.max(pot - buy, 0);
  // Round 2nd and last, then give the champion whatever is left so the payouts always add up to the pot.
  const second = Math.round(remaining * 0.25), last = Math.round(remaining * 0.20), first = remaining - second - last;
  return { pot, remaining, list: [
    { place: "1ST", amt: first, desc: "Pool champion", rank: "gold" },
    { place: "2ND", amt: second, desc: "Runner up", rank: "silver" },
    { place: "3RD", amt: n > 0 ? buy : 0, desc: "Money back (flat)", rank: "bronze" },
    { place: "LAST", amt: last, desc: "Toilet bowl", rank: "last" },
  ] };
}

function Standings({ allPicks, users, games, now, currentUser }) {
  const players = Object.entries(users).filter(([u]) => u !== COMMISSIONER_USER);
  const pool = games.filter(inPool);
  const started = pool.filter(g => hasStarted(g, now));
  const totalAvailable = games.filter(g => !g.excluded).length; // one pick per game, all season
  let groupW = 0, groupL = 0, groupP = 0;
  const st = players.map(([un, ud]) => {
    const up = allPicks[un] || {}; const { w, l, p, pts } = scoreOf(up, started);
    const made = started.filter(g => up[g.id] || g.missLoss).length; // a forgiven miss still counts as a pick made
    groupW += w; groupL += l; groupP += p;
    return { un, ud, pts, w, l, p, graded: w + l + p, missed: started.length - made, full: made >= started.length };
  }).sort((a, b) => b.pts - a.pts || b.w - a.w || a.l - b.l);
  const groupTotal = groupW + groupL + groupP;
  const groupWinPct = groupTotal > 0 ? ((groupW + groupP * 0.5) / groupTotal * 100) : 0;
  const n = st.length, pay = payoutTable(n), buy = PAYOUT_INFO.buyIn;
  // Toilet bowl leader: last place among players who have not missed a game
  const eligible = st.filter(s => s.full);
  const toiletUser = groupTotal > 0 && eligible.length > 1 ? eligible[eligible.length - 1].un : null;
  const th = { padding: "8px 6px", fontFamily: "var(--fm)", fontSize: 8, color: "var(--t4)", letterSpacing: 1.5, fontWeight: 700 };
  const good = groupWinPct >= 50;

  return (<div className="an"><div className="st">STANDINGS</div>
    {groupTotal > 0 && <div className="crd" style={{ marginBottom: 14, padding: "16px 22px", display: "flex", alignItems: "center", justifyContent: "space-between", background: good ? "rgba(22,163,74,0.06)" : "rgba(220,38,38,0.06)", border: good ? "1px solid rgba(22,163,74,0.2)" : "1px solid rgba(220,38,38,0.15)" }}>
      <div>
        <div style={{ fontFamily: "var(--fm)", fontSize: 10, fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase", color: good ? "var(--g)" : "var(--red)", marginBottom: 4 }}>GROUP RECORD</div>
        <div style={{ fontSize: 20, fontWeight: 900, color: "var(--t1)" }}>{groupW}-{groupL}-{groupP}</div>
      </div>
      <div style={{ textAlign: "right" }}>
        <div style={{ fontFamily: "var(--fm)", fontSize: 10, fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase", color: "var(--t4)", marginBottom: 4 }}>WIN %</div>
        <div style={{ fontSize: 20, fontWeight: 900, color: good ? "var(--g)" : "var(--red)" }}>{groupWinPct.toFixed(1)}%</div>
      </div>
    </div>}
    <div className="crd" style={{ marginBottom: 18 }}>
      <div className="crd-t">PRIZE POOL <span className="bdg bdg-navy">{n} PLAYERS / ${pay.pot}</span></div>
      <div className="pay-grid">
        {pay.list.map((p, i) => <div key={i} className={cn("pay-card", p.rank)}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <div className="pay-place">{p.place}</div>
            <div className="pay-amt">${p.amt}</div>
          </div>
          <div className="pay-desc">{p.desc}</div>
        </div>)}
      </div>
      <div style={{ marginTop: 12, fontSize: 9, color: "var(--t5)", fontFamily: "var(--fm)", letterSpacing: "1px", textAlign: "center", lineHeight: 1.7 }}>
        3RD IS FLAT ${buy} &middot; REMAINING ${pay.remaining} SPLITS 55/25/20 &middot; MUST PICK EVERY GAME FOR LAST PLACE
      </div>
    </div>
    <div className="crd" style={{ padding: 0, overflow: "hidden" }}><div style={{ padding: "16px 16px 0" }}><div className="crd-t">LEADERBOARD</div></div>
      <div style={{ overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
        <table style={{ borderCollapse: "collapse", width: "100%", minWidth: 480 }}>
          <thead>
            <tr style={{ borderBottom: "2px solid var(--bdr)" }}>
              <th style={{ ...th, padding: "8px 8px", textAlign: "center", width: 28 }}>#</th>
              <th style={{ ...th, padding: "8px 8px", textAlign: "left" }}>PLAYER</th>
              <th style={{ ...th, textAlign: "right", width: 36 }}>PTS</th>
              <th style={{ ...th, textAlign: "right", width: 56 }}>W-L-P</th>
              <th style={{ ...th, textAlign: "center", width: 36, background: "var(--bg3)", borderLeft: "2px solid var(--bdr)" }}>GRD</th>
              <th style={{ ...th, textAlign: "center", width: 36, background: "var(--bg3)" }}>TOT</th>
              <th style={{ ...th, textAlign: "center", width: 36, background: "var(--bg3)" }}>LEFT</th>
            </tr>
          </thead>
          <tbody>
            {st.length === 0 ? <tr><td colSpan={7}><div className="ey"><p>No players registered yet.</p></div></td></tr> : st.map((s, i) => {
              const isFirst = i === 0 && n > 1 && groupTotal > 0, isToilet = s.un === toiletUser, isMe = s.un === currentUser;
              const rem = totalAvailable - s.graded;
              return <tr key={s.un} style={{ borderBottom: "1px solid var(--bdr)", background: isMe ? "#eef2ff" : isFirst ? "rgba(22,163,74,.04)" : isToilet ? "var(--rg)" : "transparent" }}>
                <td style={{ padding: "10px 8px", textAlign: "center", fontSize: 18, fontWeight: 900, color: isFirst ? "var(--g)" : isToilet ? "var(--red)" : isMe ? "var(--blu)" : "var(--t5)" }}>{i + 1}</td>
                <td style={{ padding: "10px 8px", fontWeight: isMe ? 800 : 600, fontSize: 12, color: isMe ? "var(--blu)" : "var(--t2)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 180 }}>
                  {getUserDisplay(s.ud)}{isMe && <span style={{ fontFamily: "var(--fm)", fontSize: 7, color: "var(--blu)", marginLeft: 4 }}>YOU</span>}{!s.full && <span title={`Missed ${s.missed} game${s.missed > 1 ? "s" : ""}`} style={{ fontFamily: "var(--fm)", fontSize: 7, color: "var(--red)", marginLeft: 4 }}>INELIGIBLE</span>}
                </td>
                <td style={{ padding: "10px 6px", textAlign: "right", fontFamily: "var(--fm)", fontWeight: 700, color: "var(--navy)", fontSize: 14 }}>{s.pts}</td>
                <td style={{ padding: "10px 6px", textAlign: "right", fontFamily: "var(--fm)", fontSize: 10, color: "var(--t4)" }}>{s.w}-{s.l}-{s.p}</td>
                <td style={{ padding: "10px 6px", textAlign: "center", fontFamily: "var(--fm)", fontSize: 11, color: "var(--t3)", fontWeight: 600, background: "var(--bg3)", borderLeft: "2px solid var(--bdr)" }}>{s.graded}</td>
                <td style={{ padding: "10px 6px", textAlign: "center", fontFamily: "var(--fm)", fontSize: 11, color: "var(--t4)", background: "var(--bg3)" }}>{totalAvailable}</td>
                <td style={{ padding: "10px 6px", textAlign: "center", fontFamily: "var(--fm)", fontSize: 11, fontWeight: 700, color: rem > 0 ? "var(--navy)" : "var(--t5)", background: "var(--bg3)" }}>{rem}</td>
              </tr>;
            })}
          </tbody>
        </table>
      </div>
    </div>
    <div style={{ marginTop: 8, fontSize: 9, color: "var(--t5)", fontFamily: "var(--fm)", textAlign: "center", lineHeight: 1.8 }}>
      GRD = Graded (W+L+P) &middot; TOT = Total games this bowl season &middot; LEFT = Remaining to be graded &middot; INELIGIBLE = missed a game, out of last place money &middot; Tiebreaker: most wins
    </div>
  </div>);
}

// ─── Trash Talk ──────────────────────────────────────────────────────────────
function TrashTalk({ user, userData }) {
  const [msgs, setMsgs] = useState([]); const [val, setVal] = useState(""); const [busy, setBusy] = useState(true); const btm = useRef(null);
  const load = useCallback(async () => { setMsgs((await S.getShared(K.chat)) || []); setBusy(false); }, []);
  useEffect(() => { load(); const i = setInterval(load, 15000); return () => clearInterval(i); }, [load]);
  useEffect(() => { btm.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [msgs.length]);
  const send = async () => { const v = val.trim(); if (!v || v.length > 500) return; const m = (await S.getShared(K.chat)) || []; m.push({ user, displayName: getUserDisplay(userData), text: v, time: Date.now() }); if (m.length > 200) m.splice(0, m.length - 200); await S.setShared(K.chat, m); setVal(""); setMsgs(m); };
  return (<div className="an"><div className="st">TRASH TALK</div><div className="cw"><div className="cf-feed">
    {busy ? <div className="ey ld">Loading...</div> : msgs.length === 0 ? <div className="ey"><p>No messages yet. Be the first to talk trash.</p></div> :
      msgs.map((m, i) => <div key={i} className={cn("cb", m.user === user && "me")}><div className="cbu">{m.displayName || m.user}</div><div className="cbt">{m.text}</div><div className="cbts">{new Date(m.time).toLocaleString()}</div></div>)}
    <div ref={btm} /></div><div className="ci">
      <input className="inp" placeholder="Talk trash..." value={val} onChange={e => setVal(e.target.value.slice(0, 500))} onKeyDown={e => e.key === "Enter" && send()} maxLength={500} />
      {val.length > 400 && <span className="char-count">{500 - val.length}</span>}
      <button className="btn btn-navy btn-sm" onClick={send} disabled={!val.trim()}>SEND</button>
    </div></div></div>);
}

// ─── History ─────────────────────────────────────────────────────────────────
function History({ games, myPicks, now }) {
  const mine = games.filter(g => inPool(g) && (myPicks[g.id] || hasStarted(g, now)));
  const days = groupByDay(mine).reverse();
  return (<div className="an"><div className="st">MY PICK HISTORY</div>
    {days.length === 0 ? <div className="ey"><p>No picks yet. Head to Picks to get started.</p></div> : days.map(d => {
      let rw = 0, rl = 0, rp = 0, miss = 0;
      d.games.forEach(g => { const pk = myPicks[g.id]; if (autoLoss(g, pk)) { rl++; return; } if (!pk) { miss++; return; } const r = g.results && g.results[pk]; if (r === "win") rw++; else if (r === "loss") rl++; else if (r === "push") rp++; });
      return <div key={d.day} className="crd" style={{ marginBottom: 14 }}>
        <div className="crd-t">{fmtDay(d.day)}
          {(rw + rl + rp > 0) && <span className="bdg bdg-g">{rw}-{rl}-{rp}</span>}
          {miss > 0 && <span className="bdg bdg-r">{miss} MISSED</span>}
        </div>
        {d.games.map(g => {
          const pick = myPicks[g.id]; const started = hasStarted(g, now); const st = pick && g.results ? g.results[pick] : null;
          return <div key={g.id} className="hi"><div><div style={{ fontFamily: "var(--fm)", fontSize: 9, color: "var(--t5)" }}>{g.bowl}: {matchup(g)}{g.final && isNum(g.awayScore) ? ` (${g.awayScore}-${g.homeScore})` : ""}</div>
            <div style={{ fontSize: 13, marginTop: 3, display: "flex", alignItems: "center", gap: 7 }}>{pick ? <><Logo team={pick === "home" ? g.home : g.away} size={18} />{pickLabel(g, pick)}{!started && !g.lineFinal && <span className="ln-tag ln-float">LINE NOT FINAL</span>}</> : <span style={{ color: "var(--red)" }}>No pick made{autoLoss(g, pick) ? ". Counted as a loss, still eligible for last place." : ""}</span>}</div></div>
            {pick ? (started ? <ResultBadge st={st} /> : <span className="rb rq">UPCOMING</span>) : autoLoss(g, pick) ? <ResultBadge st="loss" /> : <span className="rb rl">MISSED</span>}</div>;
        })}
      </div>;
    })}
  </div>);
}

// ─── Commissioner ────────────────────────────────────────────────────────────
function numOrNull(v) { const s = String(v ?? "").trim().replace(/^\+/, ""); if (s === "") return null; if (/^(pk|pick|even)$/i.test(s)) return 0; const n = Number(s); return isNaN(n) ? NaN : n; }

function GameAdmin({ g, ov, saveOv, now }) {
  const [sp, setSp] = useState(ov.line && isNum(ov.line.spread) ? String(ov.line.spread) : "");
  const [tot, setTot] = useState(ov.line && isNum(ov.line.total) ? String(ov.line.total) : "");
  const [as, setAs] = useState(ov.score ? String(ov.score.away) : "");
  const [hs, setHs] = useState(ov.score ? String(ov.score.home) : "");
  const [msg, setMsg] = useState("");
  const started = hasStarted(g, now);

  const saveLine = async () => {
    const s = numOrNull(sp), t = numOrNull(tot);
    if (s === null || t === null || isNaN(s) || isNaN(t) || t <= 0) { setMsg("Enter both a spread and a total, for example -3.5 and 48.5."); return; }
    setMsg(""); await saveOv(g.id, { line: { spread: s, total: t } }, "Manual line saved and locked");
  };
  const clearLine = async () => { setSp(""); setTot(""); setMsg(""); await saveOv(g.id, { line: null }, "Manual line cleared"); };
  const saveScore = async () => {
    const a = numOrNull(as), h = numOrNull(hs);
    if (a === null || h === null || isNaN(a) || isNaN(h) || a < 0 || h < 0) { setMsg("Enter both final scores."); return; }
    setMsg(""); await saveOv(g.id, { score: { away: a, home: h } }, "Final score saved and graded");
  };
  const clearScore = async () => { setAs(""); setHs(""); setMsg(""); await saveOv(g.id, { score: null }, "Manual score cleared"); };

  const lineDesc = !hasLine(g) ? "No line yet"
    : g.lineSrc === "manual" ? `${favText(g)}, O/U ${g.total} · set by hand, FINAL`
    : g.lineSrc === "baseline" ? `${favText(g)}, O/U ${g.total} · opening line, waiting on first pull`
    : `${favText(g)}, O/U ${g.total} · ${g.provider || "ESPN"}${g.lineFinal ? ", FINAL" : `, moves until ${fmtWhen(g.lockAt)}`}`;
  const res = g.results;
  const resDesc = res
    ? [res.away ? (res.away === "win" && res.home === "win" ? "Both teams count as a win" : res.away === "push" ? "Spread: push" : `${(res.away === "win" ? g.away : g.home).name} covered`) : null, res.over ? (res.over === "push" ? "Total: push" : res.over === "win" ? "Over hit" : "Under hit") : null].filter(Boolean).join(" · ")
    : started ? "Not graded yet" : "Not played yet";
  const lineMissing = !g.excluded && g.teamsSet && now >= g.lockAt && !g.lineFinal;

  return (
    <div className="adm" style={g.excluded ? { opacity: .55 } : null}>
      <div className="adm-h">
        <Logo team={g.away} size={22} /><span className="adm-t">{g.away.name} at {g.home.name}</span><Logo team={g.home} size={22} />
        {g.excluded && <span className="bdg bdg-r">EXCLUDED</span>}
        {g.missLoss && <span className="bdg bdg-y">MISSED PICKS = LOSS</span>}
        {res ? <span className="bdg bdg-g">GRADED{g.manualResult ? " BY HAND" : ""}</span> : started && inPool(g) ? <span className="bdg bdg-y">NEEDS GRADE</span> : null}
        {lineMissing && !g.final && <span className="bdg bdg-r">LINE NOT LOCKED</span>}
        {g.called && !g.excluded && <span className="bdg bdg-r">CANCELED OR POSTPONED</span>}
      </div>
      <div className="adm-s">
        {g.bowl} · {fmtKick(g.date)}<br />
        LINE: {lineDesc}<br />
        SCORE: {isNum(g.awayScore) ? `${g.away.abbr} ${g.awayScore}, ${g.home.abbr} ${g.homeScore}${g.final ? " (final" + (g.scoreSrc === "manual" ? ", entered by hand)" : ")") : " (live)"}` : "none yet"} · RESULT: {resDesc}
      </div>

      <div className="adm-g">
        <div><label className="lbl">{g.home.abbr || "Home"} spread</label><input className="inp" inputMode="decimal" placeholder="e.g. -3.5" value={sp} onChange={e => setSp(e.target.value)} /></div>
        <div><label className="lbl">Total (O/U)</label><input className="inp" inputMode="decimal" placeholder="e.g. 48.5" value={tot} onChange={e => setTot(e.target.value)} /></div>
        <div className="adm-btns"><button className="btn btn-navy btn-sm" onClick={saveLine}>SET LINE</button>{ov.line && <button className="btn btn-gh btn-sm" onClick={clearLine}>CLEAR</button>}</div>
      </div>
      <div className="adm-g">
        <div><label className="lbl">{g.away.abbr || "Away"} final score</label><input className="inp" inputMode="numeric" placeholder="e.g. 24" value={as} onChange={e => setAs(e.target.value)} /></div>
        <div><label className="lbl">{g.home.abbr || "Home"} final score</label><input className="inp" inputMode="numeric" placeholder="e.g. 27" value={hs} onChange={e => setHs(e.target.value)} /></div>
        <div className="adm-btns"><button className="btn btn-navy btn-sm" onClick={saveScore}>SET SCORE</button>{ov.score && <button className="btn btn-gh btn-sm" onClick={clearScore}>CLEAR</button>}</div>
      </div>
      <div className="adm-g2">
        <div><label className="lbl">Spread result</label><select className="gs" value={ov.ats || ""} onChange={e => saveOv(g.id, { ats: e.target.value || null }, "Spread result saved")}>
          <option value="">Auto (from score and line)</option><option value="away">{g.away.name} covered</option><option value="home">{g.home.name} covered</option><option value="push">Push</option><option value="both">Both teams win (line dispute)</option></select></div>
        <div><label className="lbl">Total result</label><select className="gs" value={ov.ou || ""} onChange={e => saveOv(g.id, { ou: e.target.value || null }, "Total result saved")}>
          <option value="">Auto (from score and line)</option><option value="over">Over hit</option><option value="under">Under hit</option><option value="push">Push</option></select></div>
      </div>
      {msg && <div className="lerr" style={{ marginBottom: 10 }}>{msg}</div>}
      <button className="btn btn-gh btn-sm" onClick={() => saveOv(g.id, { excluded: g.excluded ? null : true }, g.excluded ? "Game added back to the pool" : "Game removed from the pool")}>{g.excluded ? "ADD BACK TO POOL" : "EXCLUDE FROM POOL"}</button>
      {" "}<button className="btn btn-gh btn-sm" title="Players with no pick on this game get a loss instead of a missed game, so they stay eligible for last place" onClick={() => saveOv(g.id, { missLoss: g.missLoss ? null : true }, g.missLoss ? "Missed picks count as missed again" : "Missed picks on this game now count as a loss")}>{g.missLoss ? "STOP COUNTING MISSED PICKS AS A LOSS" : "COUNT MISSED PICKS AS A LOSS"}</button>
    </div>
  );
}

function PayRow({ un, ud, rec, savePaid }) {
  const [note, setNote] = useState(rec.note || "");
  useEffect(() => { setNote(rec.note || ""); }, [rec.note]);
  const isPaid = !!rec.paid;
  return (
    <div className={cn("pay-row", isPaid && "ok")}>
      <div className="pay-who">
        <div className="um-name">{getUserDisplay(ud)}</div>
        <div className="um-info">{isPaid ? `Paid${rec.at ? " " + new Date(rec.at).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : ""}` : "Not paid"}</div>
      </div>
      <input className="inp pay-note" placeholder="Note (Venmo, cash...)" value={note} maxLength={60}
        onChange={e => setNote(e.target.value)} onBlur={() => { if (note.trim() !== (rec.note || "")) savePaid(un, { note: note.trim() }); }} onKeyDown={e => e.key === "Enter" && e.target.blur()} />
      <button className={cn("btn btn-sm pay-btn", isPaid ? "btn-g" : "btn-gh")} onClick={() => savePaid(un, { paid: !isPaid })}>{isPaid ? "\u2713 PAID" : "MARK PAID"}</button>
    </div>
  );
}

function Commish({ games, overrides, setOverrides, allPicks, setAllPicks, users, setUsers, paid, setPaid, adminSeq, meta, pullNow, showToast, now }) {
  const [subTab, setSubTab] = useState("games");
  const days = useMemo(() => groupByDay(games), [games]);
  const defaultDay = (days.find(d => d.games.some(g => !g.final && !g.excluded)) || days[0] || {}).day;
  const [selDay, setSelDay] = useState(null);
  const day = days.find(d => d.day === (selDay || defaultDay)) || days[0];
  const [editUser, setEditUser] = useState(null); const [editDay, setEditDay] = useState(null);
  const [pulling, setPulling] = useState(false);
  const players = Object.entries(users).filter(([u]) => u !== COMMISSIONER_USER);

  const [payFlt, setPayFlt] = useState("all");
  // Commissioner saves run one at a time, in order, so two quick clicks can never overwrite each other.
  const saveQueue = useRef(Promise.resolve());
  const inOrder = fn => { const run = saveQueue.current.then(fn, fn); saveQueue.current = run.catch(() => {}); return run; };
  const savePaid = (un, patch) => inOrder(async () => {
    adminSeq.current++;
    const fresh = (await S.getShared(K.paid)) || {};
    const cur = { ...(fresh[un] || {}), ...patch };
    if ("paid" in patch) { if (patch.paid) cur.at = Date.now(); else delete cur.at; }
    const up = { ...fresh, [un]: cur };
    if (!cur.paid && !cur.note) delete up[un];
    const ok = await S.setShared(K.paid, up);
    adminSeq.current++;
    if (ok) { setPaid(up); if ("paid" in patch) showToast(patch.paid ? "Marked as paid" : "Marked as not paid"); } else showToast("Could not save. Try again.");
  });
  const saveOv = (gid, patch, toast) => inOrder(async () => {
    adminSeq.current++;
    const fresh = (await S.getShared(K.overrides)) || {};
    const cur = { ...(fresh[gid] || {}) };
    for (const [k, v] of Object.entries(patch)) { if (v === null || v === undefined || v === "") delete cur[k]; else cur[k] = v; }
    const up = { ...fresh }; if (Object.keys(cur).length) up[gid] = cur; else delete up[gid];
    const ok = await S.setShared(K.overrides, up);
    adminSeq.current++;
    if (ok) { setOverrides(up); if (toast) showToast(toast); } else showToast("Could not save. Try again.");
  });
  const doPull = async () => { setPulling(true); const ok = await pullNow(); setPulling(false); showToast(ok ? "Lines and scores pulled from ESPN" : "Pull failed. Lines can still be set by hand."); };
  const removeUser = async un => {
    const freshUsers = (await S.getShared(K.users)) || {};
    delete freshUsers[un];
    await S.setShared(K.users, freshUsers);
    setUsers(freshUsers);
    setAllPicks(ap => { const n = { ...ap }; delete n[un]; return n; });
    await S.setShared(K.picks(un), null);
    const freshPaid = (await S.getShared(K.paid)) || {};
    if (freshPaid[un]) { adminSeq.current++; delete freshPaid[un]; await S.setShared(K.paid, freshPaid); setPaid(freshPaid); }
    showToast("User removed");
  };
  const editUserPick = async (un, gid, val) => {
    const g = games.find(x => x.id === gid);
    const fresh = withPick((await S.getShared(K.picks(un))) || {}, gid, val === "" ? null : val, { ...(g ? pickStamp(g) : { at: Date.now() }), by: COMMISSIONER_USER });
    await S.setShared(K.picks(un), fresh);
    setAllPicks(ap => ({ ...ap, [un]: fresh }));
    showToast("Pick updated");
  };

  const [resetPwUser, setResetPwUser] = useState(null); const [newPw, setNewPw] = useState("");
  const resetPassword = async un => {
    if (!newPw.trim() || newPw.trim().length < 3) { showToast("Password must be 3+ characters"); return; }
    const freshUsers = (await S.getShared(K.users)) || {};
    if (!freshUsers[un]) return;
    freshUsers[un].password = simpleHash(newPw.trim());
    await S.setShared(K.users, freshUsers);
    setUsers(freshUsers); setResetPwUser(null); setNewPw("");
    showToast(`Password reset for ${un}`);
  };

  const [confirmReset, setConfirmReset] = useState(false);
  const resetPool = async () => {
    if (!confirmReset) { setConfirmReset(true); return; }
    const freshUsers = (await S.getShared(K.users)) || {};
    for (const un of Object.keys(freshUsers)) { await S.setShared(K.picks(un), null); }
    const keep = freshUsers[COMMISSIONER_USER] ? { [COMMISSIONER_USER]: freshUsers[COMMISSIONER_USER] } : {};
    adminSeq.current++;
    await S.setShared(K.users, keep); await S.setShared(K.overrides, {}); await S.setShared(K.chat, []); await S.setShared(K.paid, {});
    setUsers(keep); setOverrides({}); setPaid({}); setAllPicks({}); setConfirmReset(false); showToast("Pool reset. Starting fresh.");
  };

  const unlocked = games.filter(g => !g.excluded && g.teamsSet && now >= g.lockAt && !g.lineFinal && !g.final);
  const ungraded = games.filter(g => inPool(g) && !g.results && !g.called && (g.final || now > g.kick + 5 * 3600000)).length;
  const called = games.filter(g => !g.excluded && g.called);
  const eDay = days.find(d => d.day === (editDay || defaultDay)) || days[0];

  return (<div className="an"><div className="st">COMMISSIONER PANEL</div>
    <div className="stabs">
      <button className={cn("stab", subTab === "games" && "on")} onClick={() => setSubTab("games")}>LINES & SCORES</button>
      <button className={cn("stab", subTab === "pay" && "on")} onClick={() => setSubTab("pay")}>PAYMENTS</button>
      <button className={cn("stab", subTab === "users" && "on")} onClick={() => setSubTab("users")}>USERS</button>
      <button className={cn("stab", subTab === "editpicks" && "on")} onClick={() => setSubTab("editpicks")}>EDIT PICKS</button>
      <button className={cn("stab", subTab === "reset" && "on")} onClick={() => setSubTab("reset")} style={subTab === "reset" ? { background: "var(--red)" } : {}}>RESET</button>
    </div>

    {subTab === "games" && <>
      <div className="crd">
        <div className="crd-t">LINE & SCORE FEED
          {meta && meta.lastError ? <span className="bdg bdg-r">LAST PULL FAILED</span> : meta && meta.lastSync ? <span className="bdg bdg-g">CONNECTED</span> : <span className="bdg bdg-y">NOT PULLED YET</span>}
        </div>
        <p style={{ fontSize: 12, color: "var(--t3)", lineHeight: 1.7, marginBottom: 12 }}>
          Lines and final scores come from ESPN, which carries DraftKings odds. The site pulls them on its own. Each game's line keeps updating until 12:00 AM Pacific on game day, then it locks and never changes. Games grade themselves when ESPN marks them final. Anything you set by hand below beats the feed.
        </p>
        <div className="adm-s" style={{ marginBottom: 12 }}>
          LAST PULL: {meta && meta.lastSync ? fmtWhen(meta.lastSync) : "never"}{meta && meta.lastError ? ` · ERROR: ${meta.lastError}` : ""}
        </div>
        <button className="btn btn-navy" style={{ width: "100%" }} onClick={doPull} disabled={pulling}>{pulling ? "PULLING..." : "PULL LINES & SCORES NOW"}</button>
        {unlocked.length > 0 && <div className="missed" style={{ marginTop: 12, marginBottom: 0 }}>{unlocked.length} game{unlocked.length > 1 ? "s are" : " is"} past the midnight lock without a final line: {unlocked.map(g => g.bowl).join(", ")}. Pull now, or set the line by hand.</div>}
        {called.length > 0 && <div className="missed" style={{ marginTop: 12, marginBottom: 0 }}>ESPN lists {called.map(g => g.bowl).join(", ")} as canceled or postponed. If it will not be played, use EXCLUDE FROM POOL on that game so nobody is charged with a missed pick.</div>}
        {ungraded > 0 && <div className="not-sub-banner" style={{ marginTop: 12, marginBottom: 0 }}>{ungraded} finished game{ungraded > 1 ? "s need" : " needs"} a grade. Pull now, or enter the final score by hand.</div>}
      </div>

      {day && <>
        <div className="fld"><label className="lbl">Game Day</label><select className="inp" value={day.day} onChange={e => setSelDay(e.target.value)}>
          {days.map(d => { const pg = d.games.filter(g => inPool(g)); const gr = pg.filter(g => g.results).length; return <option key={d.day} value={d.day}>{fmtDay(d.day)} · {d.games.length} game{d.games.length > 1 ? "s" : ""}{pg.length && gr === pg.length ? " · graded" : ""}</option>; })}
        </select></div>
        <div className="lbar"><div style={{ color: "var(--t3)", fontSize: 11 }}>Lines for this day lock {fmtWhen(day.games[0].lockAt)}</div><div>{now >= day.games[0].lockAt ? <span className="bdg bdg-r">LOCK TIME PASSED</span> : <span className="bdg bdg-g">LINES STILL MOVING</span>}</div></div>
        <div className="crd">
          {day.games.map(g => <GameAdmin key={g.id} g={g} ov={overrides[g.id] || {}} saveOv={saveOv} now={now} />)}
        </div>
      </>}
    </>}

    {subTab === "pay" && (() => {
      const buy = PAYOUT_INFO.buyIn, nPaid = players.filter(([un]) => (paid[un] || {}).paid).length, nOwe = players.length - nPaid;
      const list = players.filter(([un]) => payFlt === "all" || (payFlt === "paid") === !!(paid[un] || {}).paid)
        .sort((a, b) => (!!(paid[a[0]] || {}).paid - !!(paid[b[0]] || {}).paid) || getUserDisplay(a[1]).localeCompare(getUserDisplay(b[1])));
      return <>
        <div className="crd">
          <div className="crd-t">BUY-INS <span className={cn("bdg", nOwe === 0 && players.length ? "bdg-g" : "bdg-navy")}>{nPaid} OF {players.length} PAID</span></div>
          <div className="pay-sum">
            <div className="pay-stat"><div className="pay-stat-v" style={{ color: "var(--g)" }}>${nPaid * buy}</div><div className="pay-stat-l">Collected</div></div>
            <div className="pay-stat"><div className="pay-stat-v" style={{ color: nOwe ? "var(--red)" : "var(--t4)" }}>${nOwe * buy}</div><div className="pay-stat-l">Still owed</div></div>
            <div className="pay-stat"><div className="pay-stat-v">${players.length * buy}</div><div className="pay-stat-l">Full pot at ${buy} each</div></div>
          </div>
          <div className="prog" style={{ marginBottom: 0 }}><div className={cn("prog-fill", nOwe === 0 ? "full" : "part")} style={{ width: `${players.length ? (nPaid / players.length) * 100 : 0}%` }} /></div>
        </div>
        <div className="flt">
          <button className={cn(payFlt === "all" && "on")} onClick={() => setPayFlt("all")}>EVERYONE ({players.length})</button>
          <button className={cn(payFlt === "unpaid" && "on")} onClick={() => setPayFlt("unpaid")}>NOT PAID ({nOwe})</button>
          <button className={cn(payFlt === "paid" && "on")} onClick={() => setPayFlt("paid")}>PAID ({nPaid})</button>
        </div>
        <div className="crd">
          {players.length === 0 ? <div className="ey"><p>No players registered yet.</p></div>
            : list.length === 0 ? <div className="ey"><p>{payFlt === "unpaid" ? "Everyone has paid." : "Nobody has paid yet."}</p></div>
            : list.map(([un, ud]) => <PayRow key={un} un={un} ud={ud} rec={paid[un] || {}} savePaid={savePaid} />)}
        </div>
        <div style={{ fontSize: 10, color: "var(--t4)", fontFamily: "var(--fm)", textAlign: "center", lineHeight: 1.7 }}>Only you can see this tab. Players do not see who has or has not paid.</div>
      </>;
    })()}

    {subTab === "users" && <div className="crd">
      {(() => { const paidCount = players.filter(([un]) => (paid[un] || {}).paid).length, unpaidCount = players.length - paidCount;
        return <div className="crd-t">MANAGE USERS <span className="bdg bdg-navy">{players.length} PLAYERS</span>
          <span className="bdg bdg-g">{paidCount} PAID</span>
          {unpaidCount > 0 && <span className="bdg bdg-r">{unpaidCount} UNPAID</span>}
        </div>; })()}
      {players.length === 0 ? <div className="ey"><p>No players registered yet.</p></div> :
        players.map(([un, ud]) => {
          const up = allPicks[un] || {}; const open = games.filter(g => inPool(g)); const made = open.filter(g => up[g.id]).length; const isPaid = !!(paid[un] || {}).paid;
          return <div key={un} style={{ borderBottom: "1px solid var(--bdr)", padding: "10px 0" }}>
            <div className="um-row" style={{ borderBottom: "none", padding: 0 }}>
              <div role="button" aria-label={isPaid ? "Mark as not paid" : "Mark as paid"} style={{ display: "flex", alignItems: "center", cursor: "pointer", flex: "0 0 auto" }} onClick={() => savePaid(un, { paid: !isPaid })}>
                <div style={{ width: 22, height: 22, borderRadius: 4, border: isPaid ? "2px solid var(--g)" : "2px solid var(--bdr2)", background: isPaid ? "var(--gg)" : "var(--bg)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, color: "var(--g)", fontWeight: 800, transition: "all .15s" }}>{isPaid ? "\u2713" : ""}</div>
              </div>
              <div className="um-name">{getUserDisplay(ud)}</div>
              <div className="um-info">{isPaid ? <span style={{ color: "var(--g)", fontWeight: 700 }}>PAID</span> : <span style={{ color: "var(--red)", fontWeight: 700 }}>UNPAID</span>}</div>
              <div className="um-info">{made}/{open.length} picks</div>
              <button className="btn btn-gh btn-sm" onClick={() => { setResetPwUser(resetPwUser === un ? null : un); setNewPw(""); }}>PW</button>
              <button className="btn btn-d btn-sm" onClick={() => removeUser(un)}>REMOVE</button>
            </div>
            {resetPwUser === un && <div style={{ display: "flex", gap: 8, marginTop: 8, alignItems: "center" }}>
              <input className="inp" style={{ fontSize: 12, padding: "8px 10px", flex: 1 }} type="text" placeholder="New password" value={newPw} onChange={e => setNewPw(e.target.value)} onKeyDown={e => e.key === "Enter" && resetPassword(un)} />
              <button className="btn btn-navy btn-sm" onClick={() => resetPassword(un)} disabled={!newPw.trim()}>RESET</button>
              <button className="btn btn-gh btn-sm" onClick={() => { setResetPwUser(null); setNewPw(""); }}>CANCEL</button>
            </div>}
          </div>;
        })}
    </div>}

    {subTab === "editpicks" && <>
      <div className="fld"><label className="lbl">Player</label><select className="inp" value={editUser || ""} onChange={e => setEditUser(e.target.value || null)}>
        <option value="">Select player...</option>{players.map(([un, ud]) => <option key={un} value={un}>{getUserDisplay(ud)}</option>)}</select></div>
      {editUser && users[editUser] && eDay ? <>
        <div className="fld"><label className="lbl">Game Day</label><select className="inp" value={eDay.day} onChange={e => setEditDay(e.target.value)}>
          {days.map(d => <option key={d.day} value={d.day}>{fmtDay(d.day)}</option>)}</select></div>
        <div className="crd"><div className="crd-t">{getUserDisplay(users[editUser])}: {fmtDay(eDay.day)}</div>
          {eDay.games.filter(g => inPool(g)).length === 0 ? <div style={{ color: "var(--t4)", fontSize: 12, fontFamily: "var(--fm)" }}>No games open for picks on this day.</div> :
            eDay.games.filter(g => inPool(g)).map(g => <div key={g.id} style={{ padding: "10px 0", borderBottom: "1px solid var(--bdr)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
                <Logo team={g.away} size={20} /><span style={{ fontWeight: 700, fontSize: 12 }}>{matchup(g)}</span><Logo team={g.home} size={20} />
                <span style={{ fontFamily: "var(--fm)", fontSize: 10, color: "var(--t4)", marginLeft: "auto" }}>{favText(g)} / O/U {isNum(g.total) ? g.total : "n/a"}</span></div>
              <select className="inp" style={{ fontSize: 12 }} value={(allPicks[editUser] || {})[g.id] || ""} onChange={e => editUserPick(editUser, g.id, e.target.value)}>
                <option value="">No pick</option>{SIDES.filter(sd => sideOpen(g, sd)).map(sd => <option key={sd} value={sd}>{pickLabel(g, sd)}</option>)}</select>
              {(() => { const pk = (allPicks[editUser] || {})[g.id], m = pickMeta(allPicks[editUser], g.id); if (!pk) return null;
                return <div className="adm-s" style={{ margin: "6px 0 0" }}>{m ? <>{m.by ? "Set by commissioner" : "Picked"} {fmtWhen(m.at)} · line showing then: {lineAsText(g, m.spread, m.total)}{m.final ? " (final)" : " (not final yet)"}</> : "Pick time not recorded (made before Dec 18)"}</div>; })()}</div>)}
        </div>
      </> : <div className="ey"><p>Select a player above to view and edit their picks.</p></div>}
    </>}

    {subTab === "reset" && <div className="crd">
      <div className="crd-t" style={{ color: "var(--red)" }}>DANGER ZONE</div>
      <p style={{ fontSize: 13, color: "var(--t3)", lineHeight: 1.6, marginBottom: 16 }}>
        This permanently deletes every player account, every pick, the payment list, every line or score you set by hand, and the chat.
        Your commissioner login and the lines pulled from ESPN are kept. This cannot be undone.
      </p>
      {!confirmReset ?
        <button className="btn btn-d" onClick={resetPool} style={{ width: "100%", padding: "14px 24px", fontSize: 13 }}>
          RESET ENTIRE POOL
        </button>
        : <div>
          <div style={{ background: "var(--rg)", border: "1px solid rgba(220,38,38,.2)", borderRadius: 6, padding: 14, marginBottom: 12, fontSize: 13, color: "var(--red)", fontWeight: 700, textAlign: "center" }}>
            ARE YOU SURE? THIS DELETES ALL PLAYERS AND PICKS.
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn btn-gh" onClick={() => setConfirmReset(false)} style={{ flex: 1 }}>CANCEL</button>
            <button className="btn btn-d" onClick={resetPool} style={{ flex: 1, background: "var(--red)", color: "#fff", border: "none" }}>YES, RESET NOW</button>
          </div>
        </div>}
    </div>}
  </div>);
}

// ─── App ─────────────────────────────────────────────────────────────────────
export default function App() {
  const [user, setUser] = useState(null); const [userData, setUserData] = useState(null); const [tab, setTab] = useState("picks");
  const [synced, setSynced] = useState({}); const [meta, setMeta] = useState(null); const [overrides, setOverrides] = useState({});
  const [allPicks, setAllPicks] = useState({}); const [users, setUsers] = useState({}); const [loaded, setLoaded] = useState(false);
  const [toast, setToast] = useState(null); const [saveState, setSaveState] = useState("saved");
  const [paid, setPaid] = useState({}); const adminSeq = useRef(0); // bumped whenever the commissioner saves something
  const now = useNow(15000); const lastRefresh = useRef(0);
  const isCom = user === COMMISSIONER_USER;
  const showToast = useCallback(msg => setToast(msg), []);
  const clearToast = useCallback(() => setToast(null), []);

  const games = useMemo(() => buildGames(synced, overrides), [synced, overrides]);
  const myPicks = (user && allPicks[user]) || {};

  // Pick saving: update the screen right away, then write to storage in order.
  const myPicksRef = useRef({}); const writeSeq = useRef(0); const pending = useRef(0); const queue = useRef(Promise.resolve());
  useEffect(() => { if (pending.current === 0) myPicksRef.current = myPicks; });

  // Restore session on mount
  useEffect(() => { const s = loadSession(); if (s) { setUser(s.user); setUserData(s.userData); } }, []);

  const handleLogout = useCallback(() => { clearSession(); setUser(null); setUserData(null); setTab("picks"); setLoaded(false); setAllPicks({}); myPicksRef.current = {}; }, []);

  const applySync = useCallback(d => { if (d && d.games) { setSynced(d.games); setMeta(d.meta || null); return true; } return false; }, []);

  const loadData = useCallback(async () => {
    if (!user) return;
    const seq = writeSeq.current, aSeq = adminSeq.current;
    const [syncRes, base] = await Promise.all([S.sync(false), S.getMany([K.users, K.overrides, K.paid])]);
    if (!applySync(syncRes)) { const g = await S.getShared(K.games); if (g) setSynced(g); }
    if (!base) return false; // storage unreachable, try again on the next refresh
    const u = base[K.users] || {};
    if (!u[user]) { handleLogout(); return true; } // account no longer exists (pool was reset)
    const names = Object.keys(u).filter(un => un !== COMMISSIONER_USER);
    const vals = await S.getMany(names.map(K.picks));
    if (!vals) return false;
    setUsers(u);
    // Skip these if the commissioner saved a change while this refresh was in flight.
    if (aSeq === adminSeq.current) { setOverrides(base[K.overrides] || {}); setPaid(base[K.paid] || {}); }
    const pe = {}; for (const un of names) { const p = vals[K.picks(un)]; if (p) pe[un] = p; }
    // If a pick was saved while this refresh was in flight, keep the newer local copy.
    const stale = seq !== writeSeq.current || pending.current > 0;
    setAllPicks(prev => (stale && prev[user] ? { ...pe, [user]: prev[user] } : pe));
    setLoaded(true);
    return true;
  }, [user, applySync, handleLogout]);

  // First load: keep retrying every few seconds until storage answers.
  useEffect(() => {
    if (!user) return;
    let dead = false, timer = null;
    const attempt = async () => { const ok = await loadData(); if (!ok && !dead) timer = setTimeout(attempt, 5000); };
    attempt();
    return () => { dead = true; if (timer) clearTimeout(timer); };
  }, [user, loadData]);
  useEffect(() => {
    if (!user) return;
    const i = setInterval(() => { if (typeof document === "undefined" || !document.hidden) loadData(); }, 60000);
    return () => clearInterval(i);
  }, [user, loadData]);

  const onPick = useCallback((g, side) => {
    if (!user || isCom) return;
    if (hasStarted(g, Date.now())) { showToast("That game has kicked off. Picks are locked."); return; }
    if (!inPool(g) || !sideOpen(g, side)) return;
    const removing = myPicksRef.current[g.id] === side;
    const stamp = pickStamp(g);
    const next = withPick(myPicksRef.current, g.id, removing ? null : side, stamp);
    myPicksRef.current = next; writeSeq.current++; pending.current++;
    setAllPicks(ap => ({ ...ap, [user]: next })); setSaveState("saving");
    queue.current = queue.current.then(async () => {
      let ok = false;
      try {
        const fresh = withPick((await S.getShared(K.picks(user))) || {}, g.id, removing ? null : side, stamp);
        ok = await S.setShared(K.picks(user), fresh);
      } catch { ok = false; }
      pending.current--; writeSeq.current++;
      if (!ok) { setSaveState("error"); showToast("Pick did not save. Check your connection and try again."); }
      else if (pending.current === 0) setSaveState("saved");
    });
  }, [user, isCom, showToast]);

  const pullNow = useCallback(async () => { const d = await S.sync(true); applySync(d); return !!(d && d.ok); }, [applySync]);

  if (!user) return <><style>{css}</style><Auth onLogin={(u, d) => { setUser(u); setUserData(d); }} /></>;

  // Commissioner sees Standings, Board, Talk, and Commish. Not Picks/History.
  const tabs = isCom ? [
    { id: "standings", label: "STANDINGS" }, { id: "board", label: "THE BOARD" }, { id: "talk", label: "TALK" }, { id: "commish", label: "COMMISH" },
  ] : [
    { id: "picks", label: "PICKS" }, { id: "standings", label: "STANDINGS" }, { id: "board", label: "THE BOARD" },
    { id: "history", label: "HISTORY" }, { id: "talk", label: "TALK" },
  ];
  const activeTab = tabs.find(t => t.id === tab) ? tab : tabs[0].id;

  return <><style>{css}</style><div className="shell">
    <header className="hdr"><div className="brand"><em>SHARP</em> OR SQUARE<small>Against The Spread &middot; {SEASON_LABEL}</small></div>
      <div className="hdr-r"><div className="hdr-u">{userData ? getUserDisplay(userData) : user}</div>
        <button className="btn-out" onClick={handleLogout}>OUT</button></div>
    </header>
    {!isCom && loaded && <CountdownBar games={games} myPicks={myPicks} />}
    <nav className="nav">{tabs.map(t => <button key={t.id} className={cn("nt", activeTab === t.id && "on")} onClick={() => setTab(t.id)}>{t.label}</button>)}
      <button className="nt" onClick={() => { if (Date.now() - lastRefresh.current < 10000) return; lastRefresh.current = Date.now(); loadData(); showToast("Refreshed"); }} style={{ marginLeft: "auto", color: "var(--t5)", fontSize: 10 }} title="Refresh data">{"\u21BB"}</button>
    </nav>
    <div className="main">{!loaded ? <div className="ey ld">Loading pool data...</div> : <>
      {activeTab === "picks" && !isCom && <MakePicks games={games} myPicks={myPicks} allPicks={allPicks} onPick={onPick} saveState={saveState} now={now} />}
      {activeTab === "standings" && <Standings allPicks={allPicks} users={users} games={games} now={now} currentUser={user} />}
      {activeTab === "board" && <ViewPicks allPicks={allPicks} users={users} games={games} now={now} currentUser={user} />}
      {activeTab === "history" && !isCom && <History games={games} myPicks={myPicks} now={now} />}
      {activeTab === "talk" && <TrashTalk user={user} userData={userData} />}
      {activeTab === "commish" && isCom && <Commish games={games} overrides={overrides} setOverrides={setOverrides} allPicks={allPicks} setAllPicks={setAllPicks} users={users} setUsers={setUsers} paid={paid} setPaid={setPaid} adminSeq={adminSeq} meta={meta} pullNow={pullNow} showToast={showToast} now={now} />}
    </>}</div>
    {toast && <Toast msg={toast} onDone={clearToast} />}
  </div></>;
}

// Exposed for tests.
export { buildGames, gradeGame, lineLockAt, dayKey, pickLabel, hasStarted, inPool, withPick, pickMeta, tallyPicks, scoreOf, autoLoss };
