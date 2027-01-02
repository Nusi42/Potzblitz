// What a slicer gets: every part once, side by side, each colour with its filament.
import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "../engine/build.ts";
import { toDesign } from "../engine/design.ts";
import { worn } from "../engine/filaments.ts";
import { filamentsIn, fileOf, laidOut } from "../engine/files.ts";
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
const bed = (side: number) => ({ bedWidth: side, bedDepth: side });
const plain = toDesign({ diameter: 70, height: 80 });
const design = toDesign({
  ...plain,
  water: "tray",
  legs: "straight",
  picture: {
    ...plain.picture,
    what: "data:image/png;base64,AAAA",
    convert: "colours",
    colourFrom: "picture",
    look: "inlay",
  },
  text: { ...plain.text, what: "Up", look: "raisedPart" },
});

const attributes = (text: string) =>
  Object.fromEntries([...text.matchAll(/(\w+)="([^"]*)"/g)].map((m) => [m[1] ?? "", m[2] ?? ""]));

test("a 3MF holds pot and picture as one, the rest beside it", async () => {
  const { parts, problems } = build(await freshKernel(), design, 3, pixels);
  assert.deepEqual(problems, []);
  // Large enough for all of them.
  const file = await fileOf("3mf", "Test", parts, bed(400), design);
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
  // The largest thing comes first, so they are found by name.
  const nameOf = (p: (typeof parts)[number]) => (p.colour ? `${p.name} ${p.colour}` : p.name);
  assert.deepEqual(objects.map((o) => o.name).sort(), parts.map(nameOf).sort());
  for (const o of objects) {
    const part = parts.find((p) => nameOf(p) === o.name) ?? assert.fail();
    const colour = part.inPot ? (part.colour ?? "#f4efe6") : "#c4694a";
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
    const [a = 0, b = 0, , c = 0, d = 0, , , , , dx = 0, dy = 0] = transform.split(" ").map(Number);
    const ids = inside.get(objectid) ?? [objectid];
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    for (const o of objects.filter((o) => ids.includes(o.id)))
      for (const [u, v] of o.corners) {
        const [x, y] = [a * u + c * v, b * u + d * v];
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

test("each part has the filament that was chosen, and a picture those it is split into", async () => {
  const filaments = [
    { name: "Black", colour: "#101010" },
    { name: "Red", colour: "#d01e1e" },
    { name: "", colour: "#2030c0" },
  ];
  const d = toDesign({
    ...design,
    filaments,
    wears: { pot: 0, tray: 2, legs: 7, text: 1 },
    picture: { ...design.picture, colourFrom: "filaments" },
  });
  assert.equal(d.wears.legs, 0, "there is no such filament");
  const { parts } = build(await freshKernel(), d, 3, pixels);
  const { all, of } = worn(parts, d);
  assert.deepEqual(all, d.filaments, "no colour besides them");
  const by = (name: string) => of.filter((_, i) => parts[i]?.name === name);
  assert.deepEqual([by("pot"), by("tray"), by("legs")], [[0], [2], [0]]);
  assert.deepEqual(new Set(by("text")), new Set([1]));
  // The red around the blue counts as its ground, which is left out.
  assert.deepEqual(new Set(by("picture")), new Set([2]));

  const file = await fileOf("3mf", "Test", parts, bed(400), d);
  const xml = new TextDecoder().decode((await unzip(file.bytes)).get("3D/3dmodel.model"));
  const named = [...xml.matchAll(/<base name="([^"]+)" displaycolor="([^"]+)"/g)];
  assert.deepEqual(
    named.map((m) => [m[1], m[2]]),
    [
      ["Black", "#101010"],
      ["Red", "#D01E1E"],
      ["Filament 3", "#2030C0"],
    ],
  );
});

test("parts that need several print beds come as a file for each", async () => {
  const { parts } = build(await freshKernel(), design, 3, pixels);
  const side = Math.max(...parts.flatMap((p) => p.size.slice(0, 2))) + 10;
  const { groups, layout } = laidOut(parts, bed(side), design);
  assert.ok(layout.plates > 1);
  assert.deepEqual(layout.tooLarge, []);
  assert.equal(layout.items.length, groups.length);
  const all = await fileOf("3mf", "Test", parts, bed(side), design);
  assert.equal(all.name, "Test.zip");
  assert.deepEqual(
    [...(await unzip(all.bytes)).keys()],
    Array.from({ length: layout.plates }, (_, i) => `Test-plate-${i + 1}.3mf`),
  );
});

test("each filament has a print bed of its own, if asked for", async () => {
  const d = toDesign({ ...plain, water: "saucer", wears: { saucer: 1 } });
  const { parts } = build(await freshKernel(), d, 3);
  const plates = (oneFilament: boolean, design = d) =>
    laidOut(parts, { ...bed(400), oneFilament }, design).layout.plates;
  assert.equal(plates(false), 1);
  assert.equal(plates(true), 2);
  const most = (oneFilament: boolean) => filamentsIn(parts, { ...bed(400), oneFilament }, d);
  assert.deepEqual([most(false), most(true)], [2, 1]);
  // Pot and saucer in the same one stay together.
  assert.equal(plates(true, toDesign({ ...d, wears: {} })), 1);
  const file = await fileOf("3mf", "Test", parts, { ...bed(400), oneFilament: true }, d);
  assert.deepEqual([...(await unzip(file.bytes)).keys()], ["Test-plate-1.3mf", "Test-plate-2.3mf"]);
});

test("pots that are alike have names of their own in a ZIP", async () => {
  const k = await freshKernel();
  const d = toDesign({ around: 3, water: "none" });
  const { bytes } = await fileOf("stl", "Test", build(k, d, 4).parts, bed(220), d);
  const names = [...(await unzip(bytes)).keys()];
  assert.deepEqual(
    names,
    ["pot", "side 1", "side 2", "side 3"].map((n) => `Test ${n}.stl`),
  );
});

test("STL files come alone, or as a ZIP with a name for each part", async () => {
  const k = await freshKernel();
  const one = await fileOf("stl", "Test", build(k, plain, 3).parts, bed(220), plain);
  assert.equal(one.name, "Test.stl");
  const { parts } = build(k, design, 3, pixels);
  const all = await fileOf("stl", "Test", parts, bed(220), design);
  assert.equal(all.name, "Test.zip");
  const names = [...(await unzip(all.bytes)).keys()];
  assert.equal(new Set(names).size, parts.length);
});
