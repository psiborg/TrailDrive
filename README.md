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
| Steer | Left/Right or A/D | Left pad | Left stick |
| Gas, brake | Up/Down or W/S | Pedals | Triggers |
| Low range | L or Space | 4HI/4LO | A |
| Shift (manual) | E up, Q down | + and - | Bumpers |
| View | C | View | Y |
| Tow | R | Tow | B |
| Wipers | V | automatic | automatic |
| Pause, mute | P, M | Pause | Start |

## Scoring

Points come from distance, time, air, near misses, rangers and the state of the rig at camp. The in-game help lists the values, which live in `js/scores.js`. The top ten for each trail and for the full run are saved in the browser.

## Layout

    index.html, manifest.json, sw.js
    start.bat, start.sh, serve.py: run it locally
    data/    rigs.json and stages.json: all vehicle and trail tuning
    css/     app.css
    js/      game code (see APP.md)
    icons/   app icons
    libs/    fonts (Barlow Condensed, SIL Open Font License)

After changing any file, bump `VERSION` in `sw.js` so installed copies update.
