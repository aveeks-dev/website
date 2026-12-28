/** Forward pass of a two-layer attention-only transformer. Same math as nn/attention.py, no libraries. */
export interface Meta { vocab: number; length: number; dim: number; heads: number; tensors: { shape: number[]; scale: number }[] }
/** What to interfere with: silenced heads as "layer.head", and where layer 0 may not see the previous token. */
export interface Edits { off?: ReadonlySet<string>; blind?: 'early' | 'late' | null }
export interface Run { /** probabilities for the next token after each position, T x vocab */ probs: Float32Array; /** [layer][head] -> T x T */ patterns: Float32Array[][]; T: number }

export const SHORTEST = 8, LONGEST = 18;

export class Transformer {
  private p: Float32Array[];
  meta: Meta;
  constructor(meta: Meta, bytes: ArrayBuffer) {
    this.meta = meta;
    const raw = new DataView(bytes);
    let at = 0;
    this.p = meta.tensors.map(({ shape, scale }) => Float32Array.from({ length: shape.reduce((a, b) => a * b, 1) }, () => { const v = raw.getInt16(at, true) * scale; at += 2; return v; }));
    if (at !== bytes.byteLength) throw new Error('weights do not match their description');
  }

  run(ids: number[], edits: Edits = {}): Run {
    const { dim: D, heads: H, vocab: V } = this.meta, T = ids.length, d = D / H;
    const [tok, pos] = this.p;
    const x = new Float32Array(T * D);
    for (let t = 0; t < T; t++) for (let i = 0; i < D; i++) x[t * D + i] = tok[ids[t] * D + i] + pos[t * D + i];
    const patterns: Float32Array[][] = [];
    for (let layer = 0; layer < 2; layer++) {
      const [scale, shift, Q, K, VV, O] = this.p.slice(2 + layer * 6);
      const n = norm(x, T, D, scale, shift);
      const q = mul(n, Q, T, D, D), k = mul(n, K, T, D, D), v = mul(n, VV, T, D, D), z = new Float32Array(T * D);
      patterns.push([]);
      for (let h = 0; h < H; h++) {
        const A = new Float32Array(T * T);
        for (let t = 0; t < T; t++) {
          let top = -Infinity, sum = 0;
          for (let u = 0; u <= t; u++) { let s = 0; for (let i = h * d; i < h * d + d; i++) s += q[t * D + i] * k[u * D + i]; A[t * T + u] = s /= Math.sqrt(d); if (s > top) top = s; }
          for (let u = 0; u <= t; u++) sum += A[t * T + u] = Math.exp(A[t * T + u] - top);
          if (layer === 0 && t > 0 && edits.blind && (t < LONGEST) === (edits.blind === 'early')) { sum -= A[t * T + t - 1]; A[t * T + t - 1] = 0; }
          for (let u = 0; u <= t; u++) A[t * T + u] /= sum;
          if (edits.off?.has(`${layer}.${h}`)) continue;
          for (let u = 0; u <= t; u++) { const a = A[t * T + u]; for (let i = h * d; i < h * d + d; i++) z[t * D + i] += a * v[u * D + i]; }
        }
        patterns[layer].push(A);
      }
      const o = mul(z, O, T, D, D);
      for (let i = 0; i < x.length; i++) x[i] += o[i];
    }
    const [scale, shift, W, b] = this.p.slice(14);
    const probs = mul(norm(x, T, D, scale, shift), W, T, D, V);
    for (let t = 0; t < T; t++) {
      const row = probs.subarray(t * V, t * V + V);
      let top = -Infinity, sum = 0;
      for (let i = 0; i < V; i++) { row[i] += b[i]; if (row[i] > top) top = row[i]; }
      for (let i = 0; i < V; i++) sum += row[i] = Math.exp(row[i] - top);
      for (let i = 0; i < V; i++) row[i] /= sum;
    }
    return { probs, patterns, T };
  }

  guess(run: Run, t: number) {
    const row = run.probs.subarray(t * this.meta.vocab, (t + 1) * this.meta.vocab);
    let best = 0;
    row.forEach((p, i) => { if (p > row[best]) best = i; });
    return { token: best, p: row[best] };
  }

  /** Share of copyable tokens it gets right on fresh random lines. */
  score(lines: { ids: number[]; period: number }[], edits: Edits = {}) {
    let right = 0, all = 0;
    for (const { ids, period } of lines) {
      const r = this.run(ids.slice(0, -1), edits);
      for (let t = period; t < r.T; t++) { all++; if (this.guess(r, t).token === ids[t + 1]) right++; }
    }
    return right / all;
  }
}

/** A block of `period` different tokens, repeated. */
export function line(vocab: number, length: number, period: number, random = Math.random): number[] {
  const deck = Array.from({ length: vocab }, (_, i) => i);
  for (let i = vocab - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  return Array.from({ length }, (_, t) => deck[t % period]);
}

function mul(x: Float32Array, W: Float32Array, T: number, a: number, b: number) {
  const out = new Float32Array(T * b);
  for (let t = 0; t < T; t++) for (let i = 0; i < a; i++) { const v = x[t * a + i]; if (v) for (let j = 0; j < b; j++) out[t * b + j] += v * W[i * b + j]; }
  return out;
}
function norm(x: Float32Array, T: number, D: number, scale: Float32Array, shift: Float32Array) {
  const out = new Float32Array(T * D);
  for (let t = 0; t < T; t++) {
    let m = 0, s = 0;
    for (let i = 0; i < D; i++) m += x[t * D + i] / D;
    for (let i = 0; i < D; i++) s += (x[t * D + i] - m) ** 2 / D;
    s = Math.sqrt(s + 1e-5);
    for (let i = 0; i < D; i++) out[t * D + i] = ((x[t * D + i] - m) / s) * scale[i] + shift[i];
  }
  return out;
}
