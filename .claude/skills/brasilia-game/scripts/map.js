// Prints the hex map as ASCII to check geography after editing polygons, islets or mountains,
// and lists START cities that found no free land tile (skipped at game start).
// Terrain: ~ deep sea, - coast, . grass, , plains, T forest, n hills, M mountains, : desert, * ice, % Old World.
// Cities: o independent; each people gets its own symbol (legend printed below the map).
// Usage: node map.js <index.html> [people=mex] [era=1200|1492] [lat1 lat2 to crop rows, e.g. 35 5]
const { load } = require('./headless');
const [html, pid = 'mex', era = '1200', la1, la2] = process.argv.slice(2);
const L = load(html);
L.setOpt(false, false, +era);
L.newGame(pid);
const G = L.G, T = L.T, ch = '~-.,TnM:*%', SYM = 'ABCDEFGHIJKLOPQRSUVWXYZ0123456789';
const cols = Math.max(...T.map(t => t.c)) + 1, rows = Math.max(...T.map(t => t.r)) + 1;
const facs = [...new Set(G.cities.map(c => c.own))].filter(f => f !== 'ind'), sym = {};
facs.forEach((f, k) => sym[f] = SYM[k]);
const own = {};
for (const c of G.cities) own[c.t] = c.own === 'ind' ? 'o' : sym[c.own];
let out = '';
for (let r = 0; r < rows; r++) {
  if (la1 !== undefined) { const lat = T[r * cols].lat; if (lat > +la1 || lat < +la2) continue; }
  let s = (r & 1 ? ' ' : '') + String(Math.round(T[r * cols].lat)).padStart(4) + ' ';
  for (let c = 0; c < cols; c++) { const i = r * cols + c; s += own[i] || ch[T[i].ter]; }
  out += s + '\n';
}
console.log(out);
console.log('Legend:', facs.map(f => `${sym[f]}=${f}(${G.cities.filter(c => c.own === f).length})`).join(' '));
console.log(`${cols}x${rows} tiles, ${T.filter(t => t.land).length} land, ${G.cities.length} cities at start (era ${G.year})`);
const names = new Set(G.cities.map(c => c.name)), miss = [];
for (const f in L.START) for (const [n] of L.START[f]) if (!names.has(n)) miss.push(`${f}:${n}`);
console.log(miss.length ? `START cities skipped or renamed (${miss.length}): ${miss.join(', ')}` : 'All START cities placed.');
