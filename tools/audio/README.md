# audio: checks for any render

| File | What it does |
|---|---|
| `audit.py` | Loudness, true peak, clipping, stereo, band balance and the high "interjection" detector for any WAV. With a section map (the `.json` that `compose_song.py` writes beside each song, picked up automatically) it adds per-section levels, the peak-vs-breakdown swing, dropouts, and the seam check for loops. |
| `spectro.py` | Spectrogram + level lane with section or cue lines drawn on top. |
| `measure.py` | The shared measurements, also used by `tools/trailer/trailer_audit.py`. |

```bash
python tools/audio/audit.py renders/songs/song_cl25_radio.wav
python tools/audio/spectro.py renders/songs/song_cl25_radio.wav cl25.png
```
