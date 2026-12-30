// Hand-drawn pixel sprites. Each sprite is rows of palette characters;
// '.' is transparent. Drawn to canvas at integer scale with no smoothing.

export const PAL: Record<string, string> = {
  k: '#0b0d1a', // outline
  K: '#1a1e38',
  w: '#f4f1ff',
  l: '#a3a8d6',
  L: '#5d6394',
  n: '#3a3f6b', // desk
  N: '#262a4a',
  s: '#f2c19b', // skin
  S: '#b87a52',
  d: '#7a4a2e', // dark skin
  h: '#3b2a20', // hair
  H: '#e0ab48',
  R: '#b5442f', // red hair
  b: '#4f7cff', // blue
  B: '#2c4bbf',
  p: '#a78bfa', // purple
  P: '#6d4fd8',
  o: '#ff7a29', // orange
  O: '#c24e12',
  y: '#ffd23f', // yellow
  Y: '#d99a12',
  r: '#ff4d5e', // red
  t: '#d6334a',
  g: '#5cf28a', // money green
  G: '#23a457',
  m: '#7df9ff', // screen
  M: '#2bb6c4',
  e: '#46c46a', // plant
  E: '#2a7a44',
  c: '#8b5a3c', // pot / wood
  C: '#5e3a26',
};

export type Sprite = string[];

const person = (hair: string, top: string, topDark: string, skin = 's', extra?: (rows: string[]) => string[]): Sprite => {
  const rows = [
    '..HHHH..',
    '.HHHHHH.',
    '.HssssH.',
    '.sksksS.',
    '.ssssss.',
    '..sSSs..',
    '.TTTTTT.',
    'TTTTTTTT',
    'TTTTTTTT',
    'sTTDDTTs',
    '.DD..DD.',
    '.kk..kk.',
  ].map((r) => r.replace(/H/g, hair).replace(/T/g, top).replace(/D/g, topDark).replace(/s/g, skin).replace(/S/g, skin === 's' ? 'S' : 'C'));
  return extra ? extra(rows) : rows;
};

// Two frames each: the second bobs by one pixel.
const bob = (sp: Sprite): [Sprite, Sprite] => [sp, ['........', ...sp.slice(0, sp.length - 1)]];

export const FOUNDER = bob(person('h', 'p', 'P'));
export const FOUNDER_2 = bob(person('R', 'p', 'P', 'd'));
export const ENGINEER = bob(person('h', 'b', 'B'));
export const ENGINEER_2 = bob(person('H', 'b', 'B', 'd'));
export const REP = bob(
  person('h', 'w', 'l', 's', (r) => {
    const x = [...r];
    x[6] = '.wwttww.';
    x[7] = 'wwwttwww';
    x[8] = 'wwwttwww';
    return x;
  }),
);
export const MARKETER = bob(person('H', 'o', 'O'));

export const DESK: Sprite = [
  '....kkkkkkkk....',
  '....kmmmmmmk....',
  '....kmMmmmmk....',
  '....kmmmmMmk....',
  '....kkkkkkkk....',
  '.......kk.......',
  'nnnnnnnnnnnnnnnn',
  'NNNNNNNNNNNNNNNN',
  '.N............N.',
  '.N............N.',
];

export const SERVER: [Sprite, Sprite] = [
  ['kkkkkkkk', 'kLLLLLLk', 'kLgkLLrk', 'kLLLLLLk', 'kKKKKKKk', 'kLLLLLLk', 'kLgkLLgk', 'kLLLLLLk', 'kKKKKKKk', 'kLLLLLLk', 'kLrkLLgk', 'kLLLLLLk', 'kkkkkkkk', '.k....k.'],
  ['kkkkkkkk', 'kLLLLLLk', 'kLkkLLgk', 'kLLLLLLk', 'kKKKKKKk', 'kLLLLLLk', 'kLgkLLkk', 'kLLLLLLk', 'kKKKKKKk', 'kLLLLLLk', 'kLgkLLrk', 'kLLLLLLk', 'kkkkkkkk', '.k....k.'],
];

export const PLANT: Sprite = ['..e.e...', '.eEeeE..', 'eeEeEee.', '.eEEee..', '..eEe...', '.cccccc.', '.cCCCCc.', '..cccc..'];

export const COIN: Sprite = ['.kkkk.', 'kyyyyk', 'kyYyyk', 'kyYyyk', 'kyyyyk', '.kkkk.'];

export const BILL: Sprite = ['kkkkkkkkkk', 'kgggGGgggk', 'kgGgggggGk', 'kgggGGgggk', 'kkkkkkkkkk'];

export const FLAME: [Sprite, Sprite, Sprite] = [
  ['...y....', '..yy..y.', '..yoy.y.', '.yoooyy.', '.yorooy.', 'yoorroyy', 'yorrrroy', 'oorrrroo', '.oorroo.', '..oooo..'],
  ['....y...', '.y.yy...', '.y.yoy..', '.yyoooy.', '.yoorooy', 'yyorrooy', 'yorrrroy', 'oorrrroo', '.oorroo.', '..oooo..'],
  ['..y.....', '..yy.y..', '.yyoyy..', '.yoooyy.', 'yyoroooy', 'yoorrooy', 'yorrrroy', 'oorrrroo', '.oorroo.', '..oooo..'],
];

export const BARREL: Sprite = ['kkkkkkkkkk', 'kLLLLLLLLk', 'kKKKKKKKKk', 'kLLLLLLLLk', 'kLLLLLLLLk', 'kKKKKKKKKk', 'kLLLLLLLLk', 'kkkkkkkkkk'];

export const HEART: Sprite = ['.r.r.', 'rrrrr', 'rrrrr', '.rrr.', '..r..'];
export const SWEAT: Sprite = ['..m..', '.mm..', '.mmm.', 'mmmm.', '.mm..'];
export const ZZZ: Sprite = ['lll..', '..l..', '.l...', 'lll..', '.....'];

export const TOMBSTONE: Sprite = [
  '...kkkkkk...',
  '..kLLLLLLk..',
  '.kLLLLLLLLk.',
  '.kLLkLLkLLk.',
  '.kLLLkkLLLk.',
  '.kLLkLLkLLk.',
  '.kLLLLLLLLk.',
  '.kLLLLLLLLk.',
  '.kLLLLLLLLk.',
  'eekkkkkkkkee',
  'EeeEeEEeeEeE',
];

export const TROPHY: Sprite = [
  '.kkkkkkkkkk.',
  'kykyyyyyyky.',
  'kyykyyyykyyk',
  '.kyyyyyyyyk.',
  '..kyyyyyyk..',
  '...kyyyyk...',
  '....kyyk....',
  '....kYYk....',
  '...kyyyyk...',
  '..kkkkkkkk..',
  '..kYYYYYYk..',
  '..kkkkkkkk..',
];

export const HANDSHAKE: Sprite = [
  '............',
  'ww........pp',
  'wwss....SSpp',
  'wwssss.SSSpp',
  'ww.sssSSS.pp',
  'ww..sSSSS.pp',
  'ww...sSS..pp',
  '............',
];

export const ZOMBIE: Sprite = person('E', 'L', 'K', 'e').map((r, i) => (i === 3 ? '.ekeke e'.replace(' ', 'e') : r));

// Small 9x9 icons for move cards.
export const ICONS: Record<string, Sprite> = {
  hire: ['...kkk...', '..kssk...', '..kssk...', '...kk..g.', '..kbbk.g.', '.kbbbbkggg', '.kbbbbk.g.', '.kbbbbk.g.', '..k..k...'].map((r) => r.slice(0, 9)),
  ads: ['......kk.', '....kkok.', '..kkoook.', 'kkooooook', 'kwoooooook'.slice(0, 9), 'kkooooook', '..kkoook.', '....kkok.', '......kk.'],
  up: ['....k....', '...kgk...', '..kgggk..', '.kgggggk.', 'kkkgggkkk', '...kgk...', '...kgk...', '...kgk...', '...kkk...'],
  down: ['...kkk...', '...krk...', '...krk...', '...krk...', 'kkkrrrkkk', '.krrrrrk.', '..krrrk..', '...krk...', '....k....'],
  calendar: ['kkkkkkkkk', 'krrrrrrrk', 'kkkkkkkkk', 'kwkwkwkwk', 'kkkkkkkkk', 'kwkwkgkwk', 'kkkkkkkkk', 'kwkwkwkwk', 'kkkkkkkkk'],
  rocket: ['....k....', '...kwk...', '...kwk...', '..kwmwk..', '..kwwwk..', '..kwwwk..', '.kkwwwkk.', '.k.kok.k.', '...yoy...'],
  heart: ['.kk...kk.', 'krrk.krrk', 'krrrkrrrk', 'krrrrrrrk', '.krrrrrk.', '..krrrk..', '...krk...', '....k....', '.........'],
  building: ['..kkkkk..', '..kmkmk..', '..kkkkk..', '..kmkmk..', 'kkkkkkkkk', 'kmkmkmkmk', 'kkkkkkkkk', 'kmkmkmkmk', 'kkkkkkkkk'],
  link: ['.........', '.kkk.....', 'kbbbk....', 'kb.kbk...', 'kbk.kbk..', '.kbk.kbk.', '...kbk.bk', '....kbbbk', '.....kkk.'],
  scissors: ['kk.....kk', 'kwk...kwk', '.kwk.kwk.', '..kwkwk..', '...kwk...', '..kk.kk..', '.krk.krk.', 'krrk.krrk', '.kk...kk.'],
  door: ['.kkkkkkk.', '.knnnnnk.', '.knnnnnk.', '.knnnnnk.', '.knnnyyk.', '.knnnnnk.', '.knnnnnk.', '.knnnnnk.', 'kkkkkkkkk'],
  bank: ['....k....', '..kkykk..', 'kkkkkkkkk', '.k.k.k.k.', '.k.k.k.k.', '.k.k.k.k.', '.k.k.k.k.', 'kkkkkkkkk', 'kkkkkkkkk'],
  briefcase: ['...kkk...', '..k...k..', 'kkkkkkkkk', 'kcccccccck'.slice(0, 9), 'kcccyccck', 'kkkkkkkkk', 'kcccccccck'.slice(0, 9), 'kcccccccck'.slice(0, 9), 'kkkkkkkkk'],
  coin: ['..kkkkk..', '.kyyyyyk.', 'kyyYYYyyk', 'kyyYyyyyk', 'kyyYYYyyk', 'kyyyyYyyk', 'kyyYYYyyk', '.kyyyyyk.', '..kkkkk..'],
};

export const MOVE_ICON: Record<string, keyof typeof ICONS> = {
  hire_engineer: 'hire',
  hire_rep: 'hire',
  hire_marketer: 'hire',
  boost_ads: 'ads',
  cut_ads: 'down',
  raise_price: 'up',
  cut_price: 'down',
  annual_plans: 'calendar',
  ship_feature: 'rocket',
  cs_push: 'heart',
  enterprise: 'building',
  partnership: 'link',
  cut_salaries: 'scissors',
  layoff: 'door',
  venture_debt: 'bank',
  pitch: 'briefcase',
  pivot: 'rocket',
  restore_salaries: 'coin',
};
