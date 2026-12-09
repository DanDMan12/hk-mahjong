// mulberry32 with explicit state so game state stays plain JSON.
export function nextRandom(rng) {
  const s = (rng + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, rng: s };
}

export function shuffle(src, rng) {
  const arr = [...src];
  for (let i = arr.length - 1; i > 0; i--) {
    const r = nextRandom(rng); rng = r.rng;
    const j = Math.floor(r.value * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return { arr, rng };
}
