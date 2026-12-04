#!/usr/bin/env python3
"""
Song mode: turn a short cue (a score written to a timeline, like a 36 s trailer cue) into a full-length
song or a seamless loop.

The cue is rendered once, cut into the sections its cue sheet describes (intro, Act I and Act III loop
windows, breakdown + build, ritual groove, landing) and re-sequenced into a song form with stem moves and
phrase-aware accents.  Everything is re-rendered from the score; no audio is spliced.  Rules:
engines/sc/song/arrange.py.  Forms: engines/sc/song/forms/.  Cue sheet format: tools/trailer/cues_template.json.

Works for the cue-locked line (cl1-cl38) and, experimentally, the gamelan engines (r1-r4, s1-s4, t1-t4,
w1-w4; 2-bar windows on the engine's own BPM grid).

Usage:
  python engines/sc/compose_song.py cl25                      # radio form, ~2:30
  python engines/sc/compose_song.py cl25 cl2 --form extended   # ~4:40, DJ-friendly
  python engines/sc/compose_song.py cl33 --form loop           # seamless ~1:12 loop
  python engines/sc/compose_song.py cl6 --form my_form.json    # your own form
  python engines/sc/compose_song.py cl6 --cues my_cues.json    # a composer written to another timeline
  python engines/sc/compose_song.py --forms                    # list built-in forms

Output: renders/songs/song_<id>_<form>.wav/.mp3 and a .json section map (the audit and spectrogram tools
read it automatically).  Env: the usual RIHWAN_* variables; RIHWAN_SONGS overrides the output dir.
"""
import argparse
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from song import capture as cap  # noqa: E402  (sets the trailer composers to their chime-free ending)
from song import arrange as arr  # noqa: E402
from song.master import master_song  # noqa: E402

base = cap.base
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.environ.get("RIHWAN_SONGS", os.path.join(os.environ.get("RIHWAN_RENDERS", os.path.join(ROOT, "renders")), "songs"))
WORK = os.path.join(base.WORK_DIR, "songs")


def run_sc(scd_path, osc_path, raw_path, seconds):
    env = dict(os.environ)
    if not base.IS_WIN:  # Windows' portable SC ships only the 'windows' Qt plugin; offscreen pops a modal and hangs
        env.setdefault("QT_QPA_PLATFORM", "offscreen")
        env.setdefault("QTWEBENGINE_DISABLE_SANDBOX", "1")
    for p in (osc_path, raw_path):
        if os.path.exists(p):
            os.remove(p)
    try:
        r1 = subprocess.run([base.SCLANG, "-l", base.SCLANG_CONF, scd_path], stdin=subprocess.DEVNULL,
                            capture_output=True, text=True, timeout=300, env=env)
    except subprocess.TimeoutExpired:
        raise SystemExit("sclang timed out writing the song score")
    if not os.path.exists(osc_path):
        raise SystemExit(f"sclang failed:\n{r1.stdout[-1500:]}\n{r1.stderr[-600:]}")
    r2 = subprocess.run([base.SCSYNTH, "-N", osc_path, "_", raw_path, str(base.SR), "WAV", "float", "-o", "2",
                         "-m", "524288", "-w", "1024", "-U", base.UGEN_PATHS],
                        stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=max(600, int(seconds * 6)))
    if not os.path.exists(raw_path) or os.path.getsize(raw_path) < seconds * base.SR * 4:
        raise SystemExit(f"scsynth failed (rc={r2.returncode}):\n{r2.stdout[-800:]}\n{r2.stderr[-600:]}")
    return [ln for ln in r2.stdout.splitlines() if "FAILURE" in ln or "not found" in ln]


def make_song(vid, form_name, lufs=-12.0, window_bars=2, cues_path=None):
    form = arr.load_form(form_name)
    cues = arr.load_cues(cues_path)
    work = os.path.join(WORK, vid)
    info = cap.capture(vid, work)
    score = arr.Score(info["scd"])
    events, sections, end = arr.arrange(score, form, info["kind"], info["bpm"], window_bars, cues)
    if score.rack_def != "clRack":
        arr.retime_rack(score, sections, cues)
    is_loop = not any(s["src"] == "victory" for s in sections)
    render_end = end + 3.0                     # let tails ring; the master fades or wraps them
    name = f"song_{vid}_{form['name']}"
    scd, osc, raw = (os.path.join(work, f"{name}{x}") for x in (".scd", ".osc", "_raw.wav"))
    with open(scd, "w", encoding="utf-8") as f:
        f.write(arr.emit(score, events, render_end, osc))
    warn = run_sc(scd, osc, raw, render_end)
    os.makedirs(OUT, exist_ok=True)
    wav, mp3 = os.path.join(OUT, f"{name}.wav"), os.path.join(OUT, f"{name}.mp3")
    stats = master_song(raw, wav, mp3, end, tone=info["tone"], biquad=base.biquad, lufs=lufs,
                        ffmpeg=base.FFMPEG, loop=is_loop)
    sidecar = {
        "name": f"{info['title']} — {form['name']} form", "source": vid, "form": form["name"], "bpm": info["bpm"],
        "duration": stats["seconds"], "loop": is_loop,
        "sections": {s["name"]: [s["start"], s["end"]] for s in sections},
        "order": sections, "master": stats, "scsynthWarnings": len(warn),
    }
    if not is_loop:
        sidecar["outro_end"] = end
    json.dump(sidecar, open(os.path.join(OUT, f"{name}.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    if warn:
        print(f"    {len(warn)} scsynth warnings, e.g. {warn[0][:120]}")
    return name, stats, sections, len(events)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("ids", nargs="*", help="track ids (cl1-cl38, or gamelan r1-r4 s1-s4 t1-t4 w1-w4)")
    ap.add_argument("--form", default="radio", help="built-in form name or a path to a form .json (default: radio)")
    ap.add_argument("--lufs", type=float, default=-12.0, help="integrated loudness target (default -12)")
    ap.add_argument("--window-bars", type=int, default=2, help="loop length for gamelan act engines (default 2)")
    ap.add_argument("--cues", help="cue sheet of the timeline the composer was written to "
                                   "(default: tools/trailer/cues_superdemon5.json, used by the included composers)")
    ap.add_argument("--forms", action="store_true", help="list built-in forms and exit")
    a = ap.parse_args()
    if a.forms or not a.ids:
        d = os.path.join(HERE, "song", "forms")
        for f in sorted(os.listdir(d)):
            if f.endswith(".json"):
                fm = json.load(open(os.path.join(d, f), encoding="utf-8"))
                print(f"{fm['name']:10s} {fm.get('about', '')}")
        return
    ok = True
    for vid in a.ids:
        try:
            name, st, secs, ne = make_song(vid, a.form, a.lufs, a.window_bars, a.cues)
            m, s = divmod(st["seconds"], 60)
            print(f"=== {vid} OK: {name}  {int(m)}:{s:04.1f}  LUFS {st['lufs']}  TP {st['truePeak']} dBTP  ({ne} events)")
            for sec in secs:
                extra = f"  stems {sec['stems']}" if sec["stems"] else ""
                print(f"      {sec['start']:7.1f}-{sec['end']:7.1f}  {sec['name']:<10s} {sec['src']}{extra}")
        except SystemExit as e:
            ok = False
            print(f"=== {vid} FAIL: {e}")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
