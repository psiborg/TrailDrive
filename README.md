# Trail Drive

An off-road 4x4 driving game for phones and desktops, in the spirit of the late-80s cockpit driving games. Vanilla JavaScript and WebGL 2, with no libraries and no build step.

![Trail Drive title screen](docs/screenshots/title.jpg)

## Run it

- Windows: double-click `start.bat`
- Linux and macOS: `./start.sh`

Either one starts a small local server and opens the game in your browser. It needs Python 3.7 or newer and nothing else. Press Ctrl+C to stop.

| Option | Effect |
|---|---|
| `9000` | Use another port. The default is 8000, or the next free one |
| `--lan` | Let phones on your network play too, and print the address to open |
| `--no-browser` | Do not open a browser |

To install it as an app on a phone, host the folder on any HTTPS site (GitHub Pages works) and use Install or Add to Home Screen. It plays offline after the first load.

## Controls

| | Keyboard | Touch | Gamepad |
|---|---|---|---|
| Accelerate, brake | Up, Down | Pedals | Triggers |
| Turn | Left, Right | Left pad | Left stick |
| Turn while accelerating | Keypad 7, 9 | | |
| Turn while braking | Keypad 1, 3 | | |
| Shift gear (manual) | A up, Z down | + and - | Bumpers |
| Show or hide the shifter | D | Options | Options |
| Low range | L or Space | 4HI/4LO | A |
| View | V | View | Y |
| Wipers | W | automatic | automatic |
| Call a tow | T | Tow | B |
| Pause, resume | P | Pause | Start |
| Mute | M | Options | Options |
| Abort game | Esc, then Esc again | Pause, then Quit | Start, then Quit |

Hold the brake when stopped to reverse. The keys follow the IBM PC version of Test Drive, plus low range.

## Training

Two courses teach the skills one at a time, with a coach on screen, no clock and free retries. Proving Yard is an obstacle course: slalom, washboard, axle twister, hill, side slope, mud, water and emergency stop. Boulder Gulch is rock crawling: rock garden, gully, ledges, boulder field, off-camber slab and staircase. Each station is worth three stars, and you can start from any of them.

## Scoring

Points come from distance, time, air, near misses, rangers and the state of the rig at camp. The in-game help lists the values, which live in `js/scores.js`. The top ten for each trail and for the full run are saved in the browser.

## Screenshots

The picture is in VGA style unless noted.

### Rigs

<table>
<tr><td width="50%"><img src="docs/screenshots/garage-badlander.jpg" alt="Badlander: open-top trail rig" width="100%"><br>Badlander: open-top trail rig</td><td width="50%"><img src="docs/screenshots/garage-colossus.jpg" alt="Colossus: wide-track heavyweight" width="100%"><br>Colossus: wide-track heavyweight</td></tr>
<tr><td width="50%"><img src="docs/screenshots/garage-regent.jpg" alt="Regent: luxury V8 tourer" width="100%"><br>Regent: luxury V8 tourer</td><td width="50%"><img src="docs/screenshots/trails.jpg" alt="Pick a trail, or run all five" width="100%"><br>Pick a trail, or run all five</td></tr>
</table>

### Trails

<table>
<tr><td width="50%"><img src="docs/screenshots/pine-ridge.jpg" alt="Pine Ridge" width="100%"><br>Pine Ridge</td><td width="50%"><img src="docs/screenshots/red-mesa.jpg" alt="Red Mesa" width="100%"><br>Red Mesa</td></tr>
<tr><td width="50%"><img src="docs/screenshots/blackwater.jpg" alt="Blackwater" width="100%"><br>Blackwater</td><td width="50%"><img src="docs/screenshots/high-pass.jpg" alt="High Pass" width="100%"><br>High Pass</td></tr>
<tr><td width="50%"><img src="docs/screenshots/cinder-cone.jpg" alt="Cinder Cone" width="100%"><br>Cinder Cone</td><td width="50%"><img src="docs/screenshots/shifter.jpg" alt="High Pass with the manual gearbox and shifter display" width="100%"><br>High Pass with the manual gearbox and shifter display</td></tr>
</table>

### Training

<table>
<tr><td width="50%"><img src="docs/screenshots/training.jpg" alt="Two courses, 14 stations" width="100%"><br>Two courses, 14 stations</td><td width="50%"><img src="docs/screenshots/training-slalom.jpg" alt="Slalom" width="100%"><br>Slalom</td></tr>
<tr><td width="50%"><img src="docs/screenshots/training-axle-twister.jpg" alt="Axle twister" width="100%"><br>Axle twister</td><td width="50%"><img src="docs/screenshots/training-water.jpg" alt="Water crossing" width="100%"><br>Water crossing</td></tr>
<tr><td width="50%"><img src="docs/screenshots/training-rock-garden.jpg" alt="Rock garden" width="100%"><br>Rock garden</td><td width="50%"><img src="docs/screenshots/training-boulder-field.jpg" alt="Boulder field" width="100%"><br>Boulder field</td></tr>
<tr><td width="50%"><img src="docs/screenshots/training-report.jpg" alt="Report at the end of a course" width="100%"><br>Report at the end of a course</td></tr>
</table>

### Picture styles

<table>
<tr><td width="50%"><img src="docs/screenshots/ega.jpg" alt="EGA: 16 colours" width="100%"><br>EGA: 16 colours</td><td width="50%"><img src="docs/screenshots/clean.jpg" alt="Clean: full resolution" width="100%"><br>Clean: full resolution</td></tr>
</table>

### Scores and menus

<table>
<tr><td width="50%"><img src="docs/screenshots/camp.jpg" alt="Results at camp" width="100%"><br>Results at camp</td><td width="50%"><img src="docs/screenshots/high-scores.jpg" alt="High scores" width="100%"><br>High scores</td></tr>
<tr><td width="50%"><img src="docs/screenshots/how-to-drive.jpg" alt="How to drive" width="100%"><br>How to drive</td><td width="50%"><img src="docs/screenshots/options.jpg" alt="Options" width="100%"><br>Options</td></tr>
<tr><td width="50%"><img src="docs/screenshots/about.jpg" alt="About" width="100%"><br>About</td></tr>
</table>

### On a phone

<table>
<tr><td><img src="docs/screenshots/phone-portrait.jpg" alt="Portrait, with touch controls under the dashboard" width="220"><br>Portrait</td><td><img src="docs/screenshots/phone-landscape.jpg" alt="Landscape, with touch controls over the dashboard" width="560"><br>Landscape</td></tr>
</table>

## Layout

    index.html, manifest.json, sw.js, LICENSE
    start.bat, start.sh, serve.py: run it locally
    data/    rigs.json, stages.json and training.json: all vehicle, trail and course tuning
    css/     app.css
    js/      game code (see APP.md)
    icons/   app icons
    docs/    screenshots for this README
    libs/    fonts (Barlow Condensed, SIL Open Font License)

After changing any file, bump the number in `js/version.js`. The About screen shows it, and installed copies use it to update.

## License

Apache License 2.0, see `LICENSE`. The Barlow Condensed fonts in `libs/fonts` are under the SIL Open Font License, see `libs/fonts/OFL.txt`.

Project page: <https://github.com/psiborg/TrailDrive>
