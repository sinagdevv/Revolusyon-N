/** Words shared by the rules, the bot, the choreography and the screen. Nothing here draws. */
export type Cat = 'Defense' | 'Super' | 'Special' | 'Attack' | 'Movement' | 'Control';
export type Kind = 'block' | 'dodge' | 'burst' | 'hustle' | 'parry' | 'hold' | 'move' | 'side' | 'jump' | 'air' | 'mod' | 'strike' | 'grab' | 'proj' | 'cone' | 'super' | 'trap' | 'boost';
/** mid; low beats High Block; over (overhead) beats Low Block; grab beats every block */
export type Height = 'mid' | 'low' | 'over' | 'grab';
/** how an attack is performed, and how it moves both fighters when it lands */
export type Style = 'quick' | 'spin' | 'slam' | 'late' | 'grab' | 'rush' | 'jackpot' | 'town' | 'reel' | 'bubble' | 'coins' | 'gust' | 'coin' | 'soap'
  /** thrown: something flies straight. spray: a short wide burst. wave: something runs along the floor. drop: a super that falls from above */ | 'thrown' | 'spray' | 'wave' | 'drop' | 'wire' | 'wall';
/** What is thrown, sprayed, rolled or dropped. Only the picture uses it. */
export type Prop = 'pipe' | 'drink' | 'quake' | 'beams' | 'veg' | 'light' | 'wheel' | 'cat' | 'ghost' | 'bigcat' | 'foam' | 'chair' | 'notes' | 'cake' | 'choco' | 'cart' | 'boxes' | 'tape' | 'scissors' | 'cash' | 'stamp';
/** Something that lasts for turns. On yourself: overtime, mecha, twin, smoke, guard. On the opponent: slow (their next move is late), bound (no dash or jump), blind (no preview), law (locks last longer) */
export type Effect = 'overtime' | 'mecha' | 'twin' | 'smoke' | 'guard' | 'slow' | 'bound' | 'blind' | 'law';
/** what else happens when it lands */
export type Extra = 'symbol' | 'steal' | 'gossip' | 'lockSpecial' | 'bribe';
export interface Vec { x: number; y: number }
export interface Move {
  id: string; name: string; cat: Cat; kind: Kind; info: string;
  /** the fighter's own name for a skill everyone has */ own?: string;
  lock: number; dmg: number; /** frames before it lands; lower lands first */ fr: number; range: number; /** Super Meter levels it costs */ bars: number; /** health it costs */ cost?: number;
  /** v: straight or vertical, a sidestep avoids it. h: horizontal */ dir?: 'v' | 'h'; h?: Height; /** reaches an airborne opponent */ up?: boolean; style?: Style; heavy?: boolean; /** delayed: catches dodges */ late?: boolean;
  flip?: boolean; /** moves away by itself */ neg?: boolean; /** frames of advantage on [hit, block, whiff] */ adv?: [number, number, number]; /** least, most, usual distance */ dist?: [number, number, number]; aim?: 'up' | 'any' | 'shot'; extra?: Extra;
  prop?: Prop; /** passive steps gained when it lands or is used */ gain?: number; /** health restored */ heal?: number; /** what it leaves on the user or the opponent, and for how many turns after this one */ fx?: [id: Effect, turns: number]; /** flies over walls and bodyguards */ arc?: boolean; /** how far it pushes */ push?: number; /** also stuns */ stun?: boolean;
  /** Generated: typed this turn, appears next turn */ typed?: boolean; /** returns to where the last turn started */ warp?: boolean; /** repeats the opponent's last damaging move */ copy?: number;
  /** set while Hold carries on last turn's action */ held?: boolean; go?: number;
}
export interface Kit {
  id: string; name: string; color: string; win: string;
  /** what its three-step resource is called, and how it works */ stack: string; passive: 'scatter' | 'rumor' | 'temper' | 'charge' | 'token' | 'tipsy' | 'stock' | 'fund';
  /** Super Meter its boost skill gives */ boost: number; moves: Move[];
}
export interface Choice { id: string; flip?: boolean; aim?: Vec; dist?: number; /** directional influence: which way to drift when hit */ di?: Vec; /** Free, Instant and Whiff Cancel */ fc?: boolean; ic?: boolean; wc?: boolean; /** Stock Up: spend one so this Special doesn't lock */ spend?: boolean; /** Kickback: the locked skill to spend Funds on */ pay?: string }
export interface Body {
  who: string; x: number; y: number; hp: number; meter: number; burst: number; /** Air Options left */ air: number; /** Free Cancels left */ fc: number; stack: number; /** turns left per locked skill; allsp locks every Special */ locks: Record<string, number>; last: string | null;
  reel: number; /** sees the category of the opponent's next move */ know: number; hit: number; whiff: number; noMD: number; prev: { block?: string; dx?: number; y?: number } | null;
  /** turns left on each lasting effect */ fx?: Partial<Record<Effect, number>>; /** a Generated skill that appears next turn */ typing?: { id: string; copy?: string }; /** where the last turn started */ was?: number; /** the last attack or Special that did damage */ dealt?: string;
}
export type Sym = 'Cherry' | 'Bell' | '7';
export interface Trap { own: number; x: number; ttl: number; style?: Style; /** stands in the way instead of being stepped on */ wall?: boolean }
/** over: 0 still fighting, 1 or 2 that side won, 3 double KO. adv: frames the left side is ahead by */
export interface State { turn: number; seed: number; sym: Sym; traps: Trap[]; over: number; adv: number; f: [Body, Body] }
export type BeatKind = 'open' | 'trap' | 'set' | 'hustle' | 'boost' | 'burst' | 'whiffs' | 'clash' | 'armor' | 'neutral' | 'hit' | 'block' | 'parry' | 'dodge' | 'side' | 'jump' | 'short'
  /** type: a Generated skill is being written. gen: it appears. echo: the pixel copy repeats a hit. shield: a wall or bodyguard stops the attack */ | 'type' | 'gen' | 'echo' | 'shield';
/** one thing for the choreography to perform; a does it to b */
export interface Beat { k: BeatKind; a: number; b: number; m: Move; vs: Move; dmg: number; x: number; end: Vec[]; sym?: string; counter?: boolean; wall?: number; swap?: boolean; both?: boolean; /** which way the attacker faced, and how high it aimed */ sd?: number; ay?: number; /** gen: what became of it. shield: what stopped it */ by?: 'hit' | 'block' | 'dodge' | 'fail' | 'set' | 'wall' | 'guard' }
export interface Turn { S: State; mv: Move[]; ch: Required<Choice>[]; mods: { ic?: boolean; wc?: boolean; fc?: boolean }[]; moved: Vec[]; beats: Beat[]; end: Vec[]; start: Vec[]; text: string }
