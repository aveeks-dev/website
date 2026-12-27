// Generates conflict-free weekly schedules from Registrar section data.
//
// For each course we build "bundles": one section from every required
// component (LEC + LAB, LEC + DIS, ...), respecting UMich's section-number
// linking. Bundles with identical meeting times are merged, then a
// backtracking search picks one bundle per course, pruning on time
// conflicts with a per-day bitset. Results are ranked by user preferences.
// Optionally, schedules that leave too little time to get between campuses
// are rejected (see campus.ts).
// Imports must stay relative (no "@/") so plain Node can run the tests.

import { findTightTransitions, isTight, sectionStops, zoneOf, type Stop, type TightTransition, type Zone } from "./campus.ts";
import type { Day, ScheduleCourse, ScheduleMeeting, ScheduleSection } from "./registrar.ts";

// The generator only needs a course's id and sections.
export type SchedulableCourse = Pick<ScheduleCourse, "id" | "sections">;

// Components that are not regular class meetings (exam slots, independent
// study placeholders) and should not be scheduled.
const SKIPPED_COMPONENTS = new Set(["MID", "IND"]);

const WEEK: Day[] = ["M", "T", "W", "Th", "F", "S", "Su"];
const SLOT_MINUTES = 5;
const SLOTS_PER_DAY = (24 * 60) / SLOT_MINUTES; // 288
const WORDS_PER_DAY = Math.ceil(SLOTS_PER_DAY / 32); // 9
const MASK_WORDS = WORDS_PER_DAY * WEEK.length;

// Minutes from midnight. zone is the campus, or null when it's unknown or
// differs between the bundle's alternatives.
export type Interval = { day: Day; start: number; end: number; zone: Zone | null };

// An interval on a known campus, with the day as an index for fast checks.
type ZonedInterval = { day: number; start: number; end: number; zone: Zone };

export type Bundle = {
  courseId: string;
  // Each alternative is one set of sections (one per component). All
  // alternatives in a bundle meet at exactly the same times.
  alternatives: ScheduleSection[][];
  intervals: Interval[];
  mask: Uint32Array;
  zoned: ZonedInterval[];
};

export type Preferences = {
  earliestStart?: string; // "HH:MM": hard limit, no class starts before this
  latestEnd?: string; // "HH:MM": hard limit, no class ends after this
  daysOff?: Day[]; // hard limit, no classes on these days
  busy?: { day: Day; start: string; end: string }[]; // hard limit, the student's own commitments
  // Soft preferences, used for ranking.
  preferLateStart?: boolean;
  minimizeGaps?: boolean;
  minimizeDays?: boolean;
  // Hard limit: no back-to-back classes on campuses too far apart to make
  // it between them (Central to North in ten minutes).
  avoidTightTransfers?: boolean;
};

/** A transfer between two of a schedule's meetings, pointing at the sections. */
export type SectionRef = { courseId: string; section: ScheduleSection };
export type Transfer = TightTransition<SectionRef>;

export type GeneratedSchedule = {
  bundles: Bundle[];
  score: number;
  stats: { days: number; gapMinutes: number; earliestStart: number; latestEnd: number };
  // Tight cross-campus transfers between the sections shown
  // (alternatives[0]). Always empty when avoidTightTransfers is on.
  transfers: Transfer[];
};

export type GenerateResult = {
  schedules: GeneratedSchedule[];
  explored: number; // complete schedules found before ranking
  truncated: boolean; // stopped at maxExplored
  // Courses that have no valid option on their own (e.g. every section
  // breaks a hard limit, or every lecture/lab pairing overlaps).
  impossible: string[];
};

export type GenerateOptions = {
  preferences?: Preferences;
  // Restrict a course to these section numbers ("001", "011", ...).
  allowedSections?: Record<string, string[]>;
  maxExplored?: number;
  limit?: number;
};

export function toMinutes(clock: string): number {
  const [h, m] = clock.split(":").map(Number);
  return h * 60 + m;
}

function meetingIntervals(meetings: ScheduleMeeting[]): Interval[] {
  return meetings.flatMap((m) =>
    m.days.map((day) => ({ day, start: toMinutes(m.start), end: toMinutes(m.end), zone: zoneOf(m.location) })),
  );
}

const byTime = (a: Interval, b: Interval) =>
  WEEK.indexOf(a.day) - WEEK.indexOf(b.day) || a.start - b.start || a.end - b.end;

/** Whether two sets of zoned intervals include a transfer too quick for the distance. */
function tightBetween(a: ZonedInterval[], b: ZonedInterval[]): boolean {
  for (const x of a)
    for (const y of b)
      if (
        x.day === y.day &&
        (x.end <= y.start
          ? isTight(x.end, x.zone, y.start, y.zone)
          : y.end <= x.start && isTight(y.end, y.zone, x.start, x.zone))
      )
        return true;
  return false;
}

export function buildMask(intervals: Pick<Interval, "day" | "start" | "end">[]): Uint32Array {
  const mask = new Uint32Array(MASK_WORDS);
  for (const { day, start, end } of intervals) {
    const base = WEEK.indexOf(day) * WORDS_PER_DAY * 32;
    const first = Math.floor(start / SLOT_MINUTES);
    const last = Math.ceil(end / SLOT_MINUTES); // exclusive
    for (let s = first; s < last; s++) {
      const bit = base + s;
      mask[bit >>> 5] |= 1 << (bit & 31);
    }
  }
  return mask;
}

export function overlaps(a: Uint32Array, b: Uint32Array): boolean {
  for (let i = 0; i < MASK_WORDS; i++) if (a[i] & b[i]) return true;
  return false;
}

/**
 * UMich links secondary sections to a lecture by section number: lecture
 * 010 owns 011-019, lecture 100 owns 101-199. Lectures numbered 001, 002,
 * ... don't own anything, and any secondary section works with any of
 * them. Returns null when the course doesn't follow the linked pattern.
 */
function linkGroup(primaryNumber: string): string | null {
  if (primaryNumber.endsWith("00")) return primaryNumber.slice(0, -2);
  if (primaryNumber.endsWith("0")) return primaryNumber.slice(0, -1);
  return null;
}

function belongsTo(sectionNumber: string, group: string): boolean {
  return sectionNumber.length === 3 && sectionNumber.startsWith(group);
}

/** Every valid combination of one section per component, before merging. */
function sectionCombos(course: SchedulableCourse, allowed?: string[]): ScheduleSection[][] {
  const group = (list: ScheduleSection[]) => {
    const map = new Map<string, ScheduleSection[]>();
    for (const s of list) {
      if (!map.has(s.component)) map.set(s.component, []);
      map.get(s.component)!.push(s);
    }
    return map;
  };
  // Whether a course uses linked sections is a property of the whole course,
  // so decide it before narrowing to the allowed sections. Otherwise picking
  // lecture 200 hides lectures 100/300, and labs 1xx would look unlinked.
  const all = group(course.sections.filter((s) => !SKIPPED_COMPONENTS.has(s.component)));
  const byComponent = group(
    course.sections.filter((s) => !SKIPPED_COMPONENTS.has(s.component) && (!allowed || allowed.includes(s.number))),
  );
  if (byComponent.size === 0) return [];

  // The lecture (or whichever component comes first) anchors linking.
  const components = [...all.keys()].sort((a, b) =>
    a === "LEC" ? -1 : b === "LEC" ? 1 : a.localeCompare(b),
  );
  const [primary, ...secondary] = components;
  if (secondary.some((comp) => !byComponent.has(comp)) || !byComponent.has(primary)) return [];
  const primaries = byComponent.get(primary)!;

  // Linking applies only if every primary has a group and every secondary
  // section falls into one of those groups (judged on the full course).
  const allGroups = all.get(primary)!.map((p) => linkGroup(p.number));
  const linked =
    secondary.length > 0 &&
    allGroups.every((g) => g !== null) &&
    secondary.every((comp) =>
      all.get(comp)!.every((s) => allGroups.some((g) => belongsTo(s.number, g!))),
    );
  const groups = primaries.map((p) => linkGroup(p.number));

  const combos: ScheduleSection[][] = [];
  for (let i = 0; i < primaries.length; i++) {
    const p = primaries[i];
    let partial: ScheduleSection[][] = [[p]];
    for (const comp of secondary) {
      const options = byComponent.get(comp)!.filter((s) => !linked || belongsTo(s.number, groups[i]!));
      partial = partial.flatMap((combo) => options.map((s) => [...combo, s]));
    }
    combos.push(...partial);
  }
  return combos;
}

function violatesHardLimits(intervals: Interval[], prefs: Preferences): boolean {
  const earliest = prefs.earliestStart ? toMinutes(prefs.earliestStart) : -1;
  const latest = prefs.latestEnd ? toMinutes(prefs.latestEnd) : Infinity;
  const off = new Set(prefs.daysOff ?? []);
  const busy = (prefs.busy ?? []).map((b) => ({ day: b.day, start: toMinutes(b.start), end: toMinutes(b.end) }));
  return intervals.some(
    (iv) =>
      iv.start < earliest ||
      iv.end > latest ||
      off.has(iv.day) ||
      busy.some((b) => b.day === iv.day && iv.start < b.end && b.start < iv.end),
  );
}

function intervalKey(intervals: Interval[], withZone: boolean): string {
  return intervals
    .map((iv) => `${iv.day}${iv.start}-${iv.end}${withZone ? `@${iv.zone}` : ""}`)
    .sort()
    .join(",");
}

/** All distinct ways to take one course, merged by identical meeting times. */
export function buildBundles(
  course: SchedulableCourse,
  prefs: Preferences = {},
  allowed?: string[],
): Bundle[] {
  const byTimes = new Map<string, Bundle>();
  // With travel checks on, sections at the same times in different
  // buildings can't share a bundle, since only one may be reachable.
  const splitByZone = !!prefs.avoidTightTransfers;
  for (const combo of sectionCombos(course, allowed)) {
    const intervals = combo.flatMap((s) => meetingIntervals(s.meetings)).sort(byTime);
    if (violatesHardLimits(intervals, prefs)) continue;
    const mask = buildMask(intervals);
    // Drop combos whose own sections overlap (lecture clashing with its lab).
    const parts = combo.map((s) => buildMask(meetingIntervals(s.meetings)));
    let selfConflict = false;
    for (let i = 0; i < parts.length && !selfConflict; i++)
      for (let j = i + 1; j < parts.length && !selfConflict; j++)
        selfConflict = overlaps(parts[i], parts[j]);
    if (selfConflict) continue;

    const key = intervalKey(intervals, splitByZone);
    const existing = byTimes.get(key);
    if (existing) {
      existing.alternatives.push(combo);
      // Same times, sorted the same way, but maybe other buildings.
      existing.intervals.forEach((iv, i) => {
        if (iv.zone !== intervals[i].zone) iv.zone = null;
      });
    } else byTimes.set(key, { courseId: course.id, alternatives: [combo], intervals, mask, zoned: [] });
  }
  const bundles = [...byTimes.values()];
  for (const b of bundles)
    b.zoned = b.intervals.flatMap((iv) => (iv.zone ? [{ day: WEEK.indexOf(iv.day), start: iv.start, end: iv.end, zone: iv.zone }] : []));
  // A lecture on North right before its own lab on Central is no good either.
  return splitByZone ? bundles.filter((b) => !tightBetween(b.zoned, b.zoned)) : bundles;
}

/** Tight transfers between the sections a schedule shows (each bundle's first alternative). */
export function scheduleTransfers(bundles: Bundle[]): Transfer[] {
  const stops: Stop<SectionRef>[] = bundles.flatMap((b) =>
    b.alternatives[0].flatMap((section) => sectionStops(section, { courseId: b.courseId, section })),
  );
  return findTightTransitions(stops);
}

function scheduleStats(bundles: Bundle[]): GeneratedSchedule["stats"] {
  const byDay = new Map<Day, Interval[]>();
  for (const b of bundles)
    for (const iv of b.intervals) {
      if (!byDay.has(iv.day)) byDay.set(iv.day, []);
      byDay.get(iv.day)!.push(iv);
    }
  let gapMinutes = 0;
  let earliestStart = Infinity;
  let latestEnd = -Infinity;
  for (const ivs of byDay.values()) {
    ivs.sort((a, b) => a.start - b.start);
    for (let i = 1; i < ivs.length; i++) gapMinutes += Math.max(0, ivs[i].start - ivs[i - 1].end);
    earliestStart = Math.min(earliestStart, ivs[0].start);
    latestEnd = Math.max(latestEnd, ...ivs.map((iv) => iv.end));
  }
  return {
    days: byDay.size,
    gapMinutes,
    earliestStart: Number.isFinite(earliestStart) ? earliestStart : 0,
    latestEnd: Number.isFinite(latestEnd) ? latestEnd : 0,
  };
}

/** Lower is better. */
function scoreSchedule(stats: GeneratedSchedule["stats"], bundles: Bundle[], prefs: Preferences): number {
  let score = 0;
  if (prefs.minimizeGaps) score += stats.gapMinutes;
  if (prefs.minimizeDays) score += stats.days * 120;
  if (prefs.preferLateStart) {
    // Penalize every class-day minute before 10am.
    for (const b of bundles) for (const iv of b.intervals) score += Math.max(0, 600 - iv.start) * 2;
  }
  return score;
}

export function generateSchedules(courses: SchedulableCourse[], options: GenerateOptions = {}): GenerateResult {
  const prefs = options.preferences ?? {};
  const maxExplored = options.maxExplored ?? 500_000;
  const checkTravel = !!prefs.avoidTightTransfers;
  const limit = options.limit ?? 50;

  const perCourse = courses.map((c) => ({
    course: c,
    bundles: buildBundles(c, prefs, options.allowedSections?.[c.id]),
  }));
  const impossible = perCourse.filter((p) => p.bundles.length === 0).map((p) => p.course.id);
  if (impossible.length) return { schedules: [], explored: 0, truncated: false, impossible };

  // Fewest options first: conflicts surface early and prune more.
  perCourse.sort((a, b) => a.bundles.length - b.bundles.length);

  // Only the best `limit` schedules are kept, sorted best-first, so memory
  // stays flat even when hundreds of thousands of schedules are valid.
  const best: GeneratedSchedule[] = [];
  const better = (a: GeneratedSchedule, b: GeneratedSchedule) =>
    a.score - b.score || a.stats.gapMinutes - b.stats.gapMinutes;
  const chosen: Bundle[] = [];
  const occupied = new Uint32Array(MASK_WORDS);
  let explored = 0;
  let truncated = false;

  const search = (depth: number) => {
    if (truncated) return;
    if (depth === perCourse.length) {
      explored++;
      const stats = scheduleStats(chosen);
      const candidate: GeneratedSchedule = { bundles: chosen, stats, score: scoreSchedule(stats, chosen, prefs), transfers: [] };
      if (best.length < limit || better(candidate, best[best.length - 1]) < 0) {
        let i = best.length;
        while (i > 0 && better(candidate, best[i - 1]) < 0) i--;
        best.splice(i, 0, { ...candidate, bundles: [...chosen] });
        if (best.length > limit) best.pop();
      }
      if (explored >= maxExplored) truncated = true;
      return;
    }
    for (const bundle of perCourse[depth].bundles) {
      if (overlaps(occupied, bundle.mask)) continue;
      if (checkTravel && bundle.zoned.length > 0 && chosen.some((c) => tightBetween(c.zoned, bundle.zoned))) continue;
      for (let i = 0; i < MASK_WORDS; i++) occupied[i] |= bundle.mask[i];
      chosen.push(bundle);
      search(depth + 1);
      chosen.pop();
      for (let i = 0; i < MASK_WORDS; i++) occupied[i] &= ~bundle.mask[i];
      if (truncated) return;
    }
  };
  search(0);

  // Present bundles in the order the user listed their courses.
  const order = new Map(courses.map((c, i) => [c.id, i]));
  const schedules = best.map((s) => {
    const bundles = [...s.bundles].sort((a, b) => order.get(a.courseId)! - order.get(b.courseId)!);
    return { ...s, bundles, transfers: scheduleTransfers(bundles) };
  });
  return { schedules, explored, truncated, impossible: [] };
}
