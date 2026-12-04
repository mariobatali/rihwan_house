# rig: render setup and checks

| File | What it does |
|---|---|
| `setup_linux_rig.sh` | Builds a headless Linux rig: apt SuperCollider 3.13 + sc3-plugins (skip with `SKIP_APT=1`), the Python deps from `pyproject.toml` (via uv), and mi-UGens from source against matching SC headers. Writes `<prefix>/env.sh` with the `RIHWAN_*` variables every composer reads. On Windows, point `SC_HOME` at a portable SuperCollider root (`core/SuperCollider`, `ext/`, `sclang_conf.yaml`; falls back to `vendor/sc`), while `vendor/sc/` holds `samples/`, `prep/`, and `work/`. |
| `doctor.py` | Checks the rig before a render: binaries, sclang config, plugins (MiPlaits, MiRings, MiClouds, JPverb, Greyhole), required samples and Python packages. `--smoke` also renders 1 s through MiPlaits → JPverb. |
| `samples_required.txt` | The 306 files under `vendor/sc` (≈127 MB) that every Claude track and the gamelan finals need. `vendor/sc` is not in git; point `RIHWAN_VENDOR_SC` at your copy. |

```bash
bash tools/rig/setup_linux_rig.sh && source ~/sc-rig/env.sh
export RIHWAN_VENDOR_SC=/path/to/vendor/sc
uv run tools/rig/doctor.py --smoke
```
