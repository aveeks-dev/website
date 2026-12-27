// Three real Tandem replicas on Tandem's own simulated network, plus the
// position-based editor it replaces, fed exactly the same keystrokes.
import { Doc, type ReplicaId } from '../engines/tandem/doc.ts';
import { NaiveDoc } from '../engines/tandem/naive.ts';
import { Network } from '../engines/tandem/net.ts';

export const IDS: ReplicaId[] = ['L', 'M', 'R'];
export const PAIRS: [number, number][] = [[0, 1], [1, 2], [0, 2]];

export class Editors {
  net!: Network<Doc>;
  naive!: Network<NaiveDoc>;
  cut = [false, false, false];
  carets = [0, 0, 0];
  private sinceSync = 0;

  readonly start: string;
  private seed: number;

  constructor(start: string, seed = 1) { this.start = start; this.seed = seed; this.reset(); }

  reset() {
    const o = { minLatency: 260, maxLatency: 620 };
    this.net = new Network(IDS, this.seed, o, (r) => new Doc(r));
    this.naive = new Network(IDS, this.seed, o, (r) => new NaiveDoc(r));
    this.cut = [false, false, false];
    this.net.broadcast('M', this.net.doc('M').insert(0, this.start));
    this.naive.broadcast('M', this.naive.doc('M').insert(0, this.start));
    this.net.drain();
    this.naive.drain();
    this.carets = IDS.map(() => this.start.length);
  }

  text(i: number) { return this.net.doc(IDS[i]).text(); }
  naiveText(i: number) { return this.naive.doc(IDS[i]).text(); }
  authors(i: number) { return this.net.doc(IDS[i]).authors(); }

  setCut(link: number, cut: boolean) {
    this.cut[link] = cut;
    const [a, b] = PAIRS[link];
    this.net.setCut(IDS[a], IDS[b], cut);
    this.naive.setCut(IDS[a], IDS[b], cut);
    if (!cut) this.sync();
  }

  type(i: number, s: string) {
    const id = IDS[i];
    const at = Math.min(this.carets[i], this.text(i).length);
    this.net.broadcast(id, this.net.doc(id).insert(at, s));
    this.naive.broadcast(id, this.naive.doc(id).insert(Math.min(at, this.naiveText(i).length), s));
    this.carets[i] = at + s.length;
  }

  /** Delete `n` characters before the caret. */
  erase(i: number, n = 1) {
    const at = Math.min(this.carets[i], this.text(i).length);
    const len = Math.min(n, at);
    if (!len) return;
    const id = IDS[i];
    this.net.broadcast(id, this.net.doc(id).delete(at - len, len));
    const nl = this.naiveText(i).length;
    if (at - len < nl) this.naive.broadcast(id, this.naive.doc(id).delete(at - len, Math.min(len, nl - at + len)));
    this.carets[i] = at - len;
  }

  sync() { this.net.antiEntropy(); this.naive.antiEntropy(); }

  /** Advance simulated time and keep each caret beside the character it was next to. */
  tick(ms: number) {
    const moved = this.net.advance(ms);
    this.naive.advance(ms);
    for (const d of moved) {
      const i = IDS.indexOf(d.packet.to);
      for (const c of d.changes) {
        if (c.index >= this.carets[i]) continue;
        this.carets[i] += c.kind === 'insert' ? c.text.length : -Math.min(c.length, this.carets[i] - c.index);
      }
    }
    this.sinceSync += ms;
    if (this.sinceSync > 1600) {
      this.sinceSync = 0;
      if (!this.net.converged()) this.sync();
    }
    return moved;
  }

  converged() { return this.net.converged(); }
  naiveAgrees() { return IDS.every((_, i) => this.naiveText(i) === this.naiveText(0)); }

  packets() {
    return this.net.packets.map((p) => {
      const a = IDS.indexOf(p.from), b = IDS.indexOf(p.to);
      const link = PAIRS.findIndex(([x, y]) => (x === a && y === b) || (x === b && y === a));
      return { link, from: a, dir: (PAIRS[link][0] === a ? 1 : -1) as 1 | -1, t: (this.net.now - p.sentAt) / (p.deliverAt - p.sentAt), sync: p.msg.kind === 'sync' };
    });
  }
}
