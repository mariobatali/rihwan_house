#!/usr/bin/env python3
"""Check that this machine can render the Claude composer line, before spending time on a full render.

    python tools/rig/doctor.py            # rig, plugins, samples, python deps
    python tools/rig/doctor.py --smoke    # + a 1-second non-realtime render through MiPlaits and JPverb

Reads the same settings as the composers (RIHWAN_SCLANG, RIHWAN_SCSYNTH, RIHWAN_SCLANG_CONF,
RIHWAN_UGEN_PATHS, RIHWAN_VENDOR_SC, RIHWAN_WORK; on Windows the portable rig in vendor/sc is the default).
Exit code 0 when everything needed is present.
"""
import importlib, os, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, os.path.join(ROOT, "engines", "sc"))
problems = []


def ok(msg):
    print(f"  ok   {msg}")


def bad(msg):
    print(f"  FAIL {msg}")
    problems.append(msg)


print("python packages")
for mod, need in [("numpy", 1), ("scipy", 1), ("soundfile", 1), ("pyloudnorm", 1), ("imageio_ffmpeg", 1), ("matplotlib", 0)]:
    try:
        importlib.import_module(mod)
        ok(mod)
    except Exception:
        if need:
            bad(f"{mod} missing (run `uv sync` in the repo root)")
        else:
            print(f"  warn {mod} missing (only needed for spectro.py)")

print("SuperCollider")
try:
    import compose_claude_sigil as base
except Exception as e:  # pragma: no cover
    bad(f"cannot import engines/sc/compose_claude_sigil.py: {e}")
    sys.exit(1)
for name, exe in [("sclang", base.SCLANG), ("scsynth", base.SCSYNTH)]:
    path = exe if os.path.isabs(exe) else shutil.which(exe)
    (ok if path and os.path.exists(path) else bad)(f"{name}: {path or exe}")
(ok if os.path.exists(base.SCLANG_CONF) else bad)(f"sclang config: {base.SCLANG_CONF}")
dirs = [d for d in base.UGEN_PATHS.replace(";", os.pathsep).split(os.pathsep) if d]


def has_plugin(stem):
    for d in dirs:
        for dp, _, files in os.walk(d):
            if any(f.split(".")[0] == stem for f in files):
                return os.path.join(dp)
    return None


for stem in ["MiPlaits", "MiRings", "MiClouds", "JPverb", "Greyhole"]:
    where = has_plugin(stem)
    (ok if where else bad)(f"plugin {stem}" + (f" in {where}" if where else f" not found in RIHWAN_UGEN_PATHS={base.UGEN_PATHS}"))

print("samples")
vendor = base.VENDOR
req = [l.strip() for l in open(os.path.join(HERE, "samples_required.txt"), encoding="utf-8") if l.strip() and not l.startswith("#")]
missing = [r for r in req if not os.path.exists(os.path.join(vendor, r))]
if not missing:
    ok(f"all {len(req)} required files under {vendor}")
else:
    bad(f"{len(missing)} of {len(req)} required files missing under {vendor} (set RIHWAN_VENDOR_SC), e.g. {missing[:3]}")

if "--smoke" in sys.argv and not problems:
    print("smoke render (1 s, MiPlaits -> JPverb, non-realtime)")
    tmp = tempfile.mkdtemp(prefix="rihwan_doctor_")
    osc, wav, scd = (os.path.join(tmp, n) for n in ("t.osc", "t.wav", "t.scd"))
    code = """(
var def = SynthDef('doctor', { |out = 0|
    var sig = MiPlaits.ar(48, 0, 0.5, 0.5, 0.5, trigger: Impulse.kr(4))[0];
    sig = JPverb.ar((sig * 0.2).dup, 1.0);
    Out.ar(out, Sanitize.ar(sig).clip2(0.9));
});
Score([[0.0, ['/d_recv', def.asBytes]], [0.0, ['/s_new', 'doctor', 1000, 0, 0]], [1.0, ['/c_set', 0, 0]]]).write("%s");
0.exit;
)
""" % osc.replace("\\", "/")
    open(scd, "w").write(code)
    env = dict(os.environ)
    if not base.IS_WIN:  # Windows' portable SC ships only the 'windows' Qt plugin; offscreen pops a modal and hangs
        env.setdefault("QT_QPA_PLATFORM", "offscreen")
    try:
        r1 = subprocess.run([base.SCLANG, "-l", base.SCLANG_CONF, scd], stdin=subprocess.DEVNULL, capture_output=True,
                            text=True, timeout=90, env=env)
        log = (r1.stdout + r1.stderr)[-600:]
    except subprocess.TimeoutExpired as e:
        log = "sclang timed out (it hangs instead of exiting on a script error)"
    if not os.path.exists(osc):
        bad(f"sclang did not write the score: {log}")
    else:
        r2 = subprocess.run([base.SCSYNTH, "-N", osc, "_", wav, "44100", "WAV", "float", "-o", "2", "-U", base.UGEN_PATHS],
                            stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=120)
        try:
            import numpy as np, soundfile as sf
            y, _ = sf.read(wav)
            lvl = 20 * np.log10(np.sqrt(np.mean(y ** 2)) + 1e-12)
            (ok if lvl > -60 else bad)(f"rendered {len(y) / 44100:.2f} s at {lvl:.1f} dBFS RMS")
        except Exception as e:
            bad(f"scsynth render failed (rc={r2.returncode}): {e} {(r2.stdout + r2.stderr)[-400:]}")
    shutil.rmtree(tmp, ignore_errors=True)

print("\n" + ("ready to render" if not problems else f"{len(problems)} problem(s); see FAIL lines above"))
sys.exit(1 if problems else 0)
