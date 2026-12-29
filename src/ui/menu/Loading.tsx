'use client';
import type { LoadState } from './loadSource';
import './menu.css';

/** A progress bar. `ratio` 0..1, or null for "working, unknown length". */
export function LoadingBar({ ratio, label, center }: LoadState & { center?: boolean }) {
  const pct = ratio === null ? undefined : Math.round(ratio * 100);
  return <div className="boot" data-center={center || undefined} data-busy={ratio === null || undefined} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-valuetext={pct === undefined ? label : `${label}, ${pct}%`}>
    <span>{label}{pct !== undefined && ` ${pct}%`}</span><i style={pct === undefined ? undefined : { width: `${pct}%` }} /></div>;
}
