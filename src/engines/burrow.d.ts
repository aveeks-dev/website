export interface ExecResult { ok: boolean; error?: string; results?: { columns: string[]; rows: (string | number | null)[][]; total: number; message: string; plan: string[] }[]; pages: number[]; io: { frames: number; syncs: number; checkpoints: number } }
export interface PlugResult { ok: boolean; error?: string; acked: boolean; unsyncedWrites: number; commitFrames: number; recovered: { commits: number; frames: number; discarded: number; tornBytes: number }; intact: boolean }
export interface BurrowDb { exec(sql: string): ExecResult; schema(): any; reset(): void; plug(sql: string, phase: 0 | 1, seed: number): PlugResult; setLimits(a: number, b: number): void }
export function loadBurrow(source: BufferSource): Promise<BurrowDb>;
