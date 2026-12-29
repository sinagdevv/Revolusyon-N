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
/** seconds until a fighter's next gesture: 6 to 15, independent per fighter */
export const gestureGap = () => 6 + Math.random() * 9;
export const pickGesture = (id: string) => { const l = GESTURES[id]; return l && l[Math.floor(Math.random() * l.length)]; };
