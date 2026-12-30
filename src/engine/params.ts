// Every tunable number in the game lives here. The simulation harness
// (npm run sim) is what decides the final values.

export const PARAMS = {
  months: 36,

  start: {
    cash: 500_000,
    customers: 25,
    arpu: 200,
    grossMargin: 0.75,
    baseChurn: 0.04,
    quality: 40,
    founders: 2,
    founderSalary: 5_000,
    engineers: 1,
    adSpend: 5_000,
  },

  /** Ranges for the seeded daily company. */
  company: {
    priceMin: 150,
    priceMax: 250,
    churnMin: 0.03,
    churnMax: 0.05,
    customersMin: 20,
    customersMax: 30,
    runwayMin: 16,
    runwayMax: 20,
  },

  costs: {
    engineer: 10_000,
    salesRep: 8_000,
    marketer: 7_000,
    fixedOpex: 6_000,
    engineerFee: 5_000,
    salesRepFee: 4_000,
    marketerFee: 4_000,
  },

  growth: {
    cacBase: 1_400,
    adSaturation: 50_000,
    organicBase: 2,
    organicPerCustomer: 0.01,
    repCustomersPerMonth: 3,
    noise: 0.15,
    rampMonths: 2,
  },

  quality: {
    perEngineer: 2,
    decay: 1,
    /** The market's bar for quality rises every month. Falling behind it adds churn. */
    marketBarStart: 35,
    marketBarPerMonth: 1,
    marketGapChurn: 0.02, // churn x (1 + 0.02 per point below the bar)
    multMin: 0.7,
    multSpan: 0.6,
  },

  /** Price ratio (ARPU / reference ARPU) to churn multiplier. Straight-line
   * interpolation, no power functions, so browser and server agree. */
  elasticity: [
    [0.8, 0.9],
    [1.0, 1.0],
    [1.2, 1.1],
    [1.44, 1.25],
    [1.73, 1.45],
  ] as ReadonlyArray<readonly [number, number]>,

  /** Price ratio to a multiplier on new customers. A higher price converts
   * fewer leads; a 20% cut gives the x 1.15 from the move card. */
  conversion: [
    [0.64, 1.55],
    [0.8, 1.3],
    [1.0, 1.0],
    [1.2, 0.88],
    [1.44, 0.75],
    [1.73, 0.6],
  ] as ReadonlyArray<readonly [number, number]>,

  moves: {
    offersPerMonth: 4,
    picksPerMonth: 2,
    adStep: 10_000,
    priceUp: 1.2,
    priceUpChurnPoints: 0.03,
    priceUpChurnMonths: 2,
    priceDown: 0.8,
    priceDownNewMult: 1.15,
    annualMonths: 3,
    annualShare: 0.3,
    annualDiscount: 0.15,
    featureCost: 20_000,
    featureQuality: 10,
    featureDelay: 2,
    csCost: 6_000,
    csMonths: 6,
    csChurnMult: 0.85,
    enterpriseMonths: 3,
    enterpriseNewMult: 0.9,
    enterpriseChance: 0.4,
    enterpriseArpuMult: 25,
    partnershipCost: 20_000,
    partnershipOrganic: 1.2,
    maxPartnerships: 2,
    maxMarketers: 2,
    marketerCacMult: 0.92,
    debtAmount: 150_000,
    debtRate: 0.12,
    debtMonths: 24,
    debtWarrant: 0.01,
    debtMinMrr: 20_000,
    pitchNewMult: 0.9,
    pitchMonths: 2,
  },

  /** Team morale, 0 to 100. Low morale costs quality and makes people quit. */
  morale: {
    start: 70,
    rest: 60, // morale drifts back toward this
    drift: 0.15,
    unpaidFounders: -6, // per month while founder salaries are cut
    hire: 2,
    layoff: -12,
    raise: 12,
    failedRaise: -8,
    shipFeature: 3,
    lowThreshold: 40, // below: quality -1 extra per month
    quitThreshold: 25, // below: chance each month that someone quits
    quitChance: 0.3,
    highThreshold: 80, // above: quality +1 per month
  },

  events: {
    chancePerMonth: 0.45,
    maxFiresPerEvent: 2,
  },

  fundraise: {
    cooldownMonths: 3,
    failedSignal: 0.9,
    desperationRunway: 3,
    desperationFactor: 0.8,
    poolTarget: 0.1,
    /** VC interest: base chance plus a bonus for clearing the gate by more. */
    vcBaseChance: 0.3,
    vcClearBonus: 1.0,
    vcMinChance: 0.15,
    vcMaxChance: 0.9,
    stages: [
      { name: 'Seed', minMrr: 15_000, minG: 1.25, maxBurnMultiple: Infinity, minGm: 0, multiple: 20, floor: 3_000_000 },
      { name: 'Series A', minMrr: 60_000, minG: 1.33, maxBurnMultiple: 3, minGm: 0.65, multiple: 15, floor: 12_000_000 },
      { name: 'Series B', minMrr: 200_000, minG: 1.25, maxBurnMultiple: Infinity, minGm: 0, multiple: 10, floor: 40_000_000 },
    ],
    growthFactor: [
      [1.1, 0.5],
      [1.2, 0.75],
      [1.33, 1.0],
      [1.5, 1.3],
      [Infinity, 1.6],
    ] as ReadonlyArray<readonly [number, number]>,
    effFactor: [
      [1, 1.3],
      [2, 1.1],
      [3, 0.9],
      [Infinity, 0.7],
    ] as ReadonlyArray<readonly [number, number]>,
    effFactorFlat: 0.5,
    marginFactorMin: 0.7,
    marginFactorMax: 1.1,
  },

  capTable: {
    totalShares: 10_000_000,
    founders: 8_500_000,
    angels: 1_000_000,
    pool: 500_000,
  },

  scoring: {
    acquisitionMultiple: 4,
    zombieMultiple: 3,
    zombieArrGrowth: 2,
    endStage: 1, // Series A pricing, no floor, no desperation
    firedMultiple: 3,
    ipoArr: 3_000_000, // ARR at month 36 that rings the bell
    ipoMultiple: 1.5, // IPO value = Series A pricing x this
  },
  founders: {
    savings: 30_000,
    livingCost: 3_000, // a month, paid from savings while salaries are cut
    cofounderLeavesAfter: 6, // unpaid months before a co-founder walks
  },
  stagnation: {
    fromMonth: 12,
    every: 6,
    minGrowth: 1.15, // MRR must grow 15% every 6 months, or the team loses faith
    morale: -15,
    quality: -6,
  },
  pivot: {
    fromMonth: 6,
    cost: 25_000,
    keepCustomers: 0.6,
    organicAdd: 1.5,
    newMult: 1.25,
    churnMult: 0.9,
  },
  hireTraits: {
    // output weight, morale per month, months to ramp
    steady: { output: 1, morale: 0, ramp: 2, chance: 0.5 },
    tenx: { output: 2, morale: -1, ramp: 2, chance: 0.15 },
    closer: { output: 1.6, morale: -1, ramp: 1, chance: 0.12 },
    mentor: { output: 0.8, morale: 1, ramp: 2, chance: 0.13 },
    slow_burn: { output: 1.4, morale: 0, ramp: 4, chance: 0.1 },
  },
  board: {
    targetGrowth: 1.35, // the board wants MRR x 1.35 by the next meeting
    meetingEvery: 6,
    strikesToFire: 2,
    startConfidence: 60,
    hitTarget: 15,
    missTarget: -20,
    voteMin: 0.2,
    voteMax: 0.95,
    bigMoves: ['venture_debt', 'cut_price', 'layoff', 'enterprise'],
  },
  exits: {
    fromMonth: 24,
    every: 3,
    minMrr: 15_000,
    multipleMin: 3,
    multipleMax: 6,
    buyers: ['Oracle-ish Corp', 'Big Suite Inc', 'Megasoft', 'Atlas Holdings', 'Paragon Group', 'Northwind Systems'],
  },
  rival: {
    names: ['Copycat.io', 'Clonely', 'FastFollow', 'Mimeo', 'Me2 Labs', 'Echo HQ'],
    minMult: 0.7,
    maxMult: 1.3,
    deadMult: 1.15,
  },
} as const;

export type Params = typeof PARAMS;
