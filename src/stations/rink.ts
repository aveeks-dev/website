import type { App, StationImpl } from '../lab/app.ts';
import { sfx } from '../sound.ts';

export function rinkStation(app: App): StationImpl & { score(): string } {
  let card: HTMLElement | null = null, shots = 0, goals = 0;
  const say = (html: string) => { const o = card?.querySelector('[data-out]'); if (o) o.innerHTML = html; };
  const shoot = (x: number, z: number) => { if (app.rink.moving) return; sfx.puck(3); app.rink.shoot(x, z); };
  app.rink.onEnd = (r) => {
    shots++;
    if (r.goal) { goals++; sfx.horn(); }
    if (app.place() !== 'rink') return;
    app.say(r.goal ? 'GOAL! Did the wearable catch that?' : r.banks > 3 ? 'Creative. Wrong, but creative.' : 'No goal. Great data, though.', r.goal ? 'happy' : 'ok', 5);
    const v = r.speeds, top = Math.max(...v, 0.01);
    const pts = v.map((s, i) => `${((i / Math.max(1, v.length - 1)) * 300).toFixed(1)},${(62 - (s / Math.max(top, 1)) * 54).toFixed(1)}`).join(' ');
    say(`<p><b>${r.goal ? 'Goal.' : 'No goal.'}</b> ${goals} for ${shots}. The board was hit ${r.banks} time${r.banks === 1 ? '' : 's'}.</p>
      <svg viewBox="0 0 300 70" role="img" aria-label="Puck speed falling over the shot" style="width:100%;display:block;margin-bottom:10px"><path d="M0 62H300" stroke="#cbb98f" stroke-width="2"/><polyline points="${pts}" fill="none" stroke="#c4311c" stroke-width="3.5" stroke-linejoin="round"/></svg>
      <small>Puck speed over your shot. The trail on the ice runs from fast (red) to slow (yellow).</small>`);
  };
  return {
    enter() {
      card = app.card(`
        <h2 tabindex="-1">Pull back. Let go. Get measured.</h2>
        <p>Drag back from the puck like a slingshot, then release.</p>
        <div class="row"><button type="button" class="btn" data-shot>Shoot for me</button></div>
        <div data-out aria-live="polite"></div>
        <p>The real version: at Wolverine Sports Analytics I led a team that compared Northville varsity hockey’s wearable data with game film. My favorite part was sitting down with the coaches to talk through what we found.</p>
        <small>This rink is a toy. No player data is in it.</small>`, 'clipboard');
      card.querySelector('[data-shot]')!.addEventListener('click', () => shoot(4.6 + Math.random() * 1.6, (Math.random() - 0.5) * 2.6));
      app.rink.reset();
      app.say('Top corner. No pressure.', 'happy', 4);
    },
    leave() { card = null; },
    score: () => (shots ? `${goals} FOR ${shots}` : 'NO SHOTS'),
  };
}
