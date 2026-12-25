// Public keys to bytes and back. web3.js keeps a key as a bn.js number: a list of 26-bit pieces, the lowest first.
// Going through bn.js for this takes longer than most of the work around it, so these two read and write the pieces.

/** Writes the 32 bytes of a key. False, with nothing useful written, if its number is not a plain one. */
export function writeKey(key, to, at) {
  const { words, length, negative, red } = key._bn;
  if (length > 10 || negative !== 0 || red) return false;
  let held = 0;
  let bits = 0;
  let next = at + 31;
  for (let i = 0; i < 10; i++) {
    const word = i < length ? words[i] : 0;
    if (!(word >= 0 && word < 0x4000000)) return false;
    held |= word << bits;
    const rest = bits > 6 ? word >>> (32 - bits) : 0;
    to[next--] = held;
    to[next--] = held >>> 8;
    to[next--] = held >>> 16;
    if (i === 9) return word < 0x400000; // the last 22 bits; more would be over 32 bytes
    if (bits >= 6) {
      to[next--] = held >>> 24;
      held = rest;
      bits -= 6;
    } else {
      held >>>= 24;
      bits += 2;
    }
  }
  return true;
}

/** A function that makes a key from 32 bytes: the same object as `new PublicKey(bytes)`. */
export function keyMaker(PublicKey) {
  const { constructor: BN } = new PublicKey(new Uint8Array(32).fill(1))._bn;
  const holder = { _bn: null };
  const direct = (bytes, at) => {
    const four = (i) => ((bytes[at + i] << 24) | (bytes[at + i + 1] << 16) | (bytes[at + i + 2] << 8) | bytes[at + i + 3]) >>> 0;
    const a = four(28);
    const b = four(24);
    const c = four(20);
    const d = four(16);
    const e = four(12);
    const f = four(8);
    const g = four(4);
    const h = four(0);
    const words = [
      a & 0x3ffffff, ((a >>> 26) | (b << 6)) & 0x3ffffff, ((b >>> 20) | (c << 12)) & 0x3ffffff, ((c >>> 14) | (d << 18)) & 0x3ffffff, ((d >>> 8) | (e << 24)) & 0x3ffffff,
      (e >>> 2) & 0x3ffffff, ((e >>> 28) | (f << 4)) & 0x3ffffff, ((f >>> 22) | (g << 10)) & 0x3ffffff, ((g >>> 16) | (h << 16)) & 0x3ffffff, h >>> 10, 0,
    ];
    let length = 10;
    while (length > 1 && words[length - 1] === 0) length--;
    const number = new BN(0);
    number.words = words;
    number.length = length;
    holder._bn = number;
    return new PublicKey(holder); // web3.js takes the number as it is
  };
  const plain = (bytes, at) => new PublicKey(bytes.subarray(at, at + 32));
  try { // only if it gives the very same number as web3.js, leading zeros included
    for (let i = 0; i < 40; i++) {
      const bytes = Uint8Array.from({ length: 32 }, (_, n) => (n < i ? 0 : (n * 37 + i * 101 + 129) & 0xff));
      const [ours, own] = [direct(bytes, 0)._bn, plain(bytes, 0)._bn];
      if (JSON.stringify([ours.words, ours.length, ours.negative, ours.red, Object.keys(ours)]) !== JSON.stringify([own.words, own.length, own.negative, own.red, Object.keys(own)])) return plain;
    }
    return direct;
  } catch {
    return plain;
  }
}

/** Equal to `a.equals(b)` for plain keys. */
export function isSameKey(a, b) {
  const [x, y] = [a._bn, b._bn];
  if (x === y) return true;
  if (x.length !== y.length || x.negative !== y.negative) return false;
  for (let i = 0; i < x.length; i++) if (x.words[i] !== y.words[i]) return false;
  return true;
}
/** The low 52 bits of a key: nearly always enough to tell two keys apart. */
export const shortId = ({ _bn: { words, length } }) => (length > 1 ? words[0] + words[1] * 0x4000000 : words[0]);
