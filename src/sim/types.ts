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

export type PlaceId = 'street' | 'park' | 'high' | 'shop';
/** What a shop can sell. Stalls sell lemonade only. */
export type DrinkId = 'lemonade' | 'warm' | 'fizz';
export type StaffId = 'priya' | 'tom' | 'lena';
export type DecorId = 'plants' | 'lights' | 'toys' | 'mural';
export interface Shop { name: string; color: string; tables: number; staff: StaffId[]; decor: DecorId[]; fizz: boolean }
/** A second or third drink on a shop's menu. The recipe's `ice` is that drink's own third ingredient. */
export interface MenuItem { id: Exclude<DrinkId, 'lemonade'>; recipe: Recipe; cups: number; price: number }

export type RivalNote = 'toomany' | 'toofew' | 'toodear' | 'wrongday' | 'cheaper' | 'copied' | 'busier';

export interface Recipe { lemons: number; sugar: number; ice: number }
/** Everything a trader chooses each day. Price in pence. */
export interface Decision { recipe: Recipe; cups: number; price: number; promote: boolean; special?: SpecialId | null; accept?: boolean; menu?: MenuItem[]; /** Rivals only: today's mistake, or how they answered what they saw yesterday. */ note?: RivalNote }
export interface Forecast { sky: Sky; temp: Temp; degrees: number; low: number; high: number; crowd: CrowdId }

export interface StallInput { decision: Decision; upgrades: UpgradeId[]; reputation: number; /** Cups promised before opening. */ presold?: number; helper?: boolean; shop?: Shop | null }

/** A quick choice part-way through trading. `act` is the bold option; otherwise the day carries on as planned. */
export type MomentId = 'queue' | 'scarce' | 'slow' | 'undercut';
export interface Moment { id: MomentId; /** Trading minute it came up. */ at: number; act: boolean; left: number; waiting: number; /** Lemonade price before and after acting. */ from: number; to: number; /** Who cut their price, for `undercut`. */ by?: number }

export type LostWhy = 'queue' | 'soldout' | 'price';
export interface Person {
  id: number;
  kind: CrowdId;
  /** Trading minute they reach the stalls, from 0. */
  at: number;
  dir: 1 | -1;
  /** Stall bought from, or null if they walked on. */
  stall: number | null;
  drink?: DrinkId; paid?: number; /** Table seat taken, and when they get up. */ seat?: number; leaves?: number;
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
  /** Money from customers, cake included. */
  takings: number; cakes: number; noTable: number; moment?: Moment;
  by: Partial<Record<DrinkId, { made: number; sold: number; comments: Partial<Record<Comment, number>> }>>;
}
export interface DayResult { people: Person[]; stalls: StallDay[]; passers: number }

/** The money side of a day, in pence. profit = revenue - supplies - rent - promotion - offer - upgrades. `extra` is the part of revenue that came from an offer. */
export interface Ledger { revenue: number; extra: number; offer: number; supplies: number; rent: number; promotion: number; upgrades: number; costs: number; profit: number; cash: number; helped: boolean }
