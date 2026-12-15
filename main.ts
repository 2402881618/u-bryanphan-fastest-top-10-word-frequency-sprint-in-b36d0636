import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

// Fastest exact top-10 word frequency.
// One byte scan over the input Buffer feeding a custom open-addressing
// hash table (interleaved Int32Array: start, length, count, hash per slot).
// A word is hashed over its first 24 bytes; longer words also mix in their
// length, last two bytes and middle byte. Hash equality alone never counts
// as word equality: candidate slots must match in length and in every byte
// (native Buffer.compare for long words, a byte loop for short ones), so
// hash-colliding distinct words and long shared-prefix words stay separate.
// The top 10 are then selected without sorting every distinct word: find
// the 10th-highest count, keep the (<10) words above it, and keep the
// lexicographically smallest words tied at it by byte comparison.

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = readdirSync(inDir)[0];
const buf = readFileSync(inDir + '/' + name);
const n = buf.length;

let cap = 1024;
while (cap < n / 10 && cap < 131072) cap <<= 1;
let mask = cap - 1;
let t = new Int32Array(cap * 4); // per slot: start, length, count, hash
let occ = new Int32Array(cap); // occupied slot indices, in insertion order
let distinct = 0;
let i = 0;

while (i < n) {
  while (i < n && buf[i] < 97) i++; // whitespace bytes are all < 'a'
  if (i >= n) break;
  const s = i;
  let h = 5381;
  const lim = s + 24 < n ? s + 24 : n;
  while (i < lim) {
    const b = buf[i];
    if (b < 97) break;
    h = (Math.imul(h, 33) ^ b) | 0;
    i++;
  }
  if (i === lim && i < n && buf[i] >= 97) {
    // Word longer than 24 letters: finish the scan without hashing
    // every byte, then mix in length, tail and middle bytes.
    while (i < n && buf[i] >= 97) i++;
    const len0 = i - s;
    h = (Math.imul(h, 33) ^ len0) | 0;
    h = (Math.imul(h, 33) ^ buf[i - 1]) | 0;
    h = (Math.imul(h, 33) ^ buf[i - 2]) | 0;
    h = (Math.imul(h, 33) ^ buf[s + (len0 >> 1)]) | 0;
  }
  const len = i - s;
  let slot = ((h ^ (h >>> 16)) >>> 0) & mask;
  for (;;) {
    const o = slot << 2;
    const c = t[o + 2];
    if (c === 0) {
      t[o] = s;
      t[o + 1] = len;
      t[o + 2] = 1;
      t[o + 3] = h;
      occ[distinct++] = slot;
      if (distinct * 10 > cap * 7) {
        const ot = t;
        cap <<= 1;
        mask = cap - 1;
        t = new Int32Array(cap * 4);
        const no = new Int32Array(cap);
        no.set(occ.subarray(0, distinct));
        occ = no;
        for (let k = 0; k < distinct; k++) {
          const oo = occ[k] << 2;
          const oh = ot[oo + 3];
          let sl = ((oh ^ (oh >>> 16)) >>> 0) & mask;
          while (t[(sl << 2) | 2] !== 0) sl = (sl + 1) & mask;
          const p = sl << 2;
          t[p] = ot[oo];
          t[p + 1] = ot[oo + 1];
          t[p + 2] = ot[oo + 2];
          t[p + 3] = oh;
          occ[k] = sl;
        }
      }
      break;
    }
    if (t[o + 3] === h && t[o + 1] === len) {
      const st = t[o];
      let eq;
      if (len > 32) {
        eq = buf.compare(buf, s, s + len, st, st + len) === 0;
      } else {
        eq = true;
        for (let k = 0; k < len; k++) {
          if (buf[st + k] !== buf[s + k]) { eq = false; break; }
        }
      }
      if (eq) { t[o + 2] = c + 1; break; }
    }
    slot = (slot + 1) & mask;
  }
}

// 10th-highest count (the threshold), keeping the ten largest counts seen.
const top = new Int32Array(10);
let tc = 0;
for (let k = 0; k < distinct; k++) {
  const c = t[(occ[k] << 2) | 2];
  if (tc < 10) {
    let j = tc++;
    while (j > 0 && top[j - 1] > c) { top[j] = top[j - 1]; j--; }
    top[j] = c;
  } else if (c > top[0]) {
    let j = 0;
    while (j < 9 && top[j + 1] < c) { top[j] = top[j + 1]; j++; }
    top[j] = c;
  }
}
const thresh = distinct <= 10 ? 0 : top[0];

// Lexicographic (byte) comparison of the words in two slots.
const cmpSlot = (a, b) => {
  const oa = a << 2;
  const ob = b << 2;
  const la = t[oa | 1];
  const lb = t[ob | 1];
  const sa = t[oa];
  const sb = t[ob];
  if (la > 48 && lb > 48) return buf.compare(buf, sb, sb + lb, sa, sa + la);
  const m = la < lb ? la : lb;
  for (let k = 0; k < m; k++) {
    const d = buf[sa + k] - buf[sb + k];
    if (d) return d;
  }
  return la - lb;
};

const greater = []; // [word, count] with count > thresh (at most 9)
const tied = []; // smallest slots with count === thresh, sorted ascending
for (let k = 0; k < distinct; k++) {
  const slot = occ[k];
  const o = slot << 2;
  const c = t[o | 2];
  if (c > thresh) {
    greater.push([buf.toString('latin1', t[o], t[o] + t[o | 1]), c]);
  } else if (c === thresh) {
    if (tied.length < 10) {
      let j = tied.length;
      tied.push(slot);
      while (j > 0 && cmpSlot(tied[j - 1], slot) > 0) { tied[j] = tied[j - 1]; j--; }
      tied[j] = slot;
    } else if (cmpSlot(slot, tied[9]) < 0) {
      let j = 9;
      while (j > 0 && cmpSlot(tied[j - 1], slot) > 0) { tied[j] = tied[j - 1]; j--; }
      tied[j] = slot;
    }
  }
}

const best = greater;
const take = Math.max(0, 10 - greater.length);
for (let k = 0; k < take && k < tied.length; k++) {
  const o = tied[k] << 2;
  best.push([buf.toString('latin1', t[o], t[o] + t[o | 1]), thresh]);
}
best.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));

const dot = name.lastIndexOf('.');
const outName = (dot > 0 ? name.slice(0, dot) : name) + '.out';
writeFileSync(
  outDir + '/' + outName,
  best.map(([w, c]) => w + ' ' + c).join('\n') + (best.length ? '\n' : '')
);
