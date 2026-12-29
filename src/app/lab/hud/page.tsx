'use client';
import { useState } from 'react';
import { CAST } from '@/battle/rules/cast';
import { kit } from '@/battle/rules/rules';
import { Crest } from '@/ui/hud/Crest';
import { HealthBar } from '@/ui/hud/HealthBar';

const LEVELS = [100, 75, 50, 25, 10, 0];
/** Development gallery for the character health bars: every fighter at every health level, passive stacks, live damage/heal, and a mirror match. */
export default function HudLab() {
  const [hp, setHp] = useState(100), [stack, setStack] = useState(0), [pair, setPair] = useState(['tomas-tagay', 'tomas-tagay']);
  return <main style={{ background: '#0c1418', color: '#f3ead9', minHeight: '100vh', padding: 24, fontFamily: 'inherit' }}>
    <h1 style={{ fontWeight: 400, fontSize: 28 }}>Health bar gallery</h1>
    <section style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', margin: '8px 0 18px' }}>
      <button onClick={() => setHp(h => Math.max(0, h - 8))}>Damage 8</button><button onClick={() => setHp(h => Math.max(0, h - 22))}>Heavy 22</button><button onClick={() => setHp(h => Math.min(100, h + 12))}>Heal 12</button><button onClick={() => { setHp(100); setStack(0); }}>Reset</button>
      <button onClick={() => setStack(s => (s + 1) % 4)}>Passive +1</button><span>live hp {hp}, stack {stack}</span>
    </section>
    <div id="live" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 620px))', gap: '10px 40px', marginBottom: 24 }}>
      {CAST.map((c, i) => <HealthBar key={c.id} who={c.id} side={(i % 2) as 0 | 1} hp={hp} tag={i % 2 ? 'P2' : 'P1'} name={c.name} stack={stack} passive={kit(c.id).stack} />)}
    </div>
    <h2 style={{ fontWeight: 400 }}>Every fighter at 100 / 75 / 50 / 25 / 10 / 0 %</h2>
    <div id="levels" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 620px))', gap: '6px 40px' }}>
      {CAST.flatMap(c => LEVELS.map(v => <div key={c.id + v}><HealthBar who={c.id} side={0} hp={v} tag="P1" name={`${c.name} ${v}%`} stack={v > 50 ? 1 : v > 10 ? 3 : 0} passive={kit(c.id).stack} /></div>))}
    </div>
    <h2 style={{ fontWeight: 400 }}>Mirror match with the crest</h2>
    <div id="mirror" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto minmax(0,1fr)', gap: 16, alignItems: 'start', maxWidth: 1500 }}>
      <HealthBar who={pair[0]} side={0} hp={64} tag="P1" name="Player one" stack={2} passive="Stack" /><Crest label="Turn" value={7} /><HealthBar who={pair[1]} side={1} hp={31} tag="P2" name="Player two" stack={3} passive="Stack" />
    </div>
    <p>{CAST.map(c => <button key={c.id} onClick={() => setPair([c.id, c.id])} style={{ margin: 3 }}>{c.name}</button>)}</p>
  </main>;
}
