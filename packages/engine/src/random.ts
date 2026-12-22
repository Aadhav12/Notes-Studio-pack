/** FNV-1a hash of a string, used to turn object keys into seeds. */
export function hash(s: string): number {
  let a = 2166136261;
  for (let i = 0; i < s.length; i++) a = Math.imul(a ^ s.charCodeAt(i), 16777619);
  return a >>> 0;
}

export interface Random {
  /** Uniform in [0, 1). */
  next(): number;
  /** Roughly normal around 0 with spread `s`. */
  noise(s: number): number;
}

/** Seeded generator (mulberry32). The same key always gives the same sequence. */
export function random(key: string | number): Random {
  let a = typeof key === "number" ? key : hash(key);
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, noise: (s) => (next() + next() + next() - 1.5) * s * 1.15 };
}
