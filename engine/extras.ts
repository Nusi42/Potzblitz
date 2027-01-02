// What a pot can have besides its watering: a tray that is its own foot, a tray that wraps
// around it, legs, grooves for filament, and holes for glass tubes.
import type { Manifold, ManifoldToplevel as Kernel } from "manifold-3d";
import { solidOf } from "../kit/print/kernel.ts";
import { wraps, type Design } from "./design.ts";
import { behindFace, type Shell } from "./shell.ts";
import { cordsAt, HOOK } from "./holes.ts";
import { stacked } from "./mesh.ts";
import { FLAT_BACK, standsOut, surface } from "./surface.ts";
import { placeAt, TURN } from "./turn.ts";

/** Room between parts that go into each other, on every side. */
export const PLAY = 0.4;
export const sides = (r: number) => Math.max(24, Math.min(128, Math.ceil(r * 3)));
export const tubes =
  ({ Manifold }: Kernel) =>
  (r: number, height: number, x = 0, y = 0, z = 0) =>
    Manifold.cylinder(height, r, r, sides(r)).translate([x, y, z]);

/** How deep the pot's plug goes into the tray, and how far its lugs stand out. */
const PLUG = 6;
const LUG = 1.6;
/** Degrees to turn until it is shut. */
export const SHUT = 40;
/**
 * Lugs and their ways are a thread, so much lower at each degree: turning pulls the pot down onto
 * the slanted seam, which holds it in the middle. Shut there is a trace of play, for prints that
 * come out thicker; where it is left, one turns on for a few degrees until it is tight.
 */
const PITCH = 0.025;
const TRACE = 0.1;
const BEYOND = 8;

/** How deep the water in the hidden tray can get, at most as the setting says. */
export const trayWater = (d: Design): number =>
  Math.max(4, Math.min(d.reservoir, 0.45 * d.height - PLUG - d.floor));

export interface Seam {
  /** The height of the seam where the plug begins, and the plug's radius. */
  h: number;
  plug: number;
  /** The highest place of the seam. */
  top: number;
}
/** Where the pot is parted from its tray. */
export function seam(d: Design, made: Shell): Seam {
  if (d.use === "wall") throw new Error("A hidden tray does not go with a flat back.");
  const h = d.floor + trayWater(d) + PLUG;
  let room = Infinity;
  for (const at of made.hollow) if (at.z <= h + 4) room = Math.min(room, at.r);
  const plug = room - LUG - 2 * PLAY;
  if (plug < 12) throw new Error("The foot is too narrow for a hidden tray.");
  // It rises by 45° from the plug to the outside, so both parts print without supports.
  const s = surface(d);
  let top = h;
  for (let i = 0; i < 180; i++)
    for (let z = h; z < d.height; z += 2)
      if (z - h < s.outer(i / 180, z / d.height) - plug) top = Math.max(top, z);
      else break;
  if (top > 0.7 * d.height) throw new Error("The pot is too low for a hidden tray.");
  return { h, plug, top: top + 2 };
}

/** Parts a pot, given filled and with what its hollow is, into the pot above and the tray below. */
export function parted(
  kernel: Kernel,
  d: Design,
  filled: Manifold,
  hollow: Manifold,
  { h, plug, top }: Seam,
): { upper: Manifold; tray: Manifold; above: Manifold } {
  const { Manifold } = kernel;
  const tube = tubes(kernel);
  const far = d.diameter + 100;
  const turn = (profile: [number, number][], degrees = 360) =>
    Manifold.revolve([profile], sides(plug), degrees);
  const over = (z: number) =>
    turn([
      [0, z],
      [plug, z],
      // A pot that flares further up does not meet the seam again.
      [plug + top - h, z + top - h],
      [plug + far, z + top - h],
      [plug + far, d.height + far + 100],
      [0, d.height + far + 100],
    ]);
  const above = over(h);
  const low = h - PLUG;
  /** Makes a thread of the upper side of a ring that begins at this angle. */
  const thread = (ring: Manifold, from: number) =>
    ring
      .warp((v) => {
        if (v[2] > low + 0.01) v[2] -= PITCH * ((Math.atan2(v[1], v[0]) * 180) / Math.PI + from);
      })
      .rotate([0, 0, from]);
  const lug = turn(
    [
      [plug - 1, low],
      [plug + LUG, low],
      [plug + LUG, low + 1],
      [plug, low + 1 + LUG],
      [plug - 1, low + 1 + LUG],
    ],
    30,
  );
  let upper = filled
    .intersect(above)
    .subtract(hollow.intersect(over(h + 1.42 * d.floor)))
    .add(tube(plug, PLUG + 0.5 * d.floor, 0, 0, low))
    .subtract(tube(plug - 2.4, PLUG + 1.5 * d.floor, 0, 0, low + d.floor));
  const wide = plug + LUG + PLAY + 0.1;
  const way = turn(
    [
      [plug - 1, low - 0.5],
      [wide, low - 0.5],
      // As steep as the lug, and as far above it as there is play when shut.
      [wide, low + 1 + TRACE + LUG - (wide - plug)],
      [plug, low + 1 + TRACE + LUG],
      [plug - 1, low + 1 + TRACE + LUG],
    ],
    32 + SHUT + BEYOND,
  );
  const gate = turn(
    [
      [plug - 1, low - 0.5],
      [wide, low - 0.5],
      [wide, h + 3],
      [plug - 1, h + 3],
    ],
    36,
  );
  let tray = filled.subtract(above).subtract(tube(plug + PLAY, h, 0, 0, d.floor));
  for (let i = 0; i < 3; i++) {
    upper = upper.add(thread(lug, -15).rotate([0, 0, 120 * i]));
    tray = tray
      .subtract(thread(way, -17 - SHUT).rotate([0, 0, 120 * i]))
      .subtract(gate.rotate([0, 0, 120 * i - 18 - SHUT]));
  }
  return {
    upper: whole(drained(kernel, upper, plug - 2.4, low - 1, d.floor + 2)),
    tray: whole(tray),
    above,
  };
}

/** Without the crumbs, up to a 2000th of it, that a cut along a pattern or a flat back leaves. */
export function whole(m: Manifold): Manifold {
  const pieces = m.decompose();
  const real = pieces.filter((p) => p.volume() > Math.max(1, m.volume() / 2000));
  const [first] = real;
  if (!first || real.length === pieces.length) return m;
  return real.slice(1).reduce((all, p) => all.add(p), first);
}

/** Holes in a floor of this radius. */
export function drained(kernel: Kernel, pot: Manifold, r: number, z: number, deep: number) {
  const tube = tubes(kernel);
  const hole = Math.min(3, r / 3);
  const all = [tube(hole, deep, 0, 0, z)];
  if (r > 14)
    for (let i = 0; i < 6; i++) {
      const w = (i * Math.PI) / 3;
      all.push(tube(hole, deep, 0.6 * r * Math.sin(w), 0.6 * r * Math.cos(w), z));
    }
  return pot.subtract(kernel.Manifold.union(all));
}

/** A full body whose radius changes with the angle and the height. */
function raised(
  kernel: Kernel,
  high: number,
  step: number,
  widest: number,
  radius: (a: number, z: number) => number,
): Manifold {
  const n = Math.ceil((TURN * widest) / step);
  const rows = Math.ceil(high / step);
  return stacked(
    kernel,
    Array.from({ length: rows + 1 }, (_, j) => {
      const z = (high * j) / rows;
      return Array.from({ length: n }, (_, i) => {
        return placeAt(i / n, radius(i / n, z), z);
      });
    }),
  );
}

/** How high a tray that wraps around is at its lowest place, and how much higher at its highest. */
export function wrapHigh(d: Design): { low: number; rise: number } {
  const rise = d.trayHigh * Math.min(d.height, 1.5 * d.diameter);
  if (d.wrapEdge === "straight") return { low: Math.max(12, rise), rise: 0 };
  // At most as high as the pot.
  const most = Math.max(12, 0.95 * d.height - rise);
  return { low: Math.min(most, Math.max(12, d.wrapLow * d.height)), rise };
}
/** How much further out its top is: it leans out by 45° at most, to print without supports. */
export function wrapFlare(d: Design): number {
  const { low, rise } = wrapHigh(d);
  return Math.min(d.wrapFlare, 0.9 * (low + rise));
}
/** A tray that follows the pot from below and is higher on one side. Its floor's radius too. */
export function wrapped(
  kernel: Kernel,
  d: Design,
  floor: number,
  step: number,
): { tray: Manifold; r: number } {
  const { Manifold } = kernel;
  const s = surface(d);
  const thick = d.wrapThick;
  const { low, rise } = wrapHigh(d);
  const flare = wrapFlare(d);
  const steps = 40;
  // The pot comes from above, so nothing may be narrower than what is below.
  let widest = 0;
  const wide = Array.from({ length: steps + 1 }, (_, j) => {
    // Close enough together to meet the peaks of a fine pattern.
    for (let n = 0; n < 3; n++) {
      const v = ((low + rise) * 1.1 * (j + n / 3)) / steps / d.height;
      for (let i = 0; i < 720; i++) widest = Math.max(widest, s.outer(i / 720, Math.min(1, v)));
    }
    return widest + 0.6 + (flare * j) / steps;
  });
  const z = (j: number) => floor + ((low + rise) * 1.1 * j) / steps;
  const last = wide[steps] ?? 0;
  const turn = (profile: [number, number][]) => Manifold.revolve([profile], sides(last));
  const r = (wide[0] ?? 0) + thick;
  // The pattern of the pot goes on around it, without the border that it has there.
  const all = surface({ ...d, plain: 0, plainTilt: 0, patternWide: 1, inlaid: false });
  const full = floor + (low + rise) * 1.1;
  const outside = d.trayPattern
    ? raised(kernel, full, step, last + thick, (a, h) => {
        const t = Math.min(steps, Math.max(0, ((h - floor) / (full - floor)) * steps));
        const [i, j] = [Math.floor(t), Math.ceil(t)];
        const w = (wide[i] ?? last) + ((wide[j] ?? last) - (wide[i] ?? last)) * (t - i);
        const v = Math.min(0.97, Math.max(0, h) / d.height);
        return w + thick + d.depth * all.much(a, v);
      })
    : turn([
        [0, 0],
        [r, 0],
        ...wide.map((w, j): [number, number] => [w + thick, z(j)]),
        [0, z(steps)],
      ]);
  const whole = outside.subtract(
    turn([
      [0, floor],
      ...wide.map((w, j): [number, number] => [w, z(j)]),
      [last, z(steps) + 1],
      [0, z(steps) + 1],
    ]),
  );
  if (d.wrapEdge === "straight") return { tray: whole.trimByPlane([0, 0, -1], -(floor + low)), r };
  const turned = (d.wrapTurn * Math.PI) / 180;
  if (d.wrapEdge !== "slant") {
    const n = d.wrapWaves * Math.ceil(240 / d.wrapWaves / 2) * 2;
    const far = 1.2 * (last + thick + d.depth);
    const edge = Array.from({ length: n }, (_, i) => {
      const a = i / n;
      const x = a * d.wrapWaves;
      const up =
        d.wrapEdge === "waves" ? 0.5 - 0.5 * Math.cos(TURN * x) : 1 - Math.abs(2 * (x % 1) - 1);
      const w = TURN * a + turned;
      return [far * Math.sin(w), -far * Math.cos(w), floor + low + rise * up] as const;
    });
    // Once more further in, so the edge is level across the wall.
    const inner = edge.map(([x, y, z]) => [x / 2, y / 2, z] as const);
    const down = edge.map(([x, y]) => [x, y, -1] as const);
    return { tray: whole.intersect(stacked(kernel, [down, edge, inner])), r };
  }
  // Below a plane that rises to the back on the right.
  const slope = rise / 2 / (last + thick);
  const [x, y] = [slope * Math.sin(0.6 - turned), slope * Math.cos(0.6 - turned)];
  const middle = floor + low + rise / 2;
  return { tray: whole.trimByPlane([x, y, -1], -middle / Math.hypot(x, y, 1)), r };
}

/** The floor that legs go into, and the square peg on each. */
export const LEG_FLOOR = 8;
export const PEG = 7;
/** The play of a peg on each side, and how far the ridge on each side stands out: it is pressed in. */
export const GRIP = { play: 0.1, ridge: 0.25 };
/** Half as wide at the foot and at the top, and how far out it stands for its height, if splayed. */
export const LEG = { foot: 5, top: 8, splay: 0.25 };
/** Legs for a plate with this radius at each angle, to print and in place, and their sockets. */
export function legs(
  { Manifold }: Kernel,
  d: Design,
  radius: (a: number) => number,
): { legs: Manifold; fitted: Manifold; sockets: Manifold } {
  const n = d.legCount;
  const out = d.legs === "splayed" ? LEG.splay * d.legHeight : 0;
  const all: Manifold[] = [];
  const fitted: Manifold[] = [];
  const sockets: Manifold[] = [];
  const square = (half: number, z: number) =>
    Manifold.cube([2 * half, 2 * half, 0.01], true).translate([0, 0, z]);
  // The first layers of the plate are pressed wide, so the hole is wider there.
  const open = PEG / 2 + GRIP.play;
  const socket = Manifold.cube([2 * open, 2 * open, 12], true).add(
    Manifold.hull([square(open + 0.7, 0), square(open + 0.6, 0.2), square(open, 0.8)]),
  );
  const ridge = (stand: number, z: number) =>
    Manifold.cylinder(0.01, 1, 1, 4)
      .scale([stand + 0.5, 0.6 + stand, 1])
      .translate([PEG / 2 - 0.5, 0, z]);
  const ridged = Manifold.hull([ridge(GRIP.ridge, 0), ridge(GRIP.ridge, 4), ridge(0, 5.3)]);
  const peg = Manifold.union([
    Manifold.cube([PEG, PEG, 6], true).translate([0, 0, 2]),
    Manifold.hull([square(PEG / 2, 5), square(PEG / 2 - 0.4, 5.39)]),
    ...[0, 90, 180, 270].map((turned) => ridged.rotate([0, 0, turned])),
  ]);
  for (let i = 0; i < n; i++) {
    const a = (i + 0.5) / n;
    const r = radius(a) - 10;
    if (2 * r * Math.sin(Math.PI / n) < 18)
      throw new Error("The foot is too narrow for these legs.");
    const w = TURN * a;
    sockets.push(
      socket.rotate([0, 0, (180 * w) / Math.PI]).translate([r * Math.sin(w), -r * Math.cos(w), 0]),
    );
    const disc = (r: number, y: number, z: number) =>
      Manifold.cylinder(0.2, r, r, 40).translate([0, y, z]);
    const leg = Manifold.hull([disc(LEG.foot, -out, 0), disc(LEG.top, 0, d.legHeight - 0.2)]).add(
      peg.translate([0, 0, d.legHeight]),
    );
    all.push(leg.translate([20 * i, 0, 0]));
    fitted.push(
      leg.rotate([0, 0, (180 * w) / Math.PI]).translate([r * Math.sin(w), -r * Math.cos(w), 0]),
    );
  }
  return {
    legs: Manifold.union(all),
    fitted: Manifold.union(fitted),
    sockets: Manifold.union(sockets),
  };
}

/** Two little feet in front of what has this radius there, their soles on the ground. */
export function littleFeet(
  { Manifold }: Kernel,
  d: Design,
  radius: (a: number) => number,
): Manifold {
  const size = Math.min(22, 0.13 * Math.min(d.height, d.diameter));
  const side = 1.45 * size;
  const a = Math.asin(Math.min(0.7, side / radius(0))) / TURN;
  const front = Math.sqrt(Math.max(0, radius(a) ** 2 - side ** 2));
  const one = Manifold.sphere(size, 64)
    .scale([1, 1.25, 1.15])
    .translate([side, -front - 0.35 * size, 0.65 * size]);
  return Manifold.union([one, one.mirror([1, 0, 0])]).trimByPlane([0, 0, 1], 0);
}

/** The heights of the grooves for filament, in mm. */
export function grooves(d: Design): number[] {
  const n = Math.min(d.bands, 1 + Math.floor((d.height - 8) / d.bandGap));
  const half = ((n - 1) * d.bandGap) / 2;
  const middle = Math.min(d.height - 4 - half, Math.max(4 + half, d.bandsUp * d.height));
  return Array.from({ length: n }, (_, i) => middle - half + i * d.bandGap);
}
/** The wall it takes to hold filament, in mm. */
export const GROOVED_WALL = 1.8;
/** Grooves to press filament of 1.75 mm into, a little narrower where it goes in. */
export function grooved(kernel: Kernel, d: Design, step: number): Manifold {
  if (!d.solid && d.wall < GROOVED_WALL) throw new Error("The wall is too thin for grooves.");
  const s = surface(d);
  const deep = d.solid ? 1.5 : Math.min(1.5, d.wall - 0.8);
  const r = 0.93;
  const beyond = standsOut(d) + 2;
  const behind = behindFace(kernel, d, deep, step);
  // Going around: away from the middle and up.
  const profile: [number, number][] = [
    [beyond, 1.2],
    [0, 0.8],
    ...Array.from({ length: 7 }, (_, i): [number, number] => {
      const w = Math.PI / 2 + (Math.PI * i) / 6;
      return [r - deep + r * Math.cos(w) - 0.001, r * Math.sin(w)];
    }),
    [0, -0.8],
    [beyond, -1.2],
  ];
  const k = profile.length;
  const around = Math.ceil(Math.max(60, (Math.PI * d.diameter) / step));
  const all = grooves(d).map((height) => {
    const v = height / d.height;
    const at = new Float32Array(3 * k * around);
    const triangles: number[] = [];
    for (let i = 0; i < around; i++) {
      const a = i / around;
      const turned = s.turned(a, v);
      profile.forEach(([out, up], j) => {
        at.set(
          placeAt(turned, (behind ? s.outer(a, v) : s.base(a, v)) + out, s.z(a, v) + up),
          3 * (i * k + j),
        );
        const [p, q] = [i * k + j, i * k + ((j + 1) % k)];
        const [pn, qn] = [((i + 1) % around) * k + j, ((i + 1) % around) * k + ((j + 1) % k)];
        triangles.push(p, qn, q, p, pn, qn);
      });
    }
    return solidOf(kernel, { positions: at, triangles: new Uint32Array(triangles) });
  });
  const cut = kernel.Manifold.union(all);
  return behind ? cut.subtract(behind) : cut;
}

/** Holes for glass tubes from the rim to the floor, one in the middle or all in a ring. */
export function tubeHoles(kernel: Kernel, d: Design, made: Shell): Manifold {
  const r = d.tubeWidth / 2 + 0.3;
  let room = Infinity;
  for (const h of made.hollow) room = Math.min(room, h.r);
  const ring = d.tubes === 1 ? 0 : room - r;
  if (ring < 0 || r > room || (d.tubes > 1 && 2 * ring * Math.sin(Math.PI / d.tubes) < 2 * r + 1.2))
    throw new Error("The tubes do not fit into this pot.");
  const long = d.height + d.rimHeight + 10;
  return kernel.Manifold.union(
    Array.from({ length: d.tubes }, (_, i) => {
      const w = (TURN * i) / d.tubes;
      return tubes(kernel)(r, long, ring * Math.sin(w), -ring * Math.cos(w), d.floor);
    }),
  );
}

/** A saucer with a hole in its rim for each cord of the pot. */
export function roped(
  kernel: Kernel,
  d: Design,
  saucer: Manifold,
  floor: number,
  height: number,
): Manifold {
  // A rim that is cut at a slant is lowest at this height.
  const rim = wraps(d) ? floor + wrapHigh(d).low : height;
  const r = Math.min(d.hangHole / 2, 3);
  const { max } = saucer.boundingBox();
  const one = kernel.Manifold.cylinder(2 * Math.max(max[0], max[1]), r, r, 24)
    .rotate([-90, 0, 0])
    .translate([0, 0, rim - r - 2.5]);
  return saucer.subtract(
    kernel.Manifold.union(cordsAt(d).map((turn) => one.rotate([0, 0, 360 * turn]))),
  );
}

/** The back of a saucer for the wall: how thick, how wide it goes up, and the room to the pot. */
const BACK = { thick: 3, wide: 56, room: 0.4 };
/** A saucer with a flat back, which goes up behind the pot and hangs on the same screw. */
export function backed(
  kernel: Kernel,
  d: Design,
  saucer: Manifold,
  floor: number,
  top: number,
): Manifold {
  const { Manifold } = kernel;
  const from = (FLAT_BACK * d.diameter) / 2 + BACK.room;
  const { min, max } = saucer.boundingBox();
  const wide = max[0] - min[0] + 2;
  const slab = (w: number, high: number) =>
    Manifold.cube([w, BACK.thick, high]).translate([-w / 2, from, 0]);
  const z = floor + top - HOOK.below;
  const hole = (r: number, up: number) =>
    Manifold.cylinder(BACK.thick + 2, r, r, 32)
      .rotate([-90, 0, 0])
      .translate([0, from - 1, z + up]);
  const holes = [hole(HOOK.head, 0)];
  for (let i = 1; i <= HOOK.up; i++) holes.push(hole(HOOK.neck, i * HOOK.step));
  return saucer
    .trimByPlane([0, -1, 0], -(from + BACK.thick / 2))
    .add(saucer.hull().intersect(slab(wide, max[2])))
    .add(slab(Math.min(BACK.wide, 0.5 * d.diameter), floor + top - 4))
    .subtract(Manifold.union(holes));
}
