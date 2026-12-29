'use client';
import { useEffect, useMemo, useState } from 'react';
import { audio, music } from '@/audio';
import { kit } from '@/battle/rules/rules';
import { CAST } from '@/battle/rules/cast';
import { Subtitles } from '@/ui/Subtitles';
import { voice } from '@/voice';
import { CLIPS } from '@/voice/lines';

const who = ['announcer', ...CAST.map(f => f.id)];
const box = { padding: '4px 8px', border: '1px solid #556', background: '#1b2630', color: '#f3ead9', borderRadius: 4, cursor: 'pointer' } as const;

export function VoiceLab() {
  const [f, setF] = useState('tomas-tagay'), [slot, setSlot] = useState('all'), [missing, setMissing] = useState(false), [sfx, setSfx] = useState(false), [bed, setBed] = useState(false), [tick, setTick] = useState(0);
  const [dry, setDry] = useState(false), [loaded, setLoaded] = useState(false), [gain, setGain] = useState<Record<string, number>>({});
  useEffect(() => { void voice.load().then(() => setLoaded(true)); return () => { voice.stopAll(); music.stop(.1); }; }, []);
  useEffect(() => { voice.dry = dry; try { localStorage.setItem('rev-voice-dry', dry ? '1' : '0'); } catch { /* optional */ } }, [dry]);
  useEffect(() => { if (bed) void music.play('battle', 'plan'); else music.stop(.3); }, [bed]);
  const rows = useMemo(() => CLIPS.filter(c => c.who === f && (slot === 'all' || c.slot === slot) && (!missing || !voice.take(c))), [f, slot, missing, loaded, tick]);   // eslint-disable-line react-hooks/exhaustive-deps
  const slots = useMemo(() => ['all', ...new Set(CLIPS.filter(c => c.who === f).map(c => c.slot))], [f]);
  const tally = voice.tally(), total = CLIPS.length, mine = CLIPS.filter(c => c.who === f), have = mine.filter(c => voice.take(c)).length;
  const play = async (id: string) => {
    audio.wake(); const c = CLIPS.find(x => x.id === id)!, t = voice.take(c);
    if (t) { await audio.load(t.file); t.gainDb = gain[id] ?? t.gainDb ?? 0; }
    if (sfx) audio.play('hit.heavy', { gain: .8 });
    voice.stopAll(); voice.say({ who: c.who, slot: c.slot, key: c.key, chance: 1, cooldownMs: 0 }); setTick(x => x + 1);
  };
  const name = (w: string) => w === 'announcer' ? 'Announcer' : kit(w)?.name ?? w;
  return <main style={{ position: 'fixed', inset: 0, overflow: 'auto', background: '#10181a', color: '#f3ead9', font: '14px Arial,sans-serif', padding: 16 }}>
    <h1 style={{ margin: '0 0 6px' }}>Voice audition (development only)</h1>
    <p style={{ margin: '0 0 10px', opacity: .8 }}>{total} scripted lines · recorded {tally.RECORDED + tally.TEMPORARY + tally.REVIEWED + tally.APPROVED} · reviewed {tally.REVIEWED + tally.APPROVED} · approved {tally.APPROVED}. <b>No recordings are delivered yet</b>: lines without one cannot make sound; &quot;dry preview&quot; only exercises the timing and subtitles.</p>
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
      {who.map(w => <button key={w} style={{ ...box, outline: f === w ? '2px solid #f2b21c' : undefined }} onClick={() => { setF(w); setSlot('all'); }}>{name(w)}</button>)}
    </div>
    <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginBottom: 10, alignItems: 'center' }}>
      <label>Event <select value={slot} onChange={e => setSlot(e.target.value)}>{slots.map(s => <option key={s}>{s}</option>)}</select></label>
      <label><input type="checkbox" checked={missing} onChange={e => setMissing(e.target.checked)} /> missing recordings only</label>
      <label><input type="checkbox" checked={dry} onChange={e => setDry(e.target.checked)} /> dry preview (no sound; timing + subtitles)</label>
      <label><input type="checkbox" checked={sfx} onChange={e => setSfx(e.target.checked)} /> with a heavy hit</label>
      <label><input type="checkbox" checked={bed} onChange={e => setBed(e.target.checked)} /> with music bed</label>
      <span>{name(f)}: {have}/{mine.length} recorded</span>
    </div>
    <table style={{ borderCollapse: 'collapse', width: '100%' }}><thead><tr style={{ textAlign: 'left', opacity: .7 }}><th>Clip</th><th>Event / skill</th><th>Filipino</th><th>English</th><th>Direction</th><th>Dur</th><th>Status</th><th>Vol dB</th><th /></tr></thead>
      <tbody>{rows.map(c => { const t = voice.take(c); return <tr key={c.id} style={{ borderTop: '1px solid #2a3a46', verticalAlign: 'top' }}>
        <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{c.id}</td><td>{c.slot}{c.key ? ` · ${c.key}` : ''}</td><td><b>{c.text}</b></td><td style={{ opacity: .8 }}>{c.en ?? ''}</td>
        <td style={{ maxWidth: 280, opacity: .7, fontSize: 12 }}>{c.emotion}: {c.dir}</td><td>{t ? `${t.dur.toFixed(2)}s` : `~${c.dur}s`}</td>
        <td style={{ color: t ? '#7fd88a' : '#f2b21c' }}>{t ? t.status ?? 'RECORDED' : 'MISSING'}</td>
        <td><input type="number" step=".5" style={{ width: 54 }} value={gain[c.id] ?? t?.gainDb ?? 0} disabled={!t} onChange={e => setGain(g => ({ ...g, [c.id]: +e.target.value }))} /></td>
        <td><button style={box} onClick={() => void play(c.id)}>{t ? 'Play' : dry ? 'Dry preview' : 'No audio'}</button></td></tr>; })}</tbody></table>
    <Subtitles />
  </main>;
}
