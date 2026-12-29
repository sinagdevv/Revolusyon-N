import { audio, music } from '@/audio';
import type { Air } from '@/audio/legacy';

export type { Air };
/**
 * The small interface the menus and the intro use. It forwards to the audio system (`src/audio`), which plays recorded sounds
 * and falls back to the synthesised ones. Combat sounds do not go through here: they are driven by the feedback events.
 */
export const sound = {
  /** call from a click or key press: browsers only allow sound after one */
  wake() { audio.wake(); },
  hover() { audio.play('ui.hover'); },
  press() { audio.play('ui.press'); },
  dive() { audio.play('ui.dive'); },
  whip() { audio.play('ui.whip'); },
  spot() { audio.play('ui.spot'); },
  back() { audio.play('ui.back'); },
  confirm() { audio.play('ui.confirm'); },
  /** a fighter or sign in the street picked out */
  fighterHover() { audio.play('ui.fighter_hover'); },
  /** a fighter locked in: the sound, plus that fighter's own musical accent on the beat */
  fighterLock(who?: string) { audio.play('ui.fighter_lock'); if (who) music.stinger(`confirm.${who}`, { grid: 4 }); },
  /** a mode sign or stage chosen */
  accent(n = 1) { music.stinger(`menu_accent_${1 + (n % 3)}`, { grid: 4 }); },
  error() { audio.play('ui.error'); },
  signSlide() { audio.play('ui.sign_slide'); },
  huss() { audio.play('ui.huss'); },
  /** the background of a place */
  ambience(kind: Air | null) { audio.ambience(kind); },
};
