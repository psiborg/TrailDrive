# Trail Drive: app notes

| Module | Job |
|---|---|
| `main.js` | Game state, cameras, frame loop |
| `world.js` | One stage in play: obstacles, traffic, rangers, damage, clock. Also `bot()`, which drives the title screen |
| `version.js` | Version number, shared by the About screen and `sw.js` |
| `scores.js` | Point values, finish bonuses, top-ten tables |
| `training.js` | Training courses: stations, coaching, stars |
| `vehicle.js` | Physics: engine, gears, grip, four-wheel suspension |
| `track.js` | Seeded trail centre line and the ground height function |
| `terrain.js` | Streams ground chunks at four levels of detail |
| `render.js`, `gl.js`, `models.js` | Drawing, shaders and the VGA/EGA output pass, code-built meshes |
| `cockpit.js` | Dashboard, gauges, wheel, windscreen dirt and cracks, weather |
| `audio.js`, `input.js`, `ui.js` | Synthesised sound, controls, menus and HUD |

`math`, `track`, `vehicle`, `scores`, `training` and `world` never touch the DOM, so they run in Node for tests and tuning.

## Conventions

- Trail coordinates: `s` is metres along the trail, `d` is metres right of centre.
- Yaw 0 looks along +z and right is -x, so turning right lowers yaw.
- Pitch is nose up, roll is right side down, all in radians. Speeds are m/s.

## Adding content

- Trail: add an entry to `data/stages.json`. `seed` sets the shape. `feat` counts features: `whoops`, `rocks`, `crest`, `mud`, `ford`, `sand`, `ice`. `props` is plants and rocks per metre. `par` is in seconds: gold is 92% of it, silver 105%, bronze 130%.
- Training station: add an entry to `stations` in `data/training.json`. `s` and `end` are metres. `type` picks the obstacle: `slalom`, `whoops`, `twist`, `hill`, `bank`, `mud`, `ford`, `stop`, `garden`, `gully`, `ledge`, `boulders` or `slab`. Optional rules are `max` and `min` in km/h, and `low`.
- Rig: add an entry to `data/rigs.json`, then a body in `RIGS` in `models.js` and its bonnet, wheel colour entries in `cockpit.js`.

Saved data is in localStorage under `trail-drive.v1`. Scores are in `scores`, keyed by trail id or `full-run`.
