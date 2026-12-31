# Potzblitz

Plant pots and vases for your 3D printer: a hundred and ten designs to begin with, and every one can
be changed or mixed by chance. One HTML file, nothing to install, works without a network.

- **Designs**: classic vessels, grooves, geometric, woven, openwork, nature, wild ones, and faces
- **Shape**: pull the outline, choose how it looks from above, twist it, cut the rim
- **Patterns**: 36, from knitted to cracked, as deep and as dense as you like
- **Pictures and text** around the wall: raised, engraved, as a relief, or split into the
  colours of a picture, each a part of its own
- **Your filaments**, up to 16 with names: the pot, the saucer, the legs and every other part in the
  one you choose, and a picture split into those you have
- **Openings**: diamonds, honeycomb, slots, circles or leaves, with an inner pot for the soil
- **Two colours without a colour changer**: a plain foot as a tray of its own, or grooves to
  press filament into
- **Watering**: closed, with holes and a saucer, a tray that wraps around or one that hides in
  the foot and turns shut, or with a reservoir that waters by itself,
  through soil or cords, with a dipstick and an overflow
- **Glass tubes** for cuttings
- **Place**: standing, on legs, hanging, or flat against a wall
- **Vase mode** for prints with a single wall
- **23 languages**, light and dark

Patterns, sections, rims and openings are chosen from pictures of your own pot with each of them.
The view shows the parts as they come off the printer, with their layers: put together, cut open or
on the print bed, with their sizes beside them. A button shows them plainly instead. A click on
a part leads to its settings. Choose your printer in the menu, and the page warns when a part is too large for its bed.
Weight, print time and cost are told
roughly before you slice; the price of your filament goes into the menu.
Export gives a 3MF for each print bed, with a filament for each colour, or STL files. The parts have not been tried in print
yet: test a small one, and fill it with water before you trust it with your furniture.

## How it is built

How a design becomes a solid: [docs/how-it-works.md](docs/how-it-works.md). `engine/` turns a design into solids and knows nothing of the page; `app/` is the
page; `kit/` is a copy of parts shared with other programs, never changed here. Vite
puts it all into one file. You need Node 24 or newer:

```sh
npm ci                            # also turns on the git hooks
npx playwright install chromium   # once, for the page tests
npm run dev                       # the page, at the address it prints
npm run build                     # dist/index.html, the whole program
npm run check                     # every check there is
```

See [CONTRIBUTING.md](CONTRIBUTING.md) and [docs/releasing.md](docs/releasing.md).

## License

[MIT](LICENSE)
