import * as THREE from 'three';
import type { Part } from './model';

const C = (c: string, k: number) => new THREE.Color(c).multiplyScalar(k);
/** effect colours, brighter than white so they bloom */
export const HOT = { gold: C('#ffb52e', 2.2), fire: C('#ff6a2a', 2), cyan: C('#5fe4ff', 1.9), blue: C('#2a7dff', 1.8), white: C('#ffffff', 2), pink: C('#ff7ac8', 1.7), violet: C('#a98aff', 1.9), red: C('#ff5038', 1.9), soap: C('#8fd4ff', 1.1), dust: C('#9aa3b8', .75) };
export type Tones = [THREE.Color, THREE.Color];
/** How a fighter performs: colours, which moves have a clip of their own and where in it the blow lands (0 to 1), and which part of the body goes dull while a move is locked. */
export interface Look { tones: Tones; clips: Record<string, [clip: string, hit: number]>; win: string; /** the victory picture: clip, the moment it stops at, and 1 to turn towards the words or -1 to turn away */ pose: [clip: string, at: number, side: 1 | -1]; intro: [clip: string, hold: number]; parts: Record<string, Part> }
export const LOOKS: Record<string, Look> = {
  'suga-roll': { tones: [HOT.gold, HOT.fire], win: 'Victory', pose: ['Victory', 1, 1], intro: ['Victory', .75], clips: { quick: ['Light', .5], late: ['Heavy', .5], reel: ['Special', .5], coins: ['Special', .5], trap: ['Special', .5] },
    parts: { reel: 'handR', boost: 'handR', coins: 'extra', trap: 'extra', parry: 'extra', dodge: 'legs', heavy: 'armR', late: 'armL' } },
  marites: { tones: [HOT.violet, HOT.pink], win: 'Victory', pose: ['TalkToTheFan', .6, -1], intro: ['TalkToTheFan', .6], clips: { quick: ['FanSlap', .5], mid: ['TowelWhip', .5], bonus: ['TowelWhip', .5], grab: ['EarPinch', .5], heavy: ['WashboardSlam', .52], late: ['WaitTheresMore', .5], rumor: ['SpreadRumor', .5], gust: ['FanGust', .5], trap: ['SoapSpill', .5], boost: ['Eavesdrop', .5], parry: ['TalkToTheFan', .5], dodge: ['WhoMe', .4], town: ['TalkOfTheTown', .5], laundry: ['LaundryDay', .4] },
    parts: { rumor: 'handL', gust: 'handL', parry: 'handL', heavy: 'handR', trap: 'extra', late: 'extra', boost: 'head', dodge: 'legs' } },
};
/** the second player's colours in a mirror match */
export const TWIN: Tones = [HOT.cyan, HOT.blue];
