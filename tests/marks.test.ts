// Pictures and texts go around every kind of wall.
import assert from "node:assert/strict";
import { test } from "node:test";
import { solidOf } from "../kit/print/kernel.ts";
import { build } from "../engine/build.ts";
import { CATALOGUE } from "../engine/catalogue.ts";
import { toDesign } from "../engine/design.ts";
import { LOOKS } from "../engine/marks.ts";
import { surface } from "../engine/surface.ts";
import { fitted, freshKernel } from "../engine/testing.ts";
import type { Pixels } from "../kit/print/picture.ts";

/** A red disc with a blue square in it, on white. */
const side = 80;
const pixels: Pixels = {
  width: side,
  height: side,
  data: Array.from({ length: side * side }, (_, i) => {
    const [x, y] = [(i % side) - 39.5, Math.floor(i / side) - 39.5];
    if (Math.max(Math.abs(x), Math.abs(y)) < 14) return [20, 40, 200, 255];
    return Math.hypot(x, y) < 34 ? [210, 30, 30, 255] : [255, 255, 255, 255];
  }).flat(),
};
const what = "data:image/png;base64,AAAA";

for (const name of ["Terracotta", "Soft Serve", "Grandma's Jumper", "Low Poly", "Heartthrob"])
  test(`${name}: a text in every look, closed and in place`, async () => {
    const design = CATALOGUE.find((s) => s.name === name)?.design ?? assert.fail(name);
    for (const look of LOOKS) {
      const k = await freshKernel();
      const text = { ...design.text, what: "Basil 8", look, up: 0.5, depth: 1 };
      const plain = build(k, design, 2);
      const { parts, problems } = build(k, { ...design, text }, 2);
      assert.deepEqual(problems, []);
      const volumes = parts
        .filter((p) => p.name === "pot" || p.inPot)
        .map((p) => {
          const solid = solidOf(k, p);
          assert.equal(solid.status(), "NoError", `${look} ${p.name}`);
          return solid.volume();
        });
      const [pot = 0, own] = volumes;
      const before = plain.parts[0] ? solidOf(k, plain.parts[0]).volume() : 0;
      if (look === "raised") assert.ok(pot > before + 50, look);
      else assert.ok(pot < before - 20, look);
      assert.equal(own !== undefined, look === "inlay" || look === "raisedPart");
      // What is let in and what is left are the pot again.
      if (look === "inlay") assert.ok(Math.abs(pot + (own ?? 0) - before) < 0.002 * before);
    }
  });

test("a picture is split into its colours, which do not overlap", async () => {
  const k = await freshKernel();
  const d = toDesign({ picture: { what, convert: "colours", colours: 3, look: "inlay" } });
  const { parts, problems } = build(k, d, 2, pixels);
  assert.deepEqual(problems, []);
  const own = parts.filter((p) => p.inPot);
  assert.equal(own.length, 2);
  assert.equal(new Set(own.map((p) => p.colour)).size, 2);
  const [a, b] = own.map((p) => solidOf(k, p));
  assert.ok(a && b && a.intersect(b).volume() < 0.5);
});

test("a text goes around several times and never into itself", async () => {
  const k = await freshKernel();
  const text = { what: "A long line of words", size: 200, times: 3, look: "raisedPart" };
  const [, own] = build(k, toDesign({ text }), 2).parts;
  assert.ok(own);
  const letters = "Alonglineofwords".length + 1;
  assert.equal(solidOf(k, own).decompose().length, 3 * letters);
});

test("a picture is never an address to load from, and nothing drawn is said", async () => {
  const read = (what: string) => toDesign({ picture: { what } }).picture.what;
  assert.equal(read(what), what);
  for (const other of [
    "https://example.org/a.png",
    "data:image/svg+xml;base64,AAAA",
    'data:image/png;base64,AAAA" onerror="',
    "data:image/png;base64,",
  ])
    assert.equal(read(other), "", other);
  const white = {
    ...pixels,
    data: pixels.data.length ? new Uint8Array(side * side * 4).fill(255) : [],
  };
  const { problems } = build(await freshKernel(), toDesign({ picture: { what } }), 3, white);
  assert.deepEqual(problems, ["There is nothing to print in this picture or text."]);
});

test("a picture that cannot be read is left out and said, whatever the form", async () => {
  for (const form of ["top", "arms"] as const) {
    const k = await freshKernel();
    const text = { what: "Basil", look: "raisedPart" };
    const made = build(k, toDesign({ form, text, picture: { what } }), 3);
    assert.deepEqual(made.problems, ["The picture is damaged."]);
    const { parts } = build(k, toDesign({ form, text }), 3);
    assert.deepEqual(
      made.parts.map((p) => [p.name, p.positions]),
      parts.map((p) => [p.name, p.positions]),
    );
  }
});

test("a raised text stands out of a flush pattern by its own depth", async () => {
  const k = await freshKernel();
  const flush = toDesign({
    ...{ texture: "ribs", depth: 3, inlaid: true },
    wears: { ...toDesign({}).wears, pattern: 1 },
  });
  const text = { ...flush.text, what: "O", size: 30, up: 0.5, depth: 0.8 };
  const d = { ...flush, text, outline: flush.outline.map(() => 1) };
  const [part = assert.fail("no pot")] = build(k, d, 2).parts;
  const pot = fitted(part).positions;
  let far = 0;
  for (let i = 0; i < pot.length; i += 3) {
    const [x = 0, y = 0, z = 0] = pot.subarray(i, i + 3);
    if (Math.abs(z - d.height / 2) < 14) far = Math.max(far, Math.hypot(x, y));
  }
  const by = far - surface(d).base(0, 0.5);
  assert.ok(Math.abs(by - 0.8) < 0.1, `${by}`);
});
