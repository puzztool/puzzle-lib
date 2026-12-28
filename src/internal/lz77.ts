/**
 * Simple, fast, lossless LZ77 byte compression and decompression.
 * Format: control byte (8 flags LSB-first: 0 = literal byte, 1 = 2-byte
 * back-ref [distHi<<4 | (len-3), distLo]). Window up to 4095 bytes, match
 * length 3..18.
 * Internal to puzzle-lib; not part of the public package exports.
 */

const DEFAULT_MAX_DECOMPRESSED_BYTES = 32768;

export function lzCompress(input: Uint8Array): Uint8Array {
  const out: number[] = [];
  let pos = 0;
  const inputLen = input.length;
  while (pos < inputLen) {
    const flagIdx = out.length;
    out.push(0);
    let flags = 0;
    for (let bit = 0; bit < 8 && pos < inputLen; bit++) {
      let bestLen = 0;
      let bestDist = 0;
      const winStart = Math.max(0, pos - 4095);
      const maxLen = Math.min(18, inputLen - pos);
      if (maxLen >= 3) {
        const b0 = input[pos];
        const b1 = input[pos + 1];
        const b2 = input[pos + 2];
        for (let scan = pos - 1; scan >= winStart; scan--) {
          if (
            input[scan] === b0 &&
            input[scan + 1] === b1 &&
            input[scan + 2] === b2
          ) {
            let matchLen = 3;
            while (
              matchLen < maxLen &&
              input[scan + matchLen] === input[pos + matchLen]
            ) {
              matchLen++;
            }
            if (matchLen > bestLen) {
              bestLen = matchLen;
              bestDist = pos - scan;
              if (bestLen === maxLen) break;
            }
          }
        }
      }
      if (bestLen >= 3) {
        flags |= 1 << bit;
        const hi = (((bestDist >> 8) & 0x0f) << 4) | ((bestLen - 3) & 0x0f);
        const lo = bestDist & 0xff;
        out.push(hi, lo);
        pos += bestLen;
      } else {
        out.push(input[pos]);
        pos++;
      }
    }
    out[flagIdx] = flags;
  }
  return new Uint8Array(out);
}

export function lzDecompress(
  input: Uint8Array,
  maxBytes = DEFAULT_MAX_DECOMPRESSED_BYTES,
): Uint8Array {
  const out: number[] = [];
  let pos = 0;
  const inputLen = input.length;
  while (pos < inputLen) {
    const flags = input[pos++];
    for (let bit = 0; bit < 8 && pos < inputLen; bit++) {
      if (flags & (1 << bit)) {
        if (pos + 1 >= inputLen) throw new Error("Corrupt compressed data");
        const hi = input[pos++];
        const lo = input[pos++];
        const dist = ((hi >> 4) << 8) | lo;
        const len = (hi & 0x0f) + 3;
        if (dist === 0 || dist > out.length) {
          throw new Error("Invalid back-reference");
        }
        if (out.length + len > maxBytes) {
          throw new Error("Decompressed data exceeds size limit");
        }
        const start = out.length - dist;
        for (let k = 0; k < len; k++) {
          out.push(out[start + k]);
        }
      } else {
        if (out.length >= maxBytes) {
          throw new Error("Decompressed data exceeds size limit");
        }
        out.push(input[pos++]);
      }
    }
  }
  return new Uint8Array(out);
}
