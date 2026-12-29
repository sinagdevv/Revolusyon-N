import type { WheelCat } from './model';

/** The five category marks: bold, inked, one cream highlight stroke, readable at 28 px. They follow the wheel's accent colour through `currentColor`. */
const INK = '#0b0e10', PAPER = '#f3ead9';
const MARKS: Record<WheelCat, React.ReactNode> = {
  // a punch landing: impact star with a fist in it
  Attack: <><path d="M32 4l5 11 11-6-4 12 12 2-9 8 9 8-12 2 4 12-11-6-5 11-5-11-11 6 4-12-12-2 9-8-9-8 12-2-4-12 11 6z" fill="currentColor" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" /><path d="M21 34c0-6 3-10 9-10h8c4 0 6 3 6 6v7c0 5-3 8-8 8h-9c-4 0-6-4-6-11z" fill={PAPER} stroke={INK} strokeWidth="2.4" /><path d="M27 27v9M32 26v10M37 27v9" stroke={INK} strokeWidth="2" /><path d="M24 31l5-4" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".8" /></>,
  // a heater shield
  Defense: <><path d="M32 5l21 7v16c0 14-8 24-21 31C19 52 11 42 11 28V12z" fill="currentColor" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" /><path d="M32 12l14 5v11c0 9-5 16-14 21z" fill={PAPER} opacity=".22" /><path d="M32 5v54" stroke={INK} strokeWidth="2" opacity=".5" /><path d="M17 17l9-3" stroke={PAPER} strokeWidth="3" strokeLinecap="round" /></>,
  // a quick step: two forward chevrons with speed lines
  Movement: <><path d="M8 18h14M4 32h18M10 46h12" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /><path d="M26 10l20 22-20 22h12l20-22-20-22z" fill="currentColor" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" /><path d="M31 13l16 19" stroke={PAPER} strokeWidth="2.4" strokeLinecap="round" opacity=".85" /></>,
  // a four-point spark in an orbit
  Special: <><ellipse cx="32" cy="32" rx="26" ry="10" transform="rotate(-28 32 32)" fill="none" stroke="currentColor" strokeWidth="3" opacity=".7" /><path d="M32 4c2 14 6 24 12 28-6 4-10 14-12 28-2-14-6-24-12-28 6-4 10-14 12-28z" fill="currentColor" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" /><path d="M32 12c1 8 3 13 6 17" stroke={PAPER} strokeWidth="2.6" strokeLinecap="round" opacity=".9" /><circle cx="50" cy="14" r="3" fill={PAPER} stroke={INK} strokeWidth="1.6" /></>,
  // a bolt of power in a seal
  Super: <><circle cx="32" cy="32" r="26" fill="currentColor" stroke={INK} strokeWidth="2.6" /><circle cx="32" cy="32" r="20" fill="none" stroke={INK} strokeWidth="1.6" opacity=".45" /><path d="M36 8L18 36h11l-4 20 21-30H34z" fill={PAPER} stroke={INK} strokeWidth="2.4" strokeLinejoin="round" /><path d="M31 14l-8 15" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".8" /></>,
};
export function CatIcon({ cat, size = 32 }: { cat: WheelCat; size?: number }) {
  return <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" focusable="false">{MARKS[cat]}</svg>;
}
