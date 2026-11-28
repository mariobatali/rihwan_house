#!/usr/bin/env python3
"""
Rihwan House — Superdemon 5.0 Promo Staging Helper.

Cleanly stages chosen music candidate(s) from renders/ into ../superdemon_all/promo/5.0/staged/
(lossless WAV + 320k MP3 + metadata notes), and optionally muxes a ready-to-share 1080p60 MP4
mixing the chosen track cleanly underneath the trailer's game SFX!

Usage:
  python tools/stage_promo.py t1 t4
  python tools/stage_promo.py t1 --mux --music-vol 0.85 --sfx-vol 0.65
  python tools/stage_promo.py t1 --dest "C:/custom/staging/folder"
"""
import argparse
import json
import pathlib
import shutil
import subprocess
import sys

REPO_ROOT = pathlib.Path(__file__).resolve().parent.parent
RENDERS_DIR = REPO_ROOT / "renders"
MANIFEST_PATH = REPO_ROOT / "studio" / "candidates_manifest.json"
DEFAULT_VIDEO = REPO_ROOT.parent / "superdemon_all" / "promo" / "5.0" / "superdemon_5.0_trailer_kinetic_1080p60.mp4"
DEFAULT_DEST = REPO_ROOT.parent / "superdemon_all" / "promo" / "5.0" / "staged"

def find_ffmpeg():
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return shutil.which("ffmpeg")

def main():
    ap = argparse.ArgumentParser(description="Stage chosen Rihwan House candidate(s) for Superdemon 5.0 promo.")
    ap.add_argument("ids", nargs="+", help="Candidate IDs to stage (e.g. t1 t4 s2)")
    ap.add_argument("--dest", default=str(DEFAULT_DEST), help="Destination staging folder")
    ap.add_argument("--video", default=str(DEFAULT_VIDEO), help="Source trailer MP4 for optional --mux")
    ap.add_argument("--mux", action="store_true", help="Also render a muxed 1080p60 MP4 combining trailer SFX + staged music")
    ap.add_argument("--music-vol", type=float, default=0.85, help="Music gain multiplier when muxing (default 0.85)")
    ap.add_argument("--sfx-vol", type=float, default=0.62, help="Original trailer SFX gain multiplier when muxing (default 0.62)")
    args = ap.parse_args()

    dest = pathlib.Path(args.dest)
    dest.mkdir(parents=True, exist_ok=True)

    raw_manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    cands = raw_manifest["candidates"] if isinstance(raw_manifest, dict) else raw_manifest
    by_id = {c["id"].lower(): c for c in cands}

    ffmpeg = find_ffmpeg() if args.mux else None
    if args.mux and not ffmpeg:
        print("ERROR: --mux requested but ffmpeg / imageio_ffmpeg not found.", file=sys.stderr)
        sys.exit(1)

    notes_lines = ["# Staged Superdemon 5.0 Promo Audio Candidates", "", "Staged from `rihwan_house/renders/`:", ""]

    for cid in args.ids:
        key = cid.lower()
        meta = by_id.get(key)
        wav = RENDERS_DIR / f"candidate_{key}.wav"
        mp3 = RENDERS_DIR / f"candidate_{key}.mp3"
        if not wav.exists() and not mp3.exists():
            print(f"SKIP {cid}: neither {wav.name} nor {mp3.name} found in {RENDERS_DIR}")
            continue

        title = meta["title"] if meta else f"Candidate {key.upper()}"
        group = meta.get("group", "") if meta else ""
        desc = meta.get("desc", "") if meta else ""

        copied = []
        if wav.exists():
            shutil.copy2(wav, dest / wav.name)
            copied.append(wav.name)
        if mp3.exists():
            shutil.copy2(mp3, dest / mp3.name)
            copied.append(mp3.name)

        mux_name = None
        if args.mux:
            src_vid = pathlib.Path(args.video)
            src_aud = wav if wav.exists() else mp3
            if not src_vid.exists():
                print(f"WARN: Trailer video not found at {src_vid}; skipping mux.")
            else:
                mux_name = f"superdemon_5.0_trailer_{key}.mp4"
                out_vid = dest / mux_name
                filt = (
                    f"[0:a]volume={args.sfx_vol:.3f}[sfx];"
                    f"[1:a]volume={args.music_vol:.3f}[mus];"
                    f"[sfx][mus]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,"
                    f"alimiter=limit=0.94[aout]"
                )
                cmd = [
                    ffmpeg, "-y",
                    "-i", str(src_vid),
                    "-i", str(src_aud),
                    "-filter_complex", filt,
                    "-map", "0:v:0",
                    "-map", "[aout]",
                    "-c:v", "copy",
                    "-c:a", "aac", "-b:a", "320k",
                    "-shortest",
                    str(out_vid),
                ]
                subprocess.run(cmd, check=True)
                copied.append(mux_name)

        notes_lines.append(f"## `{key.upper()}` — {title}")
        if group:
            notes_lines.append(f"- **Group:** {group}")
        if desc:
            notes_lines.append(f"- **Notes:** {desc}")
        notes_lines.append(f"- **Files:** {', '.join(f'`{f}`' for f in copied)}")
        notes_lines.append("")
        print(f"STAGED {key.upper()} -> {dest} ({', '.join(copied)})")

    (dest / "STAGED_TRACKS.md").write_text("\n".join(notes_lines), encoding="utf-8")
    print(f"Wrote {dest / 'STAGED_TRACKS.md'}")

if __name__ == "__main__":
    main()
