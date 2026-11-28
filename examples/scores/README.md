# Example scores: Superdemon 5.0 kinetic trailer

Fifteen finished scores for the 36.6 s *Superdemon 5.0* kinetic trailer, as 320 kbps MP3. They are the "final" mixes:

- each is arranged to the trailer's cue sheet (`tools/trailer/cues_superdemon5.json`): drops on the flashes, a lull under the Bastion, the ritual, then the victory landing;
- the ritual nodes carry each song's own groove instead of synced chime notes;
- the music fades to digital silence at 33.9 s so the game's Sanctus chime plays in the gap;
- all are matched at −12 LUFS / −1 dBTP.

Re-render any of them with `python engines/sc/compose_claude_final.py <id>` (rig and samples: see `skills/trailer-scoring/SKILL.md`).

| Score | ID | Style | BPM | Sound | Engine |
|---|---|---|---|---|---|
| [Sigil](cl2_sigil_ritual-jungle.mp3) | CL2 | Ritual jungle | 160 | Stacked-fourths pentagram pads over chopped, re-edited Amen breaks with 32nd-note snare ratchets. | `compose_claude_sigil.py` |
| [Rumble Rite](cl6_rumble-rite_hard-techno.mp3) | CL6 | Hard techno | 160 | Pounding four-to-the-floor with an in-key reverb rumble, quartal dub stabs and 3-over-4 metal percussion. | `compose_claude_worlds.py` |
| [Hardgroove Temple](cl14_hardgroove-temple_hardgroove.mp3) | CL14 | Hardgroove | 160 | Chopped funk-break loops over a hard 4x4, ride, tom fills and organ stabs with a Phrygian push. | `compose_claude_groove.py` |
| [Temple Jack II](cl25_temple-jack-ii_tech-house-hardgroove.mp3) | CL25 | Tech house × hardgroove | 160 | Funk-break loop, rolling swung bass, Am9/Dm9 organ stabs, tabla and cowbell. | `compose_claude_groove3.py` |
| [Temple Jack III](cl26_temple-jack-iii_dark-tech-house.mp3) | CL26 | Dark tech house | 160 | Sidestick break with ghost notes, deep swing, Am7–B♭maj7 Phrygian chords and woodblock. | `compose_claude_groove3.py` |
| [Break Funktion III](cl29_break-funktion-iii_funk-hardgroove.mp3) | CL29 | Funk hardgroove | 160 | Two layered funk breaks, A-minor blues slap bass, organ and tom fills. | `compose_claude_groove3.py` |
| [Psytech Groove](cl17_psytech-groove_psy-tech-house.mp3) | CL17 | Psy-tech house | 160 | Galloping psy bass under a swung house kit, FM chatter, glitch stutters and a tape-stop into the lull. | `compose_claude_groove.py` |
| [Full-On Pentagram](cl23_full-on-pentagram_full-on-psytrance.mp3) | CL23 | Full-on psytrance | 160 | Rolling psy bass with moving notes, 16th-gated pads, swarm risers and an A Phrygian colour. | `compose_claude_groove2.py` |
| [Full-On IV](cl33_full-on-iv_dark-driving-psytrance.mp3) | CL33 | Dark driving psytrance | 160 | A–B♭ motion, per-bar bass filter ramps, claps from the first drop and tom pickups. | `compose_claude_groove3.py` |
| [Srepegan Pélog Amen](s2_srepegan-pelog-amen_gamelan-drum-and-bass.mp3) | S2 | Gamelan × drum & bass | 154.5 | A wayang battle srepegan in pélog nem: saron and kendang war cycles, bonang and gambang cascades, then a chopped-Amen chase with pélog-tuned Reese. | `compose_gamelan_gendhing.py` |
| [Gangsaran Jungle](s4_gangsaran-jungle_gamelan-jungle.mp3) | S4 | Gamelan × jungle | 162 | A hypnotic sléndro sanga gangsaran ritual with live sidestick drumfunk, opening into a jungle release of bonang, peking and raw Amen chops. | `compose_gamelan_gendhing.py` |
| [Barang Jungle Catacomb](t2_barang-jungle-catacomb_gamelan-90s-jungle.mp3) | T2 | Gamelan × 90s jungle | 164 | Dark atmospheric jungle fused with a court ladrang in pélog barang: pitched break chops, dub snare throws, gliding sub and a cavernous bronze tail. | `compose_gamelan_dark_breakcore.py` |
| [Pélog Amen](r1_pelog-amen_gamelan-liquid-dnb.mp3) | R1 | Gamelan × liquid D&B | 154.5 | Gong ageng, gendèr, bonang and saron kotekan with bowed rebab in A pélog, colliding with real RawCln and Amen breaks. | `compose_gamelan_fusion.py` |
| [Sléndro Sub-Rave](r2_slendro-sub-rave_gamelan-90s-rave.mp3) | R2 | Gamelan × 90s rave | 144.8 | Sunlit A sléndro bonang, gendèr and gambang over 90s funk-rave breaks, kendang, 909 kick and acid bass, climbing to a euphoric 4x4. | `compose_gamelan_fusion.py` |
| [Rave-Core Lancaran Glitch](w4_rave-core-lancaran-glitch_gamelan-glitchcore.mp3) | W4 | Gamelan × glitchcore | 174 | A 174 BPM cyber-ritual lancaran in sléndro manyura: reverse bronze swells, bit-crushed break stutters, spectral blur and spiralling dub echoes. | `compose_gamelan_fx_variations.py` |
