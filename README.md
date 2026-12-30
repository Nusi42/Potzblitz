# Potzblitz

One HTML file that works without a network.

## How it is built

`engine/` turns a design into a solid and knows nothing of the page; `app/` is the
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
