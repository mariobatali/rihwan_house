---
name: music-generation
description: Make music in code with the rihwan_house SuperCollider toolkit: render tracks, turn a short cue into a full-length song or seamless loop, master to a loudness target and QA the mix.
---

# Music generation with rihwan_house

Use this skill to make music with the `rihwan_house` toolkit: render existing tracks, write new ones, turn a short cue into a radio edit, extended version or seamless loop, and check the result. To score music to a video's cuts, also read `skills/trailer-scoring/SKILL.md`, which builds on this one.

## 1. Rig

- **Linux (headless):** run `bash tools/rig/setup_linux_rig.sh` once (`SKIP_APT=1` if SuperCollider and sc3-plugins are already installed). It installs the Python requirements, builds mi-UGens against matching SC headers, and writes `~/sc-rig/env.sh`. Run `source ~/sc-rig/env.sh` in every shell that renders.
- **Windows:** the composers use a portable SuperCollider in `vendor/sc/` automatically (`docs/SUPERCOLLIDER_RIG.md`).
- **Samples** (breaks, gamelan, kicks, textures) are not in git. `tools/rig/samples_required.txt` lists the files the cl tracks and the gamelan finals use. Set `RIHWAN_VENDOR_SC` to the folder that holds `samples/` and `prep/`. The gamelan bank is Digitopia's CDM-GAMELAN-SAMPLE-LIBRARY (Artistic License 2.0).
- **Environment variables:**
  - `RIHWAN_SCLANG`, `RIHWAN_SCSYNTH`, `RIHWAN_SCLANG_CONF` and `RIHWAN_UGEN_PATHS` point at SuperCollider;
  - `RIHWAN_VENDOR_SC` points at the samples;
  - `RIHWAN_RENDERS` is the output folder (default `renders/`; songs go to `renders/songs/` unless `RIHWAN_SONGS` is set);
  - `RIHWAN_WORK` is scratch and must be writable. Set it explicitly when the samples sit on a read-only mount.
- **Check before rendering:** `python tools/rig/doctor.py --smoke` checks binaries, plugins (MiPlaits, MiRings, MiClouds, JPverb, Greyhole), sclang config, samples and Python packages, then renders 1 s through MiPlaits → JPverb. Fix every FAIL line first.

## 2. Engines

| Ids | Composer (`engines/sc/`) | Styles |
|---|---|---|
| cl1–cl2 | `compose_claude_sigil.py` | ritual jungle, liquid breaks (also the shared engine, SynthDefs and master) |
| cl3–cl7 | `compose_claude_worlds.py` | darksynth, ritual footwork, hybrid cinematic, hard techno, dark psytrance (also the `Kit` voices) |
| cl8–cl12 | `compose_claude_club.py` | hard techno, schranz, hypnotic hardgroove, Detroit techno, Chicago house |
| cl13–cl17 | `compose_claude_groove.py` | tech house, hardgroove, 7/4 deep tech, afro tech, psy-tech |
| cl18–cl24 | `compose_claude_groove2.py` | tech house, hardgroove, tribal, rollers, full-on and forest psytrance |
| cl25–cl33 | `compose_claude_groove3.py` | tech house × hardgroove, funk hardgroove, full-on psytrance |
| cl34–cl38 | `compose_claude_sigil2.py` | neurofunk, halftime, '93 darkside, jungle techno, choir over breaks |
| q, r, s, t, u, v, w, x, y + digit | `compose_sc_modular.py`, `compose_gamelan_*.py`, `compose_club_techno_house.py`, `compose_hard_techno_breaks.py` | modular, gamelan fusion (D&B, jungle, breakcore, rave, piano, FX), club techno |

How a composer works:
1. Python builds timed events. The cl line uses the `Kit` voices: `one`/`chop` for samples and break slices, `sub`, `stab`, `halo`, `brass`, `impact`, `sweep`, `swell`, and `rack` automation of the master effects.
2. It writes an `.scd` with SynthDefs plus a `Score`.
3. `sclang` turns that into binary OSC, and `scsynth -N` renders it non-realtime.
4. Python masters the result to WAV + 320k MP3 in `renders/`.

`python engines/sc/compose_claude_groove3.py cl25` renders one track; with no argument a composer renders all of its tracks (about 10 s each). To make a new track, add an entry under a new id to the composer's track table (`TRACKS`, `GROOVE`, `CLUB`, `WORLDS`), reusing a family function or writing a new one from the `Kit` voices.

Every composer writes a short, complete cue: intro, Act I drop, breakdown and build, Act III peak, an optional "ritual" passage, and a final hit with its decay. The timeline is described by a cue sheet; the included composers use `tools/trailer/cues_superdemon5.json`. Song mode turns that into music of any length.

## 3. Song mode

```bash
uv run engines/sc/compose_song.py cl25                      # radio edit, ~2:30
uv run engines/sc/compose_song.py cl2 cl17 --form extended   # ~4:40, drums-only intro/outro for DJs
uv run engines/sc/compose_song.py cl33 --form loop           # seamless ~1:12 loop
uv run engines/sc/compose_song.py cl6 --form my_form.json    # your own arrangement
uv run engines/sc/compose_song.py cl6 --cues my_cues.json    # a composer written to another timeline
uv run engines/sc/compose_song.py --forms                    # list built-in forms
```

Output: `renders/songs/song_<id>_<form>.{wav,mp3,json}`. The `.json` is the section map, and the audit and spectrogram read it automatically. A radio edit renders in about 25 s, an extended version in about a minute.

How it works (`engines/sc/song/`):
1. `capture.py` renders the cue once in "final" mode, with no pitched hits synced to the ritual or victory, and keeps its score.
2. `arrange.py` uses the cue sheet's `structure` block to cut the score into **sources**:
   - `intro` (ends on the first drop);
   - `act1` and `act3`: one 2-bar loop window per cut, or a plain grid if the act has no cuts;
   - `lull`: breakdown plus build, ending on a drop;
   - `ritual`;
   - `victory`: the final hit and its decay.
3. It re-sequences them by the form, event by event. Each window starts with a snapshot of every automated effect setting as the cue had it at that moment, so reverbs, pitch tricks, tape stops and filters never leak between sections. Crashes and impacts play only at phrase starts (`accent_every`, default 4 windows = 8 bars). Lead-in FX (sweeps, swells, reverse hits, stutters, tape stops, filter dives) play only before a phrase or section change. Events with fixed node ids get fresh ones.
4. `master.py` applies the track's tone chain, a soft knee, −12 LUFS (`--lufs`) and a 4×-oversampled −1 dBTP limit. It fades after the final hit; for loops it wraps the ring-out onto the start.

A form is JSON:

```json
{"name": "my_form", "accent_every": 4, "sections": [
  {"name": "intro",     "src": "intro"},
  {"name": "groove",    "src": "act1", "loops": 4, "stems": {"music": 0.0}},
  {"name": "drop",      "src": "act1", "loops": 16},
  {"name": "breakdown", "src": "act3", "loops": 8, "stems": {"drum": 0.0, "bass": 0.4}},
  {"name": "build",     "src": "lull"},
  {"name": "peak",      "src": ["act3", "ritual"], "loops": 16},
  {"name": "end",       "src": "victory"}
]}
```

- `loops` counts windows. A section cycles through its source's windows, so the track's own chord changes keep turning.
- `stems` sets `drum`, `bass`, `music` and `room` gains relative to the track's own mix. The cl line uses its rack's stem gains; the gamelan engines route each event by its output bus instead (`room` has no effect there).
- `intro`, `lull` and `victory` play once. Leave `victory` out to make a loop.
- Good shapes:
  - radio: about 40 windows, 2:30;
  - extended or DJ: about 85 windows, 4:30;
  - game loop: 16–24 windows of `act3` (multiples of 8 keep phrases even).

Limits:
- Material repeats in 2-bar windows. For more variety, alternate sources, use stem moves, or write new material in the composer.
- On cut-locked tracks, cuts longer than the loop lose their pickup.
- Gamelan songs are experimental. Windows follow the engine's BPM grid (`--window-bars`, default 2) and can cut across a gong cycle. That rack's built-in level automation only follows the first breakdown, and they take about 90 s to render.

## 4. QA

`python tools/audio/audit.py <file.wav>` reads a `.json` section map beside the file if one exists.

| Check | Target |
|---|---|
| Loudness | −12 LUFS (or your `--lufs`); a set should match within ±0.3 |
| True peak | ≤ −1.0 dBTP; no clipped samples |
| Swing | the loudest section vs the quietest body section: 8 dB or more when the form has a breakdown (lower on gamelan, whose pads stay up) |
| Dropouts | none outside the intro (0.5 s holes more than 30 dB under the peak) |
| Tonal | ≤ 0.05 for drum, bass and pad mixes. Sustained pads and gamelan score higher by nature, so compare versions. |
| Loop seam | first and last seconds within about 3 dB (the first carries the phrase-start crash), and a small sample step |

`python tools/audio/spectro.py <file.wav> out.png` draws the spectrogram with the sections marked. Look for the arrangement shape, and for anything narrow and bright floating above 2 kHz.

## 5. House style of the included tracks

- Upbeat tempos (145–175 BPM), lush wet space (JPverb, Greyhole, MiClouds), harmony moving under the groove rather than a busy top line.
- No stray high "interjections": random chimes, buzz, FM chatter, zaps or ticks. The tonal check catches most of them.
- Breakdowns sit about 10–13 dB under the peak.

## Gotchas

- `arg=-0.8` with no space hangs sclang; write `arg = -0.8`.
- sclang hangs instead of exiting on a script error, so always run it with a timeout (the composers and the doctor do). Long song scores are written in chunks of 800 events per closure.
- MiPlaits FM can blow up; keep `Sanitize` + `clip2` on its output.
- Renders vary slightly run to run (MiClouds and LFNoise randomness).
- Headless sclang on Linux needs `QT_QPA_PLATFORM=offscreen` and a writable `XDG_RUNTIME_DIR`. Never set it on Windows: the portable rig ships only the `windows` Qt plugin, so sclang shows a "no Qt platform plugin" dialog and hangs.
- mi-UGens has a git submodule (libsamplerate for MiBraids). Clone it with `--recurse-submodules`. Its parallel build can race, and the setup script retries serially.
