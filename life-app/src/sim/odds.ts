// Every number the game uses or shows lives here, with where it came from.
// The "Where the odds come from" panel is generated from ODDS below.
//
// The simulation uses the 2020–21 NSW rates (the years Betsy raced). The NOW_* entries are
// context only: shown as "then vs now", never fed into the simulation.

export interface Source {
  name: string;
  url?: string;
}

export interface Odd {
  id: string;
  label: string;
  value: number;
  /** How the value reads on screen. */
  display: string;
  sources: Source[];
  /** Our own model or estimate, not a published figure. */
  isEstimate: boolean;
  /** False until a primary source link has been checked. */
  verified: boolean;
  note?: string;
  group: 'birth' | 'racing' | 'after' | 'model' | 'now';
}

const GRNSW_2021: Source = {
  name: 'GRNSW Annual Report 2020/21',
  url: 'https://www.parliament.nsw.gov.au/tp/files/80747/2020-21%20Annual%20Report%20of%20Greyhound%20Racing%20NSW.pdf',
};
const GWIC_SNAPSHOT_1819: Source = {
  name: 'GWIC 2018/19 snapshot',
  url: 'https://www.gwic.nsw.gov.au/__data/assets/pdf_file/0009/905058/GWIC-2018-2019-snapshot.pdf',
};
const GWIC_Q4_2020: Source = {
  name: 'GWIC Q4 2020 injury report',
  url: 'https://www.gwic.nsw.gov.au/__data/assets/pdf_file/0005/970187/Q4-2020-Injury-Report_2020309.pdf',
};
const GWIC_Q1_2021: Source = {
  name: 'GWIC Q1 2021 injury report',
  url: 'https://www.gwic.nsw.gov.au/__data/assets/pdf_file/0012/998454/Q1-2021_Injury-Report_FNL.pdf',
};
const GWIC_LIFECYCLE_Q1_2021: Source = {
  name: 'GWIC lifecycle report, Jan–Mar 2021',
  url: 'https://gwic.nsw.gov.au/sites/default/files/2024-08/Lifecycle%20Report%20Jan%20to%20March%202021.pdf',
};
const GA_RULES_2024: Source = {
  name: 'Greyhounds Australasia Rules, 1 Nov 2024',
  url: 'https://www.gwic.nsw.gov.au/sites/default/files/2024-11/New%20Greyhounds%20Australasia%20Rules%2C%201%20November%202024.pdf',
};
const GA_DRAFT_2026: Source = {
  name: 'GA proposed national rule changes, Sept 2026',
  url: 'https://greyhoundcare.grv.org.au/wp-content/uploads/2026/09/Proposed-National-Rule-changes-Sept-2026.pdf',
};
const GAP_HOW: Source = {
  name: 'GAP NSW: how we help greyhounds',
  url: 'https://www.gapnsw.com.au/news/2022-01-15/how-we-help-greyhounds-that-enter-our-program',
};
const GAP_FOSTER: Source = { name: 'GAP NSW: foster', url: 'https://www.gapnsw.com.au/foster' };
const BTG_FOSTER: Source = {
  name: 'Bridging The Gap Greyhound Rehoming (SA): adoption and foster',
  url: 'https://btg-greyhound-rehoming.squarespace.com/adoption-foster-options',
};
const DOG_LOVER_2022: Source = {
  name: 'Australian Dog Lover, Sept 2022',
  url: 'https://www.australiandoglover.com/2022/09/celebrating-golden-greyhound-foster.html',
};
const FAUNALYTICS: Source = { name: 'Faunalytics summary of NZ racing-career study', url: 'https://faunalytics.org/?p=48939' };
const MODEL: Source = { name: 'Our model, calibrated to the figures above' };
// Recent figures, checked against the documents themselves (Dec 2026).
const GWIC_LIFECYCLE_Q2_2026: Source = {
  name: 'GWIC Greyhound Life Cycle Report, Apr–Jun 2026',
  url: 'https://www.gwic.nsw.gov.au/sites/default/files/2026-08/Att.%20C%20Life%20Cycle%20Report%20Apr%20-%20Jun%202026%20Final.pdf',
};
const RSPCA_NSW_2026: Source = {
  name: 'RSPCA NSW, 20 Oct 2026 (citing GWIC injury reports)',
  url: 'https://www.rspcansw.org.au/news-and-updates/200m-in-government-funding-and-over-25000-injuries-rspca-nsw-calls-out-truth-behind-greyhound-racing-industry/',
};
const CPG_NOV_2026: Source = {
  name: 'Coalition for the Protection of Greyhounds, 22 Nov 2026 (citing stewards’ reports)',
  url: 'https://greyhoundcoalition.com/call-for-racing-suspension-at-unsafe-tracks-after-two-deaths-in-two-days/',
};

// ---------- Birth and rearing ----------
export const PUPS_PER_YEAR = 3747;
export const LITTERS_PER_YEAR = 536;
export const LITTER_MEAN = PUPS_PER_YEAR / LITTERS_PER_YEAR; // ≈ 7.0
export const LITTER_SD = 1.8; // shape of the spread around the mean: estimate
export const P_RACE = 0.75;
export const P_RACE_EARLIER = 0.58;
/** Most the "chase the lure" mini-game can move the odds of racing, either way. */
export const LURE_NUDGE_MAX = 0.03;

// ---------- Racing ----------
export const MIN_RACE_AGE_M = 16;
export const PROPOSED_MIN_RACE_AGE_M = 18;
export const MAX_RACE_AGE_M = 72;
export const MASTERS_AGE_M = 45;
export const INJURY_PER_START = 0.028;
export const CATASTROPHIC_PER_START = 0.0006;
/** Catastrophic injuries (death or euthanasia) per start by quarter. Q1 2020 isn't published; 0.8 is assumed. */
export const CATASTROPHIC_BY_QUARTER: Record<string, { rate: number; assumed?: boolean }> = {
  '2020Q1': { rate: 0.0008, assumed: true },
  '2020Q2': { rate: 0.0005 },
  '2020Q3': { rate: 0.0005 },
  '2020Q4': { rate: 0.0006 },
  '2021Q1': { rate: 0.0011 },
  '2021Q2': { rate: 0.0006 },
};
/** Reported injuries per start by quarter. Q1 2020 isn't published (30 assumed); Q2 2021 is the sum of its categories. */
export const INJURY_BY_QUARTER: Record<string, { rate: number; assumed?: boolean }> = {
  '2020Q1': { rate: 0.03, assumed: true },
  '2020Q2': { rate: 0.0284 },
  '2020Q3': { rate: 0.026 },
  '2020Q4': { rate: 0.0269 },
  '2021Q1': { rate: 0.0294 },
  '2021Q2': { rate: 0.03 },
};
/** Share of reported injuries that end a career. */
export const CAREER_ENDING_INJURY_SHARE = 0.2;
export const MINOR_INJURY_LAYOFF_DAYS = 21;
export const DEBUT_AGE_MIN_M = 16;
export const DEBUT_AGE_SPAN_M = 8;
export const DAYS_BETWEEN_STARTS_MIN = 8;
export const DAYS_BETWEEN_STARTS_SPAN = 9;
/** Chance of retiring after any start, rising with age. */
export const RETIRE_HAZARD = { base: 0.012, after30m: 0.01, after40m: 0.03, after54m: 0.06 };
/** Win chance per start = WIN_BASE + WIN_SKILL * skill^1.5, skill uniform 0–1. */
export const WIN_BASE = 0.05;
export const WIN_SKILL = 0.3;
/** Most a burst of taps can move the finish: one place, this often. */
export const BURST_PLACE_CHANCE = 0.35;
export const DAYS_PER_MONTH = 30.44;

// ---------- After racing ----------
export const DEST_KEPT = 0.233;
export const DEST_PRIVATE = 0.184;
export const DEST_GAP = 0.201;
export const DEST_RESCUE = 0.382;
export const BREED_IF_KEPT_FEMALE = 0.55;
export const MAX_LITTERS = 5;
export const MONTHS_BETWEEN_LITTERS = 8;
export const GAP_STAY_WEEKS = 6;
export const GAP_FOSTER_FROM_WEEKS = 6;
/** Non-profit rescues: about 2 to 8 weeks in foster care is typical, sometimes much longer. Model: median 8 weeks, 2 to 26. */
export const RESCUE_MEDIAN_WEEKS = 8;
export const RESCUE_SPREAD = 0.45; // log-scale spread: a long tail of dogs who wait months
export const RESCUE_MIN_WEEKS = 2;
export const RESCUE_MAX_WEEKS = 26;
export const NON_RACER_LEAVES_AGE_MIN_M = 18;
export const NON_RACER_LEAVES_AGE_SPAN_M = 12;

/** In 2020–21 GWIC counted only injuries needing time off; 76% of those were minor or medium (1 to 21 days). */
export const INJURY_MINOR_OR_MEDIUM_SHARE = 0.76;

// ---------- Now (context only, not simulated) ----------
/** GWIC Life Cycle Report Apr–Jun 2026, Table 3. */
export const NOW_EUTH_NOTIFICATIONS_Q2_2026 = 114;
export const NOW_EUTH_AT_RACE_INJURY_Q2_2026 = 3;
export const NOW_EUTH_OFF_TRACK_INJURY_Q2_2026 = 33;
/** Same report, Table 4: euthanasia at the racetrack by financial year. */
export const NOW_EUTH_AT_TRACK_FY1819 = 97;
export const NOW_EUTH_AT_TRACK_FY2526 = 8;
/** RSPCA NSW, citing GWIC quarterly injury reports. */
export const NOW_INJURIES_2018_TO_JUN_2026 = 25892;
export const NOW_Q2_2026_DIED_AT_TRACK = 5;
export const NOW_Q2_2026_DIED_OF_TRACK_INJURY = 3;
export const NOW_Q2_2026_INJURIES = 853;

const per1000 = (p: number) => `${+(p * 1000).toFixed(2)} per 1,000 starts`;
const pct = (p: number) => `${+(p * 100).toFixed(1)}%`;

export const ODDS: Odd[] = [
  {
    id: 'pups', group: 'birth', label: 'Greyhound pups whelped in NSW in a year', value: PUPS_PER_YEAR,
    display: `${PUPS_PER_YEAR.toLocaleString('en-AU')} pups in ${LITTERS_PER_YEAR} litters (FY2018/19)`,
    sources: [GWIC_SNAPSHOT_1819], isEstimate: false, verified: true,
  },
  {
    id: 'litter', group: 'birth', label: 'Average litter size', value: LITTER_MEAN,
    display: `about ${LITTER_MEAN.toFixed(1)} pups`, sources: [GWIC_SNAPSHOT_1819], isEstimate: false, verified: true,
    note: 'The spread around the average (most litters 5 to 9) is our estimate.',
  },
  {
    id: 'race', group: 'birth', label: 'Pups that go on to race', value: P_RACE,
    display: `${pct(P_RACE)} (up from ${pct(P_RACE_EARLIER)})`, sources: [GRNSW_2021], isEstimate: false, verified: true,
  },
  {
    id: 'lure', group: 'model', label: 'How much the lure mini-game can change that', value: LURE_NUDGE_MAX,
    display: `± ${pct(LURE_NUDGE_MAX)} at most`, sources: [MODEL], isEstimate: true, verified: true,
    note: 'A game mechanic. The real base rate dominates.',
  },
  {
    id: 'minage', group: 'racing', label: 'Youngest a greyhound can race in NSW', value: MIN_RACE_AGE_M,
    display: `${MIN_RACE_AGE_M} months (national proposal: ${PROPOSED_MIN_RACE_AGE_M})`,
    sources: [{ name: 'ABLIS: NSW greyhound nomination', url: 'https://ablis.business.gov.au/service/nsw/greyhound-nomination/37416' }, GA_DRAFT_2026],
    isEstimate: false, verified: true,
  },
  {
    id: 'maxage', group: 'racing', label: 'Oldest a greyhound can race (proposed)', value: MAX_RACE_AGE_M,
    display: 'must not race once 6 years old', sources: [GA_DRAFT_2026], isEstimate: false, verified: true,
  },
  {
    id: 'masters', group: 'racing', label: 'Masters (senior) racing in NSW', value: MASTERS_AGE_M,
    display: `from ${MASTERS_AGE_M} months`,
    sources: [{ name: 'thedogs.com.au, Oct 2015', url: 'https://thedogs.com.au/news/2015-10-02/new-masters-racing-age-to-be-introduced' }],
    isEstimate: false, verified: true,
  },
  {
    id: 'injury', group: 'racing', label: 'Reported injury, per start', value: INJURY_PER_START,
    display: `about ${per1000(INJURY_PER_START)} (quarterly 26.0 to 30.0, 2020–21)`, sources: [GWIC_Q4_2020, GWIC_Q1_2021],
    isEstimate: false, verified: true,
    note: 'For Betsy’s own races we use each quarter’s rate. Q1 2020 is not published; 30 is assumed.',
  },
  {
    id: 'cat', group: 'racing', label: 'Catastrophic injury (death or euthanasia), per start', value: CATASTROPHIC_PER_START,
    display: `${per1000(CATASTROPHIC_PER_START)} (quarterly 0.5 to 1.1, 2020–21)`, sources: [GWIC_Q4_2020, GWIC_Q1_2021],
    isEstimate: false, verified: true,
    note: 'For Betsy’s own races we use each quarter’s rate. Q1 2020 is not published; 0.8 is assumed.',
  },
  {
    id: 'major', group: 'model', label: 'Injuries that end a career', value: CAREER_ENDING_INJURY_SHARE,
    display: `1 in ${Math.round(1 / CAREER_ENDING_INJURY_SHARE)} reported injuries`, sources: [MODEL], isEstimate: true, verified: true,
    note: 'Other injuries mean about three weeks off.',
  },
  {
    id: 'career', group: 'model', label: 'Career length', value: 34,
    display: 'median retirement about 34 months old, about 30 starts', sources: [MODEL, FAUNALYTICS], isEstimate: true, verified: true,
    note: 'A New Zealand study puts the median racing age at 31–32 months.',
  },
  {
    id: 'dest', group: 'after', label: 'Where retired greyhounds went (Q1 2021)', value: DEST_KEPT,
    display: `kept by owner/trainer ${pct(DEST_KEPT)}, rehomed privately ${pct(DEST_PRIVATE)}, GAP ${pct(DEST_GAP)}, other rescue ${pct(DEST_RESCUE)}`,
    sources: [GWIC_LIFECYCLE_Q1_2021], isEstimate: false, verified: true,
  },
  {
    id: 'breed', group: 'model', label: 'Females who become brood bitches', value: BREED_IF_KEPT_FEMALE * DEST_KEPT,
    display: `about 1 in 8 (${pct(BREED_IF_KEPT_FEMALE)} of females kept by the industry)`, sources: [MODEL], isEstimate: true, verified: true,
    note: 'Not published. This is our estimate.',
  },
  {
    id: 'litters', group: 'after', label: 'Most litters a dam may have', value: MAX_LITTERS,
    display: `${MAX_LITTERS}`, sources: [GA_RULES_2024], isEstimate: false, verified: true,
    note: 'How many litters each brood bitch has (1 to 5, evenly) is our estimate.',
  },
  {
    id: 'gap', group: 'after', label: 'Time in GAP before adoption', value: GAP_STAY_WEEKS,
    display: `about ${GAP_STAY_WEEKS} weeks on average`, sources: [GAP_HOW, GAP_FOSTER], isEstimate: false, verified: true,
  },
  {
    id: 'rescue-stay', group: 'after', label: 'Time in foster care at a non-profit rescue', value: RESCUE_MEDIAN_WEEKS,
    display: 'Bridging The Gap (SA): “approximately 6–8 weeks”, occasionally longer. A 2022 article on Victorian rescues: “about two to eight weeks, which, of course, can vary”',
    sources: [BTG_FOSTER, DOG_LOVER_2022], isEstimate: false, verified: true,
    note: 'Most rescues don’t publish an average. Betsy waited about 4 to 5 months.',
  },
  {
    id: 'rescue-model', group: 'model', label: 'How long the game keeps a dog in a rescue', value: RESCUE_MEDIAN_WEEKS,
    display: `typically ${RESCUE_MEDIAN_WEEKS} weeks, from ${RESCUE_MIN_WEEKS} weeks up to about 6 months`, sources: [MODEL, BTG_FOSTER, DOG_LOVER_2022],
    isEstimate: true, verified: true, note: 'Shaped to match the ranges above, with a long tail for dogs who wait much longer.',
  },
  {
    id: 'injury-severity', group: 'racing', label: 'How serious those injuries were (2020–21)', value: INJURY_MINOR_OR_MEDIUM_SHARE,
    display: `${pct(INJURY_MINOR_OR_MEDIUM_SHARE)} minor or medium, needing 1 to 21 days off`, sources: [GWIC_Q1_2021], isEstimate: false, verified: true,
    note: 'At the time GWIC counted only injuries that needed time off. Since 2022 its totals also include injuries needing none.',
  },
  {
    id: 'now-euth', group: 'now', label: 'Euthanasia notifications in NSW, Apr–Jun 2026', value: NOW_EUTH_NOTIFICATIONS_Q2_2026,
    display: `${NOW_EUTH_NOTIFICATIONS_Q2_2026} in the quarter. ${NOW_EUTH_AT_RACE_INJURY_Q2_2026} at a race meeting because of injury; ${NOW_EUTH_OFF_TRACK_INJURY_Q2_2026} (28%) away from the track because of injury, certified by a vet`,
    sources: [GWIC_LIFECYCLE_Q2_2026], isEstimate: false, verified: true,
    note: 'The report doesn’t say how the off-track injuries happened.',
  },
  {
    id: 'now-euth-trend', group: 'now', label: 'Euthanasia at the racetrack, NSW, per financial year', value: NOW_EUTH_AT_TRACK_FY2526,
    display: `${NOW_EUTH_AT_TRACK_FY1819} in 2018/19, ${NOW_EUTH_AT_TRACK_FY2526} in 2025/26`, sources: [GWIC_LIFECYCLE_Q2_2026], isEstimate: false, verified: true,
  },
  {
    id: 'now-injuries', group: 'now', label: 'Race injury incidents recorded in NSW', value: NOW_INJURIES_2018_TO_JUN_2026,
    display: `${NOW_INJURIES_2018_TO_JUN_2026.toLocaleString('en-AU')} from Jan 2018 to Jun 2026, more than 8 a day. In Apr–Jun 2026 alone: ${NOW_Q2_2026_INJURIES} injury incidents, ${NOW_Q2_2026_DIED_AT_TRACK} greyhounds died at racetracks and ${NOW_Q2_2026_DIED_OF_TRACK_INJURY} more died of injuries sustained there`,
    sources: [RSPCA_NSW_2026], isEstimate: false, verified: true,
    note: 'Totals from GWIC’s quarterly injury reports, as summed by RSPCA NSW.',
  },
  {
    id: 'now-nov-2026', group: 'now', label: 'Two deaths in two days, November 2026', value: 2,
    display: 'Tralee Bubba (Gunnedah, 12 Nov): fractures to the radius, ulna, carpus and metatarsals. Hara’s Frankie (Casino, 13 Nov): compound comminuted foreleg fracture. Both euthanased by the on-track vet',
    sources: [CPG_NOV_2026], isEstimate: false, verified: true,
  },
];

export const ODDS_GROUPS: Record<Odd['group'], string> = {
  birth: 'Birth and rearing',
  racing: 'Racing',
  after: 'After racing',
  model: 'Our model and estimates',
  now: 'Racing now (context, not used in the simulation)',
};
