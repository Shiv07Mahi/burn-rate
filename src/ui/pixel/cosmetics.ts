// Cosmetic unlocks. They change how the office and founders look and never
// touch the numbers, so the game stays fair.
import type { Sprite } from './sprites';

export interface OfficeSkin {
  id: string;
  name: string;
  badges: number; // badges needed to unlock
  wall: string;
  trim: string;
  floor: string;
  tile: string;
  sign: string;
}

export const OFFICE_SKINS: OfficeSkin[] = [
  { id: 'default', name: 'Night shift', badges: 0, wall: '#161a33', trim: '#0f1226', floor: '#262a4a', tile: '#2c3154', sign: '#5cf28a' },
  { id: 'neon', name: 'Neon loft', badges: 2, wall: '#24103a', trim: '#12071f', floor: '#1c1440', tile: '#2a1c5c', sign: '#ff5ce1' },
  { id: 'forest', name: 'Green office', badges: 4, wall: '#12281e', trim: '#0a1912', floor: '#1d3a2b', tile: '#244834', sign: '#ffd23f' },
  { id: 'gold', name: 'Corner office', badges: 7, wall: '#2e2410', trim: '#1c1608', floor: '#3a2e14', tile: '#4a3a18', sign: '#ffe27a' },
  { id: 'space', name: 'Orbital HQ', badges: 10, wall: '#060814', trim: '#000000', floor: '#14182e', tile: '#1c2140', sign: '#7df9ff' },
];

export interface Outfit {
  id: string;
  name: string;
  badges: number;
  swap: Record<string, string>; // palette letter -> palette letter
}

export const OUTFITS: Outfit[] = [
  { id: 'default', name: 'Purple hoodie', badges: 0, swap: {} },
  { id: 'suit', name: 'Investor-ready suit', badges: 1, swap: { p: 'K', P: 'k' } },
  { id: 'red', name: 'Red hoodie', badges: 3, swap: { p: 'r', P: 't' } },
  { id: 'green', name: 'Money green', badges: 5, swap: { p: 'g', P: 'G' } },
  { id: 'gold', name: 'Gold jacket', badges: 8, swap: { p: 'y', P: 'Y' } },
];

export const skinById = (id: string) => OFFICE_SKINS.find((s) => s.id === id) ?? OFFICE_SKINS[0];
export const outfitById = (id: string) => OUTFITS.find((o) => o.id === id) ?? OUTFITS[0];

export function dress(sprite: Sprite, outfit: Outfit): Sprite {
  if (!Object.keys(outfit.swap).length) return sprite;
  return sprite.map((row) => row.replace(/./g, (c) => outfit.swap[c] ?? c));
}
