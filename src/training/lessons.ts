import type { Lesson, Round, Step, TurnInfo } from './types';

/** Tomas Tagay against a scripted dummy. Every lesson is data: what to highlight, what the opponent does, and what the turn has to show. */
export const TUTORIAL = { p1: 'tomas-tagay', p2: 'marites', arena: 'malacanan' } as const;

const gap = (t: TurnInfo) => Math.abs(t.S.f[1].x - t.S.f[0].x);
const saw = (t: TurnInfo, k: string, a?: number) => t.events.some(e => e.k === k && (a === undefined || e.a === a));
const cat = (c: string, text: string): Step => ({ text, until: { cat: c } });
const pick = (id: string, text: string): Step => ({ text, until: { skill: id } });
const lock = (text = 'Lock in your move.'): Step => ({ text, until: { lock: true } });
const cont = (text: string): Step => ({ text, until: { next: true } });
/** the skills a lesson turns on, plus Wait, which is always safe */
const only = (...ids: string[]) => ids;
const BASIC = only('quick', 'mid', 'guard', 'guardlo', 'step', 'dash', 'back', 'side', 'wait', 'hustle');
const MORE = [...BASIC, 'dodge', 'parry', 'drink', 'spray', 'chair', 'buddy', 'grab', 'heavy', 'late', 'jump'];

export const LESSONS: Lesson[] = [
  { id: 'secret', title: 'Hidden choices', goal: 'Both sides choose in secret.', setup: { hp: true, meter: true, locks: true, positions: true }, success: 'Now to the menu.', rounds: [
    { only: only('wait'), foe: null, steps: [cont('You and your opponent each pick a move in secret.'), cont('Then both moves play out at the same time. Guess what they will do.')] },
  ] },
  { id: 'wheel', title: 'The skill wheel', goal: 'Category, skill, lock in.', setup: {}, success: 'That is every turn: category, skill, lock in.', rounds: [
    { only: only('mid'), foe: 'wait', check: t => saw(t, 'hit', 0), retry: 'Try again.', steps: [cat('Attack', 'Choose Attack.'), pick('mid', 'Select Chair Swing.'), lock('Lock in your move.')] },
  ] },
  { id: 'attack', title: 'Attacks and blocks', goal: 'Land a hit, then stop one.', setup: { hp: true, positions: true }, success: 'Attacks beat the wrong block. Blocks stop the wrong attack.', rounds: [
    { only: only('mid'), foe: 'guard', check: t => saw(t, 'hit', 0), retry: 'Chair Swing is low. It beats High Block. Try it again.', steps: [cat('Attack', 'They guard high. Open Attack.'), pick('mid', 'Chair Swing hits low and beats High Block.'), lock()] },
    { only: only('guard'), foe: 'late', check: t => saw(t, 'block'), retry: 'Pick High Block to stop a mid attack.', steps: [cat('Defense', 'Now they attack. Open Defense.'), pick('guard', 'Select Chair Guard (High).'), lock()] },
  ] },
  { id: 'range', title: 'Distance', goal: 'Move out of range, then close in.', setup: { positions: true }, success: 'Reach matters. Watch the marker on the floor.', rounds: [
    { only: only('back'), foe: 'wait', check: t => gap(t) >= 5, retry: 'Hop back to get away.', steps: [cat('Movement', 'Open Movement.'), pick('back', 'Not Today hops out of range.'), lock()] },
    { only: only('mid', 'dash'), foe: 'wait', check: t => gap(t) < 4, retry: 'Chair Slide closes the gap.', steps: [cat('Attack', 'Open Attack.'), pick('mid', 'Select Chair Swing. The floor marker stops short of them.'), cont('Too far to hit. Press Esc and close in.'), cat('Movement', 'Open Movement.'), pick('dash', 'Select Chair Slide.'), lock()] },
  ] },
  { id: 'evade', title: 'Dodge and parry', goal: 'Avoid a hit two ways.', setup: { hp: true, locks: true, positions: true }, success: 'Dodge slips one attack. Parry turns it back.', rounds: [
    { only: only('dodge'), foe: 'mid', check: t => saw(t, 'dodge'), retry: 'Spot Dodge beats a quick attack.', steps: [cat('Defense', 'They will attack. Open Defense.'), pick('dodge', 'Drunken Sway slips behind one attack.'), lock()] },
    { only: only('parry'), foe: 'mid', check: t => saw(t, 'parry'), retry: 'Towel Snap whips a hit aside.', steps: [cat('Defense', 'Open Defense again.'), pick('parry', 'Towel Snap whips an attack aside.'), lock()] },
  ] },
  { id: 'locks', title: 'Skill locks', goal: 'Strong skills lock for turns.', setup: { hp: true, locks: true, positions: true }, success: 'A locked skill shows its turns left. Plan around it.', rounds: [
    { only: only('heavy'), foe: 'wait', check: t => saw(t, 'hit', 0) && (t.S.f[0].locks.heavy ?? 0) > 0, retry: 'Belly Flop is slow. Try again.', steps: [cat('Attack', 'Open Attack.'), pick('heavy', 'Belly Flop hits hard.'), lock('Lock in. It will lock for 2 turns.')] },
    { only: only('heavy', 'wait'), foe: 'wait', steps: [cat('Attack', 'Open Attack again.'), { text: 'Belly Flop shows its turns left. Try to pick it.', until: { denied: 'heavy' } }, cat('Movement', 'It is locked. Press Esc and open Movement.'), pick('wait', 'Select Wait.'), lock()] },
  ] },
  { id: 'passive', title: 'Passives', goal: 'Drinks make Tomas Tipsy.', setup: { hp: true, locks: true, positions: true }, success: 'Tipsy builds with every drink, up to 3. Watch it under his name.', rounds: [
    { only: only('drink'), foe: 'wait', check: t => t.S.f[0].stack >= 1, retry: 'Drink to raise Tipsy.', steps: [cat('Special', 'Every fighter has a passive. Open Special.'), pick('drink', 'Bottoms Up: +1 Tipsy and some health.'), lock()] },
  ] },
  { id: 'meter', title: 'Specials and Supers', goal: 'Fill the meter, then spend it.', setup: { hp: true, meter: true, locks: true, positions: true }, success: 'Meter bars pay for Supers. Fill them with Hustle and hits.', rounds: [
    { only: only('spray'), foe: 'wait', check: t => saw(t, 'hit', 0), retry: 'Beer Spray is short. Try again.', steps: [cat('Special', 'Specials are strong and lock for turns. Open Special.'), pick('spray', 'Select Beer Spray.'), lock()] },
    { only: only('hustle'), foe: 'wait', check: t => t.S.f[0].meter >= 100, retry: 'Hustle fills the Super Meter.', steps: [cat('Defense', 'Supers cost meter bars. Open Defense.'), pick('hustle', 'Hustle taunts and fills the Super Meter.'), lock()] },
    { setup: { positions: true }, only: only('bonus'), foe: 'wait', check: t => saw(t, 'hit', 0), retry: 'One for the Road needs one bar.', steps: [cat('Super', 'One bar is full. Open Super.'), pick('bonus', 'Select One for the Road.'), lock()] },
  ] },
  { id: 'fight', title: 'First fight', goal: 'Use everything. Win.', setup: { hp: true, meter: true, locks: true, positions: true }, success: 'Well fought.', rounds: [
    { only: BASIC, foe: 'wait', steps: [], text: 'A real fight. Use what you learned.' },
    { only: BASIC, foe: 'guard', steps: [], text: 'They are guarding. Find a way through.' },
    { only: BASIC, foe: 'quick', steps: [], text: 'They are attacking. Block, dodge or hit first.' },
    { only: MORE, foe: 'mid', steps: [], text: 'More skills are open now.' },
    { only: null, foe: null, steps: [], text: 'Now the bot decides. Anything goes.' },
    { only: null, foe: null, steps: [], text: 'Finish the fight.' },
  ] },
];

export const lessonCount = LESSONS.length;
export type { Round };
