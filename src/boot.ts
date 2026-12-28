import './lab.css';
import { STATIONS, isStation } from './routes.ts';

const at = location.hash.slice(1);
// Links that pointed into the old one-page site.
const moved: Record<string, string> = {
  projects: './archive/', engineering: './engineering/burrow/', about: './quick/#about', featured: './quick/',
  lecture: '#noted', editor: '#tandem', database: '#burrow', backpacker: '#termtrail',
};
const oldCards = ['trace-diff', 'road-review', 'catalog-check', 'shot-signal', 'road-game', 'replay-review', 'diamondscout', 'neural-net-from-scratch', 'safereach', 'bulletly', 'pathfinder'];

const webgl = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };

if (moved[at]) {
  if (moved[at].startsWith('#')) { history.replaceState(null, '', moved[at]); start(); } else location.replace(moved[at]);
} else if (oldCards.includes(at)) location.replace(`./archive/#${at}`);
else start();

async function start() {
  document.body.dataset.at = isStation(location.hash.slice(1)) ? location.hash.slice(1) : 'home';
  if (!webgl()) return location.replace('./quick/?from=no-webgl');
  try {
    const { openLab } = await import('./lab/main.ts');
    await openLab();
  } catch (e) {
    console.error(e);
    const p = document.querySelector<HTMLElement>('#trouble')!;
    p.hidden = false;
    p.innerHTML = 'The 3D bench didn’t load on this device. The <a href="./quick/">60-second version</a> has everything important.';
  }
}
void STATIONS;
