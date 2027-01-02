// The files the parts are saved as.
import { usualColour } from "../kit/print/colour.ts";
import { layOut, sortOf, withInlays, type Footprint, type Layout } from "../kit/print/plates.ts";
import { writeObj } from "../kit/print/obj.ts";
import { writeStl } from "../kit/print/stl.ts";
import { write3mf, type Thing } from "../kit/print/threemf.ts";
import { oneOrZip, type ZipEntry } from "../kit/print/zip.ts";
import type { BedOfDesign } from "../kit/work/bed.ts";
import type { Part } from "./build.ts";
import type { Design as Whole } from "./design.ts";
import { worn } from "./filaments.ts";
import { PROGRAM } from "./program.ts";

type Design = Pick<Whole, "filaments" | "wears">;

export const FORMATS = ["3mf", "stl", "obj"] as const;
export type Format = (typeof FORMATS)[number];

type Flat = Pick<Part, "inPot" | "positions" | "name" | "colour" | "turn" | "zone">;
/** Where its corners are when all is put together. */
export const inPlace = ({ positions, fits }: Pick<Part, "positions" | "fits">): Float32Array =>
  "positions" in fits ? fits.positions : positions.map((v, i) => v + (fits[i % 3] ?? 0));

/** What it covers, seen from above. */
export function ends(group: readonly Pick<Flat, "positions">[]): Footprint {
  let [left, right, front, back] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const { positions: p } of group)
    for (let i = 0; i < p.length; i += 3) {
      const [x = 0, y = 0] = [p[i], p[i + 1]];
      left = Math.min(left, x);
      right = Math.max(right, x);
      front = Math.min(front, y);
      back = Math.max(back, y);
    }
  return { low: [left, front], high: [right, back] };
}

/** The print beds the parts lie on, those of a pot and what lies in it as one thing. */
export function laidOut<P extends Flat>(
  parts: readonly P[],
  bed: BedOfDesign,
  d: Design,
): { groups: P[][]; layout: Layout } {
  const groups = withInlays(parts, (p) => p.inPot);
  const { of } = worn(parts, d);
  const things = groups.map((group) => ({
    ...ends(group),
    ...(bed.oneFilament && { sort: sortOf(group.map((p) => of[parts.indexOf(p)] ?? 0)) }),
  }));
  const layout = layOut(things, bed);
  return { groups, layout };
}

/** The numbers of the parts on each bed. */
export const onBeds = <P extends Flat>(
  parts: readonly P[],
  { groups, layout }: ReturnType<typeof laidOut<P>>,
): number[][] =>
  Array.from({ length: layout.plates }, (_, plate) =>
    layout.items
      .filter((item) => item.plate === plate)
      .flatMap((item) => (groups[item.thing] ?? []).map((part) => parts.indexOf(part))),
  );

/** How many filaments the file of a print bed has, of several the one with the most. */
export function filamentsIn(parts: readonly Flat[], bed: BedOfDesign, d: Design): number {
  const { of } = worn(parts, d);
  const beds = onBeds(parts, laidOut(parts, bed, d));
  return Math.max(...beds.map((on) => new Set(on.map((i) => of[i])).size));
}

/** What each part is called in a file; those by themselves with a number where several are alike. */
function titles(parts: readonly Part[]): string[] {
  const names = parts.map((p) => p.called ?? p.name);
  const alone = names.filter((_, i) => !parts[i]?.inPot);
  const seen = new Map<string, number>();
  return names.map((name, i) => {
    if (parts[i]?.inPot || alone.indexOf(name) === alone.lastIndexOf(name)) return name;
    const n = (seen.get(name) ?? 0) + 1;
    seen.set(name, n);
    return `${name} ${n}`;
  });
}

/** One file for each print bed, with a filament for each colour; several in a ZIP. */
async function as3mf(
  name: string,
  parts: readonly Part[],
  bed: BedOfDesign,
  d: Design,
): Promise<ZipEntry> {
  const { all, of } = worn(parts, d);
  const { groups, layout } = laidOut(parts, bed, d);
  const called = titles(parts);
  const title = (p: Part) => called[parts.indexOf(p)] ?? p.name;
  const things = groups.map((group): Thing => ({
    name: group[0] ? title(group[0]) : "",
    bodies: group.map((p) => ({
      // Slicers may show the filaments that are loaded instead of these colours.
      name: p.colour ? `${title(p)} ${p.colour}` : title(p),
      filament: (of[parts.indexOf(p)] ?? 0) + 1,
      positions: p.positions,
      triangles: p.triangles,
    })),
  }));
  // They keep the numbers they have in the list, which are those in the printer.
  const filaments = all.flatMap((f, i) =>
    of.includes(i)
      ? [{ number: i + 1, name: f.name || `Filament ${i + 1}`, colour: usualColour(f) }]
      : [],
  );
  const files = await Promise.all(
    Array.from({ length: layout.plates }, async (_, plate) => {
      const title = layout.plates > 1 ? `${name}-plate-${plate + 1}` : name;
      const items = layout.items.filter((item) => item.plate === plate);
      const file = { program: PROGRAM, title, filaments, things, items, changes: [] };
      return { name: `${title}.3mf`, bytes: await write3mf(file) };
    }),
  );
  return oneOrZip(files, name);
}

/** An STL for each part, several in a ZIP. */
async function asStl(name: string, parts: readonly Part[]): Promise<ZipEntry> {
  // Parts in a pot or a tray come after it, numbered, with their colour.
  let host = "";
  const called = titles(parts);
  const files = parts.map((p, i) => {
    const own = called[i] ?? p.name;
    if (!p.inPot) host = own;
    return {
      name: `${name} ${p.inPot ? `${host} ${i} ` : ""}${own}${p.colour ? ` ${p.colour.slice(1)}` : ""}.stl`,
      bytes: writeStl(PROGRAM, [p]),
    };
  });
  // One by itself needs no name of its part.
  return oneOrZip(
    files.length === 1 ? files.map((f) => ({ ...f, name: `${name}.stl` })) : files,
    name,
  );
}

export const fileOf = (
  format: Format,
  name: string,
  parts: readonly Part[],
  bed: BedOfDesign,
  d: Design,
): Promise<ZipEntry> => {
  switch (format) {
    case "3mf":
      return as3mf(name, parts, bed, d);
    case "stl":
      return asStl(name, parts);
    case "obj": {
      const called = titles(parts);
      const bodies = parts.map((p, i) => ({ ...p, name: called[i] ?? p.name }));
      return Promise.resolve({ name: `${name}.obj`, bytes: writeObj(PROGRAM, bodies) });
    }
  }
};
