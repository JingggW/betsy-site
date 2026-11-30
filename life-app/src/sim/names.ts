import { pick, type Rng } from './rng';

// Made-up kennel prefixes and call names in the style of racing names ("Prefix Name").
const PREFIXES = [
  'Wattle Run', 'Banjo', 'Dusty Lane', 'Coal River', 'Hunter Belle', 'Red Gum', 'Ironbark', 'Saltbush',
  'Bluey', 'Paterson', 'Kurri', 'Lochinvar', 'Tin Shed', 'Swift Creek', 'Clover Hill', 'Moonbi',
  'Gidgee', 'Billabong', 'Two Rivers', 'Copper Flat', 'Silver Wattle', 'Kookaburra', 'Mallee', 'Bimbadeen',
];
const NAMES_F = [
  'Rosie', 'Mabel', 'Pearl', 'Daisy', 'Gemma', 'Tilly', 'Ruby', 'Opal', 'Ivy', 'Maisie', 'Willow', 'Hattie',
  'Juniper', 'Lottie', 'Nell', 'Poppy', 'Sadie', 'Clementine', 'Dot', 'Evie', 'Frankie', 'Lulu', 'Matilda', 'Wren',
];
const NAMES_M = [
  'Archie', 'Banjo', 'Clancy', 'Digger', 'Ned', 'Oscar', 'Rocket', 'Ted', 'Murphy', 'Jack', 'Harold', 'Rufus',
  'Arlo', 'Bruno', 'Chester', 'Duke', 'Felix', 'Gus', 'Hamish', 'Monty', 'Otis', 'Percy', 'Reggie', 'Wally',
];
export const COATS = ['black', 'brindle', 'fawn', 'blue', 'white and black', 'red fawn', 'blue brindle', 'white and brindle'] as const;

export function kennelPrefix(rng: Rng): string {
  return pick(rng, PREFIXES);
}

/** A unique call name within a litter. */
export function callName(rng: Rng, sex: 'F' | 'M', taken: Set<string>): string {
  const pool = (sex === 'F' ? NAMES_F : NAMES_M).filter((n) => !taken.has(n));
  const n = pick(rng, pool);
  taken.add(n);
  return n;
}
