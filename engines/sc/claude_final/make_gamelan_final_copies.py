#!/usr/bin/env python3
"""
Generate "final" copies of the gamelan composers (used for W4, T2, S2, S4, R1, R2 in the example trailer set).

The originals in engines/sc/ are never touched: each copy lands in engines/sc/claude_final/final_<name>.py
with these changes only (every replacement is asserted to match exactly once):

  1. Ending: no ritual-node suwuk notes (the pitched 4-note node figure).  Act III keeps grooving straight
     through the four nodes up to the victory flash.  The victory keeps its original landing (gong ageng,
     kenong, kempul, slenthem, kendang, bass, kick) minus the bright metallophones ringing the final note
     (saron, bonang, gender).  The fusion engine (R1/R2) already grooves through its node slot, so there only
     the node kenong/saron notes are removed and the original outro stays.
  2. Fade: unchanged from the originals (macro envelope fade from ~31.2 s, exact silence from 33.9 s), so the
     game's Sanctus chime keeps its silent gap.
  3. Plumbing: runs from engines/sc/claude_final/ and reads the same env vars as the Claude composers
     (RIHWAN_SCLANG / _SCSYNTH / _SCLANG_CONF / _UGEN_PATHS, RIHWAN_VENDOR_SC for the samples root,
     RIHWAN_WORK for scratch), writes renders/claude_final_<id>_pre.wav, and remaps the absolute sample
     paths stored in the meta JSON onto the local samples root when they don't exist.

Usage (from the repo root):  python engines/sc/claude_final/make_gamelan_final_copies.py engines/sc engines/sc/claude_final
"""
import os
import sys

SRC = sys.argv[1] if len(sys.argv) > 1 else "."
DST = sys.argv[2] if len(sys.argv) > 2 else "claude_final"
os.makedirs(DST, exist_ok=True)


COMMON_HEAD = '''
# ---- claude_final plumbing (generated copy of the gamelan composer; the original in engines/sc/ is untouched)
SCLANG = os.environ.get("RIHWAN_SCLANG", SCLANG)
SCSYNTH = os.environ.get("RIHWAN_SCSYNTH", SCSYNTH)
SCLANG_CONF = os.environ.get("RIHWAN_SCLANG_CONF", SCLANG_CONF)
UGEN_PATHS = os.environ.get("RIHWAN_UGEN_PATHS", UGEN_PATHS)
WORK_DIR = os.environ.get("RIHWAN_WORK", os.path.join(ROOT, "vendor", "sc", "work_claude"))
os.makedirs(WORK_DIR, exist_ok=True)
T_CF_LIMIT = 99.0          # ritual-node cutoff disabled: the groove runs on through the ending


def _cf_fix(obj):
    """Sample paths in the meta JSON are absolute paths from the machine that built it: map anything under
    .../vendor/sc/ onto this machine's samples root (RIHWAN_VENDOR_SC) when the stored path doesn't exist."""
    if isinstance(obj, dict):
        return {k: _cf_fix(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_cf_fix(v) for v in obj]
    if isinstance(obj, str) and "vendor/sc/" in obj.replace("\\\\", "/") and not os.path.exists(obj):
        rel = obj.replace("\\\\", "/").split("vendor/sc/", 1)[1]
        return SC_ROOT.replace("\\\\", "/") + "/" + rel
    return obj
'''


def patch(text, pairs, name):
    for a, b in pairs:
        n = text.count(a)
        assert n == 1, f"{name}: expected 1 match, got {n} for: {a[:90]!r}"
        text = text.replace(a, b)
    return text


def cut_block(text, start_marker, end_marker, replacement, name):
    a = text.index(start_marker)
    b = text.index(end_marker, a)
    assert text.count(start_marker) == 1, f"{name}: start marker not unique"
    return text[:a] + replacement + text[b:]


def common(text, name, metas):
    pairs = [
        ('ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))',
         'ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))'),
        ('SC_ROOT = os.path.join(ROOT, "vendor", "sc")',
         'SC_ROOT = os.environ.get("RIHWAN_VENDOR_SC", os.path.join(ROOT, "vendor", "sc"))'),
        ('FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()\n', 'FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()\n' + COMMON_HEAD),
        ('os.path.join(WORK_DIR, f"{vid}.scd")', 'os.path.join(WORK_DIR, f"cf_{vid}.scd")'),
        ('os.path.join(WORK_DIR, f"{vid}.osc")', 'os.path.join(WORK_DIR, f"cf_{vid}.osc")'),
        ('os.path.join(WORK_DIR, f"{vid}_raw.wav")', 'os.path.join(WORK_DIR, f"cf_{vid}_raw.wav")'),
        ('os.path.join(OUT_DIR, f"candidate_{vid}.wav")', 'os.path.join(OUT_DIR, f"claude_final_{vid}_pre.wav")'),
        ('os.path.join(OUT_DIR, f"candidate_{vid}.mp3")', 'os.path.join(OUT_DIR, f"claude_final_{vid}_pre.mp3")'),
    ]
    text = patch(text, pairs, name)
    for m in metas:
        assert text.count(f"    {m} = json.load(f)\n") == 1, (name, m)
    # remap absolute sample paths right after the last meta JSON load (module level)
    last = max(text.index(f"    {m} = json.load(f)\n") for m in metas)
    eol = text.index("\n", last) + 1
    text = text[:eol] + "".join(f"{m} = _cf_fix({m})\n" for m in metas) + text[eol:]
    text = text.replace("timeout=45)", "timeout=300)").replace("timeout=95\n", "timeout=900\n").replace("timeout=95)", "timeout=900)")
    return text


ACT_ENDING = '''    {fn}(T_DROP2, T_VICTORY - beat + 0.04, spec["balungan_act3"], is_act3=True)
'''
NODES_GONE = '''    # claude_final: no ritual-node suwuk notes; the groove above runs straight through the nodes

'''
VICTORY_BRIGHT = ('    play_gam(T_VICTORY, "saron"', '    play_gam(T_VICTORY, "bonang"', '    play_gam(T_VICTORY + 0.04, "gender"')


def act_engine(fname, fn, metas, extra_pairs=()):
    name = os.path.basename(fname)
    text = open(os.path.join(SRC, fname), encoding="utf-8").read()
    text = common(text, name, metas)
    assert text.count("T_RITUAL_NODES[0] - 0.06") >= 1, name
    text = text.replace("T_RITUAL_NODES[0] - 0.06", "T_CF_LIMIT")
    call = f'    {fn}(T_DROP2, T_VICTORY, spec["balungan_act3"], is_act3=True)\n'
    text = patch(text, [(call, ACT_ENDING.format(fn=fn))], name)
    text = cut_block(text, "    for idx, tn in enumerate(T_RITUAL_NODES):", "    # FINAL COLOSSAL GONG AGENG", NODES_GONE, name)
    lines = text.split("\n")
    drop = [i for i, l in enumerate(lines) if l.startswith(VICTORY_BRIGHT)]
    assert len(drop) == 3, (name, len(drop))
    for i in drop:
        lines[i] = "    pass  # claude_final: bright metallophone on the final note removed -> " + lines[i].strip()[:40]
    text = "\n".join(lines)
    text = patch(text, list(extra_pairs), name)
    out = os.path.join(DST, "final_" + name)
    open(out, "w", encoding="utf-8").write(text)
    return out


def fusion_engine(fname):
    name = os.path.basename(fname)
    text = open(os.path.join(SRC, fname), encoding="utf-8").read()
    text = common(text, name, ["SMETA", "GMETA"])
    text = cut_block(text, "    # 4 Ritual Node real Kenong + Saron ceremonial strikes", "    events.sort(key=lambda x: x[0])",
                     "    # claude_final: no ritual-node kenong/saron notes (the node slot already grooves)\n\n", name)
    assert "import math" in text
    out = os.path.join(DST, "final_" + name)
    open(out, "w", encoding="utf-8").write(text)
    return out


if __name__ == "__main__":
    outs = [
        act_engine("compose_gamelan_fx_variations.py", "render_fx_act", ["SMETA", "GFULL"]),
        act_engine("compose_gamelan_dark_breakcore.py", "render_dark_act", ["SMETA", "GFULL"]),
        act_engine("compose_gamelan_gendhing.py", "render_gamelan_act", ["SMETA", "GFULL"]),
        fusion_engine("compose_gamelan_fusion.py"),
    ]
    for o in outs:
        print("wrote", o)
