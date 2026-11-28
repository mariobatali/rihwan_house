# Rihwan House — Creative & Technical R&D History

This document preserves the full institutional memory of how `rihwan_house` evolved across **74 rendered candidates** — capturing what sounded genuinely magical, what fell flat, and why the architecture shifted from pure JavaScript DSP to **SuperCollider + Mutable Instruments Eurorack C++ + real acoustic recordings + authentic Javanese *karawitan***.

---

## Phase 1: Pure-JS Synthesis & Early Magic (`3_v1..v4`, `D1–D8`, `E–K`)

- **Starting point:** Zero-dependency Node.js synthesizer (`dnb_loop.mjs`, `theory.mjs`, `compose_promo.mjs`) targeting the 36.57 s *Superdemon 5.0* kinetic trailer in Key of A minor.
- **What made the earliest fallbacks work:**
  - Clear emotional arc matching the trailer: moody opening void → kinetic Act I drop → dramatic **Dark Bastion lull** (~11–13 dB drop in energy) → ecstatic Act III double-drop → clean fade into exact silence (`31.2s → 33.9s`) for the 6.2 s Sanctus Victory Chime outro.
  - Simple, confident rhythmic pockets and sustained harmonic wash rather than frantic note-by-note melodies.
- **Where pure-JS iterations drifted off-track:**
  - Adding too many busy melodic arpeggios and brittle plucked synths made tracks feel "plucky" and cluttered instead of fluid, liquid, and enveloping ("wet" = lush smeared room/shoegaze/reverb atmosphere, NOT resonant acid squelch or busy plucks).

---

## Phase 2: Reference-Guided Spectral Studies (`L1–L4` & `P1–P4`)

We studied two real-world kinetic electronic references by ear and via 6-band librosa FFT + stereo correlation analysis:

| Reference Track | Tempo / Feel | Peak Spectral Profile (6-Band) | Mono Corr | Key Musical Takeaways |
| :--- | :--- | :--- | ---: | :--- |
| **Vitesse X — *"Eternal"*** (`L1–L4`) | ~155 BPM Shoegaze D&B | `Sub -3.3 · Bass -9.1 · LoM -7.6 · Mid -8.3 · Pres -13.1 · Air -14.7` | `+0.76` | Pre-fuzz room smear into velvet shoegaze guitar wall; whispered dream-pop vocal haze; restraint over busy plucks |
| **Vitesse X — *"Us Ephemeral"*** (`P1–P4`) | ~140 BPM 90s Rave-Break | `Sub -4.2 · Bass -6.5 · LoM -9.3 · Mid -7.4 · Pres -11.3 · Air -17.5` | `+0.80` | Deep `80–180 Hz` bass body (cuts through phone speakers!), scooped `200–500 Hz` low-mids, kinetic 90s rave breaks + euphoric 4×4 Act III lift |

**Core Mixing Lessons Learned (and kept ever since):**
1. **Mono compatibility (`Corr +0.72 to +0.86`):** Overly wide stereo washes collapse on laptop/phone speakers; M/S width control keeps mixes lush *and* mono-solid.
2. **Low-mid discipline (`200–500 Hz` scoop `-2.4 to -3.4 dB`):** Clears boxiness so sub-bass, midrange melodies/bronze, and breakbeat transients never fight.
3. **Always audition by ear AND verify by FFT:** Numbers catch spectral drift and silent-outro leaks (`Out34 = -240.0 dB`); ear auditioning catches unnatural timbres (like nasal bowed synths or rigid synthetic drums) that FFT averages hide.

---

## Phase 3: The Breakthrough — Portable SuperCollider + Eurorack + Real Audio (`Q1–Q4`)

- **The Honest Diagnosis:** Writing handcrafted JS `Float64Array` loops could match FFT targets, but synthetic JS drums still felt slightly square/rigid and JS reverbs/pads couldn't match studio hardware acoustics.
- **The Solution (Path B):** Built a completely self-contained portable rig inside `vendor/sc/`:
  - **SuperCollider `3.14.1`** NRT synthesis (`sclang` → binary `.osc` → `scsynth -N`), ~15 s to render 4 full tracks in parallel.
  - **Mutable Instruments Eurorack C++ firmware (`mi-UGens`)**: `MiClouds` (granular shimmer & Mode 3 FFT spectral blur), `MiRings`, `MiElements`, `MiPlaits`, `MiRipples` (Roland SH-101/Juno analog filter).
  - **`sc3-plugins`**: Eventide-inspired `JPverb` and `Greyhole`.
  - **Real recorded live-drummer acoustic breaks** (`AMEN`, `RawCln`, `Sidestick`, `BllStmp`, `Plead`), real stereo electric guitars + FFT Paulstretch clouds, real 909 kick, and stereo room claps.
- **Result (`Q1–Q4`):** Immediate leap in acoustic realism, groove pocket, and depth. Confirmed as the permanent synthesis foundation going forward.

---

## Phase 4: Javanese Gamelan — From Instrumentation (`R1–R4`) to Real *Gendhing* (`S1–S4`) to Dark Cavern Breakcore (`T1–T4`)

### 4A. Gamelan Instrumentation Fusion (`R1–R4`)
- Downloaded initial Casa da Música Javanese Gamelan samples (*Gong Ageng*, *Kempul*, *Gendèr*, *Bonang*, *Saron*, *Kenong*, *Gambang*, *Kendang*) and implemented constant-Hz **paired-*ombak* stereo detuning** (`+4.5–6.5 Hz`) over A *Pélog* / A *Sléndro* chord progressions (`R1` Pélog Amen, `R2` Sléndro Sub-Rave, `R3` Keraton Spectral, `R4` 7/4 Drift).
- **Crucial User Feedback:** *"this is good but i meant more like an actual javanese gamelan song with dnb elements not just the instrumentation."*

### 4B. Authentic 181-Key Javanese *Gendhing* Songs (`S1–S4`)
- Fetched the **full 181-key multi-pitched Casa da Música orchestra** (every *Sléndro* `1, 2, 3, 5, 6` and *Pélog* `1..7` bronze bar/kettle/gong recorded individually!).
- Discovered Casa da Música's orchestra is naturally tuned to ***tumbuk nem* (`6` ≈ `225.4 Hz`)** — only `0.42` semitones above `A = 220 Hz`! Applying a uniform `0.976` rate calibration aligns `6` to exact `A` (`110/220/440/880 Hz`) while preserving **100% authentic Javanese *laras* intervals**!
- Replaced Western chord progressions with genuine **Javanese *Karawitan* form**:
  - Solo ***Buka*** intro → end-weighted 4-beat ***gatra*** (*sèlèh* on beat 4) → multi-speed ***irama*** stratification (*Slenthem + Demung + Saron Balungan*, *Peking* double-strikes, *Bonang Mipil/Imbal + Sekaran*, *Gendèr*, *Gambang*, *Kethuk–Kempyang–Kempul–Kenong–Gong*) → Dark Bastion ***Wayang Patetan*** → Act III ***Srepegan*** battle climax → ***Suwuk*** final *Gong Ageng*.
  - Locked D&B sub-bass and *Suling* flute directly to the **exact measured Hz** of the real bronze bars (zero microtonal clash!).
- **Round 2 Polish Catch:** Ear auditioning caught `MiElements` heavy bowing sounding slightly nasal/cat-like during the quiet *Patetan*; switching to a velvety breathy *Suling* blend (`bow: 0.30, blow: 0.62`, LPF `2.5 kHz`) fixed it completely.

### 4C. Dark Cavern *Gendhing* × Breakcore & 90s Jungle (`T1–T4`)
- Built a dedicated dark stone-temple (*Candi*) reverb + **Breakcore/Jungle chopper engine (`162–172 BPM`)**:
  - `4.0–4.4s` dark `JPverb` + dubby `Greyhole` + `MiClouds` (`-12st` sub-octave shadow or Mode 3 FFT spectral blur), **tightly sidechain-ducked by the drums** so huge cavernous tails bloom between razor-sharp hits without mud.
  - 32nd/64th-note pitch-ramped `AMEN` snare rushes, reverse-snare suction slices into *Kenong*/*Gong*, live mid-bar switching across `AMEN`/`RawCln`/`Sidestick`/`Plead`, Akai-style pitched jungle chops, and subterranean `-5st` down-tuned *Sléndro* (`6 = E`) in `T4`.

---

## Summary of Candidate Generations in `studio/candidates_manifest.json`

| Prefix | Group | Engine | Highlights |
| :--- | :--- | :--- | :--- |
| **`T1–T4`** | Dark Gendhing × Breakcore | SuperCollider + 181-key Gamelan | Midnight *Candi* cavern reverb + Breakcore/90s Jungle + subterranean `T4` |
| **`S1–S4`** | Authentic Gendhing | SuperCollider + 181-key Gamelan | Real *Lancaran*, *Srepegan*, *Ladrang Barang (7)*, *Gangsaran* × D&B |
| **`R1–R4`** | Javanese Gamelan | SuperCollider + Gamelan + Eurorack | Bronze fusion × Liquid D&B, Sub-Rave, Spectral Amen & 7/4 |
| **`Q1–Q4`** | SuperCollider Modular | SuperCollider + Eurorack + Guitars | First SC modular generation (live breaks, guitars, `MiClouds`/`MiRings`) |
| **`P1–P4`** | Rave-Break (*Us Ephemeral*) | Pure JS | 140 BPM 90s rave-break & 4×4 lift spectral study |
| **`L1–L4`** | Shoegaze D&B (*Eternal*) | Pure JS | Pre-fuzz room smear & velvet shoegaze wall study |
| **`3`, `D`–`K`, `M`, `N`** | Earlier JS Generations | Pure JS | Original fallbacks, DjRUM/Villager studies & liquid/clarity explorations |
