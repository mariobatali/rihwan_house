# Superdemon 5.0 Promo Side-Project & Staging Guide

`rihwan_house` treats the *Superdemon 5.0* kinetic trailer as an external, optional video target so the music repository stays clean and reusable for any future composition, album, or trailer.

## Trailer Source & Cue Sheet

- **Master Video:** `../superdemon_all/promo/5.0/superdemon_5.0_trailer_kinetic_1080p60.mp4` (`36.567 s` video / `36.571 s` audio, Key of A minor game SFX)
- **Original Cue Sheet:** `../superdemon_all/promo/5.0/TRAILER_KINETIC_TIMINGS.md`

### Key Frame Landmarks

| Time | Trailer Event | Musical Role (Gendhing / Kinetic Arc) |
| :--- | :--- | :--- |
| `0.850 s` | Sigil appears | Opening soft *Gong Ageng* breath & solo *Buka* begins |
| `2.500–4.467 s` | Blackout tension | *Buka* acceleration + *Kendang* / reverse-snare pickup |
| `4.467 s` | **Flash #1** (+2 Nuke) | **Act I Drop** — First colossal *Gong Ageng* + full ensemble + breaks |
| `7.667 s` / `10.667 s` | **Flash #2 & #3** | Act I *Gongan* cycle peaks |
| `13.667–17.367 s` | **Dark Bastion Lull** | **Act II *Wayang Patetan*** (~10–13 dB drop) → *Kendang* inhale (`~15.8 s`) |
| `17.367 s` | **Flash #4** (+3 Mega-Kill) | **Act III Drop** — *Srepegan* / *Sampakan* full-throttle climax |
| `20.367 / 23.567 / 26.767 s` | **Flashes #5, #6, #7** | Peak Breakcore / Jungle *Imbal* & *Sekaran* momentum |
| `28.367, 28.733, 29.050, 29.417 s` | **4 Ritual Nodes** | Decelerating ***Suwuk*** cadence + rising snare drill |
| `29.817 s` | **Flash #8 · Victory** | Final colossal ***Gong Ageng*** + *sèlèh* landing |
| `30.367–36.567 s` | **Title Outro + Sanctus Chimes** | Organic fade to **exact digital silence (`-240 dB`) by `33.9 s`** so the game's 6.2 s Sanctus Victory Chime rings unobstructed |

---

## Staging Chosen Tracks into Promo Materials

Whenever you pick favorite candidate(s) in the A/B Studio (`http://127.0.0.1:4173/`), run `tools/stage_promo.py` to copy lossless WAV + 320k MP3 + a `STAGED_TRACKS.md` manifest cleanly into `../superdemon_all/promo/5.0/staged/`:

```bash
# Stage audio files only (WAV + MP3 + STAGED_TRACKS.md)
uv run tools/stage_promo.py t1 t4 s2

# Stage audio AND mux ready-to-share 1080p60 MP4 previews with trailer SFX!
uv run tools/stage_promo.py t1 t4 --mux --music-vol 0.85 --sfx-vol 0.62
```

This keeps `superdemon_4` completely clean (zero untracked audio/SC bloat in the game repo) and puts only the final curated deliverables into `superdemon_all/promo/5.0/staged/`.
