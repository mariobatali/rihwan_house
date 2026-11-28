#!/usr/bin/env python3
"""Audit rendered trailer scores against a cue sheet.

    python tools/trailer/trailer_audit.py renders/candidate_cl2.wav renders/claude_final_cl2.wav
    python tools/trailer/trailer_audit.py --cues my_cues.json --json out.json a.wav b.wav

Per file it reports:
  loudness   integrated LUFS (up to the outro end) and 4x-oversampled true peak
  arc        RMS of every cue section, the act3-vs-lull swing and act3-vs-act1 lift
  silence    RMS after the outro (should be -inf / below -90 for a chime gap)
  stereo     L/R correlation over act3
  balance    six bands relative to act3 RMS (sub, bass, low-mid, mid, presence, air)
  punch      dB rise in the 35 ms after each flash / the victory vs the 35 ms before
  tonal      share of act frames with a persistent narrow peak 1.2-9 kHz ("interjection"
             detector: chimes, buzz, FM chatter, whistles). Clean drum/bass/pad mixes sit
             at <= 0.05; sustained pads and gamelan score higher by nature.
  nodes      pitched-hit prominence right after each ritual node and the victory (dB).
             Pads keep this above zero, so compare a re-cut ending against its source
             render: a clear drop means the synced chime notes are gone.
Needs: numpy scipy soundfile pyloudnorm
"""
import argparse, json, os, sys
import numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy.signal import butter, sosfilt, resample_poly

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "audio"))
from measure import BANDS, hit_pitch, rms_db, tonal_frac  # noqa: E402


def audit(path, cues):
    y, sr = sf.read(path, always_2d=True)
    if y.shape[1] == 1:
        y = np.repeat(y, 2, axis=1)
    m = y.mean(1)
    sec = cues["sections"]
    r = lambda a, b: rms_db(m[int(a * sr):int(b * sr)])
    out_end = sec.get("outro", [0, len(m) / sr])[1]
    lufs = pyln.Meter(sr).integrated_loudness(y[: int(out_end * sr)])
    tp = 20 * np.log10(np.abs(resample_poly(y, 4, 1, axis=0)).max() + 1e-12)
    dur = len(m) / sr
    rmss = {k: round(r(*v), 1) for k, v in sec.items() if v[0] < dur}
    a3 = r(*sec["act3"])
    seg = y[int(sec["act3"][0] * sr):int(sec["act3"][1] * sr)]
    bands = [round(rms_db(sosfilt(butter(4, [lo, hi], "bp", fs=sr, output="sos"), seg.mean(1))) - a3, 1) for lo, hi in BANDS]
    hits = cues.get("flashes", []) + ([cues["victory"]] if "victory" in cues else [])
    punch = [round(r(t, t + 0.035) - r(t - 0.04, t - 0.005), 0) for t in hits]
    t0 = sec.get("act1", sec["act3"])[0]
    tf, tfreq = tonal_frac(m, sr, t0, cues.get("victory", sec["act3"][1]))
    return {
        "file": os.path.basename(path), "lufs": round(float(lufs), 1), "truePeak": round(float(tp), 2),
        "rms": rmss, "swing": round(a3 - r(*sec["lull"]), 1) if "lull" in sec else None,
        "lift": round(a3 - r(*sec["act1"]), 1) if "act1" in sec else None,
        "corr": round(float(np.corrcoef(seg[:, 0], seg[:, 1])[0, 1]), 2), "bands": bands,
        "punch": punch, "tonal": round(tf, 3), "tonalHz": tfreq,
        "nodes": [round(hit_pitch(m, sr, t), 0) for t in cues.get("nodes", []) + ([cues["victory"]] if "victory" in cues else [])],
    }


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("wavs", nargs="+")
    ap.add_argument("--cues", default=os.path.join(HERE, "cues_superdemon5.json"))
    ap.add_argument("--json", help="also write all results to this JSON file")
    a = ap.parse_args()
    cues = json.load(open(a.cues))
    res = [audit(p, cues) for p in a.wavs]
    for d in res:
        print(f"== {d['file']}")
        print(f"   LUFS {d['lufs']}  TP {d['truePeak']} dBTP  swing(act3-lull) {d['swing']} dB  lift(act3-act1) {d['lift']} dB  corr {d['corr']:+.2f}")
        print("   rms  " + "  ".join(f"{k} {v}" for k, v in d["rms"].items()))
        print("   bands(sub bass lomid mid pres air vs act3) " + " ".join(f"{b:+.1f}" for b in d["bands"]))
        print(f"   punch {d['punch']}   nodes/victory pitch {d['nodes']}   tonal {d['tonal']} {d['tonalHz']}")
    if len(res) > 1:
        med = np.median([d["bands"] for d in res], axis=0)
        print("median bands", " ".join(f"{b:+.1f}" for b in med))
    if a.json:
        json.dump(res, open(a.json, "w"), indent=1)


if __name__ == "__main__":
    sys.exit(main())
