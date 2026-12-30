// The files the parts are saved as.
import type { Bed } from "../kit/print/printers.ts";
import { writeStl } from "../kit/print/stl.ts";
import { write3mf, type Item, type Thing } from "../kit/print/threemf.ts";
import { zip, type ZipEntry } from "../kit/print/zip.ts";
import type { Part } from "./build.ts";

export const FORMATS = ["3mf", "stl"] as const;
export type Format = (typeof FORMATS)[number];

/** What the pot is shown in by a slicer. */
const POT = "#e8743b";
/** Of a part that has a colour of its own, but no particular one. */
export const OWN = "#f4efe6";
/** Between things on the plate, in mm. */
const GAP = 5;

/** Whether it can lie on the bed, straight or turned by a quarter. */
export const fitsBed = ({ size: [w, d] }: Pick<Part, "size">, { bedWidth, bedDepth }: Bed) =>
  (w <= bedWidth && d <= bedDepth) || (w <= bedDepth && d <= bedWidth);

/** Each part that is printed by itself, with those that lie in it. */
function together(parts: readonly Part[]): Part[][] {
  const out: Part[][] = [];
  for (const p of parts) {
    const host = out.at(-1);
    if (p.inPot && host) host.push(p);
    else out.push([p]);
  }
  return out;
}

/** Where it begins and ends: from the left and from the front. */
function ends(group: readonly Part[]) {
  const e = { left: Infinity, right: -Infinity, front: Infinity, back: -Infinity };
  for (const { positions: p } of group)
    for (let i = 0; i < p.length; i += 3) {
      const [x = 0, y = 0] = [p[i], p[i + 1]];
      e.left = Math.min(e.left, x);
      e.right = Math.max(e.right, x);
      e.front = Math.min(e.front, y);
      e.back = Math.max(e.back, y);
    }
  return e;
}

/** Side by side in rows as wide as the bed, the pot first. */
function laidOut(groups: readonly Part[][], wide: number): Item[] {
  let [x, y, deep] = [0, 0, 0];
  return groups.map((group, thing) => {
    const { left, right, front, back } = ends(group);
    if (x > 0 && x + right - left > wide) [x, y, deep] = [0, y + deep + GAP, 0];
    const item = { thing, turned: false, x: x - left, y: y - front };
    x += right - left + GAP;
    deep = Math.max(deep, back - front);
    return item;
  });
}

/** How far to move each part to where it lies on the bed, all of them around its middle. */
export function onBed(parts: readonly Part[], bedWidth: number): [x: number, y: number][] {
  const groups = together(parts);
  const places = laidOut(groups, bedWidth).map(({ x, y }, i) => ({
    x,
    y,
    ...ends(groups[i] ?? []),
  }));
  const right = Math.max(...places.map((p) => p.x + p.right));
  const back = Math.max(...places.map((p) => p.y + p.back));
  return groups.flatMap((group, i) => {
    const { x = 0, y = 0 } = places[i] ?? {};
    return group.map((): [number, number] => [x - right / 2, y - back / 2]);
  });
}

/** One file for all parts, with a filament for each colour. */
async function as3mf(name: string, parts: readonly Part[], bedWidth: number): Promise<ZipEntry> {
  const colours = [...new Set(parts.filter((p) => p.inPot).map((p) => p.colour ?? OWN))];
  const groups = together(parts);
  const things = groups.map((group): Thing => ({
    name: group[0]?.name ?? "",
    bodies: group.map((p) => ({
      // Slicers may show the filaments that are loaded instead of these colours.
      name: p.colour ? `${p.name} ${p.colour}` : p.name,
      filament: p.inPot ? colours.indexOf(p.colour ?? OWN) + 2 : 1,
      positions: p.positions,
      triangles: p.triangles,
    })),
  }));
  const filaments = [POT, ...colours].map((colour, i) => ({
    number: i + 1,
    name: `Filament ${i + 1}`,
    colour,
  }));
  const bytes = await write3mf({
    program: "Potzblitz",
    title: name,
    filaments,
    things,
    items: laidOut(groups, bedWidth),
    changes: [],
  });
  return { name: `${name}.3mf`, bytes };
}

/** An STL for each part, several in a ZIP. */
async function asStl(name: string, parts: readonly Part[]): Promise<ZipEntry> {
  // Parts in a pot or a tray come after it, numbered, with their colour.
  let host = "";
  const files = parts.map((p, i) => {
    if (!p.inPot) host = p.name;
    return {
      name: `${name} ${p.inPot ? `${host} ${i} ` : ""}${p.name}${p.colour ? ` ${p.colour.slice(1)}` : ""}.stl`,
      bytes: writeStl("Potzblitz", [p]),
    };
  });
  const [first] = files;
  return files.length === 1 && first
    ? { name: `${name}.stl`, bytes: first.bytes }
    : { name: `${name}.zip`, bytes: await zip(files) };
}

export const fileOf = (
  format: Format,
  name: string,
  parts: readonly Part[],
  bedWidth: number,
): Promise<ZipEntry> => (format === "3mf" ? as3mf(name, parts, bedWidth) : asStl(name, parts));
