import type { CSSProperties } from 'react';
import type { Move } from '@/battle/rules/types';
import { SkillIcon } from '../icons/SkillIcon';
import { CATS } from './model';

export type GlyphState = 'available' | 'hover' | 'selected' | 'locked' | 'unavailable' | 'confirmed';
/** The picture of a skill inside the wheel: the illustrated icon library (`src/ui/icons`). It draws its own states and turns badge. */
export function SkillGlyph({ fighter, move, state, turns, size }: { fighter: string; move: Move; state: GlyphState; turns?: number; size: number }) {
  const color = CATS.find(c => c.cat === move.cat)?.color ?? '#8a97a0';
  return <span className="glyph" style={{ width: size, height: size, '--cat': color } as CSSProperties}>
    <SkillIcon fighter={fighter} skill={move.id} state={state} turns={turns} size={size} />
  </span>;
}
