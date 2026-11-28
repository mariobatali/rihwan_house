# Javanese Gamelan (*Karawitan*) Architecture & Sample Bank

Our Gamelan compositions (`S1–S4` and `T1–T4`) do not simply play Western chords on metallic samples — they implement authentic **Central Javanese *karawitan*** (*gendhing*) structures played on **181 individually recorded bronze and hardwood keys**.

## Source Sample Library (Attribution)

- **Library:** [`Digitopia/CDM-GAMELAN-SAMPLE-LIBRARY`](https://github.com/Digitopia/CDM-GAMELAN-SAMPLE-LIBRARY) — recorded from the Javanese Gamelan orchestra of **Casa da Música (Porto, Portugal)**.
- **License:** Artistic License 2.0.
- **Prepared Bank:** `vendor/sc/prep/gamelan_full/` (`181` trimmed, 44.1 kHz stereo WAVs + exact measured fundamental frequencies in `gamelan_full_meta.json`).

### Instruments Included (Both *Sléndro* `1 2 3 5 6` & *Pélog* `1 2 3 4 5 6 7`)
- **Balungan (Skeletal Melody):** *Gendèr Slenthem* (`GSSL*`, `GSPL*`), *Saron Demung* (`SDSL*`, `SDPL*`), *Saron Barung* (`SBSL*`, `SBPL*`), *Saron Panerus / Peking* (`SPSL*`, `SPPL*`).
- **Elaborating Instruments (*Panerusan*):** *Bonang Barung* (2 octaves, `BBSL*`/`BBPL*`), *Bonang Panerus* (2 octaves, `BPSL*`/`BPPL*`), *Gendèr Barung* (`GBSL*`/`GBPL*`), *Gambang* Indonesian hardwood xylophone (`GSL*`/`GPL*`), plus physical-modeled *Suling* bamboo flute (`MiElements`).
- **Colotomic Structure:** *Gong Ageng* (`GAf`/`GAp`), *Gong Suwukan* (`GSf`/`GSp`), pitched *Gong Kempul* (`GKSL*`/`GKPL*`), pitched *Kenong* (`KSL*`/`KPL*`), *Kethuk* (`KtSL2`/`KtPL6`), *Kempyang* (`KpSL1`/`KpPL6`).
- **Kendang Conductor Set:** *Kendhang Ageng* (`DHA`), *Kendhang Ciblon* (`DLANG`, `LUNG`, `TAK`, `THUNG`, `TONG`), *Ketipung* (`DHUNG`, `KETIPUNG_TAK`).

---

## Tuning & *Laras* Calibration (*Tumbuk Nem* `6` → `A`)

Measuring Casa da Música's real bronze bars revealed that pitch **`6` (*nem*)** is naturally shared across both their *Sléndro* and *Pélog* sets (*tumbuk nem*) at **`~225.4 Hz`** (`A3 = 220.0 Hz`, only `+0.42` semitones sharp):

- **Standard A-Locked Calibration (`LARAS_RATE = 0.976`):** Uniformly shifts all 181 keys by `-0.42` semitones so **`6` = exact `A` (`110 / 220 / 440 / 880 Hz`)** while keeping **100.0% of the orchestra's genuine Javanese *Sléndro* and *Pélog* internal intervals untouched**.
- **Subterranean E-Locked Calibration (`LARAS_RATE = 0.7312`, used in `T4`):** Uniformly tunes the entire *Sléndro* orchestra down a monolithic perfect 4th so **`6` = exact `E` (`164.8 / 329.6 Hz`)**, locking into A minor's dark dominant while giving every *Demung*, *Slenthem*, and *Gong Ageng* colossal low-bronze weight.
- **Zero-Clash Sub-Bass & *Suling* Locking:** Rather than using Western 12-TET MIDI notes for bass, our `larasSub` / `jungleReese` SynthDefs read the **exact measured Hz** of each real *Slenthem* bar (`raw_slenthem_hz * laras_rate * 0.5`) so the D&B/Jungle sub-bass locks harmonically to the real microtonal bronze with zero beating.

---

## Authentic *Gendhing* Form & *Irama* Stratification

1. ***Buka* (Opening Call):** Solo *Bonang*, *Saron*, *Demung*, or *Gendèr* states the opening phrase, joined by *Kendang* (`dhung – tak – dlang – dha`) calling the entire orchestra into the first **Gong Ageng**.
2. **End-Weighted *Gatra* (*Sèlèh*):** Every 4-beat *gatra* leans *toward* beat 4 (`[0.84, 0.88, 0.96, 1.15]` weight), where *Kenong* and *Gong* land on the *sèlèh* goal pitch.
3. **Colotomic Cycle:** *Kethuk* on weak beats (`0, 2`), *Kempyang* on half-beat offbeats, *Kempul* on midpoints (`1`, respecting *wela* silence on the opening *gatra*), *Kenong* on every *sèlèh* (`3`), and *Gong Suwukan* / *Gong Ageng* sealing every 8-beat (*Srepegan*) or 16-beat (*Lancaran*/*Ladrang*) *gongan*.
4. **Multi-Speed Heterophony:**
   - **1× (*Balungan*):** *Slenthem* + *Demung* + *Saron Barung* (with authentic left-thumb *pemade* bar damping so bars stay crisp!).
   - **2× (*Peking nacah*):** Paired double-strikes (`a a b b`).
   - **2× / 4× (*Bonang Mipil* → *Imbal + Sekaran*):** Anticipatory paired weaving in Act I switching to interlocking *Bonang Barung* + *Panerus* *Imbal* with *Sekaran* flourishes into every *sèlèh* in Act III.
   - **4× (*Gendèr* & *Gambang*):** Shimmering *ombak* bronze and cascading wooden xylophone runs converging on *sèlèh*.
5. ***Wayang Patetan* → *Srepegan* → *Suwuk*:** Quiet *Gendèr* + *Slenthem* + *Gambang* + *Suling* interlude → *Kendang Ciblon seseg* acceleration into battle *Srepegan* → decelerating *Suwuk* cadence slamming into the final colossal **Gong Ageng**.
