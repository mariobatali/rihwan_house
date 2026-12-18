# rihwan_house

**Electronic music in code.** A SuperCollider toolkit for writing tracks as Python scripts and rendering them offline. It also turns short cues into full songs or seamless loops, scores music to picture from a cue sheet, and masters and checks the results. MIT licensed.

Under the hood:
- **SuperCollider 3.13+** for non-realtime rendering;
- **Mutable Instruments Eurorack firmware** (`mi-UGens`: Plaits, Rings, Clouds…);
- **`sc3-plugins` reverbs** (JPverb, Greyhole);
- **real breakbeats** and a **181-key Javanese gamelan library**;
- **Python** for arrangement and mastering;
- **Node.js** for a zero-dependency loop synth and a local A/B listening studio.

What you can do with it:

| | |
|---|---|
| **Render tracks** | 78 tracks in 17 composer scripts across hard techno, hardgroove, tech house, psytrance, jungle/D&B, neurofunk, dream rave-house, warm IDM, Detroit and Chicago house, and gamelan fusion |
| **Make songs and loops** | song mode re-sequences any short cue into a ~2:30 radio edit, a ~3:00 full edit (`full` / `full_deep`), a ~4:40 extended DJ version, a seamless game loop, or your own form |
| **Score to picture** | write a cue sheet for a video, compose so every cut lands on a downbeat, check sync, arc and the silence gaps the picture needs |
| **Master and check** | −12 LUFS / −1 dBTP mastering, plus audits for loudness, balance, dropouts, loop seams, flash punch and stray high "interjections" |
| **Work with an agent** | `skills/` holds the workflows as `SKILL.md` files that Claude (or any agent that reads skills) can follow |

---

## 1. Set up the rig

Python deps are declared in `pyproject.toml` and run through [uv](https://docs.astral.sh/uv/): `uv sync` once, then `uv run <script>.py` (uv fetches Python 3.12 itself). Node.js 18+ is only needed for the JS synth and the studio.

```bash
# Linux / headless: SuperCollider 3.13 + sc3-plugins from apt, mi-UGens built from source, Python deps
bash tools/rig/setup_linux_rig.sh               # SKIP_APT=1 if SuperCollider + sc3-plugins are already installed
source ~/sc-rig/env.sh

# Samples (breaks, gamelan, kicks, textures) are not in git: point at your copy of vendor/sc
export RIHWAN_VENDOR_SC=/path/to/vendor/sc      # the files needed are listed in tools/rig/samples_required.txt

uv run tools/rig/doctor.py --smoke              # every line should say ok
```

On Windows the composers use a portable SuperCollider in `vendor/sc/` with no setup; see [docs/SUPERCOLLIDER_RIG.md](docs/SUPERCOLLIDER_RIG.md). Every script reads these environment variables:

| Variable | What it points at |
|---|---|
| `RIHWAN_SCLANG`, `RIHWAN_SCSYNTH` | the SuperCollider binaries |
| `RIHWAN_SCLANG_CONF`, `RIHWAN_UGEN_PATHS` | sclang config and plugin folders |
| `RIHWAN_VENDOR_SC` | samples |
| `RIHWAN_RENDERS` | output (default `renders/`) |
| `RIHWAN_WORK` | scratch |

The gamelan bank is Digitopia's open [CDM-GAMELAN-SAMPLE-LIBRARY](https://github.com/Digitopia/CDM-GAMELAN-SAMPLE-LIBRARY). The breaks are classic sampled breakbeats; bring your own copies.

## 2. Make music

### Render a track

```bash
uv run engines/sc/compose_claude_groove3.py cl25   # one track  -> renders/candidate_cl25.{wav,mp3}
uv run engines/sc/compose_claude_groove3.py        # every track in that composer (~10 s each)
```

| Ids | Composer (`engines/sc/`) | Styles |
|---|---|---|
| cl1–cl2 | `compose_claude_sigil.py` | ritual jungle, liquid breaks (also the shared engine and SynthDefs) |
| cl3–cl7 | `compose_claude_worlds.py` | darksynth, ritual footwork, hybrid cinematic, hard techno, dark psytrance |
| cl8–cl12 | `compose_claude_club.py` | hard techno, schranz, hypnotic hardgroove, Detroit techno, Chicago house |
| cl13–cl17 | `compose_claude_groove.py` | tech house, hardgroove, 7/4 deep tech, afro tech, psy-tech |
| cl18–cl24 | `compose_claude_groove2.py` | tech house, hardgroove, tribal, rollers, full-on and forest psytrance |
| cl25–cl33 | `compose_claude_groove3.py` | tech house × hardgroove, funk hardgroove, full-on psytrance |
| cl34–cl38 | `compose_claude_sigil2.py` | neurofunk, halftime, '93 darkside, jungle techno, choir over breaks |
| cl39–cl41 | `compose_claude_electronic.py` | atmospheric jungle, dream rave-house, warm halftime IDM |
| q1–q4 | `compose_sc_modular.py` | Eurorack modular with real guitars and live breaks |
| r1–r4, s1–s4, t1–t4 | `compose_gamelan_fusion.py`, `_gendhing.py`, `_dark_breakcore.py` | Javanese gamelan × liquid D&B, rave, jungle and breakcore |
| u1–u4, v1–v4, w1–w4 | `compose_gamelan_reorchestrated.py`, `_piano.py`, `_fx_variations.py` | re-orchestrated gendhing, piano-only gamelan, glitch/FX gamelan |
| x1–x5, y1–y4 | `compose_club_techno_house.py`, `compose_hard_techno_breaks.py` | hard techno, Detroit, tech house; hard techno × breakcore |

Each composer builds timed events in Python and writes a SuperCollider `Score`. `scsynth -N` then renders it non-realtime, and Python masters it to WAV + 320k MP3. To make a new track, add an entry to a composer's track table under a new id. The `Kit` voices in `compose_claude_worlds.py` (samples, break slices, sub, stabs, pads, impacts, sweeps, rack automation) are the building blocks.

### Turn a cue into a full song or a loop (song mode)

Every composer writes a short, complete cue: intro, a drop, a breakdown and build, a peak, an ending. Song mode cuts that cue into its own sections and re-sequences them into music of any length. It re-renders event by event, never splicing audio. Effect states carry over correctly between sections, crashes land only on phrase starts, and per-section stem moves give drums-only intros or no-drum breakdowns.

```bash
uv run engines/sc/compose_song.py cl25                       # radio edit, ~2:30
uv run engines/sc/compose_song.py cl39 --form full           # ~3:00, longer breakdown + second break + peak
uv run engines/sc/compose_song.py cl39 --form full_deep      # ~3:00, deeper breaks for pad-heavy tracks
uv run engines/sc/compose_song.py cl2 cl17 --form extended   # ~4:40, drums-only intro and outro for DJs
uv run engines/sc/compose_song.py cl33 --form loop           # seamless ~1:12 loop for games and menus
uv run engines/sc/compose_song.py cl6 --form my_form.json    # your own arrangement
uv run engines/sc/compose_song.py --forms                    # list the built-in forms
```

A form is a short JSON list of sections. Each section names a source (`intro`, `act1`, `lull`, `act3`, `ritual`, `victory`), how many 2-bar windows to play, and optional stem gains:

```json
{"name": "my_form", "accent_every": 4, "sections": [
  {"name": "intro",     "src": "intro"},
  {"name": "groove",    "src": "act1", "loops": 4,  "stems": {"music": 0.0}},
  {"name": "drop",      "src": "act1", "loops": 16},
  {"name": "breakdown", "src": "act3", "loops": 8,  "stems": {"drum": 0.0, "bass": 0.4}},
  {"name": "build",     "src": "lull"},
  {"name": "peak",      "src": ["act3", "ritual"], "loops": 16},
  {"name": "end",       "src": "victory"}
]}
```

Songs land in `renders/songs/` with a `.json` section map beside each file. Built-in forms live in `engines/sc/song/forms/` (`radio.json`, `full.json`, `full_deep.json`, `extended.json`, `loop.json`). Song mode works for cl1–cl41, and experimentally for the gamelan engines (r, s, t, w ids). See [skills/music-generation](skills/music-generation/SKILL.md) for the details and limits.

### Zero-dependency JS loop synth

```bash
npm run dnb:list
node engines/js/dnb_loop.mjs --preset 01_celestial_chimes
```

## 3. Score to picture

1. **Write a cue sheet** for your video, starting from [`tools/trailer/cues_template.json`](tools/trailer/cues_template.json). It lists the cuts that must land on a downbeat, the act structure, any hits, and where the video's own audio needs the music gone.
2. **Compose to it.** Pick a BPM that makes each cut a whole number of bars (at 160 BPM, 3.0 s = 2 bars). Then re-anchor the groove on every cut so each one lands on the sample. The cl composers show the technique: `segs160()` in `compose_claude_groove.py` and `arrange()` in `compose_claude_groove2.py`.
3. **Check sync and arc:**

```bash
uv run tools/trailer/trailer_audit.py renders/candidate_cl25.wav --cues my_cues.json   # flash punch, lull depth, silence gaps
uv run tools/audio/spectro.py renders/candidate_cl25.wav cl25.png --cues my_cues.json  # cue lines over the spectrogram
npm run studio -- --video path/to/my_video.mp4                                          # local A/B studio with the picture
```

The included composers are written to the example trailer's timeline (`tools/trailer/cues_superdemon5.json`). [skills/trailer-scoring](skills/trailer-scoring/SKILL.md) covers the full method.

## 4. Check any mix

```bash
uv run tools/audio/audit.py renders/songs/song_cl25_radio.wav   # loudness, true peak, sections, swing, dropouts, balance, "tonal"
uv run tools/audio/spectro.py renders/songs/song_cl25_radio.wav cl25.png
uv run tools/audit_renders.py t1 t2 t3 t4                       # 6-band balance, mono compatibility and swing for a batch
```

"Tonal" flags persistent narrow peaks between 1.2 and 9 kHz: stray chimes, buzz, FM chatter. Clean drum and bass mixes stay at or under 0.05. Pads and gamelan score higher by nature, so compare versions.

---

## Repository layout

```text
rihwan_house/
├── engines/
│   ├── sc/                         # SuperCollider composers (Python -> Score -> scsynth -N -> master)
│   │   ├── compose_claude_*.py     # cl1–cl41 cue-locked line
│   │   ├── compose_gamelan_*.py    # gamelan engines (R/S/T/U/V/W)
│   │   ├── compose_sc_modular.py, compose_club_techno_house.py, compose_hard_techno_breaks.py
│   │   ├── compose_song.py + song/ # song mode: capture, arranger, forms, song master
│   │   └── compose_claude_final.py + claude_final/   # "final" renders: no synced chimes, loudness-matched
│   └── js/                         # zero-dependency JS synths and DSP
├── tools/
│   ├── rig/                        # Linux rig setup, doctor, required-samples list
│   ├── audio/                      # audit + spectrogram for any render
│   ├── trailer/                    # cue sheets (template + example) and the picture-sync audit
│   └── audit_renders.py, stage_promo.py, analyze_reference.py
├── studio/                         # local A/B listening studio with video (Node, offline)
├── skills/                         # agent skills: music-generation, trailer-scoring
├── examples/                       # example scores (MP3) + reference acoustic profiles
├── docs/                           # rig, gamelan, history, example-project notes
├── renders/                        # (gitignored) your renders
└── vendor/sc/                      # (gitignored) portable SuperCollider + samples
```

## Example project: the *Superdemon 5.0* kinetic trailer

The repo grew out of scoring a 36.6 s game trailer, and that project ships as a worked example:
- **[`examples/scores/`](examples/scores/README.md):** 15 finished scores for it (MP3), with their styles and engines.
- **`tools/trailer/cues_superdemon5.json`:** the cue sheet.
- **`compose_claude_final.py`:** renders those finals with the pitched hits on the ritual and victory removed, and the music fading to digital silence where the game's own chime plays.
- **[docs/PROMO_STAGING.md](docs/PROMO_STAGING.md)** and **`tools/stage_promo.py`:** show how chosen tracks were staged and muxed against the video.

## Documentation

- **[docs/SUPERCOLLIDER_RIG.md](docs/SUPERCOLLIDER_RIG.md):** the portable SuperCollider + `mi-UGens` + `sc3-plugins` setup and NRT rendering lessons.
- **[docs/GAMELAN_KARAWITAN.md](docs/GAMELAN_KARAWITAN.md):** the 181-key Javanese gamelan library, *sléndro*/*pélog* tuning and *gendhing* forms.
- **[docs/HISTORY.md](docs/HISTORY.md):** how the engines evolved, what worked and what didn't.
- **[skills/music-generation](skills/music-generation/SKILL.md)** and **[skills/trailer-scoring](skills/trailer-scoring/SKILL.md):** the workflows, step by step.

## Credits & licensing

- **Code:** MIT License, see [LICENSE](LICENSE).
- **Javanese gamelan sample bank:** recorded by **Digitopia / Casa da Música (Porto)**, [`CDM-GAMELAN-SAMPLE-LIBRARY`](https://github.com/Digitopia/CDM-GAMELAN-SAMPLE-LIBRARY) (Artistic License 2.0).
- **DSP:** [SuperCollider](https://supercollider.github.io/), [sc3-plugins](https://github.com/supercollider/sc3-plugins), and Volker Böhm's port of Émilie Gillet's [Mutable Instruments `mi-UGens`](https://github.com/v7b1/mi-UGens).
- The example scores contain sampled breakbeats; they are shared as examples of the engines, not as cleared releases.
