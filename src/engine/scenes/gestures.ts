/** Short personality clips each character-select fighter plays now and then while idling (names checked against public/models/fighters/<id>.glb).
 *  Seated seats (suga-roll, boy-bakal, mayor-bulsa) only get upper-body ones; Rest pins their hips and legs anyway. Never 'Hold'. */
export const GESTURES: Record<string, string[]> = {
  'marites': ['FanGust', 'Eavesdrop', 'NotMyBusiness', 'WhoMe', 'TalkOfTheTown'],
  'hoardencia': ['CheckLabel', 'MembersOnly', 'ThatsMine'],
  'suga-roll': ['LuckySlip', 'CoinScatter', 'LeverPull'],
  'promptita': ['PhoneFlash', 'Generate', 'Loading'],
  'boy-bakal': ['Overtime', 'SmokeBreak'],
  'lola-volta': ['HornBlast', 'MechaIdle', 'BumperTap'],
  'mayor-bulsa': ['Approved', 'Bribe', 'RubberStamp', 'UnderReview'],
  'tomas-tagay': ['BottomsUp', 'DrunkenSway', 'FakeNap', 'ComeHere'],
};
/** seconds [min, max] between a fighter's gestures: Marites quick, Mayor measured, Lola and Boy slow, Suga restless */
const GAP: Record<string, [number, number]> = { 'marites': [4, 9], 'mayor-bulsa': [8, 14], 'lola-volta': [10, 18], 'boy-bakal': [10, 18], 'suga-roll': [3, 7], 'promptita': [5, 10], 'hoardencia': [6, 11], 'tomas-tagay': [5, 11] };
/** idle clip speed per fighter, so eight neighbours never breathe in step */
export const IDLE_RATE: Record<string, number> = { 'marites': 1.06, 'hoardencia': 1, 'suga-roll': 1.12, 'promptita': 1.08, 'boy-bakal': .9, 'lola-volta': .92, 'mayor-bulsa': .84, 'tomas-tagay': .8 };
/** seconds until a fighter's next gesture, independent per fighter */
export const gestureGap = (id = '') => { const [a, b] = GAP[id] ?? [6, 15]; return a + Math.random() * (b - a); };
export const pickGesture = (id: string) => { const l = GESTURES[id]; return l && l[Math.floor(Math.random() * l.length)]; };

import { LOOKS } from '@/battle/show/looks';
const SIDE: Record<string, string> = { 'suga-roll': 'WalkForward', marites: 'SideStepLeft', 'boy-bakal': 'SideStepLeft', 'lola-volta': 'LaneChangeLeft', promptita: 'SwipeLeft', 'tomas-tagay': 'StumbleLeft', hoardencia: 'CutLeft', 'mayor-bulsa': 'SidestepLeft' };
/** per-fighter exceptions where the look has no clip of its own */
const OWN: Record<string, Record<string, string>> = { 'suga-roll': { jackpot: 'Jackpot777', allin: 'DoubleOrNothing', dodge: 'LuckySlip', parry: 'CashOut', bonus: 'Light', boost: 'PowerBankBoost', mid: 'Light', grab: 'BorrowMoney', heavy: 'Heavy' } };
const CAT: Record<string, string> = { guard: 'Block', guardlo: 'BlockCrouch', burst: 'Block', hustle: 'WalkForward', step: 'WalkForward', dash: 'WalkForward', back: 'WalkBack', jump: 'Jump', air: 'Air', wait: 'Idle', hold: 'Idle', ic: 'Idle' };
/** the clip that shows a skill off: its own look clip, else Lola's mecha clip, else a category stand-in; supers get 3 s, the rest 2.6 s */
export const demoClip = (who: string, moveId: string): string | undefined => { const L = LOOKS[who]; return OWN[who]?.[moveId] ?? L?.clips[moveId]?.[0] ?? L?.mecha?.clips[moveId]?.[0] ?? (moveId === 'side' ? SIDE[who] : CAT[moveId]); };
