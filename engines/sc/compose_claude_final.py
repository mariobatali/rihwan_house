#!/usr/bin/env python3
"""
Rihwan House — "final" renders: tracks re-rendered from their own scripts with the on-the-nose ending removed
(the example set is the 15 trailer finals below; any id in TRACKS works).

What changes vs the candidates:
  * No pitched ritual-node notes and no victory "chime" (sigil bells / Plaits 5-note cascade / suwuk + seleh
    ensemble).  Instead the song's own Act III groove runs straight through the four ritual nodes, and the
    victory flash gets just the downbeat of the song's drop (kick, crash, bass, chord / gong).
  * After the ritual it fades exactly like the candidates: the victory hit rings out into the same fade,
    exact silence from 33.9 s so the game's Sanctus chime still rings in the gap.
  * Loudness-matched (-12 LUFS integrated, -1 dBTP true peak) so the set can be sent out side by side.

Claude tracks (cl2 cl6 cl14 cl17 cl23 cl25 cl26 cl29 cl33) use the FINAL_ENDING mode of their own composers.
Gamelan tracks (w4 t2 s2 s4 r1 r2) use generated copies of the gamelan composers in engines/sc/claude_final/
(originals untouched; see make_gamelan_final_copies.py there for the exact edits).

Output: renders/claude_final_<id>.wav / .mp3 (plus *_pre.wav scratch).

Usage:  python engines/sc/compose_claude_final.py            # all 15
        python engines/sc/compose_claude_final.py cl2 w4
        RIHWAN_FINAL_MASTER_ONLY=1 python engines/sc/compose_claude_final.py   # re-run only the final pass
"""
import importlib
import json
import os
import shutil
import sys
import concurrent.futures

HERE = os.path.dirname(os.path.abspath(__file__))
CF_DIR = os.path.join(HERE, "claude_final")
sys.path.insert(0, HERE)
sys.path.insert(0, CF_DIR)

import compose_claude_sigil as base  # noqa: E402
base.FINAL_ENDING = True
import compose_claude_worlds as worlds  # noqa: E402
import compose_claude_groove as groove  # noqa: E402
import compose_claude_groove2 as groove2  # noqa: E402
import compose_claude_groove3 as groove3  # noqa: E402
import claude_final_master as cfm  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
RENDERS = os.environ.get("RIHWAN_FINAL_RENDERS", os.environ.get("RIHWAN_RENDERS", os.path.join(ROOT, "renders")))
PRE_DIR = os.path.join(RENDERS, "_claude_final_pre")
os.makedirs(PRE_DIR, exist_ok=True)
base.OUT_DIR = PRE_DIR
base.WORK_DIR = os.path.join(base.WORK_DIR, "final")
os.makedirs(base.WORK_DIR, exist_ok=True)

# id: (title, bpm, grid kind, renderer)
TRACKS = {
    "cl2": ("SIGIL // Ritual Jungle", 160.0, "cut", ("claude", base.render)),
    "cl6": ("RUMBLE RITE", 160.0, "cut", ("claude", worlds.render)),
    "cl14": ("HARDGROOVE TEMPLE", 160.0, "cut", ("claude", groove.render)),
    "cl17": ("PSYTECH GROOVE", 160.0, "cut", ("claude", groove.render)),
    "cl23": ("FULL-ON PENTAGRAM", 160.0, "cut", ("claude", groove2.render)),
    "cl25": ("TEMPLE JACK II", 160.0, "cut", ("claude", groove3.render)),
    "cl26": ("TEMPLE JACK III", 160.0, "cut", ("claude", groove3.render)),
    "cl29": ("BREAK FUNKTION III", 160.0, "cut", ("claude", groove3.render)),
    "cl33": ("FULL-ON IV", 160.0, "cut", ("claude", groove3.render)),
    "w4": ("Rave-Core Lancaran Glitch", 174.0, "act", ("gamelan", "final_compose_gamelan_fx_variations")),
    "t2": ("Barang Jungle Catacomb", 164.0, "act", ("gamelan", "final_compose_gamelan_dark_breakcore")),
    "s2": ("Srepegan Pelog Amen", 154.5, "act", ("gamelan", "final_compose_gamelan_gendhing")),
    "s4": ("Gangsaran Jungle", 162.0, "act", ("gamelan", "final_compose_gamelan_gendhing")),
    "r1": ("Pelog Amen", 154.5, "act", ("gamelan", "final_compose_gamelan_fusion")),
    "r2": ("Slendro Sub-Rave", 144.8, "act", ("gamelan", "final_compose_gamelan_fusion")),
}


def render_pre(vid):
    kind, r = TRACKS[vid][3]
    if kind == "claude":
        ok = r(vid)
        src = os.path.join(PRE_DIR, f"candidate_{vid}.wav")
    else:
        mod = importlib.import_module(r)
        mod.OUT_DIR = PRE_DIR
        ok = mod.render_variant(vid)
        src = os.path.join(PRE_DIR, f"claude_final_{vid}_pre.wav")
    if not ok[1]:
        return None, ok[2]
    pre = os.path.join(PRE_DIR, f"claude_final_{vid}_pre.wav")
    if src != pre:
        shutil.move(src, pre)
    return pre, ok[2]


def finalize(vid):
    title, bpm, kind, _ = TRACKS[vid]
    pre = os.path.join(PRE_DIR, f"claude_final_{vid}_pre.wav")
    if os.environ.get("RIHWAN_FINAL_MASTER_ONLY") == "1" and os.path.exists(pre):
        msg = "re-mastered existing pre render"
    else:
        pre, msg = render_pre(vid)
    if pre is None:
        return vid, False, msg
    wav = os.path.join(RENDERS, f"claude_final_{vid}.wav")
    mp3 = os.path.join(RENDERS, f"claude_final_{vid}.mp3")
    info = cfm.finalize(pre, wav, mp3, bpm, kind, ffmpeg=base.FFMPEG)
    info = {k: (float(v) if hasattr(v, "item") else v) for k, v in info.items()}
    info.update(id=vid, title=title, bpm=bpm)
    return vid, True, info


def main():
    vids = sys.argv[1:] or list(TRACKS)
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as ex:
        res = list(ex.map(finalize, vids))
    ok = True
    for vid, success, info in res:
        print(f"=== {vid} {'OK' if success else 'FAIL'}: {info}")
        ok &= success
    log_path = os.path.join(PRE_DIR, "final_log.json")
    log = {d["id"]: d for d in (json.load(open(log_path)) if os.path.exists(log_path) else [])}
    log.update({r[2]["id"]: r[2] for r in res if r[1]})
    json.dump([log[k] for k in TRACKS if k in log], open(log_path, "w"), indent=1)
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
