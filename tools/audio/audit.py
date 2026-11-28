#!/usr/bin/env python3
"""Audit rendered music: loudness, true peak, section levels, balance, stereo, dropouts and "interjections".

    python tools/audio/audit.py renders/songs/song_cl25_radio.wav          # uses the .json section map beside it
    python tools/audio/audit.py a.wav b.wav --cues sections.json --json out.json

Works on any WAV.  With a section map (a song's .json from compose_song.py, or a trailer cue sheet) it also
reports every section's level, the peak-vs-quietest swing and per-section dropouts.  For trailer cues use
tools/trailer/trailer_audit.py, which adds flash punch, the ritual-node chime check and the silence gap.

  tonal     share of frames with a persistent narrow peak 1.2-9 kHz: clean drum/bass mixes sit at <= 0.05;
            sustained pads and gamelan score higher by nature, so compare versions rather than read it alone
  dropouts  0.5 s blocks inside the music more than 30 dB below the loudest section (unintended holes)
  seam      for loops: level difference between the first and last second, and the sample step at the wrap
Needs: numpy scipy soundfile pyloudnorm
"""
import argparse, json, os, sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from measure import BAND_NAMES, bands, load, lufs, rms_db, tonal_frac, true_peak  # noqa: E402


def sidecar(path):
    p = os.path.splitext(path)[0] + ".json"
    return json.load(open(p, encoding="utf-8")) if os.path.exists(p) else None


def audit(path, cues=None):
    y, sr, m = load(path)
    dur = len(m) / sr
    cues = cues or sidecar(path)
    end = (cues or {}).get("outro_end", dur)
    d = {"file": os.path.basename(path), "seconds": round(dur, 2), "lufs": round(lufs(y[: int(end * sr)], sr), 1),
         "truePeak": round(true_peak(y), 2), "clipped": int((np.abs(y) >= 0.999).sum())}
    secs = (cues or {}).get("sections") or {}
    if secs:
        lv = {k: round(rms_db(m[int(a * sr):int(b * sr)]), 1) for k, (a, b) in secs.items() if b > a}
        loud_name = max(lv, key=lv.get)
        a, b = secs[loud_name]
        ref = lv[loud_name]
        body = {k: v for k, v in lv.items() if k not in ("intro", "end") and k != loud_name}
        d.update(sections=lv, loudest=loud_name, swing=round(ref - min(body.values()), 1) if body else None)
        holes = {}
        for k, (sa, sb) in secs.items():
            blocks = [rms_db(m[i:i + sr // 2]) for i in range(int(sa * sr), int(sb * sr) - sr // 2, sr // 2)]
            n = sum(1 for v in blocks if v < ref - 30)
            if n and k not in ("end",):
                holes[k] = n
        d["dropouts"] = holes
    else:
        hop = sr // 2
        e = np.array([rms_db(m[i:i + hop]) for i in range(0, len(m) - hop, hop)])
        i = int(np.argmax(np.convolve(e, np.ones(10) / 10, mode="valid")))
        a, b = i * 0.5, i * 0.5 + 5.0
        ref = rms_db(m[int(a * sr):int(b * sr)])
    seg = y[int(a * sr):int(b * sr)]
    d["corr"] = round(float(np.corrcoef(seg[:, 0], seg[:, 1])[0, 1]), 2)
    d["bands"] = dict(zip(BAND_NAMES, bands(seg.mean(1), sr, ref)))
    t0 = min(4.4, dur * 0.1)
    d["tonal"], d["tonalHz"] = tonal_frac(m, sr, t0, end)
    d["tonal"] = round(d["tonal"], 3)
    if (cues or {}).get("loop"):
        k = int(1.0 * sr)
        d["seam"] = {"levelJumpDb": round(rms_db(m[:k]) - rms_db(m[-k:]), 1),
                     "sampleStep": round(float(np.abs(y[0] - y[-1]).max()), 4)}
    return d


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("wavs", nargs="+")
    ap.add_argument("--cues", help="section map JSON (default: the .json beside each WAV, if any)")
    ap.add_argument("--json", help="also write all results to this JSON file")
    a = ap.parse_args()
    cues = json.load(open(a.cues, encoding="utf-8")) if a.cues else None
    res = [audit(p, cues) for p in a.wavs]
    for d in res:
        m, s = divmod(d["seconds"], 60)
        print(f"== {d['file']}  {int(m)}:{s:04.1f}")
        print(f"   LUFS {d['lufs']}  TP {d['truePeak']} dBTP  clipped {d['clipped']}  corr {d['corr']:+.2f}  "
              f"tonal {d['tonal']} {d['tonalHz']}")
        if "sections" in d:
            print("   sections " + "  ".join(f"{k} {v}" for k, v in d["sections"].items()))
            print(f"   loudest {d['loudest']}  swing {d['swing']} dB  dropouts {d['dropouts'] or 'none'}")
        print("   bands vs loudest " + " ".join(f"{k} {v:+.1f}" for k, v in d["bands"].items()))
        if "seam" in d:
            print(f"   loop seam {d['seam']}")
    if a.json:
        json.dump(res, open(a.json, "w"), indent=1)


if __name__ == "__main__":
    sys.exit(main())
