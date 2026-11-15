# rihwan_house

Offline procedural **Drum & Bass / Jungle / UK Garage / Ambient** seamless-loop synthesizer written in zero-dependency Node.js, paired with a Python acoustic reference profiler (`analyze_reference.py`).

## What It Does

- **Pure-synthesis stereo WAV output (`dnb_loop.mjs`)**: Generates 44.1 kHz 16-bit PCM WAV loops with `smpl` seamless loop metadata, multi-pass tail wrapping, and `-1.0 dBFS` tape ceiling normalization using zero external JS packages or audio samples.
- **Reference soundfont & structure profiling (`analyze_reference.py`)**: Analyzes a local audio file or URL (`yt-dlp` + `ffmpeg` inside an auto-cleaned temporary folder deleted immediately after extraction) into an acoustic `.profile.json`. It **never** copies melodies, slices, or MIDI notes—only aggregate descriptors (tempo, swing, spectral band balance, M/S stereo width, tonal chroma mood/extensions, and a 16-bin energy curve).
- **DSP & Musical Architecture**:
  - **13 harmonic progressions** (`liquid_uplift`, `bukem_jazz`, `bukem_floating`, `s950_chromatic`, `dream_breakcore`, `celestial_nostalgia`, `tokyopill_melancholy`, `halcyon_drift`, `vespers_cluster`, `dark_phrygian`, `ukg_soul`, `tech_pedal`, `tritone_aggro`) with common-tone chord voice leading and Key-of-A default alignment (`--key-offset` to transpose).
  - **7 drum break kits** (`twostep`, `amen`, `apache`, `think`, `techstep`, `halftime`, `ukg`), **3 kick flavors**, and **4 snare tones** routed through a coupled wooden membrane resonator, shared 6-tap drum room, parallel glue compressor, and optional S950 ZOH grit.
  - **Voices & FX**: Rhodes EP, hardware-blended string/hollow pads, formant-morphed choir & choir blips, dream pluck/lead, FM bells, crystal chimes, ethereal flute, M1 organ/reese/neuro/sub bass engines, loop-locked stereo BBD chorus, ping-pong delay, and high-damped Freeverb.

## Quick Start (Synthesis)

Requires **Node.js 18+**. No `npm install` needed.

```bash
# List all 10 built-in style presets
node dnb_loop.mjs --list-presets

# Render a built-in preset
node dnb_loop.mjs --preset 01_celestial_chimes

# Render all 10 presets into ./renders/variants/
node dnb_loop.mjs --all-variants

# Render from one of the included YouTube-scraped acoustic profiles
node dnb_loop.mjs --profile examples/12___World3_Main____CICADAMATA__Demo_Disc_OST.profile.json
node dnb_loop.mjs --profile examples/Tokyopill_-_M_e_t_a_d_a_t_a.profile.json
```

By default, standalone clones write `.wav` and `.profile.json` outputs into `./renders/` (gitignored). Pass `--out <file.wav>` or `--outdir <dir>` to override. When embedded inside a host repo at `tools/music/` alongside `../../other_resources/`, outputs default to `../../other_resources/music/`.

## Reference Profiler (Optional Python Pipeline)

Requires **Python 3.10+**, `ffmpeg` on `PATH`, and packages in `requirements.txt`:

```bash
pip install -r requirements.txt

# Analyze a local track or YouTube URL into a .profile.json and render immediately
python analyze_reference.py "<url_or_audio_file>" --use-custom-form --render

# Preserve the reference's detected tonic instead of aligning to Key of A
python analyze_reference.py "<url_or_audio_file>" --keep-key --render
```

## Included Presets

- `01_celestial_chimes` — Airy ambient drift, Rhodes mist & crystal harp (`160 BPM`)
- `02_seraphim_liquid` — Bukem jazzy 9ths, Think shuffle & ethereal flute (`176 BPM`)
- `03_vespers_halo_step` — Hollow band clusters, sung blips & two-step (`168 BPM`)
- `04_velvet_2step_ukg` — Swung 2-step garage, Rhodes stabs & M1 organ (`132 BPM`)
- `05_nocturne_garage_dub` — Dark 2-step, sparse dub chords & sub (`136 BPM`)
- `06_mist_amen_jungle` — Apache/bongo jungle, warm strings & ethereal flute (`160 BPM`)
- `07_catacomb_jungle` — Phrygian clusters, chopped Amen, dub & reese (`168 BPM`)
- `08_shadow_roller` — Techstep stepper, FM neuro bass & cold bells (`176 BPM`)
- `09_crucible_breakcore_jungle` — Double-drop Amen tearout, FM neuro & dark blips (`176 BPM`)
- `10_overdrive_warden_jungle` — 180 BPM double-drop warpath, neuro FM & shimmer (`180 BPM`)

## Included Reference Examples (`examples/`)

- `examples/12___World3_Main____CICADAMATA__Demo_Disc_OST.profile.json` — Scraped acoustic profile from `12. "World3_Main" | CICADAMATA" Demo Disc OST` (`175 BPM`, `bukem_jazz`, `amen`, `rhodes_pad`, `dream_pluck`, `double_drop` energy curve).
- `examples/Tokyopill_-_M_e_t_a_d_a_t_a.profile.json` — Scraped acoustic profile from `Tokyopill - M e t a d a t a` (`179 BPM`, `bukem_jazz`, `think`, `lush_saw`, `ethereal_flute`).
