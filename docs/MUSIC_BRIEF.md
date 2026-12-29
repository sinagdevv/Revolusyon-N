# Music brief

The music was code synthesis and has been replaced by produced songs made with ElevenLabs Music. The songs are in `tools/audio/masters/`:

- **Loops** `battle`, `menu`, `select`: `python tools/audio/cut_loop.py <song> <track>` makes the full version and the one heard through a wall.
- **Supers** `film.<fighter>`: `python tools/audio/cut_score.py <cue> <fighter> ...` puts the drop on the blow of the film; the exact command of each is under `replace` in the manifest. Ask for 142 BPM and D minor, because the battle song joins in on the blow. A super plays no `confirm.*` sting.
- **Hits** `victory`, `defeat`, `ko_break`, `menu_accent_*`, `confirm.<fighter>`: cut from the songs above by `python tools/audio/cut_stings.py`.

Still synthesised but not played anywhere: `lock_tension`, `critical_in`, `return_plan`. Below is what each piece was asked to be, for whoever replaces it. All instrumental, no vocals that say words, no imitation of a named artist or song.

**Sound:** Manila street fight. Hard hip-hop drums and distorted bass, live rock guitar and drum kit, with kulintang gongs, bandurria and a crowd's energy used as hooks. Loud, dirty, confident; never twinkly bells or thin synths. D minor, so tracks sit together.

## Loops (must loop without a gap)
| track | file | BPM | length | feel |
|---|---|---|---|---|
| battle | `battle` | 142 | 16 or 32 bars (27 s or 54 s) | heavy trap-rock: kit, 808 bass, down-tuned riff, gong hook. Also a version without drums and guitar for the planning phase |
| character select | `select` | 118 | 16 bars (32.5 s) | swaggering hip-hop groove, funky bass, bandurria lick |
| menu | `menu` | 98 | 16 bars (39.2 s) | night street boom-bap, warm bass, slow guitar, gong accents |

## Supers (one shot, picture-locked; hits fall on these seconds)
| fighter | length | hits at | feel |
|---|---|---|---|
| Suga-Roll | 7.2 | 1.3, 3.4, 5.47, 5.9 | casino funk brass, slot-machine tension, huge drop |
| Boy Bakal | 7.35 | 1.6, 2.07, 2.5, 3.23, 4.2, 5.36, 5.87 | industrial metal, anvil hits, chugging guitar |
| Marites | 7.45 | 1.6, 2.87, 4.05, 4.6, 5.47, 5.97 | sneaky plucks and bass, exploding into a mob beat |
| Lola Volta | 7.25 | 1.25, 2.3, 2.98, 3.4, 5.2, 5.7 | electro-rock, engine-like bass, mecha brass |
| Promptita | 7.35 | 1.37, 3.53, 4.3, 4.7, 5.26, 5.77 | glitch hip-hop building to orchestral bass drop |
| Tomas Tagay | 8.0 | 1.6, 3.4, 4.83, 5.6, 5.96, 6.47 | karaoke power ballad turning into stadium rock |
| Hoardencia | 7.45 | 1.3, 2.87, 4.07, 5.4, 5.9 | rolling war drums, avalanche of low brass |
| Mayor Cashiano | 7.6 | 1.8, 2.45, 3.2, 4.0, 4.73, 5.55, 6.07 | villain campaign march, brass band over trap |

