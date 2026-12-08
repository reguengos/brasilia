// Simulates two online players in separate "browsers" sharing an in-memory mock of the claude.ai
// artifact db (doc/collection, get/set/update/delete/onSnapshot, 256 KiB document limit).
// Checks: lobby, refusing a taken people, start, turn hand-off, both copies staying in sync,
// out-of-turn actions blocked, and the host playing an absent player's turn by computer.
// Usage: node net-test.js <index.html> [rounds=6]
const { load } = require('./headless');
const [html, roundsArg = '6'] = process.argv.slice(2);
const store = new Map(), docL = new Map(), colL = [];
const clone = o => JSON.parse(JSON.stringify(o));
const merge = (a, b) => { for (const k in b) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') merge(a[k], b[k]); else a[k] = b[k]; } return a; };
const snap = p => { const d = store.get(p); return { id: p.split('/').pop(), exists: !!d, data: () => d ? clone(d) : undefined, metadata: { fromCache: false, hasPendingWrites: false } }; };
const depth = p => p.split('/').length;
const colSnap = col => { const docs = [...store.keys()].filter(k => k.startsWith(col + '/') && depth(k) === depth(col) + 1).map(snap); return { docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false } }; };
const fire = p => setImmediate(() => { for (const cb of docL.get(p) || []) cb(snap(p)); for (const l of colL) if (p.startsWith(l.col + '/') && depth(p) === depth(l.col) + 1) l.cb(colSnap(l.col)); });
let maxDoc = 0;
const db = {
  doc: p => ({
    path: p,
    get: async () => snap(p),
    set: async d => { const n = Buffer.byteLength(JSON.stringify(d)); if (n > 256 * 1024) throw { code: 'invalid_argument', message: 'document too large: ' + n }; maxDoc = Math.max(maxDoc, n); store.set(p, clone(d)); fire(p); },
    update: async d => { if (!store.has(p)) throw { code: 'invalid_argument' }; store.set(p, merge(store.get(p), clone(d))); fire(p); },
    delete: async () => { store.delete(p); fire(p); },
    onSnapshot: cb => { if (!docL.has(p)) docL.set(p, []); docL.get(p).push(cb); setImmediate(() => cb(snap(p))); return () => {}; },
  }),
  collection: c => { const q = { orderBy: () => q, limit: () => q, onSnapshot: cb => { colL.push({ col: c, cb }); setImmediate(() => cb(colSnap(c))); return () => {}; } }; return q; },
};
const client = (uid, name) => load(html, { claude: { use: async n => n === 'db' ? db : n === 'user' ? { id: async () => uid, can: async () => true } : null }, storage: { 'brasilia-name': name } });
const wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const check = (ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + msg); if (!ok) fails++; };

(async () => {
  const A = client('uA', 'Ana'), B = client('uB', 'Rui'); await wait(50);
  check(A.NET.ok && B.NET.ok, 'both clients connected to the db');
  A.ui.act('mode', 'online'); A.ui.act('pick', 'tai'); A.ui.act('ncreate'); await wait(50);
  const gid = A.NET.games[0] && A.NET.games[0].id; check(!!gid, 'lobby created');
  B.ui.act('mode', 'online'); B.ui.act('pick', 'tai'); B.ui.act('njoin', gid); await wait(40);
  check(Object.values(B.NET.games[0].players).filter(Boolean).length === 1, 'joining with a taken people is refused');
  B.ui.act('pick', 'mex'); B.ui.act('njoin', gid); await wait(50);
  A.ui.act('nstart', gid); await wait(150); B.ui.act('nopen', gid); await wait(150);
  check(A.G && B.G && A.G.humans.join() === B.G.humans.join(), 'both clients loaded the game: ' + (A.G && A.G.humans.join()));
  for (let r = 0; r < +roundsArg; r++) {
    for (const C of [A, B]) { const G = C.G; if (G.cur !== G.player) continue; C.aiTurn(G.player); for (const c of G.cities) if (c.own === G.player && !c.build) c.build = { k: 'u', id: 'lanceiros' }; C.endTurn(); await wait(150); }
    check(A.G.year === B.G.year && A.G.cur === B.G.cur && A.NET.ver === B.NET.ver && A.G.units.length === B.G.units.length, `round ${r}: year ${A.G.year}, version ${A.NET.ver}, copies match`);
  }
  const waiting = [A, B].find(C => C.G.cur !== C.G.player), before = waiting.NET.ver;
  waiting.ui.act('end'); await wait(80);
  check(waiting.NET.ver === before, 'ending a turn out of turn is blocked');
  const host = A, other = B; // A created the game
  if (host.G.cur === host.G.player) { host.aiTurn(host.G.player); host.endTurn(); await wait(150); }
  const cur = host.G.cur; host.ui.act('aiturn'); await wait(200);
  check(host.G.cur !== cur && other.G.cur === host.G.cur, 'host played the absent player\'s turn by computer');
  console.log(`largest document ${(maxDoc / 1024).toFixed(0)} KB (limit 256 KB), ${store.size} documents`);
  console.log(fails ? fails + ' check(s) failed' : 'all checks passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
