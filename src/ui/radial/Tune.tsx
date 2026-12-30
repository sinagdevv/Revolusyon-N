'use client';
import { useState } from 'react';
import { useStore } from 'zustand';
import type { Battle } from '@/battle/battle';
import { canIC, canWC, isAttack } from '@/battle/rules/rules';
import type { Move, Vec } from '@/battle/rules/types';

const ZERO: Vec = { x: 0, y: 0 }, DIRS = ['right', 'up right', 'up', 'up left', 'left', 'down left', 'down', 'down right'];
const eighth = (v: Vec) => (Math.round(Math.atan2(v.y, v.x) / (Math.PI / 4)) + 8) % 8;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** A round dial: drag the dot or use the arrow keys. A free one can rest in the middle. */
function Dial({ label, v, set, up, free }: { label: string; v: Vec; set: (v: Vec) => void; up?: boolean; free?: boolean }) {
  const [drag, setDrag] = useState<Vec | null>(null), p = drag ?? v;
  const fit = (x: number, y: number): Vec => { const l = Math.hypot(x, y); if (free && l < .22) return ZERO; if (l > 1 || !free) { x /= l || 1; y /= l || 1; } if (up && y < .35) { y = .35; x = Math.sign(x || 1) * .937; } return { x, y }; };
  const at = (e: React.PointerEvent<HTMLElement>) => { const r = e.currentTarget.getBoundingClientRect(); return fit((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); };
  return <div className="tdial"><span>{label}</span>
    <div className="dial" tabIndex={0} role="slider" aria-label={label} aria-valuemin={0} aria-valuemax={7} aria-valuenow={eighth(p)} aria-valuetext={Math.hypot(p.x, p.y) < .12 ? 'none' : DIRS[eighth(p)]}
      onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setDrag(at(e)); }} onPointerMove={e => { if (drag) setDrag(at(e)); }} onPointerUp={e => { if (drag) { set(at(e)); setDrag(null); } }} onPointerCancel={() => setDrag(null)} onDoubleClick={() => { if (free) set(ZERO); }}
      onKeyDown={e => { const k = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, number[]>)[e.key]; if (k) set(fit(v.x + k[0] * .75, v.y + k[1] * .75)); else if (e.key === 'Home') set(free ? ZERO : { x: 1, y: 0 }); else return; e.preventDefault(); e.stopPropagation(); }}>
      <svg viewBox="-50 -50 100 100" aria-hidden="true"><circle r="46" /><path d="M-46 0H46M0-46V46M-32.5-32.5L32.5 32.5M-32.5 32.5L32.5-32.5" /><line x2={p.x * 40} y2={-p.y * 40} /><rect width="14" height="14" x={p.x * 40 - 7} y={-p.y * 40 - 7} /></svg></div></div>;
}
const Sw = ({ on, set, children, title }: { on: boolean; set: () => void; children: React.ReactNode; title?: string }) => <button type="button" className="tsw" aria-pressed={on} title={title} onClick={set}>{children}<i /></button>;

/** The options of the skill that is prepared. Same controls, same effects, as the compact list: they all go through the Battle. */
export function Tune({ b, who, prepared }: { b: Battle; who: number; prepared: Move | null }) {
  const { S, draft } = useStore(b.view), d = draft[who], f = S.f[who], full = b.full(who), q = prepared;
  const showIC = q === null ? false : canIC(S, who), [open, setOpen] = useState(() => { try { return localStorage.getItem('rev.tune') !== '0'; } catch { return true; } });
  const toggle = () => setOpen(o => { try { localStorage.setItem('rev.tune', o ? '0' : '1'); } catch { /* private mode: not remembered */ } return !o; });
  return <aside className="rtune" aria-label="Skill options" data-collapsed={!open || undefined}>
    <h3><button type="button" className="tfold" aria-expanded={open} onClick={toggle}>Tune <i aria-hidden="true">{open ? '\u2212' : '+'}</i></button></h3>
    {open && <>
    {q?.flip && <Sw on={!!d.flip} set={() => b.patch(who, { flip: !d.flip })} title="Reverse the direction of this skill">Flip</Sw>}
    {q && isAttack(q) && f.fc > 0 && <Sw on={!!d.fc} set={() => b.patch(who, { fc: !d.fc })} title="If this attack leaves you behind, cancel its recovery">Free cancel {f.fc}</Sw>}
    {canWC(S, who) && <Sw on={!!d.wc} set={() => b.patch(who, { wc: !d.wc })} title="Spend 35 Burst to erase your disadvantage. No Movement or Defense next turn">Whiff cancel</Sw>}
    {showIC && <Sw on={!!d.ic} set={() => b.choose(who, 'ic')} title="Ends your attack at once for +8 frames and unlocks the skill you just used">Instant cancel</Sw>}
    {q?.dist && <label className="tdist"><span>Distance {full.dist.toFixed(1)} m</span><input type="range" min={q.dist[0]} max={q.dist[1]} step={.1} value={clamp(full.dist, q.dist[0], q.dist[1])} onChange={e => b.patch(who, { dist: +e.target.value })} /></label>}
    {q?.aim && <Dial label={q.aim === 'shot' ? 'Aim' : 'Direction'} v={full.aim} up={q.aim === 'up'} set={v => b.patch(who, { aim: v })} />}
    <Dial label="Drift when hit" v={d.di ?? ZERO} free set={v => b.patch(who, { di: v })} />
    </>}
  </aside>;
}
