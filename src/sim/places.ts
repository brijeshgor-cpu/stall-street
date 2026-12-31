import { CONFIG } from './config';
import type { CrowdId, DecorId, DrinkId, MenuItem, PlaceId, StaffId, Temp, UpgradeId } from './types';

/** Career locations. `skill` sharpens rivals from 0 (today's Quick Market) towards 1. */
export interface Place {
  id: PlaceId; name: string; rent: number; passers: number; refPrice: number; sweet: number; spread: number; rivals: number; skill: number;
  crowds: Partial<Record<CrowdId, number>>; rivalKit: UpgradeId[]; blurb: string;
  /** To move on: profit made here and reputation. The last step also needs the deposit. */
  goal: { made: number; rep: number }; upgrades: UpgradeId[];
}
const first: UpgradeId[] = ['signage', 'cooler', 'juicer', 'dispenser'];
export const PLACES: Record<PlaceId, Place> = {
  street: { id: 'street', name: 'Maple Road', rent: 300, passers: 84, refPrice: 116, sweet: 0.4, spread: 0.12, rivals: 0, skill: 0, crowds: { school: 1.5, office: 0.3, tourists: 0 }, rivalKit: [], blurb: 'Friendly neighbours and no rival', goal: { made: 7000, rep: 0.57 }, upgrades: first },
  park: { id: 'park', ...CONFIG.location, name: 'Local park', rivals: 1, skill: 0.15, crowds: {}, rivalKit: [], blurb: 'More people, and your first rival', goal: { made: 24000, rep: 0.6 }, upgrades: [...first, 'fridge', 'stall'] },
  high: { id: 'high', name: 'High street', rent: 2400, passers: 260, refPrice: 130, sweet: 0.15, spread: 0.15, rivals: 2, skill: 0.4, crowds: { office: 2, tourists: 1.5, joggers: 0.5 }, rivalKit: ['signage', 'cooler'], blurb: 'Twice the crowd, two rivals', goal: { made: 0, rep: 0.5 }, upgrades: [...first, 'fridge', 'stall', 'staff', 'kiosk'] },
  shop: { id: 'shop', name: 'Your shop', rent: 6000, passers: 300, refPrice: 136, sweet: 0.15, spread: 0.15, rivals: 1, skill: 0.6, crowds: { office: 1.5, tourists: 1.5 }, rivalKit: ['signage', 'cooler', 'juicer', 'dispenser'], blurb: 'Three drinks, tables and staff', goal: { made: 0, rep: 0 }, upgrades: [...first, 'fridge', 'stall', 'staff', 'kiosk'] },
};
export const ORDER: PlaceId[] = ['street', 'park', 'high', 'shop'];
export const DEPOSIT = 80000;

export interface Drink { name: string; third: string; short: string; costs: { lemons: number; sugar: number; third: number; cup: number }; thirst: Record<Temp, number>; ideal: Record<Temp, number>; ref: number; warmth: Record<Temp, number>; when: string }
const W = CONFIG.weather, I = CONFIG.ingredients;
export const DRINKS: Record<DrinkId, Drink> = {
  lemonade: { name: 'Lemonade', short: 'Lemonade', third: 'Ice', costs: { lemons: I.lemons, sugar: I.sugar, third: I.ice, cup: I.cup }, thirst: W.thirst, ideal: W.ice, ref: 1, warmth: W.price, when: 'Best in heat' },
  warm: { name: 'Hot lemon', short: 'Hot lemon', third: 'Ginger', costs: { lemons: 6, sugar: 2, third: 3, cup: 10 }, thirst: { cold: 0.75, mild: -0.15, hot: -1.4 }, ideal: { cold: 3.4, mild: 2.2, hot: 1 }, ref: 1.08, warmth: { cold: 1.14, mild: 1, hot: 0.8 }, when: 'Best in the cold' },
  fizz: { name: 'Lemon fizz', short: 'Fizz', third: 'Fizz', costs: { lemons: 6, sugar: 2, third: 4, cup: 14 }, thirst: { cold: -0.6, mild: 0.3, hot: 0.6 }, ideal: { cold: 3, mild: 3.5, hot: 4 }, ref: 1.32, warmth: W.price, when: 'Dearer, for warm days' },
};
export const FIRST_MENU: MenuItem[] = [{ id: 'warm', recipe: { lemons: 3, sugar: 3, ice: 3 }, cups: 15, price: 140 }];
export const NEW_FIZZ: MenuItem = { id: 'fizz', recipe: { lemons: 4, sugar: 3, ice: 4 }, cups: 15, price: 180 };

export const SHOP = {
  cups: 100, cupsCooler: 160, tables: 2, maxTables: 6, tablePrice: 2500, fizzPrice: 9000,
  wantSeat: 0.45, seatPull: 0.8, seatPrice: 1.16, stay: 24, stayVary: 12, decorPull: 0.11, decorFan: 0.4, cake: 60, cakeShare: 0.25, sitIn: 25, tomPull: 0.22,
};
export const STAFF: Record<StaffId, { name: string; price: number; benefit: string }> = {
  priya: { name: 'Priya', price: 9000, benefit: 'Quick hands. Serves twice as fast' },
  tom: { name: 'Tom', price: 7000, benefit: 'Everyone’s friend. Draws people in and keeps them happy' },
  lena: { name: 'Lena', price: 8000, benefit: 'Sells cake with one order in four' },
};
export const MAX_STAFF = 2;
export const DECOR: Record<DecorId, { name: string; price: number; fan: CrowdId; benefit: string }> = {
  plants: { name: 'Planters', price: 3000, fan: 'joggers', benefit: 'Fresh and green. Joggers stop' },
  toys: { name: 'Play corner', price: 3000, fan: 'school', benefit: 'Keeps school trips happy' },
  lights: { name: 'String lights', price: 4000, fan: 'office', benefit: 'Cosy. Draws office staff' },
  mural: { name: 'Lemon mural', price: 4500, fan: 'tourists', benefit: 'Tourists love a photo' },
};
export const SHOP_COLORS = ['#ffd92e', '#e2412f', '#1f8fc4', '#12917f', '#f59bb0'];
