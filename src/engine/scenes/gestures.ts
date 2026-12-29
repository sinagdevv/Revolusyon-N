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
const GAP: Record<string, [number, number]> = { 'marites': [4, 9], 'mayor-bulsa': [8, 14], 'lola-volta': [10, 18], 'boy-bakal': [10, 18], 'suga-roll': [3, 7] };
/** seconds until a fighter's next gesture, independent per fighter */
export const gestureGap = (id = '') => { const [a, b] = GAP[id] ?? [6, 15]; return a + Math.random() * (b - a); };
export const pickGesture = (id: string) => { const l = GESTURES[id]; return l && l[Math.floor(Math.random() * l.length)]; };
