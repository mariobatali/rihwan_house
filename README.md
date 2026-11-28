# rihwan_house

**Algorithmic & hybrid acoustic-modular music laboratory** combining **SuperCollider 3.14.1**, **Mutable Instruments Eurorack C++ firmware (`mi-UGens`)**, **Eventide-class reverbs (`sc3-plugins`: `JPverb`, `Greyhole`)**, a **181-key studio-recorded Javanese Gamelan orchestra**, **real live-drummer breakbeats**, a **zero-dependency Node.js DnB/Jungle/UKG synthesizer**, and a **zero-lag side-by-side WebAudio A/B Studio**.

Originally incubated alongside the *Superdemon 5.0* kinetic promo trailer, `rihwan_house` is now a standalone music engineering workspace where game trailers or films are mounted as optional side-project video targets (`--video <path>`).

---

## Repository Architecture

```text
rihwan_house/
├── engines/
│   ├── sc/                                 # PRIMARY ENGINE: SuperCollider + Eurorack + Real Samples
│   │   ├── compose_sc_modular.py           # Q1–Q4: Eurorack + real guitars + live breaks
│   │   ├── compose_gamelan_fusion.py       # R1–R4: Javanese bronze × Liquid D&B / Rave / 7/4
│   │   ├── compose_gamelan_gendhing.py     # S1–S4: Authentic 181-key Javanese Gendhing × D&B
│   │   └── compose_gamelan_dark_breakcore.py # T1–T4: Dark cavern Gendhing × Breakcore & 90s Jungle
│   └── js/                                 # LEGACY / ZERO-DEP JS SYNTHESIZERS
│       ├── dnb_loop.mjs                    # Seamless procedural DnB / Jungle / UKG loop synth
│       ├── compose_eternal_shoegaze.mjs    # L1–L4: Shoegaze D&B study
│       ├── compose_ephemeral_rave.mjs      # P1–P4: 90s Rave-Break study
│       └── ...                             # Full lineage of pure-JS composers & DSP modules
├── studio/
│   ├── serve_studio.mjs                    # Local HTTP 206 A/B Studio server
│   ├── ab_studio.html                      # Zero-lag WebAudio A/B switcher, waveform & cue timeline
│   └── candidates_manifest.json            # Metadata, groups, swing dB & waveforms for all 74 tracks
├── tools/
│   ├── audit_renders.py                    # 6-band FFT, L/R Mono Correlation, Swing & Silence auditor
│   ├── stage_promo.py                      # Stages chosen tracks (+ optional FFmpeg trailer mux)
│   └── analyze_reference.py                # Acoustic reference profiler (tempo, spectrum, energy)
├── docs/
│   ├── HISTORY.md                          # Complete R&D chronicle: what worked, what failed & why
│   ├── SUPERCOLLIDER_RIG.md                # Portable SC 3.14 + mi-UGens NRT pipeline & gotchas
│   ├── GAMELAN_KARAWITAN.md                # 181-key Javanese orchestra, laras tuning & gendhing forms
│   └── PROMO_STAGING.md                    # Superdemon 5.0 trailer cue sheet & staging workflow
├── examples/                               # Reference acoustic profiles
├── renders/                                # (gitignored) Rendered lossless WAV + 320k MP3 catalog
└── vendor/sc/                              # (gitignored) Portable SuperCollider + plugins + calibrated samples
```

---

## Quick Start

### 1. Launch the Side-by-Side A/B Studio
Requires **Node.js 18+**.
```bash
npm run studio
# -> http://127.0.0.1:4173/
```
Mount any custom video target (or let it auto-detect `../superdemon_all/promo/5.0/superdemon_5.0_trailer_kinetic_1080p60.mp4`):
```bash
node studio/serve_studio.mjs --port 4173 --video "path/to/your_video.mp4"
```

### 2. Render SuperCollider + Eurorack + Gamelan Tracks
Requires **Python 3.10+** (`pip install -r requirements.txt`) and the portable SuperCollider rig in `vendor/sc/` (see [docs/SUPERCOLLIDER_RIG.md](docs/SUPERCOLLIDER_RIG.md)).
```bash
# Dark cavern Javanese Gendhing x Breakcore & Jungle (T1–T4)
python engines/sc/compose_gamelan_dark_breakcore.py t1 t2 t3 t4

# Authentic 181-key Javanese Gendhing x D&B (S1–S4)
python engines/sc/compose_gamelan_gendhing.py s1 s2 s3 s4

# Javanese Gamelan Fusion (R1–R4) / Modular Eurorack (Q1–Q4)
python engines/sc/compose_gamelan_fusion.py r1 r2 r3 r4
python engines/sc/compose_sc_modular.py q1 q2 q3 q4
```

### 3. Audit Spectral Balance, Mono Compatibility & Dynamics
```bash
python tools/audit_renders.py t1 t2 t3 t4
```

### 4. Stage Winning Tracks for Superdemon 5.0 Promo Materials
Copies lossless `.wav` + `320k .mp3` + `STAGED_TRACKS.md` into `../superdemon_all/promo/5.0/staged/` (and optionally muxes a ready-to-share 1080p60 MP4 with `--mux`):
```bash
python tools/stage_promo.py t1 t4 s2 --mux
```

### 5. Legacy Zero-Dependency Pure-JS Loop Synthesizer
```bash
npm run dnb:list
node engines/js/dnb_loop.mjs --preset 01_celestial_chimes
```

---

## Documentation & Deep Dives

- **[docs/HISTORY.md](docs/HISTORY.md)** — Full creative & engineering evolution from pure-JS synthesis through shoegaze/rave studies to SuperCollider + Eurorack + authentic Javanese *karawitan* × breakcore.
- **[docs/SUPERCOLLIDER_RIG.md](docs/SUPERCOLLIDER_RIG.md)** — Exact portable SuperCollider 3.14.1 + `mi-UGens` + `sc3-plugins` architecture and hard-won NRT rendering lessons.
- **[docs/GAMELAN_KARAWITAN.md](docs/GAMELAN_KARAWITAN.md)** — How we use Casa da Música's 181-key real Javanese Gamelan library with genuine *Sléndro*/*Pélog* *laras* tuning and authentic *gendhing* structures.
- **[docs/PROMO_STAGING.md](docs/PROMO_STAGING.md)** — Cue sheet, Sanctus Victory Chime constraints, and staging workflow for *Superdemon 5.0*.

## Credits & Licensing

- **Code:** MIT License.
- **Javanese Gamelan Sample Bank:** Recorded by **Digitopia / Casa da Música (Porto)** — [`CDM-GAMELAN-SAMPLE-LIBRARY`](https://github.com/Digitopia/CDM-GAMELAN-SAMPLE-LIBRARY) (Artistic License 2.0).
- **DSP Extensions:** [SuperCollider](https://supercollider.github.io/), [sc3-plugins](https://github.com/supercollider/sc3-plugins), and Volker Böhm's port of Émilie Gillet's [Mutable Instruments `mi-UGens`](https://github.com/v7b1/mi-UGens).
