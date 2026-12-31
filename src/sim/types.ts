export type Sky = 'sunny' | 'cloudy' | 'rainy';
export type Temp = 'cold' | 'mild' | 'hot';
export type UpgradeId = 'cooler' | 'juicer' | 'fridge' | 'signage' | 'stall' | 'dispenser' | 'staff' | 'kiosk';
export type PresetId = 'budget' | 'classic' | 'premium';
export type PersonaId = 'budget' | 'premium' | 'careful' | 'bold' | 'adaptive';

export interface Recipe { lemons: number; sugar: number; ice: number }
/** Everything a trader chooses each day. Price in pence. */
export interface Decision { recipe: Recipe; cups: number; price: number; promote: boolean }
export interface Forecast { sky: Sky; temp: Temp; degrees: number; low: number; high: number }

export interface StallInput { decision: Decision; upgrades: UpgradeId[]; reputation: number }

export type LostWhy = 'queue' | 'soldout' | 'price';
export interface Person {
  id: number;
  /** Trading minute they reach the stalls, from 0. */
  at: number;
  dir: 1 | -1;
  /** Stall bought from, or null if they walked on. */
  stall: number | null;
  joined?: number; served?: number; satisfaction?: number; comment?: Comment;
  /** Where a sale was lost, if any. They may still have bought next door. */
  lost?: { stall: number; why: LostWhy };
}
export type Comment = 'great-value' | 'excellent' | 'too-sweet' | 'too-sour' | 'watery' | 'needs-ice' | 'too-icy' | 'pricey' | 'slow' | 'fine';

export interface StallDay {
  made: number; sold: number; unsold: number;
  lostQueue: number; lostSoldOut: number; lostPrice: number;
  soldOutAt: number | null;
  satisfaction: number; reputation: number;
  comments: Partial<Record<Comment, number>>;
  longestQueue: number;
}
export interface DayResult { people: Person[]; stalls: StallDay[]; passers: number }

/** The money side of a day, in pence. profit = revenue - supplies - rent - promotion - upgrades. */
export interface Ledger { revenue: number; supplies: number; rent: number; promotion: number; upgrades: number; costs: number; profit: number; cash: number; helped: boolean }
