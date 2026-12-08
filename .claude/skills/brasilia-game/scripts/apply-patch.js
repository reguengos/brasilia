// Applies many exact-text replacements to a file in one go, all or nothing.
// Patch file format (one or more blocks):
//   @@@OLD
//   exact text to find (must occur exactly once)
//   @@@NEW
//   replacement text
//   @@@END
// Use "@@@OLD*" to replace every occurrence (at least one must exist).
// Usage: node apply-patch.js <file> <patch.txt>
const fs = require('fs');
const [file, patch] = process.argv.slice(2);
if (!file || !patch) { console.log('usage: node apply-patch.js <file> <patch.txt>'); process.exit(1); }
let src = fs.readFileSync(file, 'utf8');
const txt = fs.readFileSync(patch, 'utf8').replace(/\r\n/g, '\n');
const re = /@@@OLD(\*?)\n([\s\S]*?)\n@@@NEW\n([\s\S]*?)\n@@@END/g;
let m, n = 0, bad = 0;
while ((m = re.exec(txt))) {
  n++;
  const all = m[1] === '*', o = m[2], w = m[3], cnt = src.split(o).length - 1;
  if (all ? cnt < 1 : cnt !== 1) { console.log(`#${n} FAILED (found ${cnt}): ${o.slice(0, 90)}`); bad++; continue; }
  src = all ? src.split(o).join(w) : src.replace(o, () => w);
}
if (!n) { console.log('no @@@OLD/@@@NEW/@@@END blocks found'); process.exit(1); }
if (bad) { console.log(bad + ' edit(s) failed, nothing written'); process.exit(1); }
fs.writeFileSync(file, src);
console.log(n + ' edit(s) applied');
