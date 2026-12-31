// How much a print takes: a full solid is mostly hollow inside, and in vase mode one thin wall.
import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "../engine/build.ts";
import { toDesign } from "../engine/design.ts";
import { asVase, printed } from "../engine/takes.ts";
import { freshKernel } from "../engine/testing.ts";

test("vase mode takes one line around and a floor, and nothing on top", async () => {
  const { Manifold } = await freshKernel();
  const [r, h] = [40, 100];
  const mesh = Manifold.cylinder(h, r, r, 200).getMesh();
  const laid = asVase({ positions: mesh.vertProperties, triangles: mesh.triVerts });
  const expected = 2 * Math.PI * r * h * 0.45 + Math.PI * r * r;
  assert.ok(Math.abs(laid / expected - 1) < 0.01, `${laid} instead of ${expected}`);
});

test("a pot takes less in vase mode, and more with a saucer", async () => {
  const kernel = await freshKernel();
  const laid = (more: object) => {
    const d = toDesign({ diameter: 100, height: 100, ...more });
    return printed(build(kernel, d, 3).parts, d);
  };
  const plain = laid({ water: "none" });
  assert.ok(laid({ solid: true }) < plain);
  assert.ok(laid({ water: "saucer" }) > plain);
});
