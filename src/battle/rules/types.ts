/** Words shared by the rules, the bot, the choreography and the screen. Nothing here draws. */
export type Cat = 'Defense' | 'Super' | 'Special' | 'Attack' | 'Movement' | 'Control';
export type Kind = 'block' | 'dodge' | 'burst' | 'hustle' | 'parry' | 'hold' | 'move' | 'side' | 'jump' | 'air' | 'mod' | 'strike' | 'grab' | 'proj' | 'cone' | 'super' | 'trap' | 'boost';
/** mid; low beats High Block; over (overhead) beats Low Block; grab beats every block */
export type Height = 'mid' | 'low' | 'over' | 'grab';
/** how an attack is performed, and how it moves both fighters when it lands */
export type Style = 'quick' | 'spin' | 'slam' | 'late' | 'grab' | 'rush' | 'jackpot' | 'town' | 'reel' | 'bubble' | 'coins' | 'gust' | 'coin' | 'soap';
/** what else happens when it lands */
export type Extra = 'symbol' | 'steal' | 'gossip' | 'lockSpecial';
export interface Vec { x: number; y: number }
export interface Move {
  id: string; name: string; cat: Cat; kind: Kind; info: string;
  /** the fighter's own name for a skill everyone has */ own?: string;
  lock: number; dmg: number; /** frames before it lands; lower lands first */ fr: number; range: number; /** Super Meter levels it costs */ bars: number; /** health it costs */ cost?: number;
  /** v: straight or vertical, a sidestep avoids it. h: horizontal */ dir?: 'v' | 'h'; h?: Height; /** reaches an airborne opponent */ up?: boolean; style?: Style; heavy?: boolean; /** delayed: catches dodges */ late?: boolean;
  flip?: boolean; /** moves away by itself */ neg?: boolean; /** frames of advantage on [hit, block, whiff] */ adv?: [number, number, number]; /** least, most, usual distance */ dist?: [number, number, number]; aim?: 'up' | 'any' | 'shot'; extra?: Extra;
  /** set while Hold carries on last turn's action */ held?: boolean; go?: number;
}
export interface Kit {
  id: string; name: string; color: string; win: string;
  /** what its three-step resource is called, and how it works */ stack: string; passive: 'scatter' | 'rumor';
  /** Super Meter its boost skill gives */ boost: number; moves: Move[];
}
export interface Choice { id: string; flip?: boolean; aim?: Vec; dist?: number; /** directional influence: which way to drift when hit */ di?: Vec; /** Free, Instant and Whiff Cancel */ fc?: boolean; ic?: boolean; wc?: boolean }
export interface Body {
  who: string; x: number; y: number; hp: number; meter: number; burst: number; /** Air Options left */ air: number; /** Free Cancels left */ fc: number; stack: number; /** turns left per locked skill; allsp locks every Special */ locks: Record<string, number>; last: string | null;
  reel: number; /** sees the category of the opponent's next move */ know: number; hit: number; whiff: number; noMD: number; prev: { block?: string; dx?: number; y?: number } | null;
}
export type Sym = 'Cherry' | 'Bell' | '7';
export interface Trap { own: number; x: number; ttl: number; style?: Style }
/** over: 0 still fighting, 1 or 2 that side won, 3 double KO. adv: frames the left side is ahead by */
export interface State { turn: number; seed: number; sym: Sym; traps: Trap[]; over: number; adv: number; f: [Body, Body] }
export type BeatKind = 'open' | 'trap' | 'set' | 'hustle' | 'boost' | 'burst' | 'whiffs' | 'clash' | 'armor' | 'neutral' | 'hit' | 'block' | 'parry' | 'dodge' | 'side' | 'jump' | 'short';
/** one thing for the choreography to perform; a does it to b */
export interface Beat { k: BeatKind; a: number; b: number; m: Move; vs: Move; dmg: number; x: number; end: Vec[]; sym?: string; counter?: boolean; wall?: number; swap?: boolean; both?: boolean; /** which way the attacker faced, and how high it aimed */ sd?: number; ay?: number }
export interface Turn { S: State; mv: Move[]; ch: Required<Choice>[]; mods: { ic?: boolean; wc?: boolean; fc?: boolean }[]; moved: Vec[]; beats: Beat[]; end: Vec[]; start: Vec[]; text: string }
