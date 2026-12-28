import type * as THREE from 'three';
import type { Board } from './board.ts';
import type { Crts } from './crts.ts';
import type { Glasses } from './glasses.ts';
import type { Rink } from './rink.ts';
import type { Mood, Robot } from './robot.ts';
import type { Server } from './server.ts';
import type { Place } from '../routes.ts';

export interface Pick { id: string; object: THREE.Object3D; tip: string; at?: Place[] }
export interface App {
  server: Server; crts: Crts; board: Board; glasses: Glasses; rink: Rink; robot: Robot;
  camera: THREE.PerspectiveCamera;
  reduced: boolean;
  place(): Place;
  go(p: Place): void;
  /** The robot says something. */
  say(text: string, mood?: Mood, seconds?: number): void;
  setMains(on: boolean): Promise<void>;
  mains(): number;
  /** Step back to see the whole room, without leaving the station. */
  stepBack(on: boolean): void;
  robotHome(): void;
  /** Send the robot to where it stands for a station. */
  robotTo(p: Place): void;
  /** `kind` picks which desk object the panel is made of. */
  card(html: string, kind: 'guestbook' | 'patchbay' | 'ticket' | 'clipboard'): HTMLElement;
  sleep(ms: number): Promise<void>;
}
export interface StationImpl {
  enter(): void;
  leave(): void;
  pick?(id: string): boolean;
  update?(t: number, dt: number): void;
}
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
