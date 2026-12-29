# Canyon Kingfisher

![Gameplay preview](media/preview.gif)

A 3D flappy-style game that plays in the browser. You flap a kingfisher down a jungle river gorge and thread the gaps between carved stone columns. Touch a column or the river and the run ends.

**Coded and contributed by Mohit Jain, with help from Claude.**

Trailer: [media/canyon-kingfisher-trailer.mp4](media/canyon-kingfisher-trailer.mp4)

The whole game is one file, `index.html`. Open it in a current browser, or host the repo with GitHub Pages.

## How to play

| Action | Control |
|---|---|
| Flap | Tap, click or Space |
| Pause | P |
| Camera (follow or steady) | C |
| Graphics quality | G |
| Sound | M |

- Every 5 gates in a row earns a barrel roll.
- Every 10 gates opens a new stage: a little faster, a tighter gap, a new colour mood, and one wider gate to catch your breath.

Your best score and best stage are saved in your browser only.

## Design notes

- The camera never rolls or shakes, and there is a fully fixed "steady" camera.
- Frames are capped and quality steps down by itself on a slow machine.
- The gorge, plants, water, columns and bird are all generated in code: there are no image, model or audio files.

## Building from source

`src/head.html` holds the page and styles, `src/a.js` the gorge, `src/b1.js` the columns, `src/bird.js` the kingfisher and `src/b2.js` the game logic. To rebuild `index.html`:

```
cd src
python3 build.py
```

## Checks

Every push and pull request runs the **Checks** workflow: the build is reproduced from `src/`, the script is parsed, the source is scanned for secrets, and a headless browser plays the game for a few seconds. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits

- Built with [three.js](https://threejs.org/) r128 (MIT licence), loaded from a CDN.
- Fonts: Fraunces and Outfit from Google Fonts (SIL Open Font Licence).
- Coded and contributed by Mohit Jain, with help from Claude (Anthropic).

## Licence

MIT. See `LICENSE`.
