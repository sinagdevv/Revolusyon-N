import { beforeEach, describe, expect, it } from 'vitest';
import { CAST } from '@/battle/rules/cast';
import { toBits } from '@/input/mapper';
import { DEADZONE, padActions } from '@/input/pad';
import { ACTIONS, DEFAULT_BINDINGS, gamepadLabelFor, labelFor, useBindings, type Action } from '@/state/bindings';
import { Keys } from '@/suntukan/keys';
import { cmdOf, leadOf, moveList } from '@/suntukan/moves';
import { keysOf } from '@/suntukan/pilot';
import { KEY, fresh, step, type Ev } from '@/suntukan/sim';

const S = (...a: Action[]) => new Set<Action>(a);
const near = (a = 'suga-roll', b = 'marites') => { const s = fresh(a, b); s.f[0].x = -.6; s.f[1].x = .6; return s; };

describe('bindings', () => {
  beforeEach(() => useBindings.getState().reset());
  it('has no key bound twice across both players, and both Players have every action', () => {
    const seen = new Map<string, string>();
    for (const p of [0, 1] as const) for (const a of ACTIONS) { expect(DEFAULT_BINDINGS[p][a].length).toBeGreaterThan(0); if (a === 'pause') continue; for (const c of DEFAULT_BINDINGS[p][a]) { expect(seen.get(c), `${c} is used twice`).toBeUndefined(); seen.set(c, `${p}${a}`); } }
  });
  it('reports conflicts and a rebind takes the key off whatever had it', () => {
    const st = useBindings.getState();
    expect(st.conflicts('KeyJ')).toEqual([{ player: 0, action: 'light' }]);
    st.rebind(0, 'heavy', 'KeyJ');
    expect(useBindings.getState().conflicts('KeyJ')).toEqual([{ player: 0, action: 'heavy' }]);
    expect(useBindings.getState().bindings[0].light).toEqual([]);
    st.reset(0); expect(useBindings.getState().bindings[0].light).toEqual(['KeyJ']);
  });
  it('rebinding an action drops its old primary key but keeps spares', () => {
    const st = useBindings.getState(); st.rebind(0, 'light', 'KeyH'); expect(useBindings.getState().bindings[0].light).toEqual(['KeyH']);
    st.rebind(1, 'light', 'KeyG'); expect(useBindings.getState().bindings[1].light).toEqual(['KeyG', 'Semicolon']); st.reset();
  });
  it('labels keys and pad buttons', () => { expect(labelFor('KeyA')).toBe('A'); expect(labelFor('ArrowLeft')).toBe('←'); expect(labelFor('Numpad1')).toBe('Num 1'); expect(labelFor('Semicolon')).toBe(';'); expect(gamepadLabelFor('light')).toBe('X'); });
});

describe('mapping', () => {
  it('turns Block away from the opponent and flips when the sides switch', () => {
    expect(toBits(S('block'), S(), 1)).toBe(KEY.left); expect(toBits(S('block'), S(), -1)).toBe(KEY.right);
    expect(toBits(S('left'), S(), -1)).toBe(KEY.left);   // plain directions stay on the screen's left and right
  });
  it('a held Block really guards, from either side, and after the fighters cross', () => {
    // the blocker's own face is read every frame, as the stage does, so it works wherever the two stand
    const hit = (swap: boolean) => { const s = near(); if (swap) { s.f[0].x = .6; s.f[1].x = -.6; s.f[0].face = -1; s.f[1].face = 1; } const ev: Ev[] = []; for (let t = 0; t < 40; t++) step(s, [t < 1 ? KEY.light : 0, toBits(S('block'), S(), s.f[1].face)], ev); return ev; };
    for (const swap of [false, true]) { const ev = hit(swap); expect(ev.some(e => e.k === 'block'), `swap ${swap}`).toBe(true); expect(ev.some(e => e.k === 'hit')).toBe(false); }
  });
  it('Grab is Light+Heavy on the frame it goes down only', () => {
    expect(toBits(S(), S('grab'), 1)).toBe(KEY.light | KEY.heavy); expect(toBits(S('grab'), S(), 1)).toBe(0);
    const s = near(), ev: Ev[] = []; for (let t = 0; t < 70; t++) step(s, [t < 1 ? toBits(S(), S('grab'), 1) : 0, 0], ev); expect(ev.some(e => e.k === 'hit' && e.i === 0 && e.mv === 'grab')).toBe(true);
  });
  it('reads a pad with a deadzone, the stick and the d-pad', () => {
    const pad = (b: number[], axes: number[]) => ({ buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: b.includes(i) })), axes });
    expect([...padActions(pad([], [DEADZONE * .9, 0]))]).toEqual([]); expect([...padActions(pad([], [-1, 0]))]).toEqual(['left']); expect([...padActions(pad([15, 2], [0, 0]))].sort()).toEqual(['light', 'right']);
    expect([...padActions(null)]).toEqual([]);
  });
});

describe('buffering', () => {
  it('a Light pressed while the last one is still recovering comes out as the next blow of the string', () => {
    const s = near(), seen: string[] = [], ev: Ev[] = [];
    for (let t = 0; t < 60; t++) { step(s, [t === 0 || t === 14 ? KEY.light : 0, 0], ev); const m = s.f[0].mv; if (m && s.f[0].st === 'atk' && seen[seen.length - 1] !== m) seen.push(m); }
    expect(seen.slice(0, 2)).toEqual(['quick', 'quick2']);
  });
});

describe('losing focus', () => {
  const fake = () => { const l: Record<string, ((e: unknown) => void)[]> = {}, add = (t: string, f: (e: never) => void) => { (l[t] ||= []).push(f as never); }, rm = (t: string, f: unknown) => { l[t] = (l[t] ?? []).filter(x => x !== f); }, fire = (t: string, e: object = {}) => (l[t] ?? []).forEach(f => f(e)); const doc = { hidden: false, addEventListener: add, removeEventListener: rm }; Object.assign(globalThis, { addEventListener: add, removeEventListener: rm, document: doc }); return { fire, doc }; };
  const key = (code: string, o: object = {}) => ({ code, preventDefault() {}, ...o });
  it('lets every key go on blur and on hiding the tab, and ignores auto-repeat', () => {
    const { fire, doc } = fake(), k = new Keys(false); k.on = true;
    fire('keydown', key('KeyD')); fire('keydown', key('ArrowLeft')); expect(k.read()).toEqual([KEY.right, KEY.left]);
    expect(k.read()).toEqual([KEY.right, KEY.left]);   // held
    fire('blur'); expect(k.read()).toEqual([0, 0]);
    fire('keydown', key('KeyD')); doc.hidden = true; fire('visibilitychange'); expect(k.read()).toEqual([0, 0]);
    fire('keydown', key('KeyJ')); fire('keyup', key('KeyJ')); expect(k.read()[0]).toBe(KEY.light);   // a tap inside one frame still counts
    expect(k.read()[0]).toBe(0);
    fire('keydown', key('KeyJ', { repeat: true })); expect(k.read()[0]).toBe(0);
    k.clear(); k.on = false; fire('keydown', key('KeyD')); expect(k.read()).toEqual([0, 0]);   // paused: nothing goes in
    k.dispose();
  });
  it('keeps the two players apart, and a lone player may use both halves', () => {
    const { fire } = fake(), two = new Keys(false); two.on = true; fire('keydown', key('KeyJ')); fire('keydown', key('Semicolon')); expect(two.read()).toEqual([KEY.light, KEY.light]); two.dispose();
    const one = new Keys(true); one.on = true; fire('keydown', key('KeyD')); fire('keydown', key('Numpad2')); expect(one.read()[0]).toBe(KEY.right | KEY.heavy); one.dispose();
  });
});

describe('active frames line up with the contact frame the puppet retimes to', () => {
  const ids = CAST.map(c => c.id);
  it.each(ids)('%s: every ground strike (grabs play a cutscene with its own timing) hits on the frame the animation is told to land on', who => {
    for (const { cmd, mv } of moveList(who)) {
      if (mv.act !== 'strike' || cmd.startsWith('j') || mv.lvl > 4) continue;
      const s = fresh(who, 'marites'); s.f[0].x = -(mv.reach * .5); s.f[1].x = mv.reach * .5; let start = -1, hit = -1; const ev: Ev[] = [];
      for (let t = 0; t < 90 && hit < 0; t++) { const n = ev.length; step(s, [t < 1 ? keysOf(cmd, 1) : 0, 0], ev); if (start < 0 && s.f[0].st === 'atk') start = t; if (ev.slice(n).some(e => e.k === 'hit' && e.i === 0)) hit = t; }
      if (hit < 0) continue;   // a miss in this spot (armoured, parried or out of reach) says nothing about timing
      // the fire frame is f.t === up + 1, and the clip's lead is (up + 1) / 60: both count up + 1 frames from the first frame of the attack
      expect(Math.abs(hit - start - Math.round(leadOf(mv) * 60)), `${who} ${cmd}`).toBeLessThanOrEqual(1);
    }
  });
});
