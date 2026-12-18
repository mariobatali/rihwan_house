"""
Render a track's cue once and hand back its SuperCollider score, so song mode can re-arrange it.

Every composer in engines/sc writes the same kind of `.scd`: SynthDefs + buffer loads + a rack synth
(node 100, plus optional tail nodes) + one `scoreList.add([time, msg])` line per event.  Capturing that
file is engine-agnostic: the cue-locked line (cl1-cl38) and the gamelan copies in claude_final/ both work.

The cue is rendered in "final" mode (no pitched hits synced to the ritual and victory; the groove runs
through the ritual), which is the material song mode cuts into sections.
"""
import importlib
import os
import sys

SC_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CF_DIR = os.path.join(SC_DIR, "claude_final")
for _p in (SC_DIR, CF_DIR):
    if _p not in sys.path:
        sys.path.insert(0, _p)

import compose_claude_sigil as base  # noqa: E402

base.FINAL_ENDING = True          # chime-free ritual + victory (see compose_claude_final.py)

# Claude modules and the dict that holds their tracks
CLAUDE = [
    ("compose_claude_worlds", "WORLDS"), ("compose_claude_club", "CLUB"), ("compose_claude_groove", "GROOVE"),
    ("compose_claude_groove2", "GROOVE2"), ("compose_claude_groove3", "TRACKS"), ("compose_claude_sigil2", "TRACKS"),
    ("compose_claude_electronic", "TRACKS"),
]
# gamelan engines (chime-free copies in claude_final/) by id prefix
GAMELAN = {"w": "final_compose_gamelan_fx_variations", "t": "final_compose_gamelan_dark_breakcore",
           "s": "final_compose_gamelan_gendhing", "r": "final_compose_gamelan_fusion"}


class TrackInfo(dict):
    """id, title, engine ('claude'|'gamelan'), kind ('cut'|'act'), bpm, tone (hs, pres) or None, scd (text)."""


def find(vid):
    """Locate a track: returns (module, kind) without rendering."""
    vid = vid.lower()
    if vid in ("cl1", "cl2"):
        return base, "claude"
    for mod_name, attr in CLAUDE:
        mod = importlib.import_module(mod_name)
        if vid in getattr(mod, attr):
            return mod, "claude"
    if vid[:1] in GAMELAN and vid[1:].isdigit():
        return importlib.import_module(GAMELAN[vid[:1]]), "gamelan"
    raise SystemExit(f"unknown track id {vid!r}: use cl1-cl41 or a gamelan id like r2, s4, t2, w4")


def capture(vid, work_dir):
    """Render the cue for `vid` into work_dir and return a TrackInfo with its score text."""
    vid = vid.lower()
    os.makedirs(work_dir, exist_ok=True)
    mod, engine = find(vid)
    if engine == "claude":
        base.WORK_DIR = work_dir
        base.OUT_DIR = work_dir
        ok = mod.render(vid)
        scd = os.path.join(work_dir, f"{vid}.scd")
        title = (mod.get_spec(vid)["title"] if mod is base else _title(mod, vid))
        tone = getattr(mod, "TONE", {}).get(vid, (-1.5, 0.0)) if mod is not base else (-1.5, 0.0)
        info = TrackInfo(id=vid, title=title, engine="claude", kind="cut", bpm=base.BPM, tone=tone)
    else:
        mod.WORK_DIR = work_dir
        mod.OUT_DIR = work_dir
        spec = mod.get_spec(vid)
        ok = mod.render_variant(vid)
        scd = os.path.join(work_dir, f"cf_{vid}.scd")
        info = TrackInfo(id=vid, title=spec.get("title", vid.upper()), engine="gamelan", kind="act",
                         bpm=float(spec["bpm"]), tone=None)
    if not (ok and ok[1]) or not os.path.exists(scd):
        raise SystemExit(f"rendering the {vid} cue failed: {ok[2] if ok else 'no result'}")
    info["scd"] = open(scd, encoding="utf-8").read()
    info["cue_wav"] = _cue_wav(work_dir, vid)
    return info


def _title(mod, vid):
    for _, attr in CLAUDE:
        reg = getattr(mod, attr, None)
        if isinstance(reg, dict) and vid in reg:
            return reg[vid][0]
    return vid.upper()


def _cue_wav(work_dir, vid):
    for name in (f"candidate_{vid}.wav", f"claude_final_{vid}_pre.wav"):
        p = os.path.join(work_dir, name)
        if os.path.exists(p):
            return p
    return None
