// Small drawings of what a setting does: what a number measures in the pot as it is, and
// for its shape how it was beside how it is. They lie over the view while a setting is used.
import type { Design, NumberKey } from "../engine/design.ts";
import { grooves, LEG, trayWater } from "../engine/extras.ts";
import { armsOf, LOWER } from "../engine/arms.ts";
import { settled } from "../engine/design.ts";
import { moatHigh } from "../engine/moat.ts";
import { windowAt } from "../engine/window.ts";
import { depthOf, placed, type Flat, type Mark, type MarkNumber } from "../engine/marks.ts";
import { outlineAt, roofAt, surface } from "../engine/surface.ts";
import { svg } from "../kit/ui/dom.ts";
import {
  across,
  Before,
  beforeAndNow,
  between,
  drawing,
  HIGH,
  path,
  rect,
  upright,
  WIDE,
  word,
  type Kind,
  type Look,
} from "../kit/ui/drawings.ts";
import { exactly, long } from "./length.ts";
import { TURN } from "../engine/turn.ts";

/** What a row of settings is about. */
export type FigureKey =
  NumberKey | ("outline" | "smooth" | "morph") | `${"picture" | "text"}.${MarkNumber}`;
type Shape = SVGElement;
type Draw = (d: Design) => Shape[];

const percent = (v: number) => `${Math.round(100 * v)}\u00a0%`;
const steps = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n);
const line = (points: readonly (readonly [number, number])[], closed = false) =>
  `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}${closed ? "Z" : ""}`;
const round = (kind: Kind, x: number, y: number, r: number) =>
  svg("circle", { class: kind, cx: x, cy: y, r });

/** The pot from the front, `below` mm of something else under it. */
function front(d: Design, below = 0) {
  const scale = Math.min((HIGH - 24) / (d.height + below), 132 / d.diameter);
  // Room for the longest measure on a phone, whose letters are larger.
  const x = 76;
  const foot = HIGH - 10 - below * scale;
  const y = (z: number) => foot - z * scale;
  /** Half its width at a height, in the drawing. */
  const roof = settled(d).form === "side" ? (v: number) => roofAt(d, v) : () => 1;
  const half = (z: number) =>
    (d.diameter / 2) * outlineAt(d, z / d.height) * roof(z / d.height) * scale;
  /** What lies between two heights, `less` narrower on each side. */
  const slice = (kind: Kind, from: number, to: number, less = 0) => {
    const side = steps(32).map((t) => {
      const z = from + (to - from) * t;
      return [Math.max(1, half(z) - less), y(z)] as const;
    });
    return path(
      kind,
      line(
        [
          ...side.map(([r, up]) => [x + r, up] as const),
          ...side.reverse().map(([r, up]) => [x - r, up] as const),
        ],
        true,
      ),
    );
  };
  const widest = Math.max(...steps(32).map((t) => half(t * d.height)));
  /** Where measures stand, right of everything. */
  const beside = x + widest + 14;
  const level = (kind: Kind, z: number) => path(kind, `M${x - half(z)} ${y(z)}H${x + half(z)}`);
  return { scale, x, y, half, slice, widest, beside, level, body: slice("body", 0, d.height) };
}

/** The same cut open, its wall and floor thick enough to be seen. */
function section(d: Design, below = 0) {
  const f = front(d, below);
  const wall = Math.max(4, d.wall * f.scale);
  // A lamp is open below.
  const floor = d.light ? 0 : Math.max(4 / f.scale, d.floor);
  return { ...f, wall, floor, room: f.slice("room", floor, d.height, wall) };
}

/** Its outline from above at a height, around 0, 0; 1 is the widest radius. */
function ring(d: Design, v: number, which: "base" | "outer") {
  const s = surface(d);
  const points = steps(359).map((a) => {
    const r = s[which](a, v) / (d.diameter / 2);
    const w = TURN * s.turned(a, v);
    return [r * Math.sin(w), r * Math.cos(w)] as const;
  });
  return (kind: Kind, x: number, y: number, size: number) =>
    path(
      kind,
      line(
        points.map(([px, py]) => [x + size * px, y + size * py] as const),
        true,
      ),
    );
}

/** Lines up the wall or around it, as often as something is there, and how often. */
const often =
  (of: NumberKey, way: "around" | "up"): Draw =>
  (d) => {
    const { x, y, half, body, beside, level } = front(d);
    const n = d[of];
    const lines: Shape[] = [];
    if (way === "up") for (let i = 1; i < n; i++) lines.push(level("line", (i / n) * d.height));
    else
      for (let i = 0; i < n; i++) {
        const a = i / n + 0.5 / n;
        // Those on the back are hidden.
        if (Math.cos(TURN * a) <= 0.05) continue;
        const to = steps(16).map(
          (t) => [x + half(t * d.height) * Math.sin(TURN * a), y(t * d.height)] as const,
        );
        lines.push(path("line", line(to)));
      }
    return [body, ...lines, word(beside, HIGH / 2 + 5, `${n}\u00a0×`, "start")];
  };

/** The wall close by: how far the pattern stands out of it. */
const relief: Draw = (d) => {
  const s = surface(d);
  // Where it changes the most: along the wall upwards for rings, else around it.
  const up = ["rings", "terraces", "ripples"].includes(d.texture);
  const rows = Math.max(1, d.rows);
  const period = 1 / Math.max(1, up ? rows : d.count);
  const high = Math.max(d.plain, 0.5);
  const v = Math.min(0.95, (Math.floor(high * rows) + 0.5) / rows);
  const out = steps(160).map((t) => {
    const [a, at] = up ? [0, Math.min(0.95, high + 2.5 * period * t)] : [2.5 * period * t, v];
    return s.outer(a, at) - s.base(a, at);
  });
  const [low, top] = [Math.min(0, ...out), Math.max(0.1, ...out)];
  const scale = Math.min(70 / (top - low), 14);
  const ground = 104 + low * scale;
  const wave = out.map((r, i) => [12 + (138 * i) / 160, ground - r * scale] as const);
  return [
    path("lit", line([[12, ground], ...wave, [150, ground]], true)),
    rect("body", 12, ground, 138, 134 - ground),
    ...upright(ground, ground - d.depth * scale * (top > 0.1 ? 1 : -1), 162, exactly(d.depth)),
  ];
};

/** Its rim from the front, as if it were unrolled. */
const rim =
  (which: "rimCount" | "rimHeight"): Draw =>
  (d) => {
    const s = surface(d);
    const heights = steps(240).map((a) => s.z(a, 1) - d.height);
    const scale = Math.min(60 / Math.max(1, d.rimHeight), 5);
    const [left, wide, ground] = [12, which === "rimHeight" ? 138 : 236, 100];
    const edge = heights.map((z, i) => [left + (wide * i) / 240, ground - z * scale] as const);
    return [
      path("body", line([[left, 138], ...edge, [left + wide, 138]], true)),
      path("lit-line", line(edge)),
      ...(which === "rimHeight"
        ? [
            path("guide", `M${left} ${ground}H${left + wide + 8}`),
            ...upright(ground, ground - d.rimHeight * scale, left + wide + 10, long(d.rimHeight)),
          ]
        : [word(WIDE / 2, 126, `${d.rimCount}\u00a0×`)]),
    ];
  };

/** Glass tubes from above. */
const tubes =
  (which: "tubes" | "tubeWidth"): Draw =>
  (d) => {
    const least = Math.min(...steps(16).map((t) => outlineAt(d, t))) * (d.diameter / 2) - d.wall;
    const scale = 66 / (d.diameter / 2);
    const r = (d.tubeWidth / 2) * scale;
    const far = d.tubes === 1 ? 0 : Math.max(r, least * scale - r);
    const [x, y] = [84, HIGH / 2];
    const at = Array.from({ length: d.tubes }, (_, i) => {
      const w = (TURN * i) / d.tubes;
      return [x + far * Math.sin(w), y + far * Math.cos(w)] as const;
    });
    return [
      ring(d, 1, "base")("body", x, y, 66),
      ...at.map(([a, b]) => round("lit", a, b, r)),
      ...(which === "tubes"
        ? [word(166, y + 5, `${d.tubes}\u00a0×`, "start")]
        : [
            // The one in front, measured at the side of the pot.
            path("guide", `M${x} ${y + far - r}H172M${x} ${y + far + r}H172`),
            ...upright(y + far - r, y + far + r, 172, long(d.tubeWidth)),
          ]),
    ];
  };

/** The pot on its legs. */
const legs =
  (which: "legCount" | "legHeight"): Draw =>
  (d) => {
    if (which === "legCount") {
      const [x, y] = [84, HIGH / 2];
      return [
        round("body", x, y, 64),
        ...Array.from({ length: d.legCount }, (_, i) => {
          const w = (TURN * (i + 0.5)) / d.legCount;
          return round("lit", x + 48 * Math.sin(w), y + 48 * Math.cos(w), 9);
        }),
        word(166, y + 5, `${d.legCount}\u00a0×`, "start"),
      ];
    }
    const plate = 8;
    const f = front(d, d.legHeight + plate);
    const [top, ground] = [f.y(-plate), f.y(-plate - d.legHeight)];
    const wide = Math.max(14, f.half(0) + 6);
    const out = d.legs === "splayed" ? LEG.splay * (ground - top) : 0;
    const leg = (side: 1 | -1) => {
      const x = f.x + side * (wide - 8);
      const foot = x + side * out;
      return path("lit", `M${x - 5} ${top}h10L${foot + 3} ${ground}h-6Z`);
    };
    return [
      f.body,
      rect("body", f.x - wide, f.y(0), 2 * wide, top - f.y(0)),
      leg(1),
      leg(-1),
      path("guide", `M${f.x + wide} ${top}H${f.beside + out}M${f.x} ${ground}H${f.beside + out}`),
      ...upright(top, ground, f.beside + out, long(d.legHeight)),
    ];
  };

/** Openings close by, with the bars between them. */
const bars: Draw = (d) => {
  const middle = (TURN * (d.diameter / 2) * outlineAt(d, 0.5)) / d.openCount;
  const bar = between(5, (d.bar / Math.max(d.bar + 1, middle)) * 100, 80);
  const wide = 100 - bar;
  const from = WIDE / 2 - bar / 2;
  return [
    rect("body", 10, 24, 240, 116),
    rect("opening", from - wide, 48, wide, 80),
    rect("opening", from + bar, 48, wide, 80),
    rect("lit", from, 48, bar, 80),
    ...across(from, from + bar, 38, exactly(d.bar)),
  ];
};

/** The wall cut through one opening close by, the soil on the left. */
const funnel: Draw = (d) => {
  const [left, right, low, high] = [70, 170, 24, 136];
  const less = (d.openNarrow * 64) / 2;
  return [
    rect("body", left, low, right - left, high - low),
    path("opening", `M${right} 48L${left} ${48 + less}V${112 - less}L${right} 112Z`),
    path("guide", `M${left} ${48 + less}H${left - 22}M${left} ${112 - less}H${left - 22}`),
    word(right + 12, 85, percent(d.openNarrow), "start"),
  ];
};

const reservoir: Draw = (d) => {
  const s = section(d);
  const tray = d.water === "tray";
  const deep = tray ? trayWater(d) : Math.min(d.reservoir, d.height - s.floor);
  const [low, high] = [s.y(s.floor), s.y(s.floor + deep)];
  return [
    s.body,
    s.room,
    s.slice("lit", s.floor, s.floor + deep, s.wall),
    path("guide", `M${s.x} ${low}H${s.beside + 6}M${s.x} ${high}H${s.beside + 6}`),
    ...upright(high, low, s.beside, long(deep)),
  ];
};

const bands =
  (which: "bands" | "bandGap" | "bandsUp"): Draw =>
  (d) => {
    const { y, body, beside, level } = front(d);
    const at = grooves(d);
    const [first = 0, second = 0] = at;
    const middle = (first + (at.at(-1) ?? 0)) / 2;
    return [
      body,
      ...at.map((z) => level("lit-line", z)),
      ...(which === "bands"
        ? [word(beside, HIGH / 2 + 5, `${at.length}\u00a0×`, "start")]
        : which === "bandGap"
          ? upright(y(second), y(first), beside, long(d.bandGap))
          : upright(y(middle), y(0), beside, percent(d.bandsUp))),
    ];
  };

/** A part of its height in another colour. */
function zone(d: Design, from: number, to: number, part: number): Shape[] {
  const { y, body, beside, slice } = front(d);
  const [low, high] = [from * d.height, to * d.height];
  return [body, slice("lit", low, high), ...upright(y(high), y(low), beside, percent(part))];
}

/** The opening in the wall from the front, with what a number measures of it. */
const opening =
  (which: "low" | "high" | "wide"): Draw =>
  (d) => {
    const { x, y, half, body, beside } = front(d);
    const { low, high } = windowAt(d);
    const middle = (low + high) / 2;
    const wide = d.windowWide * half(middle);
    return [
      body,
      svg("ellipse", {
        class: "opening",
        ...{ cx: x, cy: y(middle), rx: wide, ry: (y(low) - y(high)) / 2 },
      }),
      ...(which === "low"
        ? upright(y(low), y(0), beside, percent(d.windowLow))
        : which === "high"
          ? upright(y(high), y(low), beside, percent(d.windowHigh))
          : across(x - wide, x + wide, y(middle), percent(d.windowWide))),
    ];
  };
/** The first arm and another one, from the front. */
const armsIn =
  (which: "gap" | "high" | (typeof LOWER)[number]): Draw =>
  (d) => {
    const { bend, high } = armsOf(d);
    const other = which === "gap" || which === "high" ? "armLow" : which;
    const second = high[1 + LOWER.indexOf(other)] ?? high[0];
    const r = bend - d.armGap / 2;
    const scale = Math.min((HIGH - 34) / high[0], 130 / (2 * (bend + r)));
    const ground = HIGH - 8;
    const [x, out, inner] = [86, (bend + r) * scale, (bend - r) * scale];
    const [low, tall] = [ground - second * scale, ground - high[0] * scale];
    const turn = ground - out;
    const shape =
      `M${x - out} ${Math.min(low, turn)}V${turn}A${out} ${out} 0 0 0 ${x + out} ${turn}V${tall}` +
      `H${x + inner}V${turn}A${inner} ${inner} 0 0 1 ${x - inner} ${turn}V${Math.min(low, turn)}Z`;
    return [
      path("body", shape),
      ...(which === "gap"
        ? across(x - inner, x + inner, Math.max(18, tall + 8), long(d.armGap))
        : which !== "high"
          ? [
              path("guide", `M${x} ${low}H${x + out + 14}`),
              ...upright(low, ground, x + out + 12, percent(d[other])),
            ]
          : upright(tall, ground, x + out + 12, long(high[0]))),
    ];
  };
/** Arches from the rim down, and the pot that is seen through them. */
const archesIn =
  (which: "wide" | "deep" | "up"): Draw =>
  (d) => {
    const more = Math.max(0, d.innerUp);
    const f = front({ ...d, height: d.height + more });
    const scale = f.scale;
    const y = (z: number) => HIGH - 10 - z * scale;
    const half = (d.diameter / 2) * outlineAt(d, 1) * scale;
    const low = (1 - d.archDeep) * d.height;
    const wide = Math.min(
      0.96 * half,
      half * Math.sin(Math.min(1.5, (d.archWide * Math.PI) / d.arches)),
    );
    const turn = Math.min(wide, (d.archDeep * d.height * scale) / 2);
    const beside = f.x + half + 14;
    return [
      path(
        "lit",
        `M${f.x - half + 3} ${y(d.height + d.innerUp)}h${2 * half - 6}V${y(3)}h${6 - 2 * half}Z`,
      ),
      path(
        "body",
        `M${f.x - half} ${y(0)}V${y(d.height)}H${f.x - wide}V${y(low) - turn}A${wide} ${turn} 0 0 0 ` +
          `${f.x + wide} ${y(low) - turn}V${y(d.height)}H${f.x + half}V${y(0)}Z`,
      ),
      ...(which === "wide"
        ? across(f.x - wide, f.x + wide, y(d.height) + 12, percent(d.archWide))
        : which === "deep"
          ? upright(y(d.height), y(low), beside, percent(d.archDeep))
          : upright(
              Math.min(y(d.height), y(d.height + d.innerUp)),
              Math.max(y(d.height), y(d.height + d.innerUp)),
              beside,
              long(d.innerUp),
            )),
    ];
  };
/** The pot in its piece of wood. */
const wood =
  (which: "up" | "lift"): Draw =>
  (d) => {
    const f = front(d, d.legHeight);
    const [ground, foot, top] = [f.y(-d.legHeight), f.y(0), f.y(d.stumpUp * d.height)];
    const [low, high] = [f.half(0) + 9, f.half(d.stumpUp * d.height) + 7];
    return [
      f.body,
      path(
        "lit",
        `M${f.x - low} ${ground}L${f.x - high} ${top}H${f.x + high}L${f.x + low} ${ground}Z`,
      ),
      ...(which === "up"
        ? upright(top, foot, f.beside + 4, percent(d.stumpUp))
        : upright(foot, ground, f.beside + 4, long(d.legHeight))),
    ];
  };

/** Its wall, cut open. */
const wallOf: Draw = (d) => {
  const s = section(d);
  const at = 0.6 * d.height;
  return [
    s.slice("lit", 0, d.height),
    s.room,
    ...(d.light ? [] : [s.slice("body", 0, s.floor)]),
    path("guide", `M${s.x + s.half(at) - s.wall / 2} ${s.y(at)}H${s.beside}`),
    word(s.beside + 4, s.y(at) + 5, exactly(d.wall), "start"),
  ];
};
/** The notch in the foot of a lamp, from the front. */
const notch: Draw = (d) => {
  const { scale, x, y, body } = front(d);
  const r = (d.notchWide / 2) * scale;
  const foot = y(0);
  return [
    body,
    path("opening", `M${x - r} ${foot}V${foot - r}A${r} ${r} 0 0 1 ${x + r} ${foot - r}V${foot}Z`),
    ...across(x - r, x + r, foot - 2 * r - 10, long(d.notchWide)),
  ];
};

const NUMBERS: Partial<Record<NumberKey, Draw>> = {
  ...{ windowLow: opening("low"), windowHigh: opening("high"), windowWide: opening("wide") },
  ...{ armGap: armsIn("gap"), armLow: armsIn("armLow"), armLow3: armsIn("armLow3") },
  ...{ armLow4: armsIn("armLow4"), armLow5: armsIn("armLow5"), armLow6: armsIn("armLow6") },
  ...{ archWide: archesIn("wide"), archDeep: archesIn("deep"), innerUp: archesIn("up") },
  stumpUp: wood("up"),
  height: (d) => {
    if (settled(d).form === "arms") return armsIn("high")(d);
    const { y, body, beside, x } = front(d);
    return [
      path("guide", `M${x} ${y(0)}H${beside + 6}M${x} ${y(d.height)}H${beside + 6}`),
      body,
      ...upright(y(d.height), y(0), beside, long(d.height)),
    ];
  },
  diameter: (d) => {
    const { x, y, body, widest, half } = front(d);
    // At the widest place, which may be anywhere.
    const at = steps(32).find((t) => half(t * d.height) >= widest - 0.01) ?? 1;
    const up = y(at * d.height);
    return [
      body,
      path(
        "dim",
        `M${x - widest} ${up}H${x + widest}M${x - widest} ${up - 5}v10M${x + widest} ${up - 5}v10`,
      ),
      word(x, between(20, up + (up > HIGH / 2 ? -9 : 20), HIGH - 6), long(d.diameter)),
    ];
  },
  ...{ wall: wallOf, lightWall: wallOf },
  lightWide: (d) => {
    const s = section(d);
    const r = Math.min((d.lightWide / 2) * s.scale, 120);
    const top = s.y(Math.min(30, d.height / 2));
    return [
      s.body,
      s.room,
      rect("lit", s.x - r, top, 2 * r, s.y(0) - top),
      ...across(s.x - r, s.x + r, top - 12, long(d.lightWide)),
    ];
  },
  notchWide: notch,
  notchAround: (d) => {
    const [x, y, r] = [84, HIGH / 2, 58];
    const w = (TURN * d.notchAround) / 360;
    return [
      ring(d, 0, "base")("body", x, y, r / Math.max(0.3, outlineAt(d, 0))),
      path("guide", `M${x} ${y}V${HIGH - 4}`),
      round("opening", x + r * Math.sin(w), y + r * Math.cos(w), 8),
      word(166, y + 5, `${Math.round(d.notchAround)}°`, "start"),
    ];
  },
  floor: (d) => {
    const s = section(d);
    const up = s.y(s.floor / 2);
    return [
      s.body,
      s.room,
      s.slice("lit", 0, s.floor),
      path("guide", `M${s.x + s.half(0) - 4} ${up}H${s.beside}`),
      word(s.beside + 4, Math.min(HIGH - 8, up + 5), exactly(d.floor), "start"),
    ];
  },
  reservoir,
  ...{ tubes: tubes("tubes"), tubeWidth: tubes("tubeWidth") },
  ...{
    legCount: legs("legCount"),
    legHeight: (d) => (d.legs === "stump" ? wood("lift")(d) : legs("legHeight")(d)),
  },
  ...{ rimCount: rim("rimCount"), rimHeight: rim("rimHeight") },
  ...{ count: often("count", "around"), rows: often("rows", "up"), depth: relief },
  plain: (d) => {
    const { y, body, beside, slice } = front(d);
    return [
      body,
      ...(d.plain > 0 ? [slice("lit", 0, d.plain * d.height)] : []),
      ...upright(y(d.plain * d.height), y(0), beside, percent(d.plain)),
    ];
  },
  rimZone: (d) => zone(d, 1 - d.rimZone, 1, d.rimZone),
  footZone: (d) => zone(d, 0, d.footZone, d.footZone),
  ...{ zoneWaves: often("zoneWaves", "around"), stripeCount: often("stripeCount", "around") },
  stripeRows: often("stripeRows", "up"),
  stripeWide: (d) => {
    const [from, wide] = [16, 76];
    return [
      rect("body", from, 24, 3 * wide, 90),
      ...[0, 1, 2].map((i) => rect("lit", from + i * wide, 24, wide * d.stripeWide, 90)),
      word(WIDE / 2, 138, percent(d.stripeWide)),
    ];
  },
  stripeTurns: (d) => {
    const { x, y, half, body, beside } = front(d);
    const pieces: Shape[] = [];
    let run: (readonly [number, number])[] = [];
    for (const t of steps(200)) {
      const w = TURN * (d.stripeTurns * (t - 0.5) + (d.twist / 360) * (t - 0.5));
      if (Math.cos(w) > 0) run.push([x + half(t * d.height) * Math.sin(w), y(t * d.height)]);
      if ((Math.cos(w) <= 0 || t === 1) && run.length > 1) pieces.push(path("lit-line", line(run)));
      if (Math.cos(w) <= 0) run = [];
    }
    return [body, ...pieces, word(beside, HIGH / 2 + 5, `${d.stripeTurns}\u00a0×`, "start")];
  },
  ...{ openCount: often("openCount", "around"), openRows: often("openRows", "up"), bar: bars },
  openNarrow: funnel,
  openSkin: (d) => {
    const s = section(d);
    const [low, high] = [(1 - d.openSkin) * d.height, d.height];
    return [
      s.body,
      ...(d.openSkin > 0 ? [s.slice("lit", low, high, s.wall / 2)] : []),
      s.room,
      ...upright(s.y(high), s.y(low), s.beside, percent(d.openSkin)),
    ];
  },
  moatHigh: (d) => {
    const s = front(d);
    const high = moatHigh(d);
    const [low, top] = [
      s.half(0) + 8,
      Math.max(s.half(0) + 8, Math.min(s.widest + 3, s.half(0) + 22)),
    ];
    return [
      path("lit", `M${s.x - low} ${s.y(0)}H${s.x + low}L${s.x + top} ${s.y(high)}H${s.x - top}Z`),
      s.body,
      ...upright(s.y(high), s.y(0), Math.max(s.beside, s.x + top + 10), long(high)),
    ];
  },
  ...{ bands: bands("bands"), bandGap: bands("bandGap"), bandsUp: bands("bandsUp") },
};

type DrawMark = (d: Design, m: Mark, size: Flat["size"]) => Shape[];
const MARKS: Record<MarkNumber, DrawMark | undefined> = {
  colours: undefined,
  size: (d, m, size) => {
    const { y, body, beside, at, high, wide, really } = seenOn(d, m, size);
    return [
      body,
      rect("lit", at - wide / 2, y - high / 2, wide, high),
      ...upright(y - high / 2, y + high / 2, beside, long(really)),
    ];
  },
  up: (d, m, size) => {
    const { y, body, foot, beside, at, high, wide } = seenOn(d, m, size);
    return [
      body,
      rect("lit", at - wide / 2, y - high / 2, wide, high),
      ...upright(y, foot, beside, percent(m.up)),
    ];
  },
  around: (d, m) => seenAbove(d, m, `${Math.round(m.around)}°`),
  times: (d, m) => seenAbove(d, m, `${m.times}\u00a0×`),
  depth: (d, m) => {
    const deep = depthOf(d, m);
    const out = m.look === "raised" || m.look === "raisedPart";
    const high = between(4, deep * 14, 44);
    const [face, wide] = [out ? 84 : 44, 78];
    return [
      rect("body", 12, face, 138, 136 - face),
      rect(m.look === "engraved" ? "room" : "lit", 42, out ? face - high : face, wide, high),
      ...upright(out ? face - high : face, out ? face : face + high, 162, exactly(deep)),
    ];
  },
};
/** Where a mark is on the pot, seen from the front. */
function seenOn(d: Design, m: Mark, size: Flat["size"]) {
  const { x, y, body, beside, scale } = front(d);
  const { half, z, scale: drawn } = placed(d, m, size);
  const [high, wide] = [2 * half * scale, Math.min(size[0] * drawn * scale, 80)];
  return { at: x, y: y(z), foot: y(0), body, beside, high, wide, really: 2 * half };
}
/** Where the marks are, seen from above; the front is below. */
function seenAbove(d: Design, m: Mark, says: string): Shape[] {
  const [x, y, r] = [84, HIGH / 2, 58];
  const half = Math.min(0.11, 0.4 / m.times);
  const arc = (from: number, to: number, far: number) =>
    line(
      steps(24).map((t) => {
        const w = TURN * (from + (to - from) * t);
        return [x + far * Math.sin(w), y + far * Math.cos(w)] as const;
      }),
    );
  const front = m.around / 360;
  return [
    ring(d, m.up, "base")("body", x, y, r / Math.max(0.3, outlineAt(d, m.up))),
    path("guide", `M${x} ${y}V${HIGH - 4}`),
    ...(m.around === 0 ? [] : [path("dim", arc(0, front, 26))]),
    ...Array.from({ length: m.times }, (_, i) =>
      path("lit-line", arc(front + i / m.times - half, front + i / m.times + half, r + 4)),
    ),
    word(166, y + 5, says, "start"),
  ];
}

/** Its shape from the front, with lines on the wall that show how it turns. */
function shapeOf(d: Design): Look {
  const s = surface({ ...d, texture: "none" });
  const at = (a: number, v: number) => {
    const w = TURN * s.turned(a, v);
    const r = s.base(a, v);
    return { x: r * Math.sin(w), z: d.height / 2 - v * d.height, inFront: Math.cos(w) > 0 };
  };
  const angles = steps(120);
  const side = steps(40).map((v) => {
    const all = angles.map((a) => at(a, v).x);
    return { left: Math.min(...all), right: Math.max(...all), z: d.height * (0.5 - v) };
  });
  const lines = Math.max(3, d.section === "round" || d.section === "oval" ? 6 : d.sides);
  return {
    width: d.diameter,
    height: d.height,
    shapes: () => [
      path(
        "body",
        line(
          [
            ...side.map((e) => [e.right, e.z] as const),
            ...side.toReversed().map((e) => [e.left, e.z] as const),
          ],
          true,
        ),
      ),
      ...Array.from({ length: lines }, (_, i) => {
        let pen = "M";
        const d = steps(60)
          .map((v) => {
            const p = at((i + 0.5) / lines, v);
            if (!p.inFront) {
              pen = "M";
              return "";
            }
            const out = `${pen}${p.x.toFixed(1)} ${p.z.toFixed(1)}`;
            pen = "L";
            return out;
          })
          .join("");
        return path("line", d === "" ? "M0 0" : d);
      }),
    ],
  };
}
/** Its shape from above, where the section is the most itself. */
const plan = (d: Design): Look => ({
  width: d.diameter,
  height: d.diameter,
  shapes: () => {
    const v = { all: 1, top: 1, bottom: 0, middle: 0.5 }[d.morph];
    const size = d.diameter / 2 / Math.max(0.2, outlineAt(d, v));
    return [ring({ ...d, twist: 0, use: "stand" }, v, "base")("body", 0, 0, size)];
  },
});
const SHAPES: Partial<Record<FigureKey, (d: Design) => Look>> = {
  ...{ outline: shapeOf, smooth: shapeOf, morph: shapeOf, twist: shapeOf },
  ...{ sides: plan, sharp: plan },
};

export class Figures {
  private readonly before = new Before<Design>();

  /** What to show for a setting; `first` when it comes into use. */
  of(
    key: FigureKey,
    d: Design,
    first: boolean,
    flat: Partial<Record<"picture" | "text", Flat>>,
  ): SVGSVGElement | undefined {
    const look = SHAPES[key];
    if (look) {
      const was = this.before.was(key, first, d);
      const parts = ["outline", "smooth", "morph", "twist", "sides", "sharp"] as const;
      return beforeAndNow(
        look(was),
        look(d),
        parts.some((part) => JSON.stringify(was[part]) !== JSON.stringify(d[part])),
      );
    }
    const [which, part] = key.split(".") as ["picture" | "text", MarkNumber | undefined];
    const shapes = part
      ? MARKS[part]?.(d, d[which], flat[which]?.size ?? [1, 1])
      : NUMBERS[key as NumberKey]?.(d);
    return shapes && drawing(...shapes);
  }
}
