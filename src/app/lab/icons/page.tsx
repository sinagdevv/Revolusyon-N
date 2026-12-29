import { notFound } from 'next/navigation';
import type { CSSProperties } from 'react';
import { KITS } from '@/battle/rules/rules';
import { SkillIcon } from '@/ui/icons/SkillIcon';
import type { IconState } from '@/ui/icons/types';

const CAT: Record<string, string> = { Attack: '#e2432f', Defense: '#2f6fe0', Movement: '#19b3a3', Special: '#9a63f0', Super: '#f2b21c', Control: '#8a97a0' };
const STATES: IconState[] = ['available', 'hover', 'selected', 'locked', 'unavailable', 'confirmed'];
const ORDER = ['Defense', 'Super', 'Special', 'Attack', 'Movement', 'Control'];
const SIZES = [32, 48, 64, 96];
const dark: CSSProperties = { background: 'linear-gradient(#0e2a2c,#061416)' };
const light: CSSProperties = { background: 'linear-gradient(#f4ead2,#dccfae)' };
const panel: CSSProperties = { display: 'flex', gap: 10, padding: '8px 10px', alignItems: 'center', borderRadius: 8 };

/** Dev-only contact sheet: ?f=<fighter id> shows every state on dark and light; ?f=all shows every fighter at a glance. */
export default async function Page({ searchParams }: { searchParams: Promise<{ f?: string; by?: string }> }) {
  if (process.env.NODE_ENV === 'production') notFound();
  const { f = 'tomas-tagay', by } = await searchParams;
  const ids = f === 'all' ? Object.keys(KITS) : [f];
  const sorted = (id: string) => [...(KITS[id]?.moves ?? [])].sort((a, b) => ORDER.indexOf(a.cat) - ORDER.indexOf(b.cat));
  return (
    <main style={{ position: 'fixed', inset: 0, overflow: 'auto', background: '#10181a', color: '#f7ecd0', font: '13px Arial,sans-serif', padding: 16 }}>
      {by === 'big'
        ? <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>{sorted(f).map(m => <figure key={m.id} style={{ margin: 0, textAlign: 'center', '--cat': CAT[m.cat] } as CSSProperties}><SkillIcon fighter={f} skill={m.id} size={128} /><figcaption style={{ fontSize: 11 }}>{m.name}</figcaption></figure>)}</div>
        : by === 'category'
        ? ORDER.slice(0, 5).map(cat => (
            <section key={cat} style={{ marginBottom: 14 }}>
              <h2 style={{ margin: '0 0 6px', font: '700 15px Arial', color: CAT[cat] }}>{cat}</h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 8 }}>
                {[dark, light].map((bg, k) => (
                  <div key={k} style={{ ...bg, ...panel, flexWrap: 'wrap', gap: 6 }}>
                    {Object.keys(KITS).flatMap(id => KITS[id].moves.filter(m => m.cat === cat).map(m => <span key={id + m.id} style={{ '--cat': CAT[cat] } as CSSProperties}><SkillIcon fighter={id} skill={m.id} size={56} /></span>))}
                  </div>
                ))}
              </div>
            </section>
          ))
        : f === 'all'
        ? ids.map(id => (
            <section key={id} style={{ marginBottom: 14 }}>
              <h2 style={{ margin: '0 0 6px', font: '700 15px Arial' }}>{KITS[id].name}</h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 8 }}>
                {[dark, light].map((bg, k) => (
                  <div key={k} style={{ ...bg, ...panel, flexWrap: 'wrap', gap: 6 }}>
                    {sorted(id).map(m => <span key={m.id} style={{ '--cat': CAT[m.cat] } as CSSProperties}><SkillIcon fighter={id} skill={m.id} size={56} /></span>)}
                  </div>
                ))}
              </div>
            </section>
          ))
        : ids.map(id => (
            <section key={id}>
              <h1 style={{ margin: '0 0 8px', font: '700 18px Arial' }}>{KITS[id]?.name ?? id} — {KITS[id]?.moves.length} skills</h1>
              {sorted(id).map(m => (
                <div key={m.id} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 6, '--cat': CAT[m.cat] } as CSSProperties}>
                  <div style={{ width: 150 }}><b>{m.name}</b><br /><span style={{ color: CAT[m.cat] }}>{m.cat}</span> <small>{m.id}</small></div>
                  {[dark, light].map((bg, k) => (
                    <div key={k} style={{ ...bg, ...panel }}>
                      {STATES.map(s => <SkillIcon key={s} fighter={id} skill={m.id} state={s} turns={2} size={56} />)}
                    </div>
                  ))}
                  {[dark, light].map((bg, k) => (
                    <div key={k} style={{ ...bg, ...panel, justifyContent: 'center' }}>
                      {SIZES.map(z => <SkillIcon key={z} fighter={id} skill={m.id} size={z} />)}
                    </div>
                  ))}
                </div>
              ))}
            </section>
          ))}
    </main>
  );
}
