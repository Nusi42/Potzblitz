// A shade to put over a light: what of it is not as in a pot, and what does not go well with it.
import type { Manifold, ManifoldToplevel as Kernel } from "manifold-3d";
import { evenly, patterned, settled, type Design } from "./design.ts";
import { shell, type Shell } from "./shell.ts";
import { aside, standsOut } from "./surface.ts";
import { LINE } from "./takes.ts";
import { faceted } from "./textures.ts";

export interface Lamp {
  /** How wide a round light can be that goes in from below and stands in the middle, in mm. */
  room: number;
  /** How wide the opening at the top is at its narrowest, in mm. */
  top: number;
  /** Where the light is, in the shade as it stands. */
  at: readonly [x: number, y: number, z: number];
  /** How thick the wall is that the slicer makes, in vase mode: the solid has none. */
  wall?: number;
}

/** So high a light may be that stands on the table, and about there it shines, in mm. */
const HIGH = 30;
const SHINES = 25;

export const lampAt = (d: Pick<Design, "height">): Lamp["at"] => [
  ...([0, 0] as const),
  Math.min(SHINES, d.height / 3),
];

/** What is free inside of the shade `made`, which is settled. */
export function inLamp(d: Design, made: Shell): Lamp {
  // In vase mode there is a hollow only once it is sliced.
  const { hollow, mouth } = d.solid
    ? shell({ ...d, solid: false, lightEven: "yes", wall: LINE }, 3)
    : made;
  let room = Infinity;
  // The air goes up past the light, and a neck can be narrower than the rim.
  let neck = Math.min(mouth, hollow.at(-1)?.r ?? 0);
  let beside = true;
  for (const { z, r } of hollow) {
    if (beside) room = Math.min(room, r - Math.hypot(...aside(d, z)));
    else neck = Math.min(neck, r);
    if (z >= HIGH) beside = false;
  }
  return {
    room: 2 * room,
    top: 2 * neck,
    at: lampAt(d),
    ...(d.solid ? { wall: LINE } : {}),
  };
}

/** What to cut away at the foot for the cable: as high as it is wide, and round above. */
export function notchOf({ CrossSection }: Kernel, d: Design): Manifold {
  const r = d.notchWide / 2;
  const far = d.diameter / 2 + standsOut(d) + 20;
  return CrossSection.circle(r, 32)
    .translate([0, r])
    .add(CrossSection.square([2 * r, r + 1]).translate([-r, -1]))
    .extrude(far)
    .rotate([90, 0, d.notchAround]);
}

/** What keeps a lamp from being a good one, for the page to say. The numbers are not tested. */
export type Hint =
  /** The light does not go in: how wide it is, and the room. */
  | { what: "too wide"; wide: number; room: number }
  /** Nobody said how wide the light is: as wide as this it can be, with air around it. */
  | { what: "up to"; wide: number }
  /** It comes closer to the wall than `AIR`. */
  | { what: "close" }
  /** Warm air does not get out well. */
  | { what: "narrow top" }
  /** So thick a wall gets infill, which shows in the light. */
  | { what: "infill" }
  /** In vase mode the wall is equally thick everywhere, so there are no shadows. */
  | { what: "even" }
  /** The slicer has to leave out the bottom. */
  | { what: "vase" };
/** In mm: the air beside a light, the least opening at the top, and a wall that is always full. */
export const AIR = 10;
const LEAST_TOP = 30;
/** A narrower light is hardly to be had. */
const LEAST_LIGHT = 20;
const FULL = 1.9;

/** `said` is whether the user has said how wide the light is. */
export function hintsOf(given: Design, { room, top }: Lamp, said = true): Hint[] {
  const d = settled(given);
  const wide = d.lightWide;
  const thick = d.wall + (evenly(d) ? 0 : standsOut(d));
  const close = wide + 2 * AIR > room;
  const most = Math.floor(room - 2 * AIR);
  const fits: Hint[] =
    !said && close && most >= LEAST_LIGHT
      ? [{ what: "up to", wide: most }]
      : wide > room
        ? [{ what: "too wide", wide, room }]
        : close
          ? [{ what: "close" }]
          : [];
  return [
    ...fits,
    ...(top < LEAST_TOP ? [{ what: "narrow top" } as const] : []),
    ...(!d.solid && thick > FULL ? [{ what: "infill" } as const] : []),
    ...(d.solid && patterned(d) && !faceted(d) ? [{ what: "even" } as const] : []),
    ...(d.solid ? [{ what: "vase" } as const] : []),
  ];
}
