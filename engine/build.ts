// Turns a design into the parts to print: the pot, and what its watering needs.
import type { Manifold, ManifoldToplevel as Kernel } from "manifold-3d";
import { solidOf, trianglesOf } from "../kit/print/kernel.ts";
import type { Pixels } from "../kit/print/picture.ts";
import type { Triangles } from "../kit/print/stl.ts";
import { archClosed, arches, archLow } from "./arches.ts";
import { arms } from "./arms.ts";
import {
  arched,
  DEFAULTS,
  hasReservoir,
  hiddenTray,
  lined,
  moated,
  notched,
  onFeet,
  onLegs,
  onStump,
  onTubes,
  opened,
  settled,
  wraps,
  type Design,
} from "./design.ts";
import * as extras from "./extras.ts";
import { group, grouped, middleTray, watering, type Side } from "./group.ts";
import { inLamp, notchOf, type Lamp } from "./lamp.ts";
import { covers, marked } from "./marks.ts";
import { moat, type Moat } from "./moat.ts";
import { openings, skinned } from "./openings.ts";
import { shell, type Shell } from "./shell.ts";
import { aside, boxAround, surface } from "./surface.ts";
import { cordsAt, cordsBelow, HOOK, RING as THICKER, rings } from "./holes.ts";
import { legStrain, strain } from "./strength.ts";
import { float, notched as gapped, type Float } from "./float.ts";
import { stump } from "./stump.ts";
import { tipsAt } from "./tipping.ts";
import { innerPot, onTray, trayHigh, type Inner, type OnTray } from "./trays.ts";
import { roomUnder, roomy, window, windowAt } from "./window.ts";
import { cutUp, type Zone } from "./zones.ts";

export type PartName =
  | ("pot" | "side" | "picture" | "text" | "tray" | "saucer" | "legs")
  | ("inner" | "insert" | "stand" | "cup" | "float" | "dipstick")
  | Zone;
export interface Part extends Triangles {
  name: PartName;
  /** What it is called in a file, if that is not its name. */
  called?: string;
  size: [number, number, number];
  /** Of a coloured picture. */
  colour?: string;
  /** Of stripes: how many filaments after the one that is chosen for them. */
  turn?: number;
  /** Of a pot or a tray that is nothing but this zone: that says its filament. */
  zone?: Zone;
  /** It lies in the pot, in the place it has there. */
  inPot: boolean;
  /** How it is put together: moved by so much, or like this where it is turned as well. */
  fits: readonly [number, number, number] | Triangles;
}
export interface Built {
  /** Each as it is printed, its middle at 0, 0. */
  parts: Part[];
  /** What the pot holds up to its rim, and its reservoir, in ml. */
  holds: number;
  water: number;
  /** No opening is so high up that the skin that was asked for closes it. */
  skinless: boolean;
  /** Where the opening in the wall really begins and ends, or how far down arches go, in mm. */
  window?: { low: number; high: number };
  /** How wide, deep and high the room for cork or foam in the float is, in mm. */
  cork?: [number, number, number];
  /** The part of the outside that leans out too far to print well. */
  steep: number;
  /** How far it can be tilted before it falls over, in degrees, if it stands. */
  tips?: number;
  /** The highest stress for each kg, in MPa, of a pot that hangs or is on legs. */
  strain?: number;
  /** Of a shade to put over a light. */
  lamp?: Lamp;
  /** What could not be made, and why. */
  problems: string[];
}

const { PLAY, sides } = extras;
/** The insert: its wall, its floor, and how far its rim stays below the pot's as a rule. */
const INSERT = { wall: 1.6, floor: 2, below: 3 };
/** As high an inner pot was before one could choose it, in mm above the rim. */
const INNER_BELOW = -3;
/** The tube to fill in water, which the float's stem comes up through: its radius outside and inside. */
const TUBE = { out: 8, in: 6.6 };
/** The wall of the ring that the insert stands on. */
const RING = 2.4;
/** Why `liner` finds no room. */
const NO_INSERT = [
  "An insert does not fit in front of a flat back.",
  "The pot is too low for this much water.",
  "The opening is too narrow for an insert.",
];
/** So much of the tube is above the inside of the ring. Never changed, so that printed pots go on. */
const AISLE = { wide: 8, deep: 2.4 };
/** The hole that a cup of soil hangs in, or the cords. */
const CUP = { least: 5, most: 14, wall: 1.4, brim: 3 };
const LEAST_INSERT = CUP.least + 2 * TUBE.out + 7;

/** `pixels` are those of the design's picture, if it has one that can be read. */
export function build(kernel: Kernel, given: Design, step: number, pixels?: Pixels): Built {
  const unread = given.picture.what !== "" && !pixels;
  const d = settled(unread ? { ...given, picture: { ...given.picture, what: "" } } : given);
  const { Manifold } = kernel;
  const tube = extras.tubes(kernel);
  const solid = (m: Triangles) => solidOf(kernel, m);
  const made = shell(d, step);
  /** Closed by a roof, and opened at its side at the end. */
  const roofed = d.form === "side";
  if (roofed) made.top = d.height;
  const inside = () => {
    if (!made.apart) return Manifold.union([]);
    const room = solid(made.apart.hollow);
    return roofed ? roomUnder(kernel, d, room) : room;
  };
  // What goes in from above has to pass the thicker places around the holes.
  if (d.use === "hang" && d.hangStrong)
    for (const h of made.hollow)
      if (h.z > made.top - cordsBelow(d) - d.hangHole / 2 - THICKER.wide - THICKER.thick)
        h.r -= THICKER.thick;
  const parts: Part[] = [];
  let place: readonly [number, number, number] = [0, 0, 0];
  const bentWall = d.form === "arms";
  /** `fits` is how high it stands in the pot as it is put together, or all of it there. */
  const add = (
    name: PartName,
    solid: Manifold,
    fits: number | Manifold = 0,
    inPot = false,
    { colour, turn, zone }: Pick<Part, "colour" | "turn" | "zone"> = {},
    /** It with all that was cut out of it, which says where it stands. */
    whole = solid,
  ) => {
    const { min, max } = whole.boundingBox();
    const size = [0, 1, 2].map((k) => (max[k] ?? 0) - (min[k] ?? 0)) as Part["size"];
    // What belongs into the pot moves with it.
    if (!inPot) place = [-(min[0] + max[0]) / 2, -(min[1] + max[1]) / 2, -min[2]];
    const placed = solid.translate([...place]);
    // Rounded to what a file holds, a bent wall can leave crumbs without a volume.
    const mesh = trianglesOf(
      bentWall ? extras.whole(solidOf(kernel, trianglesOf(placed))) : placed,
    );
    parts.push({
      name,
      ...(d.light && name === "pot" ? { called: "shade" } : {}),
      size,
      ...mesh,
      inPot,
      fits: typeof fits === "number" ? [-place[0], -place[1], fits - place[2]] : trianglesOf(fits),
      ...(colour === undefined ? {} : { colour }),
      ...(turn === undefined ? {} : { turn }),
      ...(zone === undefined ? {} : { zone }),
    });
  };
  /** It without its hollow. */
  const outside = () => solid(shell({ ...d, solid: true }, step));
  /** A hole through the wall at the back or, `turn` turns on, elsewhere. */
  const through = (r: number, z: number, turn = 0) =>
    Manifold.cylinder(d.diameter + 60, r, r, 32)
      .rotate([-90, 0, 0])
      .translate([0, 0, z])
      .rotate([0, 0, 360 * turn]);
  const reservoir = hasReservoir(d);
  /** What goes into a pot inside that is higher than usual, in ml. */
  let inner: number | undefined;
  let water = 0;

  const problems: string[] = [];
  /** Runs what may have no room; the rest is still worth having. */
  const attempt = (work: () => void): boolean => {
    try {
      work();
      return true;
    } catch (e) {
      const why = e instanceof Error ? e.message : String(e);
      if (!problems.includes(why)) problems.push(why);
      return false;
    }
  };
  if (unread)
    attempt(() => {
      throw new Error("The picture is damaged.");
    });
  if (d.form === "arms") return withArms();
  // Not as in vase mode: a flush pattern does not stand out.
  const filled = () => solid(shell(d, step, step, true));
  let pot = roofed ? filled().subtract(inside()) : solid(made);
  const uncut = pot;
  const tray = hiddenTray(d);
  let seam: extras.Seam | undefined;
  let hollow: Manifold | undefined;
  if (tray)
    attempt(() => {
      seam = extras.seam(d, made);
      if (made.apart) [pot, hollow] = [roofed ? filled() : solid(made.apart.filled), inside()];
      water = (Math.PI * (seam.plug + PLAY) ** 2 * extras.trayWater(d)) / 1000;
    });
  if (onTubes(d))
    attempt(() => {
      const holes = extras.tubeHoles(kernel, d, made);
      pot = solid(shell({ ...d, solid: true }, step)).subtract(holes);
    });
  let fused: Moat | undefined;
  if (moated(d))
    attempt(() => {
      fused = moat(kernel, d, outside(), step);
      water = fused?.water ?? 0;
    });
  let open = opened(d);
  let skinless = false;
  /** What stays closed below an opening. */
  const shut = seam?.top ?? fused?.top ?? (notched(d) ? d.notchWide : d.floor);
  /** What goes from the front of the pot, with all that is on it there. */
  let away: Manifold | undefined;
  let cork: Built["cork"];
  let really: Built["window"];
  if (roofed) {
    attempt(() => {
      const at = windowAt(d, shut);
      if (!roomy(at)) throw new Error("There is no room for openings.");
      away = window(kernel, d, shut);
      really = at;
    });
  }
  const inArches = arched(d);
  if (inArches)
    attempt(() => {
      away = arches(kernel, d, archClosed(d, shut));
      if (!away) throw new Error("There is no room for openings.");
      really = { low: archLow(d, archClosed(d, shut)), high: d.height };
    });
  else if (open)
    attempt(() => {
      if (d.open === "arches") throw new Error("Only a pot that stands can have arches.");
      // Above the water, and away from the holes to hang it by.
      const from = (reservoir ? d.floor + d.reservoir : shut) + 4;
      const to =
        d.height -
        { stand: 6, hang: cordsBelow(d) + d.hangHole / 2 + (d.hangStrong ? 8 : 4.5), wall: 32 }[
          d.use
        ];
      const closed = [...covers(d, d.picture, pixels), ...covers(d, d.text, undefined)];
      const holes = to - from < 12 ? undefined : openings(kernel, d, from, to, closed);
      if (!holes) throw new Error("There is no room for openings.");
      pot = extras.whole(pot.subtract(holes.holes));
      open = holes.through;
      skinless = d.openSkin > 0 && holes.closed === 0;
      if (d.openSkin > 0 && !skinned(d))
        throw new Error("The wall is too thin for a skin behind the openings.");
    });
  if (fused) pot = extras.whole(pot.subtract(fused.drains));
  if (d.bands > 0)
    attempt(() => {
      pot = pot.subtract(extras.grooved(kernel, d, step));
    });

  // Behind a flat back is no cup that could hold what comes through.
  const kept = fused && d.use === "wall" ? fused.kept(uncut) : undefined;
  if (kept) pot = pot.add(kept);

  if (!d.solid) {
    if (middleTray(d) && !grouped(d))
      pot = extras.drained(kernel, pot, made.hollow[0]?.r ?? 0, -1, 2 * d.floor + 2);
    if (d.use === "hang") {
      if (d.hangStrong) {
        const from = hollow ? pot.subtract(hollow) : pot;
        const thicker = rings(kernel, d, { pot: from, full: outside(), top: made.top });
        // One with a hidden tray is hollowed later.
        if (hollow) hollow = hollow.subtract(thicker);
        else pot = pot.add(thicker);
      }
      for (const turn of cordsAt(d))
        pot = pot.subtract(through(d.hangHole / 2, made.top - cordsBelow(d), turn));
    }
    if (d.use === "wall") {
      // A screw's head goes in below, its neck slides up.
      const z = made.top - HOOK.below;
      pot = pot.subtract(through(HOOK.head, z));
      for (let i = 1; i <= HOOK.up; i++) pot = pot.subtract(through(HOOK.neck, z + i * HOOK.step));
    }
    if (reservoir) {
      water = made.holds(d.floor + d.reservoir);
      if (d.overflow) pot = pot.subtract(through(2, d.floor + d.reservoir - 2, 0.25));
    }
  }
  const stress = onLegs(d) ? legStrain(d) : strain(kernel, d, pot, made.top);
  const joined = grouped(d) ? attemptGroup() : undefined;
  /** What a solid gets where little feet go through it, so that they end inside its wall. */
  const outOf = (feet: Manifold, full: Manifold, by: number) => {
    const { min, max } = full.boundingBox();
    const wide = Math.max(max[0] - min[0], max[1] - min[1]);
    const to = (wide + 2 * by) / wide;
    return feet.subtract(full.scale([to, to, 1]));
  };
  const below =
    !d.solid && (["saucer", "tray"].includes(d.water) || (wraps(d) && (!joined || middleTray(d))));
  /** They belong to the pot, or to what is below it. */
  const potFeet =
    onFeet(d) && !fused && !(below && d.water !== "tray")
      ? outOf(
          extras.littleFeet(kernel, d, (a) => surface(d).base(a, 0.05)),
          outside(),
          -Math.min(0.5, d.wall / 3),
        )
      : undefined;
  const marks: (Pick<Part, "name" | "colour" | "turn"> & { solid: Manifold })[] = [];
  for (const name of ["picture", "text"] as const)
    attempt(() => {
      const done = marked(kernel, d, pot, d[name], name === "picture" ? pixels : undefined, step);
      pot = done.pot;
      // A text goes over the picture.
      if (name === "text")
        for (const m of marks) for (const o of done.own) m.solid = m.solid.subtract(o.solid);
      marks.push(...done.own.map((o) => ({ name, ...o })));
    });
  if (fused && marks.length > 0) {
    // In the pot the picture and the text go before the cup, around it the cup before them.
    const around = fused.cup.subtract(outside());
    for (const m of marks) m.solid = m.solid.subtract(around);
    fused.cup = marks.reduce((all, m) => all.subtract(m.solid), fused.cup);
  }
  if (kept) pot = pot.add(marks.reduce((all, m) => all.subtract(m.solid), kept));
  if (notched(d)) away = Manifold.union([...(away ? [away] : []), notchOf(kernel, d)]);
  if (away) {
    const gone = away;
    pot = extras.whole(pot.subtract(gone));
    for (const m of marks) m.solid = m.solid.subtract(gone);
  }
  /** In a group it stands on a tray that is cut like it. */
  let middle: OnTray | undefined;
  if (joined && middleTray(d))
    attempt(() => {
      const others = Array.from({ length: d.around }, (_, i) =>
        joined.put(joined.sides[i]?.full ?? outside(), i),
      );
      middle = onTray(kernel, d, { pot, full: outside(), others });
    });
  // All that is done to a pot is done while it is straight.
  const bent = (m: Manifold) =>
    d.leaning === "none"
      ? m
      : m.warp((p) => {
          const [x, y] = aside(d, p[2]);
          p[0] += x;
          p[1] += y;
        });
  /** A part with what it has in colours of their own. */
  const addMarked = (name: PartName, straight: Manifold, only: (m: Manifold) => Manifold) => {
    // What joins it to others has the filament of the pot, whatever is around it.
    const more = fused?.cup ?? joined?.tails ?? (seam && name === "pot" ? undefined : potFeet);
    // A cup lies partly in the pot, so that they are one.
    const tails = fused ? more : more && only(more).subtract(straight);
    const body = bent(tails ? straight.add(tails) : straight);
    let left = straight;
    const own: ReturnType<typeof cutUp>["own"] = [];
    attempt(() => {
      const cut = cutUp(kernel, d, straight, step);
      left = tails ? cut.pot.add(tails) : cut.pot;
      own.push(...cut.own);
      if (fused) for (const o of own) o.solid = o.solid.subtract(fused.cup);
    });
    // Something has to be there that the others lie in.
    const host = left.volume() < 1 ? own.pop() : undefined;
    if (host) add(name, bent(host.solid), 0, false, { zone: host.name, turn: host.turn }, body);
    else add(name, bent(left), 0, false, {}, body);
    for (const { name, solid, turn } of own) add(name, bent(solid), 0, true, { turn });
    for (const { name, solid, ...in_ } of marks) {
      const own = only(solid);
      if (!own.isEmpty()) add(name, bent(own), 0, true, in_);
    }
  };
  if (seam && hollow) {
    const two = extras.parted(kernel, d, pot, hollow, seam);
    addMarked("pot", two.upper, (m) => m.intersect(two.above));
    addMarked("tray", two.tray, (m) => m.subtract(two.above));
  } else if (middle) addMarked("pot", middle.pot, (m) => m.trimByPlane([0, 0, 1], trayHigh(d)));
  else addMarked("pot", pot, (m) => m);
  if (middle) add("saucer", middle.tray);
  if (joined) {
    const { sides: all, top, design, put } = joined;
    const theirs = watering(d);
    /** An outer pot with what it stands on and what goes into it. */
    const finished = ({ side, full, hollow: inside }: Side, i: number) => {
      let body = side;
      let on: OnTray | undefined;
      let inner: Inner | undefined;
      let swims: Float | undefined;
      if (theirs === "saucer")
        attempt(() => {
          on = onTray(kernel, design, { pot: side, full, others: beside(i) });
          body = on.pot;
        });
      if (theirs === "cord")
        attempt(() => {
          inner = innerPot(kernel, design, inside, top);
          if (d.overflow)
            body = body.subtract(
              Manifold.cylinder(d.diameter + 60, 2, 2, 24)
                .rotate([90, 0, 0])
                .translate([0, 0, d.floor + d.reservoir - 2]),
            );
        });
      const cut = cutUp(kernel, design, body, step);
      const host = cut.pot.volume() < 1 ? cut.own.pop() : undefined;
      const below = inner;
      if (below)
        attempt(() => {
          swims = float(kernel, {
            ...{ at: below.fill, room: below.room, water: d.reservoir },
            ...{ tube: below.high - d.floor, top: top - d.floor, of: d.floatOf },
          });
          below.stand = gapped(below.stand, swims);
        });
      return { body, on, inner, swims, cut, host };
    };
    attempt(() => {
      // Those that are the same are made once.
      const done = new Map<Side, ReturnType<typeof finished>>();
      for (const [i, one] of all.entries()) {
        const made = done.get(one) ?? finished(one, i);
        done.set(one, made);
        const { body, on, inner, swims, cut, host } = made;
        const zone = host && { zone: host.name, turn: host.turn };
        const main = host?.solid ?? cut.pot;
        add("side", main, put(main, i), false, zone ?? {}, body);
        for (const { name, solid, turn } of cut.own)
          add(name, solid, put(solid, i), true, { turn });
        if (on) add("saucer", on.tray, put(on.tray, i));
        if (inner) {
          add("insert", inner.insert, put(inner.insert, i));
          add("stand", inner.stand, put(inner.stand, i));
          water += inner.water;
        }
        if (swims) {
          const { boxes, stem } = swims;
          for (const { flat, upright } of boxes)
            add("float", flat, put(upright.translate([0, 0, d.floor]), i));
          cork ??= swims.cork;
          add("dipstick", stem.flat, put(stem.upright.translate([0, 0, d.floor]), i));
        }
      }
    });
  }

  if (fused?.legs) add("legs", fused.legs.legs, fused.legs.fitted);
  const legged = onLegs(d) && !fused;
  const wrap = wraps(d) && !joined;
  if (!middle && (wrap || legged || (d.water === "saucer" && !d.solid))) {
    const floor = legged ? extras.LEG_FLOOR : d.floor;
    const plate: Design = {
      ...DEFAULTS,
      // It is not twisted, so a pot that is has to have room all around.
      section:
        d.twist === 0 && ["polygon", "oval", "box"].includes(d.section) ? d.section : "round",
      sides: d.sides,
      sharp:
        d.morph === "top"
          ? 0
          : d.section === "box"
            ? boxAround(d.sharp, 2 * foot(made, d), 26)
            : d.sharp,
      diameter: 2 * foot(made, d) + 26,
      height: Math.min(30, Math.max(14, 0.14 * d.height)) + (legged ? floor - d.floor : 0),
      outline: [0.9, 0.91, 0.93, 0.94, 0.95, 0.96, 0.98, 0.99, 1],
      wall: Math.max(1.6, d.wall),
      floor,
    };
    const around = wrap ? extras.wrapped(kernel, d, floor, step) : undefined;
    let below = around?.tray ?? solid(shell(plate, Math.max(1.2, step)));
    if (onFeet(d)) {
      const s = surface(plate);
      const two = extras.littleFeet(kernel, d, (a) => around?.r ?? s.base(a, 0.05));
      // They leave room for the pot to go in and out.
      const pot = outside().translate([0, 0, floor]);
      below = below.add(outOf(outOf(two, below.hull(), -0.5), pot, 0.6));
    }
    let feet: ReturnType<typeof extras.legs> | undefined;
    if (legged)
      attempt(() => {
        const s = surface(plate);
        const four = extras.legs(kernel, d, (a) => around?.r ?? s.base(a, 0));
        below = below.subtract(four.sockets);
        feet = four;
      });
    if (d.use === "hang") below = extras.roped(kernel, d, below, floor, plate.height);
    if (d.use === "wall") below = extras.backed(kernel, d, below, floor, made.top);
    add("saucer", below, -floor);
    if (feet) add("legs", feet.legs, feet.fitted.translate([0, 0, -floor - d.legHeight]));
  }
  const before = parts.length;
  if (reservoir && !attempt(insert)) {
    parts.length = before;
    water = 0;
  }
  // What stands in an open pot needs a wall of its own.
  if (
    lined(d) &&
    open &&
    (d.open !== "arches" || away) &&
    (inArches ? !reservoir : d.water === "none" || tray)
  )
    attempt(() => {
      const low = seam ? seam.h + 1.5 * d.floor : d.floor;
      // Above the hidden tray the floor rises to the outside, as the seam below it does.
      const { plug, h } = seam ?? { plug: Infinity, h: 0 };
      let within: ReturnType<typeof liner>;
      try {
        within = liner(low, (z) => plug + z - h - 1.42 * d.floor - PLAY);
      } catch (e) {
        if (!(e instanceof Error && NO_INSERT.includes(e.message))) throw e;
        throw new Error("An inner pot does not fit into this one.", { cause: e });
      }
      const { body, bottom } = within;
      const closed = d.water === "none";
      add("inner", closed ? body : extras.drained(kernel, body, bottom - 4, -1, 9), low);
    });
  /** All of it as it is put together. */
  function together(): Manifold[] {
    return parts.map(({ positions, triangles, fits }) =>
      solid(
        "positions" in fits
          ? fits
          : { triangles, positions: positions.map((v, i) => v + (fits[i % 3] ?? 0)) },
      ),
    );
  }
  if (onStump(d))
    attempt(() => {
      const made = stump(kernel, d, together(), step);
      add("legs", made, made);
    });
  return {
    parts,
    holds:
      d.solid || d.light || onTubes(d)
        ? 0
        : inner !== undefined
          ? inner
          : made.holds(roofed ? (really?.low ?? 0) : made.top) -
            (middle ? made.holds(trayHigh(d) + d.floor) : 0),
    water,
    steep: made.steep,
    ...(d.use === "stand"
      ? { tips: tipsAt(kernel, together(), inside().trimByPlane([0, 0, -1], -made.top)) }
      : {}),
    skinless,
    ...(d.light ? { lamp: inLamp(d, made) } : {}),
    ...(really ? { window: really } : {}),
    ...(cork ? { cork } : {}),
    ...(stress === undefined ? {} : { strain: stress }),
    problems,
  };

  /** Arms have nothing but what is on their wall. */
  function withArms(): Built {
    const { pot, zones, marks, room, holds, problems: more } = arms(kernel, d, step, pixels);
    // Something has to be there that the others lie in.
    const host = pot.volume() < 1 ? zones.pop() : undefined;
    const main = host?.solid ?? pot;
    const body = Manifold.union([main, ...zones.map((z) => z.solid)]);
    add("pot", main, 0, false, host ? { zone: host.name, turn: host.turn } : {}, body);
    for (const { name, solid, turn } of zones) add(name, solid, 0, true, { turn });
    for (const { name, solid, colour } of marks)
      add(name, solid, 0, true, colour === undefined ? {} : { colour });
    const tips = tipsAt(kernel, [body, ...marks.map((m) => m.solid)], room);
    problems.push(...more);
    return { parts, holds, water: 0, steep: 0, tips, skinless: false, problems };
  }
  function attemptGroup() {
    let all: ReturnType<typeof group> | undefined;
    const trays = middleTray(d) || watering(d) === "saucer";
    attempt(() => (all = group(kernel, d, step, trays ? trayHigh(d) : 0)));
    return all;
  }
  /** What stands beside an outer pot, seen from there: the one in the middle and its neighbours. */
  function beside(i: number): Manifold[] {
    if (!joined) return [];
    const { sides: all, at, put } = joined;
    const back = (m: Manifold) =>
      m.rotate([0, 0, -360 * at(i)]).translate([0, all[i]?.away ?? 0, 0]);
    const next = [(i + 1) % d.around, (i + d.around - 1) % d.around];
    return [
      outside(),
      ...next.filter((n) => n !== i).map((n) => put(all[n]?.full ?? outside(), n)),
    ].map(back);
  }

  /** A plain pot that goes in from above and stands at this height. */
  function liner(low: number, room: (z: number) => number = () => Infinity) {
    if (d.use === "wall") throw new Error("An insert does not fit in front of a flat back.");
    const high = made.top + (open ? d.innerUp : -INSERT.below);
    if (high - low < 25) throw new Error("The pot is too low for this much water.");
    // It has to pass every narrower place above on its way down.
    const steps = 48;
    const wide: number[] = [];
    // Above the rim it is as wide as at the rim.
    let least = made.hollow.at(-1)?.r ?? Infinity;
    if (high > made.top) least = Math.min(least, made.mouth);
    for (let i = steps; i >= 0; i--) {
      const z = low + ((high - low) * i) / steps;
      const next = made.hollow.findIndex((h) => h.z >= z);
      const [b, a] = [made.hollow[next], made.hollow[Math.max(0, next - 1)]];
      const part = a && b && b.z > a.z ? (z - a.z) / (b.z - a.z) : 1;
      if (b) least = Math.min(least, (a?.r ?? b.r) + (b.r - (a?.r ?? b.r)) * part);
      least = Math.min(least, room(z));
      if (i === steps) for (const h of made.hollow) if (h.z >= z) least = Math.min(least, h.r);
      wide.unshift(least - PLAY);
    }
    const bottom = wide[0] ?? 0;
    if (bottom < (reservoir ? LEAST_INSERT : 14))
      throw new Error("The opening is too narrow for an insert.");
    const rise = (high - low) / steps;
    const ring = Array.from({ length: steps + 1 }, (_, i) => i);
    /** Its radius at a height above its own floor. */
    const at = (z: number) => {
      const i = Math.min(steps - 1, Math.max(0, Math.floor(z / rise)));
      const [r, next] = [wide[i] ?? bottom, wide[i + 1] ?? bottom];
      return r + (next - r) * Math.min(1, Math.max(0, z / rise - i));
    };
    // Where it gets wider going up, the wall would be thin if it were only measured across.
    const within = (z: number) => Math.min(at(z), at(z - INSERT.wall)) - INSERT.wall;
    const turn = (outline: [number, number][]) => Manifold.revolve([outline], sides(bottom));
    const outside = turn([
      [0, 0],
      ...ring.map((i): [number, number] => [at(i * rise), i * rise]),
      [0, high - low],
    ]);
    const inside = turn([
      [0, INSERT.floor],
      [within(INSERT.floor), INSERT.floor],
      ...ring
        .filter((i) => i * rise > INSERT.floor)
        .map((i): [number, number] => [within(i * rise), i * rise]),
      [within(high - low), high - low + 1],
      [0, high - low + 1],
    ]);
    // Where it was always below the rim, what the pot holds says enough.
    if (open && d.innerUp > INNER_BELOW)
      inner =
        inside.trimByPlane([0, 0, -1], low - high).volume() / 1000 +
        made.holds(reservoir ? low : 0);
    return { body: outside.subtract(inside), bottom, high };
  }

  /** The inner pot that stands on a ring in the water, and what goes with it. */
  function insert(): void {
    const low = d.floor + d.reservoir;
    const { body: plain, bottom, high } = liner(low);
    // The ring stands on the pot's floor, inside of whatever narrows below.
    let room = bottom + PLAY;
    for (const h of made.hollow) if (h.z <= low) room = Math.min(room, h.r);
    const out = room - 1.5;
    // The water comes down inside of the ring.
    const clear = Math.max(0, out - RING - 0.5);
    const back = Math.min(
      bottom - TUBE.out - 0.5,
      Math.sqrt(Math.max(0, clear ** 2 - (AISLE.wide / 2) ** 2)) + AISLE.deep,
    );
    const hole = Math.min(CUP.most, back - TUBE.out - CUP.brim - 1);
    if (hole < CUP.least || out < hole + 5)
      throw new Error("The foot is too narrow for a reservoir.");
    let body = plain
      .add(tube(TUBE.out, high - low, 0, back))
      .subtract(tube(TUBE.in, high - low + 2, 0, back, -1));
    if (d.water === "cup") body = body.subtract(tube(hole, 10, 0, 0, -1));
    else for (const x of [-6, 6]) body = body.subtract(tube(2.5, 10, x, 0, -1));
    // Holes let out what was poured on the soil.
    for (let i = 0; i < 8; i++) {
      const w = ((i + 0.5) * Math.PI) / 4;
      const r = Math.max(hole + CUP.brim + 2.5, bottom - 6);
      const [x, y] = [r * Math.sin(w), r * Math.cos(w)];
      if (Math.hypot(x, y - back) > TUBE.out + 2.5) body = body.subtract(tube(1.5, 10, x, y, -1));
    }
    add("insert", body, low);

    let stand = tube(out, d.reservoir).subtract(tube(out - RING, d.reservoir + 2, 0, 0, -1));
    const half = Math.min(d.reservoir * 0.34, out * 0.28);
    for (let i = 0; i < 4; i++)
      stand = stand.subtract(
        Manifold.cube([half * Math.SQRT2, 2 * out + 9, half * Math.SQRT2], true)
          .rotate([0, 45, 0])
          .translate([0, 0, d.reservoir / 2])
          .rotate([0, 0, 45 * i]),
      );
    let swims: Float | undefined;
    attempt(() => {
      const { CrossSection } = kernel;
      swims = float(kernel, {
        at: [0, back],
        room: CrossSection.circle(room, 96).subtract(
          CrossSection.circle(d.water === "cup" ? hole : 9, 64),
        ),
        water: d.reservoir,
        tube: high - d.floor,
        top: made.top - d.floor,
        of: d.floatOf,
      });
    });
    if (swims) stand = gapped(stand, swims);
    add("stand", stand, d.floor);

    if (d.water === "cup") {
      // Printed on its brim: the closed end is a short bridge.
      const r = hole - PLAY;
      const long = d.reservoir + INSERT.floor - 1.5;
      let cup = tube(r + CUP.brim, 1.6)
        .add(tube(r, long + 1.6))
        .subtract(tube(r - CUP.wall, long + 1.4, 0, 0, -1));
      for (let i = 0; i < 4; i++)
        cup = cup.subtract(
          Manifold.cube([1.6, 2 * r + 4, long - 9], true)
            .translate([0, 0, 6 + (long - 9) / 2])
            .rotate([0, 0, 45 * i]),
        );
      // It hangs from its brim, the other way up.
      add("cup", cup, cup.rotate([180, 0, 0]).translate([0, 0, low + INSERT.floor + 1.6]));
    }
    if (swims) {
      for (const { flat, upright } of swims.boxes)
        add("float", flat, upright.translate([0, 0, d.floor]));
      cork ??= swims.cork;
      add("dipstick", swims.stem.flat, swims.stem.upright.translate([0, 0, d.floor]));
    }
  }
}

/** The widest place near the ground, which the saucer has to take. */
function foot(made: Shell, d: Design): number {
  let r = 0;
  for (let i = 0; i < made.positions.length; i += 3) {
    const [x = 0, y = 0, z = 0] = made.positions.subarray(i, i + 3);
    if (z <= Math.min(30, 0.14 * d.height)) r = Math.max(r, Math.hypot(x, y));
  }
  return r;
}
