// Small pictures get their colours without cutting the pot up. They have to show the same.
import assert from "node:assert/strict";
import { test } from "node:test";
import { pictured } from "../app/pictured.ts";
import { coloured } from "../app/wear.ts";
import { build } from "../engine/build.ts";
import { CATALOGUE } from "../engine/catalogue.ts";
import { lamps, pots } from "../engine/lamps.ts";
import { worn } from "../engine/filaments.ts";
import { shell } from "../engine/shell.ts";
import { leaned } from "../engine/surface.ts";
import { freshKernel } from "../engine/testing.ts";
import { thumb, THUMB } from "../engine/thumb.ts";
import { painted } from "../engine/zones.ts";

test("a small picture has the colours that are cut out of the pot", async () => {
  const k = await freshKernel();
  for (const { name, design } of CATALOGUE) {
    if (
      !coloured(design) ||
      design.open !== "none" ||
      design.form !== "top" ||
      design.around > 0 ||
      design.legs === "feet"
    )
      continue;
    const step = Math.max(design.diameter, design.height) / 70;
    const pot = build(k, { ...design, water: "none" }, step).parts.filter(
      (p, i) => i === 0 || p.inPot,
    );
    const cut = thumb(pot, THUMB);
    const cutAs = worn(pot, design).of;
    const made = shell(design, step);
    const { parts, at } = painted(design);
    const solid = { ...made, positions: leaned(design, made.positions) };
    const seen = thumb([solid], THUMB, undefined, at);
    const seenAs = worn(parts, design).of;
    let [all, same] = [0, 0];
    seen.light.forEach((light, i) => {
      if (light === 0 || cut.light[i] === 0) return;
      all++;
      if (cutAs[cut.which[i] ?? 0] === seenAs[seen.which[i] ?? 0]) same++;
    });
    assert.ok(same / all > 0.93, `${name}: ${(same / all).toFixed(3)}`);
  }
});

test("every small picture knows the colour of all that it shows", async () => {
  for (const light of [false, true])
    for (const { name, design } of light ? lamps() : pots()) {
      if (!coloured(design)) continue;
      const { which, colours = [] } = await pictured(freshKernel, design);
      assert.ok(which, name);
      const seen = [...new Set(which)];
      assert.ok(Math.max(...seen) < colours.length, `${name}: ${seen.join()} of ${colours.length}`);
      const wanted = new Set(design.filaments.map((f) => f.colour));
      assert.ok(
        seen.every((i) => wanted.has(colours[i] ?? "")),
        name,
      );
      assert.ok(new Set(seen.map((i) => colours[i])).size > 1, `${name} shows one filament only`);
    }
});
