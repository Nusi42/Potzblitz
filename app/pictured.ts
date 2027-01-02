// Small pictures of designs for the page: of the catalogue, and of what a choice makes of the pot.
import type { ManifoldToplevel as Kernel } from "manifold-3d";
import { build, type PartName } from "../engine/build.ts";
import { arched, notched, onFeet, onStump, settled, type Design } from "../engine/design.ts";
import { inPlace } from "../engine/files.ts";
import { CREAM, plain, usualOn, worn, type Filament } from "../engine/filaments.ts";
import { grouped } from "../engine/group.ts";
import { lampAt } from "../engine/lamp.ts";
import { shell } from "../engine/shell.ts";
import { aside, leaned } from "../engine/surface.ts";
import { LINE } from "../engine/takes.ts";
import { rimOf, thumb, THUMB, type Lit } from "../engine/thumb.ts";
import { passes } from "../kit/print/film.ts";
import { painted } from "../engine/zones.ts";
import type { Painted } from "./paint.ts";
import { coloured } from "./wear.ts";

/**
 * The light in a lamp; each of what is drawn is in one of the filaments of `of`, which is asked
 * only once everything that is seen is known.
 */
function litIn(d: Design, of: () => readonly (Filament | undefined)[]): Lit | undefined {
  if (!d.light) return undefined;
  const [usual = plain(CREAM)] = usualOn(true, true);
  let known: ReturnType<typeof of> | undefined;
  return {
    ...{ at: lampAt(d), middle: (z) => aside(d, z), usual: 0.45 * d.diameter },
    through: (which, mm) => passes((known ??= of())[which] ?? usual, mm),
    ...(d.solid && { wall: LINE }),
  };
}

/** A small picture of the pot, or of its rim. `kernel` gives one that builds nothing else. */
export async function pictured(
  kernel: () => Promise<Kernel>,
  given: Design,
  tilt?: number,
  rim = false,
): Promise<Painted> {
  const as = settled(given);
  // A notch on the far side is not seen, and would have to be cut.
  const design = { ...as, notch: as.notch && Math.abs(as.notchAround) < 100 };
  const lit = design.light && { lit: true };
  const step = Math.max(design.diameter, design.height) / 70;
  const filamentsOf = (parts: Parameters<typeof worn>[0]) => {
    const { all, of } = worn(parts, design);
    return of.map((i) => all[i]);
  };
  const coloursOf = (filaments: readonly (Filament | undefined)[]) =>
    filaments.map((f) => f?.colour ?? "");
  // Openings are cut, which takes the kernel.
  if (
    design.open !== "none" ||
    ["wrap", "moat"].includes(design.water) ||
    grouped(design) ||
    onFeet(design) ||
    onStump(design) ||
    notched(design) ||
    (design.form !== "top" && !design.solid)
  ) {
    const parts = build(
      await kernel(),
      {
        ...design,
        water: design.water === "wrap" || design.water === "moat" ? design.water : "none",
        aroundWater: "none",
      },
      step,
    ).parts;
    const shown = [
      ...(["saucer", "side"] as const),
      ...(onStump(design) ? (["legs"] as const) : []),
      // It is seen through them.
      ...(arched(design) ? (["inner"] as const) : []),
    ] as PartName[];
    const pot = parts
      .filter((p, i) => i === 0 || p.inPot || shown.includes(p.name))
      .map((p) => ({ ...p, positions: inPlace(p) }));
    const filaments = filamentsOf(pot);
    const several = new Set(worn(pot, design).of).size > 1;
    const light = litIn(design, () => (several ? filaments : []));
    const picture = thumb(pot, THUMB, tilt, undefined, light);
    return several
      ? { ...picture, ...lit, colours: coloursOf(filaments) }
      : { light: picture.light, ...lit };
  }
  const made = shell(design, step);
  const solid = { ...made, positions: leaned(design, made.positions) };
  const side = rim ? 2 * THUMB : THUMB;
  if (coloured(design)) {
    // `parts` grows while the picture is drawn, by each of them that is seen.
    const { parts, at } = painted(design);
    const filaments = () => filamentsOf(parts);
    const picture = thumb([solid], side, tilt, at, litIn(design, filaments));
    const colours = coloursOf(filaments());
    return rim
      ? { light: rimOf(picture.light, THUMB), which: rimOf(picture.which, THUMB), ...lit, colours }
      : { ...picture, ...lit, colours };
  }
  const plainly = litIn(design, () => []);
  const { light } = thumb([solid], side, tilt, undefined, plainly);
  return { light: rim ? rimOf(light, THUMB) : light, ...lit };
}
