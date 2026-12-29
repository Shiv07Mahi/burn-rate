import { beginTurn, cyrb128, newGame, resolve, sfc32, type Decision, type GameState, type MoveId } from '../src/engine';

/** Play a game with random legal decisions from a seeded generator. */
export function randomGame(seed: string, botSeed: string): { decisions: Decision[]; states: GameState[] } {
  const r = sfc32(...cyrb128(botSeed));
  let s = newGame(seed);
  const states = [s];
  const decisions: Decision[] = [];
  while (!s.over) {
    const t = beginTurn(s);
    const offers = [...t.offers];
    const moves: MoveId[] = [];
    const k = Math.floor(r() * 3);
    for (let i = 0; i < k && offers.length; i++) moves.push(offers.splice(Math.floor(r() * offers.length), 1)[0]);
    const d: Decision = { moves };
    if (t.event?.choices) d.event = r() < 0.5 ? 'A' : 'B';
    if (t.sheets) d.sheet = Math.floor(r() * (t.sheets.length + 1)) - 1;
    decisions.push(d);
    s = resolve(s, d, t);
    states.push(s);
  }
  return { decisions, states };
}

export function hashState(s: GameState): string {
  const [a, b, c, d] = cyrb128(JSON.stringify(s));
  return [a, b, c, d].map((x) => x.toString(16).padStart(8, '0')).join('');
}
