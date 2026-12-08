// Plays a full solo game with the computer driving the human people too, and reports progress,
// timing, matching chronicle entries and a save/load round trip. Any exception = a bug.
// Usage: node sim.js <index.html> [people=mex] [turns=150] [endless|fim] [regex for log lines]
// Example: node sim.js index.html inc 120 fim "Pizarro|Cusco"
const { load } = require('./headless');
const [html, pid = 'mex', turnsArg = '150', dur = 'fim', pat] = process.argv.slice(2);
if (!html) { console.log('usage: node sim.js <index.html> [people] [turns] [endless|fim] [log regex]'); process.exit(1); }
const L = load(html);
L.setOpt(dur === 'endless', false, +(process.env.ERA || 1200));
L.newGame(pid);
const G = () => L.G, turns = +turnsArg, re = pat ? new RegExp(pat) : null, seen = new Set(), hits = [];
const t0 = Date.now();
console.log('start: cities', G().cities.length, 'relics', G().relics.length, 'people', pid);
for (let i = 0; i < turns; i++) {
  if (G().over) {
    console.log('OVER', G().over, 'year', G().year, 'winner', G().winner || '-');
    if (G().over === 'lose') break;
    L.continueGame();
  }
  L.aiTurn(G().player);
  for (const c of G().cities) if (c.own === G().player && !c.build) c.build = { k: 'u', id: 'lanceiros' };
  L.endTurn();
  if (re) for (const l of G().log.slice(0, 30)) { const s = l.y + ' ' + (typeof l.m === 'string' ? l.m : l.m.pt + ' | ' + l.m.en); if (re.test(s) && !seen.has(s)) { seen.add(s); hits.push(s); } }
  if (i % 40 === 0) {
    const g = G(), alive = Object.keys(g.fac).filter(f => g.fac[f].alive);
    console.log(g.year, 'cities', g.cities.length, 'units', g.units.length, '|', alive.map(f => f + ':' + g.cities.filter(c => c.own === f).length).join(' '));
  }
}
console.log('final year', G().year, 'over', G().over, 'ms/turn', ((Date.now() - t0) / turns).toFixed(0));
if (re) console.log('LOG MATCHES:\n' + hits.slice(0, 40).join('\n'));
const s = JSON.stringify(L.ser());
L.deser(JSON.parse(s));
console.log('save round trip ok:', (s.length / 1024).toFixed(0), 'KB, humans', L.G.humans.join(','));
