import { search } from './timetable.ts';
self.onmessage = (e: MessageEvent<{ id: number; picked: string[]; opts: { late: boolean; fridays: boolean } }>) => {
  const { id, picked, opts } = e.data;
  self.postMessage({ id, found: search(picked, opts) });
};
