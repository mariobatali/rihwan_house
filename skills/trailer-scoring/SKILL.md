---
name: trailer-scoring
description: Score a trailer, teaser or any video to its cuts with the rihwan_house SuperCollider toolkit: write a cue sheet, compose cue-locked music, keep the video's audio gaps clear, and check sync, arc and loudness.
---

# Scoring to picture with rihwan_house

Use this skill when music has to land on a video's cuts: a game or film trailer, a teaser, a promo, an in-game cinematic. It builds on `skills/music-generation/SKILL.md`, which covers the rig, the engines, song mode, mastering and general QA. Read that one first.

## 1. Write the cue sheet first

Step through the video frame by frame and fill in a cue sheet, starting from `tools/trailer/cues_template.json`.

| Field | What goes in it |
|---|---|
| `flashes` | cuts or hits that must land on a downbeat |
| `structure` | where the intro, acts, lull (breakdown + build), optional ritual and final hit sit, plus `loop` (seconds per repeating window) and `landing` (seconds kept after the final hit). Song mode cuts scores by this block, so a cue written to it can later become a full song. |
| `sections` | the windows the audits measure. `act1`, `lull` and `act3` drive the arc checks; add `outro` and `silence` if the music must clear out. |
| `nodes`, `victory` | moments where a pitched hit would sound on-the-nose and should be checked |
| `silence_from` | where the video's own audio (a jingle, a logo sting, dialogue) needs the music gone |

`tools/trailer/cues_superdemon5.json` is a complete example for a 36.6 s game trailer: seven flashes, a breakdown, four ritual hits and a title card. The included composers are written to that timeline.

## 2. Compose to it

- **Grid.** Pick a BPM that turns the typical cut length into whole bars. At 160 BPM a 3.0 s cut is exactly 2 bars, so every flash is a downbeat. Cuts a little longer (3.2 s) get a two-sixteenth pickup into the next flash.
- **Cut-locking.** Re-anchor the groove on every cut rather than running one grid through an act, and every flash lands to the sample. The cl composers show how: `segs160()` in `compose_claude_groove.py` and `arrange()` in `compose_claude_groove2.py` turn the cut list into 2-bar segments plus pickups. The gamelan engines run one grid per act; their flashes drift 17–44 ms with weak transients, which is audible.
- **Retargeting.** The included composers take their timeline from the constants at the top of `compose_claude_sigil.py` (`T_DROP1`, `T_BASTION`, `T_DROP2`, `T_VICTORY` and the rest; the act lists are in `compose_claude_worlds.py`). For a new video, either copy a composer and change those constants, which works when the new cuts are also about 2 bars long, or write a new composer from the `Kit` voices that loops over your cue sheet's `flashes`.
- **Arc that works:**
  - a sparse intro under the logo;
  - the first drop on flash 1;
  - a lull 10–13 dB under the peak (about 9 dB reads as too shallow);
  - the peak in the last act;
  - the groove carried through any ritual or build-up hits;
  - a clean final hit (impact, kick, chord, pad, sub);
  - a fade to exact digital silence wherever the video's own audio needs the space.
- **Avoid on-the-nose sync:** no pitched notes stabbing each ritual hit, and no bell cascade on the final hit. Let the song's own groove carry those moments.

## 3. Finals

`python engines/sc/compose_claude_final.py [ids…]` is the finals pipeline for the example set:
- It re-renders with `FINAL_ENDING`: the ritual carries the groove and the chime lines are skipped.
- `engines/sc/claude_final/claude_final_master.py` then matches loudness to −12 LUFS with a 4×-oversampled −1 dBTP limiter (20 ms release) and keeps exact silence after the silence point.
- `RIHWAN_FINAL_MASTER_ONLY=1` re-masters without re-rendering.
- The gamelan tracks are finalized through generated copies (`claude_final/make_gamelan_final_copies.py`, which asserts every edit), so the original engines stay untouched.

Use it as the template for your own finals step.

## 4. Check sync, arc and gaps

```bash
python tools/trailer/trailer_audit.py renders/<a>.wav renders/<b>.wav --cues my_cues.json
python tools/audio/spectro.py renders/<a>.wav a.png --cues my_cues.json
```

| Check | Target |
|---|---|
| True peak | ≤ −1.0 dBTP. Hard clips in the composers make inter-sample overs of up to +2.3 dBTP, so finals always go through the true-peak limiter. |
| Loudness | −12 LUFS ±0.3 across a set, so comparing them is fair |
| Swing (peak act − lull) | 10–13 dB |
| Silence | below −90 dB after `silence_from` (the audit prints −240 for true digital zero) |
| Flash punch | clearly positive (+6 dB or more) at every flash on cut-locked tracks |
| Tonal | ≤ 0.05 for drum, bass and pad mixes. Compare versions for pad-heavy or gamelan tracks. |
| Pitched hits on `nodes` / `victory` | should fall after removing synced chimes; compare against the earlier render |

In the spectrogram, cue lines should sit on the hits, and nothing narrow and bright should float above 2 kHz between them.

## 5. Listen against the picture

`npm run studio -- --video path/to/video.mp4` starts the local A/B studio (`http://127.0.0.1:4173`). It plays two candidates against the video with instant switching, music and game-sound levels, and a cue timeline. It reads candidates from `studio/candidates_manifest.json` plus any `*manifest*.json` in a `handoff_claude/` folder. Each entry has `id`, `badge`, `title`, `group`, `meta`, `desc`, `file` (a name under `renders/`), `dur`, `swingDb` and `wave` (120 peak values normalised to 1). Press **Rescan** after adding renders.

## 6. Beyond the video

Once a cue is chosen, song mode turns it into a release-length track or a loop without rewriting anything: `python engines/sc/compose_song.py <id> --form radio --cues my_cues.json`. See the music-generation skill.

## Gotchas

- The rig and SuperCollider gotchas are in the music-generation skill.
- Keep the music digitally silent wherever the video's own audio needs the room. Fade before it, and check it with the audit.
- Composers that re-anchor per act rather than per cut drift on irregular cuts. Check the flash punch before choosing one.
