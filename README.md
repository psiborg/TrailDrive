# Trail Drive

An off-road 4x4 driving game for phones and desktops, in the spirit of the late-80s cockpit driving games. Vanilla JavaScript and WebGL 2, with no libraries and no build step.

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

## Scoring

Points come from distance, time, air, near misses, rangers and the state of the rig at camp. The in-game help lists the values, which live in `js/scores.js`. The top ten for each trail and for the full run are saved in the browser.

## Layout

    index.html, manifest.json, sw.js, LICENSE
    start.bat, start.sh, serve.py: run it locally
    data/    rigs.json and stages.json: all vehicle and trail tuning
    css/     app.css
    js/      game code (see APP.md)
    icons/   app icons
    libs/    fonts (Barlow Condensed, SIL Open Font License)

After changing any file, bump the number in `js/version.js`. The About screen shows it, and installed copies use it to update.

## License

Apache License 2.0, see `LICENSE`. The Barlow Condensed fonts in `libs/fonts` are under the SIL Open Font License, see `libs/fonts/OFL.txt`.

Project page: <https://github.com/psiborg/TrailDrive>
