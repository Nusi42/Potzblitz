# Contributing to Potsblitz

Thank you for helping.

## How to contribute

- Open an issue first for anything larger than a small fix, so the approach
  can be agreed on.
- Set up as the README's "How it is built" says. `npm ci` turns on the git hooks.
- Run `npm run check` before you push: types, lint, tests,
  the page tests in Chromium and the content guard. A change comes with its
  test and its doc (the README for what a user sees).
- Pull requests are squash-merged: the pull request title becomes the commit
  message, so write it as a
  [Conventional Commit](https://www.conventionalcommits.org/) of at most 72
  characters, for example `fix(view): keep the solid in sight`.

## The rules

Commit messages, checkouts and pushes, what the repository holds, private data and
secrets, the shared folder `kit/`: [kit/docs/contributing.md](kit/docs/contributing.md) has the rules for all programs with
this kit.

## Texts and languages

The source is written in English, and the English text is the key of its
translation. A new or changed text goes through `t` and into every file in
`app/lang/`; what every program says is in `kit/words/` already. The tests say
which ones are missing.

## License of your contribution

Potsblitz is licensed under the MIT License ([`LICENSE`](LICENSE)). By
submitting a contribution (a pull request, a patch or any other material sent
for inclusion), you agree that:

1. It is licensed under the MIT License, the same as Potsblitz, so anyone may
   use it on the terms of [`LICENSE`](LICENSE). You keep your copyright.
2. It is your own work, or you have the right to submit it under the MIT
   License (for example, your employer has agreed, or it is code under a
   license that allows it, which you name in the pull request).
3. To your knowledge it does not infringe the rights of others.

There is no separate agreement to sign.
