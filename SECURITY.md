# Security

## Reporting a problem

If you find a security problem in Potzblitz, please report it privately, not in
a public issue:

1. Open the [Security tab](https://github.com/Nusi42/Potzblitz/security) of this
   repository.
2. Choose **Report a vulnerability** and describe what you found.

Only the maintainer sees the report. Please include what is needed to
understand and repeat the problem: the Potzblitz version or the commit, the
steps, what you expected and what happened, and how serious you think it is.
If a file causes it, a small one of your own that shows the problem helps most.

Once the problem is fixed, the fix ships in a release with a short note, and
you are named as the finder if you wish.

## What is covered

Fixes go into the newest release and
the `main` branch; older releases are not patched.

The parts most worth a look are the readers of files that come from
elsewhere: the designs (`engine/design.ts`) and the pictures, which the browser
decodes (`kit/ui/pictures.ts`). A damaged or crafted file must give an
error, never a crash or worse.

Potzblitz builds everything on your own computer. Designs and pictures
are never sent anywhere; the page loads nothing from the network. Please test only on your own computer.
