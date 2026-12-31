import type { CrowdId, OfferId, PersonaId, PresetId, Recipe, Sky, SpecialId, Temp, UpgradeId } from './types';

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
  /** Share of passers-by who belong to the crowd of the day. */
  crowdShare: 0.6,
  offers: { firstDay: 3, chance: 0.45, coachCups: [8, 14], coachPrice: [50, 95], lemonsFee: 350, judgeFee: 300, judgePrize: 800, judgeTarget: 0.83, helperFee: 120 },
};

/** Share of passers-by an ordinary stall can expect to serve. What an experienced trader would know. */
export const USUAL_SHARE: Record<Temp, number> = { cold: 0.16, mild: 0.29, hot: 0.38 };

export const PRESETS: Record<PresetId, Recipe> = {
  budget: { lemons: 2, sugar: 2, ice: 1 },
  classic: { lemons: 3, sugar: 3, ice: 3 },
  premium: { lemons: 5, sugar: 3, ice: 4 },
};
/** sugar and ice shift what they like, price scales what they'll pay, patience scales how long they'll queue. */
export interface CrowdInfo { name: string; tip: string; sugar: number; ice: number; price: number; patience: number; weight: number }
export const CROWDS: Record<CrowdId, CrowdInfo> = {
  mixed: { name: 'a mixed crowd', tip: '', sugar: 0, ice: 0, price: 1, patience: 1, weight: 2.5 },
  joggers: { name: 'mostly joggers', tip: 'Joggers like it icy, with less sugar.', sugar: -1.3, ice: 0.8, price: 1.02, patience: 1, weight: 1 },
  school: { name: 'mostly pupils', tip: 'School trips like it sweet and cheap.', sugar: 1.3, ice: 0, price: 0.86, patience: 1.2, weight: 1 },
  office: { name: 'mostly workers', tip: 'Office workers pay more but hate queuing.', sugar: 0, ice: 0, price: 1.2, patience: 0.5, weight: 1 },
  tourists: { name: 'mostly tourists', tip: 'Tourists pay a little more.', sugar: 0.3, ice: 0.3, price: 1.1, patience: 1, weight: 1 },
};
/** weather and fans add to how good a cup is (0 to 1 scale); sweet counts as extra sugar. */
export interface SpecialInfo { name: string; cost: number; hint: string; unlock: string; sweet: number; weather: Record<Temp, number>; fans: Partial<Record<CrowdId, number>> }
export const SPECIALS: Record<SpecialId, SpecialInfo> = {
  mint: { name: 'Mint', cost: 5, hint: 'for hot days', unlock: '', sweet: 0, weather: { cold: -0.12, mild: 0.04, hot: 0.15 }, fans: { joggers: 0.2 } },
  strawberry: { name: 'Strawberry', cost: 9, hint: 'for mild days', unlock: 'Finish a match', sweet: 0.6, weather: { cold: -0.08, mild: 0.13, hot: 0.05 }, fans: { school: 0.22 } },
  ginger: { name: 'Ginger', cost: 6, hint: 'for cold days', unlock: 'Win a match', sweet: 0, weather: { cold: 0.2, mild: 0, hot: -0.12 }, fans: { office: 0.2 } },
  honey: { name: 'Honey', cost: 7, hint: 'for cold days', unlock: 'Beat 3 rivals', sweet: 0.6, weather: { cold: 0.13, mild: 0.05, hot: -0.09 }, fans: { tourists: 0.22 } },
};
export const SPECIAL_IDS = Object.keys(SPECIALS) as SpecialId[];
export const OFFER_WEIGHTS: Record<OfferId, number> = { coach: 2, lemons: 1.2, judge: 1.2, helper: 1.2 };
/** What a special adds for one kind of customer in this weather. */
export const specialBonus = (s: SpecialId | null | undefined, temp: Temp, kind: CrowdId) => (s ? SPECIALS[s].weather[temp] + (SPECIALS[s].fans[kind] ?? 0) : 0);

export const cupCost = (r: Recipe, special: SpecialId | null = null, cheapLemons = false) => CONFIG.ingredients.cup + (special ? SPECIALS[special].cost : 0) + r.lemons * CONFIG.ingredients.lemons * (cheapLemons ? 0.5 : 1) + r.sugar * CONFIG.ingredients.sugar + r.ice * CONFIG.ingredients.ice;

export interface UpgradeInfo { id: UpgradeId; name: string; price: number; benefit: string; quick: boolean }
export const UPGRADES: UpgradeInfo[] = [
  { id: 'signage', name: 'Improved signage', price: 2400, benefit: 'More passers-by notice you', quick: true },
  { id: 'cooler', name: 'Larger cooler', price: 1600, benefit: 'Make up to 55 cups, not 32', quick: true },
  { id: 'juicer', name: 'Better juicer', price: 2000, benefit: 'Tastier from the same lemons', quick: true },
  { id: 'dispenser', name: 'Automatic dispenser', price: 1600, benefit: 'Serve each cup almost twice as fast', quick: true },
  { id: 'fridge', name: 'Refrigerator', price: 4000, benefit: 'Keep half your unsold lemonade', quick: false },
  { id: 'stall', name: 'Larger stall', price: 4500, benefit: 'Longer queue before people leave', quick: false },
  { id: 'staff', name: 'Extra staff member', price: 9000, benefit: 'Open a second queue', quick: false },
  { id: 'kiosk', name: 'Premium kiosk', price: 12000, benefit: 'Customers accept higher prices', quick: false },
];
export const upgradeInfo = (id: UpgradeId) => UPGRADES.find(u => u.id === id)!;

/** Rivals are human: they misjudge demand and price a little, and only half react to the weather. */
export const RIVAL_ERROR = { stock: 0.24, price: 0.13, weather: 0.55, firstUpgradeDay: 2, noticeCrowd: 0.6, special: 0.3, missOffer: 0.25 };

/** How rivals keep up with you. `form` counts wins, less two for each loss, so the usual result is winning about two matches in three. */
export const FORM = { max: 5, win: 1, loss: 2, skill: 0.12 };
export const nextForm = (form: number, won: boolean) => Math.max(0, Math.min(FORM.max, form + (won ? FORM.win : -FORM.loss)));
/** Everyone has off days, however good they are. `better` is how much practice trims them. */
export const RIVAL_HUMAN = { mistake: 0.24, better: 0.08, react: 0.45, keen: 0.3 };

/** What a really well-run stall does on each kind of day. Sharper rivals lean towards it. Prices are multiples of the usual fair price. */
export const RIVAL_GOOD = { lemons: { cold: 3, mild: 5, hot: 5 }, ice: { cold: 1, mild: 3, hot: 4 }, price: { cold: 0.85, mild: 1.18, hot: 1.62 }, share: { cold: 0.23, mild: 0.27, hot: 0.24 } } as Record<'lemons' | 'ice' | 'price' | 'share', Record<Temp, number>>;

/** Lunchtime moments: how often, when, and what the bold option does. */
export const MOMENT = { chance: 0.6, firstDay: 2, from: 30, until: 135, queue: 0.6, scarce: 0.34, slowAt: 75, slow: 0.6, rushServe: 0.6, rushMood: 0.12, queueLeft: 0.65, rivalSlow: 0.85, raise: 1.25, raiseMood: 0.05, cut: 0.8, rivalActs: 0.6 };

export interface Persona { id: PersonaId; name: string; style: string; recipe: PresetId; price: number; stock: number; promo: number; reserve: number; wants: UpgradeId[]; undercut: number; learn: number; ice: Record<Temp, number> }
/** price and stock multiply the rival's own estimate of a fair price and of demand. */
export const PERSONAS: Record<PersonaId, Persona> = {
  budget: { id: 'budget', name: 'Penny’s', style: 'Cheap and cheerful', recipe: 'budget', price: 0.8, stock: 1.05, promo: 0.1, reserve: 2500, wants: ['signage', 'cooler'], undercut: 0, learn: 0.6, ice: { cold: 1, mild: 2, hot: 3 } },
  premium: { id: 'premium', name: 'Rosa’s', style: 'The best, at a price', recipe: 'premium', price: 1.2, stock: 0.9, promo: 0.1, reserve: 5000, wants: ['juicer'], undercut: 0, learn: 0.6, ice: { cold: 1, mild: 3, hot: 4 } },
  careful: { id: 'careful', name: 'Walter’s', style: 'Never takes a risk', recipe: 'classic', price: 1.08, stock: 0.95, promo: 0, reserve: 6500, wants: ['juicer'], undercut: 0, learn: 0.5, ice: { cold: 2, mild: 3, hot: 3 } },
  bold: { id: 'bold', name: 'Max’s', style: 'Loud, busy and undercutting', recipe: 'classic', price: 1.02, stock: 1.05, promo: 0.35, reserve: 2500, wants: ['signage', 'cooler'], undercut: 2, learn: 0.6, ice: { cold: 2, mild: 3, hot: 3 } },
  adaptive: { id: 'adaptive', name: 'Ada’s', style: 'Learns what works', recipe: 'classic', price: 1, stock: 1.05, promo: 0.3, reserve: 4000, wants: ['signage', 'cooler'], undercut: 0, learn: 1, ice: { cold: 2, mild: 3, hot: 3 } },
};
