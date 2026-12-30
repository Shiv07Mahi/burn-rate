// Types for the whole game. GameRecord = { seed, decisions } is the whole
// save file and the whole leaderboard submission.

export type Role = 'engineer' | 'rep' | 'marketer';

export interface Hire {
  role: Role;
  hiredMonth: number;
  salary: number;
}

export type EffectKind =
  | 'churnAdd' // additive churn points, e.g. 0.03 = +3 points
  | 'churnMult'
  | 'newMult'
  | 'cacMult'
  | 'gmAdd'
  | 'organicAdd'
  | 'market'
  | 'hireDiscount'
  | 'annual'
  | 'cs'
  | 'pilot'; // engineers whose output is lent to a pilot

export interface Effect {
  kind: EffectKind;
  value: number;
  from: number; // first month, inclusive
  until: number; // last month, inclusive
  source: string;
}

export type ScheduledKind = 'quality' | 'cash' | 'enterpriseRoll' | 'pilotRoll';

export interface Scheduled {
  month: number;
  kind: ScheduledKind;
  value: number;
  source: string;
}

export type HolderKind = 'founder' | 'angel' | 'pool' | 'investor' | 'lender';

export interface Preference {
  invested: number;
  multiple: number;
  participating: boolean;
  round: number; // 1 = first priced round; higher is newer
}

export interface Holder {
  id: string;
  name: string;
  kind: HolderKind;
  shares: number;
  pref?: Preference;
}

export interface Debt {
  balance: number;
  rate: number;
  monthlyPrincipal: number;
}

export interface PrepaidCohort {
  monthly: number; // revenue already paid for, withheld from cash each month
  from: number;
  until: number;
}

export type SheetTemplate = 'clean' | 'headline' | 'small';

export interface TermSheet {
  template: SheetTemplate;
  investor: string;
  stage: number;
  raise: number;
  pre: number;
  post: number;
  prefMultiple: number;
  participating: boolean;
  poolTopUp: boolean;
  poolNewShares: number;
  investorShares: number;
  founderBefore: number;
  founderAfter: number;
}

export interface Round {
  stage: number;
  attempt: number;
  openedMonth: number;
  closeMonth: number;
}

export type Outcome = 'dead' | 'acquired' | 'zombie' | 'survivor';

export interface MonthRecord {
  month: number;
  cashStart: number;
  cashEnd: number;
  mrr: number;
  netBurn: number;
  runwayBurn: number;
  customers: number;
  newCustomers: number;
  churned: number;
  churnRate: number;
  quality: number;
  morale: number;
  cacPaid: number;
  cacBlended: number;
  ltv: number;
  payback: number;
  grossMargin: number;
  raised: number;
  debtService: number;
  prepaidWithheld: number;
  prepaidUpfront: number;
  scheduledCash: number;
  runway: number;
}

export interface Company {
  name: string;
  product: string;
}

export interface GameState {
  seed: string;
  month: number; // the month about to be played, 1..36
  over: boolean;
  outcome?: Outcome;
  exitValue?: number;
  company: Company;

  cash: number;
  customers: number;
  arpu: number;
  arpuRef: number;
  grossMargin: number;
  baseChurn: number;
  quality: number;
  morale: number;

  founders: number;
  founderSalary: number;
  foundersCut: boolean;
  hires: Hire[];
  adSpend: number;
  cacBase: number;
  organicBonus: number;
  newPermMult: number;
  churnPermMult: number;
  enterpriseMrr: number;
  partnerships: number;

  effects: Effect[];
  scheduled: Scheduled[];
  prepaid: PrepaidCohort[];
  oneOffs: number; // one-off costs booked for the month being played

  debt?: Debt;
  debtTaken: boolean;
  debtRate: number;

  round?: Round;
  roundsRaised: number;
  failedRaises: number;
  raiseAttempts: number;
  cooldownUntil: number;
  raisedThisMonth: number;
  captable: Holder[];
  stagesRaised: string[];

  complianceDelayed: boolean;
  eventFires: Record<string, number>;
  history: MonthRecord[];
  peakMrr: number;
  log: string[];
}

export type MoveId =
  | 'hire_engineer'
  | 'hire_rep'
  | 'hire_marketer'
  | 'boost_ads'
  | 'cut_ads'
  | 'raise_price'
  | 'cut_price'
  | 'annual_plans'
  | 'ship_feature'
  | 'cs_push'
  | 'enterprise'
  | 'partnership'
  | 'cut_salaries'
  | 'layoff'
  | 'venture_debt'
  | 'pitch';

export type Choice = 'A' | 'B';

export interface Decision {
  moves: MoveId[];
  event?: Choice;
  /** Index into the term sheets on offer this month, or -1 to walk away. */
  sheet?: number;
}

export interface GameRecord {
  seed: string;
  decisions: Decision[];
}

export interface EventView {
  id: string;
  title: string;
  text: string;
  choices?: { A: string; B: string };
}

export interface Turn {
  month: number;
  offers: MoveId[];
  event?: EventView;
  sheets?: TermSheet[];
  vcFeedback?: string[];
  stageName?: string;
}
