// What a slicer gets: every part once, side by side, each colour with its filament.
import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "../engine/build.ts";
import { toDesign } from "../engine/design.ts";
import { fileOf } from "../engine/files.ts";
import { freshKernel } from "../engine/testing.ts";
import type { Pixels } from "../kit/print/picture.ts";
import { unzip } from "../kit/print/zip.ts";

const pixels: Pixels = {
  width: 40,
  height: 40,
  data: Array.from({ length: 1600 }, (_, i) =>
    i % 40 < 20 ? [210, 30, 30, 255] : [20, 40, 200, 255],
  ).flat(),
};
const plain = toDesign({ diameter: 70, height: 80 });
const design = toDesign({
  ...plain,
  water: "tray",
  legs: "straight",
  picture: {
    ...plain.picture,
    what: "data:image/png;base64,AAAA",
    convert: "colours",
    look: "inlay",
  },
  text: { ...plain.text, what: "Up", look: "raisedPart" },
});

const attributes = (text: string) =>
  Object.fromEntries([...text.matchAll(/(\w+)="([^"]*)"/g)].map((m) => [m[1] ?? "", m[2] ?? ""]));

test("a 3MF holds pot and picture as one, the rest beside it", async () => {
  const { parts, problems } = build(await freshKernel(), design, 3, pixels);
  assert.deepEqual(problems, []);
  const file = await fileOf("3mf", "Test", parts, 220);
  assert.equal(file.name, "Test.3mf");
  const files = await unzip(file.bytes);
  const read = (name: string) => new TextDecoder().decode(files.get(name) ?? assert.fail(name));
  const xml = read("3D/3dmodel.model");

  const own = parts.filter((p) => p.inPot);
  assert.ok(own.length >= 3, "two colours and a text");
  const colours = [...xml.matchAll(/displaycolor="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(colours.length, 1 + new Set(own.map((p) => p.colour)).size);

  // Each body has the filament of its colour, also where Bambu Studio looks for it.
  const objects = [...xml.matchAll(/<object ([^>]+)><mesh>(.*?)<\/mesh>/gs)].map((m) => ({
    ...attributes(m[1] ?? ""),
    corners: [...(m[2] ?? "").matchAll(/<vertex x="([^"]+)" y="([^"]+)"/g)].map((v) => [
      Number(v[1]),
      Number(v[2]),
    ]),
  })) as { id: string; name: string; pindex: string; corners: [number, number][] }[];
  assert.equal(objects.length, parts.length);
  const settings = read("Metadata/model_settings.config");
  for (const [i, o] of objects.entries()) {
    const part = parts[i] ?? assert.fail();
    assert.equal(o.name, part.colour ? `${part.name} ${part.colour}` : part.name);
    const colour = part.inPot ? (part.colour ?? "#f4efe6") : "#e8743b";
    assert.equal(colours[Number(o.pindex)], colour.toUpperCase());
    if (part.inPot)
      assert.match(
        settings,
        new RegExp(`<part id="${o.id}"[^>]*>.{0,60}key="extruder" value="${Number(o.pindex) + 1}"`),
      );
  }

  // Nothing lies outside of the plate's corner or on something else.
  const inside = new Map(
    [...xml.matchAll(/<object ([^>]+)><components>(.*?)<\/components>/gs)].map((m) => [
      attributes(m[1] ?? "").id,
      [...(m[2] ?? "").matchAll(/objectid="(\d+)"/g)].map((c) => c[1]),
    ]),
  );
  const places = [...xml.matchAll(/<item ([^>]+)>/g)].map((m) => {
    const { objectid = "", transform = "" } = attributes(m[1] ?? "");
    const [dx = 0, dy = 0] = transform.split(" ").slice(9).map(Number);
    const ids = inside.get(objectid) ?? [objectid];
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    for (const o of objects.filter((o) => ids.includes(o.id)))
      for (const [x, y] of o.corners) {
        box[0] = Math.min(box[0] ?? 0, x + dx);
        box[1] = Math.min(box[1] ?? 0, y + dy);
        box[2] = Math.max(box[2] ?? 0, x + dx);
        box[3] = Math.max(box[3] ?? 0, y + dy);
      }
    return box as [number, number, number, number];
  });
  assert.equal(places.length, parts.length - own.length);
  for (const [i, a] of places.entries()) {
    assert.ok(a[0] > -0.01 && a[1] > -0.01, "on the plate");
    for (const b of places.slice(i + 1))
      assert.ok(a[2] < b[0] || b[2] < a[0] || a[3] < b[1] || b[3] < a[1], "apart");
  }
});

test("STL files come alone, or as a ZIP with a name for each part", async () => {
  const k = await freshKernel();
  const one = await fileOf("stl", "Test", build(k, plain, 3).parts, 220);
  assert.equal(one.name, "Test.stl");
  const { parts } = build(k, design, 3, pixels);
  const all = await fileOf("stl", "Test", parts, 220);
  assert.equal(all.name, "Test.zip");
  const names = [...(await unzip(all.bytes)).keys()];
  assert.equal(new Set(names).size, parts.length);
});
