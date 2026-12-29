# Canyon Kingfisher

A 3D flappy-style game that plays in the browser. You flap a kingfisher down a jungle river gorge and thread the gaps between carved stone columns. Touch a column or the river and the run ends.

The whole game is one file, `index.html`. Open it in a current browser, or host the repo with GitHub Pages.

## How to play

| Action | Control |
|---|---|
| Flap | Tap, click or Space |
| Pause | P |
| Camera (follow or steady) | C |
| Graphics quality | G |
| Sound | M |

Your best score is saved in your browser only.

## Design notes

- The camera never rolls or shakes, and there is a fully fixed "steady" camera.
- Frames are capped and quality steps down by itself on a slow machine.
- The gorge, plants, water, columns and bird are all generated in code: there are no image, model or audio files.

## Building from source

`src/head.html` holds the page and styles, `src/a.js` and `src/b.js` the game. To rebuild `index.html`, run `python3 src/build.py` and check the paths at the top of that script first.

## Credits

- Built with [three.js](https://threejs.org/) r128 (MIT licence), loaded from a CDN.
- Fonts: Fraunces and Outfit from Google Fonts (SIL Open Font Licence).
- The game was written with Claude.

## Licence

MIT. See `LICENSE`.
