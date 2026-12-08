// Loads the game's <script> from index.html into an isolated VM context with a stubbed DOM,
// so game logic can run in Node without a browser. Returns window.__bra (the test hooks).
//   const {load}=require('./headless'); const L=load('index.html'); L.newGame('mex');
// Pass {claude} to provide window.claude (e.g. a mock with use('db') / use('user')).
const fs = require('fs'), vm = require('vm');

function load(htmlPath, { claude = null, storage = {} } = {}) {
  const html = fs.readFileSync(htmlPath, 'utf8');
  const js = html.split('<script>')[1].split('</script>')[0];
  const els = {};
  const el = id => els[id] || (els[id] = {
    hidden: true, textContent: '', innerHTML: '', value: '', disabled: false,
    clientWidth: 1200, clientHeight: 800,
    classList: { add() {}, remove() {}, toggle() {} },
    getContext: () => new Proxy({}, { get: (t, k) => k === 'measureText' ? () => ({ width: 50 }) : () => {}, set: () => true }),
    closest: () => null, addEventListener() {}, setPointerCapture() {},
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
  });
  const ctx = {
    console, JSON, Math, Date, Promise, Map, Set, Array, Object, String, Number, Proxy, Error,
    Uint8Array, Float32Array, Float64Array, Int32Array, btoa, atob, setImmediate, clearTimeout,
    setTimeout: (f, t) => { const h = setTimeout(f, t); h.unref && h.unref(); return h; },
    requestAnimationFrame: () => 0,
    ResizeObserver: class { observe() {} },
    localStorage: { getItem: k => storage[k] ?? null, setItem: (k, v) => { storage[k] = String(v); } },
  };
  ctx.document = { querySelector: s => el(s), addEventListener() {}, fonts: null, activeElement: null };
  ctx.window = { devicePixelRatio: 1, ...(claude ? { claude } : {}) };
  vm.createContext(ctx);
  vm.runInContext(js, ctx, { filename: 'index.html<script>' });
  const L = ctx.window.__bra;
  if (!L) throw new Error('window.__bra not found: the test hooks line at the end of the script is missing');
  L._els = els;
  return L;
}
module.exports = { load };
