export type Sky = 'sunny' | 'cloudy' | 'rainy';
export type Temp = 'cold' | 'mild' | 'hot';
export type UpgradeId = 'cooler' | 'juicer' | 'fridge' | 'signage' | 'stall' | 'dispenser' | 'staff' | 'kiosk';
export type PresetId = 'budget' | 'classic' | 'premium';
export type PersonaId = 'budget' | 'premium' | 'careful' | 'bold' | 'adaptive';

/** Who most of today's passers-by are. */
export type CrowdId = 'mixed' | 'joggers' | 'school' | 'office' | 'tourists';
/** One optional extra in every cup. */
export type SpecialId = 'mint' | 'strawberry' | 'ginger' | 'honey';
export type OfferId = 'coach' | 'lemons' | 'judge' | 'helper';
/** A one-day proposition, the same for every trader. Money in pence. */
export interface Offer { id: OfferId; fee: number; cups: number; price: number; prize: number; target: number }

export interface Recipe { lemons: number; sugar: number; ice: number }
/** Everything a trader chooses each day. Price in pence. */
export interface Decision { recipe: Recipe; cups: number; price: number; promote: boolean; special?: SpecialId | null; accept?: boolean }
export interface Forecast { sky: Sky; temp: Temp; degrees: number; low: number; high: number; crowd: CrowdId }

export interface StallInput { decision: Decision; upgrades: UpgradeId[]; reputation: number; /** Cups promised before opening. */ presold?: number; helper?: boolean }

export type LostWhy = 'queue' | 'soldout' | 'price';
export interface Person {
  id: number;
  kind: CrowdId;
  /** Trading minute they reach the stalls, from 0. */
  at: number;
  dir: 1 | -1;
  /** Stall bought from, or null if they walked on. */
  stall: number | null;
  joined?: number; served?: number; satisfaction?: number; comment?: Comment;
  /** Where a sale was lost, if any. They may still have bought next door. */
  lost?: { stall: number; why: LostWhy };
}
export type Comment = 'great-value' | 'excellent' | 'too-sweet' | 'too-sour' | 'watery' | 'needs-ice' | 'too-icy' | 'pricey' | 'slow' | 'fine' | 'loved-special' | 'odd-special';

export interface StallDay {
  /** made = sold + presold + unsold */
  made: number; sold: number; presold: number; unsold: number;
  lostQueue: number; lostSoldOut: number; lostPrice: number;
  soldOutAt: number | null;
  satisfaction: number; reputation: number;
  comments: Partial<Record<Comment, number>>;
  longestQueue: number;
}
export interface DayResult { people: Person[]; stalls: StallDay[]; passers: number }

/** The money side of a day, in pence. profit = revenue - supplies - rent - promotion - offer - upgrades. `extra` is the part of revenue that came from an offer. */
export interface Ledger { revenue: number; extra: number; offer: number; supplies: number; rent: number; promotion: number; upgrades: number; costs: number; profit: number; cash: number; helped: boolean }
