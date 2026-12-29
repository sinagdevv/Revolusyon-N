'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from 'zustand';
import type { Battle } from '@/battle/battle';
import { advOf, canIC, canWC, isAttack, kit, why } from '@/battle/rules/rules';
import type { Move, State } from '@/battle/rules/types';
import { audio } from '@/audio';
import { useSettings } from '@/state/settings';
import { CatIcon } from './catIcons';
import { angleOf, around, byNumber, CATS, catMeta, centers, Guard, hover, Repeat, slice, stick, toward, type WheelCat } from './model';
import { SkillGlyph, type GlyphState } from './SkillGlyph';
import { Tune } from './Tune';
import './radial.css';

const RING = { inner: 94, outer: 192 }, VIEW = 400, MID = (RING.inner + RING.outer) / 2;
/** the category the player looked at last: the highlight starts there next turn (never a committed move) */
let lastCat: WheelCat | null = null;
const rangeWord = (m: Move) => m.range >= 9 ? 'Full arena' : m.range >= 4.4 ? 'Long range' : m.range >= 3.4 ? 'Medium range' : 'Short range';
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
export interface Item { key: string; label: string; tag: string; angle: number; move?: Move; cat?: WheelCat; reason: string; turns: number; count?: number }
const HEIGHT: Record<string, string> = { low: 'Low', over: 'Overhead', grab: 'Grab' };

/** the skills of one category, in the kit's own order, so positions never change during a match */
export function skillsOf(S: State, who: number, cat: WheelCat): Move[] {
  return kit(S.f[who].who).moves.filter(m => m.kind !== 'mod' && (m.cat === cat || cat === 'Movement' && m.cat === 'Control'));
}
/** what a skill is, in a few short facts */
export function facts(m: Move): { top: string[]; low: string[] } {
  const top: string[] = [], low: string[] = [];
  if (m.dmg) top.push(`${m.dmg} damage`); if (isAttack(m) && m.range) top.push(rangeWord(m));
  if (m.lock) low.push(`Cooldown: ${plural(m.lock, 'turn')}`); else if (m.cat !== 'Movement' && m.cat !== 'Control' && m.kind !== 'mod') low.push('Cooldown: none');
  if (m.bars) low.push(plural(m.bars, 'bar')); if (m.cost) low.push(`${m.cost} HP`); if (isAttack(m) && m.h && HEIGHT[m.h]) low.push(HEIGHT[m.h]); if (m.heavy) low.push('Heavy');
  return { top, low };
}

export function Radial({ b, open, idle, onLeave }: { b: Battle; open: boolean; idle?: boolean; onLeave: () => void }) {
  const { seat, draft, rumor, caption, S } = useStore(b.view), st = useSettings(), foe = 1 - seat, coach = useStore(b.coach), hint = coach.hint;
  const isHint = (it: Item) => !!hint && (it.cat ? hint.cat === it.cat : !!it.move && hint.skill === it.move.id), isDim = (it: Item) => !!it.move && !!coach.only && !coach.only.includes(it.move.id);
  const [level, setLevel] = useState<0 | 1>(0), [cat, setCat] = useState<WheelCat>(lastCat ?? 'Attack'), [focus, setFocus] = useState<number | null>(lastCat ? CATS.findIndex(c => c.cat === lastCat) : null);
  const [guess, setGuess] = useState(false), [more, setMore] = useState(false), [quit, setQuit] = useState(false), [shake, setShake] = useState('');
  const who = guess ? foe : seat, eyes = b.eyes(), d = draft[who], selected = d.id, wrap = useRef<HTMLDivElement>(null), rect = useRef<DOMRect | null>(null), guard = useRef(new Guard()), rep = useRef(new Repeat(110));

  // the items of the wheel that is showing
  const items: Item[] = useMemo(() => {
    if (level === 0) return CATS.map(c => ({ key: c.cat, label: c.label, tag: c.key, angle: c.angle, cat: c.cat, reason: '', turns: 0, count: skillsOf(eyes, who, c.cat).filter(m => !why(eyes, who, m.id, draft[who])).length }));
    const list = skillsOf(eyes, who, cat), at = centers(list.length);
    return list.map((m, i) => { const r = why(eyes, who, m.id, draft[who]), f = eyes.f[who], t = f.locks[m.id] || (m.cat === 'Special' && f.locks.allsp) || 0; return { key: m.id, label: m.own ?? m.name, tag: m.id === 'guard' ? 'High' : m.id === 'guardlo' ? 'Low' : '', angle: at[i], move: m, reason: r, turns: t }; });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, cat, who, eyes, draft]);
  const at = items.map(i => i.angle), n = items.length, cur = focus !== null && focus < n ? items[focus] : null;
  const prepared = selected ? skillsOf(eyes, who, 'Attack').concat(skillsOf(eyes, who, 'Defense'), skillsOf(eyes, who, 'Special'), skillsOf(eyes, who, 'Super'), skillsOf(eyes, who, 'Movement')).find(m => m.id === selected) ?? null : null;
  const ready = !!prepared && !why(eyes, who, prepared.id, d) && !guess;

  // everything the input handlers need, kept current without re-registering listeners
  const live = useRef({ level, cat, focus, items, who, selected, ready, open, guess, seat, n });
  live.current = { level, cat, focus, items, who, selected, ready, open, guess, seat, n };

  const note = useCallback((id: string) => { if (id !== 'ui.radial_open') audio.play(id, { gain: /move|skill/.test(id) ? .35 : .6 }); }, []);   // the wheel opens by itself every turn: that needs no sound
  const openCat = useCallback((c: WheelCat) => { lastCat = c; setCat(c); setLevel(1); const list = skillsOf(b.eyes(), live.current.who, c), sel = list.findIndex(m => m.id === live.current.selected); setFocus(sel >= 0 ? sel : Math.max(0, list.findIndex(m => !why(b.eyes(), live.current.who, m.id, b.v.draft[live.current.who])))); guard.current.changed(performance.now()); note('ui.radial_category'); b.ui?.({ kind: 'category', cat: c }); }, [b, note]);
  const back = useCallback((): boolean => {
    const L = live.current; if (!L.open) return true;
    if (L.level === 1) { setLevel(0); setFocus(CATS.findIndex(c => c.cat === L.cat)); guard.current.changed(performance.now()); note('ui.radial_cancel'); b.ui?.({ kind: 'cancel' }); return true; }
    if (L.selected) { b.patch(L.who, { id: null }); note('ui.radial_cancel'); b.ui?.({ kind: 'cancel' }); return true; }
    return false;
  }, [b, note]);
  const choose = useCallback((m: Move) => {
    const L = live.current, now = performance.now();
    if (!b.choose(L.who, m.id)) { note('ui.radial_locked'); b.ui?.({ kind: 'denied', id: m.id }); setShake(m.id); setTimeout(() => setShake(''), 260); return false; }
    guard.current.selected(now); note('ui.radial_select'); b.ui?.({ kind: 'skill', id: m.id }); return true;
  }, [b, note]);
  const lock = useCallback(() => {
    const L = live.current, now = performance.now(); if (!L.open || !L.ready || L.guess || !guard.current.canConfirm(now)) return;
    note('ui.radial_confirm'); b.lock();
  }, [b, note]);
  /** a click, Enter or A on item `i` */
  const activate = useCallback((i: number | null) => {
    const L = live.current, now = performance.now(); if (!L.open || !guard.current.canAct(now)) return;
    if (i === null) { if (L.ready) lock(); return; }
    const it = L.items[i]; if (!it) return;
    if (L.level === 0) { if (it.cat) openCat(it.cat); return; }
    if (it.move) { if (it.move.id === L.selected && L.ready) lock(); else choose(it.move); }
  }, [lock, openCat, choose]);

  // pointer: highlight follows the cursor with hysteresis; the rect is measured once, not on every move
  const measure = useCallback(() => { rect.current = wrap.current?.getBoundingClientRect() ?? null; }, []);
  useEffect(() => { measure(); const ro = new ResizeObserver(measure); if (wrap.current) ro.observe(wrap.current); addEventListener('scroll', measure, true); return () => { ro.disconnect(); removeEventListener('scroll', measure, true); }; }, [measure]);
  const onMove = (e: React.PointerEvent) => {
    const r = rect.current; if (!r || e.pointerType === 'touch') return; const k = VIEW / r.width, h = hover((e.clientX - r.left - r.width / 2) * k, (e.clientY - r.top - r.height / 2) * k, at, RING, focus);
    if (h !== focus) { setFocus(h); if (h !== null) note(level === 0 ? 'ui.radial_move' : 'ui.radial_skill'); }
  };
  const onClick = (e: React.MouseEvent) => {
    if (e.button !== 0) return; const r = rect.current; if (!r) return; const k = VIEW / r.width, h = hover((e.clientX - r.left - r.width / 2) * k, (e.clientY - r.top - r.height / 2) * k, at, RING, focus); if (h !== null) activate(h);
  };

  // keyboard
  const keys = useRef((_: KeyboardEvent) => {});
  useEffect(() => { keys.current = e => {
    const L = live.current; if (!L.open || e.ctrlKey || e.metaKey || e.altKey) return;
    const el = document.activeElement as HTMLElement | null; if (el?.matches('input,select,textarea,.dial') || el?.closest('dialog,[aria-modal=true]')) return; /* a pause menu or dialog has the keyboard */ const k = e.key, K = k.toUpperCase(), now = performance.now();
    const dir: Record<string, number> = { ArrowUp: 90, W: 90, ArrowDown: 270, S: 270, ArrowLeft: 180, A: 180, ArrowRight: 0, D: 0 }, a = k in dir ? dir[k] : K in dir ? dir[K] : null;
    if (a !== null) { if (!rep.current.ok(now, e.repeat)) { e.preventDefault(); return; } const i = toward(a, L.items.map(x => x.angle), L.focus); if (i !== L.focus) { setFocus(i); note(L.level === 0 ? 'ui.radial_move' : 'ui.radial_skill'); } e.preventDefault(); return; }
    if (K === 'Q' || K === 'E') {
      if (!rep.current.ok(now, e.repeat)) { e.preventDefault(); return; } const d = K === 'E' ? 1 : -1, ci = CATS.findIndex(c => c.cat === L.cat), next = around(L.level === 0 ? L.focus : ci, d, 5);
      if (L.level === 0) { setFocus(next); note('ui.radial_move'); } else { openCat(CATS[next].cat); } e.preventDefault(); return;
    }
    const nk = byNumber(k, L.n); if (nk !== null && /^[1-9]$/.test(k)) { activate(nk); setFocus(nk); e.preventDefault(); return; }
    if ((k === 'Enter' || k === ' ') && !e.repeat) { activate(L.focus); e.preventDefault(); return; }
    if (k === 'Escape') { if (!e.repeat && !back()) dispatchEvent(new Event('rev:pause')); e.preventDefault(); return; }   // nothing left to cancel: Esc opens the pause menu
    if (K === 'H' && !e.repeat) { setMore(v => !v); note('ui.help'); e.preventDefault(); return; }
    if (K === 'G' && !e.repeat) { setGuess(v => !v); setLevel(0); note('ui.radial_category'); e.preventDefault(); return; }
    if (K === 'X' && !e.repeat) { const h = kit(b.v.S.f[L.who].who).moves.find(m => m.id === 'hold'); if (h) choose(h); e.preventDefault(); return; }
    if (K === 'Z' && !e.repeat) { const q = prepared; if (q?.flip) b.patch(L.who, { flip: !b.v.draft[L.who].flip }); e.preventDefault(); return; }
  }; });
  useEffect(() => { const h = (e: KeyboardEvent) => keys.current(e); addEventListener('keydown', h); return () => removeEventListener('keydown', h); }, []);

  // controller: stick points at a segment, D-pad steps, A selects, B backs out, LB / RB change category
  useEffect(() => {
    let raf = 0, was: boolean[] = [], held = 0; const poll = () => {
      raf = requestAnimationFrame(poll); const pad = navigator.getGamepads?.().find(p => p && p.connected); if (!pad || !live.current.open) return; if (document.querySelector('dialog[open],[aria-modal=true]')) { was = pad.buttons.map(x => x.pressed); return; }   // a menu on top has the pad
      const L = live.current, now = performance.now(), btn = pad.buttons.map(x => x.pressed), edge = (i: number) => btn[i] && !was[i];
      const a = stick(pad.axes[0] ?? 0, pad.axes[1] ?? 0); if (a !== null) { const i = toward(a, L.items.map(x => x.angle), L.focus); if (i !== L.focus) { setFocus(i); note(L.level === 0 ? 'ui.radial_move' : 'ui.radial_skill'); } }
      const dp = [[12, 90], [13, 270], [14, 180], [15, 0]].find(([i]) => btn[i]); if (dp && now - held > 170) { held = now; const i = toward(dp[1], L.items.map(x => x.angle), L.focus); if (i !== L.focus) { setFocus(i); note(L.level === 0 ? 'ui.radial_move' : 'ui.radial_skill'); } }
      if (edge(0)) activate(L.focus); if (edge(1) && !back()) dispatchEvent(new Event('rev:pause'));
      if (edge(4) || edge(5)) { const d = edge(5) ? 1 : -1, ci = CATS.findIndex(c => c.cat === L.cat); if (L.level === 0) { setFocus(around(L.focus, d, 5)); } else openCat(CATS[around(ci, d, 5)].cat); }
      was = btn;
    }; raf = requestAnimationFrame(poll); return () => cancelAnimationFrame(raf);
  }, [activate, back, openCat, note]);

  // opening sound once per turn
  useEffect(() => { if (open) note('ui.radial_open'); }, [open, note]);

  const shown: Move | null = cur?.move ?? (!cur ? prepared : null);
  const stateOf = (it: Item): GlyphState => it.move ? (it.reason ? (it.turns ? 'locked' : 'unavailable') : it.move.id === selected ? 'selected' : items[focus ?? -1] === it ? 'hover' : 'available') : 'available';
  const fx = kit(eyes.f[who].who), place = st.radialPlace === 'auto' ? 'right' : st.radialPlace;   // the camera always frames the picking fighter in the left foreground, so the right side is the free one

  return <section className="radial" data-open={open || undefined} data-idle={idle || undefined} data-place={place} data-level={level} data-guess={guess || undefined} data-still={st.reducedMotion || undefined} aria-label="Choose your move">
    {hint?.text && <p className="rhint" role="status">{hint.text}</p>}
    {caption && !hint?.text && <p className="rcaption" role="status">{caption}</p>}
    <div className="rrow">
      <div className="rwheel-box">
        <div className="rtabs" role="tablist" aria-label="Whose skills">
          <button type="button" role="tab" aria-selected={!guess} onClick={() => { setGuess(false); setLevel(0); }}>Your move</button>
          <button type="button" role="tab" aria-selected={guess} onClick={() => { setGuess(true); setLevel(0); }} title="Pick what you expect them to do. The ghosts show how your move plays against it.">Their guess<kbd>G</kbd></button>
        </div>
        <p className="rstate" data-s={guess ? 'guess' : selected ? (ready ? 'planned' : 'blocked') : 'pick'} role="status">{guess ? 'Guessing their move. Nothing is locked in.' : selected ? (ready ? 'Planned, not locked in yet. Press Enter to confirm.' : 'This skill cannot be used right now.') : 'Planning: pick a skill'}</p>
        {rumor && <p className="rrumor"><b>Rumor:</b> they will use {rumor}</p>}
        <div ref={wrap} className="rwheel" data-n={n} data-key={`${level}-${cat}-${who}`} onPointerEnter={measure} onPointerMove={onMove} onPointerLeave={() => setFocus(null)} onClick={onClick} onContextMenu={e => { e.preventDefault(); back(); }} role="listbox" aria-label={level === 0 ? 'Categories' : `${cat} skills`} aria-activedescendant={cur ? `ri-${cur.key}` : undefined}>
          <svg viewBox={`${-VIEW / 2} ${-VIEW / 2} ${VIEW} ${VIEW}`} aria-hidden="true">
            <defs><radialGradient id="rbk" r="1"><stop offset="0" stopColor="#10181c" stopOpacity=".92" /><stop offset=".7" stopColor="#0b1114" stopOpacity=".82" /><stop offset="1" stopColor="#0b1114" stopOpacity=".5" /></radialGradient></defs>
            <circle r={RING.outer + 6} fill="url(#rbk)" />
            {items.map((it, i) => {
              const color = it.cat ? catMeta(it.cat).color : catMeta(cat).color, f = i === focus, a = it.angle * Math.PI / 180;
              return <path key={it.key} d={slice(it.angle, n === 1 ? 360 : 360 / n, RING)} className="seg" data-focus={f || undefined} data-sel={it.move?.id === selected || undefined} data-off={it.reason ? 'true' : undefined} data-hint={isHint(it) || undefined} data-dim={isDim(it) || undefined} style={{ '--cat': color, transform: f ? `translate(${(6 * Math.cos(a)).toFixed(1)}px, ${(-6 * Math.sin(a)).toFixed(1)}px)` : undefined } as React.CSSProperties} />;
            })}
          </svg>
          {items.map((it, i) => {
            const a = it.angle * Math.PI / 180, x = 50 + MID * Math.cos(a) / VIEW * 100, y = 50 - MID * Math.sin(a) / VIEW * 100, color = it.cat ? catMeta(it.cat).color : catMeta(cat).color, st2 = it.move ? stateOf(it) : 'available';
            return <div key={it.key} id={`ri-${it.key}`} role="option" aria-selected={it.move?.id === selected} aria-disabled={!!it.reason} aria-label={`${it.label}${it.reason ? `, unavailable: ${it.reason}` : ''}${it.count !== undefined ? `, ${plural(it.count, 'skill')} available` : ''}`}
              className="ritem" data-focus={i === focus || undefined} data-sel={it.move?.id === selected || undefined} data-off={it.reason ? 'true' : undefined} data-hint={isHint(it) || undefined} data-dim={isDim(it) || undefined} data-shake={shake === it.key || undefined} style={{ left: `${x}%`, top: `${y}%`, '--cat': color } as React.CSSProperties}>
              {it.cat ? <CatIcon cat={it.cat} size={44} /> : it.move && <SkillGlyph fighter={fx.id} move={it.move} state={st2} turns={it.turns} size={36} />}
              <span className="rname">{it.label}</span>
              {it.cat ? <span className="rsub"><kbd>{it.tag}</kbd>{it.count}</span> : <span className="rsub">{it.tag && <em>{it.tag}</em>}{it.turns ? <em className="lk">{plural(it.turns, 'turn')}</em> : it.reason && !it.turns ? <em className="lk">{it.reason}</em> : null}{n <= 9 && <kbd>{i + 1}</kbd>}</span>}
              {it.move?.id === selected && <i className="rstamp" aria-hidden="true">Ready</i>}
            </div>;
          })}
          <div className="rcenter">
            {level === 1 && <button type="button" className="rback" onClick={back} aria-label="Back to categories">‹ Back</button>}
            <Center level={level} cur={cur} shown={shown} S={eyes} who={who} cat={cat} more={more} reason={cur?.reason ?? ''} guess={guess} hints={st.skillHints} />
          </div>
        </div>
        <div className="rdock">
          
          {selected && <button type="button" className="rclear" onClick={back} aria-label="Cancel the selected skill">Cancel<kbd>Esc</kbd></button>}
          <button type="button" className="rhelp" aria-pressed={more} onClick={() => setMore(v => !v)}>Details<kbd>H</kbd></button>
          <span className="radv" data-s={Math.sign(advOf(S, seat))}>advantage {advOf(S, seat) > 0 ? '+' : advOf(S, seat) < 0 ? '−' : ''}{Math.abs(advOf(S, seat))}</span>
          <span className="rquit">{quit ? <>Leave the fight? <button type="button" onClick={onLeave}>Leave</button><button type="button" autoFocus onClick={() => setQuit(false)}>Stay</button></> : <button type="button" onClick={() => setQuit(true)}>Leave</button>}</span>
        </div>
      </div>
      <Tune b={b} who={who} prepared={guess ? null : prepared} />
    </div>
    <button type="button" className="rlock" data-hint={hint?.lock || undefined} disabled={!ready || !!coach.hold} onClick={lock}>{guess ? 'Guess only' : ready ? 'Lock in' : selected ? 'Unavailable' : 'Pick a skill'}<kbd>Enter</kbd></button>
  </section>;
}

/** the middle of the wheel: what is under the cursor, or what is prepared */
function Center({ level, cur, shown, S, who, cat, more, reason, guess, hints }: { level: 0 | 1; cur: Item | null; shown: Move | null; S: State; who: number; cat: WheelCat; more: boolean; reason: string; guess: boolean; hints: boolean }) {
  if (cur?.cat) { const m = catMeta(cur.cat); return <div className="cinfo"><b className="ctitle" style={{ color: m.color }}>{m.label}</b><span className="cfacts">{plural(cur.count ?? 0, 'skill')} ready</span><span className="cdesc">Press <kbd>{m.key}</kbd> or click to open</span></div>; }
  if (!shown) return <div className="cinfo"><b className="ctitle">{level === 0 ? (guess ? 'Their move?' : 'Your move') : catMeta(cat).label}</b><span className="cdesc">{level === 0 ? (guess ? 'Pick what you expect them to do.' : 'Choose a category.') : 'Choose a skill.'}</span></div>;
  const f = facts(shown), nm = shown.own ?? shown.name, col = catMeta(shown.cat === 'Control' ? 'Movement' : shown.cat).color;
  return <div className="cinfo" style={{ '--cat': col } as React.CSSProperties}>
    <b className="ctitle">{nm}</b>
    {shown.own && shown.own !== shown.name && <span className="calias">{shown.name}</span>}
    {f.top.length > 0 && <span className="cfacts">{f.top.map((t, i) => <i key={i}>{t}</i>)}</span>}
    {f.low.length > 0 && <span className="cfacts low">{f.low.map((t, i) => <i key={i}>{t}</i>)}</span>}
    {reason ? <span className="cwhy" role="alert">{reason}</span> : null}
    {more ? <span className="cmore">{shown.fr < 99 ? `${shown.fr} frames` : ''}{shown.adv ? ` · hit ${shown.adv[0] >= 0 ? '+' : ''}${shown.adv[0]} block ${shown.adv[1]} miss ${shown.adv[2]}` : ''}{shown.dist ? ` · moves ${shown.dist[0]}–${shown.dist[1]} m` : ''}{shown.up ? ' · reaches the air' : ''}{S.f[who].fc ? '' : ''}</span> : hints ? <span className="cdesc">{shown.info}</span> : null}
  </div>;
}
export { angleOf };
