// The guestbook is a real Burrow database. Nothing here decides what survives:
// the engine's simulated disk does, and we read back whatever it recovered.
import { loadBurrow, type BurrowDb, type PlugResult } from '../engines/burrow.js';

export interface Entry { id: number; name: string; note: string }
export interface Crash {
  /** The note that was being saved when the power went, if there was one. */
  pending: Omit<Entry, 'id'> | null;
  survived: boolean;
  report: PlugResult;
  before: number;
  after: number;
}

export const LIMITS = { name: 20, note: 48 };
const q = (s: string) => `'${s.replaceAll("'", "''")}'`;
export const tidy = (s: string, max: number) => [...s.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, max).join('');

export class Guestbook {
  private db: BurrowDb;
  private constructor(db: BurrowDb) { this.db = db; }

  static async open(wasm: BufferSource, saved: Omit<Entry, 'id'>[] = []): Promise<Guestbook> {
    const g = new Guestbook(await loadBurrow(wasm));
    g.run('CREATE TABLE guestbook (id INTEGER PRIMARY KEY, name TEXT, note TEXT)');
    g.run('CREATE TABLE power (id INTEGER PRIMARY KEY, cuts INTEGER)');
    g.run('INSERT INTO power VALUES (1, 0)');
    for (const e of saved) g.sign(e.name, e.note);
    return g;
  }

  private run(sql: string) {
    const r = this.db.exec(sql);
    if (!r.ok) throw new Error(r.error);
    return r;
  }

  entries(): Entry[] {
    return this.run('SELECT id, name, note FROM guestbook ORDER BY id').results![0].rows.map(([id, name, note]) => ({ id: Number(id), name: String(name), note: String(note) }));
  }

  private insertSql(name: string, note: string) {
    const id = (this.entries().at(-1)?.id ?? 0) + 1;
    return { id, sql: `INSERT INTO guestbook VALUES (${id}, ${q(name)}, ${q(note)})` };
  }

  sign(name: string, note: string): number {
    const { id, sql } = this.insertSql(name, note);
    return this.run(sql).io.frames;
  }

  frames(): number {
    return this.db.schema().walFrames;
  }

  /** Cut the power while `pending` is waiting for the disk, or with only the power counter in flight. */
  crash(pending: Omit<Entry, 'id'> | null, seed: number): Crash {
    const before = this.entries().length;
    let id = -1, sql = 'UPDATE power SET cuts = cuts + 1 WHERE id = 1';
    if (pending) ({ id, sql } = this.insertSql(pending.name, pending.note));
    const report = this.db.plug(sql, 0, seed);
    if (!report.ok) throw new Error(report.error);
    const list = this.entries();
    return { pending, report, before, after: list.length, survived: pending ? list.some((e) => e.id === id) : true };
  }
}
