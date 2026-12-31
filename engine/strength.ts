// How much a pot can carry that hangs, is on the wall or stands on legs: cautiously, from its
// shape and from data sheets. Nothing of it was tested; the reasons for each number are in
// docs/how-it-works.md, "What it carries".
import type { CrossSection, Manifold, ManifoldToplevel as Kernel } from "manifold-3d";
import type { Material as Name } from "../kit/print/estimate.ts";
import { LEG, PEG } from "./extras.ts";
import type { Design } from "./design.ts";

export const MATERIALS = ["pla", "petg", "asa"] as const;
export type Material = (typeof MATERIALS)[number];
/**
 * `layers` is what it takes to pull printed layers apart, in MPa, `lasting` the part of it that is
 * left under a load that never goes, and `soft` where it begins to give way, in °C.
 */
export const MATERIAL: Readonly<
  Record<Material, { name: Name; layers: number; lasting: number; soft: number }>
> = {
  pla: { name: "PLA", layers: 31, lasting: 0.4, soft: 55 },
  petg: { name: "PETG", layers: 23, lasting: 0.5, soft: 65 },
  asa: { name: "ASA", layers: 31, lasting: 0.5, soft: 95 },
};
/** What a usual print reaches of a data sheet, whose samples are dried and printed with care. */
const PRINTED = 0.5;
/** So many times what is safe, it may break. */
const MARGIN = 3;
/** More is never promised, in kg: something else gives way then. */
const MOST = 20;
/** Of wet soil, in kg for each litre. */
const SOIL = 1.2;
/** In m/s². */
const G = 9.81;

/** The holes: how wide, how far below the rim, and what a screw's head lies on. */
export const HOLE = { cord: 2.5, below: 9 };
export const HOOK = { head: 4.5, neck: 2.3, below: 22, up: 6, step: 1.4 };

/** Two lines are full, and what is between them is mostly air; thin walls have no between. */
const LINES = 1.9;
const INFILL = 0.15;
const pulled = (t: number) => Math.min(t, LINES) + INFILL * Math.max(0, t - LINES);
/** What a wall has against bending, for each mm of its width, in mm². */
const bent = (t: number) => (t ** 3 - (1 - INFILL) * Math.max(0, t - LINES) ** 3) / (6 * t);
/** Beside a hole or a notch there is so many times as much. */
const NOTCH = 3;

/** How thick the wall is where it is thinnest around a hole and above; `turn` 0 is the back. */
function wallAt(
  kernel: Kernel,
  pot: Manifold,
  o: { z: number; turn: number; r: number; far: number },
): number {
  const wide = 8 * o.r;
  const strip: CrossSection = new kernel.CrossSection([
    [
      [-wide / 2, 0],
      [wide / 2, 0],
      [wide / 2, o.far],
      [-wide / 2, o.far],
    ],
  ]).rotate(360 * o.turn);
  let least = Infinity;
  // Below may be the rest of a slot.
  for (const by of [0, 1, 2]) {
    const dz = 1.4 * by * o.r;
    const gone = 2 * Math.sqrt(Math.max(0, o.r ** 2 - dz ** 2));
    least = Math.min(
      least,
      pot
        .slice(o.z + dz)
        .intersect(strip)
        .area() /
        (wide - gone),
    );
  }
  return least;
}

/**
 * The highest stress in MPa for each kg that hangs, stands on legs or is on the wall; undefined
 * where a pot only stands. `pot` is upright, with all its holes, and `top` the height of its rim.
 */
export function strain(
  kernel: Kernel,
  d: Pick<Design, "use" | "solid" | "wall" | "floor" | "diameter">,
  pot: Manifold,
  top: number,
): number | undefined {
  if (d.solid || d.use === "stand") return undefined;
  const { max } = pot.boundingBox();
  const far = d.diameter + 60;
  // The holes and all below them hang from what is around them, and openings leave less of it.
  const hole = d.use === "hang" ? top - HOLE.below : top - HOOK.below;
  let least = Infinity;
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const z = d.floor + 1 + (i / steps) * Math.max(0, hole - d.floor - 1);
    least = Math.min(least, pot.slice(z).area());
  }
  const body = (NOTCH * G * (d.wall / pulled(d.wall))) / Math.max(1e-3, least);
  if (d.use === "hang") {
    // Of three cords, two may have it all; they come together at 30° from upright.
    const force = G / 2 / Math.cos(Math.PI / 6);
    const t = Math.min(
      ...[0, 1, 2].map((i) =>
        wallAt(kernel, pot, { z: hole, turn: i / 3 + 1 / 6, r: HOLE.cord, far }),
      ),
    );
    return Math.max(body, held(force, t, HOLE.cord));
  }
  const at = hole + HOOK.up * HOOK.step;
  const t = wallAt(kernel, pot, { z: at, turn: 0, r: HOOK.neck, far });
  // Its weight is out in front of the wall, so it pulls at the screw as well.
  const out = (G * Math.max(0, max[1])) / Math.max(10, at);
  const plate = (0.48 * (1.35 * Math.log(20 / HOOK.head) + 1) * out) / (6 * bent(t));
  return Math.max(body, held(G, t, HOOK.neck) + plate);
}

/** What a pull upwards in a hole does to the wall: beside the hole, and by going past its middle. */
const held = (force: number, t: number, r: number): number =>
  (NOTCH * force) / (4 * r * pulled(t)) + (force * t) / 2 / ((2 * r + 18) * bent(t));

/** The same for legs, of which two may carry all, with a push of a tenth from the side. */
export function legStrain(d: Pick<Design, "legs" | "legHeight">): number {
  const force = G / 2;
  const out = (d.legs === "splayed" ? LEG.splay * d.legHeight : 0) + 0.1 * d.legHeight;
  let most = 0;
  // A leg is a pipe of two lines that gets wider from its foot to its top.
  for (let i = 1; i <= 20; i++) {
    const r = LEG.foot + ((LEG.top - LEG.foot) * i) / 20;
    const inner = r - LINES / 2;
    const section = (Math.PI * (r ** 4 - (1 - INFILL) * inner ** 4)) / (4 * r);
    most = Math.max(most, (force * out * i) / 20 / section);
  }
  // Its shoulder below the plate takes a part, and the peg the rest.
  const inner = PEG - LINES;
  const peg = (PEG ** 4 - (1 - INFILL) * inner ** 4) / (6 * PEG);
  return Math.max(most, (force * Math.max(0, out - LEG.top)) / peg);
}

export interface Carries {
  /** Full of wet soil, with the pot, in kg. */
  full: number;
  /** Up to here it is likely safe, and from there it may break, in kg. */
  safe: number;
  breaks: number;
  zone: "safe" | "unsure" | "breaks";
}

/** `holds` is in ml and `pot`, what it weighs itself, in g; `perKilo` is from `strain`. */
export function carries(
  perKilo: number,
  material: Material,
  { holds, pot }: { holds: number; pot: number },
): Carries {
  const { layers, lasting } = MATERIAL[material];
  const safe = Math.min(MOST, (layers * PRINTED * lasting) / MARGIN / perKilo);
  const breaks = MARGIN * safe;
  const full = (holds * SOIL + pot) / 1000;
  return { full, safe, breaks, zone: full <= safe ? "safe" : full < breaks ? "unsure" : "breaks" };
}
