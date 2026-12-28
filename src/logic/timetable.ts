import sample from '../engines/termtrail/sample.json';
import type { ScheduleCourse } from '../engines/termtrail/registrar.ts';
import { generateSchedules, type GenerateResult } from '../engines/termtrail/scheduler.ts';

type Course = Pick<ScheduleCourse, 'id' | 'code' | 'title' | 'sections'>;
export const COURSES = sample.courses as unknown as Course[];
export const TERM = 'Winter 2027';

export interface Options { late: boolean; fridays: boolean }
export interface Search { result: GenerateResult; ms: number }

export function search(ids: string[], o: Options): Search {
  const courses = ids.map((id) => COURSES.find((c) => c.id === id)!);
  const t = performance.now();
  const result = generateSchedules(courses, {
    preferences: { preferLateStart: true, minimizeGaps: true, avoidTightTransfers: true, ...(o.late ? { earliestStart: '10:00' } : {}), ...(o.fridays ? { daysOff: ['F'] } : {}) },
    maxExplored: 2_000_000,
    limit: 24,
  });
  return { result, ms: performance.now() - t };
}

const time = (t: string) => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')}`; };

/** One board row per course: code, days, time, room. 30 characters wide. */
export function rows(s: GenerateResult['schedules'][number]): string[] {
  return s.bundles.map((b) => {
    const c = COURSES.find((x) => x.id === b.courseId)!;
    const lec = b.alternatives[0].find((x) => x.meetings.length) ?? b.alternatives[0][0];
    const m = lec.meetings[0];
    if (!m) return c.code.padEnd(12) + 'ARRANGED';
    return `${c.code.padEnd(12)}${m.days.join('').toUpperCase().padEnd(6)}${time(m.start).padStart(5)}-${time(m.end)}`.slice(0, 30);
  });
}
