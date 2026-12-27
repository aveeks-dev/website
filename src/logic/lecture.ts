/** A short invented lecture for trying the timeline. Labeled as a sample wherever it appears. */
export interface Line { t: number; who: 'Lecturer' | 'Student'; text: string }
export const LENGTH = 168;
export const LINES: Line[] = [
  { t: 2, who: 'Lecturer', text: 'Say these circles are buildings and the numbers are minutes. We start at A.' },
  { t: 18, who: 'Student', text: 'This edge gets us to C in one hop. Does that make it the cheapest route?' },
  { t: 34, who: 'Lecturer', text: 'One hop isn’t the same as cheap. Write 8 next to C, but write it in pencil.' },
  { t: 50, who: 'Lecturer', text: 'B costs 2, so B is the closest thing we haven’t visited. Go there next.' },
  { t: 68, who: 'Lecturer', text: 'Nothing can beat 2 for B, so that one we write in ink.' },
  { t: 86, who: 'Lecturer', text: 'Try going through B instead. Two plus three beats eight.' },
  { t: 104, who: 'Lecturer', text: 'So cross out the 8. C is 5 now.' },
  { t: 122, who: 'Student', text: 'What if an edge were negative?' },
  { t: 134, who: 'Lecturer', text: 'Then the ink is a lie. Different algorithm, different day.' },
  { t: 150, who: 'Lecturer', text: 'C is the closest one left, so 5 goes in ink too. That’s Dijkstra’s algorithm.' },
];
export const clock = (t: number) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
export function find(q: string): Line[] {
  const words = q.toLowerCase().replaceAll("'", '’').split(/\s+/).filter(Boolean);
  return words.length ? LINES.filter((l) => words.every((w) => l.text.toLowerCase().includes(w))) : LINES;
}
export const lineAt = (t: number) => LINES.reduce((a, l, i) => (l.t <= t ? i : a), 0);
