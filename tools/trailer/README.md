# trailer: cue sheets and picture-sync checks

| File | What it does |
|---|---|
| `cues_template.json` | Start here for your own video: cuts that must land on a downbeat, the act structure, hits, measurement windows, and where the video's own audio needs the music gone. |
| `cues_superdemon5.json` | The example trailer's cue sheet. The included composers are written to this timeline, and song mode uses it by default to find their sections. |
| `trailer_audit.py` | Measures renders against a cue sheet: loudness and true peak, section levels, lull depth, stereo, balance, flash punch, pitched hits on chosen moments, and the silence gap. |

Cue sheet fields:
- `flashes`: cuts or hits that must land on a downbeat.
- `structure`: where the intro, acts, lull, ritual and victory sit, plus `loop` (seconds per repeating window; 2 bars at 160 BPM = 3.0) and `landing` (seconds kept after the final hit). Song mode cuts scores by this block.
- `sections`: the windows the audits measure (`act1`, `lull` and `act3` drive the arc checks).
- `nodes`, `victory`: moments to check for pitched hits.
- `silence_from`: where the music must be gone.

```bash
uv run tools/trailer/trailer_audit.py renders/candidate_cl2.wav --cues tools/trailer/cues_template.json
uv run tools/audio/spectro.py renders/candidate_cl2.wav cl2.png --cues tools/trailer/cues_superdemon5.json
```
