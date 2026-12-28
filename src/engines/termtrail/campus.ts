// Which U-M campus a class meets on, and whether a student can get from one
// class to the next in time. Neither Atlas nor Wolverine Access checks this,
// so students end up with ten minutes to get from Central to North.
//
// Registrar locations look like "1670 BBB", "AUD 3 MLB", "SPH2 G442A",
// "DANCE STUDIO 1", "ARR", or "REMOTE". Imports must stay relative (no "@/")
// so plain Node can run the tests.

import type { Day, ScheduleSection } from "./registrar.ts";

export type Zone = "central" | "north" | "medical" | "south";

export const ZONE_LABEL: Record<Zone, string> = {
  central: "Central",
  north: "North",
  medical: "Medical",
  south: "South",
};

// Building codes that appear in the Registrar's schedule, by campus. Codes
// we can't place with confidence are left out, so they never cause a warning.
const BUILDINGS: Record<Zone, string[]> = {
  central: [
    "AH", // Angell Hall (and its auditoriums, "AUD A AH")
    "ALH", // Alice Lloyd Hall
    "BMT", // Burton Memorial Tower
    "BSB", // Biological Science Building
    "BUS", // Ross School of Business
    "CCCB", // Central Campus Classroom Building
    "CHEM", // Chemistry
    "COUZENS", // Couzens Hall
    "DANA", // Dana Building (SEAS)
    "DANCE", // Dance Building studios ("DANCE STUDIO 1")
    "DENT", // School of Dentistry
    "EH", // East Hall
    "EQ", // East Quad
    "HH", // Haven Hall
    "HUTCH", // Hutchins Hall (Law)
    "ISR", // Institute for Social Research
    "KELL FI", // Kellogg Institute, beside Dentistry
    "LANE", // Lane Hall
    "LSA", // LSA Building
    "MH", // Mason Hall
    "MICH THTR", // Michigan Theater
    "MLB", // Modern Languages Building
    "MOJO", // Mosher-Jordan Hall
    "NQ", // North Quad (on Central, despite the name)
    "NQ-LRC",
    "NUB", // North University Building
    "PERRY", // Perry Building
    "PHARM", // College of Pharmacy
    "POWER", // Power Center ("POWER REHEARSAL RM")
    "RAND", // Randall Laboratory
    "SEB", // School of Education Building
    "SKB", // School of Kinesiology Building
    "SSWB", // School of Social Work Building
    "STB", // 202 South Thayer
    "TAP", // Tappan Hall
    "TISCH", // Tisch Hall
    "TMC", // Trotter Multicultural Center
    "UMMA", // Museum of Art
    "USB", // Undergraduate Science Building
    "WEILL", // Weill Hall (Ford School)
    "WEISER", // Weiser Hall
    "WH", // West Hall
    "WQ", // West Quad
  ],
  north: [
    "A&AB", // Art & Architecture
    "BAM HALL", // Blanche Anderson Moore Hall, in the Moore Building
    "BBB", // Bob and Betty Beyster Building
    "BEYSTER",
    "CHRYS", // Chrysler Center
    "COOL", // Cooley Building
    "CSRB", // Climate and Space Research Building
    "DC", // Duderstadt Center
    "DOW", // Dow Building
    "EECS", // EECS Building
    "ERB1", // Engineering Research Building 1
    "EWRE", // Environmental and Water Resources Engineering
    "FMCRB", // Ford Motor Company Robotics Building
    "FXB", // François-Xavier Bagnoud Building
    "GFL", // Gorguze Family Laboratory
    "GGBL", // G.G. Brown Laboratory
    "IOE", // Industrial and Operations Engineering
    "LBME", // Lurie Biomedical Engineering
    "LCSIB", // Leinweber Computer Science and Information Building
    "MOORE", // Moore Building (School of Music)
    "MUSIC",
    "NAME", // Naval Architecture and Marine Engineering
    "PIER", // Pierpont Commons
    "STAMPS", // Stamps Auditorium
    "STEARNS", // Stearns Building
    "WDC", // Walgreen Drama Center
  ],
  medical: [
    "400NIB", // 400 North Ingalls (Nursing)
    "426NIB", // 426 North Ingalls (Nursing)
    "MSC1", // Medical Science Unit I
    "MSC2", // Medical Science Unit II
    "SPH1", // School of Public Health I
    "SPH1A",
    "SPH2", // School of Public Health II
    "THSL", // Taubman Health Sciences Library
  ],
  south: [
    "REVELLI", // Revelli Hall, by Elbel Field
  ],
};

const ZONE_OF_BUILDING = new Map<string, Zone>(
  (Object.entries(BUILDINGS) as [Zone, string[]][]).flatMap(([zone, codes]) => codes.map((code) => [code, zone] as const)),
);

/**
 * The building code in a Registrar location, or null for "ARR", "REMOTE",
 * and buildings we don't know. The code is usually the last word, but
 * some locations put the room after it ("SPH2 G442A") or use two words
 * ("KELL FI"), so the rightmost known code wins.
 */
export function buildingCode(location: string): string | null {
  const words = location.trim().toUpperCase().split(/\s+/).filter(Boolean);
  for (let i = words.length - 1; i >= 0; i--) {
    if (i > 0) {
      const pair = `${words[i - 1]} ${words[i]}`;
      if (ZONE_OF_BUILDING.has(pair)) return pair;
    }
    if (ZONE_OF_BUILDING.has(words[i])) return words[i];
  }
  return null;
}

const zoneCache = new Map<string, Zone | null>();

/** The campus a location is on, or null when it's arranged, remote, or unknown. */
export function zoneOf(location: string): Zone | null {
  let zone = zoneCache.get(location);
  if (zone === undefined) {
    const code = buildingCode(location);
    zone = code ? ZONE_OF_BUILDING.get(code)! : null;
    zoneCache.set(location, zone);
  }
  return zone;
}

/**
 * Classes run on "Michigan time": a class listed at 10:00 starts at 10:10,
 * so back-to-back classes leave ten minutes to get between them.
 */
export const PASSING_MINUTES = 10;

// Door-to-door estimates, on the conservative side. North and Central are
// linked by buses (Bursley-Baits, Diag-to-Diag, Northwood) that take
// 20-25 minutes once you count walking and waiting.
const TRAVEL: Record<string, number> = {
  "central|north": 25,
  "central|medical": 12,
  "central|south": 15,
  "medical|north": 25,
  "north|south": 35,
  "medical|south": 20,
};

/** Minutes to get from one campus to another; 10 within a campus. */
export function travelMinutes(a: Zone, b: Zone): number {
  if (a === b) return PASSING_MINUTES;
  return TRAVEL[a < b ? `${a}|${b}` : `${b}|${a}`];
}

/** How you'd make the trip, for warnings: anything to or from North is a bus ride. */
export function travelMode(a: Zone, b: Zone): "bus" | "walk" {
  return a === "north" || b === "north" ? "bus" : "walk";
}

/**
 * Whether a class ending at `end` on campus `from` leaves enough time to
 * reach a class starting at `start` on campus `to`. Unknown campuses are
 * never tight.
 */
export function isTight(end: number, from: Zone | null, start: number, to: Zone | null): boolean {
  if (!from || !to || from === to) return false;
  return start - end + PASSING_MINUTES < travelMinutes(from, to);
}

/** One class meeting on one day, with whatever the caller wants to carry along. */
export type Stop<T = undefined> = { day: Day; start: number; end: number; zone: Zone | null; ref: T };

export type TightTransition<T = undefined> = {
  day: Day;
  from: Stop<T>;
  to: Stop<T>;
  minutes: number; // time the student actually has, counting Michigan time
  needed: number; // estimated travel time
};

/**
 * Consecutive meetings on the same day where the time between them is
 * shorter than the trip between their campuses. Since even the longest trip
 * is 35 minutes, only meetings that follow each other closely can be tight.
 */
export function findTightTransitions<T>(stops: Stop<T>[]): TightTransition<T>[] {
  const byDay = new Map<Day, Stop<T>[]>();
  for (const s of stops) {
    if (!byDay.has(s.day)) byDay.set(s.day, []);
    byDay.get(s.day)!.push(s);
  }
  const found: TightTransition<T>[] = [];
  for (const [day, list] of byDay) {
    list.sort((a, b) => a.start - b.start || a.end - b.end);
    for (let i = 1; i < list.length; i++) {
      const from = list[i - 1];
      const to = list[i];
      if (to.start < from.end) continue; // overlapping: a conflict, not a transfer
      if (isTight(from.end, from.zone, to.start, to.zone))
        found.push({ day, from, to, minutes: to.start - from.end + PASSING_MINUTES, needed: travelMinutes(from.zone!, to.zone!) });
    }
  }
  return found;
}

const clockMinutes = (clock: string) => {
  const [h, m] = clock.split(":").map(Number);
  return h * 60 + (m || 0);
};

/** A section's meetings as stops, each carrying `ref`. */
export function sectionStops<T>(section: ScheduleSection, ref: T): Stop<T>[] {
  return section.meetings.flatMap((m) => {
    const zone = zoneOf(m.location);
    const start = clockMinutes(m.start);
    const end = clockMinutes(m.end);
    return m.days.map((day) => ({ day, start, end, zone, ref }));
  });
}

/** "10 min to get from North to Central, the bus takes ~25" */
export function describeTransition(t: Pick<TightTransition<unknown>, "from" | "to" | "minutes" | "needed">): string {
  const from = t.from.zone!;
  const to = t.to.zone!;
  return `${t.minutes} min to get from ${ZONE_LABEL[from]} to ${ZONE_LABEL[to]}, the ${travelMode(from, to)} takes ~${t.needed}`;
}

/** Every building code the map knows, for tests and tooling. */
export function knownBuildings(): string[] {
  return [...ZONE_OF_BUILDING.keys()];
}
