// What the page does to designs when a light is inside: chance, dressing, small pictures, files.
import assert from "node:assert/strict";
import { test } from "node:test";
import { designFile } from "../app/design-file.ts";
import { inkOf } from "../app/paint.ts";
import { dressed } from "../app/wear.ts";
import { passes } from "../kit/print/film.ts";
import { CATALOGUE } from "../engine/catalogue.ts";
import { DEFAULTS, settled, type Design } from "../engine/design.ts";
import { usualOn } from "../engine/filaments.ts";
import { inLamp, lampAt } from "../engine/lamp.ts";
import { lamps, lightNeeds, named, pots, withLight } from "../engine/lamps.ts";
import { shell } from "../engine/shell.ts";
import { surprise } from "../engine/surprise.ts";
import { thumb, THUMB } from "../engine/thumb.ts";

const styled = (name: string): Design => {
  const its = CATALOGUE.find((s) => s.name === name)?.design;
  assert.ok(its, name);
  return its;
};
const lamp = (name: string): Design => {
  const its = named(name, true);
  assert.ok(its, name);
  return its;
};
const USUAL = usualOn(false, true);

test("a surprise is a lamp while a light is inside, and has room for it", () => {
  let last = 11;
  const chance = () => (last = (last * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 25; i++) {
    const d = surprise(chance, true);
    assert.equal(d.light, true);
    assert.notEqual(d.open, "arches");
    const as = settled(d);
    const { room } = inLamp(as, shell(as, 3));
    assert.ok(room >= d.lightWide, `${i}: ${d.lightWide} do not fit into ${room.toFixed(0)}`);
    assert.equal(surprise(chance).light, false);
  }
});

test("a pot of the catalogue knows what it needs to be a lamp, and is the same pot", () => {
  assert.equal(pots().length, CATALOGUE.length);
  for (const { name, design } of pots()) {
    const before = styled(name);
    assert.deepEqual(settled(design), settled({ ...before, ...lightNeeds(design) }), name);
    const solid = (d: Design) => shell(settled(d), 8).positions;
    assert.deepEqual(solid(design), solid(before), name);
  }
  assert.ok(lamps().every((l) => l.design.light));
});

const plainly = ({ light: _, ...d }: Design) => d;
test("a pot becomes the lamp of the catalogue and is the same pot again", () => {
  for (const { name, design } of pots()) {
    const lit = withLight(design, true);
    assert.deepEqual(lit, lamp(name), name);
    assert.deepEqual(withLight(lit, false), design, name);
  }
  for (const { design } of lamps().slice(0, 12))
    assert.deepEqual(
      plainly(withLight(design, false)),
      plainly(named(design.style, false) ?? design),
    );
});

test("what the user has set stays when a light goes in, and a deep pattern is not dark", () => {
  const cat = named("Cat", false) ?? assert.fail();
  const larger = withLight({ ...cat, height: 201 }, true);
  assert.deepEqual([larger.height, larger.depth, larger.lightEven], [201, 2, false]);
  const deep = withLight({ ...cat, depth: 5 }, true);
  assert.deepEqual([deep.depth, deep.lightEven], [5, true]);
  const own = withLight({ ...DEFAULTS, texture: "stars", depth: 4 }, true);
  assert.deepEqual([own.depth, own.lightEven], [4, true]);
  assert.equal(withLight({ ...DEFAULTS, texture: "stars", depth: 2 }, true).lightEven, false);
});

test("a small picture of a lamp shows its shape whatever its filament", () => {
  for (const dark of ["#000000", "#1b1b1d", "#24406b"])
    assert.ok(Math.max(...inkOf(dark, { lit: true })) >= 105, dark);
  const red = inkOf("#e0102a", { lit: true });
  assert.ok((red[0] ?? 0) > 200 && (red[1] ?? 0) < 30);
});

test("another lamp keeps the mode, and a light of the user's own", () => {
  const [one, other] = [lamp("Tulip"), lamp("Lighthouse")];
  const plain = dressed(one, one, other, USUAL, true).design;
  assert.equal(plain.light, true);
  assert.equal(plain.lightWide, other.lightWide);
  const mine = { ...one, lightWide: one.lightWide + 7, notch: true };
  const kept = dressed(mine, one, other, USUAL, true).design;
  assert.equal(kept.lightWide, one.lightWide + 7);
  assert.equal(kept.notch, true);
});

test("light gets through a thin pale wall and hardly through a dark one", () => {
  const [pale, dark] = USUAL;
  assert.ok(pale && dark);
  const [thin, thick] = [passes(pale, 0.8), passes(pale, 3)];
  assert.ok(thin > thick && thick > 0);
  assert.ok(passes(dark, 1.2) < passes(pale, 1.2));
});

test("a small picture of a lamp is darker where its wall is thicker", () => {
  const [pale] = USUAL;
  assert.ok(pale);
  const bright = (lightWall: number) => {
    const d = settled({ ...lamp("Tulip"), lightWall });
    const { light } = thumb([shell(d, 3)], THUMB, undefined, undefined, {
      ...{ at: lampAt(d), middle: () => [0, 0], usual: 50 },
      through: (_, mm) => passes(pale, mm),
    });
    const seen = light.filter((l) => l > 0);
    assert.ok(seen.length > 5000);
    return seen.reduce((sum, l) => sum + l, 0) / seen.length;
  };
  const [thin, thick] = [bright(0.8), bright(3)];
  assert.ok(thin > 90 && thin > 1.2 * thick, `${thin.toFixed(0)}, ${thick.toFixed(0)}`);
});

test("a file from before there were lamps gets what its design needs to be one", () => {
  const file = designFile("9.9.9");
  const tulip = named("Tulip", false);
  assert.ok(tulip);
  const { light, lightWide, lightWall, lightTurned, lightEven, ...old } = tulip;
  assert.equal(light, false);
  const read = file.read(JSON.parse(JSON.stringify(file.write(old as Design)))) as {
    design: Design;
  };
  assert.deepEqual(
    [read.design.lightWide, read.design.lightWall, read.design.lightTurned, read.design.lightEven],
    [lightWide, lightWall, lightTurned, lightEven],
  );
  // A file that says it is believed.
  const own = { ...tulip, light: true, lightWide: DEFAULTS.lightWide + 3 };
  const again = file.read(JSON.parse(JSON.stringify(file.write(own)))) as { design: Design };
  assert.deepEqual(again.design, own);
});
