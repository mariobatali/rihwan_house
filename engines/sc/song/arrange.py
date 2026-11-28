"""
Re-arrange a captured cue (a short score written to a timeline) into a song.

A cue sheet's `structure` block (tools/trailer/cues_template.json) says where the cue's sections sit; the
included composers use tools/trailer/cues_superdemon5.json.  The cue is cut into those sections:

    intro    0 -> first drop            sparse opening, ends on the drop downbeat
    act1     the Act I loops           2-bar windows (one per trailer cut for cut-locked tracks)
    lull     breakdown + build         ends on the second drop's downbeat
    act3     the Act III loops         the peak groove
    ritual   the groove through the ritual (final mode), one more 2-bar window
    victory  the landing and its decay

A form (forms/*.json) is a list of sections, each naming a source and how many windows to play.
Windows are copied event by event (they are re-rendered, never spliced audio), with:

  * state snapshots: every copied window starts with the rack / tail-node settings the cue had at that
    moment, so reverbs, pitch tricks and filters never leak between sections;
  * phrase-aware accents: impacts / crashes / braams on a window's downbeat only play at the start of a
    phrase (every `accent_every` windows), and lead-in FX (sweeps, swells, reverse hits, glitch stutters,
    zaps, tape stops and filter dives on the effect nodes) only before a phrase start or a section change;
  * stem moves: per-section drum / bass / music / room gains, e.g. drums-only intros and outros, no-drum
    breakdowns (rack gains on the Claude line, per-event bus routing on the gamelan engines);
  * fresh node ids: events that carry fixed node ids (the gamelan engines) are re-issued with auto ids so
    repeated windows never collide.
"""
import json
import os
import re

LINE = re.compile(r"^(?P<ind>\s*)scoreList\.add\(\[(?P<t>-?[0-9.]+), (?P<msg>.*)\]\);\s*$")
SNEW = re.compile(r"^\[\\s_new, \\(?P<def>\w+), (?P<node>-?\d+), (?P<add>-?\d+), (?P<grp>-?\d+)(?P<args>.*)\]$")
NSET = re.compile(r"^\[\\n_set, (?P<node>\d+), (?P<args>.*)\]$")
PAIR = re.compile(r"\\(\w+), (-?[0-9.eE+-]+)")

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
DEFAULT_CUES = os.path.join(ROOT, "tools", "trailer", "cues_superdemon5.json")   # timeline the included composers use

ACCENT_DEFS = {"clImpact", "clBraam", "clGong"}
LEADIN_DEFS = {"clSweep", "clSwell", "clRevOne", "clRevOne2", "clZap", "clGlitch"}
STEMS = ("drumGain", "bassGain", "musicGain", "roomGain")
RACK_TIMES = ("tDrop1", "tBastion", "tInhale", "tDrop2", "tVictory")   # gamelan rack timeline args


class Score:
    """A parsed cue score: header lines, setup (t < 6 ms), timed events, footer, buffers."""

    def __init__(self, text):
        self.header, self.setup, self.events, self.footer_msgs = [], [], [], []
        self.ind = "    "
        self.buffers = {}
        self.write_line = None
        self.trailer = []
        self.rack_def = None
        done_events = False
        for ln in text.splitlines():
            if self.write_line is not None:
                self.trailer.append(ln)
                continue
            m = LINE.match(ln)
            if m:
                self.ind = m.group("ind")
                t, msg = float(m.group("t")), m.group("msg")
                if "\\b_allocRead" in msg:
                    num = int(msg.split(",")[1])
                    self.buffers[num] = msg.split('"')[1] if '"' in msg else ""
                    self.setup.append((t, msg))
                elif t < 0.0059:
                    self.setup.append((t, msg))
                    s = SNEW.match(msg)
                    if s and s.group("node") == "100":
                        self.rack_def = s.group("def")
                elif any(k in msg for k in ("\\g_freeAll", "\\n_free", "\\c_set")) and t > 30.0:
                    self.footer_msgs.append(msg)
                    done_events = True
                else:
                    self.events.append((t, msg))
            elif "Score(" in ln and ".write(" in ln:
                self.write_line = ln
            elif not done_events and not self.events and not self.setup:
                self.header.append(ln)
        if self.write_line is None or not self.events:
            raise ValueError("not a rihwan score (.scd) file")
        self.defaults = synthdef_defaults("\n".join(self.header))
        self.initial = {}                 # node -> {param: value}: SynthDef defaults + the setup s_new's args
        for _, msg in self.setup:
            s = SNEW.match(msg)
            if s and int(s.group("node")) >= 100:
                args = {k: float(v) for k, v in PAIR.findall(s.group("args"))}
                self.initial[int(s.group("node"))] = {**self.defaults.get(s.group("def"), {}), **args}
        self.nsets = sorted((t, int(n.group("node")), {k: float(v) for k, v in PAIR.findall(n.group("args"))})
                            for t, msg in self.events for n in [NSET.match(msg)] if n)
        self.automated = {}               # node -> params the cue changes over time (these get snapshots)
        for _, node, params in self.nsets:
            if node in self.initial:      # only nodes the score actually creates
                self.automated.setdefault(node, set()).update(k for k in params if k not in STEMS and k not in RACK_TIMES)

    def state_at(self, t0):
        """Value of every automated parameter at cue time t0 (SynthDef default if not yet set)."""
        st = {n: dict(p) for n, p in self.initial.items()}
        for t, node, params in self.nsets:
            if t >= t0:
                break
            st.setdefault(node, {}).update(params)
        return {n: {k: st.get(n, {})[k] for k in ks if k in st.get(n, {})} for n, ks in self.automated.items()}


def synthdef_defaults(src):
    """{SynthDef name: {arg: numeric default}} parsed from SynthDef source (|a = 1, b = 2| or arg a = 1;)."""
    out = {}
    for m in re.finditer(r"SynthDef\(\\(\w+),\s*\{\s*(?:\|([^|]*)\||arg\s+([^;]*);)", src):
        args = {}
        for part in (m.group(2) or m.group(3) or "").replace("\n", " ").split(","):
            kv = re.match(r"\s*(\w+)\s*=\s*(-?[0-9.]+(?:e-?\d+)?)\s*$", part)
            if kv:
                args[kv.group(1)] = float(kv.group(2))
        out[m.group(1)] = args
    return out


def load_cues(path=None):
    """A cue sheet's `structure` block says where a score's intro, acts, lull, ritual and victory sit."""
    c = json.load(open(path or DEFAULT_CUES, encoding="utf-8"))
    if "structure" not in c:
        raise SystemExit(f"{path}: cue sheet has no 'structure' block (see tools/trailer/cues_template.json)")
    return c


def windows(cues, kind, bpm, window_bars=2):
    """Source windows in cue seconds: name -> list of (start, length)."""
    S = cues["structure"]
    span = lambda k: [(S[k][0], S[k][1] - S[k][0])] if k in S else []
    if kind == "cut":                 # cut-locked: every flash inside an act opens one loop window
        L = float(S.get("loop", 8 * 60.0 / bpm))

        def cut(k):                   # one window per flash in the act, or a plain grid if it has none
            if k not in S:
                return []
            hits = [(f, L) for f in cues.get("flashes", []) if S[k][0] <= f < S[k][1]]
            return hits or [(S[k][0] + i * L, L) for i in range(int((S[k][1] - S[k][0]) // L))]
        act1, act3 = cut("act1"), cut("act3")
        ritual = [(S["ritual"][0], L)] if "ritual" in S else []
    else:                             # act engines: one continuous grid from each act's start
        L = window_bars * 4 * 60.0 / bpm
        a1 = S["act1"]
        act1 = [(a1[0] + i * L, L) for i in range(int((a1[1] - a1[0]) // L))]
        a3_end = (S["ritual"][1] if "ritual" in S else S["act3"][1]) - 0.1
        act3_all = [(S["act3"][0] + i * L, L) for i in range(int((a3_end - S["act3"][0]) // L))]
        act3, ritual = (act3_all[:-1] or act3_all, act3_all[-1:]) if "ritual" in S else (act3_all, [])
    return {"intro": span("intro"), "act1": act1, "lull": span("lull"), "act3": act3, "ritual": ritual,
            "victory": span("victory")}


def _accent(msg, buffers, tin):
    if tin > 0.03:
        return False
    s = SNEW.match(msg)
    if not s:
        return False
    d = s.group("def")
    if d in ACCENT_DEFS:
        return True
    if d in ("clOne1", "clOne2"):
        args = dict(PAIR.findall(s.group("args")))
        path = buffers.get(int(float(args.get("buf", -1))), "").lower()
        rate = float(args.get("rate", 1.0))
        return ("taiko" in path) or (("004_oh" in path or "crash" in path) and rate < 1.2)
    return False


def _leadin(msg, tin, L):
    """Transition FX in a window's second half: sweeps, swells, reverse hits, zaps, and automation of the
    tail effect nodes (tape stops, stutters, filter dives), which belong in front of a phrase change."""
    if tin <= 0.5 * L:
        return False
    s = SNEW.match(msg)
    if s:
        return s.group("def") in LEADIN_DEFS
    n = NSET.match(msg)
    return bool(n) and n.group("node") != "100"


BUS_STEMS = (("musicBus", "music"), ("wetBus", "music"), ("bassBus", "bass"), ("drumBus", "drum"), ("drumWet", "drum"))
OUT_ARG = re.compile(r"\\out, (\d+)")
AMP_ARG = re.compile(r"(\\amp, )(-?[0-9.eE+-]+)")


def arrange(score, form, kind, bpm, window_bars=2, cues=None):
    """Return (events, sections, end_time) for the song.

    Stem moves use the rack's own gain params when it has them (the Claude clRack); otherwise each event is
    routed by its output bus (the gamelan masterRack's music / bass / drum buses): muted stems drop the
    event, partial gains scale its amp."""
    cues = cues or load_cues()
    W = windows(cues, kind, bpm, window_bars)
    landing = float(cues["structure"].get("landing", 4.1))
    rack0 = score.initial.get(100, {})
    rack_stems = all(k in rack0 for k in ("drumGain", "musicGain", "bassGain"))
    bus_stem = {} if rack_stems else {int(rack0[k]): s for k, s in BUS_STEMS if k in rack0}
    referenced = {node for _, node, _ in score.nsets}
    out, sections = [], []
    t = 0.0
    secs = form["sections"]
    for si, sec in enumerate(secs):
        srcs = sec["src"] if isinstance(sec["src"], list) else [sec["src"]]
        pool = [w for s in srcs for w in W[s]]
        if not pool:
            raise SystemExit(f"section {sec['name']!r}: no '{sec['src']}' material in this track")
        single = all(s in ("intro", "lull", "victory") for s in srcs)
        n = 1 if single else int(sec.get("loops", 4))
        every = int(sec.get("accent_every", form.get("accent_every", 4)))
        rack0 = score.initial.get(100, {})
        factors = {**{k: 1.0 for k in STEMS}, **{k + "Gain": float(v) for k, v in sec.get("stems", {}).items()}}
        stems = {k: rack0.get(k, 1.0) * f for k, f in factors.items()}
        start = t
        for i in range(n):
            w0, L = pool[i % len(pool)]
            if srcs == ["victory"]:
                L = min(L, landing + 2.5)
            phrase = (i % every == 0)
            next_phrase = (i == n - 1) or ((i + 1) % every == 0)
            for node, p in score.state_at(w0).items():               # state snapshot of automated params
                if p:
                    out.append((max(t + 0.0005, 0.0056), f"[\\n_set, {node}, " + ", ".join(f"\\{k}, {v:.5f}" for k, v in p.items()) + "]"))
            if i == 0 and rack_stems:
                out.append((max(t + 0.0007, 0.0058), "[\\n_set, 100, " + ", ".join(f"\\{k}, {v:.3f}" for k, v in stems.items()) + "]"))
            for te, msg in score.events:
                if not (w0 <= te < w0 + L):
                    continue
                tin = te - w0
                if not single and not phrase and _accent(msg, score.buffers, tin):
                    continue
                if not single and not next_phrase and _leadin(msg, tin, L):
                    continue
                s = SNEW.match(msg)
                if s and bus_stem:
                    ob = OUT_ARG.search(s.group("args"))
                    f = factors.get(bus_stem.get(int(ob.group(1)), "") + "Gain", 1.0) if ob else 1.0
                    if f <= 0.0:
                        continue
                    if f != 1.0:
                        msg = AMP_ARG.sub(lambda mm: f"{mm.group(1)}{float(mm.group(2)) * f:.5f}", msg)
                if s and int(s.group("node")) >= 1000 and int(s.group("node")) not in referenced:
                    msg = msg.replace(f"\\{s.group('def')}, {s.group('node')}, ", f"\\{s.group('def')}, -1, ", 1)
                out.append((max(t + tin + 0.001, 0.006), msg))   # never before the rack exists
            t += (landing if srcs == ["victory"] else L)
        sections.append({"name": sec["name"], "src": "+".join(srcs), "start": round(start, 3), "end": round(t, 3),
                         "loops": n, "stems": {k[:-4]: v for k, v in factors.items() if v != 1.0} if (rack_stems or bus_stem) else {}})
    out.sort(key=lambda e: e[0])
    return out, sections, t


def emit(score, events, end_time, osc_path, chunk=800):
    """Write a new .scd: same SynthDefs, buffers and rack, the re-arranged events, a footer at end_time."""
    ind = score.ind
    osc_lit = '"%s"' % osc_path.replace("\\", "/")
    lines = [re.sub(r'"[^"]*\.osc"', lambda _m: osc_lit, ln) for ln in score.header]   # engines that keep the path in a var
    lines += [f"{ind}scoreList.add([{t:.5f}, {m}]);" for t, m in score.setup]
    for c in range(0, len(events), chunk):        # sclang caps literals per function: one closure per chunk
        lines.append(f"{ind}{{")
        lines += [f"{ind}    scoreList.add([{t:.5f}, {m}]);" for t, m in events[c:c + chunk]]
        lines.append(f"{ind}}}.value;")
    for j, m in enumerate(score.footer_msgs):
        lines.append(f"{ind}scoreList.add([{end_time + 0.02 + 0.005 * j:.3f}, {m}]);")
    lines.append(re.sub(r'"[^"]*\.osc"', lambda _m: osc_lit, score.write_line))
    lines += score.trailer
    return "\n".join(lines)



def retime_rack(score, sections, cues=None):
    """Racks that automate on absolute cue times (the gamelan masterRack) get the song's first drop,
    first lull and the victory instead; later lulls just play their own events."""
    first = lambda src: next((s for s in sections if s["src"].split("+")[0] == src), None)
    drop = next((s for s in sections if s["src"] not in ("intro",)), None)
    lull, vic = first("lull"), first("victory")
    new = []
    for t, msg in score.setup:
        s = SNEW.match(msg)
        if s and s.group("node") == "100" and any(f"\\{k}," in msg for k in RACK_TIMES):
            args = dict(PAIR.findall(s.group("args")))
            far = 99999.0
            t_b = float(args.get("tBastion", (cues or load_cues())["structure"]["lull"][0]))
            m = {"tDrop1": drop["start"] if drop else far,
                 "tBastion": lull["start"] if lull else far,
                 "tInhale": (lull["start"] + float(args.get("tInhale", t_b)) - t_b) if lull else far,
                 "tDrop2": lull["end"] if lull else far,
                 "tVictory": vic["start"] if vic else far}
            for k, v in m.items():
                msg = re.sub(r"(\\%s, )(-?[0-9.eE+-]+)" % k, lambda mm, v=v: f"{mm.group(1)}{v:.4f}", msg)
        new.append((t, msg))
    score.setup = new


def load_form(name_or_path):
    here = os.path.join(os.path.dirname(os.path.abspath(__file__)), "forms")
    p = name_or_path if os.path.exists(name_or_path) else os.path.join(here, f"{name_or_path}.json")
    if not os.path.exists(p):
        raise SystemExit(f"form {name_or_path!r} not found; built-in: " +
                         ", ".join(sorted(f[:-5] for f in os.listdir(here) if f.endswith(".json"))))
    return json.load(open(p, encoding="utf-8"))
