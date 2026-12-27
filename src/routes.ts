export const STATIONS = ['burrow', 'tandem', 'noted', 'termtrail', 'rink'] as const;
export type Station = (typeof STATIONS)[number];
export type Place = Station | 'home';
export const isStation = (s: string): s is Station => (STATIONS as readonly string[]).includes(s);
