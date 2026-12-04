# Portable SuperCollider + Eurorack Rig (`SC_HOME` + `vendor/sc/`)

`rihwan_house` runs a 100% self-contained, zero-global-install SuperCollider Non-Real-Time (NRT) rendering pipeline.

On Windows, point `SC_HOME` at a portable SuperCollider root containing `core/SuperCollider`, `ext/`, and `sclang_conf.yaml` (falls back to `vendor/sc/` when `SC_HOME` is unset). Project sample libraries and scratch directories (`samples/`, `prep/`, `work/`) stay in `vendor/sc/`.

## Directory Layout (gitignored)

```text
$SC_HOME/                       # Portable SuperCollider root (falls back to vendor/sc/)
├── core/SuperCollider/         # Portable SuperCollider 3.14.1 Win64 (sclang.exe, scsynth.exe, plugins/)
├── ext/
│   ├── SC3plugins/             # sc3-plugins 3.14.1 (JPverb, Greyhole, NHHall, OteyPiano, etc.)
│   └── mi-UGens/               # v0.0.9 Mutable Instruments C++ UGens (MiClouds, MiRings, MiElements, MiPlaits, MiRipples, MiBraids, MiVerb)
└── sclang_conf.yaml            # Tells sclang where ext/SC3plugins and ext/mi-UGens live

vendor/sc/                      # Project samples and scratch (RIHWAN_VENDOR_SC / RIHWAN_WORK)
├── samples/                    # Raw downloaded source recordings (breaks, guitars, 181-key Casa da Música Gamelan)
├── prep/                       # 44.1 kHz trimmed, peak-normalized WAVs + sample_meta.json + gamelan_full_meta.json + FFT Paulstretch clouds
└── work/                       # Temporary .scd / .osc / _raw.wav files generated during renders (safe to delete anytime)
```

## Two-Step NRT Rendering Recipe

Each Python composer in `engines/sc/` renders up to 4 tracks in parallel (~15–20 s total):

1. **Generate `.scd` & compile binary OSC score via `sclang.exe`:**
   ```bash
   vendor/sc/core/SuperCollider/sclang.exe -l vendor/sc/sclang_conf.yaml vendor/sc/work/<id>.scd
   ```
   The script serializes all SynthDefs, buffer loads (`\b_allocRead`), mixer/FX rack, and timed note/chop events via `Score(scoreList.asArray).write(oscPath); 0.exit;`.

2. **Render 32-bit float stereo WAV via `scsynth.exe -N`:**
   ```bash
   vendor/sc/core/SuperCollider/scsynth.exe -N <score.osc> _ <raw.wav> 44100 WAV float -o 2 -m 262144 -w 1024 -U "<plugins>;<SC3plugins>;<mi-UGens>"
   ```

3. **64-bit Python Mastering & 320 kbps MP3 Encoding:**
   Applies transparent biquad EQ sculpting, Act III RMS target normalization (`-10.6 to -10.8 dBFS`), 5 ms lookahead true-peak limiting (`-0.8 dBFS` ceiling), exact outro silence gating (`>33.9 s`), writes 16-bit PCM `renders/candidate_<id>.wav`, and encodes `renders/candidate_<id>.mp3` via `imageio_ffmpeg`.

---

## Hard-Won SuperCollider Gotchas (Never Repeat These!)

1. **Always pass `-m 262144 -w 1024` to `scsynth -N`:**
   Default RT memory (`-m 8192` = 8 MB) causes silent access violations (`rc=3221225477` / `0xC0000005`) when instantiating `MiClouds`, `MiRings`, `JPverb`, and `Greyhole` together. `262144` (256 MB) eliminates it completely (`sc_rc=0`).
2. **Use `Score(...).write(oscPath)`, NEVER `Score.saveToFile`:**
   `saveToFile` writes human-readable text, which fails in `scsynth -N` with `OSC packet too long`. `Score.write` writes binary OSC.
3. **Prevent `sclang` from hanging in REPL mode:**
   - Pass `stdin=subprocess.DEVNULL` from Python.
   - Wrap the entire `.scd` script in `try { ... 0.exit; } { |err| err.reportError; 1.exit; };`.
   - Put **all `var` declarations at the very top** of every block before any executable statement.
4. **SuperCollider evaluates binary operators strictly left-to-right:**
   `a + b * c` means `(a + b) * c`, NOT `a + (b * c)`. Always parenthesize arithmetic explicitly!
5. **`MiClouds` reverb parameter is `rvb:`** (not `rvbgain:`).
6. **Use private audio buses (`4` dry music, `10` wet FX, `20` bass, `30` drums, `32` drum room):**
   Only the master rack node (`Group 20`, after `Group 10`) writes to Hardware Bus `0, 1`, and we explicitly free `Group 10` (`[\g_freeAll, 10]`) and node `100` (`[\n_free, 100]`) right before `[\c_set, 0, 0]`.
7. **Sidechain-duck the wet reverb bus independently of dry instruments:**
   In `candiRack` (`compose_gamelan_dark_breakcore.py`), ducking the `4.0–4.4 s` `JPverb`/`Greyhole`/`MiClouds` return (`duckWetDepth=0.54`) off drum transients lets huge dark cavern tails bloom between Breakcore hits while keeping transients razor-sharp.
