import type { PersonaId, PresetId, Recipe, Sky, Temp, UpgradeId } from './types';

/** Every tunable number in the economy. Money is in pence, time in trading minutes. */
export const CONFIG = {
  startCash: 10000,
  days: 8,
  dayMinutes: 180,
  opensAt: 12 * 60,
  ingredients: { lemons: 6, sugar: 2, ice: 2, cup: 8 },
  maxLevel: 5,
  baseCups: 32,
  priceMin: 20,
  priceMax: 400,
  promotion: 400,
  help: { below: 1200, freeCups: 10 },
  location: { name: 'Local park', rent: 800, passers: 126, refPrice: 124, sweet: 0.25, spread: 0.15 },
  weather: {
    sky: { sunny: 5, cloudy: 3.4, rainy: 2 } as Record<Sky, number>,
    temp: { sunny: { cold: 1.6, mild: 3, hot: 4 }, cloudy: { cold: 2.5, mild: 5, hot: 2 }, rainy: { cold: 4, mild: 5, hot: 1 } } as Record<Sky, Record<Temp, number>>,
    footfall: { sunny: 1.12, cloudy: 1, rainy: 0.66 } as Record<Sky, number>,
    footfallTemp: { cold: 0.86, mild: 1, hot: 1.08 } as Record<Temp, number>,
    degrees: { cold: [5, 11], mild: [16, 21], hot: [26, 32] } as Record<Temp, [number, number]>,
    /** Appeal of a cold drink against walking on. */
    thirst: { cold: -0.55, mild: 0.25, hot: 0.75 } as Record<Temp, number>,
    /** What people think a fair price is, against a normal day. */
    price: { cold: 0.86, mild: 1, hot: 1.14 } as Record<Temp, number>,
    ice: { cold: 0.9, mild: 2.6, hot: 4.2 } as Record<Temp, number>,
  },
  taste: {
    lemon: [0.04, 0.36, 0.62, 0.74, 0.83, 0.9],
    sugarBase: 0.5, sugarPerLemon: 0.56, sugarPersonal: 0.7, sugarPenalty: 0.055, icePenalty: 0.036,
  },
  choice: {
    notice: 0.68, noticeSign: 0.2, noticePromo: 0.19, noticeRep: 0.3,
    quality: 3, qualityMid: 0.66, price: 3.8, reputation: 1.5, wait: 1.5, base: 0.2, noise: 0.75, budgetSpread: 0.34,
    /** Would have bought at this share of the price: counts as "too expensive". */
    priceTest: 0.72,
  },
  service: { minutes: 3.3, dispenser: 0.55, patience: 17, patienceSpread: 5, queueMax: 6, queueMaxLarge: 9, patienceLarge: 1.25 },
  juicer: 0.13,
  kioskPrice: 1.15,
  cups: { cooler: 55 },
  satisfaction: { base: 0.73, quality: 0.8, price: 0.6, priceMid: 0.9, wait: 0.22, lost: 0.3 },
  reputation: { start: 0.5, speed: 0.22 },
};

/** Share of passers-by an ordinary stall can expect to serve. What an experienced trader would know. */
export const USUAL_SHARE: Record<Temp, number> = { cold: 0.16, mild: 0.29, hot: 0.38 };

export const PRESETS: Record<PresetId, Recipe> = {
  budget: { lemons: 2, sugar: 2, ice: 1 },
  classic: { lemons: 3, sugar: 3, ice: 3 },
  premium: { lemons: 5, sugar: 3, ice: 4 },
};
export const cupCost = (r: Recipe) => CONFIG.ingredients.cup + r.lemons * CONFIG.ingredients.lemons + r.sugar * CONFIG.ingredients.sugar + r.ice * CONFIG.ingredients.ice;

export interface UpgradeInfo { id: UpgradeId; name: string; price: number; benefit: string; quick: boolean }
export const UPGRADES: UpgradeInfo[] = [
  { id: 'signage', name: 'Improved signage', price: 2400, benefit: 'More passers-by notice you', quick: true },
  { id: 'cooler', name: 'Larger cooler', price: 1600, benefit: 'Make up to 55 cups, not 32', quick: true },
  { id: 'juicer', name: 'Better juicer', price: 2000, benefit: 'Tastier from the same lemons', quick: true },
  { id: 'dispenser', name: 'Automatic dispenser', price: 1600, benefit: 'Serve each cup almost twice as fast', quick: true },
  { id: 'fridge', name: 'Refrigerator', price: 9000, benefit: 'Keep half your unsold cups', quick: false },
  { id: 'stall', name: 'Larger stall', price: 12000, benefit: 'Longer queue before people leave', quick: false },
  { id: 'staff', name: 'Extra staff member', price: 22000, benefit: 'Open a second queue', quick: false },
  { id: 'kiosk', name: 'Premium kiosk', price: 40000, benefit: 'Customers accept higher prices', quick: false },
];
export const upgradeInfo = (id: UpgradeId) => UPGRADES.find(u => u.id === id)!;

/** Rivals are human: they misjudge demand and price a little, and only half react to the weather. */
export const RIVAL_ERROR = { stock: 0.24, price: 0.13, weather: 0.55, firstUpgradeDay: 2 };

export interface Persona { id: PersonaId; name: string; style: string; recipe: PresetId; price: number; stock: number; promo: number; reserve: number; wants: UpgradeId[]; undercut: number; learn: number; ice: Record<Temp, number> }
/** price and stock multiply the rival's own estimate of a fair price and of demand. */
export const PERSONAS: Record<PersonaId, Persona> = {
  budget: { id: 'budget', name: 'Penny’s', style: 'Cheap and cheerful', recipe: 'budget', price: 0.84, stock: 1.05, promo: 0.1, reserve: 2500, wants: ['signage', 'cooler'], undercut: 0, learn: 0.6, ice: { cold: 1, mild: 2, hot: 3 } },
  premium: { id: 'premium', name: 'Rosa’s', style: 'The best, at a price', recipe: 'premium', price: 1.1, stock: 0.95, promo: 0.1, reserve: 5000, wants: ['juicer'], undercut: 0, learn: 0.6, ice: { cold: 2, mild: 3, hot: 3 } },
  careful: { id: 'careful', name: 'Walter’s', style: 'Never takes a risk', recipe: 'classic', price: 1.08, stock: 0.95, promo: 0, reserve: 6500, wants: ['juicer'], undercut: 0, learn: 0.5, ice: { cold: 2, mild: 3, hot: 3 } },
  bold: { id: 'bold', name: 'Max’s', style: 'Loud, busy and undercutting', recipe: 'classic', price: 0.97, stock: 1.05, promo: 0.35, reserve: 2500, wants: ['signage', 'cooler'], undercut: 2, learn: 0.6, ice: { cold: 2, mild: 3, hot: 3 } },
  adaptive: { id: 'adaptive', name: 'Ada’s', style: 'Learns what works', recipe: 'classic', price: 1, stock: 1.05, promo: 0.3, reserve: 4000, wants: ['signage', 'cooler'], undercut: 0, learn: 1, ice: { cold: 2, mild: 3, hot: 3 } },
};
